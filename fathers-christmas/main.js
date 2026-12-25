import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../mothers-christmas/lib/BufferGeometryUtils.js';
import { makePerson, animate, FAMILY } from '../mothers-christmas/trail/people.js?v=3';

await document.fonts?.load('40px "Berkshire Swash"').catch(() => {});   // the wooden signs use this lettering
import { edits, color } from '../mothers-christmas/edits.js?v=14';

/* ------------------------------------------------------------------ season */
// The season comes from today's date. To preview one, add ?season=spring
// (or summer, autumn, winter) to the end of the address.
const now = new Date(), month = now.getMonth();
const asked = new URLSearchParams(location.search).get('season') ?? edits.season;
const SEASONS = {
  winter: { // Cool evenings, the sun going down over the sea
    greeting: 'Happy winter, Dada', top: 0x3f5a9c, mid: 0xc79ab0, low: 0xffb27a, clouds: .75, stars: .5, sea: 0x24485f, fog: 0xdcb4b4, sun: 0xffb68a, sunI: 2.3, sunPos: [20, 6.4, -13], hemiSky: 0xc9b8e6, hemiGround: 0xb9bbda, hemiI: 1.35, exposure: 1, glow: 1, leaf: [0xffd9a0],
  },
  spring: { // Hot, bright days
    greeting: 'Happy spring, Dada', top: 0x4a9fd8, mid: 0x9fd0ea, low: 0xfdf0dc, clouds: .35, stars: 0, sea: 0x1f7585, fog: 0xdfe6e4, sun: 0xfff0d0, sunI: 3.1, sunPos: [12, 17, 8], hemiSky: 0xd6ebff, hemiGround: 0xc4a27c, hemiI: 1.25, exposure: .92, glow: .3, leaf: [0xf0609a, 0xf6c33a, 0x5fc27a, 0x5ab0e8],
  },
  summer: { // The monsoon
    greeting: 'Happy monsoon, Dada', top: 0x5b6b7a, mid: 0x8b9aa6, low: 0xb9c2c6, clouds: .9, stars: 0, sea: 0x3f5a5e, fog: 0xa3afb6, sun: 0xdfe8f0, sunI: 1.1, sunPos: [10, 18, 6], hemiSky: 0xd3dfea, hemiGround: 0x7d8078, hemiI: 1.75, exposure: .95, glow: .7, leaf: [0xffffff],
  },
  autumn: { // Diwali evenings
    greeting: 'Happy fall, Dada', top: 0x1c2458, mid: 0x6b4a86, low: 0xf0926a, clouds: .4, stars: 1, sea: 0x1c2f52, fog: 0x9a6f8c, sun: 0xff9a68, sunI: 1.9, sunPos: [20, 4.6, -12], hemiSky: 0xa99ae0, hemiGround: 0x9a6c5c, hemiI: 1.55, exposure: 1.08, glow: 1, leaf: [0xffc060, 0xff9a4a],
  },
};
const season = Object.hasOwn(SEASONS, asked ?? '') ? asked
  : ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][month];
const S = SEASONS[season];
const winter = season === 'winter';
// Lights, wreath and tree stay up from December 1 to January 6.
const christmas = winter && edits.christmas !== 'off' && (asked === 'winter' || edits.christmas === 'on' || month === 11 || (month === 0 && now.getDate() <= 6));
document.documentElement.dataset.season = season;
const greeting = christmas ? 'Merry Christmas, Dada' : S.greeting;
document.getElementById('greeting').textContent = greeting;
document.title = greeting;

/* -------------------------------------------------------------------- menu */
const button = document.getElementById('menuButton'), menu = document.getElementById('menu');
function setMenu(open) {
  button.setAttribute('aria-expanded', open);
  button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  menu.classList.toggle('open', open);
  menu.inert = !open;
}
button.addEventListener('click', () => setMenu(button.getAttribute('aria-expanded') !== 'true'));
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); button.focus(); } });
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('pointerdown', e => { if (!e.target.closest('header')) setMenu(false); });

/* ----------------------------------------------------------------- helpers */
let seed = 7;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const range = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1) * .3 + noise(x * 4.3, y * 4.3 + 5) * .15;
const C = h => new THREE.Color(h);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(S.fog, 60, 620);

// Every outdoor material passes through here: in winter, snow settles on
// whatever faces up. `siding` draws clapboards from world height.
function mat(color, o = {}) {
  const { snow = 1, siding = false, basic, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, ...rest });
  const useSnow = false;
  if (!useSnow && !siding) return m;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp4 = vec4(transformed,1.); vec3 wn3 = objectNormal;
        #ifdef USE_INSTANCING
          wp4 = instanceMatrix*wp4; wn3 = mat3(instanceMatrix)*wn3;
        #endif
        vWP=(modelMatrix*wp4).xyz; vWN=normalize(mat3(modelMatrix)*wn3);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;\nfloat h3(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.7)))*43758.5);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${siding ? `float b=fract(vWP.y*6.2), row=floor(vWP.y*6.2), al=vWP.x+vWP.z; float seam=fract(al*.42+h3(vec3(row,1.,2.))); float brd=h3(vec3(row,floor(al*.42+h3(vec3(row,1.,2.))),3.)); diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,.12,b))*mix(1.06,.9,b)*(.88+.2*brd)*mix(.7,1.,smoothstep(0.,.006,seam)); diffuseColor.rgb*=.96+.07*sin(vWP.y*170.+sin(al*5.+brd*30.)*2.5);` : ''}
        ${useSnow ? `float sn=smoothstep(.22,.5,vWN.y+.16*sin(vWP.x*7.+vWP.z*5.)*sin(vWP.z*9.-vWP.y*6.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,1.),sn*${snow.toFixed(2)});` : ''}`);
    if (siding) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{ float q=fract(vWP.y*6.2); normal=normalize(normal+(viewMatrix*vec4(0.,1.,0.,0.)).xyz*mix(-.9,.13,smoothstep(.03,.1,q))); }');
  };
  m.customProgramCacheKey = () => `m${useSnow ? snow : 0}${siding}`;
  return m;
}
function add(geo, material, x = 0, y = 0, z = 0, parent = scene) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
const box = (w, h, d, material, x, y, z, parent) => add(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
const group = (x = 0, y = 0, z = 0, parent = scene) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const dummy = new THREE.Object3D();
function instances(geo, material, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((p, i) => {
    dummy.position.set(...p.p); p.q ? dummy.quaternion.copy(p.q) : dummy.rotation.set(...(p.r ?? [0, 0, 0])); const s = p.s ?? 1;
    Array.isArray(s) ? dummy.scale.set(...s) : dummy.scale.setScalar(s);
    dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); if (p.c !== undefined) m.setColorAt(i, C(p.c));
  });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); scene.add(m); return m;
}
const ball = (r, d) => { const g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); return mergeVertices(g); };
const snowMat = new THREE.MeshStandardMaterial({ color: 0xf3f7ff, roughness: .95 });
// A pillow of snow with rounded, uneven edges.
function snowPillow(w, l, t) {
  const g = new THREE.PlaneGeometry(w, l, Math.ceil(w * 9), Math.ceil(l * 9)).rotateX(-Math.PI / 2), p = g.attributes.position, o = range(0, 90);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), e = Math.max(0, Math.min(w / 2 - Math.abs(x), l / 2 - Math.abs(z))), k = Math.sqrt(Math.min(1, e / Math.min(.22, w / 3, l / 3)));
    p.setXYZ(i, x * (1 + .012 * noise(z * 3 + o, 1)), k * t * (.66 + .6 * fbm(x * 1.1 + o, z * 1.1) + .2 * fbm(x * 4.2, z * 4.2 + o)) - (1 - k) * .03, z + (z > l / 2 - .3 ? .1 * noise(x * 2.4 + o, 3) : 0));
  }
  g.computeVertexNormals(); return g;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const plain = (c, r = .8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
// Shiny things reflect the sky; the reflection is attached once the renderer exists.
const shiny = [];
const gloss = (c, r = .18, metalness = .75) => { const m = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness }); shiny.push(m); return m; };
const brass = gloss(0xd9a441, .28, .9);
const lathe = (pts, n = 18) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
// A softly rounded block, for stones, cushions and logs' ends.
const pebble = ball(1, 6); { const p = pebble.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, ...[p.getX(i), p.getY(i), p.getZ(i)].map(c => Math.sign(c) * Math.abs(c) ** .5)); pebble.computeVertexNormals(); }

// Soft round glows and light bulbs, collected here and drawn together
const glows = [], bulbs = [], BULB = [0xff4b3e, 0xffc23d, 0x3fd17a, 0x4aa8ff, 0xff8a3c];
const glow = (x, y, z, c, s) => glows.push([x, y, z, c, s]);
const bulb = (x, y, z, i, s = .05) => { bulbs.push({ p: [x, y, z], s: [s * .8, s * 1.3, s * .8], c: BULB[i % 5] }); glow(x, y, z + .03, BULB[i % 5], s * 7); };

// Evergreen sprigs: a twig with needles. The Christmas tree, wreath and garlands are all made of these.
const sprigGeo = (() => {
  const pos = [], nor = [], N = 26;
  for (let i = 0; i < N; i++) {
    const f = i / N, a = i * 2.4, o = V(Math.cos(a), 0, Math.sin(a)), side = V(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(.036), b = V(0, f * .86, 0), tip = b.clone().addScaledVector(o, .36 * (1 - f * .45)).add(V(0, .3, 0));
    const n = o.clone().add(V(0, .5, 0)).normalize(), p = b.clone().add(side), q = b.clone().sub(side);
    for (const v of [p, q, tip, q, p, tip]) { pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
})();
const sprigs = [], NEEDLE = [0x2f7a4a, 0x26683f, 0x3a8a52, 0x1f5a38], spin = new THREE.Quaternion();
const sprig = (p, dir, len) => sprigs.push({ p: p.toArray(), q: new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize()).multiply(spin.setFromAxisAngle(UP, range(0, 6.28)).clone()), s: len, c: pick(NEEDLE) });
function bow(x, y, z, size, color = 0xc4262b, parent = scene) {
  const g = group(x, y, z, parent), m = plain(color, .45); g.scale.setScalar(size);
  for (const s of [-1, 1]) {
    const loop = add(new THREE.TorusGeometry(.5, .17, 10, 22), m, s * .55, .1, 0, g); loop.scale.set(1, .62, 1.3); loop.rotation.z = s * .35;
    const tail = add(new THREE.BoxGeometry(.3, 1.3, .07), m, s * .3, -.75, 0, g); tail.rotation.z = s * .32;
  }
  add(new THREE.SphereGeometry(.24, 14, 10), m, 0, .06, .12, g); return g;
}
// Greenery along a line, with berries and (optionally) lights
const berries = [];
let gi = 0;
function garland(pts, thick = .17, lights = true) {
  const c = new THREE.CatmullRomCurve3(pts), n = Math.ceil(c.getLength() / .02);
  for (let i = 0; i <= n; i++) {
    const p = c.getPointAt(i / n), t = c.getTangentAt(i / n), d = V(range(-1, 1), range(-1, 1), range(-.3, 1)).normalize();
    sprig(p, t.multiplyScalar(i % 2 ? .75 : -.75).add(d), thick * range(.85, 1.2));
    if (i % 10 === 2) berries.push({ p: [p.x + d.x * .05, p.y + d.y * .05, p.z + .07], s: .019, c: 0xd3282c });
    if (lights && i % 14 === 3) bulb(p.x + range(-.03, .03), p.y + range(-.04, .03), p.z + .09, gi++, .032);
  }
}
const swag = (a, b, drop) => [0, .25, .5, .75, 1].map(t => V(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - drop * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t));

/* --------------------------------------------------------------------- sky */
const sunDir = new THREE.Vector3(...S.sunPos).normalize();
const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { a: { value: C(S.top) }, b: { value: C(S.mid) }, c: { value: C(S.low) }, k: { value: S.clouds }, st: { value: S.stars }, t: { value: 0 }, sd: { value: sunDir }, sc: { value: C(S.sun) }, sk: { value: season === 'summer' ? 0 : 1 } },
  vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 a,b,c; uniform float k,st,t,sk; uniform vec3 sd,sc;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float f(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
      vec3 col=mix(c,b,smoothstep(0.,.17,y)); col=mix(col,a,smoothstep(.12,.55,y));
      vec2 q=v.xz/(y+.22)*1.5+vec2(y*3.); float cl=smoothstep(.5,.78,f(q+vec2(t*.004,0.)))*smoothstep(.03,.14,y);
      col=mix(col,mix(c,vec3(1.),.55*(1.-st)),cl*k);
      vec2 g=v.xy/max(.2,abs(v.z))*70.; vec2 id=floor(g); float s=h(id); vec2 o=fract(g)-.5;
      col+=st*step(.955,s)*smoothstep(.16,.0,length(o))*smoothstep(.16,.45,y)*(.5+.5*sin(t*1.4+s*400.))*(1.-cl);
      float sn=max(dot(v,sd),0.); col+=sc*sk*(smoothstep(.99935,.9996,sn)*1.6+pow(sn,500.)*.6+pow(sn,14.)*.22); if(v.y<0.) col=mix(col,c,smoothstep(0.,-.05,v.y));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`,
}));
scene.add(sky);

/* ------------------------------------------------------------------ lights */
scene.add(new THREE.HemisphereLight(S.hemiSky, S.hemiGround, S.hemiI));
const sun = new THREE.DirectionalLight(S.sun, S.sunI);
sun.position.copy(sunDir).multiplyScalar(45); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 4;
Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 15, bottom: -13, near: 5, far: 90 });
scene.add(sun);

const time = { value: 0 }, scaleU = { value: 900 };
function particles(n, fill, vertex, fragment, uniforms = {}, blending = THREE.NormalBlending) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const [p, q] = fill(i); a.set(p, i * 3); b.set(q, i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('q', new THREE.BufferAttribute(b, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { t: time, px: scaleU, ...uniforms },
    vertexShader: `attribute vec4 q; uniform float t,px; uniform vec3 eye; varying vec4 v; varying float r; void main(){ vec3 p=position; float size=1.; ${vertex} vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*px/-mv.z; }`,
    fragmentShader: `varying vec4 v; varying float r; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 c=gl_PointCoord-.5; ${fragment} 
#include <colorspace_fragment>
}` }));
  m.frustumCulled = false; scene.add(m); return m;
}
/* -------------------------------------------------------------- the layout */
// A made-up walk through Mumbai: a bazaar lane, a curved seafront, then the Gateway.
// The bay is a curve; d is the distance from its edge (negative is land).
const coast = z => 20 + .0035 * (z + 70) ** 2 - (z < -300 ? .0035 * (z + 300) ** 2 * .9 : 0), bend = z => .007 * (z + 70);
const PLAZA = { x0: 21, x1: 60, z0: -103, z1: -142 }, inPlaza = (x, z) => x > PLAZA.x0 && x < PLAZA.x1 && z < PLAZA.z0 && z > PLAZA.z1;
const PATH = new THREE.CatmullRomCurve3([[0, 41], [.4, 27], [-.4, 12], [.1, -3], [1.8, -13], [8, -20.5], [16, -26], [21.6, -33.5], [19.2, -45], [17.35, -60], [17, -72], [17.9, -86], [19.6, -97], [24.5, -105], [31, -109.5]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const LEN = PATH.getLength(), STEP = .5, SAMPLES = Array.from({ length: Math.ceil(LEN / STEP) + 1 }, (_, i) => PATH.getPointAt(Math.min(1, i * STEP / LEN)));
const CELL = 8, cells = new Map(); SAMPLES.forEach((p, i) => { const a = Math.floor(p.x / CELL), b = Math.floor(p.z / CELL); for (let u = -3; u < 4; u++) for (let v = -3; v < 4; v++) { const k = (a + u) * 1000 + b + v; cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); } });
function nearest(x, z) { const list = cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); let d = 1e9, i = 0; if (!list) return { d: 99, s: 0 }; for (const n of list) { const p = SAMPLES[n], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; i = n; } }
  let s = i * STEP; d = Math.sqrt(d); for (const j of [i - 1, i]) { const a = SAMPLES[j], b = SAMPLES[j + 1]; if (!a || !b) continue; const ux = b.x - a.x, uz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz))), e = Math.hypot(a.x + ux * t - x, a.z + uz * t - z); if (e < d) { d = e; s = (j + t) * STEP; } } return { d, s }; }
const along = (s, u = 0) => { const k = Math.min(1, Math.max(0, s / LEN)), p = PATH.getPointAt(k), t = PATH.getTangentAt(k); return { x: p.x - t.z * u, z: p.z + t.x * u, tx: t.x, tz: t.z }; };

const SITES = [['mail', 8.5, -1, 2.7], ['list', 24, 1, 3.35], ['music', 42, -1, 2.9], ['chat', 98, -1, 2.2], ['weather', 119, 1, 2.1], ['ai', LEN - 1.5, 1, 2.6]].map(([id, s, side, off]) => { const p = along(s, side * off), q = along(s); return { id, s, x: p.x, z: p.z, ry: Math.atan2(q.x - p.x, q.z - p.z) }; });
const road = d => smooth(-18.2, -17.9, d) * (1 - smooth(-6.1, -5.8, d));
function height(x, z) { const d = x - coast(z); if (inPlaza(x, z)) return 0; return d > 0 ? -2.3 : -.12 * road(d); }
// Keeps everyone in the lane, on the promenade and off the busy road
function bounds(x, z) {
  if (z > -9.5) return [Math.max(-3.4, Math.min(3.4, x)), Math.min(42.5, z)];
  const c = coast(z); if (z > -102.6) x = Math.min(x, c - .95); else { x = Math.min(x, PLAZA.x1 - 1); z = Math.max(z, PLAZA.z1 + 1); }
  if (z < -36 && z > -103) x = Math.max(x, c - 5.6); return [x, z];
}
// Snow settles on anything facing up. `gate` says where it can reach.
const SNOW = winter;
function snowy(m, gate = '1.') {
  if (!SNOW || !m.isMeshStandardMaterial || m.userData.snow) return m; m.userData.snow = true; const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 sW; varying vec3 sN;').replace('#include <fog_vertex>', '#include <fog_vertex>\n{ vec4 a4=vec4(transformed,1.); vec3 b3=objectNormal;\n#ifdef USE_INSTANCING\na4=instanceMatrix*a4; b3=mat3(instanceMatrix)*b3;\n#endif\nsW=(modelMatrix*a4).xyz; sN=normalize(mat3(modelMatrix)*b3); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 sW; varying vec3 sN; float sh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float sn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}')
      .replace('#include <roughnessmap_fragment>', `{ float nz=sn2(sW.xz*1.3)*.6+sn2(sW.xz*4.7+3.)*.4, sd=sW.x-(20.+.0035*(sW.z+70.)*(sW.z+70.)); float up=(gl_FrontFacing?1.:-1.)*sN.y; float cv=smoothstep(.42,.7,up+(nz-.5)*.35)*clamp(float(${gate}),0.,1.); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9,.93,1.)*(.93+.1*nz),cv); }\n#include <roughnessmap_fragment>`); };
  m.customProgramCacheKey = () => key + 'snow' + gate; return m;
}
const TROD = `(sd>-18.&&sd<-6.&&sW.y<-.05) ? .82*(1.-.8*smoothstep(.42,.14,min(abs(abs(sd+9.)-.74),abs(abs(sd+15.)-.74))))*smoothstep(.12,.4,nz) : mix(1.,smoothstep(.44,.66,nz),.95*(1.-smoothstep(.5,2.1,sW.z>-12.?abs(sW.x):sW.z>-34.?1.:sW.z>-102.?abs(sd+3.):1.4)))`, HIGH = 'max(step(2.2,sW.y),step(sW.z,-30.))';
const lit = S.glow > .5, iron = plain(0x23272b, .5), steel = gloss(0xc9ced2, .3, .8);

/* ----------------------------------------------------- thousands of blocks */
// Walls, ledges, shutters and railings are all one instanced block, tinted one by one
const cubes = [], panes = [], dark = [], shopsAt = [[], [], [], [], []], E3 = new THREE.Euler(), quat = (rx, ry, rz = 0) => new THREE.Quaternion().setFromEuler(E3.set(rx, ry, rz, 'YXZ')).clone();
const frameAt = (ox, oz, ry) => { const c = Math.cos(ry), s = Math.sin(ry), at = (u, y, o) => [ox + u * c + o * s, y, oz - u * s + o * c]; return { ry, at, b: (u, y, o, w, h, d, col, rx = 0, rz = 0) => cubes.push({ p: at(u, y, o), s: [w, h, d], q: quat(rx, ry, rz), c: col }) }; };
const tint = (c, k) => C(c).offsetHSL(0, 0, k);
function wallMat() { // plaster with grime, rain streaks and a little unevenness
  const m = new THREE.MeshStandardMaterial({ roughness: .9 }); m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 w4=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw4=instanceMatrix*w4;\n#endif\nvW=(modelMatrix*w4).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; float q2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(q2(i),q2(i+vec2(1,0)),f.x),mix(q2(i+vec2(0,1)),q2(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ float a=vW.x+vW.z*1.01; float g=n2(vec2(a*.7,vW.y*.45))*.6+n2(vec2(a*2.3,vW.y*1.7))*.4; float st=n2(vec2(a*5.,vW.y*.28)); diffuseColor.rgb*=mix(.8,1.07,g)*mix(.86,1.03,smoothstep(.2,.55,st)); diffuseColor.rgb*=mix(.74,1.,smoothstep(0.,1.1,vW.y+g*.5)); }`); };
  m.customProgramCacheKey = () => 'wall'; return m;
}
const walls = snowy(wallMat(), HIGH);

/* ------------------------------------------------------------------ ground */
const speck = (x, W, H, n, a) => { for (let i = 0; i < n; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; x.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 3, 1 + rnd() * 3); } };
const tiled = (w, h, f) => { const t = canvasTex(w, h, f); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const wet = season === 'summer', groundMat = (map, r = .95) => { const m = new THREE.MeshStandardMaterial({ map, roughness: wet ? .32 : r }); if (wet) shiny.push(m); return snowy(m, TROD); };
const paver = tiled(512, 512, x => { x.fillStyle = '#8b7d70'; x.fillRect(0, 0, 512, 512); for (let j = 0; j < 8; j++) for (let i = -1; i < 5; i++) { const k = 128 + rnd() * 34; x.fillStyle = `rgb(${k + 26},${k + 12},${k})`; x.beginPath(); x.roundRect(i * 128 + (j % 2) * 64 + 3, j * 64 + 3, 122, 58, 9); x.fill(); } speck(x, 512, 512, 2600, .13); });
const tiles = tiled(512, 512, x => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const band = j === 0 || j === 4, k = rnd() * 14; x.fillStyle = band ? `rgb(${168 + k},${96 + k},${76 + k})` : (i + j) % 2 ? `rgb(${206 + k},${194 + k},${174 + k})` : `rgb(${190 + k},${178 + k},${160 + k})`; x.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61); } speck(x, 512, 512, 1800, .1); });
const tar = tiled(256, 256, x => { x.fillStyle = '#4b4a4e'; x.fillRect(0, 0, 256, 256); speck(x, 256, 256, 5200, .13); });
function strip(d0, d1, y0, y1, m, k, za = 90, zb = -480) { const n = Math.ceil((za - zb) / 3), pos = [], uv = [], ix = []; for (let i = 0; i <= n; i++) { const z = za + (zb - za) * i / n, c = coast(z), v = -z * Math.sqrt(1 + bend(z) ** 2) / k; pos.push(c + d0, y0, z, c + d1, y1, z); uv.push(d0 / k, v, (d1 === d0 ? d0 + y1 - y0 : d1) / k, v); if (i < n) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); const q = add(g, m); q.castShadow = false; return q; }
const promMat = groundMat(tiles, .8), stoneSide = plain(0x857c72, .95);
strip(-6, 0, 0, 0, promMat, 3); strip(-18, -6, -.12, -.12, groundMat(tar), 3); strip(-400, -18, 0, 0, groundMat(paver), 3.6);
for (const [d, a, b] of [[-6, -.12, 0], [-18, 0, -.12], [0, 0, -3]]) { stoneSide.side = THREE.DoubleSide; strip(d, d, a, b, stoneSide, 3); }
{ // Lane lines, and the crossing where the path meets the road
  const dash = [], zebra = []; for (let z = 88; z > -330; z -= 6) for (const d of [-12]) if (Math.abs(z + 23.5) > 6) dash.push({ p: [coast(z) + d, -.112, z], s: [.14, 1, 2.4], r: [0, Math.atan2(bend(z), 1), 0] });
  for (let i = 0; i < 9; i++) { const d = -17.2 + i * 1.32, z = -21.2 - i * .72; zebra.push({ p: [coast(z) + d, -.111, z], s: [.62, 1, 3.6], r: [0, Math.atan2(bend(z), 1), 0] }); }
  const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m = snowy(new THREE.MeshStandardMaterial({ color: 0xe9e4d6, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2 }), TROD); instances(g, m, [...dash, ...zebra], false);
  const kerb = []; for (let z = 88, i = 0; z > -230; z -= 1.2, i++) kerb.push({ p: [coast(z) - 6.02, -.045, z], s: [.22, .17, 1.22], r: [0, Math.atan2(bend(z), 1), 0], c: i % 2 ? 0xf0d24a : 0x2b2b2d }); instances(new THREE.BoxGeometry(1, 1, 1), snowy(plain(0xffffff), 'step(.35,nz)'), kerb, false);
}
{ // The plaza stands out in the harbour
  const w = PLAZA.x1 - PLAZA.x0, h = PLAZA.z0 - PLAZA.z1, g = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 3, uv.getY(i) * h / 3); const m = groundMat(tiles, .8); m.polygonOffset = true; m.polygonOffsetFactor = -1; add(g, m, (PLAZA.x0 + PLAZA.x1) / 2, .004, (PLAZA.z0 + PLAZA.z1) / 2).castShadow = false; box(w - .02, 4, h - .02, stoneSide, (PLAZA.x0 + PLAZA.x1) / 2, -2.02, (PLAZA.z0 + PLAZA.z1) / 2);
}

/* --------------------------------------------------------------------- sea */
const sea = add(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { t: time, sd: { value: sunDir }, sc: { value: C(S.sun) }, hi: { value: C(S.low) }, up: { value: C(S.mid) }, deep: { value: C(S.sea) }, fg: { value: C(S.fog) }, g: { value: wet ? .15 : 1 } },
  vertexShader: 'varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }',
  fragmentShader: `varying vec3 w; uniform float t,g; uniform vec3 sd,sc,hi,up,deep,fg; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float wv(vec2 p){ return n(p*.22+vec2(t*.16,t*.1))*1.1+n(p*.6-vec2(t*.3,-t*.12))*.5+n(p*1.7+vec2(t*.5,t*.35))*.2+n(p*4.+vec2(-t*.8,t*.6))*.07; }
  void main(){ vec3 v=cameraPosition-w; float r=length(v); v/=r; float far=1./(1.+r*.012); float e=.12+r*.004; float a=wv(w.xz); vec3 nn=normalize(vec3((a-wv(w.xz+vec2(e,0.)))/e*.55*far,1.,(a-wv(w.xz+vec2(0.,e)))/e*.55*far));
    float f=.04+.96*pow(1.-max(dot(v,nn),0.),4.); vec3 R=reflect(-v,nn); vec3 sk=mix(hi,up,smoothstep(0.,.45,abs(R.y))); vec3 c=mix(deep*(.7+.5*a),sk,clamp(f,0.,.88));
    float s=max(dot(R,sd),0.); c+=sc*(pow(s,220.)*3.5+pow(s,24.)*.28)*g;
    float zz=w.z+70.; float cd=w.x-(20.+.0035*zz*zz); float foam=smoothstep(3.6,.4,abs(cd-1.6-1.2*sin(t*.7+w.z*.2))+n(w.xz*2.+t*.4)*2.2); c=mix(c,vec3(.9,.93,.93)*(.45+.5*length(hi)*.6),foam*.7*step(-400.,w.z));
    c=mix(c,fg,smoothstep(120.,640.,r)); gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` }), 300, -2.3, -100); sea.castShadow = sea.receiveShadow = false;
// The sea wall, and the concrete tetrapods below it
{
  for (let z = 88; z > -250; z -= 2.4) { if (z < -101 && z > -143) continue; const c = coast(z), a = Math.atan2(bend(z), 1); cubes.push({ p: [c - .28, .3, z], s: [.5, .6, 2.46], q: quat(0, a), c: 0xb8aa98 }); cubes.push({ p: [c - .28, .63, z], s: [.62, .09, 2.46], q: quat(0, a), c: 0xd2c6b4 }); }
  const leg = [V(0, 1, 0), V(.94, -.33, 0), V(-.47, -.33, .82), V(-.47, -.33, -.82)].map(d => { const g = new THREE.CylinderGeometry(.24, .42, 1.15, 9); g.translate(0, .58, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); return g; }), tp = [];
  for (let z = 80; z > -230; z -= .78) { if (z < -100 && z > -144) continue; for (const k of [0, 1]) tp.push({ p: [coast(z) + range(.7, 1.6) + k * 1.5, -1.25 - k * .75 + range(-.2, .3), z + range(-.3, .3)], r: [range(0, 6), range(0, 6), range(0, 6)], s: range(.72, .98), c: tint(0x9a9189, range(-.09, .07)) }); }
  for (let i = 0; i < 90; i++) { const side = i % 3, x = side === 0 ? PLAZA.x1 + range(.6, 2) : range(PLAZA.x0 + 4, PLAZA.x1), z = side === 0 ? range(PLAZA.z1, PLAZA.z0) : side === 1 ? PLAZA.z0 + range(.6, 2) : PLAZA.z1 - range(.6, 2); if (x - coast(z) > .8) tp.push({ p: [x, range(-1.9, -1.4), z], r: [range(0, 6), range(0, 6), 0], s: .9, c: tint(0x9a9189, range(-.09, .07)) }); }
  instances(mergeGeometries(leg), walls, tp);
}
/* --------------------------------------------------------------- buildings */
const cube = new THREE.BoxGeometry(1, 1, 1), solids = [], stops = [], perches = [], signFont = '"Berkshire Swash", Georgia, serif', boardFont = '"Alegreya Sans", "Noto Sans Devanagari", "Kohinoor Devanagari", "Nirmala UI", sans-serif';
const tanks = [], cloth = [], pots = [], leaves = [];
const WARM = [0xffd08a, 0xffc46e, 0xffe2b0, 0xffb765], PASTEL = [0xe9c08c, 0xd98f73, 0x9fbfae, 0xe7d3a4, 0xc9756a, 0x8fb0c4, 0xe3b7a4, 0xb9b487], SHUT = [0x2f6d5e, 0x35618c, 0x7a3b2c, 0x3f7d4a, 0x8a5a2e], CLOTH = [0xd9412e, 0xf0a92c, 0x2f7fb5, 0xe85d8c, 0xf5ead2, 0x3fa06b, 0x7b4a9c, 0xf2c438];
const pane = (F, u, y, o, w, h) => { const on = rnd() < (lit ? .62 : .08); (on ? panes : dark).push({ p: F.at(u, y, o), q: quat(0, F.ry), s: [w, h, 1], c: on ? pick(WARM) : pick([0x37505e, 0x2d4250, 0x46616c]) }); };
const paneTex = canvasTex(128, 160, x => { const g = x.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, '#fff'); g.addColorStop(1, '#c9b8a4'); x.fillStyle = g; x.fillRect(0, 0, 128, 160); for (const s of [0, 1]) for (let i = 0; i < 5; i++) { x.fillStyle = `rgba(120,60,40,${.16 + i % 2 * .12})`; x.fillRect(s ? 128 - i * 7 - 7 : i * 7, 0, 7, 160); } x.fillStyle = '#4a3524'; x.fillRect(61, 0, 6, 160); x.fillRect(0, 50, 128, 6); });
function wind(F, u, y, w, h, o = {}) {
  pane(F, u, y, .03, w, h); const t = o.trim ?? 0xf3e8d2; for (const s of [-1, 1]) F.b(u + s * (w / 2 + .05), y, .05, .1, h + .2, .14, t); F.b(u, y + h / 2 + .06, .05, w + .2, .12, .14, t); F.b(u, y - h / 2 - .07, .1, w + .36, .1, .26, t);
  if (o.shut) for (const s of [-1, 1]) { const cu = u + s * (w / 2 + .1 + w * .22); F.b(cu, y, .07, w * .44, h + .04, .06, o.shut); for (let i = 0; i < 6; i++) F.b(cu, y - h / 2 + (i + .5) * h / 6, .105, w * .36, .05, .03, tint(o.shut, .07)); }
  if (o.shade) F.b(u, y + h / 2 + .22, .3, w + .7, .07, .62, tint(t, -.1), .16);
}
function rail(F, u, y, o, w, col, gap = .17) { F.b(u, y + .95, o, w, .06, .07, col); F.b(u, y + .12, o, w, .05, .05, col); for (let x = -w / 2; x <= w / 2 + .01; x += gap) F.b(u + x, y + .52, o, .025, .82, .025, col); }
function wash(F, u, y, o, w) { for (let x = -w / 2 + .35; x < w / 2 - .2; x += range(.55, .8)) cloth.push({ p: F.at(u + x, y - .3, o), q: quat(range(-.06, .06), F.ry, range(-.05, .05)), s: [range(.38, .6), range(.5, .85), 1], c: pick(CLOTH) }); F.b(u, y + .1, o, w, .015, .015, 0xdedede); }
const board = (F, u, y, o, w, h, bg, fg, main, sub) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ roughness: .6, emissive: 0xffffff, emissiveIntensity: lit ? .32 : .05, map: canvasTex(768, Math.round(768 * h / w), x => { const W = x.canvas.width, H = x.canvas.height; x.fillStyle = bg; x.fillRect(0, 0, W, H); x.strokeStyle = fg; x.lineWidth = 7; x.strokeRect(12, 12, W - 24, H - 24); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${H * (sub ? .46 : .6)}px ${boardFont}`; x.fillText(main, W / 2, H * (sub ? .37 : .54), W * .9); if (sub) { x.font = `500 ${H * .24}px ${boardFont}`; x.fillText(sub, W / 2, H * .76, W * .88); } }) })); m.material.emissiveMap = m.material.map; m.position.set(...F.at(u, y, o)); m.rotation.y = F.ry; m.receiveShadow = true; scene.add(m); F.b(u, y, o - .06, w + .1, h + .1, .1, 0x3a2a20); return m; };
// What you see through each open shopfront
const goods = [0, 1, 2, 3, 4].map(k => new THREE.MeshBasicMaterial({ color: lit ? 0xd9c6b0 : 0xa89c90, map: canvasTex(512, 512, x => {
  const g = x.createRadialGradient(256, 120, 20, 256, 250, 380); g.addColorStop(0, '#ffe0a0'); g.addColorStop(1, '#6e4526'); x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  const P = [['#d8432f', '#f1a62f', '#4a9a55', '#f4d44c', '#c22f55'], ['#e85d8c', '#7b4a9c', '#2f8fb5', '#f0b02c', '#2f9a78', '#d43a3a'], ['#f6e4bd', '#f0a63a', '#c96a32', '#fff3dc', '#e06a86'], ['#3b6fa0', '#a63c34', '#e8d8b0', '#4c7f55', '#d99a35'], ['#c9ced2', '#e5b35a', '#a7763b', '#7f8b94', '#f0e8da']][k];
  for (let r = 0; r < 5; r++) { const y = 92 + r * 88; x.fillStyle = '#4d2f1a'; x.fillRect(16, y, 480, 9); let u = 24; while (u < 470) { x.fillStyle = pick(P); const w = k === 3 ? 10 + rnd() * 12 : k === 1 ? 34 + rnd() * 16 : 22 + rnd() * 18, h = k === 1 ? 62 : 28 + rnd() * 36; if (k === 0 || k === 2) { for (let q = 0; q < 3; q++) { x.beginPath(); x.arc(u + w / 2 + (q - 1) * 9, y - 11 - (q === 1 ? 15 : 0), 12, 0, 7); x.fill(); } } else { x.beginPath(); x.roundRect(u, y - h, w - 3, h, 4); x.fill(); x.fillStyle = 'rgba(255,255,255,.28)'; x.fillRect(u + 3, y - h + 6, w - 9, 6); } u += w + 5; } }
  const s = x.createLinearGradient(0, 0, 0, 512); s.addColorStop(0, 'rgba(30,14,4,.55)'); s.addColorStop(.18, 'rgba(30,14,4,0)'); s.addColorStop(1, 'rgba(30,14,4,.35)'); x.fillStyle = s; x.fillRect(0, 0, 512, 512); }) }));
const SIGNS = [['#1d5c8c', '#fff4d8', 'साडी सेंटर', 'Saree Centre'], ['#a3262a', '#ffe9b0', 'मिठाई', 'Sweets & Farsan'], ['#1f6b45', '#fff4d8', 'किराणा स्टोअर', 'General Store'], ['#e8b22e', '#4a1c14', 'फळे', 'Fresh Fruit'], ['#6b2f72', '#ffe9c4', 'पुस्तके', 'Books & Stationery'], ['#c9552b', '#fff3da', 'भांडी', 'Steel Utensils'], ['#264a7a', '#ffdf9a', 'टेलर', 'Tailor'], ['#8c1f3c', '#ffe6bc', 'बांगड्या', 'Bangles']], KIND = [1, 2, 4, 0, 3, 4, 1, 4]; let shopN = 0;
function house(ox, oz, ry, w, o = {}) {
  const F = frameAt(ox, oz, ry), n = o.floors ?? 3, G = 3.5, FH = 3.1, H = G + n * FH, d = o.d ?? 9, c = o.c ?? pick(PASTEL), t = o.trim ?? 0xf3e8d2, sh = pick(SHUT); F.b(0, H / 2, -d / 2, w, H, d, c); F.b(0, H + .3, -d / 2, w + .2, .6, d + .2, tint(c, -.06)); F.b(0, H + .02, .16, w + .3, .2, .5, t); F.b(0, G + .02, .12, w + .1, .22, .36, t);
  const bays = Math.max(1, Math.round(w / 3.1)), bw = w / bays;
  for (let i = 0; i < bays; i++) { const u = -w / 2 + (i + .5) * bw;
    if (o.home && i === Math.floor(bays / 2)) { F.b(u, 1.25, .06, 1.4, 2.5, .12, edits.door ? C(edits.door) : 0x2f6d5e); for (const s of [-1, 1]) for (const y of [.75, 1.75]) F.b(u + s * .33, y, .14, .48, .8, .05, edits.door ? tint(edits.door, .06) : 0x3d8371); for (const s of [-1, 1]) F.b(u + s * .8, 1.3, .1, .18, 2.7, .24, t); F.b(u, 2.68, .1, 1.8, .2, .28, t); F.b(u, .07, .5, 2, .14, 1, 0xb9aa96); swagMarigold(F, u, 2.55, .26, 1.5); }
    else if (o.shops !== false) { const k = shopN++ % SIGNS.length, q = SIGNS[k]; shopsAt[KIND[k]].push({ p: F.at(u, 1.42, .02), q: quat(0, ry), s: [bw - .42, 2.45, 1] }); F.b(u, .16, .2, bw - .4, .32, .5, 0x8d6b4c); for (const s of [-1, 1]) F.b(u + s * (bw / 2 - .1), 1.5, .08, .2, 3, .2, t); board(F, u, 3.05, .2, bw - .5, .72, q[0], q[1], q[2], q[3]); const ac = pick([0xc9402f, 0x2f7a5a, 0xe0a030, 0x2f6a9a]); for (let e = 0; e < 7; e++) F.b(u - (bw - .5) / 2 + (e + .5) * (bw - .5) / 7, 2.42, .74, (bw - .5) / 7, .04, 1.25, e % 2 ? 0xf6ecd6 : ac, .3); if (lit) { const p = F.at(u, 2.2, .5); glow(...p, 0xffc070, 1.5); }
      for (let e = 0; e < 4; e++) { const x = u - bw * .3 + e * bw * .2, col = pick(CLOTH); F.b(x, .36, .55, bw * .17, .2, .4, 0x8a5f38); for (let f = 0; f < 6; f++) leaves.push({ p: F.at(x + range(-.17, .17), .5 + range(0, .06), .55 + range(-.13, .13)), s: .075, c: col }); } }
    else wind(F, u, 1.7, 1.1, 1.5, { trim: t, shut: sh });
  }
  for (let f = 0; f < n; f++) { const y = G + f * FH;
    if (o.deco) { // Curved 1930s seafront flats
      const cw = w * .34; for (const s of [-1, 1]) { F.b(s * w * .31, y + .12, .55, w * .3, .16, 1.2, t); F.b(s * w * .31, y + .55, 1.12, w * .3, .72, .1, c); F.b(s * w * .31, y + .94, 1.12, w * .3 + .06, .09, .16, t); for (const e of [-1, 1]) F.b(s * w * .31 + e * w * .15, y + .55, .57, .1, .72, 1.1, c); pane(F, s * w * .31, y + 1.55, .03, w * .24, 2.1); for (let e = -1; e < 2; e++) F.b(s * w * .31 + e * w * .08, y + 1.55, .06, .07, 2.1, .06, t); }
      for (const k2 of [-.22, .22]) wind(F, cw * k2 * 1.5, y + 1.65, cw * .26, 1.4, { trim: t }); F.b(0, y + 2.62, .16, cw, .07, .32, t); F.b(0, y + 2.8, .16, cw, .07, .32, t); continue; }
    const long = !o.plain && (f + (o.k ?? 0)) % 2 === 0;
    if (long) { F.b(0, y + .1, .55, w - .4, .16, 1.15, 0x8a6a4a); rail(F, 0, y + .15, 1.06, w - .5, pick([0x2f5c4e, 0x6b3a26, 0x2f4a66])); for (let x = -w / 2 + .5; x < w / 2; x += (w - 1) / 3 - .01) F.b(x, y + 1.6, 1.05, .11, 2.9, .11, 0x7a4e30); if (rnd() < .8) wash(F, range(-1, 1), y + 1.02, 1.2, w * .55); for (let e = 0; e < 3; e++) { const p = F.at(range(-w / 2 + .6, w / 2 - .6), y + .3, .88); pots.push({ p, s: .15 }); for (let j = 0; j < 7; j++) leaves.push({ p: [p[0] + range(-.16, .16), p[1] + range(.15, .42), p[2] + range(-.16, .16)], s: range(.07, .13), c: pick([0x3f8a45, 0x5aa352, 0x2f7540, 0xe85d8c]) }); } }
    for (let i = 0; i < bays; i++) { const u = -w / 2 + (i + .5) * bw; wind(F, u, y + 1.6, bw * .34, long ? 2 : 1.45, { trim: t, shut: sh, shade: !long }); if (!long && rnd() < .4) { F.b(u + bw * .1, y + .42, .26, .8, .5, .42, 0xe6e4de); F.b(u + bw * .1, y + .42, .48, .5, .4, .02, 0x8d9296); } }
  }
  for (const s of [-1, 1]) F.b(s * (w / 2 - .12), H / 2, .1, .09, H, .09, 0x6e6a66);
  for (let i = 0; i < 2; i++) tanks.push({ p: F.at(range(-w / 3, w / 3), H + 1.15, -range(1.5, d - 1.5)), s: [.65, 1.15, .65], c: pick([0x1f2226, 0x1f2226, 0xdfe3e4]) });
  if (o.dome) for (const [u, r] of [[-w * .4, 1.1], [0, 2.3], [w * .4, 1.1]]) { const p = F.at(u, H + .5, -1.8); add(new THREE.CylinderGeometry(r, r, 1.4, 16), walls, p[0], p[1] + .5, p[2]).material = plain(c); add(lathe([[r * 1.12, 0], [r * 1.1, r * .3], [r * .95, r * .75], [r * .6, r * 1.15], [r * .15, r * 1.42], [.05, r * 1.6], [.04, r * 2]], 24), snowy(plain(0xa8483a, .6)), p[0], p[1] + 1.15, p[2]); }
  return { F, H };
}
// Marigold strings
const flowers = [], swagMarigold = (F, u, y, o, w, drop = .22) => { const n = Math.round(w / .075); for (let i = 0; i <= n; i++) { const t = i / n; flowers.push({ p: F.at(u - w / 2 + w * t, y - drop * 4 * t * (1 - t), o), s: .058, c: i % 5 === 0 ? 0xfff3d8 : i % 2 ? 0xf59a1c : 0xe8611c }); } for (const s of [-1, 1]) for (let i = 0; i < 7; i++) flowers.push({ p: F.at(u + s * w / 2, y - i * .075, o), s: .055, c: i % 2 ? 0xf59a1c : 0xe8611c }); };

house(0, 46.5, Math.PI, 9, { home: true, floors: 3, c: edits.house ? C(edits.house) : 0xd98f73, shops: false, d: 8 });
{ let z = 47; [[9, 3, 0xe7d3a4], [10.5, 4, 0x8fb0c4], [9, 3, 0xd98f73], [11, 4, 0x9fbfae], [9.5, 3, 0xe3b7a4], [8, 3, 0xe9c08c]].forEach(([w, f, c], i) => { house(-4.4, z - w / 2, Math.PI / 2, w - .05, { floors: f, c, k: i }); z -= w; }); }
{ let z = 47; [[10, 4, 0xc9756a], [9, 3, 0xe9c08c], [11, 4, 0xb9b487], [9.5, 3, 0x8fb0c4], [10, 4, 0xe7d3a4], [7.5, 3, 0x9fbfae]].forEach(([w, f, c], i) => { house(4.4, z - w / 2, -Math.PI / 2, w - .05, { floors: f, c, k: i + 1 }); z -= w; }); }
house(-7.5, -19.4, Math.PI / 2, 18, { floors: 4, c: 0xefdcb4, d: 8, k: 1 });
{ const row = (z, w, o) => { const a = Math.atan2(1, -bend(z)); house(coast(z) - 21, z, a, w, { d: 7, shops: false, trim: 0xfbf3e2, deco: true, ...o }); };
  [[-37, 13, 0xf1dfb8, 4], [-51.5, 13.5, 0xe8b9a0, 5], [-66, 14, 0xf4ecd8, 4], [-81, 14, 0xb7d0c4, 5], [-96, 14, 0xf0cf98, 4]].forEach(([z, w, c, f]) => row(z, w, { c, floors: f }));
  row(-118, 26, { c: 0xe4d6bd, floors: 4, deco: false, plain: true, dome: true }); row(-142, 17, { c: 0xe8b9a0, floors: 5 }); row(-161, 17, { c: 0xf1dfb8, floors: 6 });
  for (const [z, c] of [[8, 0xf4ecd8], [24, 0xe8b9a0], [41, 0xb7d0c4], [58, 0xf1dfb8]]) row(z, 14.5, { c, floors: 4, d: 6 }); }

{ // A painted mural where the lane meets the sea
  const z = -37, a = Math.atan2(1, -bend(z)), [x, , y] = frameAt(coast(z) - 21, z, a).at(-6.5, 0, -3.5), F = frameAt(x, y, Math.atan2(-Math.cos(a), Math.sin(a))), W = 6.2, H = 8.6;
  const t = canvasTex(720, 1000, c => { const g = c.createLinearGradient(0, 0, 0, 1000); g.addColorStop(0, '#1f6f78'); g.addColorStop(.55, '#f2a63c'); g.addColorStop(1, '#d9502f'); c.fillStyle = g; c.fillRect(0, 0, 720, 1000); for (let i = 0; i < 24; i += 2) { c.fillStyle = 'rgba(255,232,176,.22)'; c.beginPath(); c.moveTo(360, 560); c.arc(360, 560, 900, i * .2618, (i + 1) * .2618); c.fill(); } c.fillStyle = '#ffe6a6'; c.beginPath(); c.arc(360, 560, 170, 0, 7); c.fill(); c.fillStyle = '#143a4a'; for (let i = 0; i < 14; i++) { const h = 60 + hash(i, 8) * 210; c.fillRect(i * 53, 760 - h, 47, h); } for (let k = 0; k < 4; k++) { c.fillStyle = ['#1f6f78', '#2f8f94', '#1a5a66', '#143a4a'][k]; c.beginPath(); c.moveTo(0, 1000); for (let u = 0; u <= 720; u += 12) c.lineTo(u, 760 + k * 58 + 16 * Math.sin(u * .022 + k * 1.7)); c.lineTo(720, 1000); c.fill(); }
    c.textAlign = 'center'; c.lineJoin = 'round'; c.font = `700 190px ${boardFont}`; c.strokeStyle = '#7a1f2c'; c.lineWidth = 26; c.strokeText('मुंबई', 360, 235); c.fillStyle = '#fff1d2'; c.fillText('मुंबई', 360, 235); c.font = `92px ${signFont}`; c.lineWidth = 18; c.strokeText('Mumbai', 360, 345); c.fillText('Mumbai', 360, 345); c.strokeStyle = '#fff1d2'; c.lineWidth = 12; c.strokeRect(20, 20, 680, 960); });
  const m = add(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: t, roughness: .95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: lit ? .22 : 0 }), ...F.at(0, 6.4, .04)); m.rotation.y = F.ry; m.castShadow = false; for (const s of [-1, 1]) F.b(s * (W / 2 + .06), 6.4, .05, .14, H + .26, .16, 0xf3e8d2); for (const s of [-1, 1]) F.b(0, 6.4 + s * (H / 2 + .06), .05, W + .26, .14, .16, 0xf3e8d2); wind(F, 0, 13, 1.2, 1.5, { shut: 0x2f6d5e });
}
/* ----------------------------------------------------- skyline and bridge */
{ const m = new THREE.MeshStandardMaterial({ roughness: .8 }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vN2; varying float vR;').replace('#include <project_vertex>', '#include <project_vertex>\nvec3 sz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)); vL=position*sz; vN2=normal; vR=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL; varying vec3 vN2; varying float vR; float win;').replace('#include <color_fragment>', `#include <color_fragment>\n{ vec2 p=vec2(abs(vN2.x)>.5?vL.z:vL.x,vL.y)/vec2(2.6,3.3)+.5; vec2 f=fract(p); float w=step(.2,f.x)*step(f.x,.8)*step(.28,f.y)*step(f.y,.8)*step(abs(vN2.y),.5); float aa=smoothstep(.25,.9,max(fwidth(p.x),fwidth(p.y))); float k=fract(sin(dot(floor(p)+vR*50.,vec2(12.98,78.23)))*43758.5); win=mix(w*step(${lit ? '.62' : '.96'},k),${lit ? '.13' : '.01'},aa); w=mix(w,.32,aa); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.21,.27),w*.75); }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(1.,.62,.26)*win*.8;'); };
  const T = [], put = (z, d, w, h, dd) => (z > -48 && Math.abs(coast(z) + d) < 30) || T.push({ p: [coast(z) + d, h / 2, z], s: [dd, h, w], r: [0, Math.atan2(bend(z), 1), 0], c: tint(pick([0xe3d6c4, 0xc7cdd2, 0xd9b9a0, 0xb9c4c9, 0xeee3cf]), range(-.06, .03)) });
  for (let z = -182; z > -470; z -= range(13, 19)) put(z, -28, range(11, 16), range(16, 34), 13); for (let z = 60; z > -470; z -= range(15, 24)) put(z, -range(48, 62), range(12, 18), z < -150 ? range(34, 92) : range(22, 44), 15); for (let z = -60; z > -470; z -= range(22, 38)) put(z, -range(85, 130), range(14, 22), range(60, 125), 18); instances(cube, snowy(m), T, false); }
{ // A cable bridge out across the bay
  const g = group(235, -2.3, -205); g.rotation.y = .55; const m = plain(0xd8d2c8); box(4, 1.2, 420, m, 0, 11, 0, g).castShadow = false; const pts = []; for (const z of [-46, 46]) { for (const s of [-1, 1]) { const l = add(new THREE.CylinderGeometry(.9, 1.5, 62, 6), m, 0, 30, z + s * 6.5, g); l.rotation.x = -s * .2; } for (const s of [-1, 1]) for (let i = 1; i < 15; i++) pts.push(0, 58 - i * 1.2, z, 0, 11.6, z + s * (6 + i * 3.1)); } for (let z = -200; z <= 200; z += 25) box(2.4, 12, 2, m, 0, 5, z, g); const c = new THREE.BufferGeometry(); c.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(c, new THREE.LineBasicMaterial({ color: 0xefe6d6, transparent: true, opacity: .75 }))); g.updateMatrixWorld(); if (lit) for (let z = -205; z < 206; z += 11) { const w = g.localToWorld(V(0, 13, z)); glow(w.x, w.y, w.z, 0xffcf8a, 3.4); } }

/* ------------------------------------------------------------ the seafront */
const palms = [], fronds = [];
function palm(x, z, h = 6.5) { const a = range(0, 6.28), b = range(.4, 1), c = new THREE.CatmullRomCurve3([V(x, -.1, z), V(x + Math.cos(a) * b * .2, h * .4, z + Math.sin(a) * b * .2), V(x + Math.cos(a) * b, h, z + Math.sin(a) * b)]), g = new THREE.TubeGeometry(c, 22, .15, 9), p = g.attributes.position; for (let i = 0; i <= 22; i++) { const q = c.getPointAt(i / 22), k = (1.25 - .5 * i / 22) * (1 + .1 * (i % 2)); for (let j = 0; j < 10; j++) { const n = i * 10 + j; p.setXYZ(n, q.x + (p.getX(n) - q.x) * k, p.getY(n), q.z + (p.getZ(n) - q.z) * k); } } palms.push(g); const e = c.getPointAt(1); for (let i = 0; i < 17; i++) { const r = i * 2.4; fronds.push({ p: [e.x, e.y, e.z], q: quat(-.5 + i / 17 * 1.35, r), s: range(.85, 1.1), c: tint(0x5f9a48, range(-.07, .06)) }); } for (let i = 0; i < 6; i++) leaves.push({ p: [e.x + Math.cos(i) * .22, e.y - .22, e.z + Math.sin(i) * .22], s: .15, c: 0x8a7a35 }); solids.push([x, z, .25]); }
for (let z = -41; z > -101; z -= 9.5) palm(coast(z) - 5.15, z, range(6, 7.6)); for (let z = -27; z < 70; z += 13) palm(coast(z) - 5, z, 6.5); for (let z = -112; z > -215; z -= 12) if (!inPlaza(coast(z) - 5, z)) palm(coast(z) - 5, z, 7); palm(1.6, -26.5, 7.4); palm(-3, -23, 6);
{ const pos = [], N = 15; for (let i = 0; i < N; i++) { const t = i / N, z = t * 2.7, y = .5 * Math.sin(t * 2.4) - t * t * 1.25, l = .62 * Math.sin(.35 + t * 2.5) + .06; for (const s of [-1, 1]) pos.push(0, y, z, 0, y - .02, z + .15, s * l, y - .3 * l - .05, z + .34); const t2 = (i + 1) / N, z2 = t2 * 2.7, y2 = .5 * Math.sin(t2 * 2.4) - t2 * t2 * 1.25; pos.push(-.025, y, z, .025, y, z, 0, y2, z2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); instances(g, snowy(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7 }), '.85*step(.3,nz)'), fronds); add(mergeGeometries(palms), plain(0x8f7a62, .95)); }
{ // Lamp posts: at dusk they string the whole bay with lights
  const pole = [], arm = []; for (let z = 84; z > -440; z -= z > -230 ? 9.5 : 8) { if (z < -101 && z > -143) continue; const c = coast(z); if (z > -230) { pole.push({ p: [c - 5.6, 2.9, z], s: [1, 5.8, 1] }); arm.push({ p: [c - 5.6, 5.8, z], s: [2.2, .07, .07] }); } for (const s of [-1, 1]) { const x = c - 5.6 + s * 1.1; if (z > -230) arm.push({ p: [x, 5.72, z], s: [.5, .1, .2], c: 0xf6ead0 }); if (lit) { glow(x, 5.6, z, 0xffc774, z > -110 ? 1.7 : 2.6 + (-z - 110) * .009); if (z < -110 && s > 0) glow(c + 7, -2.1, z, 0xffb050, 3); } } } instances(new THREE.CylinderGeometry(.055, .09, 1, 8), iron, pole); instances(cube, plain(0x4a4d50), arm, false); }

/* ----------------------------------------------------------- the Gateway */
const GATE = { x: 43, z: -125, ry: -.5 };
{
  const g = group(GATE.x, 0, GATE.z); g.rotation.y = GATE.ry; const st = new THREE.MeshStandardMaterial({ color: 0xd3a868, roughness: .92 }); st.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=(modelMatrix*vec4(position,1.)).xyz; vM=normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vM; float hq(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}').replace('#include <color_fragment>', '#include <color_fragment>\n{ float a=(vO.x*.88+vO.z*.48)*(abs(vM.x)>.7?0.:1.)+(vO.z*.88-vO.x*.48)*(abs(vM.x)>.7?1.:0.); float r=floor(vO.y/.42); float u=a/.95+mod(r,2.)*.5; float k=hq(vec2(floor(u),r)); float j=smoothstep(0.,.03,fract(u))*smoothstep(0.,.06,fract(vO.y/.42)); diffuseColor.rgb*=mix(.8,1.12,k)*mix(.72,1.,j); }'); };
  snowy(st); const arch = (cx, w, h) => { const p = new THREE.Path(), r = w / 2, sp = h - w * .62; p.moveTo(cx - r, 0); p.lineTo(cx - r, sp); p.bezierCurveTo(cx - r, sp + w * .32, cx - r * .5, h - w * .13, cx, h); p.bezierCurveTo(cx + r * .5, h - w * .13, cx + r, sp + w * .32, cx + r, sp); p.lineTo(cx + r, 0); p.closePath(); return p; };
  const slab = (w, h, holes, d, z) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath(); s.holes = holes; return add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 20 }), st, 0, .5, z, g); };
  box(23, .25, 10.5, st, 0, .12, 0, g); box(22, .25, 9.6, st, 0, .37, 0, g);
  slab(9.6, 13, [arch(0, 5, 9.2)], 7.6, -3.8); slab(9.0, 12.4, [arch(0, 5.6, 9.7)], .3, 3.8); for (const s of [-1, 1]) { const q = slab(5.8, 8.4, [arch(0, 2.5, 5.6)], 6, -3); q.position.x = s * 7.6; const f = slab(5.2, 7.8, [arch(0, 3, 6)], .25, 3); f.position.x = s * 7.6; for (const k of [-1, 1]) for (let i = 0; i < 3; i++) box(.7, 1.1, .05, plain(0x6d4c2a), s * 7.6 + k * 2.05, 1.9 + i * 1.8, 3.27, g); }
  for (const [y, w, d] of [[13.55, 10.4, 8.4], [12.2, 9.9, 7.95]]) box(w, .32, d, st, 0, y, 0, g); for (const s of [-1, 1]) { box(6.1, .3, 6.6, st, s * 7.7, 8.95, 0, g); for (let i = 0; i < 9; i++) box(.4, .55, .3, st, s * (5.2 + i * .62), 9.35, 3.05, g); } for (let i = 0; i < 15; i++) for (const z of [-3.9, 3.9]) box(.38, .6, .3, st, -4.2 + i * .6, 13.95, z, g);
  // Lattice screens above the arch, and little brackets
  for (let i = 0; i < 9; i++) box(.55, .8, .08, plain(0x5e4226), -3.2 + i * .8, 11.25, 4.12, g); for (let i = 0; i < 16; i++) box(.16, .45, .5, st, -4.5 + i * .6, 13.2, 4.15, g);
  for (const x of [-4.95, 4.95]) for (const z of [-3.95, 3.95]) { add(new THREE.CylinderGeometry(.78, .9, 14.6, 8), st, x, 7.6, z, g); for (const y of [4.6, 9.2, 13.6]) add(new THREE.CylinderGeometry(1.02, .9, .34, 8), st, x, y, z, g); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; add(new THREE.CylinderGeometry(.08, .1, 1.5, 6), st, x + Math.cos(a) * .66, 15.6, z + Math.sin(a) * .66, g); } add(new THREE.CylinderGeometry(1.05, .95, .22, 8), st, x, 16.4, z, g); add(lathe([[.92, 0], [.98, .25], [.86, .68], [.5, 1.08], [.14, 1.32], [.06, 1.5], [.05, 2]], 20), st, x, 16.5, z, g); }
  g.updateMatrixWorld(); if (lit) for (const [x, y, z, s] of [[0, 3, 4.6, 6], [-7.6, 2, 3.8, 4], [7.6, 2, 3.8, 4], [0, 8, 2, 5]]) { const w = g.localToWorld(V(x, y, z)); glow(w.x, w.y, w.z, 0xffa04a, s); }
  if (lit) { const l = new THREE.PointLight(0xffa850, 90, 26, 1.5), w = g.localToWorld(V(0, 3.2, 9)); l.position.copy(w); scene.add(l); }
  for (const [x, z, r] of [[-7.6, 0, 3.4], [7.6, 0, 3.4], [-3.9, 0, 2], [3.9, 0, 2], [-3.9, 3, 1.4], [3.9, 3, 1.4]]) { const w = g.localToWorld(V(x, 0, z)); solids.push([w.x, w.z, r]); }
  // Bollards and chain around the edge
  const bl = [], ch = []; for (let x = PLAZA.x0 + 6; x <= PLAZA.x1 - .5; x += 2.4) for (const z of [PLAZA.z0 - .5, PLAZA.z1 + .5]) bl.push([x, z]); for (let z = PLAZA.z1 + 2.8; z < PLAZA.z0 - 1; z += 2.4) bl.push([PLAZA.x1 - .5, z]); instances(new THREE.CylinderGeometry(.09, .13, .9, 10), iron, bl.filter(([x, z]) => x > coast(z) + .5).map(([x, z]) => ({ p: [x, .45, z] })));
}
/* ------------------------------------------------------------------ stops */
const cardTex = (w, h, f) => canvasTex(w, h, f);
function sign(g, text, x, y, z, w = 1.05, ry = 0) { // Blue enamel street sign
  const h = .3, t = cardTex(512, Math.round(512 * h / w), c => { const W = c.canvas.width, H = c.canvas.height; c.fillStyle = '#184a7c'; c.fillRect(0, 0, W, H); c.strokeStyle = '#fff1d2'; c.lineWidth = 6; c.strokeRect(9, 9, W - 18, H - 18); c.fillStyle = '#fff1d2'; c.font = `${H * .6}px ${signFont}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, W / 2, H * .54, W * .86); }), s = group(x, y, z, g); s.rotation.y = ry; box(w + .05, h + .05, .035, iron, 0, 0, 0, s); const f = add(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: lit ? .28 : 0 }), 0, 0, .02, s); f.castShadow = false; return s; }
const rbox = (w, h, d, r, m, x, y, z, p) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(-a, -h / 2); s.lineTo(a, -h / 2); s.absarc(a, -b, r, -Math.PI / 2, 0); s.lineTo(w / 2, b); s.absarc(a, b, r, 0, Math.PI / 2); s.lineTo(-a, h / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -b); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); return add(new THREE.ExtrudeGeometry(s, { depth: d - r, bevelSize: r * .5, bevelThickness: r * .5, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(d - r) / 2), m, x, y, z, p); };
const post2 = (g, x, h, z = 0) => add(new THREE.CylinderGeometry(.035, .045, h, 10), iron, x, h / 2, z, g);
const wheel = new THREE.CylinderGeometry(1, 1, 1, 22).rotateZ(Math.PI / 2), rubber = plain(0x1c1c1f, .8);
const wheelAt = (g, x, y, z, r, w = .14) => { const q = add(wheel, rubber, x, y, z, g); q.scale.set(w, r, r); const h = add(wheel, steel, x, y, z, g); h.scale.set(w + .03, r * .55, r * .55); };
function stop(id, name, label, icon, build, look) { const q = SITES.find(a => a.id === id), g = group(q.x, 0, q.z), out = { id, name, label, icon, s: q.s, x: q.x, z: q.z, g }; g.rotation.y = q.ry; build(g, out); g.updateMatrixWorld(true); out.at = g.localToWorld(V(...look)); solids.push([q.x, q.z, out.r ?? .5]); stops.push(out); }
const selfLit = m => { m.material.emissiveMap = m.material.map; return m; };
const tube = (pts, r, m, g, n = 20) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n, r, 7), m, 0, 0, 0, g);
const marigolds = (g, a, b, y, z, drop) => { g.updateMatrixWorld(true); const n = Math.round(Math.abs(b - a) / .07); for (let i = 0; i <= n; i++) { const t = i / n, p = g.localToWorld(V(a + (b - a) * t, y - drop * 4 * t * (1 - t), z)); flowers.push({ p: p.toArray(), s: .052, c: i % 5 === 0 ? 0xfff3d8 : i % 2 ? 0xf59a1c : 0xe8611c }); } };

stop('mail', 'Gmail', 'Open Gmail', '✉', g => { // Red pillar box
  const r = gloss(0xb8242a, .35, .1), blk = plain(0x1d1d20, .5); add(new THREE.CylinderGeometry(.31, .33, .3, 28), blk, 0, .15, 0, g); add(new THREE.CylinderGeometry(.27, .27, 1.05, 32), r, 0, .8, 0, g); add(new THREE.CylinderGeometry(.33, .3, .09, 32), r, 0, 1.36, 0, g); add(lathe([[.33, 0], [.31, .07], [.2, .15], [.05, .19], [0, .19]], 32), r, 0, 1.4, 0, g); box(.3, .05, .05, blk, 0, 1.18, .25, g); box(.34, .03, .1, r, 0, 1.23, .28, g); for (const [x, a] of [[-.05, .14], [.06, -.12]]) { const e = box(.17, .12, .012, plain(0xfff8ea), x, 1.21, .32, g); e.rotation.set(-.35, a, a); }
  const t = add(new THREE.PlaneGeometry(.3, .24), new THREE.MeshStandardMaterial({ map: cardTex(256, 200, c => { c.fillStyle = '#fff4dc'; c.fillRect(0, 0, 256, 200); c.fillStyle = '#a3262a'; c.textAlign = 'center'; c.font = `700 62px ${boardFont}`; c.fillText('POST', 128, 84); c.font = `700 58px ${boardFont}`; c.fillText('डाक', 128, 158); }) }), 0, .85, .285, g); t.castShadow = false; post2(g, -.62, 1.75); sign(g, 'Gmail', -.62, 1.62, .05, .66); }, [0, 1.15, .2]);
stop('list', 'To-do list', 'Open Santa’s to-do list', '✓', (g, o) => { // Notice board under a tiled hood
  o.r = .7; for (const x of [-.78, .78]) post2(g, x, 2.05); box(1.62, 1.1, .07, plain(0x5e3b24), 0, 1.32, 0, g); box(1.46, .94, .03, plain(0x27594a, .95), 0, 1.32, .04, g); for (const e of [-1, 1]) { const p = box(1.95, .05, .4, plain(0xb5553a), 0, 2.1, e * .16, g); p.rotation.x = e * .5; }
  const t = cardTex(512, 640, c => { const q = c.createLinearGradient(0, 0, 512, 0); q.addColorStop(0, '#dcb97c'); q.addColorStop(.15, '#f4e2b6'); q.addColorStop(.85, '#f1dcaa'); q.addColorStop(1, '#d3ae70'); c.fillStyle = q; c.fillRect(0, 0, 512, 640); c.fillStyle = '#97191f'; c.font = `58px ${signFont}`; c.textAlign = 'center'; c.fillText('Santa’s list', 256, 92); c.strokeStyle = '#3b2415'; for (let i = 0; i < 6; i++) { const y = 175 + i * 74; c.lineWidth = 5; c.strokeRect(58, y - 24, 34, 34); c.lineWidth = 6; c.globalAlpha = .6; c.beginPath(); c.moveTo(120, y); for (let x = 120; x < 330 + hash(i, 3) * 120; x += 12) c.lineTo(x, y + 6 * Math.sin(x * .3 + i)); c.stroke(); c.globalAlpha = 1; if (i < 3) { c.strokeStyle = '#b3242a'; c.lineWidth = 8; c.beginPath(); c.moveTo(62, y - 10); c.lineTo(74, y + 6); c.lineTo(100, y - 34); c.stroke(); c.strokeStyle = '#3b2415'; } } });
  add(new THREE.PlaneGeometry(.66, .82), new THREE.MeshStandardMaterial({ map: t, roughness: .95, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: lit ? .18 : 0 }), 0, 1.33, .07, g); for (const y of [.91, 1.75]) add(new THREE.CylinderGeometry(.03, .03, .74, 14).rotateZ(Math.PI / 2), plain(0xe6c88e, .9), 0, y, .09, g); for (const [x, y, c, a] of [[-.54, 1.55, 0xf2c438, .06], [.55, 1.5, 0xe88aa6, -.08], [-.54, 1.1, 0xf5ead2, -.05], [.55, 1.08, 0x9fc7dd, .07]]) box(.25, .3, .006, plain(c), x, y, .062, g).rotation.z = a; marigolds(g, -.8, .8, 1.95, .1, .16); }, [0, 1.35, .1]);
stop('music', 'Spotify', 'Open Spotify', '♪', (g, o) => { // Tea stall with a radio
  o.r = .95; const teal = plain(0x2c7a78, .6), cream = plain(0xf6ead0, .7); rbox(1.75, .8, .8, .06, teal, 0, .5, 0, g); box(1.9, .06, .95, steel, 0, .94, 0, g); for (const x of [-.55, 0, .55]) box(.46, .5, .02, cream, x, .52, .43, g); for (const x of [-.85, .85]) for (const z of [-.38, .38]) box(.05, 1.35, .05, iron, x, 1.6, z, g); for (let i = 0; i < 8; i++) { const a = box(.26, .04, 1.5, i % 2 ? cream : plain(0xc9402f), -.91 + i * .26, 2.36, .12, g); a.rotation.x = .16; }
  const b = selfLit(add(new THREE.PlaneGeometry(1.5, .36), new THREE.MeshStandardMaterial({ map: cardTex(768, 184, c => { c.fillStyle = '#c9402f'; c.fillRect(0, 0, 768, 184); c.fillStyle = '#ffe9b0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `700 104px ${boardFont}`; c.fillText('चहा  Chai', 384, 98); }), emissive: 0xffffff, emissiveIntensity: lit ? .15 : 0 }), 0, 2.03, .45, g)); b.castShadow = false;
  const br = gloss(0xc98a3c, .25, .9), k = group(-.5, .97, 0, g); add(new THREE.CylinderGeometry(.17, .17, .07, 20), plain(0x26262a), 0, .035, 0, k); add(lathe([[0, 0], [.17, .01], [.2, .1], [.17, .22], [.08, .29], [.03, .31], [.03, .35], [0, .36]], 26), br, 0, .08, 0, k); tube([[.17, .18, 0], [.27, .24, 0], [.31, .36, 0]], .024, br, k); tube([[-.12, .33, 0], [-.05, .5, 0], [.08, .48, 0], [.13, .32, 0]], .014, iron, k); g.updateMatrixWorld(true); o.steam = g.localToWorld(V(-.2, 1.42, 0));
  const tea = plain(0xa8622f, .3), gl = new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .35, roughness: .1 }); for (let i = 0; i < 8; i++) { const x = .02 + (i % 4) * .1, z = .18 + Math.floor(i / 4) * .11; add(new THREE.CylinderGeometry(.032, .025, .06, 12), tea, x, 1.0, z, g); add(new THREE.CylinderGeometry(.036, .027, .09, 12), gl, x, 1.015, z, g).castShadow = false; } for (let i = 0; i < 3; i++) { const j = add(new THREE.CylinderGeometry(.075, .075, .2, 18), gl, -.1 + i * .18, 1.07, -.25, g); j.castShadow = false; add(new THREE.CylinderGeometry(.068, .068, .15, 14), plain([0xd99a4a, 0xf0d9a0, 0xb06a34][i]), -.1 + i * .18, 1.05, -.25, g); }
  const r = group(.62, .97, .14, g); r.rotation.y = -.25; const c = add(pebble, plain(0x7a2f2a, .4), 0, .13, 0, r); c.scale.set(.2, .13, .085); add(new THREE.CylinderGeometry(.075, .075, .02, 28).rotateX(Math.PI / 2), plain(0xf0e2c4, .7), -.08, .12, .08, r); for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.02 + i * .02, .004, 6, 24), plain(0x5b3a25), -.08, .12, .092, r); box(.13, .045, .02, new THREE.MeshBasicMaterial({ color: 0xffd58a }), .09, .165, .08, r); for (const x of [.05, .13]) add(new THREE.CylinderGeometry(.016, .016, .03, 14).rotateX(Math.PI / 2), brass, x, .09, .09, r); const an = add(new THREE.CylinderGeometry(.004, .006, .42, 6), brass, .15, .42, -.03, r); an.rotation.z = -.3; o.radio = c;
  const L = g.localToWorld(V(0, 1.95, .1)); add(new THREE.SphereGeometry(.05, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe2a8 }), 0, 1.95, .1, g); glow(L.x, L.y, L.z, 0xffb55c, 1.8); post2(g, 1.3, 1.6, .3); sign(g, 'Spotify', 1.3, 1.48, .35, .8); marigolds(g, -.88, .88, 2.24, .52, .1); }, [.55, 1.15, .3]);
stop('chat', 'Chat', 'Open the chat', '…', (g, o) => { // A chaat cart, for a chat
  o.r = .95; const y = plain(0xe8a52c, .6), rd = plain(0xb8302c, .6); rbox(1.7, .55, .85, .06, rd, 0, .72, 0, g); for (let i = 0; i < 7; i++) { const a = add(new THREE.CircleGeometry(.09, 20), y, -.72 + i * .24, .72, .452, g); a.castShadow = false; } box(1.85, .05, 1, steel, 0, 1.03, 0, g); for (const x of [-.6, .6]) wheelAt(g, x * 1.42, .33, .1, .33, .07); box(.05, .45, .05, iron, 0, .22, .35, g); for (const s of [-1, 1]) { const h = tube([[s * .6, .85, -.4], [s * .6, .92, -.75], [s * .6, .9, -.95]], .022, iron, g); }
  for (const x of [-.8, .8]) for (const z of [-.42, .42]) box(.045, 1.35, .045, plain(0x7a4e30), x, 1.7, z, g); add(new THREE.ConeGeometry(1.45, .5, 4).rotateY(Math.PI / 4), plain(0xe8a52c), 0, 2.6, 0, g).scale.set(1, 1, .72); box(2.02, .16, 1.42, rd, 0, 2.33, 0, g);
  const cc = [0xd9a24a, 0xf0d58a, 0x6f9c3a, 0xb8432c, 0xf6ecd6, 0xe0b04a]; for (let i = 0; i < 6; i++) { const x = -.65 + (i % 3) * .3, z = -.18 + Math.floor(i / 3) * .36; add(lathe([[0, 0], [.09, .005], [.135, .06], [.14, .075]], 20), steel, x, 1.06, z, g); for (let j = 0; j < 16; j++) { g.updateMatrixWorld(true); const r = Math.sqrt(rnd()) * .1, a = rnd() * 6.3; leaves.push({ p: g.localToWorld(V(x + Math.cos(a) * r, 1.12 + (.1 - r) * .5, z + Math.sin(a) * r)).toArray(), s: .024, c: tint(cc[i], range(-.05, .05)) }); } }
  for (let i = 0; i < 14; i++) { const l = Math.floor(i / 7), a = i % 7 / 7 * 6.28, r = .13 - l * .05, p = g.localToWorld(V(.5 + Math.cos(a) * r, 1.1 + l * .07, Math.sin(a) * r)); leaves.push({ p: p.toArray(), s: .052, c: tint(0xdba24c, range(-.04, .05)) }); }
  selfLit(add(new THREE.PlaneGeometry(1.75, .44), new THREE.MeshStandardMaterial({ map: cardTex(896, 225, c => { c.fillStyle = '#fff1d2'; c.fillRect(0, 0, 896, 225); c.strokeStyle = '#b8302c'; c.lineWidth = 12; c.strokeRect(12, 12, 872, 201); c.fillStyle = '#b8302c'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `120px ${signFont}`; c.fillText('Chat & Chaat', 448, 120); }), emissive: 0xffffff, emissiveIntensity: lit ? .12 : 0 }), 0, 1.98, .47, g)).castShadow = false; o.lamp = add(new THREE.SphereGeometry(.07, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffd28a }), .72, 1.6, .5, g); g.updateMatrixWorld(true); const w = g.localToWorld(V(.1, 1.8, .2)); glow(w.x, w.y, w.z, 0xffb55c, 1.9); }, [0, 1.35, .35]);
stop('weather', 'Weather', 'Open the weather', '☀', (g, o) => { // Weather mast by the sea
  const w = plain(0xf0ece2), m = plain(0x9aa3ad, .35); add(new THREE.CylinderGeometry(.045, .055, 3.4, 12), m, 0, 1.7, 0, g); box(1.3, .04, .04, m, 0, 3.3, 0, g); o.cups = group(-.62, 3.42, 0, g); add(new THREE.CylinderGeometry(.012, .012, .22, 8), m, -.62, 3.36, 0, g); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, arm = group(0, .04, 0, o.cups); arm.rotation.y = a; box(.24, .012, .012, m, .12, 0, 0, arm); const c = add(new THREE.SphereGeometry(.055, 16, 10, 0, 6.283, 0, 1.57), plain(0xc23b34, .5), .25, 0, 0, arm); c.rotation.x = Math.PI / 2; c.material.side = THREE.DoubleSide; }
  o.vane = group(.62, 3.46, 0, g); add(new THREE.CylinderGeometry(.012, .012, .22, 8), m, .62, 3.38, 0, g); box(.55, .016, .016, brass, 0, 0, 0, o.vane); add(new THREE.ConeGeometry(.04, .12, 10).rotateZ(-Math.PI / 2), brass, .32, 0, 0, o.vane); box(.17, .16, .01, brass, -.27, 0, 0, o.vane);
  const s = group(0, 1.75, .02, g); for (let i = 0; i < 7; i++) add(new THREE.CylinderGeometry(.17, .2, .035, 24), w, 0, -.2 + i * .065, 0, s); const b = group(0, 1.15, .12, g); box(.5, .42, .1, w, 0, 0, 0, b); add(new THREE.CircleGeometry(.16, 32), new THREE.MeshStandardMaterial({ map: cardTex(256, 256, c => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 256); c.lineWidth = 26; for (const [a, z, col] of [[2.4, 3.6, '#3f7ec0'], [3.6, 5.2, '#f0b63a'], [5.2, 6.9, '#cf3a30']]) { c.strokeStyle = col; c.beginPath(); c.arc(128, 128, 92, a, z); c.stroke(); } c.strokeStyle = '#2a1a12'; c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(190, 88); c.stroke(); }) }), 0, 0, .053, b); const pv = box(.5, .34, .025, plain(0x20365f, .25), 0, 2.6, .16, g); pv.rotation.x = -.8; post2(g, -.7, 1.6, .1); sign(g, 'Weather', -.7, 1.48, .15, .85); }, [0, 1.4, .2]);
stop('ai', 'Claude', 'Ask Claude', '✦', (g, o) => { // Harbour telescope
  const dk = gloss(0x2e4f86, .3, .4); add(new THREE.CylinderGeometry(.24, .3, .12, 24), iron, 0, .06, 0, g); add(new THREE.CylinderGeometry(.07, .1, 1.1, 16), dk, 0, .65, 0, g); const t = group(0, 1.35, 0, g); t.rotation.set(-.12, .35, 0); add(new THREE.CylinderGeometry(.13, .15, .62, 28).rotateX(Math.PI / 2), dk, 0, 0, 0, t); for (const [z, r] of [[.3, .165], [-.3, .14]]) add(new THREE.CylinderGeometry(r, r, .06, 28).rotateX(Math.PI / 2), brass, 0, 0, z, t); for (const s of [-1, 1]) add(new THREE.CylinderGeometry(.04, .045, .12, 16).rotateX(Math.PI / 2), brass, s * .06, .02, -.37, t); box(.07, .22, .16, dk, 0, -.2, 0, t); post2(g, .75, 1.6, .1); sign(g, 'Claude', .75, 1.48, .15, .8);
  post2(g, -.9, 3.4, -.2); const fl = new THREE.PlaneGeometry(.9, .5, 24, 8).translate(.45, 0, 0); o.flag = add(fl, new THREE.MeshStandardMaterial({ color: 0xe8932c, side: THREE.DoubleSide, roughness: .8 }), -.86, 3.1, -.2, g); }, [0, 1.35, .15]);

/* -------------------------------------------------------- bits and pieces */
for (const [s, u, kind] of [[33, -1.95, 'crate'], [88.5, 1.6, 'crate'], [109, -1.8, 'plinth'], [LEN - 9, -2.2, 'plinth']]) { const p = along(s, u), g = group(p.x, 0, p.z); g.rotation.y = s; const h = kind === 'crate' ? .46 : .42; if (kind === 'crate') { const w = plain(0xa9743f); box(.62, .4, .5, plain(0x6d4626), 0, .22, 0, g); for (const y of [.08, .22, .36]) for (const z of [-.27, .27]) box(.68, .1, .03, w, 0, y, z, g); box(.68, .04, .56, w, 0, .43, 0, g); } else rbox(.75, .42, .75, .05, plain(0xb8aa98), 0, .21, 0, g); solids.push([p.x, p.z, .45]); perches.push({ s, x: p.x, z: p.z, y: h }); }
const glass = gloss(0x1b2a33, .12, .5);
const ricks = [];
function rick(x, z, ry) { const g = group(x, 0, z); ricks.push(g); g.rotation.y = ry; const k = plain(0x222326, .5), ye = plain(0xf0b429, .55); const lo = add(pebble, k, 0, .62, -.1, g); lo.scale.set(.62, .36, 1.12); const no = add(pebble, k, 0, .66, .95, g); no.scale.set(.36, .42, .42); const hood = add(pebble, ye, 0, 1.5, -.18, g); hood.scale.set(.66, .2, 1.08); box(1.22, .75, .06, ye, 0, 1.15, -1.1, g); for (const s of [-1, 1]) { box(.05, .8, .05, k, s * .55, 1.15, .72, g).rotation.x = -.18; box(.04, .7, .5, ye, s * .61, 1.15, -.82, g); } box(1.1, .6, .03, glass, 0, 1.2, .8, g).rotation.x = -.18; box(1.05, .16, .45, plain(0x7a2f2a), 0, .92, -.55, g); wheelAt(g, 0, .24, 1.15, .24, .1); for (const s of [-1, 1]) wheelAt(g, s * .55, .24, -.7, .24, .1); add(new THREE.SphereGeometry(.09, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c8 }), 0, .78, 1.34, g); swags(g); return g; }
function swags(g) { marigolds(g, -.5, .5, 1.42, .92, .12); }
rick(2.5, 25.6, Math.PI + .04); solids.push([2.5, 26.3, .95], [2.5, 24.9, .95]);
rick(-8.5 + 6.2, -11.4, 1.2); solids.push([-2.3, -11.4, 1.1]);
for (const [x, z] of [[3.6, 34], [-3.65, 28.5], [3.6, 9.5], [-3.6, 20.5], [3.6, 2], [-3.6, -6.5]]) { pots.push({ p: [x, .2, z], s: .24 }); for (let i = 0; i < 26; i++) { const a = rnd() * 6.3, r = rnd() * .28; leaves.push({ p: [x + Math.cos(a) * r, .48 + rnd() * .5, z + Math.sin(a) * r], s: range(.06, .12), c: pick([0x3f8a45, 0x5aa352, 0x2f7540, 0x2f7540, 0xe85d8c]) }); } solids.push([x, z, .3]); }
{ // Strings across the lane: lights, and lanterns that suit the season
  const wires = [], star = (() => { const g = [], tip = []; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + Math.PI / 2, b = a + .628, c = a - .628, P = [Math.cos(a), Math.sin(a), 0], Q = [Math.cos(b) * .42, Math.sin(b) * .42, 0], R = [Math.cos(c) * .42, Math.sin(c) * .42, 0]; for (const z of [.26, -.26]) g.push(...P, ...(z > 0 ? Q : R), 0, 0, z, ...P, 0, 0, z, ...(z > 0 ? R : Q)); } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(g, 3)); q.computeVertexNormals(); return q; })(), HUE = [0xff5a4a, 0xffc23d, 0x4fd18a, 0x5ab4ff, 0xff7ab0, 0xfff0c8];
  let n = 0; for (let z = 37; z > -10; z -= 5.2) { const dz = range(-1, 1), y = range(5.6, 6.3), c = new THREE.QuadraticBezierCurve3(V(-4.2, y, z - dz), V(0, y - 1.7, z), V(4.2, y, z + dz)); wires.push(new THREE.TubeGeometry(c, 20, .012, 4)); for (let i = 1; i < 26; i++) { const p = c.getPoint(i / 26); if (christmas || season === 'autumn') bulb(p.x, p.y - .05, p.z, n + i, .042); else if (i % 2) cloth.push({ p: [p.x, p.y - .13, p.z], q: quat(0, 0, 0), s: [.22, .26, 1], c: CLOTH[(n + i) % 8] }); }
    for (const t of [.3, .55, .8]) { const p = c.getPoint(t), hue = HUE[n++ % 6]; if (christmas) { const m = add(star, new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: .8, side: THREE.DoubleSide, roughness: .7 }), p.x, p.y - .55, p.z); m.scale.setScalar(.36); m.castShadow = false; glow(p.x, p.y - .55, p.z, hue, 1.4); wires.push(new THREE.TubeGeometry(new THREE.LineCurve3(p, V(p.x, p.y - .2, p.z)), 1, .006, 4)); }
      else if (season === 'autumn') { const k = new THREE.MeshStandardMaterial({ color: hue, emissive: hue, emissiveIntensity: .75, flatShading: true, roughness: .7 }); const m = add(new THREE.SphereGeometry(.27, 8, 4), k, p.x, p.y - .5, p.z); m.castShadow = false; for (let i = 0; i < 6; i++) add(cube, k, p.x + Math.cos(i * 1.05) * .13, p.y - .92, p.z + Math.sin(i * 1.05) * .13).scale.set(.035, .4, .006); glow(p.x, p.y - .5, p.z, hue, 1.5); } } }
  add(mergeGeometries(wires.map(w => { w.deleteAttribute('uv'); return w; })), iron).castShadow = false;
  if (season === 'autumn') for (let z = 38; z > -9; z -= 1.15) for (const x of [-4.02, 4.02]) if (rnd() < .75) { flowers.push({ p: [x * .93, .03, z], s: [.075, .04, .075], c: 0xb8623a }); glow(x * .93, .12, z, 0xff9a3c, .5); }
}
if (christmas) { // A tree on the promenade
  const x = coast(-51) - 4.6, z = -51, y = .35; const cone = []; for (let i = 0; i < 1500; i++) { const f = 1 - Math.sqrt(1 - rnd() * .985), a = i * 2.4, r = 1.2 * (1 - f) + .03; sprig(V(x + Math.cos(a) * r * .72, y + .35 + f * 3.4, z + Math.sin(a) * r * .72), V(Math.cos(a), range(-.25, .2), Math.sin(a)), .42 * (1 - f * .45)); } for (let i = 0; i < 90; i++) { const f = i / 90, a = i * .72, r = (1.42 * (1 - f) + .06); bulb(x + Math.cos(a) * r, y + .45 + f * 3.35, z + Math.sin(a) * r, i, .05); } add(new THREE.CylinderGeometry(.42, .34, .6, 20), plain(0xa3262a), x, .3, z); const st = add(new THREE.OctahedronGeometry(.17), new THREE.MeshBasicMaterial({ color: 0xffe08a }), x, y + 4, z); glow(x, y + 4, z, 0xffcf6b, 1.7); solids.push([x, z, 1.25]); for (const [dx, dz, c] of [[-.75, .9, 0xc4262b], [.65, 1.05, 0x2f6fa8], [.1, 1.25, 0xe8a52c]]) { box(.4, .34, .4, plain(c), x + dx, .17, z + dz); box(.41, .35, .07, plain(0xfff1d2), x + dx, .17, z + dz); bow(x + dx, .38, z + dz, .1, 0xfff1d2); } }

/* --------------------------------------------------------- city traffic */
const traffic = [];
function taxi(g, c1 = 0x1d1e21, c2 = 0xf0b429) { const a = plain(c1, .35), b = plain(c2, .4), m = (q, x, y, z, sx, sy, sz) => { const k = add(pebble, q, x, y, z, g); k.scale.set(sx, sy, sz); return k; }; m(a, 0, .62, 0, .8, .32, 2.02); m(a, 0, .72, 1.15, .74, .25, .85); m(glass, 0, 1.08, -.18, .67, .34, 1.02); m(b, 0, 1.37, -.18, .62, .085, .84); for (const s of [-1, 1]) { for (const z of [.36, -.2, -.82]) { const p = box(.04, .36, .06, b, s * .665, 1.14, z, g); p.rotation.z = s * .1; } box(.03, .04, 3.3, steel, s * .8, .66, 0, g); add(new THREE.CylinderGeometry(.1, .1, .06, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: lit ? 0xfff2cc : 0xe8e8e0 }), s * .52, .7, 1.99, g); box(.16, .1, .04, new THREE.MeshBasicMaterial({ color: 0xc22a22 }), s * .56, .7, -2.0, g); for (const z of [1.2, -1.2]) wheelAt(g, s * .68, .3, z, .3, .18); } box(1.5, .09, .1, steel, 0, .44, 2.02, g); box(1.5, .09, .1, steel, 0, .44, -2.02, g); box(.7, .16, .04, steel, 0, .68, 2.0, g); box(.34, .13, .16, b, 0, 1.52, -.1, g); }
function bus(g) { const r = plain(0xb8262b, .4), w = plain(0xf3e6cc, .6), litM = new THREE.MeshBasicMaterial({ color: lit ? 0xffd798 : 0x5d747f }); const b = rbox(2.3, 3.75, 8.6, .22, r, 0, 2.32, 0, g); for (const y of [1.75, 3.35]) { for (const s of [-1, 1]) { box(.03, .78, 7.5, litM, s * 1.2, y, 0, g); for (let i = 0; i < 9; i++) box(.05, .8, .09, r, s * 1.2, y, -3.75 + i * .94, g); } box(1.95, .85, .04, y < 2 ? glass : litM, 0, y, 4.32, g); box(1.8, .7, .04, litM, 0, y, -4.32, g); } for (const s of [-1, 1]) box(.03, .16, 8.2, w, s * 1.2, 2.55, 0, g); add(new THREE.PlaneGeometry(1.7, .36), new THREE.MeshBasicMaterial({ map: cardTex(512, 108, c => { c.fillStyle = '#15171a'; c.fillRect(0, 0, 512, 108); c.fillStyle = '#ffc94a'; c.font = `700 70px ${boardFont}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('मुंबई  MUMBAI', 256, 58, 480); }) }), 0, 2.6, 4.36, g); for (const s of [-1, 1]) { for (const z of [2.7, -2.5]) wheelAt(g, s * .98, .48, z, .48, .28); add(new THREE.CylinderGeometry(.13, .13, .05, 16).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfff2cc }), s * .8, .85, 4.34, g); } }
{ const proto = new THREE.Group(), bp = new THREE.Group(); taxi(proto); bus(bp); const tones = [0, 0, 0, 1, 0]; [[-9, -1, 0], [-9, -1, -48], [-9, -1, -120, 1], [-9, -1, -178], [-15, 1, 30], [-15, 1, -70], [-15, 1, -125], [-15, 1, -200, 1], [-9, -1, 62]].forEach(([d, dir, z, big], i) => { const g = (big ? bp : proto).clone(); scene.add(g); traffic.push({ g, d, dir, z, v: 7, max: range(6.5, 8.5) * (big ? .75 : 1), len: big ? 5.2 : 2.6 }); }); }

/* ---------------------------------------------------------- other people */
const folk = { torso: [], head: [], hair: [], skirt: [], arm: [], leg: [] }, SKINS = [0xa8714a, 0x8d5a38, 0xbd865e, 0x7a4c2e];
const unitTorso = lathe([[0, -.02], [.2, 0], [.215, .12], [.2, .3], [.21, .42], [.15, .52], [.06, .56], [0, .57]], 18);
function someone(x, z, ry, o = {}) { const k = range(.92, 1.06) * (o.size ?? 1), y = o.sit ? .68 : .82 * k, c = pick(CLOTH), h = rnd() < .5, at = (u, v, w) => [x + (u * Math.cos(ry) + w * Math.sin(ry)) * k, y + v * k, z + (-u * Math.sin(ry) + w * Math.cos(ry)) * k], q = quat(0, ry), sk = pick(SKINS); folk.torso.push({ p: at(0, 0, 0), q, s: [k, k, k * .72], c }); folk.head.push({ p: at(0, .72, .02), q, s: [.112 * k, .135 * k, .12 * k], c: sk }); folk.hair.push({ p: at(0, .755, -.022), q, s: [.122 * k, .13 * k, .122 * k], c: 0x1e1512 }); if (h) folk.hair.push({ p: at(0, .5, -.13), q, s: [.07 * k, .23 * k, .06 * k], c: 0x1e1512 }); for (const s of [-1, 1]) folk.arm.push({ p: at(s * .235, .26, o.sit ? .06 : .02), q: quat(o.sit ? -.45 : o.reach ? -1.1 : 0, ry, s * .13), s: k, c: o.saree ? sk : tint(c, -.03) });
  if (o.sit) for (const s of [-1, 1]) folk.leg.push({ p: at(s * .1, .05, .2), q: quat(Math.PI / 2, ry), s: [k, k * .8, k], c: pick([0x34465f, 0x4a4038, 0x7b4a9c]) }); else if (h) folk.skirt.push({ p: at(0, -.4, 0), q, s: [k, k, k * .8], c: tint(c, -.06) }); else for (const s of [-1, 1]) folk.leg.push({ p: at(s * .1, -.38, 0), q, s: [k, k * 1.25, k], c: pick([0x34465f, 0x4a4038, 0xd9cdb8]) }); if (!o.sit) solids.push([x, z, .32]); }
for (const z of [-39.6, -40.3, -44.5, -55.2, -55.9, -58.4, -63, -63.7, -64.4, -70.5, -74.2, -74.9, -82, -86.3, -87, -93.5, -98.2]) if (Math.abs(z - SITES[4].z) > 1.6) someone(coast(z) - .33, z, Math.atan2(1, -bend(z)), { sit: true }); for (let z = -34; z < 40; z += range(3, 7)) someone(coast(z) - .33, z, Math.atan2(1, -bend(z)), { sit: true });
for (const [x, z, a] of [[-3.55, 36.6, -1.5], [3.5, 29.5, 1.6], [-3.5, 24.2, -1.7], [3.55, 13.2, 1.5], [-3.5, 8.6, -1.5], [3.5, 5.5, 1.4], [-3.5, -3.8, -1.6]]) someone(x, z, a, { reach: true }); { const p = SITES[2], q = V(Math.sin(p.ry), 0, Math.cos(p.ry)); someone(p.x - q.x * .75, p.z - q.z * .75, p.ry, { reach: true }); const c = SITES[3], e = V(Math.sin(c.ry), 0, Math.cos(c.ry)); someone(c.x - e.x * .85, c.z - e.z * .85, c.ry, { reach: true }); } for (const [x, z, a] of [[36, -115.5, .3], [36.8, -115.2, -.6], [50, -112, .5], [51, -111.5, -1.2], [28, -119, 1.5], [54.5, -121, 1.2]]) someone(x, z, a);
{ const white = plain(0xffffff, .8), sph = new THREE.SphereGeometry(1, 16, 12), arm = new THREE.CapsuleGeometry(.05, .4, 4, 8), leg = new THREE.CapsuleGeometry(.075, .5, 4, 8), sk = lathe([[.05, .44], [.19, .42], [.24, 0], [.27, -.4], [0, -.4]], 18); instances(unitTorso, white, folk.torso); instances(sph, white, folk.head); instances(sph, white, folk.hair); instances(arm, white, folk.arm); instances(leg, white, folk.leg); if (folk.skirt.length) instances(sk, white, folk.skirt); }
const walkers = [[-5, 1, .9, -40], [-4.6, -1, 1.1, -92], [-5.1, 1, 1.0, -78], [-4.4, -1, .85, -58]].map(([d, dir, v, z], i) => { const g = group(), c = plain(CLOTH[i * 2 % 8]), sk = plain(SKINS[i]), hr = plain(0x1e1512), pt = plain([0x34465f, 0x4a4038, 0xd9cdb8, 0x5b4a72][i]); const b = group(0, .82, 0, g), t = add(unitTorso, c, 0, 0, 0, b); t.scale.z = .72; const sp = new THREE.SphereGeometry(1, 18, 14), h = add(sp, sk, 0, .72, .02, b); h.scale.set(.112, .135, .12); const k = add(sp, hr, 0, .755, -.022, b); k.scale.set(.122, .13, .122); const lim = (x, y, l, m, r) => { const j = group(x, y, 0, g); add(new THREE.CapsuleGeometry(r, l, 4, 8), m, 0, -l / 2, 0, j); return j; }; return { g, d, dir, v, z, ph: i, legs: [lim(-.1, .82, .62, pt, .075), lim(.1, .82, .62, pt, .075)], arms: [lim(-.24, 1.28, .42, c, .05), lim(.24, 1.28, .42, c, .05)] }; });

/* ----------------------------------------------------- boats and pigeons */
const boats = [];
function boat(x, z, ry, c) { const g = group(x, -2.3, z); g.rotation.y = ry; const h = new THREE.SphereGeometry(1, 28, 14, 0, 6.283, Math.PI / 2, Math.PI / 2), p = h.attributes.position; for (let i = 0; i < p.count; i++) { const zz = p.getZ(i); p.setXYZ(i, p.getX(i) * 1.5, p.getY(i) * .8 + Math.max(0, Math.abs(zz) - .4) ** 2 * 1.5, zz * 5); } h.computeVertexNormals(); const m = plain(c, .6); m.side = THREE.DoubleSide; add(h, m, 0, .75, 0, g); box(2.5, .08, 6.6, plain(0xb98a58), 0, .62, 0, g); for (const s of [-1, 1]) for (const zz of [-2.4, 0, 2.2]) box(.07, 1.7, .07, plain(0xf3e6cc), s * 1.1, 1.45, zz, g); box(2.7, .1, 5.4, plain(0xf3e6cc), 0, 2.35, -.1, g); box(2.74, .25, 5.44, plain(tint(c, .08)), 0, 2.22, -.1, g).scale.set(1, .5, 1); post2(g, 0, 4.2, 3.4); const f = add(new THREE.PlaneGeometry(.8, .5), new THREE.MeshStandardMaterial({ color: 0xe8932c, side: THREE.DoubleSide }), .42, 3.95, 3.4, g); boats.push({ g, ph: x, y: -2.3 }); if (lit) for (let i = 0; i < 5; i++) glow(x + Math.sin(ry) * (i * 1.2 - 2.4), .05, z + Math.cos(ry) * (i * 1.2 - 2.4), 0xffcf8a, .9); }
boat(37, -88, .7, 0x2f6fa8); boat(48, -95, -.4, 0xa63c34); boat(66, -112, .2, 0x2f7a5a); boat(70, -80, 1.3, 0x2f6fa8); boat(68, -132, -.3, 0xc9862f); boat(46, -62, 2.2, 0xa63c34); boat(90, -100, .9, 0x3c4f7a);
{ const g = group(210, -2.3, -70); g.rotation.y = .3; box(9, 6, 70, plain(0x37424f), 0, 2.4, 0, g); box(8, 12, 8, plain(0xe8e2d4), 0, 11, -28, g); for (let i = 0; i < 7; i++) box(7.5, range(4, 8), 6, plain(pick([0xb5472e, 0x2f6fa8, 0xd99a35, 0x3f7d5a])), 0, 8, -17 + i * 7.2, g); }
const birds = []; { const p0 = along(LEN - 1.5); for (let i = 0; i < 46; i++) { const a = rnd() * 6.3, r = range(2.5, 6.5), x = p0.x + 1.5 + Math.cos(a) * r * 1.1, z = p0.z - 3 + Math.sin(a) * r; if (inPlaza(x, z) && x > PLAZA.x0 + 2) birds.push({ hx: x, hz: z, x, y: 0, z, a: rnd() * 6.3, f: 0, ph: rnd() * 9, k: range(.7, 1.3), turn: rnd() * 5 }); } }
const birdBody = mergeGeometries([[.075, .07, .14, 0, .13, 0], [.04, .045, .045, 0, .24, .11], [.05, .018, .1, 0, .12, -.17]].map(([a, b, c, x, y, z]) => new THREE.SphereGeometry(1, 12, 8).scale(a, b, c).translate(x, y, z)));
const flock = new THREE.InstancedMesh(birdBody, plain(0xffffff, .6), birds.length), wingG = new THREE.BufferGeometry(); wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .08, .34, 0, .0, 0, 0, -.08], 3)); wingG.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const wings = new THREE.InstancedMesh(wingG, new THREE.MeshStandardMaterial({ color: 0x9aa2b0, side: THREE.DoubleSide }), birds.length * 2 + 24); flock.frustumCulled = wings.frustumCulled = false; birds.forEach((b, i) => flock.setColorAt(i, C(pick([0x8a93a3, 0x6f7888, 0xa4abb6, 0xd9d6d0])))); scene.add(flock, wings);
const gulls = Array.from({ length: 12 }, (_, i) => ({ r: range(9, 24), y: range(8, 17), a: rnd() * 6.3, v: range(.12, .25), x: range(28, 50), z: range(-110, -40) }));

/* --------------------------------------------- weather that follows you */
const eye = { value: V(0, 0, 0) };
if (wet) particles(3600, () => [[range(0, 26), range(0, 16), range(0, 26)], [range(9, 13), rnd(), rnd(), rnd()]], 'p.y-=t*q.x; p.x-=t*1.2; p=mod(p-eye+vec3(13.,7.,13.),vec3(26.,16.,26.))-vec3(13.,7.,13.)+eye; size=.34; v=q; r=distance(p,eye);', 'float a=smoothstep(.035,.0,abs(c.x+c.y*.08))*smoothstep(.5,.2,abs(c.y))*smoothstep(.8,3.,r); gl_FragColor=vec4(vec3(.86,.92,.98),a*.42);', { eye }).geometry.boundingSphere = null;
else if (SNOW) particles(4600, () => [[range(0, 34), range(0, 20), range(0, 34)], [range(.5, 1.2), rnd() * 6.3, range(.022, .055), rnd()]], 'p.y-=t*q.x*.95; p.x+=sin(t*.5+q.y)*.6; p.z+=cos(t*.4+q.y)*.5; p=mod(p-eye+vec3(17.,10.,17.),vec3(34.,20.,34.))-vec3(17.,10.,17.)+eye; size=q.z*1.5; v=q; r=distance(p,eye);', 'float a=smoothstep(.5,.12,length(c))*smoothstep(.5,1.8,r); gl_FragColor=vec4(vec3(1.),a*.9);', { eye }).geometry.boundingSphere = null;
else particles(90, () => { const k = C(season === 'winter' ? 0xffd9a0 : pick(S.leaf)); return [[range(0, 26), range(0, 9), range(0, 26)], [k.r, k.g, k.b, rnd()]]; }, 'p.y+=sin(t*.3+q.w*30.)*.6; p.x+=sin(t*.23+q.w*40.)*1.2+t*.12; p.z+=cos(t*.2+q.w*30.); p=mod(p-eye+vec3(13.,3.,13.),vec3(26.,9.,26.))-vec3(13.,3.,13.)+eye; size=.045; v=q; r=1.;', 'gl_FragColor=vec4(v.rgb,smoothstep(.5,.1,length(c))*.55);', { eye });
{ const s = stops.find(q => q.id === 'music').steam; particles(26, i => [[s.x, s.y, s.z], [i / 26, rnd(), rnd(), rnd()]], 'float a=fract(q.x+t*.3); r=a; v=q; p.y+=a*.7; p.x+=sin(a*6.+q.y*6.+t)*.07*a+(q.y-.5)*.1; size=.07+a*.22;', 'float a=smoothstep(.5,.05,length(c))*smoothstep(0.,.15,r)*(1.-r)*.32; gl_FragColor=vec4(vec3(.98,.95,.92),a);'); }

if (SNOW) { // Snow on roofs, cars, boats and stalls, and a snowman by the sea
  const settle = (g, gate) => g.traverse(q => { if (q.isMesh && q.material !== steel) snowy(q.material, gate); }); traffic.forEach(c => settle(c.g)); boats.forEach(b => settle(b.g, 'step(-.6,sW.y)')); ricks.forEach(g => settle(g, 'step(1.4,sW.y)')); stops.forEach(q => settle(q.g, 'step(1.36,sW.y)'));
  const z = -84.2, g = group(coast(z) - 4.75, 0, z); g.rotation.y = 1.1; for (const [y, q] of [[.4, .48], [1.08, .35], [1.6, .25]]) add(ball(q, 9), snowMat, 0, y, 0, g).geometry.computeVertexNormals(); const k = plain(0x1c1c20); for (const s of [-1, 1]) { add(new THREE.SphereGeometry(.03, 10, 8), k, s * .09, 1.66, .225, g); const a = add(new THREE.CylinderGeometry(.014, .022, .62, 6), plain(0x5a3a24), s * .52, 1.24, 0, g); a.rotation.z = -s * 1.05; } add(new THREE.ConeGeometry(.04, .24, 10).rotateX(Math.PI / 2), plain(0xf08a2c), 0, 1.58, .34, g); for (const y of [.95, 1.1, 1.24]) add(new THREE.SphereGeometry(.028, 10, 8), k, 0, y, .335, g); g.updateMatrixWorld(true); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283, p = g.localToWorld(V(Math.sin(a) * .3, 1.36 - .16 * Math.max(0, Math.cos(a)), Math.cos(a) * .3)); flowers.push({ p: p.toArray(), s: .058, c: i % 2 ? 0xf59a1c : 0xe8611c }); } add(new THREE.CylinderGeometry(.21, .23, .16, 22), plain(0xa3262a), 0, 1.86, 0, g); add(new THREE.CylinderGeometry(.3, .3, .025, 24), plain(0xa3262a), 0, 1.79, 0, g); solids.push([g.position.x, z, .55]);
  instances(new THREE.SphereGeometry(1, 14, 8), snowMat, Array.from({ length: 120 }, () => { const s = rnd() < .5 ? -1 : 1, z2 = range(-8, 42); return { p: [s * range(3.75, 4.05), .0, z2], s: [range(.2, .42), range(.08, .2), range(.35, .9)], r: [0, 0, 0] }; }));
}
/* ------------------------------------------------- draw the collected bits */
instances(cube, walls, cubes); const flat = new THREE.PlaneGeometry(1, 1);
instances(flat, new THREE.MeshBasicMaterial({ map: paneTex }), panes, false); { const m = gloss(0xffffff, .2, .3); instances(flat, m, dark, false); } shopsAt.forEach((l, i) => l.length && instances(flat, goods[i], l, false));
{ const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .9 }); m.onBeforeCompile = s => { s.uniforms.t = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float t;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z+=(.5-position.y)*.16*sin(t*1.7+instanceMatrix[3].x*3.+instanceMatrix[3].z*2.+position.x*3.);'); }; instances(new THREE.PlaneGeometry(1, 1, 4, 5), m, cloth); }
instances(new THREE.IcosahedronGeometry(1, 1), plain(0xffffff, .75), leaves); instances(new THREE.IcosahedronGeometry(1, 1), plain(0xffffff, .8), flowers, false); instances(lathe([[0, -.8], [.7, -.8], [.95, .7], [1.08, .75], [1.05, .95], [.85, .95], [0, .85]], 18), plain(0xb5603a, .9), pots); instances(new THREE.CylinderGeometry(1, 1, 1, 18), snowy(plain(0xffffff, .5)), tanks);
if (sprigs.length) instances(sprigGeo, new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide }), sprigs); if (bulbs.length) instances(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), bulbs, false);
if (glows.length) particles(glows.length, i => { const [x, y, z, c, s] = glows[i], k = C(c); return [[x, y, z], [k.r, k.g, k.b, s]]; }, 'v=q; size=q.w; r=.86+.14*sin(t*1.8+position.x*31.+position.y*17.);', 'float a=pow(max(0.,1.-length(c)*2.),2.4)*r; gl_FragColor=vec4(v.rgb,a*.7);', {}, THREE.AdditiveBlending);
const lamp = new THREE.PointLight(0xffb868, 0, 16, 1.5); lamp.position.set(0, 4, 24); scene.add(lamp); const houseStart = 0, houseEnd = 0;

/* ------------------------------------------------------ the city moves */
const bm = new THREE.Object3D(), wm = new THREE.Object3D();
function city(dt, t, me, folk2) {
  const all = [me, ...folk2], crossing = all.some(p => { const d = p.x - coast(p.z); return p.z < -14.5 && p.z > -35 && d > -20.5 && d < -5; });
  for (const c of traffic) { let want = c.max; const stopZ = c.dir < 0 ? -17.5 : -30.5, gap = (stopZ - c.z) * c.dir - c.len; if (crossing && gap > -.5 && gap < 16) want = Math.min(want, Math.max(0, gap * .9)); for (const o of traffic) if (o !== c && o.d === c.d) { const g = (o.z - c.z) * c.dir - c.len - o.len; if (g > -4 && g < 9) want = Math.min(want, Math.max(0, (g - 1.4) * 1.1)); } c.v += (want - c.v) * (1 - Math.exp(-(want < c.v ? 5 : 1.2) * dt)); c.z += c.dir * c.v * dt / Math.sqrt(1 + bend(c.z) ** 2); if (c.z < -235) c.z = 88; if (c.z > 90) c.z = -233; c.g.position.set(coast(c.z) + c.d, -.12, c.z); c.g.rotation.y = Math.atan2(bend(c.z) * c.dir, c.dir); }
  for (const w of walkers) { const near = all.some(p => Math.hypot(p.x - w.g.position.x, p.z - w.g.position.z) < 1.1 && (p.z - w.z) * w.dir > -.2); w.go = (w.go ?? 1) + ((near ? 0 : 1) - (w.go ?? 1)) * (1 - Math.exp(-5 * dt)); w.z += w.dir * w.v * w.go * dt; if (w.z > -37.5) w.dir = -1; if (w.z < -99) w.dir = 1; w.ph += dt * w.v * w.go * 5.2; let d = w.d; for (const [a, b, r] of solids) if (Math.abs(b - w.z) < 1.6 + r && Math.abs(a - (coast(w.z) + d)) < r + .35) d = a - coast(w.z) + r + .5; w.off = (w.off ?? d) + (d - (w.off ?? d)) * (1 - Math.exp(-2.5 * dt)); w.g.position.set(coast(w.z) + w.off, Math.abs(Math.sin(w.ph)) * .02, w.z); w.g.rotation.y = w.dir > 0 ? Math.atan2(bend(w.z), 1) : Math.atan2(-bend(w.z), -1); w.legs.forEach((l, i) => l.rotation.x = Math.sin(w.ph + i * Math.PI) * .45 * w.go); w.arms.forEach((l, i) => l.rotation.x = -Math.sin(w.ph + i * Math.PI) * .35 * w.go); }
  for (const b of boats) { b.g.position.y = b.y + .12 * Math.sin(t * .9 + b.ph); b.g.rotation.z = .04 * Math.sin(t * .7 + b.ph); b.g.rotation.x = .025 * Math.sin(t * .8 + b.ph * 2); }
  // Pigeons peck about, then burst into the air when someone gets close
  let n = 0; const wing = (x, y, z, ry, fl, s, k) => { for (const e of [-1, 1]) { wm.position.set(x, y, z); wm.rotation.set(0, ry, e * fl, 'YXZ'); wm.scale.set(e * s, s, s * k); wm.updateMatrix(); wings.setMatrixAt(n++, wm.matrix); } };
  birds.forEach((b, i) => { if (b.f <= 0 && all.some(p => Math.hypot(p.x - b.x, p.z - b.z) < 2.1 + b.k * .5)) b.f = 6.5 + b.k; if (b.f > 0) { b.f -= dt; const T = 6.5 + b.k, q = 1 - Math.max(0, b.f) / T, e = Math.sin(Math.min(1, q) * Math.PI), an = q * 6.283 + b.ph * .15; b.x = b.hx + e * (Math.cos(an) * 6 * b.k + 3); b.z = b.hz + e * (Math.sin(an) * 7 * b.k - 3); b.y = e * (4.5 + 3 * b.k); b.a = Math.atan2(b.x - (b.px ?? b.x), b.z - (b.pz ?? b.z)); if (b.f <= 0) { if (all.some(p => Math.hypot(p.x - b.hx, p.z - b.hz) < 2.4)) b.f = 3; b.y = 0; } } else { b.turn -= dt; if (b.turn < 0) { b.turn = range(1, 5); b.a += range(-1.2, 1.2); } } b.px = b.x; b.pz = b.z; const up = b.y > .15; bm.position.set(b.x, b.y, b.z); bm.rotation.set(up ? -.15 : Math.max(0, Math.sin(t * 3.4 * b.k + b.ph)) ** 6 * .55, b.a, 0, 'YXZ'); bm.scale.setScalar(1.15); bm.updateMatrix(); flock.setMatrixAt(i, bm.matrix); wing(b.x, up ? b.y + .19 : -9, b.z, b.a, up ? Math.sin(t * 24 + b.ph) * .8 : 0, 1.15, 1.2); });
  for (const g of gulls) { const a = g.a + t * g.v; wing(g.x + Math.cos(a) * g.r, g.y + Math.sin(t * .5 + g.a), g.z + Math.sin(a) * g.r, -a, .25 + Math.sin(t * 3 + g.a * 5) * .3, 2.2, 1.1); } flock.instanceMatrix.needsUpdate = wings.instanceMatrix.needsUpdate = true;
}
/* ------------------------------------------------------------ Dada's hands */
function dadaHand(s) {
  const g = new THREE.Group(), sk = new THREE.MeshStandardMaterial({ color: SNOW ? 0x6b4630 : color('skin', 0xb9825a), roughness: .62, emissive: 0x5a2414, emissiveIntensity: .12 }), put = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); g.add(q); return q; };
  const p = put(new THREE.SphereGeometry(.043, 24, 18), sk, 0, 0, -.03); p.scale.set(.95, .5, 1.15); const w = put(new THREE.CylinderGeometry(.026, .034, .12, 20), sk, 0, 0, .055); w.rotation.x = Math.PI / 2; [[-.028, .046], [-.01, .056], [.009, .052], [.027, .04]].forEach(([x, l], i) => { const f = put(new THREE.CapsuleGeometry(.0098, l, 6, 12), sk, x * 1.05, -.004, -.075 - l * .45); f.rotation.set(-Math.PI / 2 - .22, 0, -x * 3); }); const th = put(new THREE.CapsuleGeometry(.0115, .036, 6, 12), sk, -s * .046, -.002, -.036); th.rotation.set(-1.2, 0, s * .7);
if (s < 0) { put(new THREE.TorusGeometry(.036, .0075, 8, 32), plain(0x4a2e1c, .6), 0, 0, .072); const f = put(new THREE.CylinderGeometry(.021, .021, .012, 28), brass, 0, .036, .072); const w2 = put(new THREE.CylinderGeometry(.017, .017, .013, 28), plain(0xfaf4e6, .4), 0, .0368, .072); } const sl = put(new THREE.CylinderGeometry(.05, .075, .3, 24), plain(0x3a6f8c, .8), 0, 0, .27); sl.rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(.051, .007, 8, 32), plain(0x2c5670, .8), 0, 0, .12); return g;
}
/* ------------------------------------------------------------------ family */
const cast = FAMILY(SNOW); cast.dada.pack = 0; cast.dada = { adult: true, light: true, kurta: true, tall: 1.66, head: .16, leg: .49, width: .185, skin: 0xb9825a, hair: 0x1f1410, eye: 0x5a3420, coat: 0xb5305f, coat2: 0x8c2249, dupatta: 0xf0a83a, trimmed: 0xe0b04a, pants: 0xf0dfc0, boots: 0x9a5a2e, sock: 0xf0dfc0, style: 'long', lashes: true, ...(SNOW && { hat: 0xf3e6cf, band: 0xb5305f, cuff: 0xe9d8ba, pom: 0xb5305f }) }; if (SNOW) { cast.boy.sock = cast.girl.sock = 0xf4eadb; } Object.assign(cast.boy, { boots: 0xf0ece2, sock: 0xd9402f, pants: 0x35507a }); Object.assign(cast.girl, { boots: 0xf2b8c4, sock: 0xffffff, coat: 0xe0417a, coat2: 0xb82f60, pants: 0xf0b83a }); const kin = {}, people = [];
for (const [n, k] of [['dada', 'mamaCoat'], ['boy', 'boyCoat'], ['girl', 'girlCoat']]) { const o = cast[n]; if (edits[k]) { o.coat = C(edits[k]); if (n !== 'boy') o.coat2 = C(edits[k]).multiplyScalar(.7); } o.hair = color('hair', o.hair); o.skin = color('skin', o.skin); }
const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, `rgba(${'34,22,30'},.62)`); g.addColorStop(1, `rgba(${'34,22,30'},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
for (const [name, s, u] of [['dada', 7.2, 1.1], ['boy', 8.6, -.1], ['girl', 5.8, .35]]) {
  const P = makePerson(cast[name]); P.root.traverse(m => { m.castShadow = false; }); scene.add(P.root); const p = along(s, u);
  Object.assign(P, { name, x: p.x, z: p.z, y: height(p.x, p.z), yaw: 0, v: 0, pose1: {}, timer: 2 + rnd() * 3, act: 'greet', extra: 0 }); P.shade = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); P.shade.castShadow = P.shade.receiveShadow = false; P.shade.scale.setScalar(P.o.width * 4.6); P.shade.renderOrder = 1; kin[name] = P; people.push(P);
}
const snowball = add(new THREE.SphereGeometry(.036, 14, 10), SNOW ? snowMat : plain(0xd4e04a, .9)); snowball.visible = false; snowball.castShadow = false; let fly = null;

/* ---------------------------------------------------------------- renderer */
const canvas = document.getElementById('scene'), ui = id => document.getElementById(id);
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { ui('fallback').hidden = false; ui('trailUi').hidden = true; }
if (renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = S.exposure * 1.12;
  { const env = new THREE.Scene(); env.add(sky.clone()); const lb = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); lb.color.multiplyScalar(4); for (const [x, y, z] of [[6, 3, 5], [-7, 6, 4]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), lb); m.position.set(x, y, z); env.add(m); } const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(env, 0, .1, 1200).texture; for (const m of shiny) { m.envMap = map; m.envMapIntensity = 1.1; m.needsUpdate = true; } pm.dispose(); }
  const camera = new THREE.PerspectiveCamera(60, 1, .06, 1400); camera.rotation.order = 'YXZ'; scene.add(camera); const fill = new THREE.DirectionalLight(0xffe2c4, lit ? 1.05 : .5); fill.position.set(.4, .5, 1); camera.add(fill, fill.target); fill.target.position.set(0, 0, -4); sky.scale.setScalar(2.4);
  const mitts = [-1, 1].map(s => { const m = dadaHand(s); m.traverse(q => { q.castShadow = false; q.frustumCulled = false; }); camera.add(m); m.scale.setScalar(.98); m.up = 0; return m; });
  let ratio = Math.min(devicePixelRatio, 1.75);
  const fit = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 74 : 58; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); scaleU.value = h * ratio / (2 * Math.tan(camera.fov * Math.PI / 360)); }; addEventListener('resize', fit); fit();

  // Small house details are skipped once you're far up the mountain
  const small = scene.children.slice(houseStart, houseEnd).filter(m => m.isInstancedMesh ? m.count > 60 && m.geometry.attributes.position.count < 700 : false);

  /* ------------------------------------------------------------ Dada moves */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, me = { x: along(.6).x, z: along(.6).z, y: 0, s: .6, yaw: 0, pitch: -.03, v: 0, bob: 0, dir: 1, idle: 0 }; me.y = height(me.x, me.z); { const p = along(8.2, -.4); me.yaw = Math.atan2(-(p.x - me.x), -(p.z - me.z)) + (innerWidth < innerHeight ? -.06 : .2); }
  const keys = new Set(), hold = { f: 0 }; let goal = null, goalStop = null, dragged = -9, moved = false, near = null, t = 30, first = true, shadowAt = V(1e9, 0, 0);
  const busy = () => !!document.querySelector('dialog[open]') || menu.classList.contains('open');
  addEventListener('keydown', e => { if (busy() || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea')) return; const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { keys.add(k); goal = null; e.preventDefault(); } if ((k === 'e' || k === 'enter') && near && (e.target === document.body || e.target === canvas)) use(near); });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => { keys.clear(); hold.f = 0; });
  for (const [id, f] of [['goUp', 1], ['goDown', -1]]) { const b = ui(id), set = v => e => { if (v && e.cancelable) e.preventDefault(); hold.f = v; if (v) goal = null; }; b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); set(f)(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, set(0)); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { hold.f = f; e.preventDefault(); } }); b.addEventListener('keyup', () => hold.f = 0); b.addEventListener('contextmenu', e => e.preventDefault()); }
  let ptr = null; canvas.addEventListener('pointerdown', e => { ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, at: performance.now() }; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!ptr || e.pointerId !== ptr.id) return; const k = camera.fov * Math.PI / 180 / innerHeight * 1.25; me.yaw += (e.clientX - ptr.x) * k; me.pitch = Math.min(.9, Math.max(-.8, me.pitch + (e.clientY - ptr.y) * k)); ptr.x = e.clientX; ptr.y = e.clientY; if (Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) > 8) dragged = t; });
  canvas.addEventListener('pointerup', e => { if (ptr && Math.hypot(e.clientX - ptr.x0, e.clientY - ptr.y0) < 9 && performance.now() - ptr.at < 500) tap(e.clientX, e.clientY); ptr = null; }); canvas.addEventListener('pointercancel', () => ptr = null);
  const ray = new THREE.Raycaster();
  function tap(cx, cy) {
    ray.setFromCamera(new THREE.Vector2(cx / innerWidth * 2 - 1, 1 - cy / innerHeight * 2), camera); const o = ray.ray.origin, d = ray.ray.direction;
    for (const q of stops) { const v = q.at.clone().sub(o), a = v.dot(d); if (a > 0 && a < 26 && v.addScaledVector(d, -a).length() < .9) { if (Math.hypot(q.x - me.x, q.z - me.z) < reach(q)) use(q); else { goal = { x: q.x, z: q.z }; goalStop = q; } return; } }
    for (const P of people) { const v = V(P.x, P.y + P.o.tall * .6, P.z).sub(o), a = v.dot(d); if (a > 0 && a < 14 && v.addScaledVector(d, -a).length() < .45) { P.act = P.name === 'girl' ? 'catch' : P.name === 'boy' ? 'jump' : 'point'; P.timer = 2.6; return; } }
    for (let a = .5; a < 60; a += .25) { const x = o.x + d.x * a, z = o.z + d.z * a; if (o.y + d.y * a < height(x, z)) { goal = { x, z }; goalStop = null; return; } }
  }
  const reach = q => q.id === 'music' ? 4.4 : 4;
  const ROUTE = { mail: '#apps-mail', list: '#list', music: '#apps-music', chat: '#chat', weather: '#apps-weather', ai: '#apps-ai' };
  function use(q) { mitts[1].up = 1; goal = null; keys.clear(); hold.f = 0; setTimeout(() => location.hash = ROUTE[q.id], still ? 0 : 420); }
  ui('useStop').addEventListener('click', () => near && use(near));
  // The trail map: tap a stop to go straight there
  const spot = s => { const a = [0, ...stops.map(q => q.s)], n = stops.length; let i = 0; while (i < n - 1 && s > a[i + 1]) i++; return i ? 7 + (i - 1 + Math.min(1, (s - a[i]) / (a[i + 1] - a[i]))) * 86 / (n - 1) : 3 + 4 * s / a[1]; };   // stops are evenly spaced on the map
  const bar = ui('stops'); for (const q of stops) { const b = document.createElement('button'); b.type = 'button'; b.style.left = `${spot(q.s)}%`; b.innerHTML = `<i aria-hidden="true">${q.icon}</i><span>${q.name}</span>`; b.setAttribute('aria-label', `Go to ${q.name}`); b.addEventListener('click', () => travel(q)); bar.append(b); q.button = b; }
  function travel(q) { const veil = ui('veil'); veil.classList.add('on'); goal = null; setTimeout(() => { const s = Math.max(.6, Math.min(LEN - 1, q.s - 1.3)), p = along(s, 0); me.x = p.x; me.z = p.z; me.y = height(p.x, p.z); me.s = s; me.dir = 1; me.v = 0; me.yaw = Math.atan2(-(q.at.x - p.x), -(q.at.z - p.z)); me.pitch = -.04; moved = true; people.forEach((P, i) => { const a = along(Math.min(LEN - .5, s + 2.4 + i * 1.1), [1.1, -1.1, .3][i] * (q.id === 'ai' ? .5 : 1)); [P.x, P.z] = blocked(a.x, a.z, .25); P.y = height(P.x, P.z); P.v = 0; P.act = ''; P.timer = 2 + i; }); setTimeout(() => veil.classList.remove('on'), 120); }, still ? 0 : 380); }

  const blocked = (x, z, r) => { for (const [a, b, c] of solids) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz), m = c + r; if (d < m && d > 1e-4) { x = a + dx / d * m; z = b + dz / d * m; } } return bounds(x, z); };
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function step(dt) {
    let fx = 0, fz = 0, want = 0; const off = busy();
    if (!off) {
      const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0), r = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0), tn = (keys.has('arrowleft') ? 1 : 0) - (keys.has('arrowright') ? 1 : 0); me.yaw += tn * dt * 1.7;
      if (f || r) { fx = -Math.sin(me.yaw) * f + Math.cos(me.yaw) * r; fz = -Math.cos(me.yaw) * f - Math.sin(me.yaw) * r; want = 2.5; }
      else if (hold.f || goal) {
        let tx, tz; const n = nearest(me.x, me.z);
        if (hold.f) { const q = along(n.s + hold.f * 2.6); tx = q.x; tz = q.z; if ((hold.f > 0 && n.s > LEN - 1) || (hold.f < 0 && n.s < .8)) tx = me.x, tz = me.z; }
        else { const g = nearest(goal.x, goal.z), far = Math.abs(g.s - n.s) > 6 && g.d < 30; if (far) { const q = along(n.s + Math.sign(g.s - n.s) * 2.6); tx = q.x; tz = q.z; } else { tx = goal.x; tz = goal.z; } if (Math.hypot(goal.x - me.x, goal.z - me.z) < (goalStop ? reach(goalStop) - .7 : .35) || (me.stuck = me.v < .15 ? (me.stuck ?? 0) + dt : 0) > 1.2) { const q = goalStop; goal = goalStop = null; me.stuck = 0; if (q && Math.hypot(q.x - me.x, q.z - me.z) < reach(q)) use(q); } }
        const dx = tx - me.x, dz = tz - me.z, d = Math.hypot(dx, dz); if (d > .1) { fx = dx / d; fz = dz / d; want = 2.5; if (t - dragged > 1.4 && !ptr) { me.yaw = turn(me.yaw, Math.atan2(-fx, -fz), 1 - Math.exp(-2.2 * dt)); me.pitch += (-.03 - me.pitch) * (1 - Math.exp(-1.2 * dt)); } }
      }
    }
    me.v += (want - me.v) * (1 - Math.exp(-7 * dt)); if (want) { me.fx = fx; me.fz = fz; moved = true; me.idle = 0; } else me.idle += dt;
    if (me.v > .02 && me.fx !== undefined) { const ox = me.x, oz = me.z; let x = ox + me.fx * me.v * dt, z = oz + me.fz * me.v * dt; [x, z] = blocked(x, z, .32); const n = nearest(x, z), lim = 5.2; if (n.d > lim) { const p = along(n.s), k = lim / n.d; x = p.x + (x - p.x) * k; z = p.z + (z - p.z) * k; } me.x = x; me.z = z; me.s = n.s; const a = along(n.s), g = me.fx * a.tx + me.fz * a.tz; if (Math.abs(g) > .35 && want) me.dir = Math.sign(g); me.bob += Math.hypot(x - ox, z - oz) * 4.4; if (Math.hypot(x - ox, z - oz) < me.v * dt * .2) me.v *= .8; }
    me.y += (height(me.x, me.z) - me.y) * (1 - Math.exp(-12 * dt));
  }

  /* --------------------------------------------------------- how they behave */
  const perch = () => perches.find(p => (p.s - me.s) * me.dir > 2.2 && (p.s - me.s) * me.dir < 10.5);
  function think(P, dt) {
    P.timer -= dt; const walk = me.idle < .6, pose = {}; let s = me.s, u = 0, max = 2.9, hop = 0, jumpY = 0, lookAtMe = !walk, stiff = 8, tx, tz; const A = P.act, k = P.timer, tm = P.time;
    if (P.name === 'dada') {
      s += me.dir * (walk ? 3.7 : 3.1); u = 1.05;
      if (k < 0) { P.act = walk ? (rnd() < .5 ? 'glance' : '') : ['point', 'wave', '', 'stretch'][Math.floor(rnd() * 4)]; P.timer = P.act ? 3.2 : range(3, 6); }
      if (A === 'point') { pose.armLx = -1.5; pose.armLz = .75; pose.armLe = -.05; pose.headY = .8; pose.look = .5; pose.twist = .25; pose.smile = 1; pose.brow = .6; lookAtMe = !walk; }
      if (A === 'wave' || A === 'greet') { pose.armLx = -.35; pose.armLz = 2.35; pose.armLe = -.45 + .4 * Math.sin(tm * 8); pose.smile = 1; pose.headZ = .1; stiff = 13; lookAtMe = true; }
      if (A === 'glance') { pose.headY = 1; pose.twist = .35; pose.smile = 1; } if (A === 'stretch') { pose.armLx = -2.8; pose.armRx = -2.8; pose.armLe = pose.armRe = -.3; pose.lean = -.16; pose.headX = -.3; pose.smile = .5; }
    } else if (P.name === 'boy') {
      const pk = perch(); max = 4.6; s += me.dir * (walk ? 6.6 : 4.4); u = .25 * Math.sin(tm * .7);
      if (pk && A !== 'throw') { tx = pk.x; tz = pk.z; const d = Math.hypot(P.x - pk.x, P.z - pk.z); if (d < 1.15) { jumpY = pk.y; if (d < .5) { P.v = 0; pose.armLx = pose.armRx = -2.7 + .22 * Math.sin(tm * 9); pose.armLz = pose.armRz = .55; pose.armLe = pose.armRe = -.15; pose.smile = 1.25; pose.headX = -.15; pose.brow = 1; lookAtMe = true; } } }
      else { if (k < 0) { P.act = walk ? ['wave', 'plane', '', 'throw'][Math.floor(rnd() * 4)] : ['throw', 'bat', 'wave', 'dance', 'jump'][Math.floor(rnd() * 5)]; P.timer = P.act === 'throw' ? 1.7 : P.act ? 2.8 : range(1.5, 3.5); P.thrown = false; }
        if (A === 'wave' || A === 'greet') { pose.armRx = -.3; pose.armRz = 2.5; pose.armRe = -.3 + .55 * Math.sin(tm * 11); pose.smile = 1.2; pose.brow = .8; pose.twist = walk ? -.5 : 0; pose.headY = walk ? -1 : 0; stiff = 16; }
        if (A === 'plane') { pose.armLz = pose.armRz = 1.45; pose.armLe = pose.armRe = 0; pose.lean = .22; pose.tilt = .28 * Math.sin(tm * 2.4); pose.smile = 1.2; u = 1.1 * Math.sin(tm * 1.9); s += me.dir * 1.5; }
        if (A === 'jump') { const c = tm * 1.5 % 1; hop = c < .62 ? 1 : 0; P.air = Math.max(0, Math.sin(c / .62 * Math.PI)) * (c < .62 ? .34 : 0); pose.armLx = pose.armRx = c < .62 ? -2.6 : -.4; pose.armLz = pose.armRz = .4; pose.crouch = c < .62 ? 0 : .3; pose.smile = 1.25; pose.wide = 1; stiff = 18; }
        if (A === 'bat') { max = 0; const c = tm * .55 % 1, sw = smooth(.45, .62, c) - smooth(.85, 1, c); stiff = 15; pose.crouch = .28; pose.lean = .28; pose.twist = .75 - 1.5 * sw; pose.armLx = -.75 - 1.1 * sw; pose.armRx = .1 - 1.5 * sw; pose.armLz = -.25; pose.armRz = .1; pose.armLe = pose.armRe = -.55; pose.headY = -.6 * (1 - sw); pose.smile = .6 + .7 * sw; pose.brow = -.5; lookAtMe = false; }
        if (A === 'dance') { const b = Math.sin(tm * 7); pose.tilt = .16 * b; pose.twist = .35 * Math.sin(tm * 3.5); pose.crouch = .14 + .12 * Math.abs(b); pose.armLx = -1.1 - .6 * b; pose.armRx = -1.1 + .6 * b; pose.armLe = pose.armRe = -1.5; pose.headZ = -.16 * b; pose.smile = 1.2; stiff = 14; }
        if (A === 'throw') { max = 0; stiff = 17; if (k > .75) { pose.armRx = .7; pose.armRz = .7; pose.armRe = -1.7; pose.twist = -.6; pose.lean = -.12; pose.crouch = .15; } else { pose.armRx = -2.0; pose.armRe = -.1; pose.twist = .5; pose.lean = .25; if (!P.thrown && k < .66) { P.thrown = true; const f = P.yaw + (rnd() < .4 ? 0 : range(-.5, .5)); fly = { p: V(P.x, P.y + 1.25, P.z), v: V(Math.sin(f) * 6.5, 3.4, Math.cos(f) * 6.5) }; } } pose.smile = 1.1; pose.brow = -.7; } } }
    else {
      s += me.dir * (walk ? 2.5 : 2.2); u = -.95; max = 3.4;
      if (k < 0) { P.act = walk ? ['hop', 'look', 'hand', 'skip'][Math.floor(rnd() * 4)] : ['hand', 'catch', 'look', 'twirl'][Math.floor(rnd() * 4)]; P.timer = { hop: 4.2, look: 3, hand: 5.5, skip: 4, catch: 4, twirl: 2.4 }[P.act]; const q = along(P.act === 'look' ? me.s + me.dir * 2.9 : 0, -1.25); P.lx = q.x; P.lz = q.z; }
      if (A === 'greet') { pose.armLx = pose.armRx = -2.6; pose.armLz = pose.armRz = .35 + .3 * Math.sin(tm * 10); pose.smile = 1.2; const c = tm * 1.8 % 1; hop = c < .6 ? 1 : 0; P.air = c < .6 ? .16 * Math.sin(c / .6 * Math.PI) : 0; stiff = 15; }
      if (A === 'hop' && walk) { const c = tm * 2.1 % 1; hop = c < .62 ? 1 : 0; P.air = c < .62 ? .2 * Math.sin(c / .62 * Math.PI) : 0; P.burst = c < .62 ? 1.5 : .15; pose.armLz = pose.armRz = c < .62 ? 1.1 : .3; pose.crouch = c < .62 ? 0 : .38; pose.lean = .1; pose.smile = 1.1; pose.headX = .22; stiff = 20; }
      if (A === 'skip' && walk) { P.air = .09 * Math.abs(Math.sin(P.phase)); pose.armLz = pose.armRz = .5; pose.headZ = .14 * Math.sin(P.phase); pose.smile = 1.15; }
      if (A === 'look') { tx = P.lx; tz = P.lz; if (Math.hypot(P.x - tx, P.z - tz) < .45) { pose.crouch = .72; pose.lean = .42; pose.headX = .2; pose.armRx = -1.1; pose.armRe = -.3; pose.wide = 1; pose.smile = .6; pose.brow = .8; } lookAtMe = false; }
      if (A === 'catch') { pose.armLx = pose.armRx = -2.0; pose.armLe = pose.armRe = -.35; pose.armLz = pose.armRz = .3; pose.headX = -.5; pose.lookY = -.5; pose.wide = 1; pose.smile = 1.1; pose.lean = -.1; } if (A === 'twirl') { P.spin = 5.2; pose.armLz = pose.armRz = 1.35; pose.headX = -.2; pose.smile = 1.25; }
      if (A === 'hand') { const c = Math.cos(me.yaw), n = Math.sin(me.yaw), low = innerWidth < innerHeight, hs = low ? .3 : .62, hf = low ? 1.5 : 1.25; s = null; tx = me.x - c * hs - n * hf; tz = me.z + n * hs - c * hf; pose.armRx = -1.25; pose.armRz = .55; pose.armRe = -.12; pose.headX = -.42; pose.headY = -.55; pose.look = -.4; pose.lookY = -.3; pose.smile = 1.15; P.hand = true; lookAtMe = !walk; }
    }
    // Walk to where they want to be, keeping a little space
    if (tx === undefined) { const q = along(Math.min(LEN - .4, Math.max(.4, s)), u); tx = q.x; tz = q.z; }
    const dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz); let v = d < .22 ? 0 : Math.min(max, d * 1.7 + (walk ? me.v * .55 : 0)); if (P.burst) { v = Math.min(v, 2.6) * P.burst; P.burst = 0; } if (d > 22) { P.x = tx; P.z = tz; }
    P.v += (v - P.v) * (1 - Math.exp(-6 * dt)); if (v > .05) { P.x += dx / d * Math.min(P.v * dt, d); P.z += dz / d * Math.min(P.v * dt, d); }
    for (const q of [...people, me]) { if (q === P) continue; const ex = P.x - q.x, ez = P.z - q.z, e = Math.hypot(ex, ez), m = q === me ? (A === 'hand' ? 1.05 : 1.35) : .72; if (e < m && e > .01) { const f = (m - e) * Math.min(1, dt * 7); P.x += ex / e * f; P.z += ez / e * f; } }
    if (!jumpY) [P.x, P.z] = blocked(P.x, P.z, .22);
    const ground = height(P.x, P.z) + .01, target = jumpY || ground; P.lift = (P.lift ?? 0) + ((jumpY ? jumpY - ground : 0) - (P.lift ?? 0)) * (1 - Math.exp(-7 * dt)); P.y += (ground - P.y) * (1 - Math.exp(-14 * dt)); const air = P.air ?? 0; P.air = 0;
    const face = P.spin ? P.yaw + P.spin * dt : v > .35 ? Math.atan2(dx, dz) : lookAtMe ? Math.atan2(me.x - P.x, me.z - P.z) : P.yaw; P.yaw = P.spin ? face : turn(P.yaw, face, 1 - Math.exp(-6 * dt)); P.spin = 0;
    if (lookAtMe && pose.headX === undefined) { const e = Math.hypot(me.x - P.x, me.z - P.z), up = Math.atan2(me.y + 1.55 - (P.y + (P.lift ?? 0) + P.o.tall * .88), e); pose.headX = -Math.max(-.4, Math.min(.6, up)) * .85; if (pose.headY === undefined) { const r = Math.atan2(me.x - P.x, me.z - P.z) - P.yaw; pose.headY = Math.max(-1, Math.min(1, Math.atan2(Math.sin(r), Math.cos(r)))); } }
    const sl = P.v > .3 ? (height(P.x + Math.sin(P.yaw) * .5, P.z + Math.cos(P.yaw) * .5) - ground) * 1.4 : 0;
    animate(P, dt, { speed: hop ? 0 : P.v, pose, hop, stiff, slope: Math.max(-.5, Math.min(.5, sl)) }); if (P.stick) { const a = P.arms[1]; P.stick.rotation.set(-(a.up.rotation.x + a.el.rotation.x + P.spine.rotation.x) - .1 + .2 * Math.sin(P.phase) * P.go, 0, -a.up.rotation.z); } P.root.position.set(P.x, P.y + P.lift + air, P.z); P.root.rotation.y = P.yaw; P.shade.position.set(P.x, P.y + (P.lift > .1 ? P.lift : 0) + .03, P.z); P.shade.material.opacity = 1 - air * 1.6;
  }

  /* ------------------------------------------------------------------- loop */
  const title = document.querySelector('main'), hint = ui('hint'), chatLink = ui('chatLink'), pool = new THREE.PointLight(0xffb060, 0, 13, 1.6), rim = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(255,214,130,.75)'); g.addColorStop(.5, 'rgba(255,190,90,.22)'); g.addColorStop(1, 'rgba(255,170,60,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); scene.add(pool, rim);
  const clock = new THREE.Clock(); let slow = 0, frames = 0;
  function frame(dt) {
    t += dt; time.value = t; sky.material.uniforms.t.value = still ? 30 : t; step(dt); people.forEach(P => think(P, dt));
    if (fly) { fly.v.y -= 9.8 * dt; fly.p.addScaledVector(fly.v, dt); snowball.visible = true; snowball.position.copy(fly.p); snowball.scale.setScalar(1); if (fly.p.y < height(fly.p.x, fly.p.z)) { fly = null; } for (const P of [kin.dada]) if (fly && Math.hypot(fly.p.x - P.x, fly.p.z - P.z) < .4 && fly.p.y < P.y + 1.8) { fly = null; P.act = 'stretch'; P.timer = 1.6; } if (!fly) snowball.visible = false; }
    const b = still ? 0 : Math.min(1, me.v / 2), low = innerWidth < innerHeight; camera.position.set(me.x, me.y + 1.7 + Math.sin(me.bob) * .028 * b, me.z); camera.rotation.set(me.pitch, me.yaw, Math.sin(me.bob * .5) * .006 * b); camera.position.x += Math.cos(me.yaw) * Math.sin(me.bob * .5) * .02 * b; camera.position.z -= Math.sin(me.yaw) * Math.sin(me.bob * .5) * .02 * b; eye.value.copy(camera.position); sky.position.copy(camera.position);
    // Dada's hands: they swing as she walks, reach out to use things, and hold a small hand
    const holding = kin.girl.act === 'hand' && Math.hypot(kin.girl.x - me.x, kin.girl.z - me.z) < 1.5; mitts.forEach((m, i) => { const s = i ? 1 : -1; m.up += ((i ? 0 : holding ? 1 : 0) - m.up) * (1 - Math.exp(-(i ? 1.7 : 4) * dt)); const sw = Math.sin(me.bob * .5 + (i ? 0 : Math.PI)) * b, up = m.up; m.position.set(s * (low ? .17 : .3) * (1 - up * (i ? .45 : .1)), -.385 + up * (i ? .24 : .05) + Math.max(0, sw) * .09 - (1 - b) * (1 - up) * .12, -.42 - sw * .06 - up * .16); m.rotation.set(.35 + sw * .2 - up * .1, -s * .12, -s * .18); });
    // Which stop is close enough to use?
    let best = null, bd = 9; if (!busy()) for (const q of stops) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < reach(q) && d < bd) { best = q; bd = d; } } if (best !== near) { near = best; ui('useStop').hidden = !near; if (near) ui('useStop').textContent = near.label; stops.forEach(q => q.button.toggleAttribute('data-here', q === near)); }
    ui('here').style.left = `${spot(me.s)}%`; if (near) { rim.position.copy(near.at); rim.scale.setScalar((near.id === 'music' ? .9 : 1.4) * (1 + .06 * Math.sin(t * 2.4))); } rim.material.opacity += ((near ? near.id === 'music' ? .22 : .6 : 0) - rim.material.opacity) * (1 - Math.exp(-5 * dt));
    let lit = null, ld = 1e9; for (const q of stops) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < ld) { ld = d; lit = q; } } if (lit) { const n = false; { const ex = me.x - lit.at.x, ez = me.z - lit.at.z, e = Math.max(1, Math.hypot(ex, ez)), o = n ? 0 : 1.5; pool.position.set(lit.at.x + ex / e * o, lit.at.y + (n ? .4 : 1.7), lit.at.z + ez / e * o); } pool.color.set(n ? 0xff8a3c : 0xffbe78); pool.intensity = (1 - smooth(12, 26, ld)) * (S.glow > .5 ? 1 : .35) * (3.2); }
    for (const q of stops) { if (q.flames) q.flames.forEach((f, i) => { f.rotation.y = Math.atan2(camera.position.x - q.x, camera.position.z - q.z) - q.g.rotation.y + i * .5; }); if (q.cups) { q.cups.rotation.y = t * 3.2; q.vane.rotation.y = .5 + .35 * Math.sin(t * .4) + .1 * Math.sin(t * 1.7); } if (q.lamp) { const news = !!chatLink.dataset.count; q.lamp.material.color.setHex(news && Math.sin(t * 5) > 0 ? 0xff5a3c : 0xffd28a); } if (q.flag) { const a = q.flag.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, .09 * a.getX(i) * Math.sin(a.getX(i) * 7 - t * 6)); a.needsUpdate = true; } if (q.radio) q.radio.scale.y = .13 * (1 + .025 * Math.sin(t * 12)); }
    lamp.intensity = 9 * (.55 + S.glow * .6); const away = Math.hypot(me.x, me.z) > 46; for (const m of small) m.visible = !away;
    title.style.opacity = moved ? Math.max(0, 1 - Math.max(0, me.s - 1.2) / 3) * (near && innerWidth < 600 ? .0 : 1) : 1; if ((moved || t > 42) && !hint.classList.contains('off')) hint.classList.add('off');
    if (Math.hypot(shadowAt.x - me.x, shadowAt.z - me.z) > 4) { const c = V(me.x - Math.sin(me.yaw) * 7, me.y, me.z - Math.cos(me.yaw) * 7); shadowAt.set(me.x, 0, me.z); sun.position.copy(c).addScaledVector(sunDir, 60); sun.target.position.copy(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
    city(dt, t, me, people); renderer.render(scene, camera);
  }
  scene.add(sun.target); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 2, far: 170 }); sun.shadow.camera.updateProjectionMatrix();
  const loop = () => { const dt = Math.min(clock.getDelta(), .1); frame(dt); if (first) { first = false; canvas.classList.add('ready'); return; } if (++frames > 20 && !document.hidden) { slow = slow * .95 + dt * .05; if (slow > .036 && ratio > .7) { ratio = Math.max(.7, ratio * .82); slow = .02; frames = 0; fit(); } } };
  if (new URLSearchParams(location.search).has('test')) { window.trail = { me, frame, kin, stops, travel, renderer, along, LEN, camera, height, nearest, keys, hold, scene, fit }; renderer.setSize(innerWidth, innerHeight, false); frame(.016); canvas.classList.add('ready'); } else renderer.setAnimationLoop(loop);
}
