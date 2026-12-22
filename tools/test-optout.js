// The opt-out list against real log files: node tools/test-optout.js
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), make = require('../optout'), { code } = make;
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'opt-')), logs = path.join(T, 'logs'), z = (x) => String(x).padStart(2, '0');
const localDay = (ms = Date.now()) => { const d = new Date(ms); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const put = (ch, day, t) => { fs.mkdirSync(path.join(logs, ch), { recursive: true }); fs.writeFileSync(path.join(logs, ch, day + '.log'), t); }, get = (ch, day) => { try { return fs.readFileSync(path.join(logs, ch, day + '.log'), 'utf8'); } catch (e) { return null; } };
const today = localDay(), old = localDay(Date.now() - 3 * 864e5), names = { cur: { 77: ['dana', 1, 1], 88: ['bob', 1, 1] }, past: { 77: [['olddana', 1, 1]] } }; const errs = [];
const O = make({ logsDir: () => logs, doneFile: () => path.join(T, 'done.json'), localDay, onChange() {}, diag: (k, e) => errs.push(k + ' ' + e), namesOf: (ids) => Object.keys(names.cur).filter((i) => ids.has(code('id', i))).flatMap((i) => [names.cur[i][0], ...(names.past[i] || []).map((x) => x[0])]), forgetNames: (ids) => Object.keys(names.cur).forEach((i) => { if (ids.has(code('id', i))) { delete names.cur[i]; delete names.past[i]; } }) });
const dana = (f = 2) => [code('id', 77), [code('name', 'dana'), code('name', 'ダナ')], f, 0], kito = (f, p) => [code('id', 5), [code('name', 'kito')], f, p || 0];
(async () => {
  const L = '[10:00:00] Bob: hi Dana\n[10:00:01] Dana: my message\n[10:00:02] OldDana: earlier name\n[10:00:03] ダナ: display name\n[10:00:04] Danalyn: not her\n[10:00:05] Dana subscribed at Tier 1. hello\n[10:00:06] * oldie timed out Dana for 10 minutes\n[10:00:07] Bob: Dana: quoted\n';
  const want = '[10:00:00] Bob: hi Dana\n[10:00:04] Danalyn: not her\n[10:00:06] * oldie timed out Dana for 10 minutes\n[10:00:07] Bob: Dana: quoted\n';
  put('vonarc', old, L); put('vonarc', today, L); put('juno', old, '[10:00:01] Dana: only hers\n'); put('kito', old, L); put('app_debug', old, '[10:00:01] Dana: debug\n');
  await O.set([dana()]); assert.equal(get('vonarc', old), want); assert.equal(get('vonarc', today), want); assert.equal(get('juno', old), null); assert.ok(get('app_debug', old)); assert.equal(names.cur[77], undefined); assert.ok(names.cur[88]);
  // the same list again doesn't read the files again; opting out, in, and out does
  put('vonarc', old, L); await O.set([dana()]); assert.equal(get('vonarc', old), L); await O.set([]); await O.set([dana()]); assert.notEqual(get('vonarc', old), L);
  // a blocked channel is hidden but not deleted; a purge deletes up to that moment, once
  await O.set([dana(), kito(1)]); assert.equal(O.channelBlocked('Kito'), true); assert.equal(O.channelBlocked('vonarc'), false); assert.ok(get('kito', old));
  const d = new Date(), at = d.getTime(), hh = (s) => { const x = new Date(at + s * 1000); return `${z(x.getHours())}:${z(x.getMinutes())}:${z(x.getSeconds())}`; };
  if (localDay(at - 60000) === today && localDay(at + 60000) === today) {
    put('kito', today, `[${hh(-60)}] Bob: before\n[${hh(60)}] Bob: after\n`); await O.set([kito(0, at)]); assert.equal(get('kito', old), null); assert.equal(get('kito', today), `[${hh(60)}] Bob: after\n`); assert.ok(get('vonarc', old)); assert.equal(O.channelBlocked('kito'), false);
    put('kito', old, L); await O.set([kito(0, at)]); assert.equal(get('kito', old), L); await O.set([kito(0, at + 1000)]); assert.equal(get('kito', old), null);
  }
  await O.set('rubbish'); await O.set([[1, 2], ['../x', []], null]); assert.deepEqual(errs, []);
  // speed: a big log
  const big = Array.from({ length: 400000 }, (x, i) => `[10:00:00] User${i % 5000}: message number ${i}`).join('\n') + '\n'; put('big', old, big); const t = Date.now(); await O.set([[code('id', 9), [code('name', 'user42')], 2, 0]]); assert.ok(!/User42:/.test(get('big', old))); console.log('app opt-out: ok, 400,000 lines in', Date.now() - t, 'ms');
})().catch((e) => { console.error(e); process.exit(1); });
