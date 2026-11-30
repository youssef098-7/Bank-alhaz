'use strict';
// سيرفر بنك الحظ: بدون أي مكتبات خارجية، محتاج Node 18 أو أحدث.
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const G = require('./game.js');
const PORT = process.env.PORT || 3000;

const FILES = {};
for (const [url, f, type] of [['/', 'index.html', 'text/html; charset=utf-8'], ['/game.js', 'game.js', 'text/javascript; charset=utf-8']])
  FILES[url] = { body: fs.readFileSync(path.join(__dirname, f)), type };
FILES['/index.html'] = FILES['/'];

const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'"
};
const rooms = new Map();
const rnd = n => crypto.randomBytes(n).toString('hex');
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const newCode = () => { let c; do { c = Array.from(crypto.randomBytes(4), b => ABC[b % ABC.length]).join(''); } while (rooms.has(c)); return c; };

// الوقت اللي الشاشات محتاجاه تخلّص الأنيميشن (الزهر + نط النقطة + الكارت + القفص)
function busy(a, b) {
  let w = 0;
  b.pl.forEach((p, i) => { const o = a.pl[i]; if (!o) return; const n = (p.p - o.p + 28) % 28; if (n && n <= 15 && !(p.j && p.p === 7)) w = Math.max(w, 800 + n * 260 + 300); });
  let t = (b.k || 0) !== (a.k || 0) ? Math.max(900, w) : 0;
  if ((b.cn || 0) !== (a.cn || 0)) t += 5300;
  if (b.pl.some((p, i) => a.pl[i] && p.j && !a.pl[i].j)) t += 3400;
  return t;
}
function push(r) {
  r.at = Date.now();
  const d = 'data: ' + JSON.stringify(r.g) + '\n\n';
  for (const c of r.cl) c.write(d);
  clearTimeout(r.timer);
  const x = r.g;
  if (x.ph === 'play' && x.pl[x.t].b) r.timer = setTimeout(() => botStep(r), Math.max(1000, r.next - Date.now()));
}
function run(r, k) {
  const x = G.clone(r.g);
  G.acts[k](x);
  r.next = Math.max(r.next, Date.now() + busy(r.g, x));
  r.g = x;
  push(r);
}
function botStep(r) {
  const x = r.g;
  if (x.ph !== 'play') return;
  const P = x.pl[x.t];
  if (!P.b) return;
  run(r, !x.r ? 'roll' : (x.pend != null && P.m >= G.S[x.pend][2] + 150) ? 'buy' : 'end');
}
function can(r, pid, k) {
  const x = r.g;
  if (k === 'start') return pid === x.host && x.ph === 'lobby' && x.pl.length > 1;
  if (k === 'bot') return pid === x.host && x.ph === 'lobby' && x.pl.length < 6;
  const P = x.pl[x.t];
  if (x.ph !== 'play' || !P || P.id !== pid || P.b) return false;
  if (k === 'roll') return !x.r;
  if (k === 'buy') return !!x.r && x.pend != null && P.m >= G.S[x.pend][2];
  if (k === 'end') return !!x.r;
  return false;
}
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC }); res.end(JSON.stringify(obj)); };
const readBody = req => new Promise((ok, no) => {
  let s = '';
  req.on('data', c => { s += c; if (s.length > 2048) { no(new Error('big')); req.destroy(); } });
  req.on('end', () => { try { ok(JSON.parse(s || '{}')); } catch (e) { no(e); } });
  req.on('error', no);
});
const auth = (r, pid, token) => !!r && typeof token === 'string' && typeof pid === 'string' && r.tok[pid] === token;

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  try {
    if (req.method === 'GET' && FILES[p]) {
      res.writeHead(200, { 'Content-Type': FILES[p].type, 'Cache-Control': 'no-cache', ...SEC });
      return res.end(FILES[p].body);
    }
    if (req.method === 'GET' && p === '/api/events') {
      const r = rooms.get(String(u.searchParams.get('code') || '').toUpperCase());
      if (!auth(r, u.searchParams.get('pid'), u.searchParams.get('token'))) return json(res, 404, { error: 'الغرفة مش موجودة' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no', ...SEC });
      res.write('retry: 2000\n\n');
      r.cl.add(res);
      res.write('data: ' + JSON.stringify(r.g) + '\n\n');
      req.on('close', () => r.cl.delete(res));
      return;
    }
    if (req.method === 'POST' && p === '/api/join') {
      const b = await readBody(req), create = !!b.create;
      const name = String(b.name || '').replace(/[\u0000-\u001f<>&"']/g, '').trim().slice(0, 14);
      if (!name) return json(res, 400, { error: 'اكتب اسمك' });
      let code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), r;
      if (create) {
        if (rooms.size >= 300) return json(res, 503, { error: 'السيرفر مشغول، جرّب بعد شوية' });
        code = newCode();
        r = { g: { ph: 'lobby', host: null, pl: [], t: 0, own: {}, d: [1, 1], r: 0, pend: null, log: [], w: null, k: 0, cn: 0 }, tok: Object.create(null), cl: new Set(), at: Date.now(), next: 0, timer: null };
        rooms.set(code, r);
      } else r = rooms.get(code);
      if (!r) return json(res, 404, { error: 'الغرفة دي مش موجودة' });
      if (r.g.ph !== 'lobby') return json(res, 409, { error: 'اللعبة في الغرفة دي بدأت' });
      if (r.g.pl.length >= 6) return json(res, 409, { error: 'الغرفة اكتملت' });
      const pid = 'p' + rnd(4), token = rnd(12);
      r.tok[pid] = token;
      if (!r.g.host) r.g.host = pid;
      r.g.pl.push({ id: pid, n: name, c: r.g.pl.length, p: 0, m: 1500, j: 0, o: 0 });
      push(r);
      return json(res, 200, { code, pid, token });
    }
    if (req.method === 'POST' && p === '/api/act') {
      const b = await readBody(req), r = rooms.get(String(b.code || '').toUpperCase()), k = String(b.action || '');
      if (!auth(r, b.pid, b.token)) return json(res, 403, { error: 'مش مسموح' });
      if (!can(r, b.pid, k)) return json(res, 409, { error: 'الحركة دي مش متاحة دلوقتي' });
      run(r, k);
      return json(res, 200, { ok: 1 });
    }
    json(res, 404, { error: 'مش موجود' });
  } catch (e) {
    if (!res.headersSent) json(res, 400, { error: 'طلب غلط' });
  }
}).listen(PORT, () => console.log('شغّال على http://localhost:' + PORT));

setInterval(() => { for (const r of rooms.values()) for (const c of r.cl) c.write(': ping\n\n'); }, 15000);
setInterval(() => {
  for (const [code, r] of rooms) if (!r.cl.size && Date.now() - r.at > 2 * 3600e3) { clearTimeout(r.timer); rooms.delete(code); }
}, 600000);
