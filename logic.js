// Shared rules: runs on the server (multiplayer) and in the browser (solo mode).
export const SPAWN = [0, 1.3, 6];
export const HORROR_ENTRY = [0, 1.3, -28];
export const SAFE_RADIUS = 4;                       // monsters never come this close to SPAWN
export const PORTALS = [
  { x: 0, z: -11, to: HORROR_ENTRY, label: 'THE FACTORY' },
  { x: 0, z: -25.5, to: SPAWN, label: 'BACK TO SPAWN' },
];
export const STAFF_ROOM = { x0: -18.5, x1: -12.5, z0: 1, z1: 7, inside: [-15, 1.3, 4] };

// ---------- map: boxes are [cx,cy,cz, sx,sy,sz, material] ----------
export const BOXES = [];
export const BARS = [];                               // grab with grip to swing
const box = (cx, cy, cz, sx, sy, sz, m = 'wall') => BOXES.push([cx, cy, cz, sx, sy, sz, m]);
const wallX = (z, x0, x1, h = 3.4, m = 'wall') => box((x0 + x1) / 2, h / 2, z, x1 - x0, h, 0.5, m);
const wallZ = (x, z0, z1, h = 3.4, m = 'wall') => box(x, h / 2, (z0 + z1) / 2, 0.5, h, z1 - z0, m);
// hub
box(0, -0.5, 0, 25, 1, 25, 'floor');
wallX(12.25, -12.5, 12.5, 7); wallX(-12.25, -12.5, 12.5, 7); wallZ(12.25, -12.5, 12.5, 7);
wallZ(-12.25, -12.5, 2.8, 7); wallZ(-12.25, 5.2, 12.5, 7); box(-12.25, 5, 4, 0.5, 4, 2.4);
export const SECRET_DOOR = [-12.25, 1.5, 4, 0.5, 3, 2.4, 'wall'];   // solid for everyone except staff
// staff room
box(-15.5, -0.5, 4, 6, 1, 6.5, 'staff'); wallZ(-18.5, 0.75, 7.25, 7, 'staff');
wallX(0.75, -18.5, -12.5, 7, 'staff'); wallX(7.25, -18.5, -12.5, 7, 'staff');
// hub climbing
box(-7, 0.5, -5, 3, 1, 3, 'wood'); box(-9, 1.2, -8, 2.5, 2.4, 2.5, 'wood');
box(7, 0.4, -6, 2, 0.8, 2, 'wood'); box(-5, 1.5, 1, 0.5, 3, 0.5, 'wood');
for (let i = 0; i < 6; i++) BARS.push([-6 + i * 0.7, 2.3, -8, 0.08, 0.08, 1.4]);
// horror wing
box(0, -0.5, -47, 45, 1, 48, 'tile');
wallX(-23.25, -22.5, 22.5, 7); wallX(-70.75, -22.5, 22.5, 7);
wallZ(-22.25, -71, -23, 7); wallZ(22.25, -71, -23, 7);
for (const [z, gaps] of [[-32, [-16, 0, 14]], [-43, [-8, 9]], [-54, [-17, 1, 17]], [-63, [-6, 12]]]) {
  let x = -22;
  for (const g of gaps) { wallX(z, x, g - 1.5); box(g, 3.1, z, 3, 0.6, 0.5); x = g + 1.5; }
  wallX(z, x, 22);
}
for (const [x, z0, z1] of [[-11, -40, -32], [11, -40, -32], [-15, -54, -46], [0, -51, -43], [13, -54, -46], [-9, -63, -57], [6, -63, -57]]) wallZ(x, z0, z1);
for (const [x, z] of [[-19, -36], [5, -37], [18, -48], [-5, -49], [-18, -59], [17, -59], [-2, -68], [10, -68]]) {
  box(x, 0.4, z, 2.2, 0.8, 1.1, 'bed');          // machines
}
for (const [x, z] of [[-20, -68], [20, -68], [20, -28], [-20, -28]]) { box(x, 0.6, z, 2, 1.2, 2, 'wood'); box(x, 1.8, z - 0.5, 1, 1.2, 1, 'wood'); }
for (let i = 0; i < 8; i++) BARS.push([-3 + i * 0.8, 2.4, -59, 0.08, 0.08, 1.6]);

// catwalks to climb onto and escape
for (const [x, z, w, d] of [[-17.5, -38, 7, 1.4], [16, -58.5, 9, 1.4], [0, -66, 10, 1.4], [8, 2, 1.4, 1.4]]) box(x, 2.1, z, w, 0.2, d, 'metal');

// code room in front of the staff door (open on its east side)
wallX(2.55, -12, -9, 3); wallX(5.45, -12, -9, 3);
box(-4.55, 0.2, 8, 0.5, 0.4, 1.9, 'metal');          // computer desk

export const LIGHTS = [[0, 3.5, 4, 0xffc080], [0, 3, -10, 0x9933ff], [8, 3, 6, 0x66ddff], [-15.5, 3, 4, 0x33ff88],
  [0, 3, -27, 0xffb060], [-15, 3, -48, 0xff2222], [13, 3, -58, 0xff5522], [-3, 3, -67, 0x55ff99], [15, 3, -37, 0xffaa44]];

// ---------- cosmetics ----------
export const RARITY = { Common: '#c8c8c8', Rare: '#4aa8ff', Epic: '#b45cff', Legendary: '#ffb627' };
export const COSMETICS = [
  { id: 'hat_purple', name: 'Purple Galaxy Cap', slot: 'hat', rarity: 'Common', price: 40, color: 0x7b2cff },
  { id: 'hat_blue', name: 'Blue Galaxy Cap', slot: 'hat', rarity: 'Common', price: 40, color: 0x2255ff },
  { id: 'hat_wizard', name: 'Nebula Wizard Hat', slot: 'hat', rarity: 'Rare', price: 150, color: 0x4b1d9e },
  { id: 'hat_crown', name: 'Spinning Star Crown', slot: 'hat', rarity: 'Legendary', price: 600, color: 0xffd34d, anim: true },
  { id: 'face_stars', name: 'Star Freckles', slot: 'face', rarity: 'Common', price: 50, color: 0x99eeff },
  { id: 'face_visor', name: 'Galaxy Visor', slot: 'face', rarity: 'Rare', price: 140, color: 0x8a2be2 },
  { id: 'face_void', name: 'Pulsing Void Mask', slot: 'face', rarity: 'Epic', price: 320, color: 0xff33dd, anim: true },
  { id: 'neck_neon', name: 'Neon Collar', slot: 'neck', rarity: 'Common', price: 60, color: 0x00ffee },
  { id: 'neck_halo', name: 'Neon Halo', slot: 'neck', rarity: 'Rare', price: 180, color: 0xff2bd6 },
  { id: 'aura_dust', name: 'Space Particles', slot: 'aura', rarity: 'Epic', price: 280, color: 0x9fd0ff, anim: true },
  { id: 'aura_orbit', name: 'Orbiting Planets', slot: 'aura', rarity: 'Legendary', price: 700, color: 0xff8844, anim: true },
  { id: 'trail_blue', name: 'Blue Star Trail', slot: 'trail', rarity: 'Rare', price: 160, color: 0x44aaff, anim: true },
  { id: 'trail_purple', name: 'Purple Star Trail', slot: 'trail', rarity: 'Epic', price: 260, color: 0xbb55ff, anim: true },
];

export const CRATE_SPOTS = [[9, -9], [-10, 9], [-19, -44], [19, -39], [6, -48], [-6, -58], [19, -67], [-13, -67], [2, -35], [-17, -35]];
const CRATE_COOLDOWN = 45;

export const MONSTER_TYPES = [
  { kind: 'porter', name: 'Sledge', zone: 'hub', home: [-8, -2], walk: 0.9, run: 2.1, see: 5, lose: 9 },
  { kind: 'doll', name: 'Biter', zone: 'hub', home: [8, -3], walk: 1.2, run: 2.5, see: 4.5, lose: 8 },
  { kind: 'ape', name: 'Sawbones', zone: 'wing', home: [-14, -37], walk: 1.3, run: 3.4, see: 11, lose: 17 },
  { kind: 'crawler', name: 'Grinner', zone: 'wing', home: [14, -48], walk: 1.8, run: 4.0, see: 8, lose: 14, hears: 14 },
  { kind: 'tall', name: 'Skull Brute', zone: 'wing', home: [-14, -59], walk: 0.8, run: 2.2, see: 18, lose: 26, ramp: 0.25 },
  { kind: 'stalker', name: 'Rot', zone: 'wing', home: [12, -68], walk: 1.0, run: 4.4, see: 13, lose: 20, shy: true },
];

// ---------- navigation ----------
const CELL = 0.5, MINX = -22, MINZ = -70.5, W = 88, H = 165;
const solid = new Uint8Array(W * H);
for (const [cx, cy, cz, sx, sy, sz] of [...BOXES, SECRET_DOOR]) {
  if (cy + sy / 2 < 0.2 || cy - sy / 2 > 2) continue;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = MINX + i * CELL + CELL / 2, z = MINZ + j * CELL + CELL / 2;
    if (Math.abs(x - cx) < sx / 2 + 0.3 && Math.abs(z - cz) < sz / 2 + 0.3) solid[j * W + i] = 1;
  }
}
const inSafe = (x, z, pad = 0) => Math.hypot(x - SPAWN[0], z - SPAWN[2]) < SAFE_RADIUS + pad;
const cellOf = (x, z) => [Math.floor((x - MINX) / CELL), Math.floor((z - MINZ) / CELL)];
const walkable = (i, j) => i >= 0 && j >= 0 && i < W && j < H && !solid[j * W + i] &&
  !inSafe(MINX + i * CELL + CELL / 2, MINZ + j * CELL + CELL / 2);
export function findPath(ax, az, bx, bz) {
  const [si, sj] = cellOf(ax, az); let [ti, tj] = cellOf(bx, bz);
  if (!walkable(ti, tj)) {                       // nearest open cell to the target
    let best = null, bd = 1e9;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++)
      if (walkable(ti + di, tj + dj) && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = [ti + di, tj + dj]; }
    if (!best) return null; [ti, tj] = best;
  }
  const start = sj * W + si, goal = tj * W + ti;
  const prev = new Int32Array(W * H).fill(-1), q = [start]; prev[start] = start;
  for (let h = 0; h < q.length && prev[goal] < 0; h++) {
    const c = q[h], i = c % W, j = (c / W) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj, n = nj * W + ni;
      if (!walkable(ni, nj) || prev[n] >= 0) continue;
      if (di && dj && (!walkable(i + di, j) || !walkable(i, j + dj))) continue;
      prev[n] = c; q.push(n);
    }
  }
  if (prev[goal] < 0) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push([MINX + (c % W) * CELL + CELL / 2, MINZ + ((c / W) | 0) * CELL + CELL / 2]);
  return path.reverse();
}
export function canSee(ax, ay, az, bx, by, bz) {
  const d = Math.hypot(bx - ax, by - ay, bz - az), n = Math.ceil(d / 0.3);
  for (let k = 1; k < n; k++) {
    const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t;
    for (const [cx, cy, cz, sx, sy, sz] of BOXES)
      if (Math.abs(x - cx) < sx / 2 && Math.abs(y - cy) < sy / 2 && Math.abs(z - cz) < sz / 2) return false;
  }
  return true;
}
const inZone = (zone, z) => zone === 'hub' ? z > -12 : z < -23;

// ---------- world ----------
const ROLE = { player: 0, mod: 1, admin: 2, owner: 3 };
const NEED = { info: 1, mute: 1, kick: 1, reports: 1, monsters: 1, tempban: 2, goto: 2, unban: 3, freeze: 3 };
const newProfile = (name) => ({ name, coins: 0, owned: [], equipped: {}, stats: { crates: 0, caught: 0, seconds: 0, metres: 0, earned: 0 } });
export const levelOf = (p) => 1 + Math.floor(Math.sqrt((p.stats.crates * 3 + p.stats.seconds / 60) / 6));

export class World {
  // db: { profiles:{}, bans:{}, reports:[] }   save(): persist it
  constructor(db, save, { random = Math.random } = {}) {
    this.db = db; this.save = save; this.random = random;
    this.players = new Map(); this.nextId = 1; this.time = 0; this.frozen = false;
    this.crates = CRATE_SPOTS.map(([x, z], id) => ({ id, x, z, readyAt: 0 }));
    this.monsters = MONSTER_TYPES.map((t, id) => ({ ...t, id, x: t.home[0], z: t.home[1], yaw: 0, state: 'patrol', target: 0, path: [], think: 0, lost: 0, chaseT: 0, seen: null }));
  }
  join({ account, name, role = 'player', ip = '' }, send, close = () => {}) {
    const now = Date.now();
    const ban = this.db.bans[account] || this.db.bans['ip:' + ip];
    if (ban && ban.until > now) { send({ t: 'kicked', why: `Banned for ${Math.ceil((ban.until - now) / 60000)} more min: ${ban.why}` }); close(); return null; }
    for (const o of this.players.values()) if (o.account === account) { this.kick(o, 'Joined from another window'); }
    name = String(name || 'Guest').replace(/[^\w \-]/g, '').trim().slice(0, 14) || 'Guest';
    const prof = this.db.profiles[account] ||= newProfile(name);
    prof.name = name;
    const p = { id: this.nextId++, account, ip, name, role: ROLE[role] || 0, prof, send, close, head: [...SPAWN], hands: [[0, 0, 0], [0, 0, 0]], yaw: 0, muted: false, graceUntil: this.time + 3, lastMove: this.time, lastReport: -99, warpUntil: this.time + 1 };
    this.players.set(p.id, p);
    send({ t: 'welcome', id: p.id, role: p.role, profile: prof, crates: this.crates.map(c => c.readyAt <= this.time) });
    this.board(); this.save(); return p;
  }
  leave(p) { if (this.players.delete(p.id)) { this.all({ t: 'left', id: p.id }); this.save(); } }
  kick(p, why) { p.send({ t: 'kicked', why }); this.leave(p); p.close(); }
  all(m) { for (const p of this.players.values()) p.send(m); }
  board() {
    const top = Object.values(this.db.profiles).sort((a, b) => b.coins - a.coins).slice(0, 8).map(p => [p.name, p.coins, levelOf(p)]);
    this.all({ t: 'board', top });
  }
  me(p) { p.send({ t: 'profile', profile: p.prof }); }
  warp(p, pos) { p.head = [...pos]; p.warpUntil = this.time + 1; p.send({ t: 'warp', pos }); }

  msg(p, m) {
    if (!this.players.has(p.id) || !m || typeof m !== 'object') return;
    const num3 = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite);
    switch (m.t) {
      case 'pose': {
        if (!num3(m.head) || !num3(m.l) || !num3(m.r)) return;
        const d = Math.hypot(m.head[0] - p.head[0], m.head[2] - p.head[2]);
        const portal = PORTALS.some(o => Math.hypot(p.head[0] - o.x, p.head[2] - o.z) < 3 && Math.hypot(m.head[0] - o.to[0], m.head[2] - o.to[2]) < 2);
        const dt = Math.max(this.time - p.lastMove, 0.05);
        if (this.time < p.warpUntil) { if (d > 2) return; }           // stale pose from before a teleport
        else if (!portal && d > 12 * dt + 1) return this.warp(p, p.head);       // speed hack
        p.lastMove = this.time; p.prof.stats.metres += d;
        p.moving = !portal && d / dt > 0.8; if (portal) p.graceUntil = this.time + 2; p.head = m.head; p.hands = [m.l, m.r]; p.yaw = +m.yaw || 0;
        const s = STAFF_ROOM, [x, , z] = p.head;
        if (p.role < 1 && x < s.x1 - 0.1 && x > s.x0 && z > s.z0 && z < s.z1) this.warp(p, SPAWN);
        break;
      }
      case 'exit': if (p.role > 0 || p.head[1] < -3) this.warp(p, SPAWN); break;
      case 'open': {
        const c = this.crates[m.id];
        if (!c || c.readyAt > this.time || Math.hypot(p.head[0] - c.x, p.head[2] - c.z) > 2.2 || p.head[1] > 3) return;
        const r = this.random(), coins = r > 0.95 ? 150 : 10 + Math.floor(this.random() * 41);
        c.readyAt = this.time + CRATE_COOLDOWN;
        p.prof.coins += coins; p.prof.stats.crates++; p.prof.stats.earned += coins;
        this.all({ t: 'crate', id: c.id, ready: false, by: p.id, coins });
        this.me(p); this.board(); this.save(); break;
      }
      case 'buy': {
        const item = COSMETICS.find(c => c.id === m.id);
        if (!item || p.prof.owned.includes(item.id)) return;
        if (p.prof.coins < item.price) return p.send({ t: 'note', text: 'Not enough coins' });
        p.prof.coins -= item.price; p.prof.owned.push(item.id); p.prof.equipped[item.slot] = item.id;
        this.me(p); this.board(); this.save(); break;
      }
      case 'equip': {
        const item = COSMETICS.find(c => c.id === m.id);
        if (!item || !p.prof.owned.includes(item.id)) return;
        if (p.prof.equipped[item.slot] === item.id) delete p.prof.equipped[item.slot];
        else p.prof.equipped[item.slot] = item.id;
        this.me(p); this.save(); break;
      }
      case 'report': {
        const o = this.players.get(m.id);
        if (!o || o === p || this.time - p.lastReport < 20) return p.send({ t: 'note', text: 'Report not sent (wait 20s between reports)' });
        p.lastReport = this.time;
        this.db.reports.push({ at: Date.now(), by: p.name, who: o.name, account: o.account, why: String(m.why || 'Other').slice(0, 30) });
        if (this.db.reports.length > 100) this.db.reports.shift();
        p.send({ t: 'note', text: 'Report sent to staff' }); this.save(); break;
      }
      case 'staff': return this.staff(p, m);
      case 'name': {
        const name = String(m.name || '').replace(/[^\w \-]/g, '').trim().slice(0, 14);
        if (!name) return;
        p.name = p.prof.name = name; p.send({ t: 'note', text: 'Name saved: ' + name });
        this.me(p); this.board(); this.save(); break;
      }
      case 'code': {                                  // the server decides; the browser never knows the codes
        if (!this.checkCode) return p.send({ t: 'note', text: 'Staff codes need the online server' });
        const role = ROLE[this.checkCode(p, String(m.code || ''))] || 0;
        if (!role) return p.send({ t: 'note', text: 'Wrong code' });
        p.role = Math.max(p.role, role); p.send({ t: 'role', role: p.role });
        p.send({ t: 'note', text: 'Staff door unlocked' }); break;
      }
      case 'rtc': {                                   // voice chat signalling
        const o = this.players.get(m.to);
        if (o) o.send({ t: 'rtc', from: p.id, data: m.data });
        break;
      }
    }
  }

  staff(p, m) {
    const need = NEED[m.cmd];
    if (!need || p.role < need) return p.send({ t: 'note', text: 'Not allowed' });
    const out = text => p.send({ t: 'staffinfo', lines: Array.isArray(text) ? text : [text] });
    if (m.cmd === 'reports') return out(this.db.reports.slice(-8).reverse().map(r => `${r.who}: ${r.why} (by ${r.by})`).concat(this.db.reports.length ? [] : ['No reports']));
    if (m.cmd === 'monsters') return out(this.monsters.map(k => `${k.name}: ${this.frozen ? 'frozen' : k.state}${k.target ? ' > ' + (this.players.get(k.target)?.name || '') : ''} @ ${k.x.toFixed(0)},${k.z.toFixed(0)}`));
    if (m.cmd === 'freeze') { this.frozen = !this.frozen; return out('Monsters ' + (this.frozen ? 'frozen' : 'active')); }
    if (m.cmd === 'unban') { const n = Object.keys(this.db.bans).length; this.db.bans = {}; this.save(); return out(`Cleared ${n} ban entries`); }
    const o = this.players.get(m.id);
    if (!o) return out('Pick a player first');
    if (m.cmd === 'info') return out([`${o.name} (#${o.id})`, `Coins ${o.prof.coins}  Level ${levelOf(o.prof)}`, `Crates ${o.prof.stats.crates}  Caught ${o.prof.stats.caught}`, `Muted: ${o.muted ? 'yes' : 'no'}  Role: ${Object.keys(ROLE)[o.role]}`, `Items: ${o.prof.owned.length}`]);
    if (m.cmd === 'goto') { this.warp(p, [o.head[0], o.head[1] + 0.3, o.head[2]]); return out('Teleported to ' + o.name); }
    if (o.role >= p.role) return out('Cannot act on equal or higher staff');
    if (m.cmd === 'mute') { o.muted = !o.muted; o.send({ t: 'note', text: o.muted ? 'You were muted by staff' : 'You were unmuted' }); return out(`${o.name} ${o.muted ? 'muted' : 'unmuted'}`); }
    if (m.cmd === 'kick') { this.kick(o, 'Kicked by staff'); return out('Kicked ' + o.name); }
    if (m.cmd === 'tempban') {
      const ban = { until: Date.now() + 30 * 60000, why: 'Temporary ban by staff' };
      this.db.bans[o.account] = ban; if (o.ip) this.db.bans['ip:' + o.ip] = ban;
      this.kick(o, 'Banned for 30 minutes'); this.save(); return out('Banned ' + o.name + ' for 30 min');
    }
  }

  tick(dt) {
    this.time += dt;
    for (const c of this.crates) if (c.readyAt && c.readyAt <= this.time) { c.readyAt = 0; this.all({ t: 'crate', id: c.id, ready: true }); }
    for (const p of this.players.values()) p.prof.stats.seconds += dt;
    if (!this.frozen) for (const k of this.monsters) this.think(k, dt);
    if ((this.sendIn = (this.sendIn || 0) - dt) > 0) return;
    this.sendIn = 0.09;
    this.all({
      t: 'state',
      m: this.monsters.map(k => [+k.x.toFixed(2), +k.z.toFixed(2), +k.yaw.toFixed(2), k.state]),
      p: [...this.players.values()].map(p => ({ id: p.id, name: p.name, head: p.head, l: p.hands[0], r: p.hands[1], yaw: p.yaw, eq: p.prof.equipped, muted: p.muted, role: p.role })),
    });
  }

  think(k, dt) {
    const ok = p => this.time > p.graceUntil && inZone(k.zone, p.head[2]) && !(p.head[0] < STAFF_ROOM.x1 && p.head[0] > STAFF_ROOM.x0 && p.head[2] > STAFF_ROOM.z0 && p.head[2] < STAFF_ROOM.z1) && !inSafe(p.head[0], p.head[2]);
    const dist = p => Math.hypot(p.head[0] - k.x, p.head[2] - k.z);
    const eye = k.kind === 'crawler' ? 0.6 : 1.7;
    const sees = p => canSee(k.x, eye, k.z, ...p.head);
    let prey = this.players.get(k.target);
    if (prey && (!ok(prey) || dist(prey) > k.lose)) prey = null;
    if (prey) { if (sees(prey)) { k.lost = 0; k.seen = [prey.head[0], prey.head[2]]; } else if ((k.lost += dt) > 5) prey = null; }
    if (!prey) {
      for (const p of this.players.values())
        if (ok(p) && ((dist(p) < k.see && sees(p)) || (k.hears && p.moving && dist(p) < k.hears)) && (!prey || dist(p) < dist(prey))) prey = p;
      if (prey) { k.lost = 0; k.chaseT = 0; k.seen = [prey.head[0], prey.head[2]]; k.think = 0; }
      else if (k.target) { k.path = []; k.think = 0; }
    }
    k.target = prey ? prey.id : 0;
    k.state = prey ? 'chase' : 'patrol';
    // Rot freezes while anyone is looking at it
    if (k.shy && [...this.players.values()].some(p => {
      const dx = k.x - p.head[0], dz = k.z - p.head[2], d = Math.hypot(dx, dz);
      return d < 18 && d > 0.1 && (-Math.sin(p.yaw) * dx - Math.cos(p.yaw) * dz) / d > 0.75 && sees(p);
    })) { k.state = 'frozen'; return; }

    if ((k.think -= dt) <= 0) {
      if (prey) { k.path = findPath(k.x, k.z, ...k.seen) || []; k.think = 0.4; }
      else if (!k.path.length) {
        const gx = k.home[0] + (this.random() - 0.5) * (k.zone === 'hub' ? 8 : 18);
        const gz = k.home[1] + (this.random() - 0.5) * (k.zone === 'hub' ? 8 : 14);
        k.path = inZone(k.zone, gz) ? findPath(k.x, k.z, gx, gz) || [] : [];
        k.think = 1 + this.random() * 2;
      }
    }
    if (prey) k.chaseT += dt;
    let step = (prey ? k.run + (k.ramp ? Math.min(k.chaseT * k.ramp, 2) : 0) : k.walk) * dt;
    if (k.kind === 'doll') step *= 1 + 0.6 * Math.sin(this.time * 7);   // hopping gait
    while (step > 0 && k.path.length) {
      const [wx, wz] = k.path[0], dx = wx - k.x, dz = wz - k.z, d = Math.hypot(dx, dz);
      if (d > 0.01) {
        let turn = Math.atan2(dx, dz) - k.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        k.yaw += turn * Math.min(1, dt * 9);
      }
      if (d <= step) { k.x = wx; k.z = wz; step -= d; k.path.shift(); }
      else { k.x += dx / d * step; k.z += dz / d * step; step = 0; }
    }
    const reach = k.kind === 'tall' ? 3 : k.kind === 'crawler' ? 1.7 : 2.3;
    for (const p of this.players.values())
      if (ok(p) && dist(p) < 0.85 && p.head[1] < reach) {
        p.prof.stats.caught++; p.graceUntil = this.time + 6;
        p.send({ t: 'caught', by: k.id }); this.warp(p, SPAWN); this.me(p); this.save();
        k.target = 0; k.path = []; k.x = k.home[0]; k.z = k.home[1];
      }
  }
}
