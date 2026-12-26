// Multiplayer server: serves the game, runs monsters, holds coins and staff permissions.
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { World } from './logic.js';

const PORT = process.env.PORT || 8080;
const { UPSTASH_REDIS_REST_URL: URL_, UPSTASH_REDIS_REST_TOKEN: TOKEN } = process.env;
const FILE = process.env.SAVE_FILE || 'save.json';
const codes = [['owner', process.env.OWNER_CODE], ['admin', process.env.ADMIN_CODE], ['mod', process.env.MOD_CODE]];

async function redis(cmd) {
  const r = await fetch(URL_, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error(j.error || r.status);
  return j.result;
}
let raw = null;
if (URL_) raw = await redis(['GET', 'nightward']);      // fail loudly rather than overwrite saves
else if (fs.existsSync(FILE)) raw = fs.readFileSync(FILE, 'utf8');
const db = { profiles: {}, bans: {}, reports: [], ...(raw ? JSON.parse(raw) : {}) };

let dirty = false;
async function flush() {
  if (!dirty) return; dirty = false;
  try {
    const s = JSON.stringify(db);
    if (URL_) await redis(['SET', 'nightward', s]);
    else { fs.writeFileSync(FILE + '.tmp', s); fs.renameSync(FILE + '.tmp', FILE); }
  } catch (e) { dirty = true; console.error('save failed:', e.message); }
}
setInterval(flush, 5000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { dirty = true; await flush(); process.exit(0); });

const world = new World(db, () => { dirty = true; });
const FILES = { '/': 'index.html', '/index.html': 'index.html', '/game.js': 'game.js', '/logic.js': 'logic.js', '/loco.js': 'loco.js', '/model.js': 'model.js' };
const server = http.createServer((req, res) => {
  const f = FILES[req.url.split('?')[0]];             // only these files are ever served
  if (!f) { res.writeHead(404); return res.end('not found'); }
  res.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  fs.createReadStream(new URL(f, import.meta.url)).pipe(res);
});

const fails = new Map();                               // wrong staff code limiter
const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 24);
// staff codes: letters and numbers, 6 or more, not case sensitive; 5 wrong tries locks out for 10 minutes
world.checkCode = (p, code) => {
  if ((fails.get(p.ip) || 0) >= 5) return 'player';
  const hit = codes.find(([, c]) => c && c.length >= 6 && hash(c.toUpperCase()) === hash(code.toUpperCase()));
  if (!hit) fails.set(p.ip, (fails.get(p.ip) || 0) + 1);
  return hit ? hit[0] : 'player';
};
new WebSocketServer({ server, maxPayload: 20000 }).on('connection', (ws, req) => {
  const ip = hash((req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',').pop().trim());
  let player = null, budget = 100;
  const refill = setInterval(() => { budget = 100; }, 1000);
  ws.on('message', data => {
    if (--budget < 0) return;
    try {
      const m = JSON.parse(data);
      if (player) return world.msg(player, m);
      if (m.t !== 'hello' || typeof m.secret !== 'string' || m.secret.length < 16) return;
      player = world.join({ account: hash(m.secret), name: m.name, ip }, msg => ws.readyState === 1 && ws.send(JSON.stringify(msg)), () => ws.close());
    } catch (e) { console.error(e.message); }
  });
  ws.on('close', () => { clearInterval(refill); if (player) world.leave(player); });
});
setInterval(() => fails.clear(), 10 * 60000);

let last = Date.now();
setInterval(() => { const now = Date.now(); world.tick(Math.min((now - last) / 1000, 0.2)); last = now; }, 66);
server.listen(PORT, () => console.log(`Night Shift on port ${PORT} (${URL_ ? 'Upstash' : 'file'} saves)`));
