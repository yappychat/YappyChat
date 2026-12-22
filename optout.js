'use strict';
// Applies yappy.chat/opt-out to the chat logs saved on this computer. The list comes from the website as codes (never names), read by the page every 15 minutes.
// Each entry: [id code, [name codes], flags (1 = the channel, 2 = the person's messages), time up to which the channel's saved chat is deleted]
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const code = (kind, v) => crypto.createHash('sha256').update('yappychat:' + kind + ':' + String(v).toLowerCase()).digest('hex').slice(0, 24);
const clean = (l) => (Array.isArray(l) ? l : []).filter((e) => Array.isArray(e) && /^[0-9a-f]{24}$/.test(e[0]) && Array.isArray(e[1])).slice(0, 200000).map((e) => [e[0], e[1].filter((x) => /^[0-9a-f]{24}$/.test(x)).slice(0, 4), +e[2] || 0, +e[3] || 0]);

module.exports = function optout({ logsDir, doneFile, namesOf, forgetNames, localDay, onChange, diag }) {
  let chans = new Set(), done = null, running = null, again = null; const memo = new Map();
  const nameCode = (n) => { let c = memo.get(n); if (!c) { if (memo.size > 200000) memo.clear(); memo.set(n, (c = code('name', n))); } return c; };
  const channelBlocked = (login) => chans.size > 0 && chans.has(nameCode(String(login).toLowerCase()));
  const loadDone = () => { if (!done) { try { done = JSON.parse(fs.readFileSync(doneFile(), 'utf8')); } catch (e) { done = {}; } if (!done || typeof done !== 'object') done = {}; } return done; };
  const DAYFILE = /^(\d{4}-\d\d-\d\d)\.log$/, pause = () => new Promise((r) => setImmediate(r));
  // Today's file may be written to at any moment, so it is read and written back in one go. Finished days go through a temporary file.
  async function rewrite(p, keep, today) {
    if (today) { const a = fs.readFileSync(p, 'utf8'), b = keep(a); if (b !== a) fs.writeFileSync(p, b); return b !== a; }
    const a = await fs.promises.readFile(p, 'utf8'), b = keep(a); if (b === a) return false;
    if (!b.trim()) await fs.promises.unlink(p); else { await fs.promises.writeFile(p + '.tmp', b); await fs.promises.rename(p + '.tmp', p); } return true;
  }
  async function purgeChannel(dir, until) {
    const day = localDay(until), d = new Date(until), z = (x) => String(x).padStart(2, '0'), at = `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`;
    for (const f of await fs.promises.readdir(dir)) {
      const m = f.match(DAYFILE); if (!m) continue; const p = path.join(dir, f);
      if (m[1] < day) await fs.promises.unlink(p);
      else if (m[1] === day) await rewrite(p, (t) => t.split('\n').filter((l) => { const x = l.match(/^\[(\d\d:\d\d:\d\d)\]/); return l && x && x[1] > at; }).join('\n') + '\n', day === localDay());
    }
  }
  // A line is "[12:34:56] Name: message" or "[12:34:56] Name did something". Whoever wrote it is the first word (display names have no spaces).
  const LINE = /^\[\d\d:\d\d:\d\d\] ([^\s:*][^\s:]*)[: ]/;
  async function purgePeople(codes) {
    const root = logsDir();
    for (const ch of await fs.promises.readdir(root)) {
      if (!/^\w+$/.test(ch) || ch === 'app_debug') continue; let files = []; try { files = await fs.promises.readdir(path.join(root, ch)); } catch (e) { continue; }
      for (const f of files) {
        const m = f.match(DAYFILE); if (!m) continue;
        try { await rewrite(path.join(root, ch, f), (t) => { const L = t.split('\n'), K = L.filter((l) => { const x = l.match(LINE); return !x || !codes.has(nameCode(x[1].toLowerCase())); }); return K.length === L.length ? t : K.join('\n'); }, m[1] >= localDay()); } catch (e) { diag('optout-file', e); throw e; }
        await pause();
      }
    }
  }
  async function work(list) {
    const seen = loadDone(), root = logsDir(), people = new Set(), marks = [], byName = new Map(); let failed = false;
    list.forEach((e) => { if (e[3]) e[1].forEach((n) => byName.set(n, e)); });
    if (byName.size && fs.existsSync(root)) for (const ch of await fs.promises.readdir(root)) {
      const e = /^\w+$/.test(ch) && byName.get(nameCode(ch)); if (!e || (seen[e[0]] || [])[1] >= e[3]) continue;
      try { await purgeChannel(path.join(root, ch), e[3]); marks.push([e[0], 1, e[3]]); } catch (x) { failed = true; diag('optout-channel', x); }
    }
    list.forEach((e) => { if (e[2] & 2 && !(seen[e[0]] || [])[0]) { e[1].forEach((n) => people.add(n)); marks.push([e[0], 0, 1]); } });
    if (people.size) {
      const ids = new Set(list.filter((e) => e[2] & 2).map((e) => e[0])); namesOf(ids, code).forEach((n) => people.add(nameCode(n))); // earlier names of the same account
      try { if (fs.existsSync(root)) await purgePeople(people); forgetNames(ids, code); } catch (x) { failed = true; diag('optout-people', x); }
    }
    if (!failed) marks.forEach(([id, i, v]) => { (seen[id] = seen[id] || [0, 0])[i] = v; });
    const on = new Map(list.map((e) => [e[0], e])); Object.keys(seen).forEach((id) => { const e = on.get(id); if (!e) delete seen[id]; else if (!(e[2] & 2)) seen[id][0] = 0; }); // opted back in: a later opt-out is applied again
    try { fs.writeFileSync(doneFile(), JSON.stringify(seen)); } catch (e) { diag('optout-done', e); }
    if (marks.length) onChange();
  }
  // One pass at a time; a list that arrives meanwhile is applied straight after
  function set(raw) {
    const list = clean(raw); chans = new Set(); list.forEach((e) => { if (e[2] & 1) e[1].forEach((n) => chans.add(n)); }); onChange();
    if (running) { again = list; return running; }
    running = work(list).catch((e) => diag('optout', e)).then(() => { running = null; if (again) { const l = again; again = null; return set(l); } }); return running;
  }
  return { set, channelBlocked };
};
module.exports.code = code;
