import * as THREE from 'three';
import { OrbitControls } from '../mothers-christmas/lib/OrbitControls.js';
import { mergeGeometries, mergeVertices } from '../mothers-christmas/lib/BufferGeometryUtils.js';
import { edits, color } from '../mothers-christmas/edits.js?v=13';

/* ------------------------------------------------------------------ season */
// The season comes from today's date. To preview one, add ?season=spring
// (or summer, autumn, winter) to the end of the address.
const now = new Date(), month = now.getMonth();
const asked = new URLSearchParams(location.search).get('season') ?? edits.season;
const SEASONS = {
  winter: {
    greeting: 'Happy winter, Dada',
    top: 0x1c2f63, mid: 0x6a82bd, low: 0xf3b9a0, clouds: .35, stars: 1,
    fog: 0x8f9fcb, fogFar: 150, sun: 0xffc9ae, sunI: 2.3, sunPos: [-17, 12, 13],
    hemiSky: 0x9fb4ea, hemiGround: 0xb9c6ea, hemiI: 1.4, exposure: 1.08,
    pine: 0x24483c, glow: 1, smoke: 1,
  },
  spring: {
    greeting: 'Happy spring, Dada',
    top: 0x6fb2e2, mid: 0xb4dcf2, low: 0xfdeee2, clouds: .75, stars: 0,
    fog: 0xcfe4ee, fogFar: 170, sun: 0xfff0d6, sunI: 2.6, sunPos: [-18, 15, 2],
    hemiSky: 0xcfe8ff, hemiGround: 0x8fae6a, hemiI: 1.25, exposure: .95,
    pine: 0x3d7a4c, grass: [0x7fb455, 0x9ccb62], leaf: [0xf6b8cd, 0xfbd7e3, 0xffffff, 0xf29dbb], far: [0x9ccb62, 0xf4bfd0, 0x86bd5b], glow: .35, smoke: 0,
  },
  summer: {
    greeting: 'Happy summer, Dada',
    top: 0x2f8fd8, mid: 0x86c8f0, low: 0xe9f6f7, clouds: .6, stars: 0,
    fog: 0xbfe0ee, fogFar: 190, sun: 0xfff3d0, sunI: 3.1, sunPos: [-16, 18, 3],
    hemiSky: 0xc9e8ff, hemiGround: 0x7a9a4a, hemiI: 1.15, exposure: .95,
    pine: 0x2c6b40, grass: [0x5b9c3c, 0x7db548], leaf: [0x3f8a36, 0x57a33f, 0x72b548, 0x327a35], far: [0x4f9640, 0x66a944, 0x3d8640], glow: .3, smoke: 0,
  },
  autumn: {
    greeting: 'Happy fall, Dada',
    top: 0x7f9fc4, mid: 0xf0c491, low: 0xffdca4, clouds: .6, stars: 0,
    fog: 0xe9c49a, fogFar: 150, sun: 0xffc27a, sunI: 2.8, sunPos: [-18, 11, 3],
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

// Two scenes share this page: the yard outside the window, drawn first, then
// the living room drawn over it. `scene` is whichever one is being built.
const outdoors = new THREE.Scene(), indoors = new THREE.Scene();
let scene = outdoors;
scene.fog = new THREE.Fog(S.fog, 38, S.fogFar);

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
  m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m;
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
      vec2 q=vec2(atan(v.x,-v.z)*3.2,v.y*9.); float cl=smoothstep(.5,.78,f(q+vec2(t*.004,0.)))*smoothstep(.03,.14,y);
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

/* ------------------------------------------------------------------ ground */
const pathX = z => 1.7 + 1.1 * Math.sin((z - 4.4) * .2);
const pathD = () => 9;
function height(x, z) {
  const r = Math.hypot(x, z * .9), back = 1 - smooth(-6, 22, z);
  let y = smooth(8, 30, r) * (fbm(x * .05 + 3, z * .05) - .42) * 2.2;
  y += back * smooth(22, 95, r) * (fbm(x * .022 + 40, z * .022) * 24 - 3);
  if (winter) {
    y += .22 * (fbm(x * .35, z * .35) - .4) * smooth(4, 7, r);
    const d = pathD(x, z); y += -.13 * (1 - smooth(.5, .8, d)) + .1 * smooth(.6, .95, d) * (1 - smooth(.95, 1.6, d));
  }
  return y;
}
function ground(w, n, cz, far) {
  const g = new THREE.PlaneGeometry(w, w, n, n).rotateX(-Math.PI / 2).translate(0, 0, cz), p = g.attributes.position;
  const col = new Float32Array(p.count * 3), c = new THREE.Color(), a = C(S.grass?.[0] ?? 0xf1f5ff), b = C(S.grass?.[1] ?? 0xffffff), dirt = C(winter ? 0xdbe4f7 : 0xc7ab82);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); let y = height(x, z);
    if (far) y -= 1.2 * (1 - smooth(18, 21, Math.max(Math.abs(x), Math.abs(z + 18))));
    p.setY(i, y);
    c.copy(a).lerp(b, smooth(.3, .7, fbm(x * .3, z * .3)));
    c.lerp(dirt, 1 - smooth(.5, .72, pathD(x, z) + .16 * noise(x * 4, z * 4)));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .96 });
  if (winter && !far) m.onBeforeCompile = s => {   // sparkle
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <opaque_fragment>', `vec2 q=vW.xz*26.; vec2 e=floor(q); float r=fract(sin(dot(e,vec2(12.98,78.23)))*43758.5);
        outgoingLight+=step(.985,r)*smoothstep(.22,.0,length(fract(q)-.5))*pow(.5+.5*sin(r*9000.+cameraPosition.x*3.+vW.x),6.)*.9;\n#include <opaque_fragment>`);
  };
  add(g, m).castShadow = false;
}
ground(44, 270, -18, false); ground(300, 170, -30, true);

/* ------------------------------------------------------------------- trees */
function conifer(tiers, spread, h) {
  const parts = [new THREE.CylinderGeometry(.09, .15, h * .3, 7).translate(0, h * .13, 0)], N = 26;
  for (let i = 0; i < tiers; i++) {
    const f = i / tiers, r = spread * (1 - f * .84), th = h / tiers * 1.75, y = h * .17 + f * h * .8;
    const g = new THREE.ConeGeometry(r, th, N, 3, true), p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const v = (th / 2 - p.getY(k)) / th, a = Math.atan2(p.getZ(k), p.getX(k)), j = 1 + v * (.16 * Math.sin(a * 13 + i * 2) + .1 * Math.sin(a * 5 + i));
      p.setXYZ(k, p.getX(k) * j, p.getY(k) - v * v * th * .16 * (1 + Math.sin(a * 13 + i * 2)), p.getZ(k) * j);
    }
    g.computeVertexNormals(); parts.push(g.translate(0, y + th * .3, 0));
  }
  const g = mergeGeometries(parts.map(q => q.toNonIndexed())), n = g.attributes.position.count, trunk = parts[0].toNonIndexed().attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) (i < trunk ? C(0x5c4334) : C(0xffffff)).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const pineMat = mat(S.pine, { vertexColors: true, side: THREE.DoubleSide });
const forest = [], round = [];
for (let i = 0; i < 1500 && forest.length < 420; i++) {
  const x = range(-85, 85), z = range(-90, 14), r = Math.hypot(x, z);
  if (r < 15 || (z > -40 && Math.abs(x) < 2.5 - z * .09) || (z > -8 && Math.abs(x) < 14) || fbm(x * .05 + 70, z * .05) < .4) continue;
  const far = smooth(15, 70, r), s = range(.8, 1.5) * (1 + far * .35), o = { p: [x, height(x, z) - .15, z], r: [0, range(0, 6), 0], s: [s, s * range(.9, 1.25), s], c: pick([0xffffff, 0xdfeadf, 0xc8dccb]) };
  (!winter && rnd() < .42 ? round : forest).push(o);
}
[[-12.5, -4, 1.7], [-14.5, 1, 1.3], [12.6, -5, 1.6], [14.4, -.5, 1.25], [-8, -10, 1.8], [5.2, -15, 1.5], [-3.9, -16, 1.2]].forEach(([x, z, s]) => forest.push({ p: [x, height(x, z) - .1, z], r: [0, x, 0], s, c: 0xffffff }));
instances(conifer(7, 1.35, 4.6), pineMat, forest);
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
// Yard trees: branches grown recursively, leaves set at the tips.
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
yardTree(-5.2, -13, 1); yardTree(4.4, -14, .8);

/* -------------------------------------------------------------------- yard */
const white = mat(0xf3ece0), wood = mat(0x9b7552);
const time = { value: 0 }, scaleU = { value: 900 };
function particles(n, fill, vertex, fragment, uniforms = {}, blending = THREE.NormalBlending) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const [p, q] = fill(i); a.set(p, i * 3); b.set(q, i * 4); }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('q', new THREE.BufferAttribute(b, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending, uniforms: { t: time, px: scaleU, ...uniforms },
    vertexShader: `attribute vec4 q; uniform float t,px; varying vec4 v; varying float r; void main(){ vec3 p=position; float size=1.; ${vertex} vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=size*px/-mv.z; }`,
    fragmentShader: `varying vec4 v; varying float r; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 c=gl_PointCoord-.5; ${fragment} 
#include <colorspace_fragment>
}` }));
  m.frustumCulled = false; scene.add(m); return m;
}
// Draw everything collected so far into the current scene, then start fresh.
function flush() {
  if (sprigs.length) instances(sprigGeo, new THREE.MeshStandardMaterial({ roughness: .8 }), sprigs.splice(0));
  if (berries.length) instances(new THREE.SphereGeometry(1, 10, 8), plain(0xffffff, .3), berries.splice(0));
  if (bulbs.length) instances(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ toneMapped: false }), bulbs.splice(0), false);
  const list = glows.splice(0);
  if (list.length) particles(list.length, i => { const [x, y, z, c, s] = list[i], k = C(c); return [[x, y, z], [k.r, k.g, k.b, s]]; },
    'v=q; size=q.w; r=.78+.22*sin(t*1.8+position.x*31.+position.y*17.);', 'float a=pow(max(0.,1.-length(c)*2.),2.4)*r; gl_FragColor=vec4(v.rgb,a*.75);', {}, THREE.AdditiveBlending);
}
{ // Picket fence and a lamp post
  const bits = [], caps = [];
  for (let i = -50; i <= 50; i++) {
    const x = i * .26, z = -10, y = height(x, z), post = i % 8 === 0;
    bits.push({ p: [x, y + (post ? .45 : .4), z], s: post ? [.13, 1, .13] : [.1, .78, .035] });
    for (const h of [.28, .62]) bits.push({ p: [x + .13, y + h, z - .03], s: [.27, .07, .035] });
    if (post) caps.push({ p: [x, y + .97, z], s: [.13, winter ? .13 : .06, .13] });
  }
  instances(new THREE.BoxGeometry(1, 1, 1), white, bits); instances(new THREE.SphereGeometry(1, 14, 10), winter ? snowMat : white, caps);
  const lx = -1.35, lz = -8.6, lp = group(lx, height(lx, lz), lz), iron = mat(0x262b30, { metalness: .4, roughness: .5 });
  add(new THREE.CylinderGeometry(.035, .055, 2, 10), iron, 0, 1, 0, lp); add(new THREE.CylinderGeometry(.15, .09, .3, 6), new THREE.MeshBasicMaterial({ color: S.glow > .5 ? 0xffd28a : 0xf6ecd8 }), 0, 2.16, 0, lp); add(new THREE.ConeGeometry(.21, .17, 6), iron, 0, 2.39, 0, lp);
  if (winter) add(new THREE.SphereGeometry(.17, 14, 8, 0, 6.3, 0, 1.5), snowMat, 0, 2.38, 0, lp);
  if (S.glow > .5) { const l = new THREE.PointLight(0xffb765, 6, 8, 1.7); l.position.set(0, 2.1, .25); lp.add(l); glow(lx, lp.position.y + 2.16, lz + .1, 0xffb55c, 1.7); }
}
if (winter) {   // Snowman
  const sx = 1.12, sz = -7.4, g = group(sx, height(sx, sz), sz); g.rotation.y = -.2;
  for (const [y, r] of [[.42, .52], [1.08, .37], [1.58, .26]]) add(new THREE.SphereGeometry(r, 28, 22), snowMat, 0, y, 0, g);
  const coal = plain(0x20201f); for (const s of [-1, 1]) add(new THREE.SphereGeometry(.03, 8, 8), coal, s * .09, 1.66, .235, g); for (const y of [.95, 1.1, 1.25]) add(new THREE.SphereGeometry(.032, 8, 8), coal, 0, y, y === 1.25 ? .33 : .36, g);
  for (let i = -2; i < 3; i++) add(new THREE.SphereGeometry(.018, 8, 8), coal, i * .045, 1.48 + i * i * .008, .245, g);
  add(new THREE.ConeGeometry(.04, .3, 10).rotateX(Math.PI / 2), plain(0xe87a2c), 0, 1.58, .37, g);
  const sc = plain(0x2f7a55); add(new THREE.TorusGeometry(.225, .065, 10, 26).rotateX(Math.PI / 2), sc, 0, 1.36, 0, g); const tail = box(.12, .42, .05, sc, .15, 1.14, .33, g); tail.rotation.z = .12;
  add(new THREE.CylinderGeometry(.3, .3, .035, 24), mat(0x2b2b33), 0, 1.79, 0, g); add(new THREE.CylinderGeometry(.18, .2, .3, 24), mat(0x2b2b33), 0, 1.94, 0, g);
  for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(.015, .022, .75, 6), wood, s * .62, 1.3, 0, g); a.rotation.z = -s * 1.05; const b = add(new THREE.CylinderGeometry(.01, .014, .2, 5), wood, s * .84, 1.48, 0, g); b.rotation.z = -s * .2; }
}
if (!winter) {
  const blade = new THREE.BufferGeometry(); blade.setAttribute('position', new THREE.Float32BufferAttribute([-.018, 0, 0, .018, 0, 0, .02, .2, .05, .018, 0, 0, -.018, 0, 0, .02, .2, .05], 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 18 }, (_, i) => +(i % 3 === 1)), 3));
  const grass = [], ga = C(S.grass[0]), gb = C(S.grass[1]);
  for (let i = 0; i < 13000; i++) { const z = range(-21, -4), x = range(-1, 1) * (3 - z * .3); grass.push({ p: [x, height(x, z) - .01, z], r: [range(-.2, .3), range(0, 6), range(-.2, .2)], s: range(.7, 1.5), c: ga.clone().lerp(gb, rnd()).offsetHSL(0, 0, range(-.05, .05)) }); }
  instances(blade, new THREE.MeshStandardMaterial({ roughness: .9 }), grass, false);
}
if (winter) particles(5200, () => [[range(-24, 24), range(0, 20), range(-42, -3.9)], [range(.5, 1.2), rnd() * 6.3, range(.02, .055), rnd()]],
  'p.y=mod(p.y-t*q.x*.95,20.)-.6; p.x+=sin(t*.5+q.y)*.6+t*0.; p.z+=cos(t*.4+q.y)*.5; size=q.z*1.5; v=q; r=1.;', 'float a=smoothstep(.5,.12,length(c)); gl_FragColor=vec4(vec3(1.),a*.85);');
if (season === 'spring' || season === 'autumn') {
  const near = season === 'spring' ? 130 : 170, cols = S.leaf;
  particles(near, () => { const k = C(pick(cols)); return [[range(-13, 13), range(0, 9), range(-15, -4.6)], [k.r, k.g, k.b, rnd()]]; },
    `float s=.35+q.w*.5; p.y=mod(p.y-t*s,9.); p.x+=sin(t*.7+q.w*40.)*.9; p.z+=cos(t*.5+q.w*30.)*.6; size=${season === 'spring' ? '.1' : '.2'}; v=q; r=t*(1.+q.w)+q.w*20.;`,
    'float s=sin(r),k=cos(r); c=mat2(k,-s,s,k)*c; c.x/=.35+.65*abs(cos(r*1.3)); float d=length(vec2(c.x*2.2,c.y*1.15)); gl_FragColor=vec4(v.rgb,smoothstep(.5,.42,d));');
}
flush();
outdoors.position.y = -.5;   // the yard sits a step below the living room floor

/* ------------------------------------------------------------- living room */
scene = indoors;
const W = 4.4, EAVE = 3, PEAK = 4.95, BACK = -3.2, FRONT = 17, SLOPE = Math.atan2(PEAK - EAVE, W);
const oak = plain(0x7a5233, .55), darkOak = plain(0x5a3a24, .6), trim = plain(0xf3ead9, .6), cream = plain(0xf0e0c0, 1);
const cosy = winter || season === 'autumn';   // is the fire lit?
const accent = { winter: [0xb8352f, 0x2f6b48], spring: [0xf0a9bd, 0x9cc7a0], summer: [0x3f83b5, 0xf2c84b], autumn: [0xd0702c, 0x8a3b2a] }[season];
const cube = new THREE.BoxGeometry(1, 1, 1);

// Lights: warm room light, a lamp, the fire, and daylight through the window
scene.add(new THREE.HemisphereLight(cosy ? 0xffe0b8 : 0xfff3e0, 0x8a5f3f, cosy ? .75 : 1.15));
const key = new THREE.SpotLight(cosy ? 0xffd3a0 : 0xfff0dc, cosy ? 95 : 105, 0, .85, .9, 1.7); key.position.set(-1.4, 3.7, 6.2); key.target.position.set(.2, .5, -1.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .02; key.shadow.radius = 6; key.shadow.camera.near = 1; key.shadow.camera.far = 14; scene.add(key, key.target);
const fireLight = new THREE.PointLight(0xff8a3c, cosy ? 5 : 0, 7, 1.5); fireLight.position.set(3, .7, -1.75); scene.add(fireLight);
if (!cosy) { // a patch of sun on the floor
  const beam = new THREE.DirectionalLight(S.sun, 3.2); beam.position.set(-4.5, 7.5, -10.5); beam.target.position.set(.3, 0, .6); beam.castShadow = true; beam.shadow.mapSize.set(2048, 2048); beam.shadow.bias = -.0006; beam.shadow.normalBias = .02;
  Object.assign(beam.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 }); scene.add(beam, beam.target);
}

{ // Floorboards
  const bd = []; for (let x = -W + .09; x < W; x += .18) for (let z = BACK - range(0, 1.6); z < FRONT; ) { const l = range(1.3, 2.6); bd.push({ p: [x, -.02, z + l / 2], s: [.175, .04, l - .006], c: pick([0x9a6a41, 0xa67449, 0x8d5f3a, 0xb07d50, 0x94653e]) }); z += l; }
  instances(cube, new THREE.MeshStandardMaterial({ roughness: .42 }), bd); box(2 * W, .02, FRONT - BACK, darkOak, 0, -.05, (FRONT + BACK) / 2);
}
// Wallpaper
const paper = canvasTex(256, 256, x => { const [a, b, c] = { winter: ['#e8c795', '#dfb982', '#a94a3a'], spring: ['#e9e3c6', '#dfd8b4', '#d58ba0'], summer: ['#dfe6dc', '#d2dccf', '#5f93ad'], autumn: ['#e9c48c', '#deb375', '#b5622f'] }[season];
  x.fillStyle = a; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 4; i++) { x.fillStyle = b; x.fillRect(i * 64, 0, 30, 256); for (let j = 0; j < 4; j++) { x.fillStyle = c; const u = i * 64 + 47, v = j * 64 + (i % 2 ? 48 : 16); for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(u + 5 * Math.cos(k * 1.257), v + 5 * Math.sin(k * 1.257), 3.2, 0, 7); x.fill(); } x.fillStyle = '#fbe9bf'; x.beginPath(); x.arc(u, v, 2.6, 0, 7); x.fill(); } } });
paper.wrapS = paper.wrapT = THREE.RepeatWrapping; paper.repeat.set(.85, .85);
const wallMat = new THREE.MeshStandardMaterial({ map: paper, roughness: .95 });
const WL = -1.8, WR = 1.8, WB = .85, WT = 2.85, RY = 3.86, RR = .4;
{
  const back = new THREE.Shape([[-W, 0], [W, 0], [W, EAVE], [0, PEAK], [-W, EAVE]].map(p => new THREE.Vector2(...p)));
  back.holes.push(new THREE.Path([[WL, WB], [WL, WT], [WR, WT], [WR, WB]].map(p => new THREE.Vector2(...p))));
  const eye = new THREE.Path(); eye.absarc(0, RY, RR, 0, Math.PI * 2, true); back.holes.push(eye);
  add(new THREE.ExtrudeGeometry(back, { depth: .2, bevelEnabled: false, curveSegments: 40 }), wallMat, 0, 0, BACK - .2);
  const len = FRONT - BACK, side = new THREE.PlaneGeometry(len, EAVE); { const uv = side.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * EAVE); }
  for (const e of [-1, 1]) { const m = add(side, wallMat, e * W, EAVE / 2, (FRONT + BACK) / 2); m.rotation.y = -e * Math.PI / 2; box(.1, EAVE, len, cream, e * (W + .06), EAVE / 2, (FRONT + BACK) / 2); }
  // Paneling, rails and baseboards
  const pan = [];
  const panels = (put, a, b) => { for (let u = a; u + .5 < b + .01; u += .56) put(u + .25); };
  for (const [a, b] of [[-W, 2.1], [3.9, W]]) { box(b - a, .8, .03, trim, (a + b) / 2, .42, BACK + .015); box(b - a, .06, .08, trim, (a + b) / 2, .82, BACK + .04); box(b - a, .16, .05, trim, (a + b) / 2, .08, BACK + .03); }
  panels(u => pan.push({ p: [u, .47, BACK + .035], s: [.42, .48, .02] }), -W + .05, 2.05);
  for (const e of [-1, 1]) { box(.03, .8, len, trim, e * (W - .015), .42, (FRONT + BACK) / 2); box(.08, .06, len, trim, e * (W - .04), .82, (FRONT + BACK) / 2); box(.05, .16, len, trim, e * (W - .03), .08, (FRONT + BACK) / 2); for (let z = BACK + .4; z < 12; z += .56) pan.push({ p: [e * (W - .035), .47, z], s: [.02, .48, .42] }); }
  instances(cube, plain(0xfaf3e6, .55), pan);
  // Vaulted plank ceiling with rafters
  const cl = [], rf = [], sl = Math.hypot(W, PEAK - EAVE) + .15;
  for (const e of [-1, 1]) {
    const at = (d, drop) => [e * (d * Math.cos(SLOPE)) - e * drop * Math.sin(SLOPE) * 0, PEAK - d * Math.sin(SLOPE) - drop];
    for (let d = .1; d < sl; d += .2) { const [x, y] = at(d, -.05); cl.push({ p: [x, y, (FRONT + BACK) / 2], s: [.196, .05, len + .4], r: [0, 0, -e * SLOPE], c: pick([0x84583a, 0x7a5033, 0x8e6141, 0x744b2f]) }); }
    for (let z = BACK + .12; z < 12; z += 1.35) { const [x, y] = at(sl / 2, .04); rf.push({ p: [x, y, z], s: [sl, .15, .12], r: [0, 0, -e * SLOPE] }); }
    const m = box(sl + .3, .2, len + 1, darkOak, ...at(sl / 2, -.2), (FRONT + BACK) / 2); m.rotation.z = -e * SLOPE;
  }
  instances(cube, plain(0xffffff, .8), cl); instances(cube, darkOak, rf); box(.18, .24, len, darkOak, 0, PEAK - .14, (FRONT + BACK) / 2);
  box(2 * W, .2, .18, darkOak, 0, EAVE + .16, -2.1); for (const e of [-1, 1]) { const b = box(.95, .13, .14, darkOak, e * (W - .42), EAVE - .16, -2.1); b.rotation.z = e * .75; }
}
{ // The big window
  const g = group(0, 0, BACK);
  for (const x of [WL - .07, WR + .07]) box(.16, WT - WB + .16, .12, trim, x, (WT + WB) / 2, .04, g); box(3.92, .16, .14, trim, 0, WT + .08, .05, g); box(4.04, .06, .2, trim, 0, WT + .19, .07, g);
  box(4, .07, .34, trim, 0, WB - .03, .1, g); box(3.8, .12, .06, trim, 0, WB - .12, .04, g);
  for (const x of [WL + .03, -.62, .62, WR - .03]) box(.07, WT - WB, .09, trim, x, (WT + WB) / 2, -.08, g); for (const y of [WB + .03, 2.33, WT - .03]) box(WR - WL, .06, .08, trim, 0, y, -.08, g);
  for (const x of [-1.5, -1.2, -.92, -.31, 0, .31, .92, 1.2, 1.5]) box(.03, .48, .05, trim, x, 2.58, -.08, g);
  const ring = add(new THREE.TorusGeometry(RR + .03, .055, 12, 48), trim, 0, RY, .02, g); ring.scale.z = 1.3; box(.035, RR * 2, .05, trim, 0, RY, -.08, g); box(RR * 2, .035, .05, trim, 0, RY, -.08, g);
  const glass = add(new THREE.PlaneGeometry(3.6, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .04, roughness: .05, depthWrite: false }), 0, 1.85, -.1, g); glass.castShadow = false;
  if (winter) { const cold = new THREE.MeshStandardMaterial({ color: 0xe6eeff, emissive: 0x7f92c8, emissiveIntensity: .45, roughness: 1 }); add(snowPillow(3.6, .16, .14), cold, 0, WB + .04, -.15, g); for (const x of [-1.2, 0, 1.2]) add(snowPillow(1.12, .1, .05), cold, x, 2.36, -.14, g); }
  // Curtains on a brass rod
  const fabric = plain(color('curtains', cosy ? accent[0] : 0xf4ead6), .95); fabric.side = THREE.DoubleSide;
  const rod = add(new THREE.CylinderGeometry(.022, .022, 5.3, 12).rotateZ(Math.PI / 2), brass, 0, 3.02, .2, g); for (const e of [-1, 1]) add(new THREE.SphereGeometry(.05, 14, 10), brass, e * 2.68, 3.02, .2, g);
  for (const e of [-1, 1]) {
    const c = new THREE.PlaneGeometry(.68, 2.92, 60, 30), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), tie = 1 - .45 * Math.exp(-(((y + .35) / .42) ** 2)); p.setXYZ(i, x * tie + e * .34 * (1 - tie), y, .05 * Math.sin(x * 52) * (.6 + .4 * tie)); } c.computeVertexNormals();
    add(c, fabric, e * 2.24, 1.55, .2, g); box(.42, .05, .13, brass, e * 2.38, 1.2, .2, g);
  }
}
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

  const star = (x, y, z, s) => { const pos = [], P = i => { const a = i / 10 * 6.283 + Math.PI / 2, r = i % 2 ? .42 : 1; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }; for (let i = 0; i < 10; i++) { pos.push(0, 0, .3, ...P(i), ...P(i + 1), 0, 0, -.3, ...P(i + 1), ...P(i)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = add(g, new THREE.MeshStandardMaterial({ color: 0xffc94d, emissive: 0xffa62e, emissiveIntensity: .75, roughness: .25, metalness: .3 }), x, y, z); m.scale.setScalar(s); glow(x, y, z + .1, 0xffcf6b, s * 5); };
  const gift = (x, z, w, h, d, c, rib, ry) => { const g = group(x, 0, z), pm = plain(c, .55), rm = plain(rib, .35); g.rotation.y = ry; box(w, h, d, pm, 0, h / 2, 0, g); box(w + .03, h * .2, d + .03, pm, 0, h * .9, 0, g); box(w * .16, h + .012, d + .036, rm, 0, h / 2, 0, g); box(w + .036, h + .012, d * .16, rm, 0, h / 2, 0, g); bow(0, h + .07, 0, w * .26, rib, g); };

{ // Stone fireplace
  const fx = 3, g = group(fx, 0, BACK), bw = .86, D = .5, st = [], soot = plain(0x241c19, 1);
  box(1.6, 5, .04, plain(0x9d9488, 1), 0, 2.5, .0, g); for (const e of [-1, 1]) box(.36, 1, D - .06, plain(0x9d9488, 1), e * .65, .5, D / 2, g); box(1.66, 3.6, D - .06, plain(0x9d9488, 1), 0, 2.72, D / 2, g);
  const palette = [0xa89c8c, 0x8f877e, 0xbcae9a, 0x7d766f, 0x9b8a76, 0xb3a596];
  for (let y = .08; y < 4.1; y += .165) for (let u = -bw; u < bw;) { const w = range(.16, .38), m = bw - u - w < .1 ? bw : u + w, c = (u + m) / 2; if (!(y < .92 && c > -.52 && c < .52) || (y < .92 && (m < -.44 || u > .44))) st.push({ p: [fx + c, y, BACK + D - .02 + range(-.012, .012)], s: [(m - u) / 2 - .008, .076, .07], c: pick(palette) }); u = m; }
  for (const e of [-1, 1]) for (let y = .08; y < 3.9; y += .165) for (let z = .08; z < D - .05; z += .2) st.push({ p: [fx + e * bw, y, BACK + z + .07], s: [.05, .076, .095], c: pick(palette) });
  instances(pebble, plain(0xffffff, .9), st);
  box(1.06, 1, .04, soot, 0, .5, .05, g); box(1.06, .04, .5, soot, 0, .95, .26, g); for (const e of [-1, 1]) box(.03, .95, .44, soot, e * .5, .47, .24, g); box(1.1, .03, .5, soot, 0, .03, .26, g);
  for (let i = 0; i < 7; i++) add(pebble, plain(pick(palette), .9), -.45 + i * .15, .95 + .06 * (1 - ((i - 3) / 3) ** 2), D + .015, g).scale.set(.068, .12, .07);
  box(2.05, .09, .62, plain(0x857c72, .85), 0, .04, D + .27, g); // hearth
  box(2.04, .15, .34, oak, 0, 1.42, D + .1, g); box(2.12, .05, .4, darkOak, 0, 1.52, D + .11, g); for (const e of [-1, 1]) box(.14, .24, .24, oak, e * .8, 1.24, D + .06, g);
  // Andirons and logs
  const iron = plain(0x25272a, .45), bark = plain(0x4a3121, 1), top = 1.55;
  for (const e of [-1, 1]) { box(.03, .03, .4, iron, e * .24, .13, .32, g); add(lathe([[0, 0], [.03, 0], [.012, .04], [.012, .26], [.032, .3], [0, .34]], 12), iron, e * .24, .05, D - .02, g); }
  for (const [y, z, r, a, l] of [[.2, .25, .07, .1, .72], [.19, .39, .06, -.08, .66], [.31, .32, .058, .28, .6]]) { const m = add(new THREE.CylinderGeometry(r, r * 1.05, l, 12).rotateZ(Math.PI / 2), bark, 0, y, z, g); m.rotation.y = a; for (const e of [-1, 1]) { const c = add(new THREE.CylinderGeometry(r * .88, r * .88, .008, 14).rotateZ(Math.PI / 2), plain(0xd9ad78), 0, 0, 0, m); c.position.x = e * (l / 2 + .003); } }
  if (cosy) {
    const flameMat = o => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: time, o: { value: o } },
      vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec2 u; uniform float t,o; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=u; p.x+=(n(vec2(p.x*4.+o,p.y*3.-t*1.9))-.5)*.32*p.y; float x=abs(p.x-.5)*2.; float tongues=.45+.55*n(vec2(p.x*6.+o*3.,t*.9+o)); float b=n(vec2(p.x*7.+o,p.y*4.-t*2.6))*.6+n(vec2(p.x*15.,p.y*8.-t*4.2+o))*.4;
          float f=smoothstep(0.,.5,(1.-x*x)*tongues*1.15-p.y+(b-.5)*.5)*smoothstep(0.,.06,p.y); vec3 c=mix(vec3(1.,.16,.02),vec3(1.,.62,.12),smoothstep(.25,.75,f)); c=mix(c,vec3(1.,.95,.62),smoothstep(.78,1.,f)*(1.-p.y)); gl_FragColor=vec4(c*f*1.15,f); }` });
    for (const [z, o, w, hh] of [[.22, 1.7, .74, .72], [.33, 4.1, .62, .6], [.43, 8.3, .44, .4]]) { const m = add(new THREE.PlaneGeometry(w, hh), flameMat(o), 0, .14 + hh / 2, z, g); m.castShadow = m.receiveShadow = false; m.renderOrder = 3; }
    for (let i = 0; i < 16; i++) add(pebble, new THREE.MeshBasicMaterial({ color: pick([0xff5a1c, 0xff8a2c, 0xc93312]) }), range(-.3, .3), .07, range(.2, .44), g).scale.setScalar(range(.018, .035));
    glow(fx, .42, BACK + .6, 0xff7a2a, 1.9);
  } else for (const [x, z, hh] of [[-.2, .42, .2], [-.05, .47, .13], [.14, .44, .24], [.28, .47, .15]]) { add(new THREE.CylinderGeometry(.038, .038, hh, 16), plain(0xfbf3e0), x, .05 + hh / 2, z + .06, g); add(new THREE.SphereGeometry(.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), x, .08 + hh, z + .06, g).scale.y = 2; glow(fx + x, .09 + hh, BACK + z + .1, 0xffb347, .22); }
  // On the mantel
  const mz = BACK + D + .13;
  add(new THREE.CylinderGeometry(.13, .13, .07, 36).rotateX(Math.PI / 2), darkOak, 0, top + .19, .62, g); box(.34, .05, .1, darkOak, 0, top + .025, .62, g); box(.24, .1, .07, darkOak, 0, top + .08, .62, g);
  const face = add(new THREE.CircleGeometry(.105, 36), new THREE.MeshStandardMaterial({ map: canvasTex(256, 256, x => { x.fillStyle = '#fbf4e2'; x.fillRect(0, 0, 256, 256); x.translate(128, 128); x.fillStyle = '#3b2415'; x.font = 'bold 30px Georgia'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'III', 'VI', 'IX'].forEach((n, i) => x.fillText(n, Math.sin(i * 1.571) * 92, -Math.cos(i * 1.571) * 92)); for (let i = 0; i < 12; i++) if (i % 3) { x.beginPath(); x.arc(Math.sin(i * .5236) * 96, -Math.cos(i * .5236) * 96, 5, 0, 7); x.fill(); } }) }), 0, top + .19, .657, g); face.castShadow = false;
  const hands = [[.05, .012, (now.getHours() % 12 + now.getMinutes() / 60) / 12], [.08, .008, now.getMinutes() / 60]]; for (const [l, w, f] of hands) { const p = group(0, top + .19, .662, g); p.rotation.z = -f * Math.PI * 2; box(w, l, .004, plain(0x2a1a12), 0, l / 2, 0, p); }
  add(new THREE.TorusGeometry(.115, .012, 10, 40), brass, 0, top + .19, .657, g);
  for (const x of [-.84, -.72, .84]) { const hh = x === -.72 ? .16 : .24; add(lathe([[0, 0], [.05, 0], [.05, .015], [.014, .03], [.014, .07], [.032, .085], [0, .085]], 18), brass, x, top, .62, g); add(new THREE.CylinderGeometry(.018, .018, hh, 12), plain(0xfbf3e0), x, top + .085 + hh / 2, .62, g); add(new THREE.SphereGeometry(.012, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }), x, top + .105 + hh, .62, g).scale.y = 2; glow(fx + x, top + .11 + hh, BACK + .66, 0xffb347, .3); }
  // Painting: the house in the snow, from outside
  const art = canvasTex(512, 360, x => { const sky = x.createLinearGradient(0, 0, 0, 230); sky.addColorStop(0, '#2c417c'); sky.addColorStop(1, '#f0b597'); x.fillStyle = sky; x.fillRect(0, 0, 512, 360); x.fillStyle = '#8ea4d0'; x.beginPath(); x.ellipse(170, 260, 260, 90, 0, 0, 7); x.fill(); for (let i = 0; i < 13; i++) { const u = i * 42 + (i % 3) * 9, h = 70 + (i * 37) % 50; x.fillStyle = i % 2 ? '#2b4b45' : '#3a5f58'; x.beginPath(); x.moveTo(u, 245 - h); x.lineTo(u + 24, 250); x.lineTo(u - 24, 250); x.fill(); } x.fillStyle = '#eef3ff'; x.beginPath(); x.ellipse(256, 350, 380, 118, 0, 0, 7); x.fill(); x.fillStyle = '#a63c34'; x.fillRect(180, 190, 170, 80); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(160, 196); x.lineTo(205, 140); x.lineTo(330, 140); x.lineTo(370, 196); x.fill(); x.fillStyle = '#8b3b2d'; x.fillRect(305, 112, 20, 34); x.fillStyle = '#ffc868'; x.fillRect(198, 212, 56, 36); x.fillRect(312, 214, 22, 26); x.fillStyle = '#235240'; x.fillRect(272, 214, 24, 56); });
  box(1.02, .76, .06, brass, 0, 2.33, D + .07, g); box(.94, .68, .03, darkOak, 0, 2.33, D + .095, g); const pic = add(new THREE.PlaneGeometry(.86, .6), new THREE.MeshStandardMaterial({ map: art, roughness: .8 }), 0, 2.33, D + .115, g); pic.castShadow = false;
  if (christmas) {
    garland(swag([fx - 1, 1.6, mz + .2], [fx, 1.6, mz + .2], .1), .14); garland(swag([fx, 1.6, mz + .2], [fx + 1, 1.6, mz + .2], .1), .14); for (const x of [-1, 0, 1]) bow(fx + x, 1.6, mz + .3, .1);
    [[-.68, 0xb8282c], [-.24, 0x2f6b48], [.22, 0xb8282c], [.66, 0x2f6b48]].forEach(([x, c], i) => { // stockings
      const s = group(x, 1.33, D + .33, g), m = plain(c, 1); s.rotation.z = (i % 2 ? .05 : -.04); const leg = add(new THREE.CapsuleGeometry(.062, .2, 6, 16), m, 0, -.15, 0, s); leg.scale.z = .55; const foot = add(new THREE.CapsuleGeometry(.056, .09, 6, 16).rotateZ(Math.PI / 2), m, .05, -.29, 0, s); foot.scale.z = .6; foot.rotation.z = -.15;
      add(new THREE.SphereGeometry(.055, 14, 10), cream, .115, -.3, 0, s).scale.z = .62; const cuff = add(new THREE.CapsuleGeometry(.045, .09, 6, 14).rotateZ(Math.PI / 2), plain(0xfffaf0, 1), 0, -.02, 0, s); cuff.scale.z = .8; add(new THREE.TorusGeometry(.02, .004, 6, 14), brass, 0, .045, 0, s); });
  }
  // Basket of logs
  const bk = group(-1.33, 0, .62, g); add(lathe([[0, 0], [.17, 0], [.21, .12], [.22, .24], [.2, .24], [.19, .13], [0, .03]], 28), plain(0xb07b45, .9), 0, 0, 0, bk); for (let y = .04; y < .24; y += .035) add(new THREE.TorusGeometry(.18 + y * .19, .013, 6, 36).rotateX(Math.PI / 2), plain(y * 100 % 7 < 3.5 ? 0x8f5f33 : 0xc18a52, .9), 0, y, 0, bk);
  for (const [x, z, a] of [[-.07, 0, .12], [.07, .03, -.16], [0, -.07, .05], [.02, .08, .3]]) { const l = add(new THREE.CylinderGeometry(.045, .048, .42, 10), bark, x, .27, z, bk); l.rotation.z = a; l.rotation.x = z * 2; const e = add(new THREE.CylinderGeometry(.039, .039, .006, 12), plain(0xe0b884), 0, .213, 0, l); }
}

/* ------------------------------------------------------------------ family */
// Flat grey silhouettes, the same family that Mom's page shows from outside.
const F = 0, SHADE = new THREE.MeshBasicMaterial({ color: 0x55575e, toneMapped: false });
const room = group(0, 0, -5.05); room.scale.setScalar(1.24);
{ // Couch
  const c = group(.02, 0, 3.02, room), fab = plain(0xe3d0ac, 1), fab2 = plain(0xeedfc2, 1), pad = (x, y, z, w, h, d, m) => { const o = add(pebble, m, x, y, z, c); o.scale.set(w / 2, h / 2, d / 2); return o; };
  pad(0, .2, .08, 1.86, .26, .64, fab); pad(0, .48, -.22, 1.86, .74, .2, fab);
  for (const e of [-1, 1]) { pad(e * .43, .36, .12, .86, .14, .58, fab2); pad(e * .43, .59, -.11, .84, .46, .15, fab2); pad(e * .95, .36, .08, .19, .5, .68, fab); add(lathe([[0, 0], [.018, 0], [.03, .08], [0, .08]], 12), darkOak, e * .82, 0, .36, c); const p = pad(e * .72, .57, .06, .3, .3, .12, plain(accent[e > 0 ? 0 : 1], 1)); p.rotation.set(-.2, 0, e * .25); }
}
const shape = (geo, x, y, z, g) => { const m = add(geo, SHADE, x, y, z, g); m.castShadow = m.receiveShadow = false; return m; };
const limb = (a, b, r1, r2, g) => { // a rounded, tapering limb from a to b
  const A = V(...a), d = V(...b).sub(A), m = shape(new THREE.CylinderGeometry(r2, r1, d.length(), 16), 0, 0, 0, g); m.quaternion.setFromUnitVectors(UP, d.clone().normalize()); m.position.copy(A).addScaledVector(d, .5);
  shape(new THREE.SphereGeometry(r1, 16, 12), ...a, g); shape(new THREE.SphereGeometry(r2, 16, 12), ...b, g);
};
const oval = (x, y, z, a, b, c, g) => { const m = shape(new THREE.SphereGeometry(1, 24, 18), x, y, z, g); m.scale.set(a, b, c); return m; };

const heads = [];
function parent(x, s, long) { // s: which side the other parent is on
  const g = group(x, F + .43, 3.12, room), w = long ? .9 : 1;
  oval(0, .06, 0, .155 * w, .12, .13, g); limb([0, .08, 0], [s * .01, .34, -.02], .125 * w, .14 * w, g); limb([-.125 * w, .39, -.02], [.125 * w, .39, -.02], .06, .06, g); limb([s * .01, .4, -.02], [s * .02, .52, 0], .046, .042, g);
  for (const e of [-1, 1]) { const kx = e * .1 + s * .03; limb([e * .08, .04, .04], [kx, .05, .4], .078 * w, .06, g); limb([kx, .05, .4], [kx + e * .01, -.36, .42], .056, .038, g); oval(kx + e * .015, -.39, .47, .042, .035, .085, g); }
  const h = group(s * .025, .635, .01, g); h.rotation.z = -s * .13; heads.push({ h, z: -s * .13, o: x * 5 });
  oval(0, 0, 0, .092, .115, .1, h);
  if (long) { oval(0, .025, -.02, .112, .112, .11, h); for (const e of [-1, 1]) limb([e * .085, .03, -.02], [e * .1, -.17, -.02], .036, .026, h); }
  else { oval(.01, .055, -.01, .103, .083, .105, h); for (const e of [-1, 1]) oval(e * .094, -.005, 0, .016, .028, .02, h); }
  return g;
}
const dad = parent(-.22, 1, false), mom = parent(.26, -1, true);
limb([.15, .39, -.03], [.36, .4, -.09], .05, .042, dad); limb([.36, .4, -.09], [.62, .33, -.04], .042, .036, dad); // arm around Mom
limb([-.17, .38, 0], [-.23, .17, .06], .05, .042, dad); limb([-.23, .17, .06], [-.11, .1, .22], .04, .033, dad);
for (const e of [-1, 1]) { limb([e * .15, .37, 0], [e * .19, .17, .08], .044, .037, mom); limb([e * .19, .17, .08], [e * .03, .1, .22], .035, .03, mom); }

const kids = [];
function kid(x, face, k, girl) { // drawn facing +x, then turned
  const g = group(x, F, 3.98, room); g.scale.set(k * face, k, k);
  for (const [hx, fx, z] of [[.02, .15, .05], [-.02, -.15, -.05]]) { const kn = [(hx + fx) / 2 + .045, .26, z]; limb([hx, .5, z], kn, .062, .048, g); limb(kn, [fx, .05, z], .046, .034, g); oval(fx + .045, .03, z, .085, .032, .04, g); }
  oval(0, .52, 0, .088, .085, .1, g); limb([0, .52, 0], [.02, .77, 0], .083, .08, g); limb([.02, .8, 0], [.028, .9, 0], .038, .036, g);
  if (girl) { const sk = shape(new THREE.CylinderGeometry(.085, .17, .24, 20), 0, .49, 0, g); sk.scale.z = .9; }
  oval(.04, 1.0, 0, .108, .118, .1, g); oval(.147, .985, 0, .018, .016, .016, g); oval(.02, 1.035, 0, .118, .1, .108, g);
  if (girl) { oval(-.115, 1.07, 0, .035, .035, .035, g); limb([-.13, 1.06, 0], [-.2, .9, 0], .042, .02, g); } else oval(.095, 1.09, 0, .05, .035, .07, g);
  const arms = [.075, -.075].map(z => { const a = group(.02, .8, z, g); limb([0, 0, 0], [.17, -.035, 0], .038, .033, a); limb([.17, -.035, 0], [.34, .01, -z * .35], .031, .026, a); oval(.37, .015, -z * .4, .034, .03, .022, a); return a; });
  kids.push({ g, arms, x, face, k });
}
kid(-1.22, 1, 1.0, false); kid(1.3, -1, .92, true);
const ball3 = add(new THREE.SphereGeometry(.078, 24, 18), new THREE.MeshStandardMaterial({ color: 0xe03a33, emissive: 0x6b1210, roughness: .5 }), 0, 0, 3.98, room); ball3.castShadow = false;
// One toss: wind up, release, a high arc, catch, then the other way.
const REST = .12, UPSWING = .95, mix = (a, b, f) => a + (b - a) * f;
const hand = (c, a) => [c.x + c.face * c.k * (.02 + .41 * Math.cos(a)), F + c.k * (.83 + .41 * Math.sin(a))];
function playCatch(t) {
  const turn = t / 1.5, from = kids[Math.floor(turn) % 2], to = kids[(Math.floor(turn) + 1) % 2], p = turn % 1, hold = .36;
  let a, b = REST;
  if (p < hold) { const q = p / hold; a = q < .55 ? mix(REST, -.55, smooth(0, .55, q)) : mix(-.55, UPSWING, smooth(.55, 1, q)); const h = hand(from, a); ball3.position.x = h[0]; ball3.position.y = h[1]; }
  else {
    const q = (p - hold) / (1 - hold), h0 = hand(from, UPSWING), h1 = hand(to, REST); a = mix(UPSWING, REST, smooth(.1, .8, q)); b = REST + .3 * Math.sin(Math.PI * q);
    ball3.position.x = mix(h0[0], h1[0], q); ball3.position.y = mix(h0[1], h1[1], q) + 4 * .42 * q * (1 - q); ball3.rotation.z = -from.face * q * 5;
  }
  from.arms.forEach(m => m.rotation.z = a); to.arms.forEach(m => m.rotation.z = b);
  from.g.rotation.z = from.face * -.06 * Math.max(0, a); to.g.rotation.z = 0;
}


{ // Soft shadows under the family, since the silhouettes themselves are flat
  const soft = canvasTex(128, 128, x => { const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(30,14,6,.55)'); g.addColorStop(1, 'rgba(30,14,6,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), m = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false });
  for (const [x, z, w, d] of [[-1.2, 3.98, .8, .45], [1.28, 3.98, .75, .45], [0, 3.62, 1.1, .4]]) { const s = add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, .022, z, room); s.castShadow = s.receiveShadow = false; s.renderOrder = 1; }
}

/* --------------------------------------------------------------- furniture */
{ // Braided oval rug
  const cols = { winter: ['#8f2a2a', '#e7d3ac', '#2f5a45', '#c89a5a'], spring: ['#cf8ea2', '#f1e6cf', '#8fb596', '#e3c98d'], summer: ['#3f7ba6', '#f3ead4', '#7fb0c9', '#e6c65a'], autumn: ['#a5502a', '#ecd2a0', '#6b3a2a', '#d29a45'] }[season];
  const tex = canvasTex(1024, 1024, x => { for (let r = 512; r > 0; r -= 16) { x.fillStyle = cols[Math.floor(r / 48) % 4]; x.beginPath(); x.arc(512, 512, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(40,20,10,.3)'; x.lineWidth = 2; x.stroke(); for (let a = 0; a < 6.283; a += 14 / Math.max(r, 14)) { x.strokeStyle = 'rgba(40,20,10,.22)'; x.beginPath(); x.moveTo(512 + Math.cos(a) * r, 512 + Math.sin(a) * r); x.lineTo(512 + Math.cos(a + 8 / Math.max(r, 20)) * (r - 15), 512 + Math.sin(a + 8 / Math.max(r, 20)) * (r - 15)); x.stroke(); } } });
  const rug = add(new THREE.CircleGeometry(1, 90).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }), 0, .012, .35); rug.scale.set(2.5, 1, 1.75); rug.castShadow = false;
}
{ // Coffee table with a snack for Santa
  const g = group(0, 0, 1.15); add(new THREE.CylinderGeometry(.62, .6, .045, 48), oak, 0, .36, 0, g).scale.z = .66; add(new THREE.CylinderGeometry(.52, .52, .03, 40), oak, 0, .13, 0, g).scale.z = .6;
  for (const [x, z] of [[-.42, .2], [.42, .2], [-.42, -.2], [.42, -.2]]) add(lathe([[.02, 0], [.028, .06], [.018, .12], [.032, .2], [.02, .27], [.032, .34]], 12), oak, x, 0, z, g);
  add(lathe([[0, 0], [.09, 0], [.15, .022], [.15, .028], [0, .01]], 32), plain(0xfdfaf2, .25), -.16, .383, .06, g);
  const ck = plain(0xc98d4f, .9), chip = plain(0x4a2a18, .6); for (const [x, y, z] of [[-.21, .405, .05], [-.12, .405, .1], [-.15, .405, .0], [-.17, .43, .055]]) { add(new THREE.CylinderGeometry(.042, .045, .018, 18), ck, x, y, z, g); for (let i = 0; i < 5; i++) add(new THREE.SphereGeometry(.007, 6, 5), chip, x + range(-.028, .028), y + .01, z + range(-.028, .028), g); }
  if (season === 'summer') { add(new THREE.CylinderGeometry(.034, .028, .13, 18), plain(0xf6d95c, .2), .1, .45, .1, g); add(new THREE.TorusGeometry(.022, .009, 8, 16), plain(0xf2c93a, .5), .13, .52, .1, g); } else { add(new THREE.CylinderGeometry(.034, .029, .12, 18), plain(0xffffff, .15), .08, .443, .12, g); }
  add(new THREE.CylinderGeometry(.045, .04, .09, 20), plain(accent[0], .35), .27, .43, .02, g); add(new THREE.TorusGeometry(.026, .008, 8, 16), plain(accent[0], .35), .32, .43, .02, g); add(new THREE.CylinderGeometry(.038, .038, .005, 18), plain(0x5b3320), .27, .473, .02, g); for (const [x, z] of [[-.012, .01], [.014, -.006], [0, -.018]]) box(.018, .014, .018, plain(0xfffaf2), .27 + x, .48, .02 + z, g);
  box(.22, .025, .16, plain(0x2f5a78, .7), -.02, .397, -.16, g).rotation.y = .2; box(.2, .025, .15, plain(0xa33b36, .7), -.02, .422, -.16, g).rotation.y = -.1;
}
{ // Dad's armchair by the fire, with a side table
  const g = group(2.95, 0, .15); g.rotation.y = -.95; const lea = plain(color('chair', 0x7c3f27), .5), pad = (x, y, z, w, h, d) => { const m = add(pebble, lea, x, y, z, g); m.scale.set(w / 2, h / 2, d / 2); return m; };
  pad(0, .24, 0, .86, .28, .8); pad(0, .43, .06, .62, .18, .66); pad(0, .72, -.32, .84, .92, .22); for (const e of [-1, 1]) { pad(e * .41, .46, .02, .19, .42, .8); add(lathe([[0, 0], [.02, 0], [.035, .11], [0, .11]], 12), darkOak, e * .34, 0, .32, g); add(lathe([[0, 0], [.02, 0], [.035, .11], [0, .11]], 12), darkOak, e * .34, 0, -.3, g); }
  const buttons = []; for (const y of [.75, .95]) for (const x of [-.24, -.08, .08, .24]) add(new THREE.SphereGeometry(.014, 8, 6), brass, x, y, -.205, g); const cu = add(pebble, plain(accent[1], 1), .05, .64, -.12, g); cu.scale.set(.17, .16, .06); cu.rotation.set(-.3, .1, .2);
  const t = group(3.95, 0, -.75); add(new THREE.CylinderGeometry(.24, .24, .03, 32), oak, 0, .58, 0, t); add(lathe([[.12, 0], [.03, .05], [.025, .3], [.04, .4], [.03, .57]], 16), oak, 0, 0, 0, t);
  add(lathe([[0, 0], [.07, 0], [.075, .02], [.03, .05], [.05, .14], [.055, .2], [.015, .26], [.012, .34]], 20), brass, 0, .6, 0, t); const shade = new THREE.MeshBasicMaterial({ color: cosy ? 0xffdca0 : 0xfff2d6, side: THREE.DoubleSide }); add(new THREE.CylinderGeometry(.09, .18, .2, 28, 1, true), shade, 0, 1, 0, t).castShadow = false; glow(3.9, 1, -.62, 0xffc070, 1.1); const l = new THREE.PointLight(0xffc27a, cosy ? 3.6 : 1.4, 4.5, 1.6); l.position.set(3.8, 1.05, -.6); scene.add(l);
}
{ // Bookcase on the left wall
  const g = group(-W + .2, 0, .15); g.rotation.y = Math.PI / 2; for (const x of [-.8, .8]) box(.05, 2.2, .34, oak, x, 1.1, 0, g); box(1.66, .06, .38, oak, 0, 2.22, 0, g); box(1.6, 2.2, .02, darkOak, 0, 1.1, -.15, g); const bk = [];
  g.updateMatrixWorld(true); const q = new THREE.Quaternion(); g.getWorldQuaternion(q);
  for (let r = 0; r < 5; r++) { const y = .1 + r * .42; box(1.58, .04, .32, oak, 0, y, 0, g); for (let x = -.74; x < .7;) { if (rnd() < .07) { x += range(.08, .2); continue; } const w = range(.03, .06), h = range(.22, .34), p = g.localToWorld(V(x + w / 2, y + .02 + h / 2, range(-.01, .03))); bk.push({ p: p.toArray(), q, s: [w - .003, h, .22], c: pick([0xa33b36, 0x2f5d4a, 0x3f6fa3, 0xd8a43c, 0x7a4a68, 0xe7dcc4, 0x54402f, 0x26455e]) }); x += w; } }
  instances(cube, plain(0xffffff, .75), bk);
}
for (const [z, y, w, h, c] of [[-.2, 1.75, .5, .62, 0x9db8a4], [.6, 1.95, .42, .34, 0xd9a86a], [.6, 1.5, .42, .34, 0x8fa9c4]]) { box(.04, h, w, darkOak, W - .03, y, z); box(.03, h - .08, w - .08, trim, W - .045, y, z); box(.03, h - .22, w - .2, plain(c), W - .055, y, z); }

// The corner: a Christmas tree with a toy train, or a big leafy plant
const TX = -3, TZ = -1.85, train = [];
if (christmas) {
  const top = christmasTree(TX, .02, TZ, 2.95, .98, 17, 13, false); star(TX, top + .15, TZ, .2);
  tipsExtra();
  add(new THREE.CylinderGeometry(.72, .78, .03, 48), plain(0xa82a2c, 1), TX, .02, TZ).castShadow = false; add(new THREE.TorusGeometry(.75, .035, 8, 60).rotateX(Math.PI / 2), plain(0xfffaf0, 1), TX, .03, TZ);
  { const l = new THREE.PointLight(0xffb070, 3, 3.5, 1.7); l.position.set(TX + .7, 1.2, TZ + 1.5); scene.add(l); }
  gift(TX + .05, TZ + .72, .36, .27, .3, 0x2b5f9e, 0xf4f0e4, .25); gift(TX + .5, TZ + .55, .28, .38, .28, 0xc4262b, 0xe8b84a, -.3); gift(TX - .4, TZ + .66, .32, .2, .28, 0x2f7a55, 0xc4262b, -.15); gift(TX + .72, TZ + .18, .26, .2, .26, 0xf0e2c4, 0x2f7a55, .5); gift(TX - .68, TZ + .35, .24, .32, .24, 0x8a3b70, 0xf4f0e4, .3); gift(TX + .28, TZ + .88, .18, .13, .18, 0xe0a93a, 0xc4262b, .7);
  // Toy train on a loop of track
  const R = 1.16, rail = gloss(0xb9bec6, .3, .9), ties = []; for (const r of [R - .045, R + .045]) add(new THREE.TorusGeometry(r, .007, 6, 120).rotateX(Math.PI / 2), rail, TX, .035, TZ); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; ties.push({ p: [TX + Math.cos(a) * R, .018, TZ + Math.sin(a) * R], s: [.15, .014, .03], r: [0, -a, 0] }); } instances(cube, darkOak, ties);
  const wheel = new THREE.CylinderGeometry(.03, .03, .012, 16).rotateX(Math.PI / 2), black = plain(0x22262a, .4), wheels = (g, xs) => { for (const x of xs) for (const z of [-.05, .05]) add(wheel, black, x, .03, z, g); };
  const car = c => { const g = group(); g.scale.setScalar(1.25); train.push(g); box(.2, .025, .09, black, 0, .055, 0, g); return g; };
  { const g = car(), m = plain(0xb8282c, .35), gr = plain(0x24563f, .35); add(new THREE.CylinderGeometry(.04, .04, .13, 20).rotateZ(Math.PI / 2), gr, .03, .11, 0, g); add(new THREE.CylinderGeometry(.043, .043, .012, 20).rotateZ(Math.PI / 2), brass, .095, .11, 0, g); box(.07, .11, .09, m, -.065, .125, 0, g); box(.09, .014, .11, black, -.065, .187, 0, g); add(lathe([[0, 0], [.014, 0], [.012, .04], [.024, .06], [0, .06]], 14), black, .065, .145, 0, g); add(new THREE.SphereGeometry(.016, 12, 8), brass, .015, .152, 0, g); add(new THREE.SphereGeometry(.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }), .104, .115, 0, g); wheels(g, [-.065, 0, .06]); }
  for (const c of [0x3f6fa3, 0xe0a93a, 0x2f6b48]) { const g = car(); box(.18, .06, .085, plain(c, .45), 0, .098, 0, g); wheels(g, [-.055, .055]); if (c === 0x3f6fa3) for (let i = 0; i < 9; i++) add(pebble, plain(0x2b2b2e), range(-.07, .07), .132, range(-.025, .025), g).scale.setScalar(.017); else if (c === 0xe0a93a) { box(.06, .05, .06, plain(0xc4262b), -.04, .15, 0, g); box(.055, .04, .055, plain(0x2f7a55), .035, .147, 0, g); } else for (let i = 0; i < 3; i++) add(new THREE.CylinderGeometry(.018, .018, .16, 10).rotateZ(Math.PI / 2), oak, 0, .14 + (i === 2 ? .028 : 0), i === 2 ? 0 : (i - .5) * .038, g); }
  // Garlands and lights
  garland(swag([-2, WT + .1, BACK + .2], [0, WT + .1, BACK + .2], .16)); garland(swag([0, WT + .1, BACK + .2], [2, WT + .1, BACK + .2], .16)); for (const x of [-2, 0, 2]) bow(x, WT + .1, BACK + .32, .14);
  garland(swag([-W + .3, EAVE + .1, -1.98], [-W / 2, EAVE + .1, -1.98], .16), .15); garland(swag([-W / 2, EAVE + .1, -1.98], [0, EAVE + .1, -1.98], .16), .15); garland(swag([0, EAVE + .1, -1.98], [W / 2, EAVE + .1, -1.98], .16), .15); garland(swag([W / 2, EAVE + .1, -1.98], [W - .3, EAVE + .1, -1.98], .16), .15); for (const x of [-1, 0, 1]) bow(x * W / 2, EAVE + .12, -1.86, .13);
  for (const x of [-1.25, 1.25]) { add(lathe([[0, 0], [.05, 0], [.05, .015], [.014, .03], [.014, .05], [.03, .06], [0, .06]], 16), brass, x, WB, BACK + .14); add(new THREE.CylinderGeometry(.018, .018, .2, 12), plain(0xfbf3e0), x, WB + .16, BACK + .14); glow(x, WB + .29, BACK + .18, 0xffb347, .34); }
  instances(new THREE.SphereGeometry(1, 16, 12), gloss(0xffffff, .12, .55), balls.filter(b => b.s > .03)); instances(new THREE.SphereGeometry(1, 6, 5), gloss(0xffffff, .12, .55), balls.filter(b => b.s <= .03), false); instances(new THREE.CylinderGeometry(1, 1, 1, 10), brass, caps);
} else {
  add(lathe([[0, 0], [.2, 0], [.29, .4], [.31, .42], [.31, .48], [.27, .48], [.26, .42], [0, .4]], 32), plain(0xb9623a, .8), TX, 0, TZ); const lv = [], stem = plain(0x6a4c33);
  for (let i = 0; i < 5; i++) { const a = i * 1.256, h = range(1.5, 2.3), c = new THREE.CatmullRomCurve3([V(TX, .4, TZ), V(TX + Math.cos(a) * .12, h * .6, TZ + Math.sin(a) * .12), V(TX + Math.cos(a) * .42, h, TZ + Math.sin(a) * .36)]); add(new THREE.TubeGeometry(c, 14, .016, 7), stem); for (let k = 0; k < 15; k++) { const p = c.getPoint(.32 + k * .049); lv.push({ p: p.toArray(), r: [range(-.7, .1), k * 2.4 + i, range(-.3, .3)], s: range(.3, .46), c: pick([0x2f6d3c, 0x3f8248, 0x28603a, 0x4c9150]) }); } }
  instances(leafGeo, leafMat, lv);
}
function tipsExtra() { const s = [...balls]; for (const b of s.filter(b => b.s > .03)) if (rnd() < .12) bow(b.p[0], b.p[1] + b.s, b.p[2] + .04, .055); }
if (!christmas) { // something fresh on the sill and hearth
  const vase = (x, y, z, k) => { add(lathe([[0, 0], [.05, 0], [.08, .08], [.05, .17], [.06, .2], [.045, .19], [0, .15]], 24), plain(accent[1], .3), x, y, z).scale.setScalar(k); const c = season === 'summer' ? [0xffc42b] : season === 'spring' ? [0xf2607d, 0xffd84a, 0xffffff, 0xb48be0] : season === 'autumn' ? [0xd9652b, 0xe8942f, 0xb93a26] : [0xf4efe4, 0xc9302f];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .03 + i * .011, p = V(x + Math.cos(a) * r * k * 1.2, y + (.32 + (i % 3) * .05) * k, z + Math.sin(a) * r * k); const st = add(new THREE.CylinderGeometry(.005, .005, .22 * k, 5), plain(0x4f8a3c), (p.x + x) / 2, p.y - .1 * k, (p.z + z) / 2); add(new THREE.SphereGeometry(.036 * k, 14, 10), plain(pick(c), .6), p.x, p.y, p.z).scale.y = season === 'spring' ? 1.35 : .8; if (season === 'summer') add(new THREE.SphereGeometry(.018 * k, 10, 8), plain(0x5b3516), p.x, p.y + .005, p.z + .025 * k); } };
  vase(-1.2, WB, BACK + .14, 1.25); vase(.28, .383, 1.02, .8); vase(3.55, 1.55, BACK + .62, 1);
  if (season === 'autumn') { const rib = new THREE.SphereGeometry(1, 40, 20), p = rib.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = .9 + .1 * Math.abs(Math.cos(a * 5)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * .76, p.getZ(i) * k); } rib.computeVertexNormals(); for (const [x, y, z, r] of [[2.2, .09, -2.3, .19], [3.8, .09, -2.25, .23], [3.5, .09, -2.05, .13], [1.2, WB, BACK + .14, .1], [2.3, 1.55, BACK + .62, .08]]) { add(rib, plain(pick([0xe0752a, 0xd8651f, 0xeb8d38]), .55), x, y + r * .72, z).scale.setScalar(r); add(new THREE.CylinderGeometry(.06, .1, .4, 7), plain(0x6f6a3a), x, y + r * 1.5, z).scale.setScalar(r * 1.2); } }
}
flush();

/* ---------------------------------------------------------------- renderer */
const canvas = document.getElementById('scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { document.getElementById('fallback').hidden = false; }
if (renderer) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = S.exposure * 1.12; renderer.autoClear = false;
  { // Reflections of a warm room
    const env = new THREE.Scene(); env.background = C(0x6b472e); const bright = new THREE.MeshBasicMaterial({ color: 0xffd9a0 }); bright.color.multiplyScalar(5);
    for (const [x, y, z] of [[6, 3, 5], [-7, 6, 4], [2, 8, 5]]) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), bright); m.position.set(x, y, z); env.add(m); }
    const pm = new THREE.PMREMGenerator(renderer), map = pm.fromScene(env, 0, .1, 900).texture; for (const m of shiny) { m.envMap = map; m.envMapIntensity = 1.1; m.needsUpdate = true; } pm.dispose();
  }
  const camera = new THREE.PerspectiveCamera(45, 1, .1, 600), controls = new OrbitControls(camera, canvas), START = .06;
  Object.assign(controls, { enableDamping: true, dampingFactor: .06, enablePan: false, minAzimuthAngle: -.36, maxAzimuthAngle: .36, minPolarAngle: 1.32, maxPolarAngle: 1.6, minDistance: 3.1, rotateSpeed: .35, zoomSpeed: .6 });
  const title = document.querySelector('main'), home = V(0, 0, 0), family = V(0, .95, -1.1), goal = V(0, 0, 0); let far = 7;
  let touched = false; controls.addEventListener('start', () => touched = true);
  function fit() {
    const w = innerWidth, h = innerHeight, tall = w / h < 1; camera.aspect = w / h; camera.fov = tall ? 54 : 45; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
    const tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(7.1, (tall ? 2.35 : 3.6) / (tan * camera.aspect));
    far = d; home.set(tall ? -.1 : 0, tall ? 2.2 : 1.86, -1.1); controls.maxDistance = d; camera.updateProjectionMatrix(); scaleU.value = h * renderer.getPixelRatio() / (2 * tan);
    if (!touched) { controls.target.copy(home); camera.position.set(home.x + Math.sin(START) * d, home.y + d * .035, home.z + Math.cos(START) * d); }
  }
  addEventListener('resize', fit); fit();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, clock = new THREE.Clock();
  let t = 30, first = true;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .1); if (!still) t += dt;
    time.value = t; sky.material.uniforms.t.value = t;
    playCatch(t); for (const p of heads) p.h.rotation.z = p.z + .035 * Math.sin(t * .7 + p.o);
    fireLight.intensity = cosy ? 5 * (1 + .12 * Math.sin(t * 7.3) + .1 * Math.sin(t * 11.9 + 1) + .06 * Math.sin(t * 23)) : 0;
    train.forEach((g, i) => { const a = -t * .42 + i * .235; g.position.set(TX + Math.cos(a) * 1.16, .03, TZ + Math.sin(a) * 1.16); g.rotation.y = -a + Math.PI / 2; });
    if (!touched && !still) { const a = START + .06 * Math.sin((t - 30) * .12), o = camera.position.clone().sub(controls.target), r = Math.hypot(o.x, o.z); camera.position.set(controls.target.x + Math.sin(a) * r, camera.position.y, controls.target.z + Math.cos(a) * r); }
    // Zooming in heads for the family on the couch.
    goal.lerpVectors(family, home, smooth(3.4, far * .97, camera.position.distanceTo(controls.target))).sub(controls.target).multiplyScalar(.12); controls.target.add(goal); camera.position.add(goal);
    title.style.opacity = smooth(far * .5, far * .75, camera.position.distanceTo(controls.target));
    controls.update();
    renderer.clear(); if (first) renderer.shadowMap.needsUpdate = true; renderer.render(outdoors, camera);
    renderer.clearDepth(); if (first) renderer.shadowMap.needsUpdate = true; renderer.render(indoors, camera);
    if (first) { first = false; canvas.classList.add('ready'); }
  });
}
