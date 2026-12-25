import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../lib/BufferGeometryUtils.js';
import { makePerson, makeMitten, animate, FAMILY } from './people.js';

await document.fonts?.load('40px "Berkshire Swash"').catch(() => {});   // the wooden signs use this lettering
import { edits, color } from '../edits.js?v=13';

/* ------------------------------------------------------------------ season */
// The season comes from today's date. To preview one, add ?season=spring
// (or summer, autumn, winter) to the end of the address.
const now = new Date(), month = now.getMonth();
const asked = new URLSearchParams(location.search).get('season') ?? edits.season;
const SEASONS = {
  winter: {
    greeting: 'Happy winter, Mama',
    top: 0x1c2f63, mid: 0x6a82bd, low: 0xf3b9a0, clouds: .35, stars: 1,
    fog: 0x8f9fcb, fogFar: 150, sun: 0xffc9ae, sunI: 2.3, sunPos: [-17, 12, 13],
    hemiSky: 0x9fb4ea, hemiGround: 0xb9c6ea, hemiI: 1.4, exposure: 1.08,
    pine: 0x24483c, glow: 1, smoke: 1,
  },
  spring: {
    greeting: 'Happy spring, Mama',
    top: 0x6fb2e2, mid: 0xb4dcf2, low: 0xfdeee2, clouds: .75, stars: 0,
    fog: 0xcfe4ee, fogFar: 170, sun: 0xfff0d6, sunI: 2.6, sunPos: [-13, 18, 14],
    hemiSky: 0xcfe8ff, hemiGround: 0x8fae6a, hemiI: 1.25, exposure: .95,
    pine: 0x3d7a4c, grass: [0x7fb455, 0x9ccb62], leaf: [0xf6b8cd, 0xfbd7e3, 0xffffff, 0xf29dbb], far: [0x9ccb62, 0xf4bfd0, 0x86bd5b], glow: .35, smoke: 0,
  },
  summer: {
    greeting: 'Happy summer, Mama',
    top: 0x2f8fd8, mid: 0x86c8f0, low: 0xe9f6f7, clouds: .6, stars: 0,
    fog: 0xbfe0ee, fogFar: 190, sun: 0xfff3d0, sunI: 3.1, sunPos: [-10, 21, 15],
    hemiSky: 0xc9e8ff, hemiGround: 0x7a9a4a, hemiI: 1.15, exposure: .95,
    pine: 0x2c6b40, grass: [0x5b9c3c, 0x7db548], leaf: [0x3f8a36, 0x57a33f, 0x72b548, 0x327a35], far: [0x4f9640, 0x66a944, 0x3d8640], glow: .3, smoke: 0,
  },
  autumn: {
    greeting: 'Happy fall, Mama',
    top: 0x7f9fc4, mid: 0xf0c491, low: 0xffdca4, clouds: .6, stars: 0,
    fog: 0xe9c49a, fogFar: 150, sun: 0xffc27a, sunI: 2.8, sunPos: [-18, 11, 13],
    hemiSky: 0xffe2bd, hemiGround: 0xa08048, hemiI: 1.1, exposure: .95,
    pine: 0x3a5f3a, grass: [0xa9a04e, 0xc0a650], leaf: [0xd9652b, 0xe8942f, 0xb93a26, 0xf0b740], far: [0xd9762f, 0xc24b2a, 0xe5a73a], glow: .6, smoke: .7,
  },
};
const season = Object.hasOwn(SEASONS, asked ?? '') ? asked
  : ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'][month];
const S = SEASONS[season];
const winter = season === 'winter';
// Lights, wreath and tree stay up from December 1 to January 6.
const christmas = winter && edits.christmas !== 'off' && (asked === 'winter' || edits.christmas === 'on' || month === 11 || (month === 0 && now.getDate() <= 6));
document.documentElement.dataset.season = season;
const greeting = christmas ? 'Merry Christmas, Mama' : S.greeting;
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
scene.fog = new THREE.Fog(S.fog, 45, 430);

// Every outdoor material passes through here: in winter, snow settles on
// whatever faces up. `siding` draws clapboards from world height.
function mat(color, o = {}) {
  const { snow = 1, siding = false, basic, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ color, roughness: .85, ...rest });
  const useSnow = winter && snow > 0;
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
  uniforms: { a: { value: C(S.top) }, b: { value: C(S.mid) }, c: { value: C(S.low) }, k: { value: S.clouds }, st: { value: S.stars }, t: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 a,b,c; uniform float k,st,t;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    float f(vec2 p){return n(p)*.5+n(p*2.1)*.27+n(p*4.3)*.15+n(p*8.7)*.08;}
    void main(){ vec3 v=normalize(d); float y=max(v.y,0.);
      vec3 col=mix(c,b,smoothstep(0.,.17,y)); col=mix(col,a,smoothstep(.12,.55,y));
      vec2 q=v.xz/(y+.22)*1.5+vec2(y*3.); float cl=smoothstep(.5,.78,f(q+vec2(t*.004,0.)))*smoothstep(.03,.14,y);
      col=mix(col,mix(c,vec3(1.),.55*(1.-st)),cl*k);
      vec2 g=v.xy/max(.2,abs(v.z))*70.; vec2 id=floor(g); float s=h(id); vec2 o=fract(g)-.5;
      col+=st*step(.955,s)*smoothstep(.16,.0,length(o))*smoothstep(.16,.45,y)*(.5+.5*sin(t*1.4+s*400.))*(1.-cl);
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
/* ------------------------------------------------------------------- trail */
// The path up the mountain, as points on the map. Everything else follows it.
const PATH = new THREE.CatmullRomCurve3([[-1, 19], [5, 16.6], [11, 13], [14.6, 5], [14.8, -5], [10, -15], [0, -22], [-11, -30], [-14, -42], [-3, -51], [10, -57], [15, -68], [7, -79], [-3, -86]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
const LEN = PATH.getLength(), STEP = .5, SAMPLES = Array.from({ length: Math.ceil(LEN / STEP) + 1 }, (_, i) => PATH.getPointAt(Math.min(1, i * STEP / LEN)));
const climb = s => 5 * smooth(27, 45, s) + 6 * smooth(55, 70, s) + 9 * smooth(80, 104, s) + 8 * smooth(113, LEN - 6, s);
const CELL = 8, cells = new Map(); SAMPLES.forEach((p, i) => { const a = Math.floor(p.x / CELL), b = Math.floor(p.z / CELL); for (let u = -3; u < 4; u++) for (let v = -3; v < 4; v++) { const k = (a + u) * 1000 + b + v; cells.has(k) ? cells.get(k).push(i) : cells.set(k, [i]); } });
function nearest(x, z) { const list = cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)); let d = 1e9, i = 0; if (!list) return { d: 99, s: 0 }; for (const n of list) { const p = SAMPLES[n], q = (p.x - x) ** 2 + (p.z - z) ** 2; if (q < d) { d = q; i = n; } }
  let s = i * STEP; d = Math.sqrt(d); for (const j of [i - 1, i]) { const a = SAMPLES[j], b = SAMPLES[j + 1]; if (!a || !b) continue; const ux = b.x - a.x, uz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz))), e = Math.hypot(a.x + ux * t - x, a.z + uz * t - z); if (e < d) { d = e; s = (j + t) * STEP; } } return { d, s }; }
const along = (s, u = 0) => { const k = Math.min(1, Math.max(0, s / LEN)), p = PATH.getPointAt(k), t = PATH.getTangentAt(k); return { x: p.x - t.z * u, z: p.z + t.x * u, tx: t.x, tz: t.z }; };
// Where each app lives: distance along the trail, side, and how far off it
const SITES = [['mail', 7, -1, 2.3], ['list', 24, 1, 2.6], ['music', 49, -1, 4.2], ['chat', 74, -1, 6.2], ['weather', 109, 1, 3.6], ['ai', LEN - 1.5, -1, 3]].map(([id, s, side, off]) => { const p = along(s, side * off), q = along(s); return { id, s, x: p.x, z: p.z, ry: Math.atan2(q.x - p.x, q.z - p.z) }; });
const ridge = (x, y) => { const f = (a, b) => 1 - Math.abs(2 * noise(a, b) - 1); return f(x, y) * .52 + f(x * 2.13 + 7, y * 2.13) * .27 + f(x * 4.4, y * 4.4 + 3) * .14 + f(x * 9.1, y * 9.1) * .07; };

const pathX = z => 1.7 + 1.1 * Math.sin((z - 4.4) * .2);
const pathD = (x, z) => z > 4.2 && z < 18 ? Math.abs(x - pathX(z)) : 9;
function height(x, z) {
  const r = Math.hypot(x, z * .9), n = nearest(x, z); let site = 99; for (const q of SITES) site = Math.min(site, Math.hypot(q.x - x, q.z - z) - (q.id === 'chat' ? 4 : 2));
  let y = smooth(9, 32, r) * (fbm(x * .05 + 3, z * .05) - .42) * 2.2;
  y += 28 * smooth(-9, -86, z) * (1 - .5 * smooth(28, 90, Math.abs(x)));
  const wild = smooth(5, 26, n.d) * smooth(-2, -34, z), R = Math.hypot(x, z + 35);
  if (wild) y += wild * (ridge(x * .034, z * .034) - .5) * 13;
  if (R > 75) { const k = smooth(75, 230, R), side = z < -60 ? 1 : .62; y += k * side * (ridge(x * .0092 + 5, z * .0092) ** 1.5 * 150 - 18) + k * (ridge(x * .031, z * .031) - .5) * 26; }
  const near = Math.min(n.d, site < 0 ? 0 : 1.2 + site); if (n.d < 40) { const w = (1 - smooth(1.3, 9, near)) * smooth(.5, 6, r - 6); y = y + (climb(n.s) + smooth(9, 32, r) * .1 - y) * w; y += .16 * (fbm(x * .9, z * .9) - .45) * smooth(.9, 2.4, n.d); }
  if (winter) { y += .22 * (fbm(x * .35, z * .35) - .4) * smooth(4, 7, r); const d = Math.min(pathD(x, z), n.d - .35); y += -.13 * (1 - smooth(.5, .8, d)) + .1 * smooth(.6, .95, d) * (1 - smooth(.95, 1.6, d)); }
  return y;
}
// Snow, grass and rock, decided per pixel from slope and height, with fine bumps
function earth(o = {}) {
  const { rock = false, ...rest } = o, m = new THREE.MeshStandardMaterial({ roughness: .97, ...rest });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vUpN;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 w4=vec4(transformed,1.); vec3 n4=objectNormal;
      #ifdef USE_INSTANCING
        w4=instanceMatrix*w4; n4=mat3(instanceMatrix)*n4;
      #endif
      vW=(modelMatrix*w4).xyz; vUpN=normalize(mat3(modelMatrix)*n4);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vUpN;
      float q3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(q3(i),q3(i+vec3(1,0,0)),f.x),mix(q3(i+vec3(0,1,0)),q3(i+vec3(1,1,0)),f.x),f.y),mix(mix(q3(i+vec3(0,0,1)),q3(i+vec3(1,0,1)),f.x),mix(q3(i+vec3(0,1,1)),q3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      float gBump; float gRock;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float dist=length(vViewPosition), big=n3(vW*.11)*.6+n3(vW*.37)*.4, mid=n3(vW*1.3), fine=dist<45.?n3(vW*6.):.5, up=vUpN.y;
        ${rock ? 'gRock=1.;' : 'gRock=smoothstep(.83,.66,up+(big-.5)*.24+(mid-.5)*.1);'}
        float layer=.5+.5*sin(vW.y*5.+big*9.+mid*3.); vec3 stone=mix(vec3(.19,.18,.185),vec3(.43,.40,.375),mid*.55+fine*.25+layer*.2)*mix(.75,1.15,big);
        vec3 base=diffuseColor.rgb*mix(.93,1.05,mid); diffuseColor.rgb=mix(base,stone,gRock);
        float cover=${winter ? `smoothstep(${rock ? '.38,.62' : '.5,.72'},up+(fine-.5)*.3+(mid-.5)*.22)` : `smoothstep(44.,62.,vW.y+big*16.)*smoothstep(.5,.72,up+(mid-.5)*.2)`};
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.955,1.),cover*${rock || !winter ? '1.' : 'gRock'}); float rough=gRock*(1.-cover);
        gBump=(mid*.05+fine*.022)*mix(${winter ? '.22' : '.8'},2.6,rough)+(dist<14.?n3(vW*19.)*.006:0.); gBump*=1.-smoothstep(25.,90.,dist)*.5; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition), r1=cross(sy,normal), r2=cross(normal,sx); float det=dot(sx,r1); vec3 gr=sign(det)*(dFdx(gBump)*r1+dFdy(gBump)*r2); normal=normalize(abs(det)*normal-gr*1.5); }`);
    if (winter && !rock) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `{ vec2 q=vW.xz*26.; vec2 e=floor(q); float r=fract(sin(dot(e,vec2(12.98,78.23)))*43758.5); outgoingLight+=step(.985,r)*smoothstep(.22,.0,length(fract(q)-.5))*pow(.5+.5*sin(r*9000.+cameraPosition.x*3.+cameraPosition.z*2.+vW.x),6.)*.8*(1.-gRock)*(1.-smoothstep(8.,22.,length(vViewPosition))); }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'earth' + rock; return m;
}
{
  const land = (g, sink) => { const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color(), a = C(S.grass?.[0] ?? 0xf1f5ff), b = C(S.grass?.[1] ?? 0xffffff), dirt = C(winter ? 0xd3def5 : 0xa98f6b);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), n = nearest(x, z), d = Math.min(pathD(x, z), n.d - .3); p.setY(i, height(x, z) - (sink ? 2.6 * (1 - smooth(-1, 4, Math.max(Math.abs(x) - 26, Math.abs(z + 34) - 62))) : 0)); c.copy(a).lerp(b, smooth(.3, .7, fbm(x * .3, z * .3))); c.lerp(dirt, 1 - smooth(.45, .85, d + .3 * (noise(x * 3, z * 3) - .5))); c.toArray(col, i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); add(g, earth({ vertexColors: true })).castShadow = false; };
  // Four near tiles, so the ones behind you aren't drawn, and one wide backdrop
  for (const cz of [12.5, -18.5, -49.5, -80.5]) land(new THREE.PlaneGeometry(54, 31, 150, 86).rotateX(-Math.PI / 2).translate(0, 0, cz), false);
  land(new THREE.PlaneGeometry(720, 720, 210, 210).rotateX(-Math.PI / 2).translate(0, 0, -40), true);
}

/* ------------------------------------------------------------------- trees */
function conifer(tiers, spread, h, N = 26, rows = 3) {
  const parts = [new THREE.CylinderGeometry(.09, .15, h * .3, 7).translate(0, h * .13, 0)];
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, r = spread * (1 - f * .84), th = h / tiers * 1.75, y = h * .17 + f * h * .8;
    const g = new THREE.ConeGeometry(r, th, N, rows, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = (th / 2 - p.getY(k)) / th, a = Math.atan2(p.getZ(k), p.getX(k)), j = 1 + v * (.16 * Math.sin(a * 13 + i * 2) + .1 * Math.sin(a * 5 + i));
      p.setXYZ(k, p.getX(k) * j, p.getY(k) - v * v * th * .16 * (1 + Math.sin(a * 13 + i * 2)), p.getZ(k) * j);
    }
    g.computeVertexNormals(); parts.push(g.translate(0, y + th * .3, 0));
  }
  const g = mergeGeometries(parts.map(q => q.toNonIndexed())), n = g.attributes.position.count, trunk = parts[0].toNonIndexed().attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (i < trunk ? new THREE.Color(5.2, .95, .75) : C(0xffffff)).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const pineMat = mat(S.pine, { vertexColors: true, side: THREE.DoubleSide });
const forest = [], round = [], open = (x, z) => { const n = nearest(x, z); if (n.d < 3.1) return false; for (const q of SITES) if (Math.hypot(q.x - x, q.z - z) < (q.id === 'chat' ? 6.5 : 4.4)) return false; return true; };
for (let i = 0; i < 5200 && forest.length < 900; i++) {
  const far = i > 2300, x = range(-1, 1) * (far ? 110 : 40), z = far ? range(-150, 70) : range(-98, 24), r = Math.hypot(x, z), n = nearest(x, z);
  if (r < 15 || (z > -8 && z < 24 && Math.abs(x) < 17) || !open(x, z) || fbm(x * .06 + 70, z * .06) < .42) continue; const y = height(x, z); if (y > 52 || Math.abs(height(x + 1.5, z) - y) > 1.7 || (z < -74 && n.d < 13 && x > -14) || (z < -58 && x < 4 && x > -46 && n.d > 4) || (z < -80 && n.d < 9)) continue;
  const s = range(.75, 1.55) * (n.d < 7 ? .85 : 1.1), o = { p: [x, y - .2, z], r: [0, range(0, 6), 0], s: [s, s * range(.95, 1.35), s], c: pick([0xffffff, 0xdfeadf, 0xc8dccb]), d: n.d }; (!winter && rnd() < .4 ? round : forest).push(o);
}
[[-12.5, -4, 1.7], [-14.5, 1, 1.3], [-5.5, -8, 1.8], [4.4, -9, 1.7], [-1, -11, 1.9], [19.5, -3, 1.6], [20, 7, 1.4]].forEach(([x, z, s]) => forest.push({ p: [x, height(x, z) - .1, z], r: [0, x, 0], s, c: 0xffffff, d: 3 }));
{ // Detailed trees near the trail, simpler ones far away, grouped so hidden groups can be skipped
  const fine = conifer(7, 1.35, 4.6), rough = conifer(5, 1.35, 4.6, 11, 1), chunk = new Map(); for (const o of forest) { const k = `${o.d < 13 ? 'a' : 'b'}${Math.floor((o.p[2] + 200) / (o.d < 13 ? 24 : 60))}`; chunk.has(k) ? chunk.get(k).push(o) : chunk.set(k, [o]); }
  for (const [k, list] of chunk) instances(k[0] === 'a' ? fine : rough, pineMat, list);
}
if (round.length) {
  const blob = [[0, 2.6, 0, 1.15], [.8, 2.2, .2, .8], [-.75, 2.25, -.1, .85], [.1, 2.2, .75, .8], [.1, 3.3, 0, .75]].map(([x, y, z, r]) => {
    const g = ball(r, 4), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const k = 1 + .22 * (noise(p.getX(i) * 5 + x * 9, p.getY(i) * 5 + p.getZ(i) * 4) - .5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); }
    g.computeVertexNormals(); return g.translate(x, y, z);
  });
  round.forEach(o => o.c = pick(S.far));
  instances(mergeGeometries(blob), mat(0xffffff), round);
  instances(new THREE.CylinderGeometry(.1, .17, 2, 6).translate(0, 1, 0), mat(0x6b4e3a), round.map(o => ({ ...o, c: 0xffffff })));
}
// Two big yard trees: branches grown recursively, leaves set at the tips.
const leafGeo = new THREE.BufferGeometry();
leafGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, .5, .12, .45, 0, 0, 1, 0, 0, 0, 0, 0, 1, -.5, .12, .45], 3)); leafGeo.computeVertexNormals();
const leafMat = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide });
function yardTree(x, z, size) {
  const parts = [], tips = [], up = new THREE.Vector3(0, 1, 0);
  (function grow(from, dir, len, r, depth) {
    const to = from.clone().addScaledVector(dir, len);
    const g = new THREE.CylinderGeometry(r * .68, r, len, depth > 2 ? 8 : 5).translate(0, len / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir)).translate(from.x, from.y, from.z); parts.push(g);
    if (depth < 3) tips.push(to);
    if (!depth) return;
    const n = depth > 3 ? 4 : 3, off = range(0, 6);
    for (let i = 0; i < n; i++) {
      const a = off + i / n * 6.283 + range(-.4, .4), t = range(.42, .82);
      const d = dir.clone().addScaledVector(new THREE.Vector3(Math.cos(a), range(.05, .45), Math.sin(a)), t).normalize();
      grow(to, d, len * range(.66, .82), r * .62, depth - 1);
    }
  })(new THREE.Vector3(x, height(x, z) - .1, z), new THREE.Vector3(range(-.06, .06), 1, 0).normalize(), 1.7 * size, .26 * size, 5);
  add(mergeGeometries(parts), mat(0x5e4636, { snow: .95 }));
  if (S.leaf) {
    const leaves = [];
    for (const t of tips) for (let i = 0; i < 11; i++) leaves.push({ p: [t.x + range(-.42, .42), t.y + range(-.3, .4), t.z + range(-.42, .42)], r: [range(0, 6), range(0, 6), range(0, 6)], s: range(.17, .3), c: pick(S.leaf) });
    instances(leafGeo, leafMat, leaves);
  }
}
yardTree(8.3, -2.2, 1.12); yardTree(-9.6, -3.4, 1);

const houseStart = scene.children.length;
/* ------------------------------------------------------------------- house */
const red = mat(color('house', 0xa63c34), { siding: true, snow: 0 }), white = mat(0xf3ece0), whiteIn = mat(0xf3ece0, { snow: 0 }), stone = mat(0x8c8580, { snow: .6 }), wood = mat(0x9b7552), green = mat(color('door', 0x235240), { snow: 0, roughness: .5 });
const glowPane = new THREE.MeshBasicMaterial({ color: C(0xffc36b).lerp(C(0x9cb3bd), 1 - Math.min(1, S.glow + .25)) });
const RIDGE = 5.2, A = Math.atan2(2.2, 2.5);

const gable = new THREE.Shape([[-2.5, .3], [2.5, .3], [2.5, 3], [0, RIDGE], [-2.5, 3]].map(p => new THREE.Vector2(...p)));
add(new THREE.ExtrudeGeometry(gable, { depth: 8, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-4, 0, 0), red);
box(8.1, .42, 5.1, stone, 0, .16, 0); box(3.92, .42, 2.1, stone, -1.9, .16, 3.5);
{ // Fieldstone foundation
  const st = [], wall = (a, b, fixed, alongX) => { for (const y of [.05, .19, .32]) for (let u = a; u < b;) { const w = range(.16, .36), m = Math.min(b, u + w), c = (u + m) / 2, h = .07 + range(-.006, .008); st.push({ p: alongX ? [c, y, fixed] : [fixed, y, c], s: alongX ? [(m - u) / 2 - .008, h, .07] : [.07, h, (m - u) / 2 - .008], c: pick([0x8f8881, 0xa39a8e, 0x767270, 0xb0a698, 0x86796c]) }); u = m; } };
  wall(-3.9, .1, 4.55, true); wall(2.6, 4.5, .06, false); wall(2.6, 4.5, -3.86, false); wall(-2.6, 2.6, 4.06, false); wall(-4.1, -3.9, 2.55, true);
  instances(pebble, mat(0xffffff, { snow: .5 }), st);
}

// Front room, with a real opening for the family's window.
const WX = -1.9, WZ = 4.5, wingRidge = 3 + 1.9 * Math.tan(A);
const front = new THREE.Shape([[-1.9, .3], [1.9, .3], [1.9, 3], [0, wingRidge], [-1.9, 3]].map(p => new THREE.Vector2(...p)));
front.holes.push(new THREE.Path([[-1.5, .92], [-1.5, 2.72], [1.5, 2.72], [1.5, .92]].map(p => new THREE.Vector2(...p))));
add(new THREE.ExtrudeGeometry(front, { depth: .16, bevelEnabled: false }), red, WX, 0, WZ - .16);
for (const s of [-1, 1]) box(.14, 2.7, 2, red, WX + s * 1.83, 1.65, 3.5);

function shingle(g, w, len) {
  const list = [], rows = Math.ceil(len / .24), cols = Math.ceil(w / .26), v = V(0, 0, 0), q = new THREE.Quaternion();
  g.updateWorldMatrix(true, false); g.getWorldQuaternion(q); q.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .06));
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const xx = Math.min(w / 2 - .12, Math.max(-w / 2 + .12, -w / 2 + (c + (r % 2 ? .5 : 0)) * .26 + .1));
    v.set(xx, .095 + range(0, .012), Math.min(len - .11, r * .24 + .13)); g.localToWorld(v);
    list.push({ p: v.toArray(), q, s: [.25, .035, .3 + range(-.02, .02)], c: pick([0x59606b, 0x636a76, 0x4f5661, 0x6d727c, 0x5d5c62]) });
  }
  instances(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { snow: 0 }), list);
}
function roof(cx, cy, cz, w, len, spin) {
  const turn = group(cx, cy, cz); turn.rotation.y = spin; const g = group(0, .06, 0, turn); g.rotation.x = A;
  box(w, .14, len, whiteIn, 0, 0, len / 2, g);
  turn.updateMatrixWorld(true);
  shingle(g, w, len);
  if (winter) {
    add(snowPillow(w - .1, len - .06, .32), snowMat, 0, .1, len / 2 - .03, g);
    const v = V(0, 0, 0), ice = []; for (let x = -w / 2 + .1; x < w / 2; x += range(.05, .3)) { v.set(x, -.04, len - .02); g.localToWorld(v); if (v.x > -3.8 && v.x < 0 && v.z > 2.5 && v.z < 3.2) continue; const l = range(.06, .2) + (fbm(x * 1.7, w) > .5 ? range(.05, .3) : 0); ice.push({ p: [v.x, v.y - l / 2, v.z], s: [.9 + l, l, .9 + l], r: [Math.PI, 0, 0] }); }
    instances(new THREE.ConeGeometry(.028, 1, 7), new THREE.MeshStandardMaterial({ color: 0xdcebff, roughness: .1, transparent: true, opacity: .8 }), ice, false);
  }
  return g;
}
const L = 2.92 / Math.cos(A), LW = 2.25 / Math.cos(A);
roof(0, RIDGE, 0, 8.8, L, 0); roof(0, RIDGE, 0, 8.8, L, Math.PI);
roof(WX, wingRidge, 2.65, 4.5, LW, Math.PI / 2); roof(WX, wingRidge, 2.65, 4.5, LW, -Math.PI / 2);
if (winter) { const r = new THREE.CapsuleGeometry(.2, 8.6, 6, 40).rotateZ(Math.PI / 2); add(r, snowMat, 0, RIDGE + .2, 0); add(new THREE.CapsuleGeometry(.19, 4.2, 6, 24).rotateX(Math.PI / 2), snowMat, WX, wingRidge + .2, 2.7); }
else { box(8.8, .1, .3, mat(0x4f5661), 0, RIDGE + .17, 0); box(.3, .1, 4.5, mat(0x4f5661), WX, wingRidge + .17, 2.65); }
for (const s of [-1, 1]) { const b = box(.14, .24, LW, white, WX, 0, 0); b.geometry = new THREE.BoxGeometry(LW, .22, .1); b.position.set(WX + s * 2.25 / 2, wingRidge - 1.125 * Math.tan(A) - .02, 4.9); b.rotation.z = -s * A; }
// Corner boards
for (const [x, z] of [[-3.8, 4.5], [0, 4.5], [4, 2.5], [4, -2.5], [-4, 2.5]]) box(.16, 2.72, .16, whiteIn, x, 1.66, z);

// Rake boards on the big gable, gutters and downspouts
for (const e of [-1, 1]) for (const s of [-1, 1]) { const b = box(.1, .22, L, white, e * 4.38, RIDGE - 1.46 * Math.tan(A) - .05, s * 1.46); b.rotation.x = s * A; }
const tin = mat(0xe9e3d8, { metalness: .15, roughness: .45, snow: 0 });
const pipe = (pts) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .15), 30, .04, 8), tin);
pipe([[4.13, 2.5, 2.85], [4.13, 2.38, 2.8], [4.13, 2.2, 2.6], [4.13, 1.2, 2.6], [4.13, .22, 2.6], [4.2, .12, 2.75]]);
pipe([[.2, 2.5, 4.5], [.14, 2.36, 4.55], [.12, 2.2, 4.6], [.12, 1.2, 4.6], [.12, .25, 4.6], [.17, .12, 4.75]]);
{ // Scalloped shingles in the front gable, under a band of dentils
  const sc = []; let row = 0;
  for (let y = 3.16; y < wingRidge - .18; y += .125, row++) { const lim = (wingRidge - y) / Math.tan(A) - .1; for (let x = -Math.floor(lim / .17) * .17 - (row % 2 ? .085 : 0); x <= lim; x += .17) if (Math.abs(x) <= lim) sc.push({ p: [WX + x, y, WZ + .025], r: [-.14, 0, 0], c: pick([0xb5473d, 0xa93f36, 0xbf5247, 0xae443b]) }); }
  instances(new THREE.CylinderGeometry(.093, .093, .022, 18).rotateX(Math.PI / 2), mat(0xffffff, { snow: 0 }), sc);
  box(3.84, .1, .12, white, WX, 3.09, WZ + .05); box(3.7, .05, .07, whiteIn, WX, 2.99, WZ + .03);
  const d = []; for (let x = -1.76; x < 1.8; x += .11) d.push({ p: [WX + x, 3.015, WZ + .07], s: [.06, .055, .06] }); instances(new THREE.BoxGeometry(1, 1, 1), whiteIn, d);
  // Peak ornament
  const py = wingRidge - .52; box(1.02, .08, .07, white, WX, py, 4.93); box(.08, .62, .08, whiteIn, WX, py + .16, 4.93); add(lathe([[0, -.2], [.035, -.15], [.02, -.1], [.05, -.04], [.05, 0], [0, 0]]), whiteIn, WX, py - .04, 4.93);
  for (const s of [-1, 1]) { const a = add(new THREE.TorusGeometry(.26, .025, 8, 16, Math.PI / 2), whiteIn, WX + s * .3, py + .02, 4.93); a.rotation.z = s > 0 ? Math.PI / 2 : 0; }
}

// The family's window: a wide clear pane with small panes above.
const winG = group(WX, 0, WZ + .02);
box(3.36, .16, .3, white, 0, .86, .06, winG); box(3.3, .16, .16, white, 0, 2.78, .02, winG);
for (const x of [-1.56, 1.56]) box(.15, 1.96, .16, whiteIn, x, 1.82, .02, winG);
box(3, .06, .08, whiteIn, 0, 2.45, -.04, winG); for (const x of [-.9, -.3, .3, .9]) box(.04, .27, .06, whiteIn, x, 2.58, -.04, winG);
for (const x of [-1.45, -.5, .5, 1.45]) { box(.09, .2, .16, whiteIn, x, .7, .1, winG); add(new THREE.SphereGeometry(.05, 12, 8), whiteIn, x, .6, .1, winG); }
box(3.5, .05, .24, white, 0, 2.87, .06, winG); for (const x of [-1.56, 1.56]) { box(.09, 1.7, .05, whiteIn, x, 1.78, .11, winG); box(.2, .1, .2, whiteIn, x, 2.66, .05, winG); }
const glass = add(new THREE.PlaneGeometry(3, 1.8), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .05, roughness: .05, depthWrite: false }), 0, 1.82, -.08, winG); glass.castShadow = false;
if (winter) {
  add(snowPillow(3.44, .32, .14), snowMat, 0, .93, .1, winG);
  add(snowPillow(3.4, .22, .1), snowMat, 0, 2.85, .06, winG);
}
// Room behind it
const paper = canvasTex(256, 256, x => { x.fillStyle = '#e6bd88'; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { x.fillStyle = '#dcae75'; x.fillRect(i * 64, 0, 30, 256); for (let j = 0; j < 4; j++) { x.fillStyle = '#b9784a'; const u = i * 64 + 47, v = j * 64 + (i % 2 ? 48 : 16); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(u + 5 * Math.cos(k * 1.257), v + 5 * Math.sin(k * 1.257), 3.2, 0, 7); x.fill(); } x.fillStyle = '#f7dfae'; x.beginPath(); x.arc(u, v, 2.6, 0, 7); x.fill(); } } });
paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(3.4, 2.6);
const wallIn = new THREE.MeshStandardMaterial({ map: paper, roughness: .95 });
const room = group(WX, 0, 0);
box(3.6, .1, 1.75, mat(0x8a5a38, { snow: 0 }), 0, .73, 3.43, room); box(3.6, 2.7, .05, wallIn, 0, 1.7, 2.56, room);
for (const s of [-1, 1]) box(.04, 2.7, 1.75, wallIn, s * 1.74, 1.7, 3.43, room);
box(3.6, .05, 1.75, whiteIn, 0, 2.95, 3.43, room);
const cloth = mat(winter ? 0xb8453d : 0xf0dfc2, { snow: 0, side: THREE.DoubleSide });
for (const s of [-1, 1]) {
  const g = new THREE.PlaneGeometry(.3, 1.86, 24, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, .045 * Math.sin(p.getX(i) * 62)); g.computeVertexNormals();
  add(g, cloth, s * 1.38, 1.8, 4.2, room);
}
{ // Paneling, pictures, a shelf of books and a hanging lamp
  const cream = plain(0xf4e8d2), oak = plain(0x6b4329, .6);
  box(3.5, .85, .04, cream, 0, .87, 2.6, room); box(3.5, .06, .08, cream, 0, 1.31, 2.62, room); box(3.5, .42, .5, cream, 0, 2.75, 2.8, room); box(3.5, .05, .54, cream, 0, 2.55, 2.8, room);
  for (const [x, y, w, h, c] of [[-.02, 2.32, .34, .26, 0x8fb7bd], [1.12, 2.28, .4, .3, 0xc78a5a]]) { box(w + .1, h + .1, .04, oak, x, y, 2.61, room); box(w, h, .03, cream, x, y, 2.625, room); box(w * .72, h * .68, .03, plain(c), x, y, 2.635, room); }
  box(.62, .04, .2, oak, 1.15, 1.86, 2.68, room); let bx = .88; while (bx < 1.4) { const w = range(.03, .055), h = range(.15, .22); box(w, h, .13, plain(pick([0xa33b36, 0x2f5d4a, 0x3f6fa3, 0xd8a43c, 0x7a4a68])), bx, 1.88 + h / 2, 2.68, room); bx += w + .004; }
  box(.012, .22, .012, oak, .1, 2.82, 3.3, room); add(new THREE.CylinderGeometry(.06, .2, .16, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xffdc9c, side: THREE.DoubleSide }), .1, 2.66, 3.3, room);
}
const lamp = new THREE.PointLight(0xffb867, 9 * (.55 + S.glow * .6), 9, 1.6); lamp.position.set(WX + .1, 2.62, 3.95); scene.add(lamp);
const fill = new THREE.PointLight(0xffd6a0, 1.1, 4, 1.6); fill.position.set(WX + .2, 1.75, 5.3); scene.add(fill);

const F = .78;
/* ---------------------------------------------------- porch, door, windows */
box(4.06, .26, 1.66, mat(0x7d5a40), 2.05, .2, 3.36);
{ const bd = []; for (let x = .1; x < 4.05; x += .145) bd.push({ p: [x, .35, 3.39], s: [.137, .045, 1.78], c: pick([0xa67f58, 0x9b7552, 0xb0885f, 0x926c4a]) }); instances(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { snow: .55 }), bd);
  const lat = []; for (let x = .2; x < 4.05; x += .1) lat.push({ p: [x, .16, 4.21], s: [.035, .26, .03] }); instances(new THREE.BoxGeometry(1, 1, 1), whiteIn, lat); }
for (const [y, z] of [[.21, 4.42], [.07, 4.72]]) { box(1.62, .05, .36, wood, 1.55, y, z); box(1.54, .13, .3, whiteIn, 1.55, y - .08, z - .02); }
const post = lathe([[.075, 0], [.075, .5], [.05, .54], [.07, .58], [.045, .64], [.06, .9], [.062, 1.2], [.045, 1.42], [.07, 1.48], [.05, 1.52], [.075, 1.56], [.075, 1.98]], 20);
const porchPosts = [.25, 2.75, 3.98];
for (const x of porchPosts) {
  add(post, white, x, .38, 4.12); box(.2, .14, .2, white, x, .44, 4.12); box(.17, .3, .17, whiteIn, x, .62, 4.12); box(.22, .07, .22, white, x, 2.36, 4.12);
  for (const s of [-1, 1]) { if ((s < 0 && x < 1) || (s > 0 && x > 3.5)) continue; const b = add(new THREE.TorusGeometry(.3, .028, 8, 18, Math.PI / 2), whiteIn, x + s * .37, 2.0, 4.12); b.rotation.z = s > 0 ? Math.PI / 2 : 0; add(new THREE.SphereGeometry(.045, 10, 8), whiteIn, x + s * .16, 2.22, 4.12); }
}
box(4.1, .16, .14, white, 2.08, 2.46, 4.12); box(4.2, .05, .2, white, 2.1, 2.54, 4.13);
const pr = group(2.1, 2.86, 2.72); pr.rotation.x = .27; box(4.4, .1, 1.72, whiteIn, 0, 0, .84, pr); shingle(pr, 4.42, 1.76);
if (winter) add(snowPillow(4.36, 1.74, .27), snowMat, 0, .09, .85, pr);
{ // Railings: front right and side
  const bal = lathe([[.018, 0], [.018, .1], [.03, .2], [.034, .28], [.016, .38], [.022, .46], [.016, .54], [.018, .68]], 10), bs = [];
  for (let x = 2.89; x < 3.9; x += .125) bs.push({ p: [x, .48, 4.12] }); for (let z = 2.7; z < 4.05; z += .125) bs.push({ p: [3.98, .48, z] });
  instances(bal, white, bs); box(1.16, .06, .11, white, 3.36, 1.19, 4.12); box(1.16, .05, .07, whiteIn, 3.36, .47, 4.12); box(.11, .06, 1.5, white, 3.98, 1.19, 3.36); box(.07, .05, 1.5, whiteIn, 3.98, .47, 3.36);
}
// Lit panes seen from outside: curtains, warm light, a hint of the room
const lit = Math.min(1, S.glow + .3), paneTex = canvasTex(256, 340, x => {
  const g = x.createRadialGradient(128, 190, 10, 128, 170, 230); g.addColorStop(0, '#fff0c0'); g.addColorStop(.45, '#ffcf7a'); g.addColorStop(1, '#c97b35'); x.fillStyle = g; x.fillRect(0, 0, 256, 340);
  x.fillStyle = 'rgba(120,62,28,.35)'; x.fillRect(150, 60, 50, 40); x.fillRect(92, 230, 90, 110); x.fillRect(120, 200, 34, 40);
  for (const s of [0, 1]) for (let i = 0; i < 9; i++) { x.fillStyle = i % 2 ? '#fff3dc' : '#e5c79b'; x.beginPath(); const u = i * 9; const X = v => s ? 256 - v : v; x.moveTo(X(u), 0); x.lineTo(X(u + 9), 0); x.quadraticCurveTo(X((u + 9) * 1.02), 180, X((u + 9) * .42), 235); x.lineTo(X((u + 9) * .62), 340); x.lineTo(X(u * .62), 340); x.lineTo(X(u * .42), 235); x.quadraticCurveTo(X(u * 1.02), 180, X(u), 0); x.fill(); }
  x.fillStyle = '#f8e6c6'; for (let i = 0; i < 9; i++) { x.beginPath(); x.arc(i * 32, 22, 19, 0, 7); x.fill(); } x.fillRect(0, 0, 256, 24);
});
const paneMat = new THREE.MeshBasicMaterial({ map: paneTex, color: C(0xaebcc4).lerp(C(0xffffff), lit) });
// Front door
box(1.86, 2.36, .08, whiteIn, 1.55, 1.52, 2.53); box(2, .1, .18, white, 1.55, 2.74, 2.57); box(1.92, .06, .12, whiteIn, 1.55, 2.66, 2.56);
box(1.02, 2.06, .1, green, 1.55, 1.4, 2.57); box(1.12, .05, .2, plain(0x6b4b34), 1.55, .39, 2.66);
const greenLt = mat(edits.door ? C(edits.door).lerp(C(0xffffff), .1) : 0x2d6650, { snow: 0, roughness: .4 }), greenDk = mat(edits.door ? C(edits.door).multiplyScalar(.5) : 0x173a2c, { snow: 0, roughness: .5 });
for (const [y, h] of [[.84, .6], [1.52, .56]]) for (const x of [-.235, .235]) { box(.38, h, .02, greenDk, 1.55 + x, y, 2.62); box(.31, h - .07, .035, greenLt, 1.55 + x, y, 2.625); box(.23, h - .16, .05, green, 1.55 + x, y, 2.625); }
{ const arch = new THREE.Shape(); arch.moveTo(-.4, 0); arch.lineTo(.4, 0); arch.absarc(0, 0, .4, 0, Math.PI); add(new THREE.ExtrudeGeometry(arch, { depth: .025, bevelEnabled: false }), greenDk, 1.55, 1.92, 2.61); const a2 = new THREE.Shape(); a2.absarc(0, 0, .34, 0, Math.PI); a2.lineTo(-.34, 0); add(new THREE.ShapeGeometry(a2, 24), glowPane, 1.55, 1.95, 2.65); for (const a of [.52, 1.05, 1.57, 2.09, 2.62]) { const b = box(.34, .02, .02, greenLt, 1.55 + Math.cos(a) * .17, 1.95 + Math.sin(a) * .17, 2.655); b.rotation.z = a; } }
for (const s of [-1, 1]) { box(.2, 1.5, .03, paneMat, 1.55 + s * .7, 1.62, 2.58); for (const y of [1.25, 1.62, 2]) box(.2, .025, .03, whiteIn, 1.55 + s * .7, y, 2.6); box(.22, .5, .04, whiteIn, 1.55 + s * .7, .62, 2.58); }
box(.9, .13, .012, brass, 1.55, .5, 2.625); box(.06, .24, .02, brass, 1.97, 1.3, 2.63); add(new THREE.SphereGeometry(.045, 16, 12), brass, 1.97, 1.33, 2.69); box(.2, .05, .02, brass, 1.55, 1.18, 2.645);
box(.95, .025, .5, plain(0x7a5a3a, 1), 1.55, .385, 3.05); box(.83, .027, .38, plain(0x9c3a33, 1), 1.55, .386, 3.05);
// House number and porch lanterns
box(.3, .17, .03, plain(0x22302b), .42, 1.36, 2.53); add(new THREE.PlaneGeometry(.26, .13), new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, x => { x.fillStyle = '#22302b'; x.fillRect(0, 0, 128, 64); x.fillStyle = '#f0cf8a'; x.font = 'bold 54px Georgia'; x.textAlign = 'center'; x.fillText('25', 64, 51); }) }), .42, 1.36, 2.55);
const blackIron = plain(0x23272b, .45);
for (const x of [.42]) { box(.09, .2, .03, blackIron, x, 1.86, 2.53); box(.025, .025, .16, blackIron, x, 1.95, 2.6); add(new THREE.CylinderGeometry(.075, .05, .2, 6), new THREE.MeshBasicMaterial({ color: S.glow > .5 ? 0xffd48c : 0xf4ead2 }), x, 1.8, 2.68); add(new THREE.ConeGeometry(.11, .1, 6), blackIron, x, 1.95, 2.68); add(new THREE.CylinderGeometry(.055, .04, .03, 6), blackIron, x, 1.69, 2.68); if (S.glow > .5) glow(x, 1.8, 2.74, 0xffb55c, .9); }
{ const l = new THREE.PointLight(0xffc27a, S.glow > .5 ? 3 : .8, 5, 1.6); l.position.set(1.5, 2.2, 3.5); scene.add(l); }
{ // Firewood, stacked by the door
  const logs = [], ends = []; for (let r = 0; r < 5; r++) for (let i = 0; i < 5 - (r % 2); i++) { const x = .2 + i * .125 + (r % 2 ? .062 : 0), y = .44 + r * .108, q = range(.05, .062); logs.push({ p: [x, y, 2.86], s: [q, .5, q], r: [Math.PI / 2, 0, 0], c: pick([0x6d4c36, 0x7b573d, 0x5d402d]) }); ends.push({ p: [x, y, 3.112], s: [q * .86, .006, q * .86], r: [Math.PI / 2, 0, 0], c: pick([0xe0b884, 0xd3a670, 0xe9c79a]) }); }
  instances(new THREE.CylinderGeometry(1, 1, 1, 12), mat(0xffffff, { snow: 0 }), logs); instances(new THREE.CylinderGeometry(1, 1, 1, 14), plain(0xffffff), ends);
}
{ // Bench with cushion under the side window
  const b = group(3.22, .37, 2.86); for (const z of [-.13, 0, .13]) box(.92, .03, .11, wood, 0, .4, z, b); for (const y of [.58, .7, .82]) box(.92, .08, .025, wood, 0, y, -.19, b); for (const x of [-.42, .42]) { box(.05, .86, .05, wood, x, .43, -.19, b); box(.05, .58, .05, wood, x, .29, .17, b); box(.05, .04, .42, wood, x, .58, 0, b); }
  add(pebble, plain(0xb8453d), -.2, .55, -.05, b).scale.set(.15, .13, .05); add(pebble, plain(0xf0e2c4), .12, .54, -.04, b).scale.set(.14, .12, .05);
}
// Potted evergreens either side of the steps
const potGeo = lathe([[0, 0], [.1, 0], [.15, .22], [.17, .23], [.17, .28], [.14, .28], [.13, .25], [0, .25]], 22), topiary = [];
for (const x of [.56, 2.46]) { add(potGeo, plain(0xa8583a), x, .37, 3.95); for (const [y, R] of [[.8, .19], [1.14, .13]]) { add(new THREE.SphereGeometry(R * .8, 16, 12), plain(0x1d4a31), x, y, 3.95); for (let i = 0; i < 90; i++) { const d = V(range(-1, 1), range(-1, 1), range(-1, 1)).normalize(); sprig(V(x, y, 3.95).addScaledVector(d, R * .75), d, .1); if (christmas && i % 9 === 0) bulb(x + d.x * R * 1.1, y + d.y * R * 1.1, 3.95 + d.z * R * 1.1, i, .018); } } if (winter) add(snowPillow(.22, .22, .09), snowMat, x, 1.24, 3.95); }

function smallWindow(x, y, z, w, h, ry = 0) {
  const g = group(x, y, z); g.rotation.y = ry;
  box(w + .2, h + .2, .07, whiteIn, 0, 0, 0, g); box(w, h, .04, paneMat, 0, 0, .02, g);
  for (const s of [-1, 1]) box(.09, h + .16, .05, whiteIn, s * (w / 2 + .055), 0, .055, g);
  box(w + .24, .11, .08, whiteIn, 0, h / 2 + .07, .05, g); box(w + .36, .05, .15, white, 0, h / 2 + .15, .07, g);
  box(w, .05, .05, whiteIn, 0, .02, .06, g); for (const s of [-1, 1]) box(.028, h, .035, whiteIn, s * w / 6, 0, .05, g); for (const yy of [-h / 4, h / 4]) box(w, .025, .035, whiteIn, 0, yy, .05, g);
  box(w + .34, .07, .18, white, 0, -h / 2 - .1, .07, g); for (const s of [-1, 1]) box(.06, .12, .1, whiteIn, s * (w / 2 - .05), -h / 2 - .19, .05, g);
  g.updateMatrixWorld(true);
  const slats = [], q = new THREE.Quaternion(), v = V(0, 0, 0); g.getWorldQuaternion(q); const tilt = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), .5));
  for (const s of [-1, 1]) { const sx = s * (w / 2 + .25); for (const e of [-1, 1]) box(.04, h + .1, .05, green, sx + e * .12, 0, .05, g); for (const yy of [-h / 2 - .03, 0, h / 2 + .03]) box(.26, .055, .05, green, sx, yy, .05, g); box(.24, h, .01, greenDk, sx, 0, .03, g); for (let yy = -h / 2 + .05; yy < h / 2 - .02; yy += .06) { v.set(sx, yy, .055); g.localToWorld(v); slats.push({ p: v.toArray(), q: tilt, s: [.2, .012, .05] }); } }
  instances(new THREE.BoxGeometry(1, 1, 1), greenLt, slats);
  if (winter) { add(snowPillow(w + .36, .2, .1), snowMat, 0, -h / 2 - .07, .09, g); add(snowPillow(w + .36, .16, .07), snowMat, 0, h / 2 + .17, .07, g); }
  if (christmas) { // a candle on the sill
    add(new THREE.CylinderGeometry(.022, .022, .2, 10), plain(0xfff6e2), 0, -h / 2 + .1, .1, g); add(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), 0, -h / 2 + .235, .1, g).scale.y = 1.8;
    v.set(0, -h / 2 + .24, .16); g.localToWorld(v); glow(v.x, v.y, v.z, 0xffb347, .42);
  }
}
smallWindow(3.2, 1.62, 2.54, .9, 1.2); smallWindow(4.03, 1.7, 1, .9, 1.2, Math.PI / 2); smallWindow(4.03, 1.7, -1.1, .9, 1.2, Math.PI / 2); smallWindow(4.03, 3.7, 0, .7, .8, Math.PI / 2);
add(new THREE.CylinderGeometry(.36, .36, .08, 32).rotateX(Math.PI / 2), whiteIn, WX, 3.66, WZ + .02); add(new THREE.CylinderGeometry(.27, .27, .04, 32).rotateX(Math.PI / 2), glowPane, WX, 3.66, WZ + .06);
box(.54, .035, .04, whiteIn, WX, 3.66, WZ + .09); box(.035, .54, .04, whiteIn, WX, 3.66, WZ + .09);

// Chimney, laid brick by brick
const CH = [2.6, 6.55, -.5];
box(.8, 2.7, .68, plain(0xb3a598, 1), CH[0], 5.1, CH[2]);
{ const br = []; let row = 0;
  for (let y = 3.9; y < 6.42; y += .082, row++) { const out = y > 6.34 ? .03 : y > 6.25 ? .07 : y > 6.17 ? .035 : 0, W = .43 + out, D = .37 + out;
    for (const s of [-1, 1]) { const o = row % 2 ? .1 : 0; for (let x = -W; x < W - .02;) { const e = Math.min(W, x + (x === -W && o ? .1 : .2)); br.push([(x + e) / 2, y, s * (D - .04), e - x - .014, .07, .09]); x = e; } for (let z = -D + .09; z < D - .1;) { const e = Math.min(D - .09, z + (z === -D + .09 && !o ? .1 : .2)); br.push([s * (W - .04), y, (z + e) / 2, .09, .07, e - z - .014]); z = e; } } }
  instances(new THREE.BoxGeometry(1, 1, 1), mat(0xffffff, { snow: .4 }), br.map(([x, y, z, a, b, c]) => ({ p: [CH[0] + x + range(-.004, .004), y, CH[2] + z + range(-.004, .004)], s: [a, b, c], c: pick([0x9a4433, 0xa84e3a, 0x8b3b2d, 0xb35c45, 0x7c352b, 0xa3553f]) })));
}
box(1.04, .1, .92, stone, CH[0], 6.47, CH[2]); { const fl = box(.98, .04, .3, plain(0x5b6470, .4), CH[0], 4.72, .02); fl.rotation.x = A; }
add(lathe([[.0, 0], [.2, 0], [.2, .05], [.15, .09], [.14, .32], [.18, .35], [.18, .4], [.13, .4], [.12, .1]], 20), plain(0xb0623f), CH[0], 6.5, CH[2]);
if (winter) { for (const s of [-1, 1]) add(snowPillow(.34, .94, .15), snowMat, CH[0] + s * .36, 6.57, CH[2]); add(snowPillow(1.05, .5, .2), snowMat, CH[0], 4.78, .06).rotation.x = .5; }

/* -------------------------------------------------------------------- yard */
const fenceBits = [], capBits = [];
for (const s of [-1, 1]) for (let i = 0; i < 30; i++) {
  const x = s > 0 ? pathX(9) + 1 + i * .26 : pathX(9) - 1 - i * .26, y = height(x, 9), post = i % 8 === 0;
  fenceBits.push({ p: [x, y + (post ? .45 : .4), 9], s: post ? [.13, 1, .13] : [.1, .78, .035] });
  if (i < 29) for (const h of [.28, .62]) fenceBits.push({ p: [x + s * .13, y + h, 8.97], s: [.27, .07, .035] });
  if (post) capBits.push({ p: [x, y + .97, 9], s: [.13, winter ? .13 : .06, .13] });
}
instances(new THREE.BoxGeometry(1, 1, 1), white, fenceBits); instances(new THREE.SphereGeometry(1, 14, 10), winter ? snowMat : white, capBits);

const bushGeo = ball(1, 9); { const p = bushGeo.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .22 * (noise(p.getX(i) * 6 + 4, p.getY(i) * 6 + p.getZ(i) * 5) - .5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } bushGeo.computeVertexNormals(); }
const bushes = [[-3.5, 5.05, .46], [-2.7, 5.1, .4], [-1.9, 5.12, .42], [-1.1, 5.1, .4], [-.35, 5.05, .45], [4.7, 2.6, .6], [4.8, 1.2, .5], [4.8, -.4, .55]];
instances(bushGeo, mat(winter ? 0x2c4f3b : season === 'autumn' ? 0x7f7a37 : 0x4a8a41), bushes.map(([x, z, r]) => ({ p: [x, r * .55, z], s: [r * 1.05, r * .85, r] })));

// Lamp post by the path
const lp = group(pathX(7.6) + 2.1, height(4.4, 7.6), 7.6), iron = mat(0x262b30, { metalness: .4, roughness: .5 });
add(new THREE.CylinderGeometry(.035, .055, 2, 10), iron, 0, 1, 0, lp); add(new THREE.CylinderGeometry(.15, .09, .3, 6), new THREE.MeshBasicMaterial({ color: S.glow > .5 ? 0xffd28a : 0xf6ecd8 }), 0, 2.16, 0, lp); add(new THREE.ConeGeometry(.21, .17, 6), iron, 0, 2.39, 0, lp);
if (winter) add(new THREE.SphereGeometry(.17, 14, 8, 0, 6.3, 0, 1.5), snowMat, 0, 2.38, 0, lp);
if (S.glow > .5) { const l = new THREE.PointLight(0xffb765, 5, 7, 1.7); l.position.set(0, 2.1, .25); lp.add(l); }

if (S.glow > .5) { lp.updateMatrixWorld(); glow(lp.position.x, lp.position.y + 2.16, 7.7, 0xffb55c, 1.5); }

if (christmas) {
  let n = 0; const run = (a, b, step = .3) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = Math.round(d / step); for (let i = 0; i <= m; i++) { const t = i / m; bulb(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - .04 * Math.abs(Math.sin(i * 1.05)), a[2] + (b[2] - a[2]) * t, n++); } };
  const ey = wingRidge - 2.2 * Math.tan(A) - .1; run([WX - 2.2, ey, 4.99], [WX, wingRidge - .12, 4.99]); run([WX + .2, wingRidge - .3, 4.99], [WX + 2.2, ey, 4.99]); run([-.05, 2.36, 4.46], [4.25, 2.36, 4.46]);
  // Wreath
  for (let i = 0; i < 150; i++) { const a = i / 150 * 6.283, t = V(-Math.sin(a), Math.cos(a), 0), d = V(range(-1, 1), range(-1, 1), range(0, 1)); sprig(V(1.55 + Math.cos(a) * .23, 1.62 + Math.sin(a) * .23, 2.7), t.add(d.multiplyScalar(.9)), range(.1, .15)); if (i % 6 === 0) berries.push({ p: [1.55 + Math.cos(a + .1) * .23 + range(-.04, .04), 1.62 + Math.sin(a + .1) * .23 + range(-.04, .04), 2.79], s: .02, c: i % 12 ? 0xd3282c : 0xe8b84a }); }
  bow(1.55, 1.4, 2.82, .13);
  // Garlands: porch, railing and around the family's window
  garland(swag([.3, 2.3, 4.2], [2.7, 2.3, 4.2], .2)); garland(swag([2.8, 2.3, 4.2], [3.95, 2.3, 4.2], .14)); garland(swag([2.8, 1.18, 4.2], [3.95, 1.18, 4.2], .1), .15);
  for (const x of porchPosts) bow(x, 2.3, 4.27, .13);
  garland(swag([WX - 1.55, 2.84, 4.74], [WX, 2.84, 4.74], .14)); garland(swag([WX, 2.84, 4.74], [WX + 1.55, 2.84, 4.74], .14));
  garland([V(WX - 1.58, 2.8, 4.68), V(WX - 1.6, 2.2, 4.68), V(WX - 1.58, 1.62, 4.68)], .14, false); garland([V(WX + 1.58, 2.8, 4.68), V(WX + 1.6, 2.2, 4.68), V(WX + 1.58, 1.62, 4.68)], .14, false);
  for (const x of [-1.57, 0, 1.57]) bow(WX + x, 2.84, 4.85, .15);

  // A Christmas tree grown bough by bough
  const lumps = [], balls = [], caps = [];
  const ORN = [0xc8202a, 0xe0a93a, 0x2b62b8, 0xd8dde6, 0xb8336a, 0x1f8a5a];
  function christmasTree(ox, oy, oz, H, R, layers, dense, outdoor) {
    const k = H / 4.6, rad = f => R * (1 - f) ** .88 + .05 * k, tips = [];
    add(new THREE.CylinderGeometry(.03 * k, .13 * k, H * .96, 10), plain(0x5b3f2c), ox, oy + H * .48, oz);
    add(new THREE.ConeGeometry(R * .55, H * .8, 20), plain(0x12331f, 1), ox, oy + H * .53, oz);
    for (let l = 0; l < layers; l++) {
      const f = l / layers, y = H * (.12 + f * .84), n = Math.max(5, Math.round(rad(f) / k * dense)), off = l * 1.1;
      for (let b = 0; b < n; b++) {
        const a = off + b / n * 6.283 + range(-.12, .12), len = rad(f) * range(.86, 1.1), o = V(Math.cos(a), 0, Math.sin(a)), side = V(-o.z, 0, o.x), rise = .1 * k + f * .5 * len, droop = (.42 - f * .2) * len;
        const at = t => V(ox, oy + y + rise * t - droop * t * t, oz).addScaledVector(o, len * t), step = .15 * k / len;
        for (let t = Math.max(.25, 1 - 5.2 * step); t < 1.001; t += step) {
          const p = at(t), d = o.clone().add(V(0, rise / len - 2 * droop / len * t + .12, 0)), sl = .27 * k * range(.85, 1.15) * (1.1 - t * .25);
          sprig(p, d, sl); for (const s of [-1, 1]) sprig(p, d.clone().addScaledVector(side, s * .85), sl * .92);
        }
        const tip = at(1); tips.push({ p: tip, f, a });
        if (outdoor && rnd() < .75) for (let m = 0; m < 3; m++) { const t = range(.5, .95), p = at(t).addScaledVector(side, range(-.09, .09)); lumps.push({ p: [p.x, p.y + .05 * k, p.z], s: [range(.05, .1), range(.025, .045), range(.045, .08)], r: [0, -a, -.25] }); }
      }
    }
    for (let i = 0; i < 14; i++) sprig(V(ox, oy + H * .93, oz), V(range(-.5, .5), 1, range(-.5, .5)), .3 * k);
    // Light string and gold beads wound around the outside
    const wind = (turns, phase, out) => Array.from({ length: Math.ceil(turns * 26) }, (_, i, ) => { const g = i / (turns * 26), a = phase + g * turns * 6.283, r = rad(g * .97) * out, sag = .05 * k * Math.sin(i * 1.3); return V(ox + Math.cos(a) * r, oy + H * (.13 + g * .8) + sag - .1 * k, oz + Math.sin(a) * r); });
    const wire = new THREE.CatmullRomCurve3(wind(8, 0, 1.06)), wl = wire.getLength(), nb = Math.round(wl / (.22 * k + .02));
    if (outdoor) add(new THREE.TubeGeometry(wire, 700, .008, 5), plain(0x143322));
    for (let i = 0; i < nb; i++) { const p = wire.getPointAt(i / nb); bulb(p.x, p.y - .03 * k, p.z, i, outdoor ? .042 : .018); }
    const beads = new THREE.CatmullRomCurve3(wind(6, 2, 1.04)), bn = Math.round(beads.getLength() / (.05 * k)); for (let i = 0; i < bn; i++) balls.push({ p: beads.getPointAt(i / bn).toArray(), s: .017 * k, c: 0xe8b84a });
    // Glass ornaments hang from the bough tips
    tips.forEach((t, i) => { if (t.f > .9 || rnd() > .6) return; const s = range(.06, .095) * k * (outdoor ? 1 : 1.2), p = [t.p.x, t.p.y - s - .05 * k, t.p.z]; balls.push({ p, s, c: pick(ORN) }); caps.push({ p: [p[0], p[1] + s * 1.05, p[2]], s: [s * .3, s * .28, s * .3] }); });
    if (outdoor) tips.filter(t => t.f < .85).forEach((t, i) => {
      if (i % 9 === 4) { const c = group(t.p.x, t.p.y - .12, t.p.z); c.rotation.y = -t.a + Math.PI / 2; c.scale.setScalar(.8); add(caneGeo, caneMat, 0, 0, .03, c); }
      else if (i % 11 === 7) bow(t.p.x, t.p.y, t.p.z, .085).rotation.y = -t.a + Math.PI / 2;
    });
    return oy + H;
  }
  const caneCurve = new THREE.CatmullRomCurve3([[0, -.16, 0], [0, 0, 0], [0, .1, 0], [.02, .16, 0], [.065, .185, 0], [.11, .16, 0], [.125, .1, 0]].map(p => V(...p)));
  const caneGeo = new THREE.TubeGeometry(caneCurve, 40, .019, 10), caneTex = canvasTex(64, 64, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#d0222a'; x.lineWidth = 20; for (const o of [-64, 0, 64]) { x.beginPath(); x.moveTo(o - 10, 74); x.lineTo(o + 74, -10); x.stroke(); } });
  caneTex.wrapS = caneTex.wrapT = THREE.RepeatWrapping; caneTex.repeat.set(7, 1); const caneMat = new THREE.MeshStandardMaterial({ map: caneTex, roughness: .3 });

  const tx = -6.7, tz = 3.6, ty = height(tx, tz), top = christmasTree(tx, ty, tz, 4.6, 1.55, 19, 13, true);
  christmasTree(WX - 1.12, F, 3.2, 1.4, .36, 11, 9, false);
  // Faceted star
  const star = (x, y, z, s) => { const pos = [], P = i => { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .42 : 1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }; for (let i = 0; i < 10; i++) { pos.push(0, 0, .3, ...P(i), ...P(i + 1), 0, 0, -.3, ...P(i + 1), ...P(i)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = add(g, new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xffa62e, emissiveIntensity: .75, roughness: .25, metalness: .3 }), x, y, z); m.scale.setScalar(s); glow(x, y, z + .1, 0xffcf6b, s * 5); };
  star(tx, top + .24, tz, .32); star(WX - 1.12, F + 1.47, 3.22, .085);
  { const l = new THREE.PointLight(0xffb070, 6, 5, 1.7); l.position.set(tx + .6, ty + 1.2, tz + 2.2); scene.add(l); }
  // Presents under the tree
  const skirt = add(new THREE.CylinderGeometry(1.15, 1.25, .05, 48), plain(0xa82a2c, 1), tx, ty + .03, tz); skirt.castShadow = false; add(new THREE.TorusGeometry(1.2, .055, 8, 60).rotateX(Math.PI / 2), plain(0xfffaf0, 1), tx, ty + .05, tz);
  const gift = (x, z, w, h, d, c, rib, ry) => { const g = group(tx + x, height(tx + x, tz + z) + .04, tz + z), pm = plain(c, .55), rm = plain(rib, .35); g.rotation.y = ry; box(w, h, d, pm, 0, h / 2, 0, g); box(w + .03, h * .2, d + .03, pm, 0, h * .9, 0, g); box(w * .16, h + .012, d + .036, rm, 0, h / 2, 0, g); box(w + .036, h + .012, d * .16, rm, 0, h / 2, 0, g); bow(0, h + .07, 0, w * .26, rib, g); };
  gift(.1, 1.45, .5, .36, .42, 0x2b5f9e, 0xf4f0e4, .25); gift(.75, 1.25, .38, .5, .38, 0xc4262b, 0xe8b84a, -.3); gift(-.6, 1.4, .44, .28, .4, 0x2f7a55, 0xc4262b, -.15); gift(1.2, .85, .42, .3, .42, 0xf0e2c4, 0x2f7a55, .5); gift(.45, 1.85, .28, .2, .28, 0xe0a93a, 0xc4262b, .7); gift(-1.05, 1.05, .34, .44, .34, 0x8a3b70, 0xf4f0e4, .3);
  const lumpGeo = ball(1, 2); lumpGeo.computeVertexNormals(); instances(lumpGeo, snowMat, lumps); const glassy = gloss(0xffffff, .12, .55); instances(new THREE.SphereGeometry(1, 16, 12), glassy, balls.filter(b => b.s > .03)); instances(new THREE.SphereGeometry(1, 6, 5), glassy, balls.filter(b => b.s <= .03), false); instances(new THREE.CylinderGeometry(1, 1, 1, 10), brass, caps);
}

/* ------------------------------------------------------- along the mountain */
const houseEnd = scene.children.length, cube = new THREE.BoxGeometry(1, 1, 1), solids = [], stops = [], perches = [];
const beamed = (x, z, ry = 0) => { const g = group(x, height(x, z), z); g.rotation.y = ry; return g; };
// Boulders: a ball cut by random planes, then roughened
const boulders = [0, 1, 2].map(() => { const g = ball(1, 11), p = g.attributes.position, cut = Array.from({ length: 13 }, () => [V(range(-1, 1), range(-.9, 1), range(-1, 1)).normalize(), range(.62, .95)]); for (let i = 0; i < p.count; i++) { const d = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(); let r = 1.12; for (const [n, k] of cut) { const q = d.dot(n); if (q > .05) r = Math.min(r, k / q); } r *= 1 + .1 * (fbm(d.x * 3 + 9, d.y * 3 + d.z * 4) - .5); p.setXYZ(i, d.x * r, d.y * r * .8, d.z * r); } g.computeVertexNormals(); return g; });
const rockMat = earth({ color: 0xffffff, rock: true });
{
  const list = [[], [], []];
  for (const [s, u, r] of [[37, -1.95, .62], [62, 1.95, .66], [92, -2, .7], [124, 2, .64]]) { const p = along(s, u), y = height(p.x, p.z); list[0].push({ p: [p.x, y + r * .18, p.z], s: [r * 1.15, r, r * 1.1], r: [0, s, 0] }); solids.push([p.x, p.z, r * 1.1]); perches.push({ s, x: p.x, z: p.z, y: y + r * .84 }); }
  for (let i = 0; i < 2600 && list[1].length < 150; i++) { const s = range(28, LEN), u = range(1.9, 13) * (rnd() < .5 ? -1 : 1), p = along(s, u), n = nearest(p.x, p.z); if (n.d < 1.9 || SITES.some(q => Math.hypot(q.x - p.x, q.z - p.z) < (q.id === 'chat' ? 5 : 2.6))) continue; const r = range(.12, .5) * (n.d > 4.5 ? range(1, 3.6) : 1), y = height(p.x, p.z); list[i % 3].push({ p: [p.x, y + r * .08, p.z], s: [r * range(.8, 1.4), r * range(.7, 1.15), r * range(.8, 1.3)], r: [range(-.25, .25), range(0, 6), range(-.25, .25)] }); if (r > .3) solids.push([p.x, p.z, r * 1.05]); }
  boulders.forEach((g, i) => instances(g, rockMat, list[i]));
}
if (winter) { // Footprints of everyone who came this way
  const prints = [], g = new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2); for (let s = 1; s < LEN; s += .37) { const side = Math.round(s / .37) % 2 ? 1 : -1, w = Math.floor(s * .8) % 3 * .28 - .28 + side * .1, p = along(s, w), a = Math.atan2(p.tx, p.tz), y = height(p.x, p.z), e = .12; prints.push({ p: [p.x, y + .014, p.z], r: [Math.atan2(y - height(p.x + p.tx * e, p.z + p.tz * e), e), a, 0], s: [.055, 1, .13] }); } instances(g, new THREE.MeshStandardMaterial({ color: 0xaebde0, roughness: 1, transparent: true, opacity: .75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), prints, false);
}
{ // Lanterns to light the way
  const iron2 = plain(0x262b30, .5); for (let s = 15; s < LEN - 6; s += 13.5) { const side = Math.round(s / 13.5) % 2 ? 1 : -1, p = along(s, side * 1.55); if (SITES.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 2.6)) continue; const g = beamed(p.x, p.z, Math.atan2(-p.tz * side, p.tx * side) * 0 + Math.atan2(p.tx, p.tz)); add(new THREE.CylinderGeometry(.04, .055, 1.5, 8), wood, 0, .72, 0, g); const arm = box(.34, .035, .035, wood, -side * .14, 1.42, 0, g); add(new THREE.CylinderGeometry(.06, .05, .15, 8), new THREE.MeshBasicMaterial({ color: S.glow > .5 ? 0xffd692 : 0xf4ead2 }), -side * .28, 1.24, 0, g); add(new THREE.ConeGeometry(.085, .08, 8), iron2, -side * .28, 1.355, 0, g); add(new THREE.CylinderGeometry(.062, .062, .025, 8), iron2, -side * .28, 1.16, 0, g); if (winter) add(new THREE.SphereGeometry(.08, 12, 8, 0, 6.3, 0, 1.5), snowMat, 0, 1.46, 0, g); g.updateMatrixWorld(); if (S.glow > .5) { const w = g.localToWorld(V(-side * .28, 1.24, 0)); glow(w.x, w.y, w.z, 0xffb55c, 1.15); } }
}
const signFont = '"Berkshire Swash", Georgia, serif';
function sign(g, text, x, y, z, w = 1.05, ry = 0) { const h = .3, t = canvasTex(512, Math.round(512 * h / w), c => { const W = c.canvas.width, H = c.canvas.height; c.fillStyle = '#6e4a2e'; c.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(${i % 2 ? '40,22,10' : '190,140,90'},.22)`; c.lineWidth = 1 + i % 3; c.beginPath(); const q = i / 26 * H; c.moveTo(0, q); c.bezierCurveTo(W * .3, q + 9 * Math.sin(i), W * .7, q - 9 * Math.cos(i), W, q); c.stroke(); } c.fillStyle = '#fff1d2'; c.font = `${H * .62}px ${signFont}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(30,12,4,.8)'; c.shadowBlur = 5; c.fillText(text, W / 2, H * .54, W * .9); }), s = group(x, y, z, g); s.rotation.y = ry; box(w, h, .05, wood, 0, 0, 0, s); const f = add(new THREE.PlaneGeometry(w - .03, h - .03), new THREE.MeshStandardMaterial({ map: t, roughness: .8 }), 0, 0, .028, s); f.castShadow = false; if (winter) add(snowPillow(w, .1, .06), snowMat, 0, h / 2, 0, s); return s; }
function stop(id, name, label, icon, build, look) { const q = SITES.find(a => a.id === id), g = beamed(q.x, q.z, q.ry), out = { id, name, label, icon, s: q.s, x: q.x, z: q.z, g }; build(g, out); g.updateMatrixWorld(true); out.at = g.localToWorld(V(...look)); solids.push([q.x, q.z, out.r ?? .5]); stops.push(out); }
const post2 = (g, x, h, z = 0) => { add(new THREE.CylinderGeometry(.05, .06, h, 10), wood, x, h / 2, z, g); if (winter) add(new THREE.SphereGeometry(.085, 12, 8, 0, 6.3, 0, 1.5), snowMat, x, h, z, g); };

stop('mail', 'Gmail', 'Open Gmail', '✉', g => { // Mailbox
  post2(g, 0, 1); const r = mat(0xa62a2e, { roughness: .45 }), b = group(0, 1.02, 0, g); box(.3, .04, .56, wood, 0, 0, 0, b); const s = new THREE.Shape(); s.moveTo(-.14, 0); s.lineTo(-.14, .16); s.absarc(0, .16, .14, Math.PI, 0, true); s.lineTo(.14, 0); add(new THREE.ExtrudeGeometry(s, { depth: .5, bevelSize: .008, bevelThickness: .008, bevelSegments: 2, curveSegments: 18 }), r, 0, .02, -.25, b); add(new THREE.TorusGeometry(.03, .008, 8, 16), brass, 0, .2, .27, b); box(.03, .2, .012, plain(0xf0c94f, .4), .165, .24, -.02, b); box(.012, .09, .13, plain(0xf0c94f, .4), .165, .32, .05, b);
  for (const [x, a] of [[-.03, .12], [.04, -.1]]) { const e = box(.2, .13, .012, plain(0xfff8ea), x, .15, .29 + a * .12, b); e.rotation.set(-.3, a, a); } if (winter) add(snowPillow(.32, .52, .09), snowMat, 0, .32, 0, b); sign(g, 'Gmail', 0, .66, .09, .62); }, [0, 1.2, .1]);
stop('list', 'To-do list', 'Open Santa’s to-do list', '✓', (g, o) => { // Notice board
  o.r = .8; for (const x of [-.72, .72]) post2(g, x, 1.95); box(1.5, .95, .06, wood, 0, 1.25, 0, g); for (const e of [-1, 1]) { const p = box(1.8, .05, .38, wood, 0, 2.02, e * .15, g); p.rotation.x = e * .5; } if (winter) add(snowPillow(1.84, .62, .16), snowMat, 0, 2.08, 0, g);
  const t = canvasTex(512, 640, c => { const q = c.createLinearGradient(0, 0, 512, 0); q.addColorStop(0, '#dcb97c'); q.addColorStop(.15, '#f4e2b6'); q.addColorStop(.85, '#f1dcaa'); q.addColorStop(1, '#d3ae70'); c.fillStyle = q; c.fillRect(0, 0, 512, 640); c.fillStyle = '#97191f'; c.font = `58px ${signFont}`; c.textAlign = 'center'; c.fillText('Santa’s list', 256, 92); c.strokeStyle = '#3b2415'; for (let i = 0; i < 6; i++) { const y = 175 + i * 74; c.lineWidth = 5; c.strokeRect(58, y - 24, 34, 34); c.lineWidth = 6; c.globalAlpha = .6; c.beginPath(); c.moveTo(120, y); for (let x = 120; x < 330 + hash(i, 3) * 120; x += 12) c.lineTo(x, y + 6 * Math.sin(x * .3 + i)); c.stroke(); c.globalAlpha = 1; if (i < 3) { c.strokeStyle = '#b3242a'; c.lineWidth = 8; c.beginPath(); c.moveTo(62, y - 10); c.lineTo(74, y + 6); c.lineTo(100, y - 34); c.stroke(); c.strokeStyle = '#3b2415'; } } });
  const p = new THREE.PlaneGeometry(.68, .85, 8, 16), a = p.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, .05 * (a.getY(i) / .42) ** 4 + .008 * Math.sin(a.getX(i) * 9)); p.computeVertexNormals(); add(p, new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }), 0, 1.25, .045, g); for (const y of [.82, 1.68]) { add(new THREE.CylinderGeometry(.035, .035, .74, 14).rotateZ(Math.PI / 2), plain(0xe6c88e, .9), 0, y, .09, g); for (const x of [-.39, .39]) add(new THREE.CylinderGeometry(.043, .043, .05, 14).rotateZ(Math.PI / 2), plain(0xa3262a, .5), x, y, .09, g); }
  if (christmas) { garland(swag2(g, -.75, .75, 1.86, .12, .1), .13); } }, [0, 1.3, .1]);
stop('music', 'Spotify', 'Open Spotify', '♪', (g, o) => { // Campfire and radio
  o.r = .75; const bark = mat(0x5a3f2c), st = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; st.push({ p: [Math.cos(a) * .52, .06, Math.sin(a) * .52], s: [range(.1, .15), range(.09, .13), range(.1, .15)], r: [0, a, 0] }); } st.forEach(q => { const m = add(boulders[0], rockMat, ...q.p, g); m.scale.set(...q.s); m.rotation.y = q.r[1]; });
  add(new THREE.CylinderGeometry(.46, .5, .05, 24), plain(0x2a211d, 1), 0, .02, 0, g); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, l = add(new THREE.CylinderGeometry(.05, .06, .62, 9), plain(0x4a3121, 1), Math.cos(a) * .15, .2, Math.sin(a) * .15, g); l.rotation.set(Math.sin(a) * -.75, 0, Math.cos(a) * .75); }
  const f = (o2, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: time, o: { value: o2 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t,o; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){ vec2 p=u; p.x+=(n(vec2(p.x*4.+o,p.y*3.-t*1.9))-.5)*.34*p.y; float x=abs(p.x-.5)*2.2; float b=n(vec2(p.x*7.+o,p.y*4.-t*2.6))*.6+n(vec2(p.x*15.,p.y*8.-t*4.2+o))*.4; float f=smoothstep(0.,.5,(1.-x*x)*(.6+.4*n(vec2(p.x*5.+o,t)))-p.y+(b-.5)*.5)*smoothstep(0.,.06,p.y); vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.62,.12),smoothstep(.25,.75,f)); c=mix(c,vec3(1.,.95,.62),smoothstep(.78,1.,f)*(1.-p.y)); gl_FragColor=vec4(c*f*1.1,f); }` })); m.position.y = .08 + h / 2; m.renderOrder = 4; g.add(m); return m; }; o.flames = [f(1.7, .8, .95), f(5.2, .7, .8)];
  g.updateMatrixWorld(true); const w = g.localToWorld(V(0, .5, 0)); glow(w.x, w.y, w.z, 0xff7a2a, 1.9);
  for (const [x, z, a] of [[-1.25, .2, 1.4], [1.2, -.25, 1.75], [0, -1.35, 0]]) { const l = add(new THREE.CylinderGeometry(.19, .2, 1.2, 16).rotateZ(Math.PI / 2), bark, x, .19, z, g); l.rotation.y = a; for (const e of [-1, 1]) { const c = add(new THREE.CylinderGeometry(.165, .165, .012, 18).rotateZ(Math.PI / 2), plain(0xd9ad78), 0, 0, 0, l); c.position.x = e * .603; } }
  // Radio on a stump
  const st2 = group(.85, 0, .85, g); add(new THREE.CylinderGeometry(.2, .24, .42, 18), bark, 0, .21, 0, st2); const r = group(0, .43, 0, st2); r.rotation.y = -.25; const c = add(pebble, plain(0x1f7a4d, .4), 0, .13, 0, r); c.scale.set(.2, .13, .085); add(new THREE.CylinderGeometry(.075, .075, .02, 28).rotateX(Math.PI / 2), plain(0xf0e2c4, .7), -.08, .12, .08, r); for (let i = 0; i < 3; i++) add(new THREE.TorusGeometry(.02 + i * .02, .004, 6, 24), plain(0x5b3a25), -.08, .12, .092, r); box(.13, .045, .02, new THREE.MeshBasicMaterial({ color: 0xffd58a }), .09, .165, .08, r); for (const x of [.05, .13]) add(new THREE.CylinderGeometry(.016, .016, .03, 14).rotateX(Math.PI / 2), brass, x, .09, .09, r); const h = add(new THREE.TorusGeometry(.13, .012, 8, 24, Math.PI), brass, 0, .24, 0, r); h.scale.y = .6; const an = add(new THREE.CylinderGeometry(.004, .006, .42, 6), brass, .15, .42, -.03, r); an.rotation.z = -.3; o.radio = c;
  post2(g, -1.75, 1.2, .55); sign(g, 'Spotify', -1.75, 1.05, .64, .8, .35); }, [.6, .75, .6]);
stop('chat', 'Chat', 'Open the chat', '…', (g, o) => { // Log cabin
  o.r = 2.5; const log = mat(0x7a5438, { snow: .4 }), logs = [], end = [], W2 = 3.8, D2 = 3; for (let i = 0; i < 9; i++) { const y = .16 + i * .245; for (const e of [-1, 1]) { logs.push([0, y, e * D2 / 2, W2 + .5, 0]); logs.push([e * W2 / 2, y + .12, 0, D2 + .5, 1]); } } g.updateMatrixWorld(true); const cyl = new THREE.CylinderGeometry(.135, .135, 1, 12).rotateZ(Math.PI / 2); for (const [x, y, z, l, t] of logs) { const m = add(cyl, log, x, y, z, g); m.scale.x = l; if (t) m.rotation.y = Math.PI / 2; }
  box(W2, 2.2, D2 - .1, plain(0x6b4a33), 0, 1.15, 0, g); const gab = new THREE.Shape([[-D2 / 2 - .1, 0], [D2 / 2 + .1, 0], [0, 1.25]].map(p => new THREE.Vector2(...p))); add(new THREE.ExtrudeGeometry(gab, { depth: W2 + .1, bevelEnabled: false }).rotateY(Math.PI / 2), mat(0x7a5438, { siding: true, snow: 0 }), -W2 / 2 - .05, 2.3, 0, g);
  const sl = Math.hypot(D2 / 2 + .5, 1.55), a = Math.atan2(1.25, D2 / 2 + .1); for (const e of [-1, 1]) { const r = group(0, 3.62, 0, g); r.rotation.y = e > 0 ? 0 : Math.PI; const q = group(0, 0, 0, r); q.rotation.x = a; box(W2 + .9, .1, sl + .1, plain(0x4a3728, .9), 0, 0, sl / 2, q); if (winter) add(snowPillow(W2 + .95, sl + .2, .34), snowMat, 0, .05, sl / 2, q); }
  // Door, windows, porch lantern
  box(.95, 1.75, .1, plain(0x8f2f2c, .6), -.75, .98, D2 / 2 + .14, g); for (const x of [-1.02, -.48]) box(.06, 1.7, .03, plain(0x6d2220, .6), x, .98, D2 / 2 + .2, g); add(new THREE.SphereGeometry(.04, 12, 10), brass, -.4, .95, D2 / 2 + .23, g); box(1.15, .1, .16, wood, -.75, 1.92, D2 / 2 + .16, g);
  const wx = .9; box(1.12, .9, .1, wood, wx, 1.25, D2 / 2 + .13, g); box(.96, .74, .05, paneMat, wx, 1.25, D2 / 2 + .17, g); box(.04, .74, .05, wood, wx, 1.25, D2 / 2 + .19, g); box(.96, .04, .05, wood, wx, 1.25, D2 / 2 + .19, g); if (winter) add(snowPillow(1.2, .2, .1), snowMat, wx, .82, D2 / 2 + .2, g);
  box(1.6, .1, .7, wood, -.75, .05, D2 / 2 + .5, g); const ch = group(1.2, 2.9, -.6, g); box(.55, 1.5, .5, stone, 0, .55, 0, ch); if (winter) add(snowPillow(.62, .56, .16), snowMat, 0, 1.3, 0, ch);
  const hook = box(.03, .03, .3, plain(0x262b30), -.05, 1.95, D2 / 2 + .28, g); o.lamp = add(new THREE.CylinderGeometry(.08, .065, .2, 8), new THREE.MeshBasicMaterial({ color: 0xffd28a }), -.05, 1.74, D2 / 2 + .4, g); add(new THREE.ConeGeometry(.12, .1, 8), plain(0x262b30), -.05, 1.89, D2 / 2 + .4, g); add(new THREE.CylinderGeometry(.085, .085, .03, 8), plain(0x262b30), -.05, 1.63, D2 / 2 + .4, g);
  post2(g, 1.95, 1.25, D2 / 2 + 1); sign(g, 'Chat', 1.95, 1.1, D2 / 2 + 1.08, .8); g.updateMatrixWorld(true); const w = g.localToWorld(V(wx, 1.25, D2 / 2 + .4)); glow(w.x, w.y, w.z, 0xffb55c, 2.6);
  if (christmas) { let n = 0; for (let x = -W2 / 2 - .3; x <= W2 / 2 + .3; x += .24) { const q = g.localToWorld(V(x, 2.28 - .05 * Math.abs(Math.sin(n * 1.1)), D2 / 2 + .52)); bulb(q.x, q.y, q.z, n++, .04); } const b = g.localToWorld(V(-.75, 1.3, D2 / 2 + .26)); for (let i = 0; i < 90; i++) { const t = i / 90 * 6.283, d = V(Math.cos(t) * .2, Math.sin(t) * .2, 0).applyQuaternion(g.quaternion); sprig(b.clone().add(d), V(-Math.sin(t) + range(-.6, .6), Math.cos(t) + range(-.6, .6), range(0, .6)).applyQuaternion(g.quaternion), .13); } bow(-.75, 1.1, D2 / 2 + .3, .11, 0xc4262b, g); } }, [-.1, 1.5, 1.9]);
stop('weather', 'Weather', 'Open the weather', '☀', (g, o) => { // Weather station
  const w = mat(0xf0ece2, { snow: .9 }), m = plain(0x9aa3ad, .35); add(new THREE.CylinderGeometry(.045, .055, 3.4, 12), m, 0, 1.7, 0, g); const cross = box(1.3, .04, .04, m, 0, 3.3, 0, g); o.cups = group(-.62, 3.42, 0, g); add(new THREE.CylinderGeometry(.012, .012, .22, 8), m, -.62, 3.36, 0, g); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, arm = group(0, .04, 0, o.cups); arm.rotation.y = a; box(.24, .012, .012, m, .12, 0, 0, arm); const c = add(new THREE.SphereGeometry(.055, 16, 10, 0, 6.283, 0, 1.57), plain(0xc23b34, .5), .25, 0, 0, arm); c.rotation.x = Math.PI / 2; c.material.side = THREE.DoubleSide; }
  o.vane = group(.62, 3.46, 0, g); add(new THREE.CylinderGeometry(.012, .012, .22, 8), m, .62, 3.38, 0, g); box(.55, .016, .016, brass, 0, 0, 0, o.vane); const tip = add(new THREE.ConeGeometry(.04, .12, 10).rotateZ(-Math.PI / 2), brass, .32, 0, 0, o.vane); box(.17, .16, .01, brass, -.27, 0, 0, o.vane);
  const s = group(0, 1.5, .02, g); for (let i = 0; i < 7; i++) add(new THREE.CylinderGeometry(.17, .2, .035, 24), w, 0, -.2 + i * .065, 0, s); const b = group(0, 1, .12, g); box(.36, .28, .1, w, 0, 0, 0, b); const dial = add(new THREE.CircleGeometry(.1, 32), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, c => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 256); c.lineWidth = 26; for (const [a, z, col] of [[2.4, 3.6, '#3f7ec0'], [3.6, 5.2, '#f0b63a'], [5.2, 6.9, '#cf3a30']]) { c.strokeStyle = col; c.beginPath(); c.arc(128, 128, 92, a, z); c.stroke(); } c.strokeStyle = '#2a1a12'; c.lineWidth = 9; c.beginPath(); c.moveTo(128, 128); c.lineTo(80, 78); c.stroke(); }) }), 0, 0, .053, b); dial.castShadow = false;
  const pv = box(.5, .34, .025, plain(0x20365f, .25), 0, 2.45, .16, g); pv.rotation.x = -.8; post2(g, .85, 1.3, .25); sign(g, 'Weather', .85, 1.15, .34, .85); for (const a of [.6, 2.7, 4.8]) { const c = new THREE.LineCurve3(V(0, 2.9, 0), V(Math.cos(a) * 1.5, .05, Math.sin(a) * 1.5)); add(new THREE.TubeGeometry(c, 1, .006, 4), m, 0, 0, 0, g); } }, [0, 1.35, .2]);
stop('ai', 'Gemini', 'Ask Gemini', '✦', (g, o) => { // The lookout
  o.r = .55; const tel = group(0, 0, 0, g), dk = plain(0x2e4f86, .3); for (const a of [.5, 2.6, 4.7]) { const c = new THREE.LineCurve3(V(0, 1.12, 0), V(Math.cos(a) * .42, 0, Math.sin(a) * .42)); add(new THREE.TubeGeometry(c, 1, .025, 8), wood, 0, 0, 0, tel); } const t = group(0, 1.22, 0, tel); t.rotation.set(-.42, .5, 0); add(new THREE.CylinderGeometry(.075, .09, .8, 24).rotateX(Math.PI / 2), dk, 0, 0, .1, t); for (const [z, r] of [[.5, .1], [-.1, .083], [-.32, .06]]) add(new THREE.CylinderGeometry(r, r, .05, 24).rotateX(Math.PI / 2), brass, 0, 0, z, t); add(new THREE.CylinderGeometry(.04, .045, .16, 18).rotateX(Math.PI / 2), brass, 0, 0, -.4, t);
  const bench = group(-1.5, 0, .5, g); bench.rotation.y = .5; box(1.2, .07, .36, wood, 0, .45, 0, bench); for (const x of [-.45, .45]) box(.1, .45, .3, wood, x, .22, 0, bench); if (winter) add(snowPillow(1.22, .38, .1), snowMat, 0, .48, 0, bench);
  post2(g, 1.15, 3, -.3); const fl = new THREE.PlaneGeometry(.8, .48, 24, 8).translate(.4, 0, 0); o.flag = add(fl, new THREE.MeshStandardMaterial({ color: 0xc4262b, side: THREE.DoubleSide, roughness: .8 }), 1.2, 2.7, -.3, g); post2(g, .95, 1.2, .5); sign(g, 'Gemini', .95, 1.05, .59, .85); }, [0, 1.25, .1]);
function swag2(g, a, b, y, z, drop) { g.updateMatrixWorld(true); return [0, .25, .5, .75, 1].map(t => g.localToWorld(V(a + (b - a) * t, y - drop * 4 * t * (1 - t), z))); }
// The railing at the lookout, on the drop side
{ const e = SITES.at(-1), bits = []; for (let i = 0; i <= 10; i++) { const a = e.ry + Math.PI - 1.25 + i * .25, x = e.x + Math.sin(a) * 2.7, z = e.z + Math.cos(a) * 2.7, y = height(x, z); if (nearest(x, z).d < 1.3) continue; bits.push([x, y, z]); add(new THREE.CylinderGeometry(.05, .06, 1.1, 8), wood, x, y + .5, z); if (winter) add(new THREE.SphereGeometry(.08, 10, 8, 0, 6.3, 0, 1.5), snowMat, x, y + 1.05, z); } for (let i = 1; i < bits.length; i++) for (const h of [.5, .92]) { const a = V(...bits[i - 1]), b = V(...bits[i]); if (a.distanceTo(b) > 1.2) continue; a.y += h; b.y += h; add(new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, .035, 7), wood); } }
if (christmas) { // A few lit trees beside the trail
  for (const [s, u, k] of [[33, 3.6, .72], [88, 3.8, .66], [130, -3.8, .6]]) { const p = along(s, u), y = height(p.x, p.z) - .1, H2 = 4.6 * k; const m = add(conifer(7, 1.35, 4.6), pineMat, p.x, y, p.z); m.scale.setScalar(k); solids.push([p.x, p.z, .8]); for (let i = 0; i < 60; i++) { const f = i / 60, a = i * .74, r = (1.38 * (1 - f * .9) + .06) * k; bulb(p.x + Math.cos(a) * r, y + H2 * (.2 + f * .82), p.z + Math.sin(a) * r, i, .05); } glow(p.x, y + H2 * 1.1, p.z, 0xffcf6b, 1.3); add(new THREE.OctahedronGeometry(.13), new THREE.MeshBasicMaterial({ color: 0xffe08a }), p.x, y + H2 * 1.1, p.z); }
}
if (sprigs.length) instances(sprigGeo, new THREE.MeshStandardMaterial({ roughness: .8 }), sprigs);
if (berries.length) instances(new THREE.SphereGeometry(1, 10, 8), plain(0xffffff, .3), berries);

if (winter) {   // Snowman
  const sx = 5.9, sz = 6.1, g = group(sx, height(sx, sz), sz); g.rotation.y = -.12;
  for (const [y, r] of [[.42, .52], [1.08, .37], [1.58, .26]]) add(new THREE.SphereGeometry(r, 28, 22), snowMat, 0, y, 0, g);
  const coal = plain(0x20201f); for (const s of [-1, 1]) add(new THREE.SphereGeometry(.03, 8, 8), coal, s * .09, 1.66, .235, g); for (const y of [.95, 1.1, 1.25]) add(new THREE.SphereGeometry(.032, 8, 8), coal, 0, y, y === 1.25 ? .33 : .36, g);
  for (let i = -2; i < 3; i++) add(new THREE.SphereGeometry(.018, 8, 8), coal, i * .045, 1.48 + i * i * .008, .245, g);
  add(new THREE.ConeGeometry(.04, .3, 10).rotateX(Math.PI / 2), plain(0xe87a2c), 0, 1.58, .37, g);
  const sc = plain(0x2f7a55); add(new THREE.TorusGeometry(.225, .065, 10, 26).rotateX(Math.PI / 2), sc, 0, 1.36, 0, g); const tail = box(.12, .42, .05, sc, .15, 1.14, .33, g); tail.rotation.z = .12;
  add(new THREE.CylinderGeometry(.3, .3, .035, 24), mat(0x2b2b33), 0, 1.79, 0, g); add(new THREE.CylinderGeometry(.18, .2, .3, 24), mat(0x2b2b33), 0, 1.94, 0, g);
  for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(.015, .022, .75, 6), wood, s * .62, 1.3, 0, g); a.rotation.z = -s * 1.05; const b = add(new THREE.CylinderGeometry(.01, .014, .2, 5), wood, s * .84, 1.48, 0, g); b.rotation.z = -s * .2; }
} else {
  // Grass, stepping stones and flowers
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-.018, 0, 0, .018, 0, 0, .02, .2, .05, .018, 0, 0, -.018, 0, 0, .02, .2, .05], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => +(i % 3 === 1)), 3));
  const clear = (x, z) => pathD(x, z) > .75 && !(x > -4.2 && x < 4.4 && z < 4.9 && z > -2.8);
  const grass = [], ga = C(S.grass[0]), gb = C(S.grass[1]);
  while (grass.length < 26000) { const x = range(-15, 15), z = range(-6, 17); if (clear(x, z)) grass.push({ p: [x, height(x, z) - .01, z], r: [range(-.2, .3), range(0, 6), range(-.2, .2)], s: range(.5, 1.25), c: ga.clone().lerp(gb, rnd()).offsetHSL(0, 0, range(-.05, .05)) }); }
  instances(blade, new THREE.MeshStandardMaterial({ roughness: .9 }), grass, false);
  const st = []; for (let z = 5; z < 20; z += .62) st.push({ p: [pathX(z) + range(-.08, .08), height(pathX(z), z) + .02, z], s: [range(.34, .42), .06, range(.2, .25)], r: [0, range(-.3, .3), 0], c: pick([0xa9a49c, 0xb9b3a8, 0x98938c]) });
  instances(new THREE.CylinderGeometry(1, 1.05, 1, 9), mat(0xffffff), st);

  const petal = []; for (let i = 0; i < 6; i++) petal.push(new THREE.SphereGeometry(.5, 6, 4).scale(.5, .14, 1).translate(0, 0, .6).rotateX(-.35).rotateY(i / 6 * 6.283));
  const bloom = mergeGeometries(petal), heads = [], hearts = [], stems = [];
  const flower = (x, z, h, s, c, heart = 0xf4c23c, tilt = .5) => { const y = height(x, z); stems.push({ p: [x, y + h / 2, z], s: [1, h, 1] }); heads.push({ p: [x, y + h, z], r: [tilt, range(-.5, .5), 0], s, c }); hearts.push({ p: [x, y + h + s * .1, z + s * .12 * tilt], s: s * .42, c: heart }); };
  if (season === 'autumn') {
    const rib = new THREE.SphereGeometry(1, 40, 20), p = rib.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = .9 + .1 * Math.abs(Math.cos(a * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * .76, p.getZ(i) * k); } rib.computeVertexNormals();
    const spots = [[.55, 4.75, .3], [2.9, 4.75, .33], [3.4, 4.85, .22], [.2, 5.1, .2], [5.6, 6.2, .42], [6.3, 6.5, .3], [5.2, 6.8, .24], [6, 7, .2]];
    instances(rib, plain(0xffffff, .55), spots.map(([x, z, r]) => ({ p: [x, height(x, z) + r * .72, z], s: r, r: [0, x * 9, 0], c: pick([0xe0752a, 0xd8651f, 0xeb8d38]) })));
    instances(new THREE.CylinderGeometry(.06, .1, .4, 7), plain(0x6f6a3a), spots.map(([x, z, r]) => ({ p: [x, height(x, z) + r * 1.5, z], s: r * 1.3, r: [.2, 0, .2] })));
    const fallen = []; while (fallen.length < 2600) { const t = rnd() < .5 ? [8.3, -1] : rnd() < .5 ? [-9.6, -2] : [range(-10, 10), 8], a = range(0, 6.3), d = 5.5 * Math.sqrt(rnd()), x = t[0] + Math.cos(a) * d, z = t[1] + Math.sin(a) * d; if (x > -4.2 && x < 4.4 && z < 4.9 && z > -2.8) continue; fallen.push({ p: [x, height(x, z) + range(.03, .12), z], r: [range(-.4, .4), range(0, 6), range(-.4, .4)], s: range(.15, .26), c: pick(S.leaf) }); }
    instances(leafGeo, leafMat, fallen);
    for (let i = 0; i < 40; i++) flower(range(-3.8, -.1), range(5.35, 5.8), range(.22, .36), range(.07, .1), pick([0xb5472e, 0xe2a033, 0x8c3a5a]));
  } else if (season === 'spring') {
    for (let i = 0; i < 130; i++) { const side = rnd() < .5; flower(side ? range(-3.9, 0) : pathX(8) + range(1.2, 6) * (rnd() < .5 ? -1 : 1), side ? range(5.4, 5.9) : range(8.3, 8.75), range(.26, .46), range(.08, .12), pick([0xffd84a, 0xf2607d, 0xffffff, 0xb48be0, 0xff9d5c]), 0xffb52e, .8); }
    for (let i = 0; i < 160; i++) { const x = range(-11, 11), z = range(5.6, 14); if (clear(x, z)) flower(x, z, range(.12, .2), .045, pick([0xffffff, 0xffe26b, 0xe9d4ff]), 0xf4c23c, .2); }
  } else {
    for (let i = 0; i < 13; i++) { const x = 5 + i * .36, z = 8.2 + range(-.2, .2); flower(x, z, range(1.15, 1.75), range(.2, .27), 0xffc42b, 0x5b3516, 1.25); }
    for (let i = 0; i < 110; i++) flower(range(-3.9, 0), range(5.35, 5.95), range(.25, .5), range(.07, .11), pick([0xe8434f, 0xff7fa3, 0xffffff, 0xff9a3c]), 0xffd34d, .7);
    for (let i = 0; i < 150; i++) { const x = range(-11, 11), z = range(5.6, 14); if (clear(x, z)) flower(x, z, range(.12, .2), .045, 0xffffff, 0xf4c23c, .2); }
    // Picnic
    const px = -6.4, pz = 5.8, c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#fff5ea'; q.fillRect(0, 0, 64, 64); q.fillStyle = 'rgba(205,50,52,.55)'; for (let i = 0; i < 4; i++) { q.fillRect(i * 16, 0, 8, 64); q.fillRect(0, i * 16, 64, 8); }
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(2, 2);
    const g = group(px, height(px, pz) + .16, pz); g.rotation.set(0, .3, 0); box(2.4, .03, 1.8, new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), 0, 0, 0, g);
    box(.6, .34, .4, plain(0xb27a45), -.5, .19, -.2, g); add(new THREE.TorusGeometry(.24, .02, 8, 20, Math.PI), plain(0x8a5a30), -.5, .36, -.2, g);
    add(new THREE.SphereGeometry(.2, 24, 16, 0, Math.PI), plain(0xe0474c), .4, .12, .1, g).rotation.x = -1.2; for (const s of [.1, .8]) add(new THREE.CylinderGeometry(.13, .1, .02, 20), plain(0xffffff, .3), s, .03, .45, g);
  }
  instances(new THREE.CylinderGeometry(.008, .012, 1, 5), plain(0x4f8a3c), stems, false); instances(bloom, plain(0xffffff, .7), heads); instances(new THREE.SphereGeometry(1, 10, 8), plain(0xffffff), hearts, false);
}
if (bulbs.length) instances(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs, false);

if (!winter) { // Grass beside the trail
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-.018, 0, 0, .018, 0, 0, .02, .2, .05, .018, 0, 0, -.018, 0, 0, .02, .2, .05], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => +(i % 3 === 1)), 3)); const gm = new THREE.MeshStandardMaterial({ roughness: .9 }), ga = C(S.grass[0]), gb = C(S.grass[1]);
  for (let a = 0; a < LEN; a += 20) { const list = []; for (let i = 0; i < 5200; i++) { const p = along(range(a, Math.min(LEN, a + 20)), range(.8, 8) * (rnd() < .5 ? -1 : 1)), n = nearest(p.x, p.z); if (n.d < .75 || (Math.abs(p.x) < 4.4 && Math.abs(p.z) < 5)) continue; list.push({ p: [p.x, height(p.x, p.z) - .01, p.z], r: [range(-.2, .3), range(0, 6), range(-.2, .2)], s: range(.6, 1.5), c: ga.clone().lerp(gb, rnd()).offsetHSL(0, 0, range(-.05, .05)) }); } instances(blade, gm, list, false); }
  const fl = [], fc = { spring: [0xffd84a, 0xf2607d, 0xffffff, 0xb48be0], summer: [0xffffff, 0xffd34d, 0xe8434f, 0x7f9be8], autumn: [0xe2a033, 0xb5472e] }[season]; for (let i = 0; i < 900; i++) { const p = along(range(26, LEN), range(1, 6) * (rnd() < .5 ? -1 : 1)); if (nearest(p.x, p.z).d > .95) fl.push({ p: [p.x, height(p.x, p.z) + range(.14, .26), p.z], s: [.045, .022, .045], r: [range(-.5, .5), 0, range(-.5, .5)], c: pick(fc) }); } instances(new THREE.SphereGeometry(1, 8, 6), plain(0xffffff, .7), fl, false);
}
/* --------------------------------------------------- particles (GPU-driven) */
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
if (glows.length) particles(glows.length, i => { const [x, y, z, c, s] = glows[i], k = C(c); return [[x, y, z], [k.r, k.g, k.b, s]]; },
  'v=q; size=q.w; r=.78+.22*sin(t*1.8+position.x*31.+position.y*17.);', 'float a=pow(max(0.,1.-length(c)*2.),2.4)*r; gl_FragColor=vec4(v.rgb,a*.75);', {}, THREE.AdditiveBlending);
if (S.smoke) particles(110, i => [[CH[0], 6.88, CH[2]], [i / 110, rnd(), rnd(), rnd()]],
  `float a=fract(q.x+t*.055); r=a; v=q; float w=a*a; p.y+=a*3.7; p.x+=pow(a,1.5)*7.+sin(a*7.+t*.35+q.y*2.)*.35*a+(q.y-.5)*(.16+a*1.1); p.z+=(q.z-.5)*(.16+a*1.1)-w*.8; size=.5+a*2.5;`,
  `float d=length(c)*2.; float k=n(c*4.+v.yz*20.+r*2.)*.6+n(c*9.+v.zy*30.)*.4; float a=smoothstep(1.,.15,d+(k-.5)*.7)*smoothstep(0.,.05,r)*pow(1.-r,1.35)*.6*${S.smoke.toFixed(1)}; vec3 col=mix(vec3(.97,.93,.93),vec3(.78,.8,.93),r*.6)+(k-.5)*.12; gl_FragColor=vec4(pow(col,vec3(1.6)),a);`);
/* ----------------------------------------------- weather that follows you */
const eye = { value: V(0, 0, 0) }, falling = { spring: [170, .1], summer: [80, .05], autumn: [200, .19], winter: [4200, 0] }[season];
if (winter) particles(falling[0], () => [[range(0, 34), range(0, 20), range(0, 34)], [range(.5, 1.2), rnd() * 6.3, range(.02, .05), rnd()]], 'p.y-=t*q.x*.95; p.x+=sin(t*.5+q.y)*.6; p.z+=cos(t*.4+q.y)*.5; p=mod(p-eye+vec3(17.,10.,17.),vec3(34.,20.,34.))-vec3(17.,10.,17.)+eye; size=q.z*1.4; v=q; r=distance(p,eye);', 'float a=smoothstep(.5,.12,length(c))*smoothstep(.5,1.8,r); gl_FragColor=vec4(vec3(1.),a*.85);', { eye }).geometry.boundingSphere = null;
else particles(falling[0], () => { const k = C(season === 'summer' ? 0xffffff : pick(S.leaf)); return [[range(0, 26), range(0, 12), range(0, 26)], [k.r, k.g, k.b, rnd()]]; }, `p.y-=t*(.3+q.w*.45)*${season === 'summer' ? '.2' : '1.'}; p.x+=sin(t*.7+q.w*40.)*.9; p.z+=cos(t*.5+q.w*30.)*.6; p=mod(p-eye+vec3(13.,5.,13.),vec3(26.,12.,26.))-vec3(13.,5.,13.)+eye; size=${falling[1]}; v=q; r=t*(1.+q.w)+q.w*20.;`, 'float s=sin(r),k=cos(r); c=mat2(k,-s,s,k)*c; c.x/=.35+.65*abs(cos(r*1.3)); float d=length(vec2(c.x*2.2,c.y*1.15)); gl_FragColor=vec4(v.rgb,smoothstep(.5,.42,d));', { eye });

/* ------------------------------------------------------------------ family */
const cast = FAMILY(winter || season === 'autumn'), kin = {}, people = [];
for (const [n, k] of [['dada', 'dadaCoat'], ['boy', 'boyCoat'], ['girl', 'girlCoat']]) { const o = cast[n]; if (edits[k]) { o.coat = C(edits[k]); if (n !== 'boy') o.coat2 = C(edits[k]).multiplyScalar(.7); } o.hair = color('hair', o.hair); o.skin = color('skin', o.skin); }
const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, `rgba(${winter ? '58,78,130' : '20,24,14'},.62)`); g.addColorStop(1, `rgba(${winter ? '58,78,130' : '20,24,14'},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
for (const [name, s, u] of [['dada', 7.2, 1.1], ['boy', 8.6, -.1], ['girl', 5.8, .35]]) {
  const P = makePerson(cast[name]); P.root.traverse(m => { m.castShadow = false; }); scene.add(P.root); const p = along(s, u);
  Object.assign(P, { name, x: p.x, z: p.z, y: height(p.x, p.z), yaw: 0, v: 0, pose1: {}, timer: 2 + rnd() * 3, act: 'greet', extra: 0 }); P.shade = add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); P.shade.castShadow = P.shade.receiveShadow = false; P.shade.scale.setScalar(P.o.width * 4.6); P.shade.renderOrder = 1; kin[name] = P; people.push(P);
}
{ // Dada's walking stick
  const h = kin.dada.arms[1].hand, st = new THREE.Mesh(new THREE.CylinderGeometry(.014, .012, 1.25, 8), plain(0x7a5233)); st.position.y = -.4; const g = kin.dada.stick = new THREE.Group(); g.position.y = -.06; g.add(st); h.add(g); }
const snowball = add(new THREE.SphereGeometry(.05, 14, 10), snowMat); snowball.visible = false; snowball.castShadow = false; let fly = null;

/* ---------------------------------------------------------------- renderer */
const canvas = document.getElementById('scene'), ui = id => document.getElementById(id);
let renderer; try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { ui('fallback').hidden = false; ui('trailUi').hidden = true; }
if (renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = S.exposure * 1.12;
  { const env = new THREE.Scene(); env.add(sky.clone()); const lb = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); lb.color.multiplyScalar(4); for (const [x, y, z] of [[6, 3, 5], [-7, 6, 4]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), lb); m.position.set(x, y, z); env.add(m); } const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(env, 0, .1, 1200).texture; for (const m of shiny) { m.envMap = map; m.envMapIntensity = 1.1; m.needsUpdate = true; } pm.dispose(); }
  const camera = new THREE.PerspectiveCamera(60, 1, .06, 1400); camera.rotation.order = 'YXZ'; scene.add(camera); sky.scale.setScalar(2.4);
  const mitts = [-1, 1].map(s => { const m = makeMitten(0xe9d8ba, 0xc23b4a, s); m.traverse(q => { q.castShadow = false; q.frustumCulled = false; }); camera.add(m); m.visible = winter || season === 'autumn'; m.scale.setScalar(.74); m.up = 0; return m; });
  let ratio = Math.min(devicePixelRatio, 1.75);
  const fit = () => { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.fov = w < h ? 74 : 58; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); scaleU.value = h * ratio / (2 * Math.tan(camera.fov * Math.PI / 360)); }; addEventListener('resize', fit); fit();

  // Small house details are skipped once you're far up the mountain
  const small = scene.children.slice(houseStart, houseEnd).filter(m => m.isInstancedMesh ? m.count > 60 && m.geometry.attributes.position.count < 700 : false);

  /* ------------------------------------------------------------ Mama moves */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, me = { x: along(.6).x, z: along(.6).z, y: 0, s: .6, yaw: 0, pitch: -.03, v: 0, bob: 0, dir: 1, idle: 0 }; me.y = height(me.x, me.z); { const p = along(8.2, -.4); me.yaw = Math.atan2(-(p.x - me.x), -(p.z - me.z)) + .2; }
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
    for (const q of stops) { const v = q.at.clone().sub(o), a = v.dot(d); if (a > 0 && a < 26 && v.addScaledVector(d, -a).length() < (q.id === 'chat' ? 1.9 : .8)) { if (Math.hypot(q.x - me.x, q.z - me.z) < reach(q)) use(q); else { goal = { x: q.x, z: q.z }; goalStop = q; } return; } }
    for (const P of people) { const v = V(P.x, P.y + P.o.tall * .6, P.z).sub(o), a = v.dot(d); if (a > 0 && a < 14 && v.addScaledVector(d, -a).length() < .45) { P.act = P.name === 'girl' ? 'catch' : P.name === 'boy' ? 'jump' : 'point'; P.timer = 2.6; return; } }
    for (let a = .5; a < 60; a += .25) { const x = o.x + d.x * a, z = o.z + d.z * a; if (o.y + d.y * a < height(x, z)) { goal = { x, z }; goalStop = null; return; } }
  }
  const reach = q => q.id === 'chat' ? 7.2 : q.id === 'music' ? 4.8 : 4;
  const ROUTE = { mail: '#apps-mail', list: '#list', music: '#apps-music', chat: '#chat', weather: '#apps-weather', ai: '#apps-ai' };
  function use(q) { mitts[1].up = 1; goal = null; keys.clear(); hold.f = 0; setTimeout(() => location.hash = ROUTE[q.id], still ? 0 : 420); }
  ui('useStop').addEventListener('click', () => near && use(near));
  // The trail map: tap a stop to go straight there
  const spot = s => { const a = [0, ...stops.map(q => q.s)], n = stops.length; let i = 0; while (i < n - 1 && s > a[i + 1]) i++; return i ? 7 + (i - 1 + Math.min(1, (s - a[i]) / (a[i + 1] - a[i]))) * 86 / (n - 1) : 3 + 4 * s / a[1]; };   // stops are evenly spaced on the map
  const bar = ui('stops'); for (const q of stops) { const b = document.createElement('button'); b.type = 'button'; b.style.left = `${spot(q.s)}%`; b.innerHTML = `<i aria-hidden="true">${q.icon}</i><span>${q.name}</span>`; b.setAttribute('aria-label', `Go to ${q.name}`); b.addEventListener('click', () => travel(q)); bar.append(b); q.button = b; }
  function travel(q) { const veil = ui('veil'); veil.classList.add('on'); goal = null; setTimeout(() => { const s = Math.max(.6, Math.min(LEN - 1, q.s - (q.id === 'chat' ? 1.5 : 1.2))), p = along(s, 0); me.x = p.x; me.z = p.z; me.y = height(p.x, p.z); me.s = s; me.dir = 1; me.v = 0; me.yaw = Math.atan2(-(q.at.x - p.x), -(q.at.z - p.z)); me.pitch = -.04; moved = true; people.forEach((P, i) => { const a = along(Math.min(LEN - .5, s + 2.4 + i * 1.1), [1.1, -1.1, .3][i] * (q.id === 'ai' ? .5 : 1)); P.x = a.x; P.z = a.z; P.y = height(a.x, a.z); P.v = 0; P.act = ''; P.timer = 2 + i; }); setTimeout(() => veil.classList.remove('on'), 120); }, still ? 0 : 380); }

  const blocked = (x, z, r) => { for (const [a, b, c] of solids) { const dx = x - a, dz = z - b, d = Math.hypot(dx, dz), m = c + r; if (d < m && d > 1e-4) { x = a + dx / d * m; z = b + dz / d * m; } } return [x, z]; };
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
      s += me.dir * (walk ? 3.7 : 3.1); u = 1.05; pose.armRx = -.5; pose.armRe = -.75; pose.armRz = .22;
      if (k < 0) { P.act = walk ? (rnd() < .5 ? 'glance' : '') : ['point', 'wave', '', 'stretch'][Math.floor(rnd() * 4)]; P.timer = P.act ? 3.2 : range(3, 6); }
      if (A === 'point') { pose.armLx = -1.5; pose.armLz = .75; pose.armLe = -.05; pose.headY = .8; pose.look = .5; pose.twist = .25; pose.smile = 1; pose.brow = .6; lookAtMe = !walk; }
      if (A === 'wave' || A === 'greet') { pose.armLx = -.35; pose.armLz = 2.35; pose.armLe = -.45 + .4 * Math.sin(tm * 8); pose.smile = 1; pose.headZ = .1; stiff = 13; lookAtMe = true; }
      if (A === 'glance') { pose.headY = 1; pose.twist = .35; pose.smile = 1; } if (A === 'stretch') { pose.armLx = -2.8; pose.armRx = -2.8; pose.armLe = pose.armRe = -.3; pose.lean = -.16; pose.headX = -.3; pose.smile = .5; }
    } else if (P.name === 'boy') {
      const pk = perch(); max = 4.6; s += me.dir * (walk ? 6.6 : 4.4); u = .25 * Math.sin(tm * .7);
      if (pk && A !== 'throw') { tx = pk.x; tz = pk.z; const d = Math.hypot(P.x - pk.x, P.z - pk.z); if (d < 1.15) { jumpY = pk.y; if (d < .5) { P.v = 0; pose.armLx = pose.armRx = -2.7 + .22 * Math.sin(tm * 9); pose.armLz = pose.armRz = .55; pose.armLe = pose.armRe = -.15; pose.smile = 1.25; pose.headX = -.15; pose.brow = 1; lookAtMe = true; } } }
      else { if (k < 0) { P.act = walk ? ['wave', 'plane', '', 'throw'][Math.floor(rnd() * 4)] : ['throw', 'jump', 'wave', 'dance'][Math.floor(rnd() * 4)]; if (P.act === 'throw' && !winter) P.act = 'jump'; P.timer = P.act === 'throw' ? 1.7 : P.act ? 2.8 : range(1.5, 3.5); P.thrown = false; }
        if (A === 'wave' || A === 'greet') { pose.armRx = -.3; pose.armRz = 2.5; pose.armRe = -.3 + .55 * Math.sin(tm * 11); pose.smile = 1.2; pose.brow = .8; pose.twist = walk ? -.5 : 0; pose.headY = walk ? -1 : 0; stiff = 16; }
        if (A === 'plane') { pose.armLz = pose.armRz = 1.45; pose.armLe = pose.armRe = 0; pose.lean = .22; pose.tilt = .28 * Math.sin(tm * 2.4); pose.smile = 1.2; u = 1.1 * Math.sin(tm * 1.9); s += me.dir * 1.5; }
        if (A === 'jump') { const c = tm * 1.5 % 1; hop = c < .62 ? 1 : 0; P.air = Math.max(0, Math.sin(c / .62 * Math.PI)) * (c < .62 ? .34 : 0); pose.armLx = pose.armRx = c < .62 ? -2.6 : -.4; pose.armLz = pose.armRz = .4; pose.crouch = c < .62 ? 0 : .3; pose.smile = 1.25; pose.wide = 1; stiff = 18; }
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
    const b = still ? 0 : Math.min(1, me.v / 2), low = innerWidth < innerHeight; camera.position.set(me.x, me.y + 1.56 + Math.sin(me.bob) * .028 * b, me.z); camera.rotation.set(me.pitch, me.yaw, Math.sin(me.bob * .5) * .006 * b); camera.position.x += Math.cos(me.yaw) * Math.sin(me.bob * .5) * .02 * b; camera.position.z -= Math.sin(me.yaw) * Math.sin(me.bob * .5) * .02 * b; eye.value.copy(camera.position); sky.position.copy(camera.position);
    // Mama's hands: they swing as she walks, reach out to use things, and hold a small hand
    const holding = kin.girl.act === 'hand' && Math.hypot(kin.girl.x - me.x, kin.girl.z - me.z) < 1.5; mitts.forEach((m, i) => { const s = i ? 1 : -1; m.up += ((i ? 0 : holding ? 1 : 0) - m.up) * (1 - Math.exp(-(i ? 1.7 : 4) * dt)); const sw = Math.sin(me.bob * .5 + (i ? 0 : Math.PI)) * b, up = m.up; m.position.set(s * (low ? .17 : .3) * (1 - up * (i ? .45 : .1)), -.385 + up * (i ? .24 : .05) + Math.max(0, sw) * .09 - (1 - b) * (1 - up) * .12, -.42 - sw * .06 - up * .16); m.rotation.set(.35 + sw * .2 - up * .1, -s * .12, -s * .18); });
    // Which stop is close enough to use?
    let best = null, bd = 9; if (!busy()) for (const q of stops) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < reach(q) && d < bd) { best = q; bd = d; } } if (best !== near) { near = best; ui('useStop').hidden = !near; if (near) ui('useStop').textContent = near.label; stops.forEach(q => q.button.toggleAttribute('data-here', q === near)); }
    ui('here').style.left = `${spot(me.s)}%`; if (near) { rim.position.copy(near.at); rim.scale.setScalar((near.id === 'chat' ? 2.6 : near.id === 'music' ? .9 : 1.4) * (1 + .06 * Math.sin(t * 2.4))); } rim.material.opacity += ((near ? near.id === 'music' ? .22 : .6 : 0) - rim.material.opacity) * (1 - Math.exp(-5 * dt));
    let lit = null, ld = 1e9; for (const q of stops) { const d = Math.hypot(q.x - me.x, q.z - me.z); if (d < ld) { ld = d; lit = q; } } if (lit) { const n = lit.id === 'music'; { const ex = me.x - lit.at.x, ez = me.z - lit.at.z, e = Math.max(1, Math.hypot(ex, ez)), o = n ? 0 : 1.5; pool.position.set(lit.at.x + ex / e * o, lit.at.y + (n ? .4 : 1.7), lit.at.z + ez / e * o); } pool.color.set(n ? 0xff8a3c : 0xffbe78); pool.intensity = (1 - smooth(12, 26, ld)) * (S.glow > .5 ? 1 : .35) * (n ? 9 * (1 + .12 * Math.sin(t * 9) + .08 * Math.sin(t * 17)) : 6); }
    for (const q of stops) { if (q.flames) q.flames.forEach((f, i) => { f.rotation.y = Math.atan2(camera.position.x - q.x, camera.position.z - q.z) - q.g.rotation.y + i * .5; }); if (q.cups) { q.cups.rotation.y = t * 3.2; q.vane.rotation.y = .5 + .35 * Math.sin(t * .4) + .1 * Math.sin(t * 1.7); } if (q.lamp) { const news = !!chatLink.dataset.count; q.lamp.material.color.setHex(news && Math.sin(t * 5) > 0 ? 0xff5a3c : 0xffd28a); } if (q.flag) { const a = q.flag.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, .09 * a.getX(i) * Math.sin(a.getX(i) * 7 - t * 6)); a.needsUpdate = true; } if (q.radio) q.radio.scale.y = .13 * (1 + .025 * Math.sin(t * 12)); }
    lamp.intensity = 9 * (.55 + S.glow * .6); const away = Math.hypot(me.x, me.z) > 46; for (const m of small) m.visible = !away;
    title.style.opacity = moved ? Math.max(0, 1 - Math.max(0, me.s - 1.2) / 3) * (near && innerWidth < 600 ? .0 : 1) : 1; if ((moved || t > 42) && !hint.classList.contains('off')) hint.classList.add('off');
    if (Math.hypot(shadowAt.x - me.x, shadowAt.z - me.z) > 4) { const c = V(me.x - Math.sin(me.yaw) * 7, me.y, me.z - Math.cos(me.yaw) * 7); shadowAt.set(me.x, 0, me.z); sun.position.copy(c).addScaledVector(sunDir, 60); sun.target.position.copy(c); sun.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera);
  }
  scene.add(sun.target); Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 22, bottom: -22, near: 5, far: 140 }); sun.shadow.camera.updateProjectionMatrix();
  const loop = () => { const dt = Math.min(clock.getDelta(), .1); frame(dt); if (first) { first = false; canvas.classList.add('ready'); return; } if (++frames > 20 && !document.hidden) { slow = slow * .95 + dt * .05; if (slow > .036 && ratio > .7) { ratio = Math.max(.7, ratio * .82); slow = .02; frames = 0; fit(); } } };
  if (new URLSearchParams(location.search).has('test')) { window.trail = { me, frame, kin, stops, travel, renderer, along, LEN, camera, height, nearest, keys, hold, scene, fit }; renderer.setSize(innerWidth, innerHeight, false); frame(.016); canvas.classList.add('ready'); } else renderer.setAnimationLoop(loop);
}
