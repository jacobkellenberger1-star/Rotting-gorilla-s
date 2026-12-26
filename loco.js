// Gorilla-style arm locomotion. All vectors are [x,y,z] in world space.
export const HAND_R = 0.07, HEAD_R = 0.18, BODY_R = 0.2, BODY_DROP = 0.45, ARM = 1.25;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = a => Math.hypot(a[0], a[1], a[2]);

// Push a sphere out of one box; returns the surface normal or null
function pushOut(p, r, b) {
  const q = [0, 1, 2].map(i => Math.max(b[i] - b[i + 3] / 2, Math.min(p[i], b[i] + b[i + 3] / 2)));
  const d = sub(p, q), l = len(d);
  if (l >= r) return null;
  if (l > 1e-6) { const n = mul(d, 1 / l); for (let i = 0; i < 3; i++) p[i] = q[i] + n[i] * r; return n; }
  let axis = 0, sign = 1, best = 1e9;                  // centre is inside the box
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) {
    const depth = b[i + 3] / 2 - s * (p[i] - b[i]);
    if (depth < best) { best = depth; axis = i; sign = s; }
  }
  p[axis] = b[axis] + sign * (b[axis + 3] / 2 + r);
  const n = [0, 0, 0]; n[axis] = sign; return n;
}
// Move a sphere in small steps. stick=true stops at first contact.
export function sweep(from, to, r, boxes, stick) {
  const d = sub(to, from), steps = Math.max(1, Math.ceil(len(d) / (r * 0.6))), inc = mul(d, 1 / steps);
  let p = [...from], normal = null;
  for (let s = 0; s < steps; s++) {
    p = add(p, inc);
    for (const b of boxes) normal = pushOut(p, r, b) || normal;
    if (normal && stick) break;
  }
  return { p, normal };
}

export class Locomotion {
  constructor(boxes, bars = []) { this.boxes = boxes; this.bars = bars; this.reset(); }
  reset() { this.hands = [null, null]; this.vel = [0, 0, 0]; this.history = []; this.wasTouching = false; }
  // head, real[2]: positions from tracking + rig. grip[2]: booleans. Returns how far to move the rig.
  step(head, real, grip, dt) {
    dt = Math.min(dt, 1 / 30);
    let move = [0, 0, 0];
    const chest = [head[0], head[1] - 0.15, head[2]];
    const target = real.map(h => { const d = sub(h, chest), l = len(d); return l > ARM ? add(chest, mul(d, ARM / l)) : h; });
    const pushes = [], sounds = [];
    for (let i = 0; i < 2; i++) {
      const h = this.hands[i] ||= { p: sweep(chest, target[i], HAND_R, this.boxes, true).p, n: null, anchor: false };
      const nearBar = this.bars.some(b => [0, 1, 2].every(a => Math.abs(target[i][a] - b[a]) < b[a + 3] / 2 + 0.14));
      if (grip[i] && (h.anchor || h.n || nearBar)) {         // climbing and swinging
        if (!h.anchor) { h.anchor = true; h.p = h.n ? h.p : [...target[i]]; sounds.push(i); }
        pushes.push(sub(h.p, target[i])); continue;
      }
      h.anchor = false;
      // a tiny press into the surface keeps contact while dragging along it
      const want = h.n ? sub(target[i], mul(h.n, 0.012)) : target[i];
      const r = sweep(h.p, want, HAND_R, this.boxes, true);
      if (r.normal) {
        if (!h.n) sounds.push(i);
        h.p = r.p; h.n = r.normal; pushes.push(sub(h.p, target[i]));
        if (len(sub(h.p, target[i])) > 0.9) { h.p = [...target[i]]; h.n = null; pushes.pop(); }
      } else { h.n = null; h.p = [...target[i]]; }
    }
    const touching = pushes.length > 0;
    if (touching) {
      for (const p of pushes) move = add(move, mul(p, 1 / pushes.length));
      this.history.push(mul(move, 1 / dt)); if (this.history.length > 8) this.history.shift();
      this.vel = [0, 0, 0];
    } else {
      if (this.wasTouching && this.history.length) {          // launch with recent hand speed
        let v = this.history.reduce(add, [0, 0, 0]); v = mul(v, 1.2 / this.history.length);
        const s = len(v);
        this.vel = s > 0.6 ? mul(v, Math.min(1, 7.5 / s)) : [0, 0, 0];
        this.history = [];
      }
      this.vel[1] -= 9.8 * dt;
      move = mul(this.vel, dt);
    }
    this.wasTouching = touching;
    // head and body cannot pass through things
    let total = move;
    for (const [drop, r] of [[0, HEAD_R], [BODY_DROP, BODY_R]]) {
      const from = [head[0], head[1] - drop, head[2]], res = sweep(from, add(from, total), r, this.boxes, false);
      total = sub(res.p, from);
      const n = res.normal;
      if (n) {
        const into = this.vel[0] * n[0] + this.vel[1] * n[1] + this.vel[2] * n[2];
        if (into < 0) this.vel = sub(this.vel, mul(n, into));
        if (n[1] > 0.7) { const f = Math.max(0, 1 - 8 * dt); this.vel[0] *= f; this.vel[2] *= f; }
      }
    }
    return { move: total, hands: this.hands.map(h => h.p), sounds, touching };
  }
}
