import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, E, S, init as initMat, tex, exterior, interior, innerGlass, propMat, siteMat, siteLamps, lobbyMats, waterMats, grassMat } from './materials.js?v=17';
import { buildSite } from './site.js?v=17';
import { buildWalk } from './walk.js?v=17';
import { buildRoads } from './traffic.js?v=17';

const $ = s => document.querySelector(s), A = 'a/';
const WHATSAPP = '919156362517', ORANGE = '#f26b1f';
const FIRST = location.hash;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// ------------------------------------------------------------------ renderer
const GAIN = 1.65; const canvas = $('#gl'), view = $('#view');
const phone = !location.hash.includes("desk") && matchMedia('(max-width:820px)').matches || navigator.maxTouchPoints > 1 && innerWidth < 1100;
let gl; try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch (e) { document.querySelector('#loadt').textContent = 'This browser cannot show 3D. Turn on hardware acceleration, or open the link in Chrome.'; throw e; }
{ const g = gl.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); if (/SwiftShader|llvmpipe|Basic Render/i.test(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : '')) S.a2c = false; }
const PR = Math.min(devicePixelRatio, phone ? 1.5 : 1.75);
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .8;
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c3cfd6', 300, 9000);
const cam = new THREE.PerspectiveCamera(34, 1, .08, 24000);
const orbit = new OrbitControls(cam, canvas);
Object.assign(orbit, { enableDamping: !calm, dampingFactor: .07, enablePan: false, autoRotate: !calm, autoRotateSpeed: .45, zoomSpeed: .7, rotateSpeed: .6 });
let dirty = 2; const redraw = (n = 2) => { dirty = Math.max(dirty, n); };
orbit.addEventListener('change', () => redraw());

// ------------------------------------------------------------------ loading
const mgr = new THREE.LoadingManager(); initMat(mgr, A, Math.min(phone ? 4 : 12, gl.capabilities.getMaxAnisotropy())); let loaded = false; mgr.onStart = () => loaded = false; mgr.onLoad = () => { loaded = true; let again = false; for (const [k, q] of Object.entries(shots)) if (q.early) { delete shots[k]; again = true; } if (again && st.k) { if (inside()) probeEnv(st.k); else setEnv(st.k); } gEnv.tag = null; if (grounds && st.mode !== 'load') setTimeout(groundsEnv, 60); redraw(3); }; mgr.onProgress = () => redraw();
let got = 0, want = 1; const bar = () => { $('#loadb').style.width = Math.min(100, got / want * 100) + '%'; };
async function bytes(url, count) {
  const r = await fetch(A + url + '?v=17'); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!count || !r.body) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; bar(); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
const gltf = new GLTFLoader();
// models travel as base64 text so that they also load for visitors on a public link
const glb = async (url, count) => { const t = JSON.parse(new TextDecoder().decode(await bytes(url.replace('.glb', '.model.json'), count))).glb, s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return (await gltf.parseAsync(b.buffer, '')).scene; };
const json = async url => (await fetch(A + url + '?v=17')).json();
const image = (url, srgb, flip = false) => new Promise((ok, no) => new THREE.TextureLoader().load(A + url + '?v=17', t => { t.flipY = flip; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));
// geometry travels gzipped inside a small JSON file
async function pack(n, count) {
  const z = JSON.parse(new TextDecoder().decode(await bytes(n + '.pack.json', count))).gz, s = atob(z), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}
function reader(buf, off = 0) { const pad = n => (n + 3) & ~3; return { u16: n => { const a = new Uint16Array(buf, off, n); off += pad(n * 2); return a; }, i8: n => { const a = new Int8Array(buf, off, n); off += pad(n); return a; }, u8: n => { const a = new Uint8Array(buf, off, n); off += pad(n); return a; }, u32: n => { const a = new Uint32Array(buf, off, n); off += n * 4; return a; }, f32: n => { const a = new Float32Array(buf, off, n); off += n * 4; return a; } }; }
const box16 = (a, lo, hi, n) => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const k = i % n; o[i] = lo[k] + (hi[k] - lo[k]) * a[i] / 65535; } return o; };
function geom(buf, p, zup) {   // one part: position, uv, light uv, normal, index
  const r = reader(buf, p.off), P = box16(r.u16(p.nv * 3), p.lo, p.hi, 3), T = box16(r.u16(p.nv * 2), p.ulo, p.uhi, 2), L = p.lm ? r.u16(p.nv * 2) : null, N = Float32Array.from(r.i8(p.nv * 3), v => v / 127), I = (p.nv > 65535 && zup ? r.u32 : r.u16)(p.nf * 3), g = new THREE.BufferGeometry();
  if (zup) for (const a of [P, N]) for (let i = 0; i < a.length; i += 3) { const y = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = -y; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); if (L) g.setAttribute('lm', new THREE.BufferAttribute(L, 2, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
}

// ------------------------------------------------------------------ sky, sun, environment
const SUN = V3(.62, 1.2275, .92).normalize(), LAND = new THREE.Color('#8f9280');
const skyU = { day: { value: null }, eve: { value: null }, gain: { value: 1 }, calmer: { value: 0 }, haze: { value: new THREE.Color() }, sd: { value: SUN }, sc: { value: V3(1, 1, 1) }, w: { value: new THREE.Vector4(0, 0, 0, 0) }, rt: { value: new THREE.Vector2(-.0607, -.339) } };
// w: evening picture, low sun, night, daylight. rt: how far both pictures are turned
const sky = new THREE.Mesh(new THREE.SphereGeometry(15000, 48, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D day,eve; uniform float gain,calmer; uniform vec3 haze,sd,sc; uniform vec4 w; uniform vec2 rt; varying vec3 d;
    vec3 get(sampler2D s,vec3 n,float rot){ float el=asin(clamp(n.y,-1.,1.)); float a=atan(n.z,n.x)/6.2831853+.5+rot; vec2 uv=vec2(a,clamp(1.-max(el,.002)*.63661977,0.,.998)); vec2 gx=dFdx(uv),gy=dFdy(uv); if(abs(gx.x)>.5)gx.x=0.; if(abs(gy.x)>.5)gy.x=0.; vec3 t=textureGrad(s,uv,gx,gy).rgb; return t*t*5.; }
    float hs(vec3 p){ p=fract(p*vec3(.1031,.103,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
    void main(){ vec3 n=normalize(d); float mu=dot(n,sd),up=max(n.y,0.); vec3 c=vec3(0.);
      if(w.x<.999){ c=get(day,n,rt.x); float l=dot(c,vec3(.3,.5,.2)),cl=smoothstep(.62,.98,c.r/(c.b+1e-3)); c=min(c,vec3(mix(5.,.75,w.y)));
        vec3 lo=c*mix(vec3(.74,.70,.80),vec3(.52,.55,.72),up); lo=mix(lo,l*sc*1.15,cl*.72); c=mix(c,lo,w.y);
        float near_=pow(max(mu*.5+.5,0.),5.),hz=exp(-up*5.5); c+=(vec3(.95,.42,.13)*near_*.62+vec3(.55,.30,.17)*.16)*hz*w.y; c+=vec3(1.,.62,.28)*pow(max(mu,0.),40.)*w.y*.55; c*=w.w; }
      if(w.x>.001) c=mix(c,get(eve,n,rt.y)*mix(vec3(.50,.60,.80),vec3(.10,.15,.30),w.z),w.x);
      c+=sc*smoothstep(.99990,.99996,mu)*26.*step(-.004,n.y)*(1.-w.x);
      if(w.z>.01){ vec3 q=n*230.,f=floor(q); float r=hs(f); c+=vec3(.8,.88,1.)*step(.9976,r)*smoothstep(.42,.05,length(fract(q)-.5))*w.z*smoothstep(.04,.4,n.y)*(.25+.9*fract(r*7919.)); }
      c=mix(haze,c,smoothstep(-.005,mix(.13,.05,w.x),n.y));
      c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(.96,.97,1.12),calmer);
      gl_FragColor=vec4(c*gain,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.renderOrder = -10; sky.frustumCulled = false;
const sun = new THREE.DirectionalLight('#fff0d8', 4.2); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -50, near: 10, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.position.copy(SUN).multiplyScalar(130); sun.target.position.set(0, 12, 0);
const fill = new THREE.HemisphereLight('#9fb4d8', '#3a2c22', 0);
const glow = [];
const wash = [-1, 1].map(s => { const l = new THREE.SpotLight('#ffb672', 0, 80, .62, 1, 1.1); l.position.set(s * 13, .6, 25); l.target.position.set(s * 7, 34, 9); l.userData.i = 120; return l; });
scene.add(sky, sun, sun.target, fill, ...glow, ...wash, ...wash.map(l => l.target));
const pm = new THREE.PMREMGenerator(gl), pmSky = new THREE.PMREMGenerator(gl), pmSite = new THREE.PMREMGenerator(gl);   // one for each size, they keep their own buffers
let envRT = null, envCube, envScene, envCam, envLand;
function buildEnv() {   // the sky alone, as seen from the ground, lights everything outside
  if (!envCube) { envCube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); envScene = new THREE.Scene(); envLand = new THREE.Mesh(new THREE.CircleGeometry(12000, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial()); envLand.position.y = -30; envScene.add(envLand); envCam = new THREE.CubeCamera(1, 20000, envCube); }
  const keep = gl.toneMapping, at = sky.position.clone(); gl.toneMapping = THREE.NoToneMapping; sky.position.set(0, 0, 0); envScene.add(sky); envLand.material.color.copy(LAND); skyU.calmer.value = .6 * skyU.w.value.z; envCam.update(gl, envScene); skyU.calmer.value = 0; envRT = pmSky.fromCubemap(envCube.texture, envRT); scene.add(sky); sky.position.copy(at); gl.toneMapping = keep; scene.environment = envRT.texture;
}

// ------------------------------------------------------------------ building the outside
let J, cards; const floors = {}, HIDE = new THREE.Matrix4().makeScale(0, 0, 0), M4 = new THREE.Matrix4();
const instanced = []; const crown = new THREE.Group(), coreG = new THREE.Group(), outside = new THREE.Group(); scene.add(outside, crown, coreG);
const meshes = root => { const l = []; root.updateMatrixWorld(true); root.traverse(o => o.isMesh && l.push(o)); return l; };
const fy = f => J.G + (f - 1) * J.FH;         // floor level of a storey

function placeTower(sel, lift = 0, above = true) { placeTower.last = [sel, lift, above];   // sel: storey taken out of the shell. storeys above can rise away
  for (let f = 1; f <= J.N; f++) {
    const gone = f === sel || (f > sel && sel && !above), y = fy(f) + (sel && f > sel ? lift : 0);
    for (const m of instanced) m.setMatrixAt(f - 1, gone ? HIDE : M4.makeTranslation(0, y, 0));
    cards.userData.set(f, gone ? null : y);
  }
  for (const m of instanced) m.instanceMatrix.needsUpdate = true; cards.instanceMatrix.needsUpdate = true;
  crown.visible = !sel || above; crown.position.y = fy(J.N + 1) + (sel ? lift : 0);
}

function outsideScene(t) {
  for (const o of meshes(t)) {
    const n = o.material.name; if (/^(ground|site|car|lamp)/.test(o.name) || /^(ground|site|car|lamp)/.test(o.parent.name || '')) { o.geometry.dispose(); continue; } const root = o.parent.name.startsWith('module') || o.name.startsWith('module') ? 'module' : (['ground', 'crown', 'core', 'site', 'car', 'lamp'].find(k => (o.parent.name || '').startsWith(k) || o.name.startsWith(k)));
    const mat = exterior(n), g = o.geometry; let m;
    if (root === 'module') { m = new THREE.InstancedMesh(g, mat, J.N); m.frustumCulled = false; instanced.push(m); outside.add(m); }
    else if (root === 'crown') { m = new THREE.Mesh(g, mat); crown.add(m); }
    else if (root === 'core') { m = new THREE.Mesh(g, coreMat(n)); coreG.add(m); }
    else { m = new THREE.Mesh(g, mat); outside.add(m); }
    const clear = /glass|water|lamp/.test(n); m.castShadow = !clear && root !== 'core'; m.receiveShadow = !/glass/.test(n); if (n === 'grass' || n === 'asphalt') m.castShadow = false;
  }
  coreG.visible = false;
}
// ------------------------------------------------------------------ the real neighbourhood: OpenStreetMap, open terrain, Sentinel-2
let sheet, grounds, roads, walkM, farTrees;
let siteUp, groundsP; const siteReady = new Promise(r => siteUp = r);
async function realCity() {
  const [C, cb, lb, day, eve, fac, facm] = await Promise.all([json('city.json'), pack('city', true), pack('land', true), image('sky_day.webp'), image('sky_eve.webp'), image('facade.webp'), image('facade_m.webp')]);
  for (const t of [day, eve]) { t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; } skyU.day.value = day; skyU.eve.value = eve;
  const arr = (img, n, f, srgb) => { const c = document.createElement('canvas'); c.width = n; c.height = n * 10; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, n, n * 10).data, t = new THREE.DataArrayTexture(new Uint8Array(d.buffer), n, n, 10); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = f; t.needsUpdate = true; return t; };
  const uF = { value: arr(fac.image, 512, phone ? 4 : 8, true) }, uM = { value: arr(facm.image, 128, 2, false) };
  { // buildings
    const r = reader(cb), n = C.nv, P = box16(r.u16(n * 3), C.lo, C.hi, 3), T = box16(r.u16(n * 2), C.ulo, C.uhi, 2), N4 = r.i8(n * 4), L = r.u8(n * 4), I = r.u32(C.nf * 3), g = new THREE.BufferGeometry(), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; P[i * 3 + 1] = P[i * 3 + 2]; P[i * 3 + 2] = -y; N[i * 3] = N4[i * 4] / 127; N[i * 3 + 1] = N4[i * 4 + 2] / 127; N[i * 3 + 2] = -N4[i * 4 + 1] / 127; }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('ly', new THREE.BufferAttribute(new Uint8Array(L), 4)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = new THREE.MeshStandardMaterial({ roughness: .95, side: THREE.DoubleSide, envMapIntensity: .85 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uF, uM, uMix: U.mix });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 ly; varying vec2 fu; varying vec3 ft; flat varying float fl; varying float vz;').replace('#include <project_vertex>', '#include <project_vertex>\nfu=uv; fl=ly.x; ft=ly.yzw/128.; vz=position.x*.013+position.z*.017;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uF,uM; uniform float uMix; varying vec2 fu; varying vec3 ft; flat varying float fl; varying float vz; float h2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float wm;')
        .replace('#include <color_fragment>', `vec2 q=vec2(fu.x,-fu.y)/12.4; vec3 fc=texture(uF,vec3(q,fl)).rgb; wm=texture(uM,vec3(q,fl)).r; float up=smoothstep(0.,7.,fu.y); diffuseColor.rgb=fc*ft*(fl<7.5?mix(.72,1.,up):1.);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,.95,wm);').replace('#include <emissivemap_fragment>', `vec2 id=floor(fu/3.1); float on=step(.7,h2(id+floor(ft.xy*97.))); vec3 wc=mix(vec3(1.,.58,.26),mix(vec3(1.,.8,.55),vec3(.75,.88,1.),step(.8,h2(id*3.1+ft.yx*31.))),h2(id*1.7+5.)); on*=smoothstep(0.,.2,uMix-.02-h2(id*2.3+7.)*.78); totalEmissiveRadiance+=wm*on*wc*.55*step(fl,6.5);`); };
    const city = new THREE.Mesh(g, m); city.matrixAutoUpdate = false; outside.add(city); sheet = city;
  }
  { // land: three levels of ground picture
    const r = reader(lb), n = C.land[0], P = new Float32Array(r.f32(n * 3)), I = r.u16(C.land[1] * 3), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; P[i * 3 + 1] = P[i * 3 + 2]; P[i * 3 + 2] = -y; } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals();
    const [g0, g1, g2, e0, e1] = await Promise.all([image('g0_d.webp', 1), image('g1_d.webp', 1), image('g2_d.webp', 1), image('g0_g.webp'), image('g1_g.webp')]); for (const t of [g0, g1, g2]) t.anisotropy = phone ? 4 : 12;
    const m = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .8 }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, { g0: { value: g0 }, g1: { value: g1 }, g2: { value: g2 }, e0: { value: e0 }, e1: { value: e1 }, dt: { value: tex('grass_d', 1) }, uMix: U.mix });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 gp;').replace('#include <project_vertex>', '#include <project_vertex>\ngp=position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D g0,g1,g2,e0,e1,dt; uniform float uMix; varying vec3 gp; vec2 at(float h){return gp.xz/(2.*h)+.5;} float gw;')
        .replace('#include <color_fragment>', `if(abs(gp.x)<33.95&&gp.z>-29.95&&gp.z<35.95) discard; float a=max(abs(gp.x),abs(gp.z)); vec3 c=texture2D(g2,at(4800.)).rgb; c=mix(c*1.5,vec3(.10,.115,.062)*(1.+.5*sin(gp.x*.004)*sin(gp.z*.005)),smoothstep(3900.,4780.,a)); if(a<1250.) c=mix(texture2D(g1,at(1250.)).rgb*1.3,c,smoothstep(1000.,1240.,a)); if(a<230.) c=mix(texture2D(g0,at(230.)).rgb*1.3,c,smoothstep(190.,228.,a)); if(a<420.){ float d=dot(texture2D(dt,gp.xz/5.).rgb,vec3(.33))/.12; float d2=dot(texture2D(dt,gp.zx/17.3).rgb,vec3(.33))/.12; c*=mix(mix(1.,d*.5+d2*.5,.5),1.,smoothstep(120.,420.,a)); } diffuseColor.rgb=max(vec3(0.),mix(vec3(dot(c,vec3(.33))),c,1.35)); gw=(a<230.?texture2D(e0,at(230.)).r:a<1250.?texture2D(e1,at(1250.)).r:0.);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gw*vec3(1.,.55,.22)*uMix*.55;'); };
    const land = new THREE.Mesh(g, m); land.receiveShadow = true; outside.add(land);
  }
  { // roof water tanks
    const T = []; for (let i = 0; i < C.tanks.length; i += 5) if (Math.hypot(C.tanks[i], C.tanks[i + 1]) < (phone ? 380 : 750)) T.push(C.tanks.slice(i, i + 5)); const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(.92, 1, 1.5, 7, 1).translate(0, .75, 0), new THREE.MeshStandardMaterial({ roughness: .6 }), T.length); T.forEach(([x, y, z, r, k], i) => { m.setMatrixAt(i, M4.makeScale(r, r, r).setPosition(x, z, -y)); m.setColorAt(i, new THREE.Color(k < .62 ? '#1b1c1e' : k < .85 ? '#c9c7c0' : '#3d6fa3')); }); m.frustumCulled = false; outside.add(m);
  }
  await siteReady;
  { // trees: pictures of five scanned trees, four sides each, always turned to the camera
    const L = []; for (let i = 0; i < C.trees.length; i += 5) L.push(C.trees.slice(i, i + 5)); const nCity = L.length; for (const t of grounds.trees) L.push([t.x, t.y, t.z, t.s, t.k === 0 ? 3 : t.r > 3 ? 0 : 4]); const K = [[1.3043, .3833], [1.04, .4808], [1.2846, .3892], [1.04, .4808], [1.3043, .3833]], g = new THREE.PlaneGeometry(1, 1), at = new Float32Array(L.length * 4), kd = new Float32Array(L.length * 4), tt = tex('trees', 1); tt.wrapS = tt.wrapT = THREE.ClampToEdgeWrapping;
    L.forEach(([x, y, z, h, k], i) => { at.set([x, z, -y, h * K[k][0]], i * 4); kd.set([k, K[k][1], (i * .618) % 1, (i * .377) % 1], i * 4); }); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('kd', new THREE.InstancedBufferAttribute(kd, 4));
    const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tt }, tr: U.tr, fc: { value: scene.fog.color } },
      vertexShader: 'attribute vec4 at,kd; varying vec2 u; varying float d,k,hy; void main(){ vec3 c=at.xyz; vec2 v=normalize(cameraPosition.xz-c.xz); vec3 r=vec3(v.y,0.,-v.x); float q=floor(mod((atan(v.y,v.x)+kd.z*6.28)/1.5707963+.5,4.)); u=vec2((position.x+.5+q)*.25,(.5-position.y+kd.x)*.2); hy=position.y+.5; vec3 p=c+r*position.x*at.w+vec3(0.,(position.y+kd.y)*at.w,0.); vec4 e=viewMatrix*vec4(p,1.); d=-e.z; k=kd.w; gl_Position=projectionMatrix*e; }',
      fragmentShader: `uniform sampler2D t; uniform vec3 fc,tr; varying vec2 u; varying float d,k,hy; void main(){ vec4 c=texture2D(t,u); if(c.a<.42) discard; vec3 b=c.rgb*mix(vec3(1.02,1.1,.7),vec3(.78,1.04,.6),k)*(.62+.55*hy); b*=tr; b=mix(b,fc,smoothstep(300.,9000.,d)); gl_FragColor=vec4(b,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), L.length); m.frustumCulled = false; outside.add(m); const aw = g.attributes.at, full = at.slice(); farTrees = near => { near.forEach((n, i) => { const k = (nCity + i) * 4 + 3; at[k] = n ? 0 : full[k]; }); aw.needsUpdate = true; };
    L.length = nCity; const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40, uniforms: { m: U.sk }, vertexShader: 'varying vec2 u; void main(){u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float m; void main(){float d=length(u)*2.; gl_FragColor=vec4(0.,.01,.0,(1.-smoothstep(.15,1.,d))*.55*m);}' }), L.length);
    L.forEach(([x, y, z, h], i) => s.setMatrixAt(i, new THREE.Matrix4().makeScale(h * 1.25, 1, h * 1.05).setPosition(x - h * .3, z + .32, -y - h * .4))); s.frustumCulled = false; outside.add(s);
  }
}
// leaves: light passes through a little, and the crown is shaded as one volume
function soft(m) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,normalize(position-vec3(0.,2.4,0.)),.75));'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.normalMap = null; }
const coreCache = {};
function coreMat(n) {   // the lift lobby has no baked map, so it is lit by a constant
  if (coreCache[n]) return coreCache[n]; const m = exterior(n).clone(); m.metalness = 0; m.side = THREE.DoubleSide;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uClip: U.clip, uMix: U.mix, uCap: U.capOn }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy; varying vec3 vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWy=(modelMatrix*vec4(transformed,1.)).y; vWn=objectNormal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClip,uMix,uCap; varying float vWy; varying vec3 vWn;').replace('#include <clipping_planes_fragment>', 'if(vWy>uClip) discard;').replace('#include <lights_fragment_begin>', 'vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); vec3 iblIrradiance=vec3(0.); vec3 irradiance=vec3(1.,.93,.84)*PI*mix(.62,.42,uMix)*(.62+.38*vWn.y+.12*vWn.x); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);').replace('#include <lights_fragment_maps>', '').replace('#include <opaque_fragment>', 'if(uCap>.5&&!gl_FrontFacing) outgoingLight=vec3(.062,.052,.046);\n#include <opaque_fragment>'); };
  m.customProgramCacheKey = () => 'core'; return coreCache[n] = m;
}

function windowCards(day, night) {   // rooms seen through the tower windows: pictures rendered from the real flats
  const C = J.cards, n = C.length, g = new THREE.PlaneGeometry(1, 1); const pick = new Float32Array(n * J.N * 3); let s = 9; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let f = 0; f < J.N; f++) C.forEach((c, i) => { const k = (f * n + i) * 3; pick[k] = c[6] ? 0 : 1; pick[k + 1] = rnd() < .62 ? .55 + .6 * rnd() : .02; pick[k + 2] = .5 + rnd() * .6; });
  g.setAttribute('pick', new THREE.InstancedBufferAttribute(pick, 3));
  cards = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: day }, b: { value: night }, m: U.mix, di: U.di },
    vertexShader: 'attribute vec3 pick; varying vec2 u; varying vec3 p; void main(){ u=vec2((uv.x+pick.x)*.5,1.-uv.y); p=pick; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D a,b; uniform float m; uniform vec3 di; varying vec2 u; varying vec3 p; void main(){ float on=smoothstep(0.,.3,m-fract(p.y*37.7+p.z*11.3)*.7); vec3 c=mix(texture2D(a,u).rgb*p.z*.55*di,texture2D(b,u).rgb*p.y*vec3(2.75,2.4,1.95),on); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), n * J.N);
  cards.frustumCulled = false; const q = new THREE.Quaternion(), up = V3(0, 1, 0);
  cards.userData.set = (f, y) => C.forEach((c, i) => cards.setMatrixAt((f - 1) * n + i, y === null ? HIDE : new THREE.Matrix4().compose(V3(c[0], y + c[2], -c[1]), q.setFromAxisAngle(up, (c[5] === 0 ? Math.PI : c[5] === 180 ? 0 : c[5] === 90 ? -Math.PI / 2 : Math.PI / 2)), V3(c[3], c[4], 1))));
  outside.add(cards);
}

// ------------------------------------------------------------------ the flats
const KIND = {}; const flatRoot = new THREE.Group(); scene.add(flatRoot); const flats = {};
let propGeo;
// the clay pot of the large plant, with the light of the soil it holds
let potG; function clayPot(near, n, mat, at) {
  if (!potG) {
    const wall = [[.12, .001], [.134, .004], [.145, .03], [.199, .42], [.2, .43], [.221, .434], [.226, .445], [.227, .53], [.222, .543], [.208, .544], [.2, .53], [.196, .47]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(wall, 40), P = g.attributes.position, T = g.attributes.uv; for (let i = 0; i < P.count; i++) { const a = T.getX(i), y = P.getY(i); T.setXY(i, .29 + .17 * clamp(y / .55, 0, 1), .2 + .76 * Math.abs(1 - 2 * a)); }
    const d = new THREE.CircleGeometry(.2, 30).rotateX(-Math.PI / 2).translate(0, .488, 0), D = d.attributes.position, E2 = d.attributes.uv; for (let i = 0; i < D.count; i++) E2.setXY(i, .135 + D.getX(i) * .6, .13 + D.getZ(i) * .6); const ring = new THREE.RingGeometry(.001, .36, 36, 5).rotateX(-Math.PI / 2), R = ring.attributes.position, rc = new Float32Array(R.count * 4); for (let i = 0; i < R.count; i++) { const q = clamp((Math.hypot(R.getX(i), R.getZ(i)) - .11) / .25, 0, 1); rc[i * 4 + 3] = .6 * (1 - q) * (1 - q); } ring.setAttribute('color', new THREE.BufferAttribute(rc, 4)); potG = { g, d, ring };
  }
  const y = near.attributes.position, av = [0, 0, 0, 0, 0, 0]; let c = 0; for (let i = 0; i < n; i += 3) if (y.getY(i) < .56) { c++; for (let a = 0; a < 3; a++) { av[a] += near.attributes.aDay.array[i * 3 + a]; av[a + 3] += near.attributes.aNight.array[i * 3 + a]; } } for (let a = 0; a < 6; a++) av[a] /= Math.max(1, c);
  const out = [potG.g, potG.d].map((g0, j) => { const g = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) g.setAttribute(a, g0.attributes[a]); g.setIndex(g0.index); const P = g0.attributes.position, A = new Uint8Array(P.count * 3), B = new Uint8Array(P.count * 3); for (let i = 0; i < P.count; i++) { const k = j ? .92 : lerp(.80, 1.06, clamp(P.getY(i) / .5, 0, 1)); for (let a = 0; a < 3; a++) { A[i * 3 + a] = Math.min(255, av[a] * k); B[i * 3 + a] = Math.min(255, av[a + 3] * k); } } g.setAttribute('aDay', new THREE.BufferAttribute(A, 3, true)); g.setAttribute('aNight', new THREE.BufferAttribute(B, 3, true)); const m = new THREE.Mesh(g, mat); m.name = 'prop'; return m; });
  const sh = new THREE.Mesh(potG.ring, clayPot.m ||= new THREE.MeshBasicMaterial({ color: 0x0a0806, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); sh.position.y = .004; sh.renderOrder = 1; out.push(sh); for (const m of out) { m.position.add(at.position); m.scale.copy(at.scale); m.rotation.y = at.rotation.y; } return out;
}
async function loadProps() { return propGeo ||= (async () => { const [J, b] = await Promise.all([json('props.json'), pack('props')]), o = {}; for (const [k, l] of Object.entries(J)) o[k] = l.map(p => ({ p, g: geom(b, p, false) })); return o; })(); }
async function loadKind(n) {
  if (KIND[n]) return KIND[n];
  return KIND[n] = (async () => {
    const sm = phone || gl.capabilities.maxTextureSize < 4096 ? '_s' : '', [info, buf, lb, day, night, props] = await Promise.all([json(n + '.json'), pack(n), pack(n + '_light'), image(n + '_day' + sm + '.webp', 0, true), image(n + '_night' + sm + '.webp', 0, true), loadProps()]);
    for (const t of [day, night]) t.anisotropy = 4;
    const set = { id: n, day, night }, body = new THREE.Group(), top = new THREE.Group();
    for (const p of info.parts) { const mat = p.m === 'glass' ? innerGlass() : interior(p.m, set); if (mat.userData.glow) glowMats.add(mat); const m = new THREE.Mesh(geom(buf, p, true), mat); if (p.m === 'glass') m.renderOrder = 5; if (p.m === 'sheer') m.renderOrder = 4; m.name = p.m; (p.top ? top : body).add(m); }
    const L = new Uint8Array(lb), half = info.np * 3;
    for (const [k, u, v, z, sc, r, tilt, first] of info.props) { let f = first; for (const { p, g } of props[k]) {
      const q = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) q.setAttribute(a, g.attributes[a]); q.setIndex(g.index); q.boundingSphere = g.boundingSphere; q.setAttribute('aDay', new THREE.BufferAttribute(L.slice(f * 3, (f + p.nv) * 3), 3, true)); q.setAttribute('aNight', new THREE.BufferAttribute(L.slice(half + f * 3, half + (f + p.nv) * 3), 3, true)); f += p.nv;
      const m = new THREE.Mesh(q, propMat(p)); m.name = 'prop'; m.position.set(u, z, -v); m.rotation.set(tilt, r + Math.PI, 0, 'YXZ'); m.scale.setScalar(sc); (z > 2.6 ? top : body).add(m); if (k === 'potted_plant_01' && f === first + p.nv) body.add(...clayPot(q, p.nv, propMat(p), m)); } }
    info.grid = navGrid(info); return { info, body, top, set };
  })();
}
async function makeFlats() {
  const [a, b] = await Promise.all([loadKind('3bhk'), loadKind('2bhk')]);
  for (const [k, [n, t]] of Object.entries(J.T)) { const s = n === '3bhk' ? a : b, g = new THREE.Group(), body = s.body.clone(), top = s.top.clone(); g.add(body, top); g.scale.set(t[0], 1, t[3]); g.position.set(t[4], 0, -t[5]); g.userData = { k, n, t, top, info: s.info }; flats[k] = g; flatRoot.add(g); g.userData.fine = []; g.traverse(o => { if (o.isMesh && !['wall', 'black', 'slab', 'plaster2', 'tile', 'oak', 'herr', 'bathwall', 'curtain'].includes(o.name) && o.material !== innerGlass()) g.userData.fine.push(o); }); }
  flatRoot.visible = false;
}
let flatsReady;
const only = (g, all) => { for (const q of Object.values(flats)) { const f = q === g || all; for (const o of q.userData.fine) o.visible = f; } };
const toWorld = (g, u, v, y = 0) => V3(u, y, -v).applyMatrix4(g.matrixWorld);

// ---- walkable grid (10 cm) used for tap-to-walk
function navGrid(P) {
  const S = .1, w = Math.ceil(P.W / S), h = Math.ceil(P.balcony[2] / S), ok = new Uint8Array(w * h), paint = (a, b, c, d, v) => { for (let y = Math.max(0, Math.round(b / S)); y < Math.min(h, Math.round(d / S)); y++) for (let x = Math.max(0, Math.round(a / S)); x < Math.min(w, Math.round(c / S)); x++) ok[y * w + x] = v; };
  for (const [, a, b, c, d] of P.rooms) paint(a + .28, b + .28, c - .28, d - .28, 1); paint(P.balcony[0] + .35, P.D + .2, P.balcony[1] - .3, P.balcony[2] - .35, 1);
  for (const [a, b, c, d] of P.foot) paint(a - .14, b - .14, c + .14, d + .14, 0);
  for (const [ax, p, a, b] of [...P.doors, ...P.gaps]) ax === 'v' ? paint(a + .22, p - .4, b - .22, p + .4, 1) : paint(p - .4, a + .22, p + .4, b - .22, 1);
  const bw = P.windows[0]; paint(bw[2] + .4, P.D - .4, bw[3] - .4, P.D + .4, 1);
  return { S, w, h, ok };
}
function route(N, a, b) {
  const id = ([u, v]) => { let x = clamp(Math.floor(u / N.S), 0, N.w - 1), y = clamp(Math.floor(v / N.S), 0, N.h - 1); if (N.ok[y * N.w + x]) return y * N.w + x; let best = -1, bd = 1e9; for (let j = -14; j <= 14; j++) for (let i = -14; i <= 14; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < N.w && Y < N.h && N.ok[Y * N.w + X] && i * i + j * j < bd) { bd = i * i + j * j; best = Y * N.w + X; } } return best; };
  const s = id(a), e = id(b); if (s < 0 || e < 0) return null; const from = new Int32Array(N.w * N.h).fill(-1), dist = new Float32Array(N.w * N.h).fill(1e9), q = [[0, s]]; from[s] = s; dist[s] = 0; const ex = e % N.w, ey = Math.floor(e / N.w);
  while (q.length) {   // A* with a small sorted queue
    let bi = 0; for (let i = 1; i < q.length; i++) if (q[i][0] < q[bi][0]) bi = i; const c = q[bi][1]; q[bi] = q[q.length - 1]; q.pop(); if (c === e) break; const x = c % N.w, y = Math.floor(c / N.w);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (!i && !j) continue; const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= N.w || Y >= N.h) continue; const n = Y * N.w + X; if (!N.ok[n] || (i && j && !(N.ok[y * N.w + X] && N.ok[Y * N.w + x]))) continue; const d = dist[c] + (i && j ? 1.414 : 1); if (d < dist[n] - 1e-4) { dist[n] = d; from[n] = c; q.push([d + Math.hypot(X - ex, Y - ey), n]); } }
  }
  if (from[e] < 0) return null; let p = []; for (let c = e; c !== s; c = from[c]) p.push([(c % N.w + .5) * N.S, (Math.floor(c / N.w) + .5) * N.S]); p.push(a); p.reverse();
  const free = (A, B) => { const n = Math.ceil(Math.hypot(B[0] - A[0], B[1] - A[1]) / .05); for (let i = 1; i < n; i++) { const u = lerp(A[0], B[0], i / n), v = lerp(A[1], B[1], i / n); if (!N.ok[Math.floor(v / N.S) * N.w + Math.floor(u / N.S)]) return false; } return true; };
  const o = [p[0]]; let i = 0; while (i < p.length - 1) { let j = p.length - 1; while (j > i + 1 && !free(p[i], p[j])) j--; o.push(p[j]); i = j; } return o;
}

// ------------------------------------------------------------------ listing data (samples)
const LET = { A: 1, B: 2, C: 3, D: 4 }, FACE = { A: 'South-east', B: 'South-west', C: 'North-east', D: 'North-west' };
const area = P => { const f = 10.7639; let s = 0; for (const [, a, b, c, d] of P.rooms) s += (c - a - .14) * (d - b - .14); return { carpet: Math.round(s * f / 5) * 5, balcony: Math.round((P.balcony[1] - .2) * (P.balcony[2] - P.D - .1) * f / 5) * 5 }; };
const unit = (f, k) => { const n = J.T[k][0], h = Math.abs(Math.sin(f * 12.9898 + LET[k] * 78.233) * 43758.5453) % 1, a = J.area[n]; return { f, k, n, no: f * 100 + LET[k], type: n === '3bhk' ? '3 BHK' : '2 BHK', open: h > .42, carpet: a.carpet, balcony: a.balcony, face: FACE[k], lakh: Math.round(a.carpet * (10400 + f * 45) / 1e5) }; };
const money = l => l >= 100 ? '₹' + (l / 100).toFixed(2) + ' Cr' : '₹' + l + ' lakh';
const ftin = m => { const t = Math.round(m / .0254); return Math.floor(t / 12) + "'" + (t % 12) + '"'; };
const dims = r => `${ftin(r[3] - r[1] - .14)} × ${ftin(r[4] - r[2] - .14)}`;

// ------------------------------------------------------------------ state
const st = { mode: 'load', floor: 0, k: null, room: null, type: 'all' };
let anim = null, me = { u: 0, v: 0, yaw: 0, pitch: 0 }, walk = null, keys = new Set();
const mainB = $('#body'), strip = $('#strip'), tags = $('#tags'), hint = $('#hint'), app = $('#app'), tall_ = matchMedia('(max-width:820px) and (max-aspect-ratio:5/4)'), small = () => tall_.matches, tight = () => small() || innerHeight < 500;   // small: a phone held upright. tight: a phone either way
const band = new THREE.Mesh(new THREE.BoxGeometry(31.4, 3.1, 21.6), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: .34, depthWrite: false })); const edge = new THREE.LineSegments(new THREE.EdgesGeometry(band.geometry), new THREE.LineBasicMaterial({ color: ORANGE })); band.add(edge); band.visible = false; band.renderOrder = 8; scene.add(band);
const off = { now: 0, to: 0, y: 0 }, wideView = () => (view.clientWidth - off.to) / Math.max(1, view.clientHeight);
const towerDist = () => clamp(118 / Math.min(1, wideView()) * (small() && wideView() > .6 ? 1.2 : 1), 128, 205);   // on a phone the bars cover a part of the picture

function fly(pos, target, fov, ms = 1500, step, done) {
  if (calm) ms = 1; orbit.enabled = false; orbit.autoRotate = false;
  const a = { p: cam.position.clone(), t: orbit.target.clone(), f: cam.fov }, sa = new THREE.Spherical().setFromVector3(a.p.clone().sub(a.t)), sb = new THREE.Spherical().setFromVector3(pos.clone().sub(target)); let dth = sb.theta - sa.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  const t0 = performance.now(); anim = now => { const q = clamp((now - t0) / ms, 0, 1), e = ease(q), s = new THREE.Spherical(lerp(sa.radius, sb.radius, e), lerp(sa.phi, sb.phi, e), sa.theta + dth * e); orbit.target.lerpVectors(a.t, target, e); cam.position.setFromSpherical(s).add(orbit.target); cam.fov = lerp(a.f, fov, e); cam.updateProjectionMatrix(); cam.lookAt(orbit.target); step?.(e); redraw(); if (q >= 1) { anim = null; orbit.enabled = true; orbit.update(); done?.(); } };
}
const limits = (a, b, p0, p1) => Object.assign(orbit, { minDistance: a, maxDistance: b, minPolarAngle: p0, maxPolarAngle: p1 });
const walking = () => st.mode === 'walk', walkIn = () => walking() && !!st.k, inside = () => st.mode === 'room' || walkIn();
const inFov = () => { const h = 76 * Math.PI / 180, v = 2 * Math.atan(Math.tan(h / 2) / wideView()) * 180 / Math.PI; return clamp(v, 50, 84); };
const blink = async fn => { if (calm) return fn(); $('#fade').style.opacity = 1; await new Promise(r => setTimeout(r, 230)); await fn(); redraw(4); await new Promise(r => setTimeout(r, 60)); $('#fade').style.opacity = 0; };
const say = (t, ms = 5000) => { hint.textContent = t; hint.hidden = false; hint.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => hint.style.opacity = 0, ms); };
const hash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { } };

function showTower() {
  const was = walkIn() ? 'room' : st.mode; { const w = walkM && walkM.W.on; walkM?.leave(); if (w && was === 'walk') { cam.near = .5; orbit.target.set(0, 12, 0); sunUpdate(); } } Object.assign(st, { mode: 'tower', floor: 0, k: null, room: null }); hash(''); band.visible = false; hint.hidden = true; liftBox(false);
  const back = () => { flatRoot.visible = coreG.visible = false; placeTower(0); U.capOn.value = 0; U.clip.value = 1e4; sunUpdate(); };
  const go = () => { limits(40, 210, .35, 1.52); const d = towerDist(); fly(V3(.50 * d, .24 * d, .80 * d), V3(0, 24, 0), 34, was === 'load' ? 1 : 1600, was === 'room' ? null : e => { if (was !== 'load' && lastSel) placeTower(lastSel, 60 * (1 - e), true); }, () => { back(); if (!calm && was === 'load') orbit.autoRotate = true; }); };
  if (was === 'room') blink(() => { cam.near = .5; back(); cam.position.set(60, 60, 90); orbit.target.set(0, 23, 0); go(); }); else go();
  panel(); exposure();
}
let lastSel = 0;
async function showFloor(f) {
  await ready(); const was = walking() ? 'room' : st.mode, prev = st.floor; walkM?.leave(); liftBox(false); Object.assign(st, { mode: 'floor', floor: f, k: null, room: null }); hash('floor-' + f); band.visible = false; hint.hidden = true;
  const go = () => {
    lastSel = f; const y = fy(f) + .012; flatRoot.position.y = y; coreG.position.y = y; flatRoot.visible = coreG.visible = true; only(null, true); for (const g of Object.values(flats)) { g.visible = true; g.userData.top.visible = false; } U.capOn.value = 1; U.clip.value = y + 1.5; U.spec.value = .35; U.gain.value = 2.1; flatRoot.updateMatrixWorld(true);
    limits(16, 98, .12, 1.25); const d = clamp(56 / Math.min(1.35, wideView()), 40, 92), dir = (small() ? V3(.26, 1.7, .8) : V3(.32, 1.05, .82)).normalize(); setEnv();
    const fresh = was === 'tower' || was === 'load'; if (!fresh) placeTower(f, 0, false); else placeTower(f, 0, true);
    fly(V3(0, y, .6).addScaledVector(dir, d), V3(0, y, .6), 34, 1700, e => { if (fresh) { placeTower(f, Math.min(1, e * 1.6) ** 2 * 60, e < .62); } }, () => { placeTower(f, 0, false); sunUpdate(); });
  };
  if (was === 'room') await blink(() => { cam.near = .5; cam.position.set(20, fy(f) + 40, 40); go(); }); else go();
  panel(); exposure();
}
function rise(f, k) {
  const y = fy(f) + .012, g = flats[k], P = g.userData.info, c = toWorld(g, P.W / 2, P.balcony[2] / 2 + .2), d = clamp(P.W * (small() ? 2.3 : 2.05) / Math.min(1.45, wideView()), 20, 56), end = c.clone().addScaledVector(V3(.26 * g.userData.t[0], small() ? 2 : 1.15, .8).normalize(), d), a = cam.position.clone(), qa = cam.quaternion.clone(), fa = cam.fov, t0 = performance.now(); walk = null; orbit.enabled = false; let out = false;
  const m = new THREE.Matrix4().lookAt(end, c, V3(0, 1, 0)), qb = new THREE.Quaternion().setFromRotationMatrix(m), cv = new THREE.QuadraticBezierCurve3(a, a.clone().add(V3(0, 7, 0)), end); U.capOn.value = 1;
  anim = now => { const t = clamp((now - t0) / 2100, 0, 1), e = step5(t); cv.getPoint(e, cam.position); cam.quaternion.slerpQuaternions(qa, qb, step5(clamp(t / .85, 0, 1))); cam.fov = lerp(fa, 34, e); cam.updateProjectionMatrix(); if (!out && cam.position.y > y + 2.1) { out = true; g.userData.top.visible = false; placeTower(f, 0, false); coreG.visible = false; for (const q of Object.values(flats)) q.visible = q === g; } U.clip.value = out ? lerp(y + 3, y + 1.62, clamp((e - .25) / .5, 0, 1)) : 1e4; U.gain.value = lerp(GAIN, 1.85, e); U.spec.value = lerp(1, .45, e); redraw();
    if (t >= 1) { anim = null; cam.near = .5; orbit.target.copy(c); limits(7, 60, .05, 1.3); orbit.enabled = true; orbit.update(); sunUpdate(); if (st.mode === 'flat') panel(); } };
}
async function showFlat(f, k) {
  await ready(); const was = walking() ? 'room' : st.mode, far = walking() && !walkIn(); walkM?.leave(); liftBox(false); if (was === 'tower' || was === 'load') { lastSel = f; } Object.assign(st, { mode: 'flat', floor: f, k, room: null }); hash('flat-' + (f * 100 + LET[k])); hint.hidden = true; band.visible = false;
  const go = () => {
    lastSel = f; const y = fy(f) + .012, g = flats[k], P = g.userData.info; flatRoot.position.y = coreG.position.y = y; flatRoot.visible = true; coreG.visible = false; only(g); for (const q of Object.values(flats)) q.visible = q === g; g.userData.top.visible = false; placeTower(f, 0, false); U.capOn.value = 1; U.clip.value = y + 1.62; U.spec.value = .45; U.gain.value = 1.85; flatRoot.updateMatrixWorld(true);
    const c = toWorld(g, P.W / 2, P.balcony[2] / 2 + .2), d = clamp(P.W * (small() ? 2.3 : 2.05) / Math.min(1.45, wideView()), 20, 56), dir = V3(.26 * g.userData.t[0], small() ? 2 : 1.15, .8).normalize(); limits(7, 60, .05, 1.3); fly(c.clone().addScaledVector(dir, d), c, 34, 1300, null, sunUpdate);
  };
  if (was === 'room' && (calm || far)) await blink(() => { cam.near = .5; cam.position.copy(toWorld(flats[k], 7, 4, 26)); go(); });
  else if (was === 'room') rise(f, k); else go();
  setEnv(k); panel(); exposure();
}
const viewOf = (P, i) => P.views[i === -1 ? 'balcony' : ({ 'Living and dining': 'living', Kitchen: 'kitchen', 'Parents bedroom': 'parents', 'Kids bedroom': 'kids', 'Master bedroom': 'master', 'Master bath': 'bath' })[P.rooms[i][0]]];
const yawOf = (g, w) => { const D = toWorld(g, w[0] + w[2], w[1] + w[3]).sub(toWorld(g, w[0], w[1])); return Math.atan2(-D.x, -D.z); };
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const step5 = t => t * t * t * (t * (t * 6 - 15) + 10);
function insideSetup(g) {   // everything the eye-level view needs
  light(true);  flatRoot.position.y = fy(st.floor) + .012; coreG.visible = !phone; coreG.position.y = flatRoot.position.y; for (const q of Object.values(flats)) { q.visible = !phone || q === g; q.userData.top.visible = q === g; } only(g);
  placeTower(st.floor, 0, true); U.capOn.value = 0; U.clip.value = 1e4; U.spec.value = 1; U.gain.value = GAIN; flatRoot.updateMatrixWorld(true); cam.near = .08; cam.updateProjectionMatrix(); orbit.enabled = false; orbit.autoRotate = false;
}
async function showRoom(i) {
  if (walkIn()) { const g = flats[st.k], w = viewOf(g.userData.info, i); if (w) await blink(() => { const p = toWorld(g, w[0], w[1]); walkM.enter('flat', p.x, p.z, yawOf(g, w) + Math.PI); }); return; }
  const g = flats[st.k], P = g.userData.info, was = st.mode, w = viewOf(P, i); if (!w) return; const from = st.room; Object.assign(st, { mode: 'room', room: was === 'room' ? from : i }); hash('flat-' + (st.floor * 100 + LET[st.k]) + '-inside');
  if (was === 'room') { roomEnv(st.k, i, false); goTo(w, i); return; }
  panel(); exposure(); const y0 = fy(st.floor) + .012, yaw = yawOf(g, w), eye = toWorld(g, w[0], w[1], 1.55), put = () => { insideSetup(g); me.u = w[0]; me.v = w[1]; me.yaw = yaw; me.pitch = -.06; cam.fov = inFov(); cam.updateProjectionMatrix(); look(); setNightEnv(); };
  if (calm) { await blink(put); return; }
  // fly down from the 3D plan into the room
  orbit.enabled = false; orbit.autoRotate = false; walk = null; tags.innerHTML = ''; tagList = [];
  const a = cam.position.clone(), qa = cam.quaternion.clone(), fa = cam.fov, fb = inFov(), over = eye.clone().add(V3(0, 5.5, 0)).addScaledVector(V3(Math.sin(yaw), 0, Math.cos(yaw)), 3.2), c = new THREE.QuadraticBezierCurve3(a, over, eye), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, yaw, 0, 'YXZ')), t0 = performance.now(), T = 2600; let inn = false; cam.near = .1; const clip0 = U.clip.value;
  await new Promise(ok => anim = now => { const t = clamp((now - t0) / T, 0, 1), e = step5(t); c.getPoint(e, cam.position); cam.quaternion.slerpQuaternions(qa, qb, step5(clamp((t - .12) / .88, 0, 1))); cam.fov = lerp(fa, fb, e); cam.updateProjectionMatrix(); U.clip.value = lerp(clip0, y0 + 3, clamp((e - .35) / .4, 0, 1)); U.gain.value = lerp(1.85, GAIN, e); U.spec.value = lerp(.45, 1, e); if (!inn && cam.position.y < y0 + 2.8) { inn = true; insideSetup(g); } redraw(); if (t >= 1) { anim = null; put(); ok(); } });
  if (!calm) say(phone ? 'Drag to look. Tap the floor to walk.' : 'Drag to look. Click the floor or use W A S D to walk.', 6000);
}
// walk along the floor plan: through the doors, round the furniture, easing in and out
function goTo(w, i, freeLook) {
  const g = flats[st.k], P = g.userData.info, N = P.grid; let p = route(N, [me.u, me.v], [w[0], w[1]]); if (!p) { me.u = w[0]; me.v = w[1]; look(); return; }
  if (!freeLook) p.push([w[0], w[1]]); const ok = (u, v) => N.ok[Math.floor(v / N.S) * N.w + Math.floor(u / N.S)];
  let q = []; for (let k = 1; k < p.length; k++) { const [a, b] = p[k - 1], [c, d] = p[k], n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / .12)); for (let s = 0; s < n; s++) q.push([lerp(a, c, s / n), lerp(b, d, s / n)]); } q.push(p[p.length - 1]);
  for (let r = 0; r < 90; r++) for (let k = 1; k < q.length - 1; k++) { const u = (q[k - 1][0] + q[k + 1][0]) / 2 * .6 + q[k][0] * .4, v = (q[k - 1][1] + q[k + 1][1]) / 2 * .6 + q[k][1] * .4; if (ok(u, v) || !ok(q[k][0], q[k][1])) q[k] = [u, v]; }
  const len = [0]; for (let k = 1; k < q.length; k++) len.push(len[k - 1] + Math.hypot(q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1])); const L = len[len.length - 1];
  const at = s => { s = clamp(s, 0, L); let lo = 0, hi = len.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; len[m] <= s ? lo = m : hi = m; } const f = (s - len[lo]) / Math.max(1e-6, len[hi] - len[lo]); return [lerp(q[lo][0], q[hi][0], f), lerp(q[lo][1], q[hi][1], f)]; };
  const T = calm ? .01 : clamp(L / 1.6 + 1.4, 1.8, 7); walk = { at, L, T, t: 0, y0: me.yaw, p0: me.pitch, y1: freeLook ? null : yawOf(g, w), i, vel: 0, turn: freeLook }; redraw();
}
function setNightEnv() { sunUpdate(); probeEnv(st.k); }
function look() { const g = flats[st.k]; cam.position.copy(toWorld(g, me.u, me.v, 1.55)); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); redraw(); const m = $('#plan .me'); if (m) { m.setAttribute('cx', me.u); m.setAttribute('cy', flats[st.k].userData.info.balcony[2] - me.v); } const P = g.userData.info, i = me.v > P.D ? -1 : P.rooms.findIndex(([, a, b, c, d]) => me.u >= a && me.u <= c && me.v >= b && me.v <= d); if (i !== st.room && st.mode === 'room' && (i >= 0 || i === -1)) { st.room = i; mark(); if (!walk || walk.turn) roomEnv(st.k, Math.max(0, i), false); } }

// ------------------------------------------------------------------ walking with a person
let walkReady; const needWalk = () => walkReady ||= buildWalk({ scene, cam, canvas, view, phone, sun, sunDir: SUN, flats, st, J, fy, json, pack: n => pack(n), inside, redraw, flatY: () => flatRoot.position.y, hit: (x, z) => roads?.traffic.hit(x, z), roomEnvMap: () => E.k.value > .5 ? E.b.value : E.a.value, onFlatMove, openLift: f => liftBox(true, f ? st.floor : 0, true), hideHint: () => { hint.style.opacity = 0; }, onView: v => document.querySelectorAll('[data-eye]').forEach(q => q.setAttribute('aria-pressed', (q.dataset.eye === '1') === v)) }, grounds).then(w => walkM = w);
function outsideSetup() { light(false); flatRoot.visible = coreG.visible = false; placeTower(0); U.capOn.value = 0; U.clip.value = 1e4; U.spec.value = 1; E.on.value = 0; band.visible = false; hov = 0; cam.near = .12; cam.updateProjectionMatrix(); orbit.enabled = orbit.autoRotate = false; walk = null; gl.shadowMap.needsUpdate = true; }
const walkHint = () => { if (tight() || app.classList.contains('wide') || st.k) say(phone ? 'Move with the round pad. Drag to look around.' : 'W A S D to walk, Shift to run, drag to look around.', 7000); };
async function showWalk(spot = 'gate') {
  if (!walkM) { say('Getting ready to walk', 20000); await needWalk(); hint.style.opacity = 0; } anim = null; const was = st.mode, s = walkM.SPOTS[spot] || walkM.SPOTS.gate; liftBox(false);
  const put = () => { Object.assign(st, { mode: 'walk', floor: 0, k: null, room: null }); outsideSetup(); walkM.enter('site', s.x, s.z, s.a); light(); if (gEnv.pool) groundsEnv(); hash('walk'); panel(); exposure(); grounds.sort(cam, true); };
  if (was !== 'tower' || calm) { await blink(put); if (was !== 'walk') walkHint(); return; }
  // come down from the view of the tower to the person on the ground
  const a = cam.position.clone(), qa = cam.quaternion.clone(), fa = cam.fov; put(); const e = walkM.camPose(), t0 = performance.now(), mid = e.p.clone().lerp(a, .35); mid.y = Math.max(16, lerp(e.p.y, a.y, .5)); const c = new THREE.QuadraticBezierCurve3(a, mid, e.p); cam.near = .3; walkM.W.keys.clear();
  anim = now => { const t = clamp((now - t0) / 2900, 0, 1), k = step5(t); c.getPoint(k, cam.position); cam.quaternion.slerpQuaternions(qa, e.q, step5(clamp((t - .08) / .86, 0, 1))); cam.fov = lerp(fa, 56, k); cam.updateProjectionMatrix(); const p = walkM.person(); p.animate(.016, 0); p.place(walkM.W.pos, walkM.W.yaw + Math.PI); redraw(); if (t >= 1) { anim = null; cam.near = .12; cam.updateProjectionMatrix(); walkHint(); } };
}
async function walkFlat(f, k, here) {
  await ready(); if (!walkM) { say('Getting ready to walk', 20000); await needWalk(); hint.style.opacity = 0; } anim = null; const g = flats[k], P = g.userData.info, was = st.mode; liftBox(false);
  await blink(() => { Object.assign(st, { mode: 'walk', floor: f, k, room: 0 }); lastSel = f; hash('flat-' + (f * 100 + LET[k]) + '-walk'); flatRoot.visible = true; insideSetup(g); outside.visible = true; const old = here && was === 'room', u = old ? me.u : (P.main[0] + P.main[1]) / 2, v = old ? me.v : (() => { const N = P.grid, free = q => N.ok[Math.floor(q / N.S) * N.w + Math.floor(u / N.S)]; let q = .75; while (q < 2.9 && free(q + .3)) q += .15; return q; })(), p = toWorld(g, u, v), q = toWorld(g, u, v + 1).sub(p); walkM.enter('flat', p.x, p.z, old ? me.yaw + Math.PI : Math.atan2(q.x, q.z)); st.room = -9; onFlatMove(u, v); probeEnv(k); panel(); exposure(); sunUpdate(); }); walkHint();
}
function onFlatMove(u, v) { me.u = u; me.v = v; const P = flats[st.k].userData.info, m = $('#plan .me'); if (m) { m.setAttribute('cx', u); m.setAttribute('cy', P.balcony[2] - v); } const i = v > P.D ? -1 : P.rooms.findIndex(([, a, b, c, d]) => u >= a && u <= c && v >= b && v <= d); if (i !== st.room && i >= -1) { const first = st.room === -9; st.room = i; mark(); if (!first) roomEnv(st.k, Math.max(0, i), false); } }
const win = u => `<i class="${u.open ? 'o' : ''}"></i>`;
const homeRow = (u, at) => `<button class="home" ${at}>${win(u)}<strong><span>${u.no}</span><span>${money(u.lakh)}</span></strong><small>${u.type}, ${u.face.toLowerCase()}, ${u.open ? 'available' : 'booked'}</small></button>`;
function liftBox(on, f = 0, menu) {   // floors first, then the four homes of that floor
  const b = $('#liftbox'); b.hidden = $('#veil').hidden = !on; if (!on) return; if (walkM) walkM.W.keys.clear();
  if (f && !menu) b.replaceChildren(el(`<div class="lh"><h2>Floor ${f}</h2><p>Which home do you want to enter?</p></div>${['A', 'B', 'C', 'D'].map(k => homeRow(unit(f, k), `data-home="${f}-${k}"`)).join('')}<button class="btn" data-go="lift">Other floors</button><button class="btn" data-go="noflift">Close</button>`));
  else b.replaceChildren(el(`<div class="lh"><h2>Which floor?</h2><p>${st.k ? 'You are on floor ' + st.floor + '.' : 'You are on the ground floor.'}</p></div><div class="nums">${Array.from({ length: J.N }, (_, i) => J.N - i).map(n => `<button data-up="${n}" ${n === st.floor && st.k ? 'aria-current="true"' : ''}>${n}</button>`).join('')}</div>${st.k ? '<button class="btn main" data-go="ground">Go down to the garden and pool</button>' : ''}<button class="btn" data-go="noflift">Close</button>`)); b.focus({ preventScroll: true });
}
// surroundings mirrored by the water and by the polished floor of the lobby
const gEnv = { tag: null, lum: 1 };
function groundsEnv() {
  if (!grounds || st.mode === 'load') return; const tag = Math.round(DAY.t * 12); if (gEnv.tag !== tag) {
    const keep = { tm: gl.toneMapping, f: flatRoot.visible, c: coreG.visible, tw: placeTower.last, sh: gl.shadowMap.needsUpdate, p: walkM ? Object.values(walkM.men).map(q => [q.g, q.g.visible]) : [] }; gl.toneMapping = THREE.NoToneMapping; flatRoot.visible = coreG.visible = false; placeTower(0); for (const [g] of keep.p) g.visible = false; light(false); for (const w of grounds.water) w.visible = false; for (const g of grounds.grass) g.visible = false; gl.shadowMap.needsUpdate = false;
    groundsEnv.cube ||= new THREE.WebGLCubeRenderTarget(phone ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); groundsEnv.cam ||= new THREE.CubeCamera(.1, 20000, groundsEnv.cube);
    for (const [id, at] of [['pool', [26.9, 1.25, 5]], ['lobby', [0, 1.7, 4.2]]]) { groundsEnv.cam.position.set(...at); sky.position.set(...at); groundsEnv.cam.update(gl, scene); gEnv[id] = pmSite.fromCubemap(groundsEnv.cube.texture, gEnv[id] || null); }
    for (const w of grounds.water) w.visible = true; gl.toneMapping = keep.tm; flatRoot.visible = keep.f; coreG.visible = keep.c; placeTower(...keep.tw); for (const [g, v] of keep.p) g.visible = v; gl.shadowMap.needsUpdate = keep.sh; gEnv.tag = tag; gEnv.lum = NOW.lum; light(); }
  if (!groundsEnv.done) { groundsEnv.done = 1; for (const m of waterMats) m.envMap = gEnv.pool.texture; for (const m of lobbyMats) m.envMap = gEnv.lobby.texture; for (const m of [...waterMats, ...lobbyMats]) m.needsUpdate = true; } redraw(3);
}

// ------------------------------------------------------------------ light
// One number, the time of day, sets the sun, the sky, the shadows and the lamps. The sun runs on its real path over Pune in late January.
const RAD = Math.PI / 180, LAT = 18.52 * RAD, sst = (x, a, b) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const DAY = { t: 11.25, to: 11.25, env: 0, sh: 0, busy: false, el: 0 }, glowMats = new Set(), NOW = { lum: 1, h: 48 };
const [DEC, NOON] = (() => { const el = Math.asin(SUN.y), az = Math.atan2(SUN.x, SUN.z), dec = Math.asin(Math.sin(LAT) * Math.sin(el) - Math.cos(LAT) * Math.cos(el) * Math.cos(az)); return [dec, 11.25 + Math.asin(Math.cos(el) * Math.sin(az) / Math.cos(dec)) / (15 * RAD)]; })();   // the baked light was made for 11.15 in the morning
function sunAt(T, o) { const H = (T - NOON) * 15 * RAD, c = Math.cos(DEC), n = Math.sin(DEC); return o.set(-c * Math.sin(H), Math.sin(LAT) * n + Math.cos(LAT) * c * Math.cos(H), Math.sin(LAT) * c * Math.cos(H) - Math.cos(LAT) * n); }
const HALF = Math.acos(-Math.tan(LAT) * Math.tan(DEC)) / (15 * RAD), RISE = NOON - HALF, SET = NOON + HALF, SUN0 = SUN.clone();
// height of the sun in degrees: value. in between it is blended
const tab = (h, L, o) => { let i = 0; while (i < L.length - 2 && h < L[i + 1][0]) i++; const [a, A] = L[i], [b, B] = L[i + 1], f = clamp((a - h) / (a - b), 0, 1); return typeof A === 'number' ? lerp(A, B, f) : A.isColor ? o.copy(A).lerp(B, f) : o.set(lerp(A[0], B[0], f), lerp(A[1], B[1], f), lerp(A[2], B[2], f)); };
const OUT = [[46, [1, 1, 1]], [30, [.91, .89, .86]], [18, [.72, .68, .645]], [10, [.52, .47, .455]], [5, [.40, .345, .34]], [1, [.315, .265, .29]], [-3, [.18, .165, .235]], [-7, [.09, .095, .16]]], INN = [[46, [1, 1, 1]], [30, [.94, .88, .80]], [18, [.82, .70, .57]], [10, [.67, .52, .385]], [5, [.50, .365, .265]], [1, [.33, .25, .21]], [-3, [.16, .145, .185]], [-8, [.05, .055, .09]]];
const TREE = [[46, [1.25, 1.25, 1.25]], [30, [1.19, 1.13, 1.02]], [18, [1.04, .89, .68]], [10, [.82, .63, .43]], [5, [.58, .42, .30]], [1, [.35, .27, .24]], [-3, [.20, .18, .205]], [-7, [.13, .135, .17]], [-15, [.075, .082, .115]]], HAZE = [[46, '#b7c6d6'], [30, '#bcc6cf'], [18, '#cdc2b2'], [10, '#d6b08c'], [5, '#c9906c'], [1, '#9a6c61'], [-3, '#6f5660'], [-7, '#584a5c'], [-15, '#23232f']].map(([a, c]) => [a, new THREE.Color(c)]);
const EXO = [[46, 1], [30, 1.02], [18, 1.1], [10, 1.27], [5, 1.5], [1, 1.74], [-3, 1.62], [-7, 1.42], [-15, 1.5]], EXI = [[46, 1], [30, 1.02], [18, 1.07], [10, 1.13], [5, 1.14], [1, 1.08], [-4, 1], [-15, 1]], SKYW = [[46, 1], [18, .93], [10, .82], [5, .68], [1, .52], [-3, .32], [-6, .2]];
function exposure() { light(); const inn = inside(); exposure.to = inn ? tab(NOW.h, EXI) : tab(NOW.h, EXO) * (st.mode === 'tower' || st.mode === 'load' ? .74 : walking() ? .8 : .86); redraw(); }
exposure.to = .74; const tint_ = V3(), col_ = new THREE.Color(), night_ = new THREE.Color('#14110f'), land_ = new THREE.Color('#8f9280');
function light(inn = inside()) {
  document.body.classList.toggle('dusk', NOW.h < -1.2);  sunAt(DAY.t, SUN); const h = Math.asin(SUN.y) / RAD, am = DAY.t < NOON; NOW.h = DAY.el = h; U.sw.value.copy(SUN);
  const m = U.mix.value = inn ? 1 - sst(h, -4, 10) : 1 - sst(h, -6, 4.5), low = 1 - sst(h, 3, 30), night = sst(-h, 7.5, 15);
  // colour of the sun: the lower it stands, the more air its light passes
  const air = e => 1 / (Math.sin(Math.max(e, -1) * RAD) + .50572 * Math.pow(6.07995 + Math.max(e, -1), -1.6364)), x = Math.max(0, air(h) - air(47.7)), tr = [Math.exp(-.095 * x), Math.exp(-.155 * x), Math.exp(-.285 * x)], on = sst(h, -.5, 3);
  sun.color.setRGB(tr[0], tr[1] * .871, tr[2] * .686); sun.intensity = 4.3 * on * (1 + .25 * low); sun.position.copy(SUN).multiplyScalar(130); if (SUN.y < .02) sun.position.y = 2.6; U.sk.value = sst(h, .5, 7);
  tab(h, OUT, U.da.value); tab(h, INN, U.di.value); tab(h, TREE, U.tr.value); if (am && low > 0) for (const v of [U.da.value, U.di.value, U.tr.value]) { const l = (v.x + v.y + v.z) / 3; v.set(lerp(v.x, l * .99, low * .4), lerp(v.y, l * .97, low * .4), lerp(v.z, l * 1.06, low * .4)); }
  NOW.lum = lerp(U.da.value.y, .16, m) * lerp(1, .5, night); tab(h, HAZE, scene.fog.color); if (am) scene.fog.color.lerp(col_.set('#b9a9b4').multiplyScalar(lerp(1, .55, sst(-h, 0, 8))), low * .3); skyU.haze.value.copy(scene.fog.color); LAND.copy(land_).multiplyScalar(U.tr.value.y / 1.25).lerp(night_, m);
  const az = Math.atan2(SUN.z, SUN.x), a0 = Math.atan2(SUN0.z, SUN0.x), edge = sunAt(am ? RISE : SET, tint_); skyU.rt.value.set(-.0607 - .5 * (az - a0) / 6.2832, .111 - Math.atan2(edge.z, edge.x) / 6.2832); skyU.w.value.set(1 - sst(h, -6, 3.5), low, night, tab(h, SKYW)); const mx = Math.max(...tr, 1e-3); skyU.sc.value.set(tr[0] / mx, tr[1] / mx, tr[2] / mx);
  scene.environmentIntensity = lerp(lerp(1.45, .62, m), .95, night); fill.intensity = .35 * m * lerp(1, .7, night);
  for (const l of [...glow, ...wash]) { l.intensity = l.userData.i * m; l.visible = m > .02; }
  for (const q of siteLamps) { const k = q.userData.lamp; q.color.set(k === 'poollight' ? '#cdeeff' : k === 'led' ? '#ffd9a8' : '#fff0d4').multiplyScalar(lerp(.86, k === 'led' ? 2.2 : 3.4, m)); }
  for (const g of glowMats) g.color.set(g.userData.glow === 'led' ? '#ffd9a8' : '#ffeacb').multiplyScalar(g.userData.glow === 'shade' ? lerp(.8, 1.25, m) : g.userData.glow === 'led' ? lerp(1.1, 2.2, m) : lerp(1.15, 2.6, m));
  if (gEnv.pool) { const k = clamp(NOW.lum / gEnv.lum, .2, 5); for (const q of waterMats) q.envMapIntensity = k; for (const q of lobbyMats) q.envMapIntensity = k; }
}
const sunUpdate = () => { gl.shadowMap.needsUpdate = true; redraw(3); };
// move to another time. the picture follows smoothly, the slow parts (shadows, reflections) catch up in steps
function setTime(T, now) { DAY.to = clamp(T, 6.6, 20.4); DAY.busy = true; if (now || calm) { DAY.t = DAY.to; light(); buildEnv(); exposure(); sunUpdate(); settle(); } redraw(); onTime(); }
function settle() { DAY.busy = false; light(); buildEnv(); sunUpdate(); if (st.mode === 'load') return; if (st.k) { if (inside()) roomEnv(st.k, Math.max(0, st.room ?? 0), false); else setEnv(st.k); } else if (st.mode === 'floor') setEnv(); else if (!phone || walking() || !gEnv.pool) groundsEnv(); }
function stepTime(now, dt) {
  if (!DAY.busy) return; const d = DAY.to - DAY.t; if (Math.abs(d) > .004) { DAY.t += d * (1 - Math.exp(-dt * 9)); DAY.still = now; light(); exposure(); if (now - DAY.env > (phone ? 260 : 80)) { DAY.env = now; buildEnv(); } if (now - DAY.sh > (phone ? 240 : 45) && !inside()) { DAY.sh = now; gl.shadowMap.needsUpdate = true; } redraw(2); }
  else if (now - (DAY.still || 0) > 160) { DAY.t = DAY.to; settle(); }
}
// ---- reflections: every room is photographed once from its middle, and the picture is projected back on the room's own walls
const shots = {}; const rectOf = (P, i) => i === -1 ? null : P.rooms[i];
let innerStd, innerNow = null; function innerEnv(t) { innerNow = t; innerStd ||= (() => { const s = new Set(); flatRoot.traverse(o => o.isMesh && o.material.isMeshStandardMaterial && o.material !== innerGlass() && s.add(o.material)); return [...s]; })(); for (const m of innerStd) m.envMap = t; }
let shotN = 0; function trim() { const use = new Set([E.a.value, E.b.value, innerNow]), L = Object.entries(shots).filter(([, q]) => !use.has(q.t)).sort((a, b) => a[1].n - b[1].n); while (Object.keys(shots).length > (phone ? 6 : 12) && L.length) { const [k, q] = L.shift(); q.rt.dispose(); delete shots[k]; } }
function capture(k, i) {
  const g = flats[k], P = g.userData.info; if (i < 0 || !P.rooms[i]) i = 0; const id = k + i + '@' + Math.round(DAY.t * 12); if (shots[id]) { shots[id].n = ++shotN; return shots[id]; } const r = P.rooms[i];
  const rt = new THREE.WebGLCubeRenderTarget(phone ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.08, 20000, rt);
  const keep = { tm: gl.toneMapping, m: U.mix.value, y: flatRoot.position.y, v: flatRoot.visible, c: U.clip.value, cap: U.capOn.value, s: U.spec.value, g: U.gain.value, on: E.on.value, mo: E.mirOn.value, sh: gl.shadowMap.needsUpdate, tw: placeTower.last, vis: Object.values(flats).map(q => [q, q.visible, q.userData.top.visible, q.userData.fine[0]?.visible]) }, f = st.floor || 8;
  flatRoot.position.y = fy(f) + .012; flatRoot.visible = true; for (const q of Object.values(flats)) { q.visible = q === g; q.userData.top.visible = true; } only(g); placeTower(f, 0, true); U.clip.value = 1e4; U.capOn.value = 0; U.spec.value = 0; E.on.value = 0; E.mirOn.value = 0; U.gain.value = GAIN; gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.needsUpdate = false; light(true); flatRoot.updateMatrixWorld(true);
  const at = toWorld(g, (r[1] + r[3]) / 2, (r[2] + r[4]) / 2, 1.35), a = toWorld(g, r[1] + .06, r[2] + .06, 0), b = toWorld(g, r[3] - .1, r[4] - .1, P.H); if (i === 0) at.copy(toWorld(g, r[3] * .6, r[4] * .475, 1.5));
  cc.position.copy(at); cc.update(gl, scene); const pr = pm.fromCubemap(rt.texture), t = pr.texture; rt.dispose(); shots[id] = { early: !loaded, n: ++shotN, rt: pr, t, at, lo: V3(Math.min(a.x, b.x), a.y, Math.min(a.z, b.z)), hi: V3(Math.max(a.x, b.x), b.y, Math.max(a.z, b.z)), y: flatRoot.position.y };
  gl.toneMapping = keep.tm; flatRoot.position.y = keep.y; flatRoot.visible = keep.v; U.clip.value = keep.c; U.capOn.value = keep.cap; U.spec.value = keep.s; E.on.value = keep.on; E.mirOn.value = keep.mo; U.gain.value = keep.g; gl.shadowMap.needsUpdate = keep.sh; keep.vis.forEach(([q, v, t2, fv]) => { q.visible = v; q.userData.top.visible = t2; for (const o of q.userData.fine) o.visible = fv; }); placeTower(...keep.tw); flatRoot.updateMatrixWorld(true); light(); trim(); return shots[id];
}
const slot = (n, s) => { (n ? E.b : E.a).value = s.t; const dy = flatRoot.position.y - s.y; E.lo.value[n].copy(s.lo).y += dy; E.hi.value[n].copy(s.hi).y += dy; E.at.value[n].copy(s.at).y += dy; };
let envTo = 0;
function roomEnv(k, i, now) { const s = capture(k, i); innerEnv(s.t); if (now || !E.a.value) { slot(0, s); slot(1, s); E.k.value = envTo = 0; } else { if (E.k.value > .5) { E.a.value = E.b.value; for (const q of [E.lo, E.hi, E.at]) q.value[0].copy(q.value[1]); } slot(1, s); E.k.value = 0; envTo = 1; } redraw(3); }
function setEnv(k) { const s = capture(k || 'A', 0); innerEnv(s.t); E.on.value = 0; E.mirOn.value = 0; redraw(3); }
function probeEnv(k) { E.on.value = 1; roomEnv(k, st.room ?? 0, true); }
async function warm() {   // do the slow one-time work while the tower is still on screen
  const nap = ms => new Promise(r => setTimeout(r, ms)), busy = () => st.mode !== 'tower' || anim;
  while (anim) await nap(120); if (busy()) return; flatRoot.visible = false; innerEnv(capture('A', 0).t); redraw(3); await nap(60); if (busy()) return;
  const v = [flatRoot.visible, coreG.visible]; flatRoot.visible = coreG.visible = true; const p = gl.compileAsync?.(scene, cam); [flatRoot.visible, coreG.visible] = v; await p; redraw(2);
}
// polished floor: the room is drawn a second time from below the floor and laid into the tiles
const mirror = (() => {
  const c = new THREE.PerspectiveCamera(), n = V3(0, 1, 0), pl = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(); let rt;
  return { size(w, h) { rt?.dispose(); rt = new THREE.WebGLRenderTarget(Math.max(2, w >> 1), Math.max(2, h >> 1), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); E.mir.value = rt.texture; },
    draw() {
      if (!rt || !mirror.on) { E.mirOn.value = 0; return; } const y = flatRoot.position.y; c.copy(cam); c.position.set(cam.position.x, 2 * y - cam.position.y, cam.position.z); const f = V3(0, 0, -1).applyQuaternion(cam.quaternion).multiply(V3(1, -1, 1)), u = V3(0, 1, 0).applyQuaternion(cam.quaternion).multiply(V3(1, -1, 1)).negate(); c.up.copy(u); c.lookAt(c.position.clone().add(f)); c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix);
      E.mirM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
      pl.setFromNormalAndCoplanarPoint(n, V3(0, y + .004, 0)).applyMatrix4(c.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const p = c.projectionMatrix; q.x = (Math.sign(cp.x) + p.elements[8]) / p.elements[0]; q.y = (Math.sign(cp.y) + p.elements[9]) / p.elements[5]; q.z = -1; q.w = (1 + p.elements[10]) / p.elements[14]; cp.multiplyScalar(2 / cp.dot(q)); p.elements[2] = cp.x; p.elements[6] = cp.y; p.elements[10] = cp.z + 1; p.elements[14] = cp.w; c.projectionMatrixInverse.copy(p).invert();
      const tm = gl.toneMapping; gl.toneMapping = THREE.NoToneMapping; E.mirOn.value = 0; const keep = E.mir.value; E.mir.value = null; const near = flats[st.k], hid = [outside, crown, coreG, grounds.group, roads.group, ...Object.values(flats).filter(q => q !== near)].filter(q => q.visible); for (const q of hid) q.visible = false; gl.setRenderTarget(rt); gl.clear(); gl.render(scene, c); gl.setRenderTarget(null); for (const q of hid) q.visible = true; E.mir.value = keep; gl.toneMapping = tm; E.mirOn.value = 1;
    }, on: !phone };
})();
const perf = { r: 0, max: 0, slow: 0, fast: 0 };
// time the graphics card really spends on a picture, where the browser can tell; otherwise judge by the time between pictures
const timer = (() => {
  const g = gl.getContext(), x = g.getExtension('EXT_disjoint_timer_query_webgl2'); if (!x) return null; let q = null, busy = false; const T = { ms: 0, n: 0, begin() { if (busy) return; q = g.createQuery(); g.beginQuery(x.TIME_ELAPSED_EXT, q); T.open = true; }, end() { if (T.open) { g.endQuery(x.TIME_ELAPSED_EXT); T.open = false; busy = true; } },
    read() { if (!busy || !g.getQueryParameter(q, g.QUERY_RESULT_AVAILABLE)) return; if (!g.getParameter(x.GPU_DISJOINT_EXT)) { T.ms = g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; T.n++; } g.deleteQuery(q); busy = false; } }; return T;
})();
function adapt(dt) {   // keep it fluid: lower the resolution a little if pictures take too long, raise it again when they do not
  if (timer) { const n = timer.n; timer.read(); if (n === timer.n) return; dt = timer.ms > 13 ? .03 : timer.ms < 8 ? .01 : .02; }
  if (dt > .2) return; perf.slow = dt > .022 ? perf.slow + 1 : Math.max(0, perf.slow - 1); perf.fast = dt < .0175 ? perf.fast + 1 : 0;
  if (perf.slow > 14 && perf.r > .7) { if (perf.r < .85 && mirror.on && !anim) mirror.on = false; else perf.r = Math.max(.7, perf.r - .14); perf.slow = perf.fast = 0; size(); } else if (perf.fast > 110 && perf.r < perf.max) { perf.r = Math.min(perf.max, perf.r + .14); perf.fast = 0; size(); }
}

// ------------------------------------------------------------------ side panel
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content; };
const IC = { walk: '<circle cx="13" cy="4.6" r="1.9"/><path d="m9.2 21 2.4-6.2-2.2-2.4 1-4.6 3.2 1.4 1.7 2.6 2.7.9M7.2 12.4l.7-3.4 2.5-1.2M14.6 21l-1-4.4-2-2"/>', up: '<path d="m6 14 6-6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>', door: '<path d="M6 21V3.8h12V21M3.5 21h17M14.6 12.4v.4"/>', turn: '<path d="M4 12a8 3.4 0 0 0 16 0M20 12a8 3.4 0 0 0-3-2.6M4 12a8 3.4 0 0 1 9-3.3"/><path d="m11 6.4 2.4 2.3L11 11"/>', home: '<path d="M5 21V3.8h14V21M3 21h18"/><path d="M8.4 7.4h2.2v3H8.4zM13.4 7.4h2.2v3h-2.2zM8.4 13.6h2.2v3H8.4zM13.4 13.6h2.2v3h-2.2z"/>', sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.8v2.1M12 19.1v2.1M2.8 12h2.1M19.1 12h2.1M5.5 5.5 7 7M17 17l1.5 1.5M18.5 5.5 17 7M7 17l-1.5 1.5"/>', back: '<path d="M14.5 5.5 8 12l6.5 6.5"/>' }, ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`;
const BACK = { floor: () => ['Back to tower', showTower], flat: () => ['Back to floor ' + st.floor, () => showFloor(st.floor)], room: () => ['Back to 3D plan', () => showFlat(st.floor, st.k)], walk: () => st.k ? ['Back to 3D plan', () => showFlat(st.floor, st.k)] : ['Back to tower', showTower] };
const backTo = () => st.ask ? ['Back', () => { st.ask = false; panel(); }] : BACK[st.mode]?.();
function goBack() { if (!$('#guide').hidden) return guide(false); if (!$('#liftbox').hidden) return liftBox(false); backTo()?.[1](); }
const rows = () => { for (let n = 1; n <= J.N; n++) { const b = $('#f' + n); if (!b) return; b.children[1].innerHTML = ['A', 'B', 'C', 'D'].map(k => { const u = unit(n, k); return `<i class="${st.type !== 'all' && u.n !== st.type ? 'x' : u.open ? 'o' : ''}"></i>`; }).join(''); const c = openOn(n); b.children[2].textContent = c ? c + ' available' : 'All booked'; } };
function wide(on) { app.classList.toggle('wide', on); $('#wide').textContent = tight() ? (on ? 'Details' : 'Full view') : on ? 'Show panel' : 'Hide panel'; size(); }
function panel() {
  mainB.scrollTop = 0; st.ask = false; view.classList.toggle('walk', walking());
  const { mode, floor: f, k } = st; strip.innerHTML = ''; strip.hidden = false; tagList = []; tags.innerHTML = ''; const bk = backTo(), b = $('#back'); b.hidden = !bk; if (bk) b.lastElementChild.textContent = bk[0]; if (tight()) wide(inside() || walking()); else size();
  if (mode === 'tower') {
    mainB.replaceChildren(el(`<h1>Tekdi Residences</h1><p class="lead">${J.N} floors, ${J.N * 4} homes. Choose a floor here, or ${phone ? 'tap' : 'click'} it on the tower.</p>
      <div class="seg" role="group" aria-label="Home type">${[['all', 'All homes'], ['2bhk', '2 BHK'], ['3bhk', '3 BHK']].map(([v, t]) => `<button id="t-${v}" data-type="${v}" aria-pressed="${st.type === v}">${t}</button>`).join('')}</div><p class="key"><span><i class="o"></i>Available</span><span><i></i>Booked</span></p><div id="lift">${Array.from({ length: J.N }, (_, i) => J.N - i).map(n => `<button id="f${n}" data-floor="${n}" aria-label="Floor ${n}"><b>${n}</b><div class="wins"></div><span></span></button>`).join('')}</div><button class="btn few" data-go="ask">Enquire on WhatsApp</button>`)); rows();
    strip.append(el(`<button class="main" data-spot="gate">${ic('walk')}Walk outside</button>` + [['Entrance', 0], ['Garden and pool', 1], ['Back side', 2], ['From above', 3]].map(([t, i]) => `<button id="cam${i}" data-cam="${i}">${t}</button>`).join('')));
  } else if (mode === 'walk' && !k) {
    mainB.replaceChildren(el(`<h2>Walk outside</h2><p class="lead">See the garden, the pool, the lobby and the street.</p>${keyHelp()}
      <div class="seg" role="group" aria-label="Person"><button data-who="man" aria-pressed="${walkM.who === 'man'}">Man</button><button data-who="woman" aria-pressed="${walkM.who === 'woman'}">Woman</button></div>${eyeSeg()}<button class="btn" data-go="lift">${ic('up')}Go up to a home</button>`));
    strip.append(el(Object.entries(walkM.SPOTS).map(([n, q]) => `<button data-spot="${n}">${q.t}</button>`).join('')));
  } else if (mode === 'floor') {
    mainB.replaceChildren(el(`<h2>Floor ${f}</h2><p class="lead">Choose a home to see its plan and price.</p>${['A', 'B', 'C', 'D'].map(q => homeRow(unit(f, q), `data-flat="${q}" id="u${q}"`)).join('')}<p class="key"><span><i class="o"></i>Available</span><span><i></i>Booked</span></p>`));
    strip.append(el(`<button id="dn" data-floor="${f - 1}" ${f <= 1 ? 'disabled' : ''}>${ic('down')}${f <= 1 ? 'Lowest floor' : 'Floor ' + (f - 1)}</button><button id="up" data-floor="${f + 1}" ${f >= J.N ? 'disabled' : ''}>${ic('up')}${f >= J.N ? 'Top floor' : 'Floor ' + (f + 1)}</button>`));
    for (const q of ['A', 'B', 'C', 'D']) { const u = unit(f, q), P = flats[q].userData.info; tag(`<b>${win(u)}${u.no}</b>${u.type}`, () => toWorld(flats[q], P.W * .5, P.D * .55, 1.7), '', () => showFlat(f, q)); }
  } else {
    const u = unit(f, k), P = flats[k].userData.info, inn = mode === 'room' || mode === 'walk';
    mainB.replaceChildren(el(`<h2>Home ${u.no}</h2><p class="lead" style="margin-bottom:0">${u.type} on floor ${f}, ${u.face.toLowerCase()} facing</p>
      ${inn ? '' : `<p class="price">${money(u.lakh)}</p><p class="state">${win(u)}${u.open ? 'Available' : 'Booked. The same plan is on other floors.'}</p>`}${plan(P)}${inn ? '<p class="lead" style="margin:0 0 6px">' + (phone ? 'Tap' : 'Click') + ' a room to go there.</p>' : `<div class="facts"><div><b>${u.carpet.toLocaleString('en-IN')} sq ft</b>Carpet area, approx.</div><div><b>${u.balcony} sq ft</b>Balcony</div></div>`}
      ${inn ? (mode === 'walk' ? eyeSeg() + `<button class="btn" data-go="ground">${ic('down')}Go down to the garden</button>` : `<button class="btn" data-go="walkin">${ic('walk')}Walk with a person</button>`) : `<ul class="rooms">${P.rooms.map((r, i) => `<li><button data-room="${i}" id="r${i}" ${viewable(P, i) ? '' : 'disabled'}>${r[0]}<span>${dims(r)}</span></button></li>`).join('')}<li><button data-room="-1" id="r-1">Balcony<span>${ftin(P.balcony[1] - .2)} × ${ftin(P.balcony[2] - P.D - .1)}</span></button></li></ul>`}<button class="btn" id="ask" data-go="ask">Enquire on WhatsApp</button>`));
    if (inn) { P.rooms.forEach((r, i) => viewable(P, i) && strip.append(el(`<button data-room="${i}" aria-pressed="${i === st.room}">${r[0].replace(' and dining', '').replace(' bedroom', '<span class="lg"> bedroom</span>')}</button>`))); strip.append(el(`<button data-room="-1" aria-pressed="${st.room === -1}">Balcony</button>`)); mark(); }
    else { strip.append(el(`<button class="main" id="enter" data-room="0">${ic('door')}Step inside</button><button data-go="walkin">${ic('walk')}Walk with a person</button>`)); P.rooms.forEach((r, i) => { if (!/Passage|Utility/.test(r[0])) tag(`<b>${r[0]}</b><span class="dm">${dims(r)}</span>`, () => toWorld(flats[k], (r[1] + r[3]) / 2, (r[2] + r[4]) / 2, 1.5), '', viewable(P, i) ? () => showRoom(i) : null); }); }
  }
  redraw();
}
const keyHelp = () => phone ? '<p class="lead">Move with the round pad. Drag on the picture to look around.</p>' : '<div class="keys"><div class="pad" aria-hidden="true"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></div><p>Walk with these keys or the arrows. Hold Shift to run. Drag with the mouse to look around.</p></div>';
const eyeSeg = () => `<div class="seg" role="group" aria-label="View" style="margin-top:8px"><button data-eye="0" aria-pressed="${!walkM.W.first}">From behind</button><button data-eye="1" aria-pressed="${walkM.W.first}">Own eyes</button></div>`;
// four short lines that explain everything, shown once and again on request
function guide(on) {
  const g = $('#guide'); g.hidden = $('#veil').hidden = !on; if (!on) { try { localStorage.setItem('tekdi-guide', '1'); } catch { } return; }
  g.replaceChildren(el(`<h2>How to use</h2><ul>${[['turn', 'Look around', phone ? 'Drag with one finger. Pinch to come closer.' : 'Drag with the mouse. Scroll to come closer.'], ['home', 'See a home', 'Choose a floor, then a home. A yellow window means it is available.'], ['walk', 'Go inside or walk outside', 'Use the bar at the bottom. It always shows where you can go next.'], ['sun', 'Change the light', 'Slide the sun at the top, from morning to night.'], ['back', 'Go back', phone ? 'Press Back at the top left.' : 'Press Back at the top left, or the Esc key.']].map(([i, a, b]) => `<li><span>${ic(i)}</span><b>${a}</b><small>${b}</small></li>`).join('')}</ul><button class="btn main" data-go="guide-off">Start</button>`)); g.focus({ preventScroll: true });
}
const VK = ['Living and dining', 'Kitchen', 'Parents bedroom', 'Kids bedroom', 'Master bedroom', 'Master bath'], viewable = (P, i) => VK.includes(P.rooms[i][0]);
const openOn = f => ['A', 'B', 'C', 'D'].filter(k => (st.type === 'all' || J.T[k][0] === st.type) && unit(f, k).open).length;
function mark() { document.querySelectorAll('#strip button').forEach(b => { const on = +b.dataset.room === st.room; b.setAttribute('aria-pressed', on); if (on) strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }); document.querySelectorAll('#plan .rm').forEach(b => b.classList.toggle('on', inside() && +b.dataset.room === st.room)); }
function plan(P) {
  const H = P.balcony[2], y = v => H - v, R = (a, b, c, d, cl, ex = '') => `<rect class="${cl}" x="${a.toFixed(2)}" y="${y(d).toFixed(2)}" width="${(c - a).toFixed(2)}" height="${(d - b).toFixed(2)}" ${ex}/>`; let s = '';
  P.rooms.forEach((r, i) => s += R(r[1], r[2], r[3], r[4], 'rm', viewable(P, i) ? `data-room="${i}"` : 'style="cursor:default"')); s += R(P.balcony[0] + .1, P.D, P.balcony[1], H - .05, 'rm', 'data-room="-1"');
  P.foot.forEach(q => s += R(...q, 'ft')); const cut = [...P.doors.map(d => d.slice(0, 4)), ...P.gaps.map(d => d.slice(0, 4))];
  const seg = (ax, p, a, b, t) => { let L = [[a, b]]; for (const [x, q, c, d] of [...cut, ...P.windows.map(w => w.slice(0, 4)), ['v', 0, ...P.main]]) if (x === ax && Math.abs(q - p) < .2) L = L.flatMap(([m, n]) => d <= m || c >= n ? [[m, n]] : [[m, c], [d, n]].filter(z => z[1] - z[0] > .01)); return L.map(([m, n]) => ax === 'v' ? R(m, p - t, n, p + t, 'wl') : R(p - t, m, p + t, n, 'wl')).join(''); };
  s += seg('v', .1, 0, P.W, .1) + seg('v', P.D - .1, 0, P.W, .1) + seg('u', .08, 0, P.D, .08) + seg('u', P.W - .1, 0, P.D, .1); const done = new Set();
  for (const [, a, b, c, d] of P.rooms) for (const [ax, p, m, n] of [['u', a, b, d], ['u', c, b, d], ['v', b, a, c], ['v', d, a, c]]) { if (p < .05 || (ax === 'u' && p > P.W - .05) || (ax === 'v' && p > P.D - .05)) continue; const id = [ax, p, m, n].join(); if (done.has(id)) continue; done.add(id); s += seg(ax, p, m, n, .07); }
  for (const [ax, p, a, b] of P.windows) s += ax === 'v' ? R(a, p > 1 ? p - .16 : .04, b, p > 1 ? p - .04 : .16, 'wn') : R(p - .16, a, p - .04, b, 'wn');
  return `<svg id="plan" viewBox="-.3 -.3 ${P.W + .6} ${H + .6}" role="img" aria-label="Floor plan. Choose a room to step inside."><g transform="${st.k && J.T[st.k][1][0] < 0 ? `translate(${P.W} 0) scale(-1 1)` : ''} ${st.k && J.T[st.k][1][3] < 0 ? `translate(0 ${H}) scale(1 -1)` : ''}">${s}${st.mode === 'room' ? `<circle class="me" r=".28" cx="${me.u}" cy="${y(me.v)}"/>` : ''}</g></svg>`;
}
function askForm() {
  if (tight() || app.classList.contains('wide')) wide(false); st.ask = true; const u = st.k ? unit(st.floor, st.k) : null, what = u ? `flat ${u.no} (${u.type}, floor ${u.f})` : 'the homes'; $('#back').hidden = false; $('#back').lastElementChild.textContent = 'Back';
  mainB.replaceChildren(el(`<h2>Book a visit</h2><p class="lead">${u ? `${u.no}, ${u.type}, floor ${u.f}. ` : ''}WhatsApp opens with the message ready. You press send.</p>
    <form id="ask-form"><label for="nm">Your name</label><input id="nm" autocomplete="name"><label for="when">Good time to visit</label><select id="when"><option>Weekday morning</option><option>Weekday evening</option><option selected>Saturday</option><option>Sunday</option></select><a class="btn main" id="wa" style="margin-top:20px" target="_blank" rel="noopener">Open WhatsApp</a><p>AUSM Studios, +91 91563 62517</p></form>`));
  const upd = () => { const n = $('#nm').value.trim(); $('#wa').href = `https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(`Hello AUSM Studios, ${n ? 'this is ' + n + '. ' : ''}I saw ${what} in the Tekdi Residences 3D demo. I would like to visit: ${$('#when').value}.`); }; $('#ask-form').addEventListener('input', upd); $('#ask-form').addEventListener('submit', e => { e.preventDefault(); upd(); $('#wa').click(); }); upd(); mainB.scrollTop = 0; $('#nm').focus({ preventScroll: true });
}

// ---- the light bar: evening gets more room than noon, because more happens there
const SL = [[0, 6.7], [.12, 7.9], [.5, 15.5], [.9, 19.1], [1, 20.3]], sun_ = $('#sun'), range = $('#time'), knob = $('#knob'), clk = $('#clock');
const toT = q => { let i = 0; while (i < SL.length - 2 && q > SL[i + 1][0]) i++; const [a, A] = SL[i], [b, B] = SL[i + 1]; return A + (B - A) * clamp((q - a) / (b - a), 0, 1); }, toS = T => { let i = 0; while (i < SL.length - 2 && T > SL[i + 1][1]) i++; const [a, A] = SL[i], [b, B] = SL[i + 1]; return a + (b - a) * clamp((T - A) / (B - A), 0, 1); };
function onTime() {
  const w = sun_.clientWidth, r = sun_.clientHeight / 2, q = toS(DAY.to), x = r + q * (w - 2 * r), m = Math.round(DAY.to * 12) * 5, H = Math.floor(m / 60), t = `${(H + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; if (!w) return;
  range.value = Math.round(q * 1000); range.setAttribute('aria-valuetext', t); knob.style.left = x + 'px'; clk.textContent = t; clk.style.left = clamp(x, 38, w - 38) + 'px'; const dark = DAY.to > SET + .09 || DAY.to < RISE - .09; knob.children[0].toggleAttribute('hidden', dark); knob.children[1].toggleAttribute('hidden', !dark);
  for (const b of sun_.querySelectorAll('.w')) { const c = r + toS(+b.dataset.at) * (w - 2 * r); b.style.left = c + 'px'; b.style.opacity = Math.abs(c - x) < b.offsetWidth / 2 + r + 1 ? 0 : 1; }
}
{ let id = null; const mv = e => { const r = sun_.getBoundingClientRect(); setTime(toT(clamp((e.clientX - r.left - r.height / 2) / (r.width - r.height), 0, 1))); }, hold = on => { clearTimeout(hold.t); if (on) sun_.classList.add('hold'); else hold.t = setTimeout(() => sun_.classList.remove('hold'), 1400); };
  sun_.addEventListener('pointerdown', e => { id = e.pointerId; hold(true); try { sun_.setPointerCapture(id); } catch { } mv(e); e.preventDefault(); }); sun_.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); }); for (const n of ['pointerup', 'pointercancel']) sun_.addEventListener(n, () => { id = null; hold(false); }); range.addEventListener('input', () => setTime(toT(range.value / 1000)));
  range.addEventListener('keydown', e => { const d = { ArrowLeft: -.25, ArrowDown: -.25, ArrowRight: .25, ArrowUp: .25, PageDown: -1, PageUp: 1 }[e.key]; if (d && !walking()) { e.preventDefault(); hold(true); hold(false); setTime(Math.round((DAY.to + d) * 4) / 4); } }); addEventListener('resize', onTime); }

// ---- labels that follow the 3D scene
let tagList = [];
function tag(html, pos, cls, fn) { const b = document.createElement(fn ? 'button' : 'div'); b.className = 'tag ' + cls; b.innerHTML = html; if (fn) b.onclick = fn; tags.append(b); tagList.push([b, pos]); }
const pv = V3();
function drawTags() {
  const w = view.clientWidth, h = view.clientHeight, hide = !!anim, used = [];
  for (const [b, pos] of tagList) { pv.copy(pos()).project(cam); const x = (pv.x * .5 + .5) * w, y = (-pv.y * .5 + .5) * h, bw = b.offsetWidth, bh = b.offsetHeight, r = [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2]; const clash = used.some(q => r[0] < q[2] + 3 && r[2] > q[0] - 3 && r[1] < q[3] + 3 && r[3] > q[1] - 3); const gone = hide || pv.z > 1 || clash || r[0] < off.now + 6 || r[2] > w - 4 || r[1] < (small() ? 112 : 74) || r[3] > h - 78; if (!gone) used.push(r); b.style.visibility = gone ? 'hidden' : 'visible'; b.style.transform = `translate(${r[0].toFixed(1)}px,${r[1].toFixed(1)}px)`; }
}

// ------------------------------------------------------------------ input
document.addEventListener('click', e => {
  const b = e.target.closest('[data-floor],[data-flat],[data-room],[data-go],[data-type],[data-cam],[data-spot],[data-who],[data-eye],[data-up],[data-home]'); if (!b || b.disabled) return; if (b.dataset.go !== 'lift' && b.closest('.sheet') === null && !$('#veil').hidden) return; const d = b.dataset;
  if (d.spot) showWalk(d.spot); else if (d.who) { walkM.who = d.who; document.querySelectorAll('[data-who]').forEach(q => q.setAttribute('aria-pressed', q === b)); } else if (d.eye) walkM.setFirst(d.eye === '1'); else if (d.up) liftBox(true, +d.up); else if (d.home) { const [f, k] = d.home.split('-'); liftBox(false); walkFlat(+f, k); }
  else if (d.floor) showFloor(+d.floor); else if (d.flat) showFlat(st.floor, d.flat); else if (d.room !== undefined) showRoom(+d.room);
  else if (d.type) { st.type = d.type; document.querySelectorAll('[data-type]').forEach(q => q.setAttribute('aria-pressed', q === b)); rows(); }
  else if (d.cam) { const D = towerDist(), q = [[[.14, .1, .9], [0, 24, 0], 1.08], [[.8, .34, .52], [5, 17, 2], .98], [[-.55, .34, -.85], [0, 23, 0], 1], [[.35, .95, .6], [0, 20, 0], 1.05]][+d.cam]; fly(V3(...q[0]).multiplyScalar(D * q[2]).add(V3(0, 4, 0)), V3(...q[1]), 34, 1700); }
  else if (d.go === 'tower') showTower(); else if (d.go === 'floor') showFloor(st.floor); else if (d.go === 'flat') showFlat(st.floor, st.k); else if (d.go === 'ask') askForm(); else if (d.go === 'walkin') walkFlat(st.floor, st.k, true); else if (d.go === 'ground') showWalk('lobby'); else if (d.go === 'lift') liftBox(true, 0, true); else if (d.go === 'noflift') liftBox(false); else if (d.go === 'guide-off') guide(false);
});
document.addEventListener('pointerover', e => { const b = e.target.closest?.('#lift [data-floor]'); if (b && st.mode === 'tower') hover(+b.dataset.floor, false); });
$('#wide').onclick = () => wide(!app.classList.contains('wide')); $('#back').onclick = goBack; $('#help').onclick = () => guide(true); $('#veil').onclick = () => { guide(false); liftBox(false); };

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), box = new THREE.Box3(), hit = V3(); let down = null, hov = 0;
const aim = e => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam); };
function hover(f, tip) {
  if (hov !== f || !band.visible) { hov = f; band.visible = !!f; if (f) band.position.set(0, fy(f) + 1.45, -.1); document.querySelectorAll('#lift button').forEach(b => b.classList.toggle('on', +b.dataset.floor === f)); tagList = []; tags.innerHTML = ''; if (f && tip) tag(`<b>Floor ${f}</b>${openOn(f) ? openOn(f) + ' available' : 'All booked'}`, () => { const s = Math.sign(cam.position.x) || 1; return V3(s * 15.6, fy(f) + 1.5, cam.position.z > 0 ? 9 : -9); }, 'tip'); redraw(); }
}
const pickFloor = () => { box.min.set(-15.2, J.G, -9); box.max.set(15.2, fy(J.N + 1), 10.9); return ray.ray.intersectBox(box, hit) ? clamp(Math.floor((hit.y - .001 - J.G) / J.FH) + 1, 1, J.N) : 0; };
canvas.addEventListener('pointerdown', e => { vel.yaw = vel.pitch = 0; down = { x: e.clientX, y: e.clientY, t: performance.now(), yaw: me.yaw, pitch: me.pitch, id: e.pointerId }; orbit.autoRotate = false; if (st.mode === 'room') { canvas.setPointerCapture(e.pointerId); hint.style.opacity = 0; } });
canvas.addEventListener('pointermove', e => {
  if (st.mode === 'tower' && !down && !anim && e.pointerType === 'mouse') { aim(e); const f = pickFloor(); hover(f, true); canvas.style.cursor = f ? 'pointer' : 'grab'; }
  if (st.mode === 'room') { canvas.style.cursor = down ? 'grabbing' : 'grab'; if (down && down.id === e.pointerId) { const k = cam.fov / view.clientHeight * Math.PI / 180 * 1.15; const n = performance.now(), dt = Math.max(8, n - (down.n || n - 16)) / 1000, y = down.yaw + (e.clientX - down.x) * k, p = clamp(down.pitch + (e.clientY - down.y) * k, -1.2, 1.2); vel.yaw = lerp(vel.yaw, clamp((y - me.yaw) / dt, -4, 4), .4); vel.pitch = lerp(vel.pitch, clamp((p - me.pitch) / dt, -3, 3), .4); down.n = n; me.yaw = y; me.pitch = p; look(); } }
});
addEventListener('pointerup', e => {
  const d = down; down = null; if (d && performance.now() - (d.n || 0) > 90) vel.yaw = vel.pitch = 0; if (!d || e.target !== canvas || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 || performance.now() - d.t > 500 || anim) return; aim(e);
  if (st.mode === 'tower') { const f = pickFloor(); if (f) showFloor(f); }
  else if (st.mode === 'floor') { const p = plane(fy(st.floor) + .8); if (p) for (const g of Object.values(flats)) { const q = g.worldToLocal(p.clone()), P = g.userData.info; if (q.x > 0 && q.x < P.W && -q.z > 0 && -q.z < P.balcony[2]) return showFlat(st.floor, g.userData.k); } }
  else if (st.mode === 'flat') { const g = flats[st.k], P = g.userData.info, p = plane(fy(st.floor) + .5); if (p) { const q = g.worldToLocal(p.clone()), u = q.x, v = -q.z; if (v > P.D && v < P.balcony[2] && u < P.balcony[1]) return showRoom(-1); const i = P.rooms.findIndex(([, a, b, c, dd]) => u > a && u < c && v > b && v < dd); if (i >= 0 && viewable(P, i)) showRoom(i); } }
  else if (st.mode === 'room') { const p = plane(fy(st.floor)); if (p) { const g = flats[st.k], q = g.worldToLocal(p.clone()); if (Math.hypot(q.x - me.u, -q.z - me.v) < 9) { const r = route(g.userData.info.grid, [me.u, me.v], [q.x, -q.z]); if (r) goTo([q.x, -q.z], null, true); } } }
});
addEventListener('pointercancel', () => down = null);
const plane = y => ray.ray.intersectPlane(new THREE.Plane(V3(0, 1, 0), -y), hit) ? hit.clone() : null;
canvas.addEventListener('wheel', e => { if (st.mode === 'room') { e.preventDefault(); cam.fov = clamp(cam.fov + Math.sign(e.deltaY) * 3, 32, 88); cam.updateProjectionMatrix(); redraw(); } }, { passive: false });
const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', KeyQ: 'tl', KeyE: 'tr' };
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape') { goBack(); return; } if (st.mode === 'room' && KEY[e.code]) { keys.add(KEY[e.code]); walk = null; e.preventDefault(); redraw(); } });
addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', () => keys.clear());

const vel = { f: 0, s: 0, t: 0, yaw: 0, pitch: 0 };
function spring(cur, to, v, smooth, dt) { const o = 2 / smooth, x = o * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), c = cur - to, t = (v + o * c) * dt; return [to + (c + t) * e, (v - o * t) * e]; }   // critically damped
function stepWalk(dt) {
  const g = flats[st.k], N = g.userData.info.grid, can = (u, v) => { const x = Math.floor(u / N.S), y = Math.floor(v / N.S); return x >= 0 && y >= 0 && x < N.w && y < N.h && N.ok[y * N.w + x]; };
  const k = 1 - Math.exp(-dt * 7), want = keys.size; vel.f += (((keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0)) * 1.9 - vel.f) * k; vel.s += (((keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0)) * 1.6 - vel.s) * k; vel.t += (((keys.has('tl') ? 1 : 0) - (keys.has('tr') ? 1 : 0)) * 1.5 - vel.t) * k;
  if (want || Math.abs(vel.f) + Math.abs(vel.s) + Math.abs(vel.t) > .01) {
    me.yaw += vel.t * dt; const wx = -Math.sin(me.yaw) * vel.f + Math.cos(me.yaw) * vel.s, wz = -Math.cos(me.yaw) * vel.f - Math.sin(me.yaw) * vel.s, du = wx * g.scale.x * dt, dv = -wz * g.scale.z * dt;
    if (!can(me.u, me.v) || can(me.u + du, me.v + dv)) { me.u += du; me.v += dv; } else if (can(me.u + du, me.v)) me.u += du; else if (can(me.u, me.v + dv)) me.v += dv; look();
  }
  if (!down && Math.abs(vel.yaw) + Math.abs(vel.pitch) > .002) { me.yaw += vel.yaw * dt; me.pitch = clamp(me.pitch + vel.pitch * dt, -1.2, 1.2); const f = Math.exp(-dt * 5); vel.yaw *= f; vel.pitch *= f; look(); }   // look inertia
  if (walk) {
    const w = walk; w.t = Math.min(1, w.t + dt / w.T); const s = step5(w.t) * .55 + (w.t * w.t * (3 - 2 * w.t)) * .45, d = s * w.L, [u, v] = w.at(d); me.u = u; me.v = v;
    if (!down) {
      const [a, b] = w.at(d + 1.15), [a0, b0] = w.at(d - .15), D = toWorld(g, a, b).sub(toWorld(g, a0, b0)), dir = D.lengthSq() > .02 ? Math.atan2(-D.x, -D.z) : w.y1 ?? me.yaw; let to = w.y1 === null ? dir : w.L < 1.4 ? w.y1 : null;
      if (to === null) { const e = step5(clamp((w.t - .55) / .4, 0, 1)); to = dir + turn(dir, w.y1) * e; }
      [me.yaw, w.vel] = spring(me.yaw, me.yaw + turn(me.yaw, to), w.vel, w.t > .92 ? .3 : .55, dt); me.pitch += (-.06 - me.pitch) * (1 - Math.exp(-dt * 2.5));
    } else w.y1 = null;
    look(); if (w.t >= 1 && (w.y1 === null || Math.abs(turn(me.yaw, w.y1)) < .004)) walk = null; else if (w.t >= 1) redraw();
  }
}

// ------------------------------------------------------------------ loop
// the building stands in the middle of the free part of the picture
function shift() { const w = view.clientWidth, h = view.clientHeight; if (Math.abs(off.now - off.to) < .5) off.now = off.to; if (off.now || off.y) cam.setViewOffset(w, h, -off.now / 2, -off.y, w, h); else cam.clearViewOffset(); }
function size() { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; gl.setPixelRatio(perf.r || (perf.r = perf.max = PR)); gl.setSize(w, h, false); mirror.size(w * perf.r, h * perf.r); cam.aspect = w / h; off.to = !small() && !app.classList.contains('wide') && !inside() && !walking() ? 364 : 0; off.y = small() && !inside() && !walking() ? 20 : 0; $('#help').textContent = tight() ? 'Help' : 'How to use'; shift(); onTime(); if (st.mode === 'room') cam.fov = inFov(); cam.updateProjectionMatrix(); redraw(3); }
const ro = new ResizeObserver(size); ro.observe(view);
let clock = 0, drawn = 0; const alive = () => !calm && !document.hidden && (st.mode === 'tower' || walking() || st.mode === 'room' && st.room === -1);   // water, leaves and people move
let last = performance.now(), sharp = false, still = 0;   // when nothing moves, one picture is drawn at full sharpness
function draw() { if (timer) timer.begin(); sky.position.copy(cam.position); if (inside() && !anim) mirror.draw(); else E.mirOn.value = 0; S.sunV.value.copy(SUN).transformDirection(cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); const cast = gl.shadowMap.needsUpdate && grounds; if (cast) grounds.casters.visible = true; gl.render(scene, cam); if (cast) grounds.casters.visible = false; if (timer) timer.end(); }
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (dirty > 0 || anim || walk) adapt(raw); if (anim) anim(now); else if (st.mode !== 'room' && !walking()) orbit.update(); clock += dt; if (walkM && !anim) { if (walkM.update(dt, clock)) redraw(1); }
  if (grounds && alive()) { roads.update(cam, dt, walking() && walkM.W.place === 'site' ? walkM.W.pos : null, grounds); grounds.update(cam, clock, walking() || cam.position.y < 9); if (!phone || walking() || now - drawn > 32) redraw(1); }
  if (st.mode === 'room') stepWalk(dt); stepTime(now, dt); if (off.now !== off.to) { off.now = calm || st.mode === 'load' ? off.to : lerp(off.now, off.to, 1 - Math.exp(-dt * 7)); shift(); redraw(); }
  const e = gl.toneMappingExposure; if (Math.abs(e - exposure.to) > .002) { gl.toneMappingExposure = lerp(e, exposure.to, calm ? 1 : Math.min(1, dt * 5)); redraw(); }
  if (envTo && E.k.value < 1) { E.k.value = Math.min(1, E.k.value + dt * 1.1); redraw(); }
  if (dirty > 0) { if (sharp) { sharp = false; size(); } still = drawn = now; dirty--; draw(); drawTags(); } else if (!sharp && now - still > 220 && perf.r < perf.max - .01) { sharp = true; const w = view.clientWidth, h = view.clientHeight; gl.setPixelRatio(perf.max); gl.setSize(w, h, false); mirror.size(w * perf.max, h * perf.max); const on = mirror.on; mirror.on = !phone; draw(); mirror.on = on; }
}

// ------------------------------------------------------------------ start
const ready = () => flatsReady ||= makeFlats();
async function start() {
  want = 7.4e6; groundsP = buildSite({ scene, json, pack: n => pack(n, true), image, geom, phone, sun, gl, exterior, grassMat, farTrees: a => farTrees?.(a) }).then(g => { grounds = g; siteUp(); }); const roadsP = buildRoads({ scene, json, pack: n => pack(n, true), geom, phone, sun, sunDir: SUN }).then(r => roads = r); const cityP = realCity(); const [tj, t, cd, cn, i3, i2] = await Promise.all([json('tower.json'), glb('tower.glb', 1), image('card_day.webp', 1), image('card_night.webp', 1), json('3bhk.json'), json('2bhk.json')]);
  J = tj; J.area = { '3bhk': area(i3), '2bhk': area(i2) };   outsideScene(t); await Promise.all([cityP, groundsP, roadsP]); light(); buildEnv(); windowCards(cd, cn); placeTower(0); size(); cam.near = .5; showTower();
  gl.setAnimationLoop(frame); grounds.sort(cam, true); sunUpdate(); setTimeout(groundsEnv, 400); $('#load').style.opacity = 0; setTimeout(() => $('#load').hidden = true, 700); { let seen = 0; try { seen = localStorage.getItem('tekdi-guide'); } catch { } if (!seen && !FIRST.replace('#desk', '')) guide(true); }
  if (/^#walk/.test(FIRST)) showWalk(FIRST.split('-')[1] || 'gate'); const h = FIRST.match(/^#(?:floor-(\d+)|flat-(\d+)([1-4]))/); ready().then(() => { if (h && st.mode === 'tower') { if (h[1]) showFloor(clamp(+h[1], 1, J.N)); else { const f = clamp(Math.floor(+(h[2] + h[3]) / 100), 1, J.N); showFlat(f, 'ABCD'[h[3] - 1]); } } });
  ready().then(() => setTimeout(warm, 2300));
  window.tour = { dbg: () => ({ rt: envRT, cube: envCube }), labels: drawTags, uiStep() { off.now = off.to; shift(); }, off, guide, goBack, panel, showWalk, walkFlat, groundsEnv, S, get walkM() { return walkM; }, get grounds() { return grounds; }, light, get roads() { return roads; }, step(dt) { clock += dt; walkM?.update(dt, clock); roads.update(cam, dt, walking() && walkM.W.place === 'site' ? walkM.W.pos : null, grounds); grounds.update(cam, clock, true); }, route, insideSetup, look, probeEnv, exposure, V3: THREE.Vector3, goTo, perf, roomEnv, E, mirror, draw, capture, placeTower, sky, sun, outside, glowMats, get walk() { return walk; }, get anim() { return anim; }, st, showFloor, showFlat, showRoom, showTower, setTime, DAY, NOW, buildEnv, RISE, SET, cam, orbit, gl, scene, me, redraw, U, frame, flats };
}
start().catch(e => { console.error(e); $('#loadt').textContent = 'The 3D model could not load. Reload the page to try again.'; });
