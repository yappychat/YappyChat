'use strict';
/* ---------- People and channels who opted out at yappy.chat/opt-out ----------
   The list is codes made from Twitch IDs and names (see optout.js in the app's main process, which cleans the saved logs). Live chat is unaffected:
   what is on the list just isn't saved, loaded from history, or searchable. The last list is kept, so it still applies with no connection. */
const Opt = (() => {
  // SHA-256, because chat can't wait for the browser's own (which only answers later). Checked against it in the tests.
  const K = [], H0 = []; { let n = 2, f = (x) => ((x - Math.floor(x)) * 4294967296) | 0; while (K.length < 64) { let p = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { p = false; break; } if (p) { if (H0.length < 8) H0.push(f(Math.sqrt(n))); K.push(f(Math.cbrt(n))); } n++; } }
  const sha = (s) => {
    const b = new TextEncoder().encode(s), n = ((b.length + 8) >> 6) + 1, w = new Int32Array(n * 16), W = new Int32Array(64), H = H0.slice(); b.forEach((x, i) => { w[i >> 2] |= x << (24 - (i % 4) * 8); }); w[b.length >> 2] |= 0x80 << (24 - (b.length % 4) * 8); w[n * 16 - 1] = b.length * 8;
    const R = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < w.length; o += 16) { let [a, c, d, e, f, g, h, i] = H; for (let t = 0; t < 64; t++) { if (t < 16) W[t] = w[o + t]; else { const x = W[t - 15], y = W[t - 2]; W[t] = (W[t - 16] + (R(x, 7) ^ R(x, 18) ^ (x >>> 3)) + W[t - 7] + (R(y, 17) ^ R(y, 19) ^ (y >>> 10))) | 0; }
      const t1 = (i + (R(f, 6) ^ R(f, 11) ^ R(f, 25)) + ((f & g) ^ (~f & h)) + K[t] + W[t]) | 0, t2 = ((R(a, 2) ^ R(a, 13) ^ R(a, 22)) + ((a & c) ^ (a & d) ^ (c & d))) | 0; i = h; h = g; g = f; f = (e + t1) | 0; e = d; d = c; c = a; a = (t1 + t2) | 0; }
      [a, c, d, e, f, g, h, i].forEach((v, k) => { H[k] = (H[k] + v) | 0; }); }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
  let chans = new Set(), people = new Set(), ver = '', memo = new Map(), done; const ready = new Promise((r) => { done = r; });
  const code = (kind, v) => { const k = kind + ':' + String(v).toLowerCase(); let c = memo.get(k); if (!c) { if (memo.size > 20000) memo.clear(); memo.set(k, (c = sha('yappychat:' + k).slice(0, 24))); } return c; };
  const hit = (set, id, login) => set.size > 0 && ((!!id && set.has(code('id', id))) || (!id && !!login && set.has(code('name', login)))); // the ID decides when there is one: names can be taken over by someone else
  const chan = (c) => !!c && chans.size > 0 && hit(chans, c.id || (S.chats.get(c.login) || {}).id, c.login), person = (id, login) => hit(people, id, login);
  function use(l) {
    chans = new Set(); people = new Set(); (Array.isArray(l) ? l : []).forEach((e) => { [[1, chans], [2, people]].forEach(([bit, set]) => { if (e[2] & bit) [e[0], ...(e[1] || [])].forEach((x) => set.add(x)); }); });
    if (cg.optoutSet) Promise.resolve(cg.optoutSet(l)).catch(() => {});
    if (!chans.size && !people.size) return;
    // What this window already holds: message text behind past mod actions, and this session's searchable chat
    try { const m = tlMap(); let ch = 0; m.forEach((a, login) => a.forEach((e) => { if (e.msg && (person('', login) || chan({ login: e.c }))) { delete e.msg; ch = 1; } })); if (ch) tlSave(); S.modlog.forEach((e) => { if (e.msg && (person('', e.target) || chan({ login: e.c }))) e.msg = ''; }); } catch (e) {}
    S.chats.forEach((c) => {
      if (chan(c)) { c.chatlog = []; if (c.convo) c.convo.clear(); if (!c.optSaid) { c.optSaid = 1; notice(c, `${c.name} has asked for this chat not to be saved.`); } }
      else if (c.chatlog && people.size) { c.chatlog = c.chatlog.filter((m) => !person('', m.login)); if (c.convo) c.convo.forEach((a, k) => { if (k.split('|').some((x) => person('', x))) c.convo.delete(k); }); }
    });
  }
  let at = 0;
  async function check() {
    if (Date.now() - at < 60000) return; at = Date.now();
    try {
      if (!ver && S.settings.optout) { ver = S.settings.optout.v || ''; use(S.settings.optout.l); } // the last list, straight away
      const p = cg.http({ url: 'https://yappy.chat/api/optouts?v=' + ver }); const r = await Promise.race([p, new Promise((x) => setTimeout(x, 2500))]); done();
      const q = r || (await p); if (!q || q.status !== 200 || !q.json || q.json.same || !Array.isArray(q.json.l)) return;
      ver = String(q.json.v || ''); saveSettings({ optout: { v: ver, l: q.json.l } }); use(q.json.l);
    } catch (e) { done(); }
  }
  return { check, chan, person, code, sha, ready };
})();
