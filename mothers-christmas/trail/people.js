// The hiking family, modeled and animated entirely in code, in an animated-film style.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), C = h => new THREE.Color(h);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

/* --------------------------------------------------------------- materials */
// A soft glow at the edges, like light wrapping around skin and wool
function soften(m, color, power, amount) {
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float rimF=pow(1.-saturate(dot(normalize(vViewPosition),normal)),${power.toFixed(1)}); outgoingLight+=vec3(${C(color).toArray().map(x => x.toFixed(3)).join()})*rimF*${amount.toFixed(2)}*(.35+.65*saturate(reflectedLight.indirectDiffuse.g*2.));\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => `soft${color}${power}${amount}`; return m;
}
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return c; };
const tex = (c, rx = 1, ry = 1, color = false) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; };
const KNIT = canvas(64, 64, x => { x.fillStyle = '#333'; x.fillRect(0, 0, 64, 64); for (let i = 0; i < 4; i++) for (let j = -1; j < 5; j++) for (const s of [-1, 1]) { x.save(); x.translate(i * 16 + 8 + s * 3.6, j * 16 + 8); x.rotate(s * -.5); const g = x.createRadialGradient(0, 0, 0, 0, 0, 8); g.addColorStop(0, '#fff'); g.addColorStop(1, '#555'); x.fillStyle = g; x.beginPath(); x.ellipse(0, 0, 3.6, 8.5, 0, 0, 7); x.fill(); x.restore(); } });
const RIB = canvas(64, 8, x => { for (let i = 0; i < 64; i++) { x.fillStyle = `hsl(0 0% ${50 + 45 * Math.sin(i / 64 * 6.283 * 4)}%)`; x.fillRect(i, 0, 1, 8); } });
const WEAVE = canvas(64, 64, x => { for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { x.fillStyle = `hsl(0 0% ${45 + 22 * Math.sin((i + j) * .785) + 18 * hash(i * 64 + j)}%)`; x.fillRect(i, j, 1, 1); } });
const knit = (c, rx, ry) => soften(new THREE.MeshStandardMaterial({ color: c, roughness: 1, bumpMap: tex(KNIT, rx, ry), bumpScale: 2.2 }), 0xffffff, 2.5, .22);
const rib = (c, rx) => soften(new THREE.MeshStandardMaterial({ color: c, roughness: 1, bumpMap: tex(RIB, rx, 1), bumpScale: 3 }), 0xffffff, 2.5, .22);
const cloth = (c, r = .9) => soften(new THREE.MeshStandardMaterial({ color: c, roughness: r, bumpMap: tex(WEAVE, 5, 5), bumpScale: .5 }), 0xffffff, 3, .12);
const puffy = c => soften(new THREE.MeshPhysicalMaterial({ color: c, roughness: .52, sheen: .6, sheenRoughness: .5, sheenColor: C(c).lerp(C(0xffffff), .5) }), 0xffffff, 3, .16);

/* ------------------------------------------------------------------ shapes */
const mesh = (g, m, p, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const joint = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
const upward = p => p[0].y > p[p.length - 1].y ? p.reverse() : p;   // lathes face outward only when drawn bottom to top
const turned = (pts, n = 36, steps = 40) => new THREE.LatheGeometry(upward(new THREE.SplineCurve(pts.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1]))).getPoints(steps).map(p => { p.x = Math.max(0, p.x); return p; })), n);
// A tapering lock of hair along a curve
function lock(points, r, m, parent, flat = .55) {
  const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), g = new THREE.TubeGeometry(c, 14, 1, 8), p = g.attributes.position, pts = c.getSpacedPoints(14);
  for (let i = 0; i < p.count; i++) { const k = Math.floor(i / 9), t = k / 14, o = pts[k], s = r * Math.sin(Math.PI * Math.min(1, .28 + t * .72)) ** .7 * (1 - t * .25); const d = V(p.getX(i), p.getY(i), p.getZ(i)).sub(c.getPointAt(t)); d.multiplyScalar(s); const out = o.clone().normalize(); d.addScaledVector(out, -d.dot(out) * (1 - flat)); p.setXYZ(i, o.x + d.x, o.y + d.y, o.z + d.z); }
  g.computeVertexNormals(); return mesh(g, m, parent);
}
// Quilted sleeve or jacket: rounded rolls stacked along its length
function quilted(profile, rolls, puff) {
  const curve = new THREE.SplineCurve(profile.map(p => new THREE.Vector2(...p))), pts = []; for (let i = 0; i <= rolls * 10; i++) { const t = i / (rolls * 10), p = curve.getPoint(t); p.x += puff * (Math.abs(Math.sin(t * rolls * Math.PI)) ** .55 - .5) * Math.min(1, p.x * 14); p.x = Math.max(0, p.x); pts.push(p); } return new THREE.LatheGeometry(upward(pts), 36);
}

/* -------------------------------------------------------------------- head */
function makeHead(parent, R, o) {
  const h = joint(parent); h.scale.setScalar(R);
  const bump = (p, c, r, a) => { const d = (p.x - c[0]) ** 2 + (p.y - c[1]) ** 2 + (p.z - c[2]) ** 2; return a * Math.exp(-d / (r * r)); }, adult = o.kurta ? .25 : o.adult ? 1 : 0;
  const shape = d => { // direction -> point on the face
    const p = V(d.x * (.96 - adult * .06), d.y * (1 + adult * .07), d.z * .95), u = d; let k = 1;
    for (const s of [-1, 1]) { k += bump(u, [s * .52, -.34, .74], .34, .085 - adult * .05); k += bump(u, [s * .37, .04, .92], .2, -.1); k += bump(u, [s * .34, .32, .86], .22, .025 + adult * .03); k += bump(u, [s * .6, -.55, .5], .3, adult * .05); }
    k += bump(u, [0, -.82, .55], .3, .045 + adult * .09); k += bump(u, [0, -.4, .92], .24, .035); k += bump(u, [0, -.13, .99], .13, .06 + adult * .05); k += bump(u, [0, .06, 1], .1, adult * .05); if (u.y < -.5) k -= (-.5 - u.y) * .12;
    return p.multiplyScalar(k);
  };
  const on = (x, y, out = 0) => { let d = V(x, y, Math.sqrt(Math.max(.05, 1 - x * x - y * y))).normalize(); for (let i = 0; i < 6; i++) { const p = shape(d); d = V(d.x + (x - p.x), d.y + (y - p.y), d.z).normalize(); } const p = shape(d); return p.addScaledVector(d, out); };
  const g = new THREE.SphereGeometry(1, 80, 60), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const p = shape(V(a.getX(i), a.getY(i), a.getZ(i)).normalize()); a.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals();
  // Painted skin: blush, warm nose, freckles
  const base = '#' + C(o.skin).getHexString(), at = (d, w, hh) => [(Math.atan2(d.z, -d.x) / 6.2832 + 1) % 1 * w, Math.acos(clamp(d.y, -1, 1)) / Math.PI * hh];
  const paint = canvas(1024, 512, x => { x.fillStyle = base; x.fillRect(0, 0, 1024, 512); const blob = (d, r, col) => { const [u, v] = at(V(...d).normalize(), 1024, 512), q = x.createRadialGradient(u, v, 0, u, v, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); x.fillStyle = q; x.fillRect(u - r, v - r, 2 * r, 2 * r); };
    for (const s of [-1, 1]) { blob([s * .56, -.27, .74], 78, `rgba(214,70,52,${o.adult ? .22 : .42})`); blob([s * .37, .06, .92], 60, 'rgba(90,30,20,.16)'); } blob([0, -.14, 1], 34, 'rgba(214,70,52,.35)'); blob([0, -.42, .9], 42, 'rgba(170,60,50,.14)');
    if (o.freckles) for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, [u, v] = at(V(s * (.18 + hash(i) * .42), -.1 - hash(i + 50) * .2, .88).normalize(), 1024, 512); x.fillStyle = 'rgba(110,55,30,.38)'; x.beginPath(); x.arc(u, v, 1.6 + hash(i + 9), 0, 7); x.fill(); } });
  const skin = soften(new THREE.MeshPhysicalMaterial({ map: tex(paint, 1, 1, true), roughness: .56, sheen: .35, sheenRoughness: .45, sheenColor: C(0xff9a7a) }), 0xff8a66, 2.4, .3), plainSkin = soften(new THREE.MeshStandardMaterial({ color: o.skin, roughness: .6 }), 0xff8a66, 2.4, .3), hair = soften(new THREE.MeshStandardMaterial({ color: o.hair, roughness: .48 }), 0xffc890, 2.6, .22);
  mesh(g, skin, h);
  const warm = soften(new THREE.MeshStandardMaterial({ color: C(o.skin).lerp(C(0xd6503a), .25), roughness: .5 }), 0xff8a66, 2.4, .3);
  const nose = mesh(new THREE.SphereGeometry(o.adult ? .135 : .115, 24, 18), warm, h, 0, -.15, on(0, -.15).z + .015); nose.scale.set(1.08, .86, .9);
  for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(.2, 20, 16), warm, h, s * .95, -.04, -.06); e.scale.set(.42, 1.05, .72); e.rotation.y = s * .35; }
  // Eyes
  const iris = canvas(1024, 512, x => { x.fillStyle = '#fbf7f2'; x.fillRect(0, 0, 1024, 512); const u = 256, v = 256, q = x.createRadialGradient(u, v + 22, 12, u, v, 112), e = '#' + C(o.eye).getHexString(); q.addColorStop(0, '#' + C(o.eye).lerp(C(0xffc070), .55).getHexString()); q.addColorStop(.62, e); q.addColorStop(.9, '#' + C(o.eye).multiplyScalar(.35).getHexString()); q.addColorStop(1, '#1a0f0a'); x.fillStyle = q; x.beginPath(); x.arc(u, v, 112, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,220,170,.22)'; x.lineWidth = 2; for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283; x.beginPath(); x.moveTo(u + Math.cos(a) * 58, v + Math.sin(a) * 58); x.lineTo(u + Math.cos(a) * 96, v + Math.sin(a) * 96); x.stroke(); } x.fillStyle = '#0b0605'; x.beginPath(); x.arc(u, v, 58, 0, 7); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(u - 40, v - 44, 24, 0, 7); x.fill(); x.globalAlpha = .7; x.beginPath(); x.arc(u + 40, v + 40, 11, 0, 7); x.fill(); });
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: tex(iris, 1, 1, true), roughness: .12, clearcoat: 1, clearcoatRoughness: .05, emissive: 0xffffff, emissiveMap: tex(iris, 1, 1, true), emissiveIntensity: .12 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b100c, roughness: .6 });
  const er = o.kurta ? .222 : o.adult ? .2 : .238, eyes = [], lids = [];
  for (const s of [-1, 1]) {
    const e = joint(h, s * (.36 - adult * .02), .05, on(s * .36, .05).z - er * .62); e.rotation.y = s * .1; const ballE = mesh(new THREE.SphereGeometry(er, 40, 30), eyeMat, e); eyes.push(ballE);
    const lid = joint(e); mesh(new THREE.SphereGeometry(er * 1.07, 32, 14, 0, 6.2832, 0, Math.PI / 2), plainSkin, lid); const lash = mesh(new THREE.TorusGeometry(er * 1.075, er * (o.lashes ? .075 : .05), 8, 30, Math.PI), dark, lid); lash.rotation.x = Math.PI / 2; lids.push(lid);
    if (o.lashes) for (const q of [.35, .6, .85]) { const a = s > 0 ? q : Math.PI - q, l = mesh(new THREE.ConeGeometry(er * .055, er * .42, 6), dark, lid, Math.cos(a) * er * 1.2, .01, Math.sin(a) * er * 1.2); l.quaternion.setFromUnitVectors(UP, V(Math.cos(a), .45, Math.sin(a)).normalize()); }
    const low = mesh(new THREE.SphereGeometry(er * 1.05, 32, 14, 0, 6.2832, 0, Math.PI / 2), plainSkin, e); low.rotation.x = Math.PI + .6;
  }
  // Brows follow the face
  const brows = [-1, 1].map(s => { const b = joint(h), pts = [[.15, .39], [.27, .455], [.4, .46], [.53, .39]].map(([x, y]) => on(s * x, y, .03).toArray()); lock(pts, o.adult && !o.kurta ? .058 : .04, hair, b, .8); return b; });
  // An open smile with teeth and tongue
  const mouth = joint(h); { const W = o.adult ? .25 : .27, top = -.4, N = 24, strip = (y0, y1, out, m) => { const pos = [], ix = []; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, x = u * W; for (let j = 0; j <= 5; j++) pos.push(...on(x, mix(y0(u), y1(u), j / 5), out).toArray()); } for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) { const q = i * 6 + j; ix.push(q, q + 1, q + 6, q + 1, q + 7, q + 6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); m.side = THREE.DoubleSide; return mesh(g, m, mouth); };
    const up = u => top + .075 * u * u, lo = u => top - .17 * (1 - u * u) ** .7 + .075 * u * u; strip(up, lo, .008, new THREE.MeshStandardMaterial({ color: 0x4a1216, roughness: .7 })); strip(u => up(u) - .004, u => mix(up(u), lo(u), .36), .014, new THREE.MeshStandardMaterial({ color: 0xfffaf2, roughness: .25 })); strip(u => mix(up(u), lo(u), Math.abs(u) < .62 ? .72 : 1), lo, .013, new THREE.MeshStandardMaterial({ color: 0xd9605c, roughness: .5 }));
    const lip = new THREE.MeshStandardMaterial({ color: C(o.skin).lerp(C(0xb03a3a), .45), roughness: .45 }); for (const f of [up, lo]) { const c = new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, i) => { const u = i / 7 - 1; return on(u * W, f(u), .012); })); mesh(new THREE.TubeGeometry(c, 30, f === lo ? .022 : .015, 8), lip, mouth); } }
  return { h, on, shape, eyes, lids, brows, mouth, hair, skin, plainSkin };
}

function pom(parent, r, c, y) { const m = knit(c, 2, 2), g = joint(parent, 0, y, 0), pos = [], nor = []; mesh(new THREE.SphereGeometry(r * .72, 18, 14), m, g); for (let i = 0; i < 520; i++) { const a = i * 2.39996, z = 1 - 2 * (i + .5) / 520, q = Math.sqrt(1 - z * z), d = V(Math.cos(a) * q, z, Math.sin(a) * q), s = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(r * .09), t = d.clone().multiplyScalar(r * (.92 + .2 * hash(i))), b = d.clone().multiplyScalar(r * .6); for (const v of [b.clone().add(s), b.clone().sub(s), t]) { pos.push(...v.toArray()); nor.push(...d.toArray()); } } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); mesh(f, new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }), g); return g; }
function beanie(H, o) { // sits on the head; H is the head
  const b = joint(H.h, 0, .37, -.05); b.rotation.x = -.13; b.scale.set(1.06, 1.08, 1.1); const g = turned([[0, .98], [.3, .95], [.62, .8], [.88, .5], [1.0, .16], [1.03, -.02]], 48, 36), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), w = Math.max(0, y - .5) * .24; a.setZ(i, a.getZ(i) * .99 - w); } g.computeVertexNormals(); mesh(g, knit(o.hat, 14, 6), b);
  if (o.band) { const s = mesh(turned([[.97, .22], [1.012, .29], [.985, .37]], 48, 8), knit(o.band, 14, 1), b); s.scale.set(1.012, 1, 1); }
  const cuff = mesh(turned([[.98, .16], [1.08, .15], [1.115, .02], [1.1, -.12], [1.0, -.15]], 60, 16), rib(o.cuff ?? o.hat, 16), b); cuff.scale.z = .99; if (o.pom) pom(b, .27, o.pom, 1.1).position.z = -.16; return b;
}

/* ------------------------------------------------------------------ people */
// Sizes are in meters. The rig is hips > spine > head, with two-part arms and legs.
export function makePerson(o) {
  const root = new THREE.Group(), T = o.tall, R = o.head, body = joint(root), hips = joint(body), P = { root, body, hips, o };
  const legL = T * o.leg, thigh = legL * .5, shin = legL * .5 - .05 * T, torso = T - legL - R * 1.92 - .012, W = o.width;
  Object.assign(P, { thigh, shin, foot: .05 * T, legL });
  const puff = o.light ? .25 : 1, coat = o.light ? cloth(o.coat) : puffy(o.coat), coat2 = o.light ? cloth(o.coat2 ?? o.coat) : puffy(o.coat2 ?? o.coat), pants = cloth(o.pants), boot = cloth(o.boots, .6), sole = new THREE.MeshStandardMaterial({ color: 0x2b2320, roughness: .9 }), fur = knit(o.sock ?? 0xf4eadb, 6, 1), glove = o.light ? soften(new THREE.MeshStandardMaterial({ color: o.skin, roughness: .6 }), 0xff8a66, 2.4, .3) : knit(o.gloves, 3, 3), metal = new THREE.MeshStandardMaterial({ color: 0xd9b36a, roughness: .35, metalness: .7 });
  const spine = P.spine = joint(hips, 0, .01, 0);
  // Coat
  const j = mesh(quilted([[W * .98, -.09 * T * (o.adult ? .8 : 1)], [W * 1.06, 0], [W * 1.02, torso * .4], [W * .97, torso * .64], [W * .74, torso * .86], [W * .4, torso * .99]], o.adult ? 6 : 5, W * .1 * puff), coat, spine); j.scale.z = .8;
  const hem = mesh(turned([[W * .92, -.1 * T * (o.adult ? .8 : 1)], [W * 1.05, -.095 * T * (o.adult ? .8 : 1)], [W * 1.0, -.075 * T * (o.adult ? .8 : 1)]], 36, 8), rib(o.coat2 ?? o.coat, 14), spine); hem.scale.z = .82;
  if (!o.kurta) { const z = V(0, 0, 0), pts = Array.from({ length: 12 }, (_, i) => { const t = i / 11, y = mix(-.07 * T, torso * .88, t); return V(0, y, (W * mix(1.08, 1.05, t) - Math.max(0, t - .62) * W * .85) * .82); }); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, W * .028, 6), metal, spine); }
  if (!o.kurta) for (const s of [-1, 1]) { const p = mesh(new THREE.CapsuleGeometry(W * .035, W * .34, 4, 8), coat2, spine, s * W * .56, torso * .24, W * .8); p.rotation.z = s * .35; }
  const collar = mesh(new THREE.TorusGeometry(W * .46, W * .17, 14, 36), o.scarf ? knit(o.scarf, 12, 2) : coat2, spine, 0, torso * .97, W * .02); collar.rotation.x = Math.PI / 2 - .08; collar.scale.z = 1.1;
  if (o.kurta) { // A long tunic with a gold border, and a dupatta over the shoulders
    const len = thigh * 1.02, gold = new THREE.MeshStandardMaterial({ color: o.trimmed ?? 0xe0b04a, roughness: .45, metalness: .35 }), sk = P.skirt = joint(hips, 0, .02, 0), f = turned([[W * .98, .02], [W * 1.12, -len * .25], [W * 1.3, -len * .6], [W * 1.52, -len]], 48, 24), a = f.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), q = Math.atan2(z, x), k = 1 + .045 * Math.sin(q * 11) * smooth(0, -len, a.getY(i)); a.setX(i, x * k); a.setZ(i, z * k * .92); } f.computeVertexNormals(); const cm = cloth(o.coat); cm.side = THREE.DoubleSide; mesh(f, cm, sk); const rim = mesh(new THREE.TorusGeometry(W * 1.5, W * .045, 8, 48), gold, sk, 0, -len + W * .05, 0); rim.rotation.x = Math.PI / 2; rim.scale.y = .92;
    const dm = cloth(o.dupatta); dm.side = THREE.DoubleSide; const c = new THREE.CatmullRomCurve3([V(-W * .62, -torso * .1, W * .92), V(-W * .66, torso * .45, W * .98), V(-W * .6, torso * .86, W * .5), V(-W * .3, torso * 1.02, -W * .42), V(W * .3, torso * 1.02, -W * .42), V(W * .6, torso * .86, W * .5), V(W * .66, torso * .45, W * .98), V(W * .62, -torso * .22, W * .92)]), g = new THREE.TubeGeometry(c, 60, W * .15, 10), p = g.attributes.position, pt = c.getSpacedPoints(60); for (let i = 0; i < p.count; i++) { const o2 = pt[Math.floor(i / 11)]; p.setX(i, o2.x + (p.getX(i) - o2.x) * 1.45); p.setZ(i, o2.z + (p.getZ(i) - o2.z) * .5); } g.computeVertexNormals(); mesh(g, dm, spine); for (const s of [-1, 1]) { const e = mesh(new THREE.CapsuleGeometry(W * .05, W * .32, 4, 8), gold, spine, s * W * .62, s < 0 ? -torso * .1 : -torso * .22, W * .92); e.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 4; i++) mesh(new THREE.SphereGeometry(W * .035, 8, 6), gold, spine, 0, torso * (.82 - i * .1), W * (.62 + i * .1)); }
  if (o.scarf) { P.tail = joint(spine, W * .3, torso * .9, W * .62); const m = knit(o.scarf, 2, 5), q = mesh(new THREE.CapsuleGeometry(W * .17, W * .85, 6, 14), m, P.tail, 0, -W * .5, W * .1); q.scale.z = .38; for (let i = -2; i < 3; i++) mesh(new THREE.CapsuleGeometry(W * .02, W * .14, 3, 6), m, P.tail, i * W * .062, -W * 1.16, W * .1); const k = mesh(new THREE.SphereGeometry(W * .24, 16, 12), m, spine, W * .26, torso * .95, W * .52); k.scale.set(1, .85, .7); }
  if (o.pack) { const b = joint(spine, 0, torso * .5, -W * .92), m = cloth(o.pack), m2 = cloth(C(o.pack).multiplyScalar(.62)), box = (w, h, d, mm, x, y, z) => { const g = new THREE.SphereGeometry(1, 28, 20), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, ...[a.getX(i), a.getY(i), a.getZ(i)].map(c => Math.sign(c) * Math.abs(c) ** .5)); g.computeVertexNormals(); const q = mesh(g, mm, b, x, y, z); q.scale.set(w / 2, h / 2, d / 2); return q; }; const k = o.adult ? 1 : .86; box(W * 1.35 * k, torso * .95 * k, W * .72, m, 0, 0, 0); box(W * 1.38 * k, torso * .3 * k, W * .8, m2, 0, torso * .36 * k, -W * .02); box(W * .95 * k, torso * .36 * k, W * .3, m2, 0, -torso * .2, -W * .4); if (o.adult) { const r = mesh(new THREE.CapsuleGeometry(W * .22, W * 1.2, 8, 18), knit(0xb8453d, 4, 4), b, 0, torso * .66, 0); r.rotation.z = Math.PI / 2; for (const s of [-1, 1]) { const t = mesh(new THREE.TorusGeometry(W * .23, W * .025, 8, 20), sole, b, s * W * .4, torso * .66, 0); t.rotation.y = Math.PI / 2; } }
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V(s * W * .52, torso * .82, -W * .55), V(s * W * .56, torso * 1.0, -W * .05), V(s * W * .6, torso * .82, W * .66), V(s * W * .72, torso * .45, W * .8), V(s * W * .98, torso * .18, W * .1), V(s * W * .7, torso * .16, -W * .6)]); const g = new THREE.TubeGeometry(c, 40, W * .062, 8); mesh(g, m2, spine); } }
  // Arms
  const al = torso * (o.adult ? .56 : .54); P.arms = [-1, 1].map(s => {
    const sh = joint(spine, s * W * .8, torso * .76, 0), up = joint(sh); const g = quilted([[0, W * .34], [W * .2, W * .28], [W * .34, W * .02], [W * .37, -al * .3], [W * .31, -al * .7], [W * .29, -al * 1.02], [0, -al * 1.1]], 3, W * .07 * puff); mesh(g, coat, up);
    const el = joint(up, 0, -al, 0); mesh(quilted([[0, W * .16], [W * .28, W * .1], [W * .3, -al * .3], [W * .25, -al * .82], [W * .2, -al * .92]], 3, W * .06 * puff), coat, el); mesh(new THREE.TorusGeometry(W * .2, W * .055, 10, 24), rib(o.coat2 ?? o.coat, 8), el, 0, -al * .92, 0).rotation.x = Math.PI / 2;
    const hand = joint(el, 0, -al * .98, 0), pm = mesh(new THREE.SphereGeometry(W * .235, 22, 18), glove, hand, 0, -W * .24, 0); pm.scale.set(.72, 1.28, 1); const th = mesh(new THREE.CapsuleGeometry(W * .085, W * .13, 6, 12), glove, hand, 0, -W * .18, W * .22); th.rotation.x = .7;
    return { sh, up, el, hand, s };
  });
  // Legs and boots
  P.legs = [-1, 1].map(s => {
    const hp = joint(hips, s * W * .46, 0, 0); mesh(turned([[0, .05 * T * .7], [W * .42, .02], [W * .44, -thigh * .3], [W * .35, -thigh * .85], [W * .33, -thigh], [0, -thigh - W * .3]], 24, 20), pants, hp); const kn = joint(hp, 0, -thigh, 0); mesh(turned([[0, W * .3], [W * .33, W * .05], [W * .33, -shin * .4], [W * .34, -shin * .82], [W * .2, -shin * .9]], 24, 18), pants, kn);
    const ft = joint(kn, 0, -shin, 0), bh = P.foot, b = mesh(turned([[W * .3, -bh * .4], [W * .33, bh * .2], [W * .36, bh * 1.35], [W * .37, bh * 1.6]], 24, 12), boot, ft); mesh(new THREE.TorusGeometry(W * .345, W * .095, 10, 26), fur, ft, 0, bh * 1.55, 0).rotation.x = Math.PI / 2;
    const toe = new THREE.SphereGeometry(1, 28, 20), a = toe.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) < -.5) a.setY(i, -.5); toe.computeVertexNormals(); const t = mesh(toe, boot, ft, 0, -bh * .28, W * .24); t.scale.set(W * .36, bh * 1.02, W * .72); const so = mesh(new THREE.CylinderGeometry(1, .97, bh * .3, 28), sole, ft, 0, -bh * .86, W * .24); so.scale.set(W * .39, 1, W * .76); for (const y of [.1, .55, 1]) { const l = mesh(new THREE.CapsuleGeometry(W * .022, W * .2, 3, 6), fur, ft, 0, bh * y, W * (.58 - y * .22)); l.rotation.z = Math.PI / 2; }
    return { hp, kn, ft, s };
  });
  // Head
  const neck = P.neck = joint(spine, 0, torso * .98, 0); mesh(new THREE.CylinderGeometry(R * .42, R * .48, R * .5, 18), new THREE.MeshStandardMaterial({ color: C(o.skin).multiplyScalar(.85), roughness: .7 }), neck, 0, R * .05, 0); const nod = P.nod = joint(neck, 0, R * .12, 0), hd = joint(nod, 0, R * .84, R * .06), H = P.face = makeHead(hd, R, o), h = H.h;
  // Hair, and a hat in the cold
  const cap = mesh(new THREE.SphereGeometry(1.045, 48, 30, 0, 6.2832, 0, Math.PI * .56), H.hair, h, 0, .05, -.06); cap.rotation.x = -.5; cap.scale.set(1, o.adult ? 1.08 : 1.03, 1); if (o.hat) cap.scale.multiplyScalar(.965);
  const L = (p, r) => lock(o.hat ? p.map(([x, y, z]) => { const k = 1 - .16 * smooth(.3, .6, y); return [x * k, y * k, z * k]; }) : p, r, H.hair, h);
  if (o.style === 'long') { // Side-swept, falling past the shoulders
    for (const s of [-1, 1]) { L([[s * .06, .95, .5], [s * .42, .82, .68], [s * .78, .45, .52], [s * .9, .05, .3]], .24); L([[s * .5, .75, .4], [s * .95, .3, .22], [s * 1.02, -.3, .1], [s * .92, -.95, .02], [s * .74, -1.5, .06]], .27); L([[s * .7, .4, -.4], [s * .95, -.2, -.45], [s * .85, -.95, -.5], [s * .6, -1.65, -.46]], .32); } for (const x of [-.45, -.15, .15, .45]) L([[x, .3, -.95], [x * 1.25, -.35, -1.04], [x * 1.2, -1.05, -.92], [x, -1.75, -.72]], .32); L([[-.02, .98, .45], [.3, .92, .66], [.62, .66, .66], [.86, .28, .48]], .2);
    const gold = new THREE.MeshStandardMaterial({ color: 0xe0b04a, roughness: .3, metalness: .6 }); for (const s of [-1, 1]) { mesh(new THREE.SphereGeometry(.05, 12, 10), gold, h, s * .97, -.27, .1); const r = mesh(new THREE.ConeGeometry(.085, .13, 14, 1, true), gold, h, s * .97, -.4, .1); r.material.side = THREE.DoubleSide; } }
  else if (o.style === 'braids') {
    for (const s of [-1, 1]) { L([[s * .02, .78, .72], [s * .22, .62, .86], [s * .5, .34, .84], [s * .72, .08, .68]], .17); L([[s * .3, .7, .7], [s * .62, .42, .72], [s * .86, .02, .45], [s * .9, -.32, .25]], .17); L([[s * .75, .3, .4], [s * .99, -.05, .1], [s * .95, -.42, .05]], .2); }
    P.braids = [-1, 1].map(s => { const b = joint(h, s * .84, -.44, .42), parts = []; let p = b; for (let i = 0; i < 6; i++) { const q = joint(p, 0, i ? -.19 : 0, 0), k = 1 - i * .08; for (const e of [-1, 1]) { const m = mesh(new THREE.SphereGeometry(.13 * k, 14, 12), H.hair, q, e * .055 * k, -.06 + e * .035, .02 * e); m.scale.set(.9, 1.15, .95); m.rotation.z = e * .55; } parts.push(q); p = q; } mesh(new THREE.TorusGeometry(.075, .035, 8, 18), knit(o.tie, 3, 1), p, 0, -.2, 0).rotation.x = Math.PI / 2; const t = mesh(new THREE.ConeGeometry(.09, .24, 12), H.hair, p, 0, -.31, 0); t.rotation.x = Math.PI; return parts; });
  } else if (o.style === 'tousled') { for (const [x, l, r] of [[-.62, .42, .17], [-.4, .36, .2], [-.12, .4, .2], [.14, .34, .2], [.4, .42, .19], [.62, .36, .16]]) L([[x * .7, .86, .5], [x * .95, .74, .8], [x * 1.1 + .06, .74 - l * .6, .88 - Math.abs(x) * .16], [x * 1.16 + .16, .78 - l, .84 - Math.abs(x) * .22]], r); for (const s of [-1, 1]) { L([[s * .82, .4, .4], [s * .98, .1, .26], [s * .98, -.2, .16]], .15); L([[s * .8, .2, -.4], [s * .8, -.25, -.55], [s * .72, -.55, -.5]], .24); } for (const x of [-.4, 0, .4]) L([[x, .1, -.95], [x * 1.1, -.35, -.98], [x, -.68, -.78]], .26); }
  else { for (const s of [-1, 1]) { L([[s * .1, .92, .6], [s * .38, .86, .7], [s * .72, .6, .55]], .2); L([[s * .8, .42, .4], [s * .93, .05, .28], [s * .9, -.25, .24]], .15); } for (const x of [-.4, 0, .4]) L([[x, .1, -.95], [x * 1.1, -.35, -.96], [x, -.6, -.76]], .25); }
  if (o.beard) { const g = new THREE.SphereGeometry(1, 64, 48), a = g.attributes.position, keep = []; for (let i = 0; i < a.count; i++) { const d = V(a.getX(i), a.getY(i), a.getZ(i)).normalize(), p = H.shape(d), jaw = smooth(-.12, -.42, d.y + Math.max(0, .45 - Math.abs(d.x)) * .34) * smooth(-.25, .1, d.z), mou = Math.exp(-((d.x / .3) ** 2 + ((d.y + .5) / .1) ** 2) * 1.2) * (d.z > 0 ? 1 : 0); p.addScaledVector(d, -.035 + .095 * clamp(jaw - mou * 1.2) + .016 * (hash(i) - .5) * jaw); a.setXYZ(i, p.x, p.y, p.z); } g.computeVertexNormals(); mesh(g, soften(new THREE.MeshStandardMaterial({ color: C(o.hair).lerp(C(0x6b4a35), .18), roughness: .95 }), 0xffc890, 2.6, .16), h); for (const s of [-1, 1]) lock([[s * .02, -.265], [s * .14, -.275], [s * .27, -.335], [s * .33, -.42]].map(([x, y]) => H.on(x, y, .03).toArray()), .055, H.hair, h, .7); }
  if (o.hat) P.hat = beanie(H, o);
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  Object.assign(P, { phase: hash(T) * 6, blink: 1 + hash(R) * 3, pose: {}, time: hash(W) * 9, squash: 0 }); return P;
}

/* --------------------------------------------------------------- animation */
// Poses are target angles. Every joint eases toward its target, so moves blend.
const REST = { armLx: 0, armLz: .14, armLe: -.25, armRx: 0, armRz: .14, armRe: -.25, lean: 0, twist: 0, tilt: 0, headX: 0, headY: 0, headZ: 0, crouch: 0, smile: .7, brow: 0, look: 0, lookY: 0, wide: 0 };
export function animate(P, dt, { speed = 0, pose = {}, hop = 0, stiff = 9, slope = 0 } = {}) {
  const t = P.time += dt, o = P.o, L = P.legL, run = smooth(1.7, 3, speed), go = smooth(.03, .5, speed), stride = L * (1.25 + run * .95) * 2; P.phase += speed * dt / stride * 6.2832 * (o.pep ?? 1);
  const q = P.pose, k = 1 - Math.exp(-stiff * dt); for (const n in REST) q[n] = mix(q[n] ?? REST[n], pose[n] ?? REST[n], k); P.go = mix(P.go ?? 0, go, k); P.run = mix(P.run ?? 0, run, k); P.hop = mix(P.hop ?? 0, hop ? 1 : 0, 1 - Math.exp(-16 * dt));
  const g = P.go, f = P.phase, amp = (.46 + P.run * .4) * g; let low = 0;
  P.legs.forEach((l, i) => { const a = f + i * Math.PI, s = Math.sin(a), swing = Math.max(0, Math.cos(a)); let th = -s * amp - swing * .28 * g - P.run * .15 * g, kn = (.1 + swing * (.85 + P.run * .75)) * g + Math.max(0, -s) * .12 * g, cr = q.crouch; th -= cr * 1.35 + P.hop * .75; kn += cr * 2.35 + P.hop * 1.25; th -= q.lean * -.0; l.hp.rotation.set(th, 0, l.s * (.03 + cr * .22)); l.kn.rotation.x = kn; l.ft.rotation.x = clamp(-(th + kn) * .85 + Math.max(0, s) * .3 * g + slope * .4, -.7, .8); const d = P.thigh * Math.cos(th) + P.shin * Math.cos(th + kn) + P.foot; low = Math.max(low, d); });
  P.hips.position.y = low + P.hop * 0 + Math.abs(Math.sin(f)) * P.run * .05 * L * g; P.hips.rotation.set(0, Math.sin(f) * .1 * g, Math.cos(f) * .035 * g); P.hips.position.x = Math.cos(f) * .012 * g * o.tall;
  const br = Math.sin(t * 1.9) * .012; P.spine.rotation.set(q.lean + P.run * .2 * g + .05 * g - slope * .25 + br, q.twist - Math.sin(f) * .2 * g, q.tilt - Math.cos(f) * .03 * g); P.spine.scale.set(1 + br * .5, 1 - br * .3, 1 + br);
  P.arms.forEach((a, i) => { const n = i ? 'armR' : 'armL', s = Math.sin(f + i * Math.PI), sw = g * (1 - smooth(.5, 1.3, Math.abs(q[n + 'x']) + Math.max(0, q[n + 'z'] - .3))); a.up.rotation.set(q[n + 'x'] + s * (.42 + P.run * .5) * sw - P.hop * .5, 0, a.s * (q[n + 'z'] + .03 * Math.sin(t * 1.3 + i))); a.el.rotation.x = q[n + 'e'] - (.25 + P.run * 1.0) * sw - Math.max(0, -s) * .3 * sw; });
  P.neck.rotation.set(-q.lean * .5 - P.run * .15 + q.headX * .4, q.headY * .45, q.headZ * .4); P.nod.rotation.set(q.headX * .6 + Math.sin(f * 2) * .02 * g, q.headY * .55 + Math.sin(f) * .1 * g * .5, q.headZ * .6 + Math.sin(t * .8) * .015);
  // Face
  P.blink -= dt; if (P.blink < -.16) P.blink = 1.6 + Math.random() * 3.5; const shut = P.blink < 0 ? Math.sin(clamp(-P.blink / .16) * Math.PI) : 0, happy = q.smile;
  P.face.lids.forEach(l => l.rotation.x = mix(-.72 - q.wide * .25 + happy * .12 + q.lookY * .25, .62, shut)); P.face.eyes.forEach(e => e.rotation.set(q.lookY * .4, q.look * .45 + .05 * Math.sin(Math.floor(t * .7) * 9.1), 0));
  P.face.brows.forEach((b, i) => { b.position.y = .03 * happy + q.brow * .1 + q.wide * .05; b.rotation.z = (i ? -1 : 1) * q.brow * -.08; }); P.face.mouth.scale.set(mix(.82, 1.06, happy), 1, 1); P.face.mouth.position.y = 0;
  if (P.skirt) { P.skirt.rotation.x = -P.hop * .3 - Math.max(0, q.crouch) * .5; P.skirt.scale.set(1 + .04 * Math.abs(Math.sin(f)) * g, 1, 1 + .16 * Math.abs(Math.sin(f)) * g + q.crouch * .3); }
  // Loose things swing
  P.sway = mix(P.sway ?? 0, Math.sin(f * 2) * .3 * g - P.hop * .8, 1 - Math.exp(-7 * dt)); if (P.braids) P.braids.forEach((b, i) => b.forEach((q2, n) => { q2.rotation.x = P.sway * .16 + .03 * Math.sin(t * 1.6 + n * .7) - (n ? 0 : P.nod.rotation.x); q2.rotation.z = (i ? 1 : -1) * (n ? .02 : .1); })); if (P.tail) P.tail.rotation.x = -.05 + P.sway * .35 - P.run * .5 - q.lean;
}

export const FAMILY = warm => Object.fromEntries(Object.entries(LOOKS(warm)).map(([k, v]) => [k, { ...v, light: !warm }]));
const LOOKS = warm => ({
  dada: { adult: true, tall: 1.82, head: .172, leg: .5, width: .235, skin: 0xb07850, hair: 0x241711, eye: 0x6b3d1e, coat: 0x2e5b48, coat2: 0x24483a, pants: 0x4a4038, boots: 0x7a4e2e, gloves: 0x8c4a2c, pack: 0x9a5a2e, scarf: warm ? 0xc9983f : 0, hat: warm ? 0x7d2f2a : 0, cuff: 0x92392f, style: 'short', beard: true },
  boy: { tall: 1.3, head: .158, leg: .43, width: .165, skin: 0xb9825a, hair: 0x2a1a13, eye: 0x7a4722, coat: 0xd98a2b, coat2: 0x2f5a86, pants: 0x34465f, boots: 0x6b4630, gloves: 0x2f5a86, pack: 0x3a6a96, scarf: 0, hat: warm ? 0x2f5a86 : 0, band: 0xf0e2c4, cuff: 0x2b5078, pom: 0xf4eadb, style: 'tousled', freckles: true, pep: 1.05 },
  girl: { tall: 1.04, head: .152, leg: .385, width: .152, skin: 0xbd865e, hair: 0x2d1b14, eye: 0x6f4220, coat: 0xc23b4a, coat2: 0x9c2c3a, pants: 0x5b4a72, boots: 0xc98a94, gloves: 0xf0c9a8, scarf: warm ? 0xf4e2c0 : 0, hat: warm ? 0xf3e6cf : 0, band: 0xc23b4a, cuff: 0xe9d8ba, pom: 0xc23b4a, tie: 0xc23b4a, style: 'braids', lashes: true, pep: 1.12 },
});

// Mama's own mitten, seen from her eyes
export function makeMitten(color, cuffColor, s) {
  const g = new THREE.Group(), m = knit(color, 4, 4); const p = mesh(new THREE.SphereGeometry(.052, 26, 20), m, g, 0, 0, -.05); p.scale.set(.95, .62, 1.45); const th = mesh(new THREE.CapsuleGeometry(.019, .04, 6, 14), m, g, -s * .05, .008, -.03); th.rotation.set(-1.1, 0, s * .75);
  const c = mesh(new THREE.CylinderGeometry(.046, .056, .07, 24), rib(cuffColor, 10), g, 0, 0, .045); c.rotation.x = Math.PI / 2; const a = mesh(quilted([[.05, .06], [.066, .1], [.074, .22], [.08, .42]], 3, .012), puffy(0x5a3b63), g); a.rotation.x = Math.PI / 2; return g;
}
