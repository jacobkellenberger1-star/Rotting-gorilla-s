import * as THREE from 'three';
import * as L from './logic.js';
import { Locomotion } from './loco.js';
import PM from './model.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };

// ---------- renderer and scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true;
renderer.xr.setFoveation(1);
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0806);
scene.fog = new THREE.FogExp2(0x1c130c, 0.05);
const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 80);
const rig = new THREE.Group(); rig.add(camera); scene.add(rig);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
scene.add(new THREE.HemisphereLight(0xd8c3a8, 0x2a1a12, 1.5));
for (const [x, y, z, c] of L.LIGHTS) { const l = new THREE.PointLight(c, 14, 14, 1.8); l.position.set(x, y, z); scene.add(l); }

// ---------- your player model ----------
const loadTex = url => { const t = new THREE.TextureLoader().load(url); t.colorSpace = THREE.SRGBColorSpace; return t; };
const FUR = loadTex(PM.fur), FACE = loadTex(PM.face);
function modelPart(name, color) {
  const group = new THREE.Group();
  for (const [kind, d] of Object.entries(PM.parts[name])) {
    const g = new THREE.BufferGeometry();
    for (const [a, v, n] of [['position', d.p, 3], ['normal', d.n, 3], ['uv', d.u, 2]]) g.setAttribute(a, new THREE.Float32BufferAttribute(v, n));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: kind === 'face' ? FACE : FUR, color: kind === 'face' ? 0xffffff : color, side: THREE.DoubleSide }));
    m.userData.model = true; group.add(m);
  }
  return group;
}

// ---------- textures and helpers ----------
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function surface(base, line, grid, extra) {
  return canvasTex(128, 128, g => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${Math.random() < .3 ? '110,50,15' : '0,0,0'},${Math.random() * 0.3})`; g.fillRect(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 5, 2 + Math.random() * 3); }
    g.fillStyle = line;
    extra?.(g);
    if (grid) for (let i = 0; i <= 128; i += grid) { g.fillRect(i - 1, 0, 2, 128); g.fillRect(0, i - 1, 128, 2); }
  });
}
const bricks = g => { for (let y = 0; y < 128; y += 16) { g.fillRect(0, y, 128, 2); for (let x = (y / 16 % 2) * 16; x < 128; x += 32) g.fillRect(x, y, 2, 16); } };
const rivets = g => { for (let x = 6; x < 128; x += 64) for (let y = 6; y < 128; y += 64) for (const [a, b] of [[0, 0], [50, 0], [0, 50], [50, 50]]) { g.beginPath(); g.arc(x + a, y + b, 3, 0, 7); g.fill(); } };
const hazard = g => { g.fillStyle = '#d8a417'; for (let x = -32; x < 160; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 40, 24); g.lineTo(x + 24, 24); g.fill(); } };
const TEX = { wall: surface('#7b4a3c', '#3b2a26', 0, bricks), floor: surface('#5d5a55', '#34322f', 64), tile: surface('#65574a', '#2b231d', 64, rivets), wood: surface('#8a6a38', '#3d2a1a', 32), bed: surface('#3b3f42', '#15171a', 16, hazard), staff: surface('#2c6b4a', '#133524', 32), metal: surface('#6b7276', '#2a2e31', 32, rivets) };
const unit = new THREE.BoxGeometry(1, 1, 1);
const lambert = o => new THREE.MeshLambertMaterial(o);
// one InstancedMesh per material keeps draw calls low on Quest; UVs scale with box size
for (const name of Object.keys(TEX)) {
  const list = L.BOXES.filter(b => b[6] === name);
  if (!list.length) continue;
  const mat = lambert({ map: TEX[name] });
  mat.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
      vec3 sc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vMapUv = uv * (abs(normal.x) > .5 ? sc.zy : abs(normal.y) > .5 ? sc.xz : sc.xy) * .5;`);
  };
  TEX[name].wrapS = TEX[name].wrapT = THREE.RepeatWrapping;
  const inst = new THREE.InstancedMesh(unit, mat, list.length);
  list.forEach((b, i) => inst.setMatrixAt(i, new THREE.Matrix4().makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2])));
  scene.add(inst);
}
function mesh(geo, color, parent, x = 0, y = 0, z = 0, glow = false) {
  const m = new THREE.Mesh(geo, glow ? new THREE.MeshBasicMaterial({ color }) : lambert({ color }));
  m.position.set(x, y, z); parent.add(m); return m;
}
const B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const S = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
const C = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n);
const T = (r, t) => new THREE.TorusGeometry(r, t, 6, 20);
for (const b of L.BARS) mesh(B(b[3], b[4], b[5]), 0x9aa4b8, scene, b[0], b[1], b[2]);
for (const [x, z0, z1, y] of [[-4.25, -7.3, -8.7, 2.3], [-.2, -58.2, -59.8, 2.4]]) // rails holding the bars
  for (const z of [z0, z1]) mesh(B(x < -1 ? 4 : 6.2, 0.08, 0.08), 0x555c70, scene, x, y, z);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false });
function shadow(r) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 16), shadowMat); m.rotation.x = -Math.PI / 2; scene.add(m); return m; }
// drifting mist and stars
function points(n, color, size, place) {
  const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(place(i), i * 3);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color, size, transparent: true, opacity: 0.7, depthWrite: false }));
}
const R = (a, b) => a + Math.random() * (b - a);
const mist = points(500, 0x8a7460, 0.07, () => [R(-22, 22), R(0, 3), R(-70, 12)]); scene.add(mist);
const stars = points(300, 0xbbccff, 0.25, () => [R(-40, 40), R(14, 30), R(-90, 30)]); stars.material.fog = false; scene.add(stars);

// ---------- factory dressing ----------
const spinners = [];
function pipe(x, y, z, len, axis, color = 0x7a4a2a, rad = 0.12) {
  const m = mesh(C(rad, rad, len, 10), color, scene, x, y, z);
  if (axis === 'x') m.rotation.z = Math.PI / 2; else if (axis === 'z') m.rotation.x = Math.PI / 2;
  return m;
}
for (const z of [-11.85, 11.85]) { pipe(0, 4.2, z, 24, 'x'); pipe(0, 4.6, z, 24, 'x', 0x55606a, 0.08); }
for (const x of [-21.8, 21.8]) { pipe(x, 4, -47, 47, 'z'); pipe(x, 4.6, -47, 47, 'z', 0x55606a, 0.18); }
for (const x of [-11.8, 11.8]) for (const z of [-10, -2, 8]) pipe(x, 3.5, z, 7, 'y', 0x6a5a48, 0.16);
for (const [x, z] of [[-21.3, -26], [21.3, -41], [-21.3, -52], [21.3, -61], [11.2, -10.8], [-11.2, -10.8]]) for (let i = 0; i < 3; i++) {
  const bx = x + (i === 2 ? 0 : i * 0.02), bz = z + (i - 1) * 0.7;
  pipe(bx, 0.5, bz, 1, 'y', i === 1 ? 0x8a2a1c : 0x3f5a3a, 0.32); pipe(bx, 0.75, bz, 0.06, 'y', 0x222222, 0.34);
}
for (const [x, y, z, rad] of [[-6, 4.6, -11.9, 1.3], [-3.9, 3.7, -11.9, 0.8], [8, 3.4, -23.6, 1.1], [-9, 3.2, -70.4, 1.6]]) {
  const gear = new THREE.Group(); gear.position.set(x, y, z); scene.add(gear);
  mesh(T(rad, rad * 0.14), 0x8a6a40, gear);
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; mesh(B(rad * 0.24, rad * 0.24, 0.12), 0x8a6a40, gear, Math.cos(a) * rad * 1.17, Math.sin(a) * rad * 1.17).rotation.z = a; if (i < 5) mesh(B(rad * 1.9, rad * 0.1, 0.08), 0x6a5030, gear).rotation.z = a; }
  spinners.push([gear, spinners.length % 2 ? -0.5 : 0.35]);
}
for (const [x, y, z] of L.LIGHTS) { pipe(x, y + 1.2, z, 2, 'y', 0x222222, 0.02); mesh(new THREE.ConeGeometry(0.35, 0.25, 12, 1, true), 0x2f3a30, scene, x, y + 0.25, z).material.side = THREE.DoubleSide; mesh(S(0.1, 8, 6), 0xffd27a, scene, x, y + 0.14, z, true); }
for (const [x, z] of [[-30, -35], [30, -50], [-28, -68], [26, 0]]) { pipe(x, 9, z, 18, 'y', 0x4a2c24, 1.6); pipe(x, 18, z, 1, 'y', 0x1a1210, 1.8); }

// ---------- signs, boards and touch buttons ----------
function panel(w, h, x, y, z, ry = 0) {
  const c = document.createElement('canvas'); c.width = Math.round(w * 256); c.height = Math.round(h * 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
  m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  m.text = (lines, title, bg = '#15102b') => {
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length + (title ? 1 : 0), lh = c.height / Math.max(n, 1) , size = Math.min(lh * 0.7, c.width / 12);
    (title ? [title, ...lines] : lines).forEach((s, i) => {
      g.font = `bold ${size}px system-ui`; g.fillStyle = title && i === 0 ? '#c9a2ff' : '#fff';
      g.fillText(s, c.width / 2, lh * (i + 0.5), c.width - 16);
    });
    t.needsUpdate = true;
  };
  return m;
}
const buttons = [];
function button(label, w, h, x, y, z, ry, action, bg = '#4b2bbf') {
  const p = panel(w, h, x, y, z, ry); p.text([label], null, bg);
  const b = { mesh: p, action, text: label, label: (s, col = bg) => p.text([s], null, col), inside: [false, false] };
  p.userData.button = b; buttons.push(b); return b;
}
const sign = (text, w, x, y, z, ry = 0) => panel(w, 0.4, x, y, z, ry).text([text]);

// ---------- keyboards: name computer and staff keypad ----------
function keyboard(x, y, z, ry, title, secretText, onDone, { space = false, start = '' } = {}) {
  let typed = start;
  const at = (dx, dy) => [x + Math.cos(ry) * dx, y + dy, z - Math.sin(ry) * dx];
  const screen = panel(1.6, 0.34, ...at(0, 0.56), ry);
  const show = () => screen.text([(secretText ? '*'.repeat(typed.length) : typed) || '...'], title, '#06210f');
  const key = (label, col, row, w, action, bg = '#232042') => button(label, w, 0.12, ...at((col - 4.5) * 0.16 + (w - 0.14) / 2, 0.29 - row * 0.14), ry, () => { action(); show(); }, bg);
  [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].forEach((ch, i) => key(ch, i % 10, Math.floor(i / 10), 0.14, () => { if (typed.length < (secretText ? 24 : 14)) typed += ch; }));
  key('DEL', 6, 3, 0.14, () => { typed = typed.slice(0, -1); }, '#6a1f2f');
  key('OK', 7, 3, 0.3, () => { if (typed.trim()) onDone(typed.trim()); if (secretText) typed = ''; }, '#1f7a45');
  if (space) key('SPACE', 9, 3, 0.14, () => { if (typed && typed.length < 14) typed += ' '; });
  show();
}
const keyStart = buttons.length;
keyboard(-4.3, 0.95, 8, Math.PI / 2, 'TYPE YOUR NAME', false, name => { store.set('nw_name', name); net?.send({ t: 'name', name }); }, { space: true, start: (store.get('nw_name') || '').toUpperCase() });
const micBtn = button('VOICE CHAT: OFF', 0.8, 0.14, -4.3, 0.53, 7.55, Math.PI / 2, () => toggleMic(), '#333');
keyboard(-10.5, 0.95, 2.95, 0, 'STAFF CODE', true, code => net?.send({ t: 'code', code }));
const keyButtons = buttons.slice(keyStart);
sign('CODE ROOM', 1.4, -8.95, 2.7, 4, Math.PI / 2);
sign('NAME COMPUTER', 1.4, -4.3, 2.0, 8, Math.PI / 2);
function nameTag(text) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 64, g => { g.font = 'bold 36px system-ui'; g.textAlign = 'center'; g.lineWidth = 6; g.strokeText(text, 128, 44, 250); g.fillStyle = '#fff'; g.fillText(text, 128, 44, 250); }) }));
  s.scale.set(0.7, 0.175, 1); scene.add(s); return s;
}

// ---------- audio (all synthesised, no files) ----------
let audio = null;
function initAudio() {
  if (audio) return audio.resume();
  audio = new AudioContext();
  const drone = audio.createGain(); drone.gain.value = 0.05; drone.connect(audio.destination);
  for (const f of [43, 43.7, 65]) { const o = audio.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = audio.createBiquadFilter(); lp.frequency.value = 160; o.connect(lp).connect(drone); o.start(); }
  setInterval(() => { if (Math.random() < 0.5) beep({ f: R(90, 500), f2: R(40, 200), d: R(0.4, 1.6), v: 0.05, type: 'triangle', pos: [camera.position.x + rig.position.x + R(-9, 9), 1, rig.position.z + R(-9, 9)] }); }, 4000);
}
function beep({ f, f2 = f, d = 0.15, v = 0.2, type = 'sine', pos = null, delay = 0 }) {
  if (!audio) return;
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + d);
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  let out = g;
  if (pos) { const p = audio.createPanner(); p.refDistance = 1.5; p.rolloffFactor = 1.6; p.positionX.value = pos[0]; p.positionY.value = pos[1]; p.positionZ.value = pos[2]; g.connect(p); out = p; }
  o.connect(g); out.connect(audio.destination); o.start(t); o.stop(t + d);
}
const VOICES = {
  porter: p => beep({ f: 70, f2: 55, d: 0.8, v: 0.5, type: 'square', pos: p }),
  doll: p => { for (let i = 0; i < 3; i++) beep({ f: 880 - i * 130, d: 0.18, v: 0.25, type: 'triangle', pos: p, delay: i * 0.2 }); },
  ape: p => { for (let i = 0; i < 14; i++) beep({ f: 95 + (i % 2) * 40 + i * 6, f2: 70, d: 0.09, v: 0.45, type: 'sawtooth', pos: p, delay: i * 0.06 }); },
  crawler: p => { for (let i = 0; i < 7; i++) beep({ f: 190, f2: 60, d: 0.05, v: 0.5, type: 'sawtooth', pos: p, delay: i * 0.08 }); },
  tall: p => beep({ f: 48, f2: 30, d: 1.6, v: 0.8, type: 'sawtooth', pos: p }),
  stalker: p => beep({ f: 2400, f2: 1800, d: 0.5, v: 0.08, type: 'sawtooth', pos: p }),
};

// ---------- monsters (six distinct builds) ----------
// ---------- monster kit: everything is baked to vertex colours and merged, so each body part is 1-3 draw calls
let grime = null, monsterMats = null;
function mats() {
  grime ||= canvasTex(128, 128, g => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${R(30, 110)},${R(15, 50)},${R(10, 40)},${R(.08, .3)})`; g.beginPath(); g.arc(R(0, 128), R(0, 128), R(1, 6), 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,0,10,.45)';
    for (let i = 0; i < 20; i++) { let x = R(0, 128), y = R(0, 128); g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 5; j++) g.lineTo(x += R(-12, 12), y += R(-4, 16)); g.stroke(); }
  });
  return monsterMats ||= {
    fur: new THREE.MeshLambertMaterial({ map: FUR, vertexColors: true }),
    skin: new THREE.MeshLambertMaterial({ map: grime, vertexColors: true }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
}
const noise = v => Math.sin(v.x * 17 + v.y * 5) * Math.sin(v.y * 13 + v.z * 7) * Math.sin(v.z * 19 + v.x * 3);
function part(parent, geo, color, kind = 'skin', pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1], blood = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, c = new Float32Array(p.count * 3);
  const base = new THREE.Color(color), red = new THREE.Color(0x4a0306), v = new THREE.Vector3(), out = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    out.copy(base).multiplyScalar(1 + noise(v) * 0.35);
    if (blood && noise(v.clone().multiplyScalar(0.55).addScalar(1.7)) > 0.5 - blood * 0.4) out.lerp(red, 0.85);
    out.toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, mats()[kind]); m.position.set(...pos); m.rotation.set(...rot); m.scale.set(...scl); parent.add(m); return m;
}
function lumpy(r, amount = 0.08, w = 22, h = 16) {       // an uneven, muscly blob
  const g = new THREE.SphereGeometry(r, w, h), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + noise(v.clone().multiplyScalar(0.3 / r)) * amount * 2); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function tufts(parent, n, r, pos, scl, color, keep = () => true) {   // shaggy fur silhouette
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const d = new THREE.Vector3().randomDirection(); if (!keep(d)) continue;
    const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().add(new THREE.Vector3(0, -0.8, 0)).normalize());
    const m = part(parent, new THREE.ConeGeometry(0.028, R(0.08, 0.15), 4), color, 'fur', [pos[0] + d.x * r * scl[0], pos[1] + d.y * r * scl[1], pos[2] + d.z * r * scl[2]]);
    m.quaternion.copy(q);
  }
}
const cone = (r, h, n = 5) => new THREE.ConeGeometry(r, h, n);
function fangs(parent, y, z, n, w, len, down, curve = 0.06) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5, l = len * (i === 1 || i === n - 2 ? 1.7 : R(0.7, 1.1));
    part(parent, cone(len * 0.24, l, 4), 0xd9cf9f, 'skin', [t * w, y + (down ? -l : l) / 2 + t * t * curve * 2, z - t * t * curve * 2], [down ? Math.PI : 0, 0, t * 0.3]);
  }
}
function glowEye(parent, x, y, z, r, color) {
  part(parent, S(r * 1.55), 0x050000, 'skin', [x, y, z - r * 0.9], [0, 0, 0], [1, 0.85, 0.7]);
  part(parent, S(r, 8, 6), color, 'glow', [x, y, z]);
}
// head facing +z. o: fur, face, eye, r, mouth width, grin, skull, eyeless, bloodshot
function apeHead(head, jaw, o) {
  const r = o.r || 0.27, k = r / 0.27, H = new THREE.Group(); H.scale.setScalar(k); head.add(H);
  if (!o.skull) {
    part(H, lumpy(0.27, 0.05), o.fur, 'fur', [0, 0, -0.03], [0, 0, 0], [1.05, 1.08, 0.95], o.blood);
    tufts(H, 110, 0.26, [0, 0, -0.03], [1.05, 1.08, 0.95], o.fur, d => d.z < 0.45);
    part(H, lumpy(0.19, 0.05), o.face, 'skin', [0, -0.01, 0.13], [0, 0, 0], [1, 1.05, 0.65], o.blood);
    for (const s of [-1, 1]) part(H, C(0.042, 0.022, 0.17), o.face, 'skin', [s * 0.075, 0.095, 0.222], [0, 0, s * (Math.PI / 2 - 0.42)], [1, 1, 1], o.blood);   // angry brow
    for (const s of [-1, 1]) {
      part(H, S(0.07), o.face, 'skin', [s * 0.27, 0.02, -0.02], [0, 0, 0], [0.5, 1, 1]);       // ears
      part(H, S(0.017, 8, 6), 0x0a0000, 'skin', [s * 0.028, -0.035, 0.262]);                     // nostrils
    }
  } else {
    part(H, lumpy(0.27, 0.06), o.fur, 'fur', [0, 0.02, -0.08], [0, 0, 0], [1.05, 1.05, 0.9], 0.3);
    tufts(H, 100, 0.26, [0, 0.02, -0.08], [1.05, 1.05, 0.9], o.fur, d => d.z < 0.35);
    part(H, lumpy(0.2, 0.04), 0xcabd93, 'skin', [0, 0.02, 0.11], [0, 0, 0], [0.95, 1, 0.75], 0.25);
    part(H, B(0.24, 0.1, 0.1), 0xb8a97f, 'skin', [0, -0.095, 0.19]);                              // upper jaw
    part(H, cone(0.032, 0.07, 3), 0x050000, 'skin', [0, -0.025, 0.262], [Math.PI, 0, 0]);
    part(H, B(0.006, 0.14, 0.01), 0x2a1a10, 'skin', [0.045, 0.14, 0.245], [-0.45, 0, 0.5]);        // crack
  }
  if (!o.eyeless) for (const s of [-1, 1]) {
    if (o.bloodshot) { part(H, S(0.062), 0xe8d8c8, 'glow', [s * 0.085, 0.03, 0.2], [0, 0, 0], [1, 1, 1], 0.45); part(H, S(0.022, 8, 6), o.eye, 'glow', [s * 0.08, 0.03, 0.26]); }
    else glowEye(H, s * 0.078, 0.035, o.skull ? 0.262 : 0.262, 0.026, o.eye);
  }
  const w = o.mouth || 0.22, z = o.skull ? 0.23 : 0.235;
  part(H, S(0.5, 16, 10), 0x1d0003, 'skin', [0, -0.135, z - 0.085], [0, 0, 0], [w * 1.04, 0.13, 0.17]);
  part(H, S(0.5, 12, 8), 0x120002, 'skin', [0, -0.19, z - 0.12], [0, 0, 0], [w * 0.9, 0.16, 0.14]);             // throat
  fangs(H, -0.1, z, o.skull ? 9 : 11, w * 0.92, 0.042, true, o.grin ? -0.07 : 0.03);
  jaw.position.set(0, -0.14 * k, 0.02 * k); jaw.name = 'jaw';
  const J = new THREE.Group(); J.scale.setScalar(k); jaw.add(J);
  part(J, lumpy(0.5, 0.04), o.skull ? 0xb8a97f : o.face, 'skin', [0, -0.05, z - 0.12], [0, 0, 0], [w * 1.02, 0.085, 0.2], o.blood);
  part(J, S(0.5, 12, 8), 0x5a0c12, 'skin', [0, -0.022, z - 0.1], [0, 0, 0], [w * 0.6, 0.035, 0.17]);   // tongue
  fangs(J, -0.035, z - 0.02, 9, w * 0.8, 0.038, false, o.grin ? -0.06 : 0.02);
  if (o.grin) for (const s of [-1, 1]) {                       // mouth torn up to the ears
    part(H, B(0.16, 0.035, 0.03), 0x2a0004, 'skin', [s * 0.17, -0.09, 0.185], [0, s * 0.75, s * 0.55]);
    for (let i = 0; i < 4; i++) part(H, cone(0.009, 0.04, 4), 0xd9cf9f, 'skin', [s * (0.12 + i * 0.033), -0.11 + i * 0.022, 0.215 - i * 0.028], [Math.PI, 0, 0]);
  }
}
function segment(len, r0, r1, bulge) {                    // tapered muscle from y=0 down to -len
  const pts = [];
  for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push(new THREE.Vector2((r0 + (r1 - r0) * t) * (1 + Math.sin(t * Math.PI) * bulge) * (i === 0 || i === 8 ? 0.75 : 1), -t * len)); }
  const g = new THREE.LatheGeometry(pts.reverse(), 10); g.computeVertexNormals(); return g;
}
function hand(parent, y, size, skinColor, claw = 0xd9cf9f) {
  part(parent, lumpy(0.085, 0.05, 10, 8), skinColor, 'skin', [0, y - 0.04 * size, 0.01], [0, 0, 0], [size, size * 1.1, size * 0.75]);
  for (let i = -1; i <= 2; i++) {
    const thumb = i === 2, x = (thumb ? 0.1 : i * 0.052) * size;
    part(parent, C(0.022 * size, 0.016 * size, 0.13 * size, 6), skinColor, 'skin', [x, y - (thumb ? 0.07 : 0.15) * size, 0.03 * size], [-0.25, 0, thumb ? 0.7 : i * 0.14]);
    part(parent, cone(0.016 * size, 0.09 * size, 4), claw, 'skin', [x * 1.18, y - (thumb ? 0.16 : 0.25) * size, 0.065 * size], [Math.PI - 0.45, 0, -(thumb ? 0.7 : i * 0.14)]);
  }
}
// jointed arm or leg. end: 'hand' | 'foot' | 'saw' | 'hammer'
function apeLimb(body, limbs, s, x, y, len, r, o, end = 'hand', size = 1) {
  const l = new THREE.Group(), low = new THREE.Group(), half = len / 2;
  l.position.set(s * x, y, 0); l.rotation.z = s * (o.splay ?? 0.12); body.add(l); l.add(low); low.position.y = -half; l.userData.low = low;
  part(l, segment(half, r, r * 0.8, 0.25), o.fur, 'fur', [0, 0, 0], [0, 0, 0], [1, 1, 1], o.blood);
  part(l, lumpy(r * 1.15, 0.05, 12, 8), o.fur, 'fur');
  tufts(l, 30, r, [0, -half * 0.3, 0], [1, 2, 1], o.fur);
  part(low, lumpy(r * 0.85, 0.05, 10, 8), o.fur, 'fur');
  part(low, segment(half, r * 0.85, r * (end === 'foot' ? 0.6 : 0.95), 0.3), o.fur, 'fur', [0, 0, 0], [0, 0, 0], [1, 1, 1], o.blood);
  if (end === 'hand') hand(low, -half, size, o.face);
  else if (end === 'foot') part(low, lumpy(0.1, 0.05, 10, 8), o.face, 'skin', [0, -half, 0.07], [0, 0, 0], [size, 0.55 * size, 1.6 * size]);
  else if (end === 'saw') {
    part(low, B(0.2, 0.24, 0.2), 0x9a3a14, 'skin', [0, -half - 0.05, 0.02], [0, 0, 0], [1, 1, 1], 0.2);
    part(low, B(0.045, 0.6, 0.16), 0x9aa0a6, 'skin', [0, -half - 0.45, 0.03], [0, 0, 0], [1, 1, 1], 0.55);
    part(low, C(0.08, 0.08, 0.046), 0x9aa0a6, 'skin', [0, -half - 0.75, 0.03], [0, 0, Math.PI / 2]);
    for (let i = 0; i < 11; i++) for (const e of [-1, 1]) part(low, cone(0.02, 0.055, 3), 0xc8ccd0, 'skin', [0, -half - 0.18 - i * 0.055, 0.03 + e * 0.1], [e * Math.PI / 2, 0, 0]);
    part(low, T(0.09, 0.018), 0x222222, 'skin', [0, -half + 0.08, 0.1]);
  } else {                                                   // sledgehammer
    part(low, C(0.035, 0.035, 0.55), 0x5a3a20, 'skin', [0, -half - 0.22, 0.03]);
    part(low, B(0.22, 0.2, 0.42), 0x55595e, 'skin', [0, -half - 0.52, 0.03], [0, 0, 0], [1, 1, 1], 0.4);
    hand(low, -half + 0.05, size * 0.8, o.face);
  }
  limbs.push(l); return l;
}
function apeTorso(body, o, y, w, h, d) {                     // barrel chest tapering to a fur belly
  part(body, lumpy(0.5, 0.05), o.fur, 'fur', [0, y, 0], [0, 0, 0], [w, h * 0.7, d], o.blood);
  part(body, lumpy(0.5, 0.05), o.fur, 'fur', [0, y - h * 0.28, 0], [0, 0, 0], [w * 0.72, h * 0.65, d * 0.85], o.blood);
  tufts(body, 220, 0.5, [0, y, 0], [w, h * 0.7, d], o.fur);
  if (o.chest) part(body, lumpy(0.5, 0.04), o.face, 'skin', [0, y + h * 0.02, d * 0.2], [0, 0, 0], [w * 0.62, h * 0.45, d * 0.66], o.blood);
}
function bake(root) {                                        // merge the meshes inside each moving part
  const groups = []; root.traverse(o => { if (!o.isMesh) groups.push(o); });
  const moving = new Set(root.userData.moving);
  for (const group of moving) {
    const found = {};
    group.updateMatrixWorld(true);
    const inv = group.matrixWorld.clone().invert();
    const walk = o => { for (const c of [...o.children]) { if (moving.has(c)) continue; if (c.isMesh) (found[c.material.uuid] ||= []).push(c); walk(c); } };
    walk(group);
    for (const list of Object.values(found)) {
      const parts = list.map(m => m.geometry.clone().applyMatrix4(inv.clone().multiply(m.matrixWorld)));
      const merged = new THREE.BufferGeometry();
      for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
        const all = new Float32Array(parts.reduce((t, g) => t + g.attributes[name].array.length, 0));
        let at = 0; for (const g of parts) { all.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
        merged.setAttribute(name, new THREE.BufferAttribute(all, n));
      }
      list.forEach(m => m.removeFromParent());
      group.add(new THREE.Mesh(merged, list[0].material));
    }
  }
}

function buildMonster(kind) {
  const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), jaw = new THREE.Group(), limbs = [];
  g.add(body); body.add(head); head.add(jaw);
  const arms = (x, y, len, r, o, ends = ['hand', 'hand'], size = 1) => [-1, 1].map((s, i) => apeLimb(body, limbs, s, x, y, len, r, o, ends[i], size));
  const legs = (x, y, r, o, size = 1) => [-1, 1].map(s => apeLimb(body, limbs, s, x, y, y - 0.06, r, { ...o, splay: 0.04 }, 'foot', size));
  if (kind === 'porter') {            // Sledge: huge grey ape with a hammer
    const o = { fur: 0x77706a, face: 0x8a6a58, eye: 0xffa200, blood: 0.15, chest: true, splay: 0.2 };
    apeTorso(body, o, 1.25, 1.0, 0.95, 0.62); head.position.set(0, 1.68, 0.24);
    apeHead(head, jaw, { ...o, r: 0.27 });
    for (let i = 0; i < 7; i++) part(body, B(0.09, 0.014, 0.014), 0x140a06, 'skin', [-0.22 + i * 0.055, 1.42 - i * 0.07, 0.315], [0, 0, 0.9]);   // stitches
    arms(0.52, 1.5, 1.15, 0.14, o, ['hand', 'hammer'], 1.5); legs(0.22, 0.82, 0.15, o, 1.2);
  } else if (kind === 'doll') {       // Biter: small purple ape, giant bloodshot eyes
    const o = { fur: 0x7a2fa8, face: 0xb08aa8, eye: 0x200000, blood: 0.1, bloodshot: true, splay: 0.22 };
    apeTorso(body, o, 0.66, 0.46, 0.5, 0.38); head.position.set(0, 1.04, 0.1);
    apeHead(head, jaw, { ...o, r: 0.36, mouth: 0.24 });
    arms(0.24, 0.82, 0.66, 0.065, o, ['hand', 'hand'], 0.85); legs(0.12, 0.45, 0.08, o, 0.8);
  } else if (kind === 'ape') {        // Sawbones: red ape skin over a steel frame
    const o = { fur: 0x9c1f16, face: 0x6a5048, eye: 0xff2200, blood: 0.35, splay: 0.18 };
    apeTorso(body, o, 1.2, 0.74, 0.85, 0.5); head.position.set(0, 1.66, 0.18);
    apeHead(head, jaw, { ...o, r: 0.26, mouth: 0.21 });
    part(head, B(0.17, 0.2, 0.04), 0x8a9096, 'skin', [0.09, 0.05, 0.225], [0, 0.35, 0.1], [1, 1, 1], 0.2);           // steel plate
    glowEye(head, 0.08, 0.035, 0.265, 0.03, 0xff2200);
    part(body, B(0.3, 0.44, 0.06), 0x140404, 'skin', [0, 1.14, 0.235]);
    part(body, C(0.028, 0.028, 0.46), 0xa0a6ac, 'skin', [0, 1.14, 0.28]);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) part(body, T(0.085, 0.017), 0xa0a6ac, 'skin', [s * 0.07, 1.3 - i * 0.1, 0.27], [0, 0, s > 0 ? -0.5 : 2.6], [1, 0.6, 1]);
    arms(0.4, 1.45, 1.05, 0.105, o, ['hand', 'saw'], 1.15); legs(0.17, 0.78, 0.115, o);
  } else if (kind === 'crawler') {    // Grinner: no legs, drags itself on two long arms
    const o = { fur: 0x4a3226, face: 0x9a7262, eye: 0xffffff, blood: 0.4, splay: 0.55 };
    part(body, lumpy(0.5, 0.06), o.fur, 'fur', [0, 0.55, -0.08], [0.45, 0, 0], [0.68, 0.55, 0.85], o.blood);
    tufts(body, 160, 0.5, [0, 0.55, -0.08], [0.68, 0.55, 0.85], o.fur);
    part(body, lumpy(0.5, 0.12), 0x55070a, 'skin', [0, 0.26, -0.48], [0.3, 0, 0], [0.34, 0.22, 0.4]);                // torn end
    for (let i = 0; i < 6; i++) part(body, lumpy(0.045, 0.1, 8, 6), 0xcabd93, 'skin', [Math.sin(i) * 0.03, 0.2 - i * 0.025, -0.62 - i * 0.085], [0, 0, 0], [1, 0.8, 1], 0.3);
    head.position.set(0, 0.82, 0.38); apeHead(head, jaw, { ...o, r: 0.28, mouth: 0.3, grin: true });
    for (const a of arms(0.3, 0.74, 1.22, 0.095, o, ['hand', 'hand'], 1.3)) a.userData.base = -0.85;
  } else if (kind === 'tall') {       // Skull Brute: towering, bare skull, shovel hands
    const o = { fur: 0x631410, face: 0x4a2a22, eye: 0xff1800, blood: 0.2, chest: true, splay: 0.2, skull: true };
    apeTorso(body, o, 1.95, 1.2, 1.15, 0.7); head.position.set(0, 2.42, 0.36);
    apeHead(head, jaw, { ...o, r: 0.36, mouth: 0.23 });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) part(body, cone(0.06, 0.3 - i * 0.05, 5), 0xcabd93, 'skin', [s * (0.34 + i * 0.11), 2.34 - i * 0.07, -0.08], [-0.4, 0, -s * (0.4 + i * 0.35)]);
    arms(0.64, 2.25, 1.8, 0.17, o, ['hand', 'hand'], 2); legs(0.28, 1.35, 0.18, o, 1.5);
  } else {                            // Rot: eyeless green ape with a mouth in its belly
    const o = { fur: 0x46602a, face: 0x80905a, eye: 0xaaff33, blood: 0.3, splay: 0.16, eyeless: true };
    apeTorso(body, o, 1.12, 0.72, 0.82, 0.48); head.position.set(0, 1.55, 0.26);
    apeHead(head, jaw, { ...o, r: 0.25, mouth: 0.2 });
    for (const s of [-1, 1]) part(head, B(0.09, 0.012, 0.012), 0x15200a, 'skin', [s * 0.075, 0.035, 0.262], [0, 0, s * 0.25]);
    part(body, S(0.5), 0x2a0006, 'skin', [0, 1.02, 0.17], [0, 0, 0], [0.44, 0.34, 0.2]);
    for (let i = 0; i < 9; i++) { const t = i / 8 - 0.5, edge = Math.sqrt(1 - t * t * 3.2) * 0.15; for (const e of [-1, 1]) part(body, cone(0.02, 0.09, 4), 0xd9cf9f, 'skin', [t * 0.4, 1.02 + e * (edge - 0.02), 0.27 - t * t * 0.12], [e > 0 ? Math.PI : 0, 0, 0]); }
    arms(0.4, 1.38, 1.15, 0.09, o, ['hand', 'hand'], 1.2); legs(0.17, 0.74, 0.105, o);
  }
  g.userData.moving = [body, head, jaw, ...limbs, ...limbs.map(l => l.userData.low)];
  bake(g); scene.add(g);
  return { kind, g, body, head, jaw, limbs, shadow: shadow(kind === 'tall' ? 0.8 : 0.55), tx: 0, tz: 0, yaw: 0, state: 'patrol', phase: 0, voiceIn: R(1, 5) };
}
const monsters = L.MONSTER_TYPES.map(t => { const m = buildMonster(t.kind); [m.tx, m.tz] = t.home; m.g.position.set(m.tx, 0, m.tz); return m; });

function animateMonsters(dt, t) {
  for (const m of monsters) {
    const p = m.g.position, k = Math.min(1, dt * 12);
    const dx = m.tx - p.x, dz = m.tz - p.z, moved = Math.hypot(dx, dz) * k;
    if (Math.hypot(dx, dz) > 4) p.set(m.tx, 0, m.tz); else { p.x += dx * k; p.z += dz * k; }
    let turn = m.yaw - m.g.rotation.y; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); m.g.rotation.y += turn * k;
    m.shadow.position.set(p.x, 0.012, p.z);
    if (m.state === 'frozen') continue;
    const speed = Math.min(moved / Math.max(dt, 1e-3), 5);
    m.phase += dt * (2 + speed * 3.2);
    const swing = Math.min(0.15 + speed * 0.28, 0.9), chase = m.state === 'chase';
    m.limbs.forEach((l, i) => {
      const drag = m.kind === 'crawler';
      l.rotation.x = (l.userData.base || 0) + Math.sin(m.phase + ((i % 2) ^ (i >> 1 & 1)) * Math.PI) * swing * (drag ? 0.6 : 1);
      if (chase && i < 2 && !drag) l.rotation.x = -1.15 + Math.sin(m.phase * 2 + i * 2) * 0.35;
      const bend = Math.max(0, Math.sin(m.phase + (((i % 2) ^ (i >> 1 & 1)) * Math.PI) + 1.6)) * swing;
      l.userData.low.rotation.x = i < 2 ? -0.3 - bend * 0.6 : bend * 1.3;   // elbows, knees
    });
    m.body.position.y = m.kind === 'doll' ? Math.abs(Math.sin(m.phase)) * 0.14 : Math.abs(Math.sin(m.phase)) * 0.04;
    m.body.rotation.x = chase ? 0.14 : 0;
    m.head.rotation.y = chase ? Math.sin(t * 23) * 0.06 : Math.sin(t * 0.8 + m.phase * 0.1) * 0.6;
    m.jaw.rotation.x += ((chase ? 0.65 + Math.sin(t * 17) * 0.15 : 0.08) - m.jaw.rotation.x) * k;
    m.head.rotation.z = (Math.sin(t * 1.7 + m.phase) > 0.93 ? Math.sin(t * 55) * 0.25 : 0);   // sudden twitch
    if ((m.voiceIn -= dt * (chase ? 3 : 1)) <= 0) { m.voiceIn = R(4, 9); VOICES[m.kind]([p.x, 1.5, p.z]); }
  }
}

// ---------- cosmetics and avatars ----------
function buildCosmetic(item) {
  const g = new THREE.Group(), c = item.color; let update = null;
  const sparkle = (parent, n, radius, col, size = 0.025) => { const p = points(n, col, size, () => { const v = new THREE.Vector3().randomDirection().multiplyScalar(radius * R(0.85, 1.2)); return [v.x, v.y, v.z]; }); parent.add(p); return p; };
  if (item.slot === 'hat') {
    if (item.id === 'hat_wizard') { mesh(new THREE.ConeGeometry(0.15, 0.36, 14), c, g, 0, 0.29); mesh(C(0.23, 0.23, 0.025, 18), c, g, 0, 0.12); const s = sparkle(g, 25, 0.12, 0xffffff); s.position.y = 0.25; }
    else if (item.id === 'hat_crown') { const r = new THREE.Group(); r.position.y = 0.23; g.add(r); mesh(T(0.14, 0.018), c, r, 0, 0, 0, true).rotation.x = Math.PI / 2; for (let i = 0; i < 6; i++) mesh(new THREE.OctahedronGeometry(0.04), 0xfff3a0, r, Math.cos(i * 1.047) * 0.14, 0.05, Math.sin(i * 1.047) * 0.14, true); update = t => { r.rotation.y = t * 2; r.position.y = 0.23 + Math.sin(t * 3) * 0.02; }; }
    else { mesh(new THREE.SphereGeometry(0.165, 16, 8, 0, 7, 0, 1.45), c, g, 0, 0.035); mesh(B(0.17, 0.02, 0.12), c, g, 0, 0.07, -0.19); for (let i = 0; i < 9; i++) mesh(S(0.009, 6, 4), 0xffffff, g, Math.cos(i * 2.4) * 0.12, 0.13 + (i % 3) * 0.022, Math.sin(i * 2.4) * 0.12, true); }
  } else if (item.slot === 'face') {        // avatars look toward -z
    if (item.id === 'face_stars') for (let i = 0; i < 8; i++) mesh(new THREE.OctahedronGeometry(0.012), c, g, (i < 4 ? -1 : 1) * (0.05 + (i % 2) * 0.035), -0.02 - (i % 4) * 0.014, -0.148, true);
    else if (item.id === 'face_visor') mesh(B(0.25, 0.065, 0.02), c, g, 0, 0.035, -0.158, true);
    else { const m = mesh(S(0.11), 0x14001f, g, 0, -0.01, -0.09); m.scale.z = 0.65; const e = [-1, 1].map(s => mesh(S(0.025), c, g, s * 0.045, 0.02, -0.165, true)); update = t => e.forEach(x => x.scale.setScalar(1 + Math.sin(t * 5) * 0.35)); }
  } else if (item.slot === 'neck') {
    const r = mesh(T(item.id === 'neck_halo' ? 0.16 : 0.13, 0.015), c, g, 0, item.id === 'neck_halo' ? 0.3 : -0.17, 0, true); r.rotation.x = Math.PI / 2;
  } else if (item.id === 'aura_dust') {
    const s = sparkle(g, 60, 0.42, c); s.position.y = -0.2; update = t => { s.rotation.y = t * 0.7; s.rotation.x = Math.sin(t * 0.4) * 0.3; };
  } else if (item.id === 'aura_orbit') {
    const o = new THREE.Group(); g.add(o); for (let i = 0; i < 3; i++) { const a = i * 2.09; const pl = mesh(S(0.035 + i * 0.01), [c, 0x55aaff, 0xcc66ff][i], o, Math.cos(a) * 0.4, -0.05 * i, Math.sin(a) * 0.4, true); if (i === 2) mesh(T(0.085, 0.006), 0xffffff, pl, 0, 0, 0, true).rotation.x = 1.3; } update = t => { o.rotation.y = t * 1.6; };
  }
  return { g, update };
}
function fit(g, item) {                      // line cosmetics up with the model's face
  if (item.slot === 'face') g.position.set(0, -0.035, -0.035);
  if (item.id === 'neck_neon') { g.position.y = -0.04; g.scale.set(1.3, 1, 1.3); }
}
function applyCosmetics(av, eq) {
  const key = JSON.stringify(eq);
  if (av.key === key) return; av.key = key;
  for (const w of av.worn) w.g.removeFromParent();
  if (av.trail) { av.trail.removeFromParent(); av.trail = null; }
  av.worn = [];
  for (const id of Object.values(eq)) {
    const item = L.COSMETICS.find(c => c.id === id); if (!item) continue;
    if (item.slot === 'trail') {
      av.trail = points(70, item.color, 0.05, () => [0, -99, 0]); av.trail.frustumCulled = false; av.trail.i = 0; scene.add(av.trail);
    } else { const w = buildCosmetic(item); fit(w.g, item); av.head.add(w.g); av.worn.push(w); }
  }
}
function updateAvatarFx(av, t) {
  for (const w of av.worn) w.update?.(t);
  if (av.trail) {
    const a = av.trail.geometry.attributes.position;
    for (const h of av.hands) { a.setXYZ(av.trail.i, h.position.x + R(-.04, .04), h.position.y + R(-.04, .04), h.position.z + R(-.04, .04)); av.trail.i = (av.trail.i + 1) % a.count; }
    a.needsUpdate = true;
  }
}
function makeAvatar(color) {
  const head = modelPart('torso', color), body = new THREE.Group();
  const hands = [new THREE.Group(), new THREE.Group()];
  const arms = ['armL', 'armR'].map(n => modelPart(n, color));
  scene.add(head, body, ...hands, ...arms);
  return { head, body, hands, arms, worn: [], trail: null, key: '', shadow: shadow(0.25) };
}
function placeArm(arm, shoulder, hand) {
  const d = hand.clone().sub(shoulder), l = d.length();
  arm.position.copy(shoulder).addScaledVector(d, 0.5); arm.scale.y = Math.max(l + 0.04, 0.05);
  if (l > 0.001) arm.quaternion.setFromUnitVectors(Y, d.normalize());
}
const Y = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
function poseAvatar(av) {
  const yw = av.head.rotation.y;
  av.hands.forEach((h, i) => placeArm(av.arms[i], tmp.set(i ? 0.16 : -0.16, -0.21, 0).applyAxisAngle(Y, yw).add(av.head.position), h.position));
  av.shadow.position.set(av.head.position.x, 0.015, av.head.position.z);
}
function removeAvatar(av) { for (const o of [av.head, av.body, ...av.hands, ...av.arms, av.shadow, av.trail, av.tag]) o?.removeFromParent(); }

// ---------- local player ----------
const COLORS = [0x6b4a34, 0x2e6f8e, 0x8e3b62, 0x4f7a3a, 0x8a6d22, 0x55498f];
const myHands = [0, 1].map(() => { const h = new THREE.Group(); scene.add(h); return h; });
const myArms = ['armL', 'armR'].map((n, i) => { const a = modelPart(n, COLORS[0]); scene.add(a); return a; });
const meFx = { worn: [], trail: null, key: '', head: new THREE.Group(), hands: myHands };   // my own aura and trail
scene.add(meFx.head);
const colliders = () => [...L.BOXES, ...(role > 0 ? [] : [L.SECRET_DOOR])];
const loco = new Locomotion([...L.BOXES, L.SECRET_DOOR], L.BARS);
const secretDoor = mesh(B(0.48, 3, 2.4), 0x6d7385, scene, -12.25, 1.5, 4);
const headW = () => camera.getWorldPosition(new THREE.Vector3());
function place(pos) {                       // put the player's head at a world position
  const h = renderer.xr.isPresenting ? headW().sub(rig.position) : camera.position.clone();
  rig.position.set(pos[0] - h.x, pos[1] - h.y, pos[2] - h.z); loco.reset();
}

// ---------- world objects ----------
const crates = L.CRATE_SPOTS.map(([x, z], id) => {
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  mesh(B(0.7, 0.45, 0.6), 0x8a5a2b, g, 0, 0.23); mesh(B(0.72, 0.08, 0.62), 0x44ddff, g, 0, 0.23, 0, true);
  const lid = new THREE.Group(); lid.position.set(0, 0.46, -0.3); g.add(lid); mesh(B(0.74, 0.12, 0.64), 0xa56c33, lid, 0, 0.05, 0.3); mesh(B(0.12, 0.13, 0.05), 0xffd34d, lid, 0, 0.03, 0.63, true);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial()); tag.position.y = 1.1; tag.scale.set(0.8, 0.4, 1); tag.visible = false; g.add(tag);
  return { id, x, z, lid, tag, ready: true, angle: 0, asked: 0 };
});
for (const p of L.PORTALS) {
  const ring = mesh(T(1, 0.1), 0xaa44ff, scene, p.x, 1.2, p.z, true);
  const swirl = points(150, 0xdd99ff, 0.05, i => [Math.cos(i * 0.4) * i / 160, Math.sin(i * 0.4) * i / 160, 0]); ring.add(swirl); p.swirl = swirl;
  sign(p.label, 2, p.x, 2.55, p.z);
}
// hub boards
const coinBoard = panel(1.8, 1, -3.5, 1.7, 11.9, Math.PI);
const rich = panel(2.4, 1.8, 0, 1.9, 11.9, Math.PI);
panel(2, 1.4, 3.2, 1.7, 11.9, Math.PI).text(['Touch a crate to open it', 'Reward: 10-50 coins', '5% jackpot: 150 coins', 'Refills after 45 seconds', 'Most crates: THE FACTORY'], 'CRATE INFO');
panel(2.6, 1.4, -8, 1.8, 11.9, Math.PI).text(['Push off floors and walls with your hands', 'Flick hard and let go to jump', 'Hold GRIP on a surface to climb', 'GRIP the bars to swing', 'Spawn circle is monster-free'], 'HOW TO MOVE');
const ring = mesh(T(L.SAFE_RADIUS, 0.04), 0x44ffaa, scene, L.SPAWN[0], 0.03, L.SPAWN[2], true); ring.rotation.x = Math.PI / 2;

// shop: directly east of spawn, facing west
let profile = { coins: 0, owned: [], equipped: {}, stats: { crates: 0, caught: 0, metres: 0, seconds: 0 } };
let selected = L.COSMETICS[0], page = 0, role = 0, net = null, myId = 0;
const SX = 6.2;
sign('GALAXY SHOP (touch to browse)', 2.6, SX, 1.85, 6, -Math.PI / 2);
const tiles = Array.from({ length: 5 }, (_, i) => button('', 1.3, 0.18, SX, 1.5 - i * 0.21, 5.2, -Math.PI / 2, () => { const it = L.COSMETICS[page * 5 + i]; if (it) { selected = it; shopDraw(); } }));
button('MORE ITEMS', 1.3, 0.18, SX, 0.4, 5.2, -Math.PI / 2, () => { page = (page + 1) % Math.ceil(L.COSMETICS.length / 5); shopDraw(); }, '#223');
const itemInfo = panel(1.2, 0.6, SX, 1.3, 6.7, -Math.PI / 2);
const buyBtn = button('BUY', 1.2, 0.3, SX, 0.75, 6.7, -Math.PI / 2, () => net.send({ t: profile.owned.includes(selected.id) ? 'equip' : 'buy', id: selected.id }), '#1f7a45');
sign('PREVIEW', 1, SX, 2.4, 8.2, -Math.PI / 2);
const mannequin = new THREE.Group(); mannequin.position.set(SX, 1.35, 8.2); mannequin.rotation.y = Math.PI / 2; scene.add(mannequin);
mannequin.add(modelPart('torso', 0x8a7a6a));
mesh(C(0.3, 0.35, 0.8), 0x2a2250, scene, SX, 0.4, 8.2);
mannequin.scale.setScalar(1.4);
let preview = null;
function showPreview() {
  preview?.g.removeFromParent();
  if (selected.slot === 'trail') { const g = new THREE.Group(); const p = points(70, selected.color, 0.05, i => [Math.cos(i * 0.2) * 0.35, i / 140 - 0.3, Math.sin(i * 0.2) * 0.35]); g.add(p); preview = { g, update: t => { g.rotation.y = t * 3; } }; }
  else preview = buildCosmetic(selected);
  fit(preview.g, selected); mannequin.add(preview.g);
}
function shopDraw() {
  tiles.forEach((b, i) => {
    const it = L.COSMETICS[page * 5 + i];
    b.mesh.visible = !!it; if (!it) return;
    const eq = profile.equipped[it.slot] === it.id, own = profile.owned.includes(it.id);
    b.mesh.text([`${it.name}  ${eq ? '[ON]' : own ? '[owned]' : it.price + 'c'}`], null, selected === it ? '#3a2a6a' : '#19152e');
    const g = b.mesh.material.map.image.getContext('2d'); g.fillStyle = L.RARITY[it.rarity]; g.fillRect(0, 0, 12, 99); b.mesh.material.map.needsUpdate = true;
  });
  const own = profile.owned.includes(selected.id), on = profile.equipped[selected.slot] === selected.id;
  itemInfo.text([selected.rarity.toUpperCase() + (selected.anim ? ' - ANIMATED' : ''), `Price ${selected.price} coins`, `You have ${profile.coins}`], selected.name);
  buyBtn.label(on ? 'UNEQUIP' : own ? 'EQUIP' : 'BUY', on ? '#7a3a1f' : '#1f7a45');
  coinBoard.text([`${profile.coins} coins`, `Level ${L.levelOf(profile)}`, `Crates ${profile.stats.crates}  Caught ${profile.stats.caught}`, `Travelled ${Math.round(profile.stats.metres)} m`], 'YOUR WALLET');
  showPreview();
}

// player report post and staff console
let others = [], pick = 0;
const cur = () => others.length ? others[pick % others.length] : null;
const reportPanel = panel(1.4, 0.45, -5.5, 1.5, 11.85, Math.PI);
const refreshPick = () => { reportPanel.text([cur()?.name || 'No other players'], 'REPORT A PLAYER'); staffPanelDraw(); };
button('Next player', 0.6, 0.25, -5.1, 1.1, 11.85, Math.PI, () => { pick++; refreshPick(); }, '#223');
['Cheating', 'Abuse', 'Spam'].forEach((why, i) => button(why, 0.45, 0.25, -5.0 - i * 0.5, 0.75, 11.85, Math.PI, () => cur() && net.send({ t: 'report', id: cur().id, why }), '#7a1f2f'));

const staffTarget = panel(1.6, 0.4, -18.2, 1.9, 4, Math.PI / 2), staffOut = panel(2.6, 1.4, -18.2, 1.5, 2.3, Math.PI / 2);
function staffPanelDraw() {
  staffTarget.text([cur() ? `${cur().name} ${cur().muted ? '(muted)' : ''}` : 'No other players'], `STAFF LEVEL ${role}`);
}
staffOut.text(['Pick a player, then an action'], 'MODERATION');
button('Next player', 0.7, 0.2, -18.2, 1.58, 4, Math.PI / 2, () => { pick++; refreshPick(); }, '#223');
[['info', 'Player info'], ['mute', 'Mute / unmute'], ['kick', 'Kick'], ['tempban', 'Ban 30 min'], ['goto', 'Teleport to'], ['reports', 'Reports'], ['monsters', 'Monsters'], ['freeze', 'Freeze monsters'], ['unban', 'Clear bans']]
  .forEach(([cmd, label], i) => button(label, 0.7, 0.19, -18.2, 1.35 - (i % 5) * 0.22, 4.45 + Math.floor(i / 5) * 0.75, Math.PI / 2, () => net.send({ t: 'staff', cmd, id: cur()?.id }), '#14503a'));
button('EXIT ROOM', 0.8, 0.3, -15.5, 0.9, 1.05, 0, () => net.send({ t: 'exit' }), '#444');
sign('STAFF ONLY', 1.4, -15.5, 2.4, 1.05);

// ---------- jumpscare and notices ----------
const scare = new THREE.Group(); scare.visible = false; camera.add(scare);
const veil = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: 0x300000, depthTest: false, fog: false })); veil.position.z = -1.2; veil.renderOrder = 900; scare.add(veil);
let scareT = 0, scareFace = null;
function jumpscare(i) {
  scareFace?.removeFromParent();
  scareFace = monsters[i].head.clone(true); scareFace.rotation.set(0, 0, 0); scareFace.position.set(0, 0, -0.55);
  scareFace.traverse(o => {
    if (!o.isMesh) return;
    const src = o.material;               // unlit, so the face keeps its own colours right up close
    o.material = new THREE.MeshBasicMaterial({ map: src.map, vertexColors: src.vertexColors, fog: false, transparent: true }); o.renderOrder = 901;
  });
  const jw = scareFace.getObjectByName('jaw'); if (jw) jw.rotation.x = 0.5;
  scare.add(scareFace); scare.visible = true; scareT = 1.6;
  for (const [f, f2] of [[900, 180], [1370, 300], [240, 900]]) beep({ f, f2, d: 1.2, v: 0.35, type: 'sawtooth' });
  for (const c of renderer.xr.getSession()?.inputSources || []) c.gamepad?.hapticActuators?.[0]?.pulse(1, 600);
}
const noteMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.12), new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, fog: false }));
noteMesh.position.set(0, -0.22, -0.9); noteMesh.renderOrder = 999; noteMesh.visible = false; camera.add(noteMesh);
let noteT = 0;
function note(text) {
  noteMesh.material.map?.dispose();
  noteMesh.material.map = canvasTex(700, 120, g => { g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, 700, 120); g.fillStyle = '#fff'; g.font = 'bold 36px system-ui'; g.textAlign = 'center'; g.fillText(text, 350, 72, 680); });
  noteMesh.material.needsUpdate = true; noteMesh.visible = true; noteT = 3; $('status').textContent = text;
}

// ---------- voice chat (WebRTC, signalled by the server) ----------
let mic = null; const peers = new Map();
function peer(id) {
  if (peers.has(id)) return peers.get(id);
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
  const entry = { pc, el: new Audio(), queue: [] }; peers.set(id, entry);
  mic?.getTracks().forEach(t => pc.addTrack(t, mic));
  pc.onicecandidate = e => e.candidate && net.send({ t: 'rtc', to: id, data: { ice: e.candidate } });
  pc.ontrack = e => { entry.el.srcObject = e.streams[0]; entry.el.play().catch(() => {}); };
  return entry;
}
async function offer(id) { const { pc } = peer(id); await pc.setLocalDescription(await pc.createOffer()); net.send({ t: 'rtc', to: id, data: { sdp: pc.localDescription } }); }
async function onRtc(from, d) {
  if (!mic) return;
  const e = peer(from);
  if (d.sdp) {
    await e.pc.setRemoteDescription(d.sdp);
    if (d.sdp.type === 'offer') { await e.pc.setLocalDescription(await e.pc.createAnswer()); net.send({ t: 'rtc', to: from, data: { sdp: e.pc.localDescription } }); }
    for (const c of e.queue.splice(0)) await e.pc.addIceCandidate(c);
  } else if (d.ice) e.pc.remoteDescription ? await e.pc.addIceCandidate(d.ice) : e.queue.push(d.ice);
}

// ---------- network ----------
const avatars = new Map();
function onMessage(m) {
  if (m.t === 'welcome') {
    myId = m.id; role = m.role; profile = m.profile;
    loco.boxes = colliders(); secretDoor.visible = role === 0;
    m.crates.forEach((r, i) => { crates[i].ready = r; });
    shopDraw(); refreshPick();
  } else if (m.t === 'profile') { profile = m.profile; applyCosmetics(meFx, Object.fromEntries(Object.entries(profile.equipped).filter(([s]) => s === 'aura' || s === 'trail'))); shopDraw(); }
  else if (m.t === 'role') { role = m.role; loco.boxes = colliders(); secretDoor.visible = false; staffPanelDraw(); }
  else if (m.t === 'board') rich.text(m.top.map(([n, c, l], i) => `${i + 1}. ${n}  ${c}c  Lv${l}`), 'RICHEST PLAYERS');
  else if (m.t === 'state') {
    m.m.forEach(([x, z, yaw, state], i) => Object.assign(monsters[i], { tx: x, tz: z, yaw, state }));
    const ids = new Set();
    for (const p of m.p) {
      if (p.id === myId) continue;
      ids.add(p.id);
      let a = avatars.get(p.id);
      if (!a) { a = makeAvatar(COLORS[p.id % COLORS.length]); a.head.position.set(...p.head); avatars.set(p.id, a); if (mic && p.id > myId) offer(p.id); }
      a.data = p; applyCosmetics(a, p.eq);
      if (a.name !== p.name) { a.name = p.name; a.tag?.removeFromParent(); a.tag = nameTag(p.name); }
      const e = peers.get(p.id); if (e) e.el.muted = p.muted;
    }
    for (const [id, a] of avatars) if (!ids.has(id)) { removeAvatar(a); avatars.delete(id); peers.get(id)?.pc.close(); peers.delete(id); }
    const next = m.p.filter(p => p.id !== myId), changed = JSON.stringify(next.map(p => [p.id, p.muted, p.name])) !== JSON.stringify(others.map(p => [p.id, p.muted, p.name]));
    others = next; if (changed) refreshPick();
  } else if (m.t === 'crate') {
    const c = crates[m.id]; c.ready = m.ready;
    if (!m.ready) {
      beep({ f: 120, f2: 320, d: 0.4, v: 0.4, type: 'square', pos: [c.x, 0.5, c.z] });
      for (let i = 0; i < 4; i++) beep({ f: 700 + i * 220, d: 0.2, v: 0.2, pos: [c.x, 1, c.z], delay: 0.3 + i * 0.08 });
      c.tag.material.map = canvasTex(256, 128, g => { g.font = 'bold 72px system-ui'; g.fillStyle = '#ffd34d'; g.textAlign = 'center'; g.fillText('+' + m.coins, 128, 90); });
      c.tag.visible = true; c.tag.position.y = 0.8;
    }
  } else if (m.t === 'warp') place(m.pos);
  else if (m.t === 'caught') jumpscare(m.by);
  else if (m.t === 'note') note(m.text);
  else if (m.t === 'staffinfo') staffOut.text(m.lines, 'MODERATION');
  else if (m.t === 'rtc') onRtc(m.from, m.data).catch(console.warn);
  else if (m.t === 'kicked') { net.dead = true; renderer.xr.getSession()?.end(); $('play').style.display = 'none'; $('status').textContent = m.why; $('status').style.display = 'block'; }
}

let secret = store.get('nw_secret');
if (!secret) { secret = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); store.set('nw_secret', secret); }

function solo(name) {                       // no server: run the same rules in the browser
  let db; try { db = JSON.parse(store.get('nw_solo')); } catch {}
  db ||= { profiles: {}, bans: {}, reports: [] };
  const world = new L.World(db, () => store.set('nw_solo', JSON.stringify(db)));
  let player = null;
  setInterval(() => world.tick(0.066), 66);
  setInterval(() => world.save(), 5000);
  net = { solo: true, world, send: m => player && world.msg(player, JSON.parse(JSON.stringify(m))) };
  player = world.join({ account: 'me', name }, m => queueMicrotask(() => onMessage(JSON.parse(JSON.stringify(m)))));
  net.player = player;
  note('Solo mode: progress saved in this browser');
}
function connect() {
  const name = store.get('nw_name') || 'Guest' + Math.floor(Math.random() * 900 + 100);
  return new Promise(resolve => {
    if (!location.protocol.startsWith('http')) { solo(name); return resolve(); }
    const ws = new WebSocket(location.origin.replace('http', 'ws'));
    let open = false, done = false;
    const giveUp = () => { if (done) return; done = true; ws.close(); solo(name); resolve(); };
    const timer = setTimeout(giveUp, 6000);
    ws.onopen = () => { if (done) return; done = open = true; clearTimeout(timer); net = { ws, send: m => !net.dead && ws.readyState === 1 && ws.send(JSON.stringify(m)) }; ws.send(JSON.stringify({ t: 'hello', secret, name })); note('Online'); resolve(); };
    ws.onmessage = e => onMessage(JSON.parse(e.data));
    ws.onerror = giveUp;
    ws.onclose = () => { if (open && !net.dead) note('Disconnected. Reload the page to rejoin.'); };
  });
}

// ---------- input ----------
const ctrl = [0, 1].map(i => { const grip = renderer.xr.getControllerGrip(i); rig.add(grip); const s = { grip, hand: null, pad: null }; grip.addEventListener('connected', e => { s.hand = e.data.handedness; s.pad = e.data.gamepad; }); grip.addEventListener('disconnected', () => { s.hand = null; }); return s; });
let flat = false, yaw = 0, pitch = 0, turnReady = true, drag = null;
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; }); addEventListener('keyup', e => { keys[e.code] = false; });
renderer.domElement.addEventListener('pointerdown', e => { if (flat) drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, move: e.clientX < innerWidth * 0.35, t: performance.now() }; });
addEventListener('pointermove', e => { if (!drag || drag.move) { if (drag) { drag.x = e.clientX; drag.y = e.clientY; } return; } yaw -= (e.clientX - drag.x) * 0.006; pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - drag.y) * 0.006)); drag.x = e.clientX; drag.y = e.clientY; });
addEventListener('pointerup', e => {
  if (drag && performance.now() - drag.t < 300 && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 12) tap(e.clientX, e.clientY);
  drag = null;
});
function tap(x, y) {
  const ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, -y / innerHeight * 2 + 1), camera);
  const hit = ray.intersectObjects(buttons.filter(b => b.mesh.visible).map(b => b.mesh))[0];
  if (hit && hit.distance < 6) hit.object.userData.button.action();
}

// ---------- main loop ----------
const clock = new THREE.Clock(); let sendIn = 0, time = 0, lastExit = 0;
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05); time += dt;
  if (net) {
    let head, hands;
    if (renderer.xr.isPresenting) {
      rig.updateMatrixWorld(true);
      head = headW();
      const real = [myHands[0].position, myHands[1].position].map(v => v.toArray()), grip = [false, false];
      let tracked = 0;
      for (const c of ctrl) {
        if (c.hand !== 'left' && c.hand !== 'right') continue;
        const i = c.hand === 'left' ? 0 : 1; tracked++;
        real[i] = c.grip.getWorldPosition(new THREE.Vector3()).toArray();
        myHands[i].quaternion.copy(c.grip.getWorldQuaternion(new THREE.Quaternion()));
        grip[i] = !!c.pad?.buttons[1]?.pressed;
        if (i === 1) {                                    // right stick: snap turn
          const x = c.pad?.axes[2] || 0;
          if (turnReady && Math.abs(x) > 0.7) { const a = -Math.sign(x) * Math.PI / 6, off = head.clone().sub(rig.position); rig.position.add(off).sub(off.clone().applyAxisAngle(Y, a)); rig.rotation.y += a; turnReady = false; loco.reset(); }
          if (Math.abs(x) < 0.3) turnReady = true;
        }
      }
      if (tracked === 2) {
        const r = loco.step(head.toArray(), real, grip, dt);
        rig.position.x += r.move[0]; rig.position.y += r.move[1]; rig.position.z += r.move[2];
        head.x += r.move[0]; head.y += r.move[1]; head.z += r.move[2];
        hands = r.hands;
        for (const i of r.sounds) { beep({ f: 140, f2: 60, d: 0.07, v: 0.15, type: 'triangle' }); ctrl.find(c => c.hand === (i ? 'right' : 'left'))?.pad?.hapticActuators?.[0]?.pulse(0.25, 30); }
      } else hands = real;
    } else {
      // phone / desktop preview: not Gorilla movement, just a way to look around
      camera.rotation.set(pitch, yaw, 0, 'YXZ'); camera.position.set(0, 0, 0);
      let f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
      if (drag?.move) { f = THREE.MathUtils.clamp((drag.sy - drag.y) / 60, -1, 1); s = THREE.MathUtils.clamp((drag.x - drag.sx) / 60, -1, 1); }
      if (flat) {
        const from = rig.position.toArray(), to = [from[0] + (-Math.sin(yaw) * f + Math.cos(yaw) * s) * 3 * dt, 0.65, from[2] + (-Math.cos(yaw) * f - Math.sin(yaw) * s) * 3 * dt];
        for (const b of loco.boxes) if (Math.abs(to[0] - b[0]) < b[3] / 2 + 0.3 && Math.abs(to[2] - b[2]) < b[5] / 2 + 0.3 && b[1] + b[4] / 2 > 0.5 && b[1] - b[4] / 2 < 1.5) { to[0] = from[0]; to[2] = from[2]; }
        rig.position.set(...to);
      }
      head = rig.position.clone();
      hands = [-1, 1].map(sd => new THREE.Vector3(sd * 0.25, -0.35, -0.5).applyEuler(camera.rotation).add(head).toArray());
    }
    myHands.forEach((h, i) => h.position.set(...hands[i]));
    const look = camera.getWorldDirection(new THREE.Vector3()), myYaw = Math.atan2(-look.x, -look.z);
    myHands.forEach((h, i) => {
      const shoulder = tmp.set(i ? 0.17 : -0.17, -0.25, 0).applyAxisAngle(Y, myYaw).add(head);
      placeArm(myArms[i], shoulder, h.position);
    });
    meFx.head.position.copy(head); updateAvatarFx(meFx, time);
    if (head.y < -5 && time - lastExit > 1) { lastExit = time; net.send({ t: 'exit' }); }
    // touch buttons, crates and portals
    for (const b of keyButtons) b.mesh.visible = Math.hypot(head.x - b.mesh.position.x, head.z - b.mesh.position.z) < 6;
    for (const b of buttons) {
      if (!b.mesh.visible) continue;
      const g = b.mesh.geometry.parameters;
      myHands.forEach((h, i) => {
        const p = b.mesh.worldToLocal(h.position.clone());
        const inside = renderer.xr.isPresenting && Math.abs(p.x) < g.width / 2 && Math.abs(p.y) < g.height / 2 && Math.abs(p.z) < 0.1;
        if (inside && !b.inside[i]) { b.action(); beep({ f: 660, d: 0.08, v: 0.15 }); }
        b.inside[i] = inside;
      });
    }
    for (const c of crates) {
      const near = myHands.some(h => Math.hypot(h.position.x - c.x, h.position.z - c.z) < 0.5 && h.position.y < 0.85) || (flat && Math.hypot(head.x - c.x, head.z - c.z) < 1.2);
      if (c.ready && near && time - c.asked > 1) { c.asked = time; net.send({ t: 'open', id: c.id }); }
    }
    for (const p of L.PORTALS) if (Math.hypot(head.x - p.x, head.z - p.z) < 0.8 && head.y < 3) { place(p.to); sendIn = 0; beep({ f: 200, f2: 1200, d: 0.5 }); break; }
    if ((sendIn -= dt) <= 0) { sendIn = 0.07; const n = a => a.map(v => +v.toFixed(3)); net.send({ t: 'pose', head: n(head.toArray()), l: n(hands[0]), r: n(hands[1]), yaw: myYaw }); }
    if (audio) {
      const li = audio.listener;
      if (li.positionX) { li.positionX.value = head.x; li.positionY.value = head.y; li.positionZ.value = head.z; li.forwardX.value = look.x; li.forwardY.value = look.y; li.forwardZ.value = look.z; li.upY.value = 1; }
    }
    $('hud').textContent = `${profile.coins} coins${flat ? ' | left side: walk, right side: look, tap: press' : ''}`;
  } else camera.position.set(0, 1.6, 9);
  for (const a of avatars.values()) {
    const d = a.data, k = Math.min(1, dt * 14);
    a.head.position.lerp(tmp.set(...d.head), k); a.head.rotation.y = d.yaw;
    a.hands[0].position.lerp(tmp.set(...d.l), k); a.hands[1].position.lerp(tmp.set(...d.r), k);
    poseAvatar(a); updateAvatarFx(a, time);
    a.tag?.position.copy(a.head.position).add(tmp.set(0, 0.62, 0));
  }
  animateMonsters(dt, time);
  for (const c of crates) {
    c.angle += ((c.ready ? 0 : -1.9) - c.angle) * Math.min(1, dt * 6); c.lid.rotation.x = c.angle;
    if (c.tag.visible) { c.tag.position.y += dt * 0.35; if (c.tag.position.y > 2) c.tag.visible = false; }
  }
  for (const p of L.PORTALS) p.swirl.rotation.z = time * 2;
  mannequin.rotation.y = Math.PI / 2 + Math.sin(time * 0.6) * 0.8; preview?.update?.(time);
  for (const [g, v] of spinners) g.rotation.z += v * dt;
  mist.position.x = Math.sin(time * 0.15) * 0.8;
  if (scareT > 0) { scareT -= dt; scareFace.position.set(R(-.03, .03), 0.04 + R(-.03, .03), -0.55 - scareT * 0.15); if (scareT <= 0) scare.visible = false; }
  if (noteT > 0 && (noteT -= dt) <= 0) noteMesh.visible = false;
  renderer.render(scene, camera);
});

// ---------- start: the game loads by itself ----------
shopDraw(); refreshPick(); coinBoard.text(['...'], 'YOUR WALLET'); rich.text(['...'], 'RICHEST PLAYERS');
async function toggleMic() {
  if (mic) { for (const t of mic.getAudioTracks()) t.enabled = !t.enabled; }
  else {
    try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
    catch { return note('Microphone blocked'); }
    for (const e of peers.values()) e.pc.close();
    peers.clear();
    for (const id of avatars.keys()) offer(id);
  }
  const on = mic.getAudioTracks()[0]?.enabled;
  micBtn.label(on ? 'VOICE CHAT: ON' : 'VOICE CHAT: OFF', on ? '#1f7a45' : '#333');
}
let starting = false;
async function enterVR() {                  // browsers only allow VR straight from a tap
  if (starting || renderer.xr.isPresenting) return;
  starting = true; initAudio();
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] });
    flat = false; rig.position.y = 0; camera.position.set(0, 0, 0); camera.rotation.set(0, 0, 0);
    await renderer.xr.setSession(session);
    $('play').style.display = 'none';
    let frames = 0; const wait = () => { if (++frames < 5) return session.requestAnimationFrame(wait); place(L.SPAWN); };
    session.requestAnimationFrame(wait);
    session.addEventListener('end', () => { $('play').style.display = net?.dead ? 'none' : 'flex'; rig.rotation.y = 0; flat = false; rig.position.set(L.SPAWN[0], 0.65, L.SPAWN[2]); camera.position.set(0, 0, 0); });
  } catch (e) { $('status').textContent = 'Could not start VR: ' + e.message; }
  starting = false;
}
$('play').onclick = enterVR;
addEventListener('pointerdown', () => initAudio(), { once: true });
connect().then(async () => {
  rig.position.set(L.SPAWN[0], 0.65, L.SPAWN[2]);
  const vr = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
  if (vr) $('play').style.display = 'flex'; else flat = true;
});
window.__game = { get net() { return net; }, rig, camera, renderer, get profile() { return profile; }, buttons, monsters, look(y, p = 0) { yaw = y; pitch = p; }, tap, jumpscare };
