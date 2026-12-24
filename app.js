import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { U, RANGE, init as initMat, tex, exterior, interior, innerGlass, plantMat, probeLit } from './materials.js?v=2';

const $ = s => document.querySelector(s), A = 'a/';
const WHATSAPP = '919156362517', ORANGE = '#f26b1f';
const FIRST = location.hash;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;

// ------------------------------------------------------------------ renderer
const canvas = $('#gl'), view = $('#view');
const phone = matchMedia('(max-width:820px)').matches || navigator.maxTouchPoints > 1 && innerWidth < 1100;
let gl; try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { document.querySelector('#loadt').textContent = 'This browser cannot show 3D. Turn on hardware acceleration, or open the link in Chrome.'; throw e; }
const PR = Math.min(devicePixelRatio, phone ? 1.5 : 1.75);
gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .8;
gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c3cfd6', 130, 560);
const cam = new THREE.PerspectiveCamera(34, 1, .05, 1600);
const orbit = new OrbitControls(cam, canvas);
Object.assign(orbit, { enableDamping: !calm, dampingFactor: .07, enablePan: false, autoRotate: !calm, autoRotateSpeed: .45, zoomSpeed: .7, rotateSpeed: .6 });
let dirty = 2; const redraw = (n = 2) => { dirty = Math.max(dirty, n); };
orbit.addEventListener('change', () => redraw());

// ------------------------------------------------------------------ loading
const mgr = new THREE.LoadingManager(); initMat(mgr, A); mgr.onLoad = () => redraw(3); mgr.onProgress = () => redraw();
let got = 0, want = 1; const bar = () => { $('#loadb').style.width = Math.min(100, got / want * 100) + '%'; };
async function bytes(url, count) {
  const r = await fetch(A + url); if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!count || !r.body) return r.arrayBuffer();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; bar(); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out.buffer;
}
const gltf = new GLTFLoader();
// models travel as base64 text so that they also load for visitors on a public link
const glb = async (url, count) => { const t = JSON.parse(new TextDecoder().decode(await bytes(url.replace('.glb', '.model.json'), count))).glb, s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return (await gltf.parseAsync(b.buffer, '')).scene; };
const json = async url => (await fetch(A + url)).json();
const image = (url, srgb) => new Promise((ok, no) => new THREE.TextureLoader().load(A + url, t => { t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; ok(t); }, undefined, no));

// ------------------------------------------------------------------ sky, sun, environment
const SUN = V3(.62, .8, .92).normalize();
const skyU = { map: { value: null }, mix: U.mix, rot: { value: 0 }, gain: { value: 1 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 32), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D map; uniform float mix_,rot,gain; varying vec3 d;
    float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
    void main(){ vec3 n=normalize(d); float el=asin(clamp(n.y,-1.,1.)); vec2 uv=vec2(fract(atan(n.z,n.x)/6.2831853+.5+rot),.5-max(el,.004)/3.14159265);
      vec3 t=texture2D(map,uv).rgb; vec3 day=t*t*3.*vec3(.95,1.,1.06); day=mix(vec3(.80,.86,.90)*1.05,day,smoothstep(-.01,.16,n.y));
      float a=max(n.y,0.); float w=pow(max(dot(normalize(vec3(n.x,.0,n.z)),normalize(vec3(-.75,0.,.35))),0.),2.);
      vec3 ev=mix(vec3(.15,.125,.16),vec3(.010,.020,.058),pow(smoothstep(0.,.6,a),.5)); ev+=vec3(.62,.25,.09)*w*exp(-a*7.); float c=dot(t*t,vec3(.33))*.65; ev+=c*.05*vec3(.9,.62,.66)*smoothstep(.0,.3,a);
      vec2 g=floor(uv*vec2(900.,450.)); ev+=step(.9986,h(g))*smoothstep(.15,.6,a)*.35*h(g+3.);
      gl_FragColor=vec4(mix(day,ev,mix_)*gain,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`.replace(/mix_/g, 'mixv'),
}));
skyU.mixv = U.mix; sky.renderOrder = -10; sky.frustumCulled = false;
const sun = new THREE.DirectionalLight('#fff0d8', 4.2); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 2048 : 4096, phone ? 2048 : 4096);
Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -50, near: 10, far: 260 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .06; sun.position.copy(SUN).multiplyScalar(130); sun.target.position.set(0, 12, 0);
const fill = new THREE.HemisphereLight('#9fb4d8', '#3a2c22', 0);
const glow = [[0, 3, 5, 60, 22], [0, 6, 16, 40, 26], [-14, 2.5, -2, 26, 18], [14, 2.5, -2, 26, 18]].map(([x, y, z, i, d]) => { const l = new THREE.PointLight('#ffc27a', 0, d, 1.6); l.position.set(x, y, z); l.userData.i = i; return l; });
const wash = [-1, 1].map(s => { const l = new THREE.SpotLight('#ffb672', 0, 80, .62, 1, 1.1); l.position.set(s * 13, .6, 25); l.target.position.set(s * 7, 34, 9); l.userData.i = 120; return l; });
scene.add(sky, sun, sun.target, fill, ...glow, ...wash, ...wash.map(l => l.target));
let envDay, envNight; const pm = new THREE.PMREMGenerator(gl);
function buildEnv() {
  const s = new THREE.Scene(), g = new THREE.Mesh(new THREE.CircleGeometry(900, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#9da294' })); g.position.y = -30; s.add(sky, g);
  const keep = gl.toneMapping, m = U.mix.value; gl.toneMapping = THREE.NoToneMapping;
  U.mix.value = 0; envDay = pm.fromScene(s, 0, 1, 1500).texture; U.mix.value = 1; g.material.color.set('#14110f'); envNight = pm.fromScene(s, 0, 1, 1500).texture; U.mix.value = m; gl.toneMapping = keep; scene.add(sky);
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

function outsideScene(t, trees) {
  for (const o of meshes(t)) {
    const n = o.material.name, root = o.parent.name.startsWith('module') || o.name.startsWith('module') ? 'module' : (['ground', 'crown', 'core', 'site', 'car', 'lamp'].find(k => (o.parent.name || '').startsWith(k) || o.name.startsWith(k)));
    const mat = exterior(n), g = o.geometry; let m;
    if (root === 'module') { m = new THREE.InstancedMesh(g, mat, J.N); m.frustumCulled = false; instanced.push(m); outside.add(m); }
    else if (root === 'crown') { m = new THREE.Mesh(g, mat); crown.add(m); }
    else if (root === 'core') { m = new THREE.Mesh(g, coreMat(n)); coreG.add(m); }
    else if (root === 'car') { (floors.car ||= []).push([g, mat, n]); continue; }
    else if (root === 'lamp') { (floors.lamp ||= []).push([g, mat, n]); continue; }
    else { m = new THREE.Mesh(g, mat); outside.add(m); }
    const clear = /glass|water|lamp/.test(n); m.castShadow = !clear && root !== 'core'; m.receiveShadow = !/glass/.test(n); if (n === 'grass' || n === 'asphalt') m.castShadow = false;
  }
  coreG.visible = false;
  // cars in the stilts and on the drive
  const cars = [[-12, -2.6, 0], [-9.4 + .1, -2.6, 0], [-7, -2.6, 0], [7, -2.6, 0], [9.4, -2.6, 0], [12, -2.6, 0], [-12, 6.2, 1], [-9.4, 6.2, 1], [9.4, 6.2, 1], [-9, 19.4, 2], [64, 40.8, 2], [-36, 40.8, 2], [22, 45, 3], [-70, 45, 3]].map(([x, z, r], i) => ({ x, z, r: [Math.PI / 2, -Math.PI / 2, 0, Math.PI][r], c: ['#e9e7e2', '#23272b', '#8d9296', '#7c1f1a', '#e9e7e2', '#2b4259', '#c8c5be', '#23272b', '#e9e7e2', '#1d2226', '#e9e7e2', '#8d9296', '#b8541f', '#e9e7e2'][i] }));
  for (const [g, mat, n] of floors.car) {
    const m = new THREE.InstancedMesh(g, mat, cars.length); cars.forEach((c, i) => { m.setMatrixAt(i, new THREE.Matrix4().makeRotationY(c.r).setPosition(c.x, c.z > 30 ? -.02 : .05, c.z)); if (n === 'carpaint') m.setColorAt(i, new THREE.Color(c.c)); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; outside.add(m);
  }
  const lamps = []; for (const x of [-21.6, 21.6]) for (const z of [-20, -8, 4, 16, 26]) lamps.push([x, z]); for (const x of [-26, -14, -7, 7, 14, 26]) lamps.push([x, 28]); for (const x of [-22, -8, 8, 22]) lamps.push([x, -23.5]);
  for (const [g, mat] of floors.lamp) { const m = new THREE.InstancedMesh(g, mat, lamps.length); lamps.forEach(([x, z], i) => m.setMatrixAt(i, M4.makeTranslation(x, 0, z))); m.castShadow = !mat.userData.lamp; m.frustumCulled = false; outside.add(m); }
  // soft pools of light under the lamps (evening)
  const pool = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { m: U.mix }, vertexShader: 'varying vec2 u; void main(){u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float m; void main(){float d=length(u)*2.; gl_FragColor=vec4(vec3(1.,.62,.3)*pow(max(0.,1.-d),2.2)*.5*m,1.);}' }), lamps.length);
  lamps.forEach(([x, z], i) => pool.setMatrixAt(i, M4.makeTranslation(x, .1, z))); pool.frustumCulled = false; outside.add(pool);

  // trees
  let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const T = [];
  const put = (x, z, h) => T.push([x, z, h * (.85 + rnd() * .35), rnd() * 6.28]);
  for (let x = -31; x <= 31; x += 6.6) { if (Math.abs(x) > 7) put(x + rnd(), 33 + rnd(), 1.75); put(x + rnd() * 2, -27 - rnd(), 1.9); }
  for (let z = -22; z <= 26; z += 7) { put(-30.6 + rnd(), z, 1.8); if (z < -10 || z > 16) put(29.5 + rnd(), z, 1.7); }
  for (const [x, z] of [[-24.5, 18], [-26, 24], [24.6, 18.5], [27, 24], [-23.3, 12], [23.6, 24], [-11.4, 12.4], [11.4, 12.4], [-26, -16], [25, -19], [-9, 25.5], [9.6, 25.6]]) put(x, z, 1.35);
  for (let x = -150; x <= 150; x += 11) { put(x + rnd() * 3, 49.5, 1.7); if (Math.abs(x) > 38) put(x + rnd() * 3, 37, 1.6); }
  for (let i = 0; i < (phone ? 40 : 110); i++) { const a = rnd() * 6.28, r = 60 + rnd() * 150, x = r * Math.cos(a), z = r * Math.sin(a); if (Math.abs(z - 43) > 9 && !J.city.some(c => Math.abs(x - c[0]) < c[2] / 2 + 2 && Math.abs(z + c[1]) < c[3] / 2 + 2)) put(x, z, 1.9); }
  const inside = t => Math.abs(t[0]) < 35 && t[1] > -31 && t[1] < 37, near = T.filter(inside), far = T.filter(t => !inside(t));
  for (const o of meshes(trees)) {
    const n = o.material.name, leaf = /leaves/.test(n), mat = plantMat(n, leaf); if (leaf) { mat.color.set('#eaf7bd'); mat.roughness = .7; mat.alphaTest = .3; mat.envMapIntensity = 1.7; soft(mat); }
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld), m = new THREE.InstancedMesh(g, mat, near.length), q = new THREE.Quaternion(), up = V3(0, 1, 0);
    near.forEach(([x, z, h, r], i) => { m.setMatrixAt(i, M4.compose(V3(x, 0, z), q.setFromAxisAngle(up, r), V3(h * 1.12, h, h * 1.12))); if (leaf) m.setColorAt(i, new THREE.Color().setHSL(.23 + (i * .37 % 1) * .05, .25, .72 + (i * .61 % 1) * .2)); });
    m.castShadow = true; m.receiveShadow = true; outside.add(m);
  }
  sprites(far);

  // surrounding city: simple blocks with drawn windows
  const cm = new THREE.MeshStandardMaterial({ roughness: .85 }); cm.onBeforeCompile = sh => {
    sh.uniforms.uMix = U.mix; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wp; varying vec3 wn; varying float sd;').replace('#include <project_vertex>', '#include <project_vertex>\nwp=(instanceMatrix*vec4(transformed,1.)).xyz; wn=objectNormal; sd=instanceMatrix[3].x*.13+instanceMatrix[3].z*.07;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uMix; varying vec3 wp; varying vec3 wn; varying float sd; float hh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);} float wnd;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q=vec2(abs(wn.x)>.5?wp.z:wp.x,wp.y); vec2 id=floor(q/vec2(3.1,3.1)); vec2 f=fract(q/vec2(3.1,3.1)); float px=fwidth(q.y)/3.1;
        wnd=abs(wn.y)<.5?smoothstep(.2-px,.2+px,f.x)*smoothstep(.8+px,.8-px,f.x)*smoothstep(.28-px,.28+px,f.y)*smoothstep(.82+px,.82-px,f.y)*(1.-smoothstep(.35,1.1,px)):0.; diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.12*step(.93,f.y)),vec3(.20,.24,.27),wnd*.8); if(wn.y>.5) diffuseColor.rgb*=.82;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=wnd*step(.66,hh(id+floor(sd)))*mix(vec3(1.,.62,.3),vec3(1.,.86,.66),hh(id*1.7))*uMix*.38;');
  };
  const cg = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), city = new THREE.InstancedMesh(cg, cm, J.city.length * 2);
  J.city.forEach(([x, y, w, d, fl, k], i) => { const c = new THREE.Color(['#d9cdbd', '#cfc9c0', '#c9b19a', '#d8d6d0', '#b9a48f', '#cbbfa9'][k]); city.setMatrixAt(i * 2, new THREE.Matrix4().makeScale(w, fl * 3.1, d).setPosition(x, 0, -y)); city.setMatrixAt(i * 2 + 1, new THREE.Matrix4().makeScale(w * .3, 3, d * .35).setPosition(x + w * .15, fl * 3.1, -y)); city.setColorAt(i * 2, c); city.setColorAt(i * 2 + 1, c); });
  city.frustumCulled = false; outside.add(city);
  // land and hills
  const land = new THREE.Mesh(new THREE.RingGeometry(1, 1150, 64, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tex('gra_d', 1, 1 / 90), color: new THREE.Color(1.5, 1.32, 1.3), roughness: 1 })); land.position.y = -.34; land.receiveShadow = true; outside.add(land);
  for (const [r, h, c, k] of [[620, 62, '#8d9c96', 1], [760, 105, '#a3b1b4', 2.3]]) {
    const p = [], id = [], n = 220; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832; let y = 0; for (let j = 1; j < 9; j++) y += Math.sin(a * (j * 2 + (j % 3)) + k * j * 1.7) / j; y = h * Math.max(.12, .42 + .3 * y); p.push(r * Math.cos(a), -3, r * Math.sin(a), r * Math.cos(a), y, r * Math.sin(a)); if (i < n) id.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(id); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide, fog: false })); m.userData.hill = new THREE.Color(c); hills.push(m); outside.add(m);
  }
}
// distant trees: pictures of the real tree from four sides, always turned to the camera
function sprites(L) {
  const S = 4.6924, B = 2.2539 / S, g = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), at = new Float32Array(L.length * 4);
  L.forEach(([x, z, h, r], i) => at.set([x, z, h * S, r], i * 4)); g.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4));
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex('tree_sprite', 1) }, m: U.mix, fc: { value: scene.fog.color } },
    vertexShader: `attribute vec4 at; varying vec2 u; varying float d; varying float k; void main(){ vec3 c=vec3(at.x,0.,at.y); vec2 v=normalize(cameraPosition.xz-c.xz); vec3 r=vec3(v.y,0.,-v.x); float a=atan(v.y,v.x)+at.w; float q=floor(mod(a/1.5707963+.5,4.)); u=vec2((position.x+.5+q)*.25,1.-position.y); vec3 p=c+r*position.x*at.z+vec3(0.,(position.y+${(B - .5).toFixed(3)})*at.z,0.); vec4 e=viewMatrix*vec4(p,1.); d=-e.z; k=fract(at.w*1.7); gl_Position=projectionMatrix*e; }`,
    fragmentShader: `uniform sampler2D t; uniform float m; uniform vec3 fc; varying vec2 u; varying float d; varying float k; void main(){ vec4 c=texture2D(t,u); if(c.a<.4) discard; vec3 b=c.rgb*mix(vec3(.62,.82,.42),vec3(.82,.88,.46),k); b=mix(b,b*vec3(.055,.06,.09),m); b=mix(b,fc,smoothstep(130.,560.,d)); gl_FragColor=vec4(b,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }), L.length); m.frustumCulled = false; outside.add(m);
  const s = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: U.mix }, vertexShader: 'varying vec2 u; void main(){u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float m; void main(){float d=length(u)*2.; gl_FragColor=vec4(0.,.02,.0,(1.-smoothstep(.2,1.,d))*.5*(1.-m));}' }), L.length);
  L.forEach(([x, z, h], i) => s.setMatrixAt(i, new THREE.Matrix4().makeScale(h * 3.4, 1, h * 2.6).setPosition(x - h * .8, .03, z - h * .9))); s.frustumCulled = false; outside.add(s);
}
// leaves: light passes through a little, and the crown is shaded as one volume
function soft(m) { m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=normalize(mix(objectNormal,normalize(position-vec3(0.,2.4,0.)),.75));'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; m.normalMap = null; }
const hills = [];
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
  cards = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: day }, b: { value: night }, m: U.mix },
    vertexShader: 'attribute vec3 pick; varying vec2 u; varying vec3 p; void main(){ u=vec2((uv.x+pick.x)*.5,1.-uv.y); p=pick; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D a,b; uniform float m; varying vec2 u; varying vec3 p; void main(){ vec3 c=mix(texture2D(a,u).rgb*p.z*.55,texture2D(b,u).rgb*p.y*1.7,m); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }), n * J.N);
  cards.frustumCulled = false; const q = new THREE.Quaternion(), up = V3(0, 1, 0);
  cards.userData.set = (f, y) => C.forEach((c, i) => cards.setMatrixAt((f - 1) * n + i, y === null ? HIDE : new THREE.Matrix4().compose(V3(c[0], y + c[2], -c[1]), q.setFromAxisAngle(up, (c[5] === 0 ? Math.PI : c[5] === 180 ? 0 : c[5] === 90 ? -Math.PI / 2 : Math.PI / 2)), V3(c[3], c[4], 1))));
  outside.add(cards);
}

// ------------------------------------------------------------------ the flats
const KIND = {}; const flatRoot = new THREE.Group(); scene.add(flatRoot); const flats = {};
async function loadKind(n) {
  if (KIND[n]) return KIND[n];
  return KIND[n] = (async () => {
    const [info, model, day, night, p1, p2] = await Promise.all([json(n + '.json'), glb(n + '.glb'), image(n + '_day.webp'), image(n + '_night.webp'), glb('potted_plant_01.glb'), glb('potted_plant_02.glb')]);
    for (const t of [day, night]) { t.channel = 1; t.anisotropy = 4; }
    const set = { id: n, day, night }, body = new THREE.Group(), top = new THREE.Group();
    for (const o of meshes(model)) {
      const mn = o.material.name, isTop = /top/.test(o.name + o.parent.name); let mat = mn === 'glass' ? innerGlass() : interior(mn, set);
      if (mn === 'art1' || mn === 'art2') fitArt(o.geometry); if (mat.map && mat.userData.art) mat.map = tex(mat.userData.art, 1, 1);
      const m = new THREE.Mesh(o.geometry, mat); if (mn === 'glass') m.renderOrder = 5; (isTop ? top : body).add(m);
    }
    const src = { potted_plant_01: meshes(p1), potted_plant_02: meshes(p2) };
    info.plants.forEach(([k, u, v, z, sc, r], i) => { const g = new THREE.Group(); const pb = { day: new THREE.Vector3(...info.probes.day[i]).multiplyScalar(.75), night: new THREE.Vector3(...info.probes.night[i]) };
      for (const o of src[k]) { const mm = probeLit(plantMat(o.material.name.replace('_stem', '_pot'), /leaves/.test(o.material.name)), pb); const m = new THREE.Mesh(o.geometry, mm); m.applyMatrix4(o.matrixWorld); g.add(m); } g.position.set(u, z, -v); g.rotation.y = r; g.scale.setScalar(sc); body.add(g); });
    info.grid = navGrid(info); return { info, body, top, set };
  })();
}
function fitArt(g) {
  const p = g.attributes.position, uv = g.attributes.uv, cl = []; for (let i = 0; i < p.count; i++) { const v = V3().fromBufferAttribute(p, i); let c = cl.find(c => c.o.distanceTo(v) < 1.1); if (!c) cl.push(c = { o: v, i: [], b: [9e9, -9e9, 9e9, -9e9] }); c.i.push(i); }
  for (const c of cl) { const w = c.i.map(i => V3().fromBufferAttribute(p, i)), bx = new THREE.Box3().setFromPoints(w), s = bx.getSize(V3()), ax = s.x > s.z ? 'x' : 'z'; c.i.forEach((i, k) => uv.setXY(i, (w[k][ax] - bx.min[ax]) / s[ax], 1 - (w[k].y - bx.min.y) / s.y)); }
}
async function makeFlats() {
  const [a, b] = await Promise.all([loadKind('3bhk'), loadKind('2bhk')]);
  for (const [k, [n, t]] of Object.entries(J.T)) { const s = n === '3bhk' ? a : b, g = new THREE.Group(), body = s.body.clone(), top = s.top.clone(); g.add(body, top); g.scale.set(t[0], 1, t[3]); g.position.set(t[4], 0, -t[5]); g.userData = { k, n, t, top, info: s.info }; flats[k] = g; flatRoot.add(g); g.userData.fine = []; g.traverse(o => { if (o.isMesh && !['wall', 'bronze', 'slab', 'plaster2'].includes(o.material.name) && o.material !== innerGlass()) g.userData.fine.push(o); }); }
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
const st = { mode: 'load', floor: 0, k: null, room: null, type: 'all', night: false };
let anim = null, me = { u: 0, v: 0, yaw: 0, pitch: 0 }, walk = null, keys = new Set();
const mainB = $('#body'), strip = $('#strip'), tags = $('#tags'), hint = $('#hint');
const band = new THREE.Mesh(new THREE.BoxGeometry(31.4, 3.1, 21.6), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: .34, depthWrite: false })); const edge = new THREE.LineSegments(new THREE.EdgesGeometry(band.geometry), new THREE.LineBasicMaterial({ color: ORANGE })); band.add(edge); band.visible = false; band.renderOrder = 8; scene.add(band);
const wideView = () => view.clientWidth / Math.max(1, view.clientHeight);
const towerDist = () => clamp(118 / Math.min(1, wideView()), 128, 205);

function fly(pos, target, fov, ms = 1500, step, done) {
  if (calm) ms = 1; orbit.enabled = false; orbit.autoRotate = false;
  const a = { p: cam.position.clone(), t: orbit.target.clone(), f: cam.fov }, sa = new THREE.Spherical().setFromVector3(a.p.clone().sub(a.t)), sb = new THREE.Spherical().setFromVector3(pos.clone().sub(target)); let dth = sb.theta - sa.theta; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
  const t0 = performance.now(); anim = now => { const q = clamp((now - t0) / ms, 0, 1), e = ease(q), s = new THREE.Spherical(lerp(sa.radius, sb.radius, e), lerp(sa.phi, sb.phi, e), sa.theta + dth * e); orbit.target.lerpVectors(a.t, target, e); cam.position.setFromSpherical(s).add(orbit.target); cam.fov = lerp(a.f, fov, e); cam.updateProjectionMatrix(); cam.lookAt(orbit.target); step?.(e); redraw(); if (q >= 1) { anim = null; orbit.enabled = true; orbit.update(); done?.(); } };
}
const limits = (a, b, p0, p1) => Object.assign(orbit, { minDistance: a, maxDistance: b, minPolarAngle: p0, maxPolarAngle: p1 });
const inFov = () => { const h = 76 * Math.PI / 180, v = 2 * Math.atan(Math.tan(h / 2) / wideView()) * 180 / Math.PI; return clamp(v, 50, 84); };
const blink = async fn => { if (calm) return fn(); $('#fade').style.opacity = 1; await new Promise(r => setTimeout(r, 230)); await fn(); redraw(4); await new Promise(r => setTimeout(r, 60)); $('#fade').style.opacity = 0; };
const say = (t, ms = 5000) => { hint.textContent = t; hint.hidden = false; hint.style.opacity = 1; clearTimeout(say.t); say.t = setTimeout(() => hint.style.opacity = 0, ms); };
const hash = h => { try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch { } };

function showTower() {
  const was = st.mode; Object.assign(st, { mode: 'tower', floor: 0, k: null, room: null }); hash(''); band.visible = false; hint.hidden = true;
  const back = () => { flatRoot.visible = coreG.visible = false; placeTower(0); U.capOn.value = 0; U.clip.value = 1e4; sunUpdate(); };
  const go = () => { limits(40, 210, .35, 1.52); const d = towerDist(); fly(V3(.50 * d, .24 * d, .80 * d), V3(0, 24, 0), 34, was === 'load' ? 1 : 1600, was === 'room' ? null : e => { if (was !== 'load' && lastSel) placeTower(lastSel, 60 * (1 - e), true); }, () => { back(); if (!calm && was === 'load') orbit.autoRotate = true; }); };
  if (was === 'room') blink(() => { cam.near = .5; back(); cam.position.set(60, 60, 90); orbit.target.set(0, 23, 0); go(); }); else go();
  panel(); exposure();
}
let lastSel = 0;
async function showFloor(f) {
  await ready(); const was = st.mode, prev = st.floor; Object.assign(st, { mode: 'floor', floor: f, k: null, room: null }); hash('floor-' + f); band.visible = false; hint.hidden = true;
  const go = () => {
    lastSel = f; const y = fy(f) + .012; flatRoot.position.y = y; coreG.position.y = y; flatRoot.visible = coreG.visible = true; only(null, true); for (const g of Object.values(flats)) { g.visible = true; g.userData.top.visible = false; } U.capOn.value = 1; U.clip.value = y + 1.5; U.spec.value = .35; U.gain.value = 2.1; flatRoot.updateMatrixWorld(true);
    limits(16, 98, .12, 1.25); const d = clamp(56 / Math.min(1.35, wideView()), 40, 92), dir = V3(.32, 1.05, .82).normalize(); setEnv();
    const fresh = was === 'tower' || was === 'load'; if (!fresh) placeTower(f, 0, false); else placeTower(f, 0, true);
    fly(V3(0, y, .6).addScaledVector(dir, d), V3(0, y, .6), 34, 1700, e => { if (fresh) { placeTower(f, Math.min(1, e * 1.6) ** 2 * 60, e < .62); } }, () => { placeTower(f, 0, false); sunUpdate(); });
  };
  if (was === 'room') await blink(() => { cam.near = .5; cam.position.set(20, fy(f) + 40, 40); go(); }); else go();
  panel(); exposure();
}
function rise(f, k) {
  const y = fy(f) + .012, g = flats[k], P = g.userData.info, c = toWorld(g, P.W / 2, P.balcony[2] / 2 + .2), d = clamp(P.W * 2.05 / Math.min(1.45, wideView()), 20, 52), end = c.clone().addScaledVector(V3(.26 * g.userData.t[0], 1.15, .8).normalize(), d), a = cam.position.clone(), qa = cam.quaternion.clone(), fa = cam.fov, t0 = performance.now(); walk = null; orbit.enabled = false; let out = false;
  const m = new THREE.Matrix4().lookAt(end, c, V3(0, 1, 0)), qb = new THREE.Quaternion().setFromRotationMatrix(m), cv = new THREE.QuadraticBezierCurve3(a, a.clone().add(V3(0, 7, 0)), end); U.capOn.value = 1;
  anim = now => { const t = clamp((now - t0) / 2100, 0, 1), e = step5(t); cv.getPoint(e, cam.position); cam.quaternion.slerpQuaternions(qa, qb, step5(clamp(t / .85, 0, 1))); cam.fov = lerp(fa, 34, e); cam.updateProjectionMatrix(); if (!out && cam.position.y > y + 2.1) { out = true; g.userData.top.visible = false; placeTower(f, 0, false); coreG.visible = false; for (const q of Object.values(flats)) q.visible = q === g; } U.clip.value = out ? lerp(y + 3, y + 1.62, clamp((e - .25) / .5, 0, 1)) : 1e4; U.gain.value = lerp(2, 1.85, e); U.spec.value = lerp(1, .45, e); redraw();
    if (t >= 1) { anim = null; cam.near = .5; orbit.target.copy(c); limits(7, 60, .05, 1.3); orbit.enabled = true; orbit.update(); sunUpdate(); if (st.mode === 'flat') panel(); } };
}
async function showFlat(f, k) {
  await ready(); const was = st.mode; if (was === 'tower' || was === 'load') { lastSel = f; } Object.assign(st, { mode: 'flat', floor: f, k, room: null }); hash('flat-' + (f * 100 + LET[k])); hint.hidden = true; band.visible = false;
  const go = () => {
    lastSel = f; const y = fy(f) + .012, g = flats[k], P = g.userData.info; flatRoot.position.y = coreG.position.y = y; flatRoot.visible = true; coreG.visible = false; only(g); for (const q of Object.values(flats)) q.visible = q === g; g.userData.top.visible = false; placeTower(f, 0, false); U.capOn.value = 1; U.clip.value = y + 1.62; U.spec.value = .45; U.gain.value = 1.85; flatRoot.updateMatrixWorld(true);
    const c = toWorld(g, P.W / 2, P.balcony[2] / 2 + .2), d = clamp(P.W * 2.05 / Math.min(1.45, wideView()), 20, 52), dir = V3(.26 * g.userData.t[0], 1.15, .8).normalize(); limits(7, 60, .05, 1.3); fly(c.clone().addScaledVector(dir, d), c, 34, 1300, null, sunUpdate);
  };
  if (was === 'room' && calm) await blink(() => { cam.near = .5; cam.position.copy(toWorld(flats[k], 7, 4, 26)); go(); });
  else if (was === 'room') rise(f, k); else go();
  setEnv(k); panel(); exposure();
}
const viewOf = (P, i) => P.views[i === -1 ? 'balcony' : ({ 'Living and dining': 'living', Kitchen: 'kitchen', 'Parents bedroom': 'parents', 'Kids bedroom': 'kids', 'Master bedroom': 'master', 'Master bath': 'bath' })[P.rooms[i][0]]];
const yawOf = (g, w) => { const D = toWorld(g, w[0] + w[2], w[1] + w[3]).sub(toWorld(g, w[0], w[1])); return Math.atan2(-D.x, -D.z); };
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const step5 = t => t * t * t * (t * (t * 6 - 15) + 10);
function insideSetup(g) {   // everything the eye-level view needs
  flatRoot.position.y = fy(st.floor) + .012; coreG.visible = !phone; coreG.position.y = flatRoot.position.y; for (const q of Object.values(flats)) { q.visible = !phone || q === g; q.userData.top.visible = q === g; } only(g);
  placeTower(st.floor, 0, true); U.capOn.value = 0; U.clip.value = 1e4; U.spec.value = 1; U.gain.value = 2; flatRoot.updateMatrixWorld(true); cam.near = .05; cam.updateProjectionMatrix(); orbit.enabled = false; orbit.autoRotate = false;
}
async function showRoom(i) {
  const g = flats[st.k], P = g.userData.info, was = st.mode, w = viewOf(P, i); if (!w) return; const from = st.room; Object.assign(st, { mode: 'room', room: was === 'room' ? from : i }); hash('flat-' + (st.floor * 100 + LET[st.k]) + '-inside');
  if (was === 'room') { goTo(w, i); return; }
  panel(); exposure(); const y0 = fy(st.floor) + .012, yaw = yawOf(g, w), eye = toWorld(g, w[0], w[1], 1.55), put = () => { insideSetup(g); me.u = w[0]; me.v = w[1]; me.yaw = yaw; me.pitch = -.06; cam.fov = inFov(); cam.updateProjectionMatrix(); look(); setNightEnv(); };
  if (calm) { await blink(put); return; }
  // fly down from the 3D plan into the room
  orbit.enabled = false; orbit.autoRotate = false; walk = null; tags.innerHTML = ''; tagList = [];
  const a = cam.position.clone(), qa = cam.quaternion.clone(), fa = cam.fov, fb = inFov(), over = eye.clone().add(V3(0, 5.5, 0)).addScaledVector(V3(Math.sin(yaw), 0, Math.cos(yaw)), 3.2), c = new THREE.QuadraticBezierCurve3(a, over, eye), qb = new THREE.Quaternion().setFromEuler(new THREE.Euler(-.06, yaw, 0, 'YXZ')), t0 = performance.now(), T = 2600; let inn = false; cam.near = .1; const clip0 = U.clip.value;
  await new Promise(ok => anim = now => { const t = clamp((now - t0) / T, 0, 1), e = step5(t); c.getPoint(e, cam.position); cam.quaternion.slerpQuaternions(qa, qb, step5(clamp((t - .12) / .88, 0, 1))); cam.fov = lerp(fa, fb, e); cam.updateProjectionMatrix(); U.clip.value = lerp(clip0, y0 + 3, clamp((e - .35) / .4, 0, 1)); U.gain.value = lerp(1.85, 2, e); U.spec.value = lerp(.45, 1, e); if (!inn && cam.position.y < y0 + 2.8) { inn = true; insideSetup(g); } redraw(); if (t >= 1) { anim = null; put(); ok(); } });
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
function look() { const g = flats[st.k]; cam.position.copy(toWorld(g, me.u, me.v, 1.55)); cam.rotation.set(me.pitch, me.yaw, 0, 'YXZ'); redraw(); const m = $('#plan .me'); if (m) { m.setAttribute('cx', me.u); m.setAttribute('cy', flats[st.k].userData.info.balcony[2] - me.v); } const P = g.userData.info, i = me.v > P.D ? -1 : P.rooms.findIndex(([, a, b, c, d]) => me.u >= a && me.u <= c && me.v >= b && me.v <= d); if (i !== st.room && st.mode === 'room' && (i >= 0 || i === -1)) { st.room = i; mark(); } }

// ------------------------------------------------------------------ light
let mixTo = 0;
function exposure() { const inn = st.mode === 'room', e = st.night ? (inn ? 1.0 : 1.1) : (inn ? .92 : st.mode === 'tower' || st.mode === 'load' ? .74 : .86); exposure.to = e; redraw(); }
exposure.to = .74;
function light() {
  const m = U.mix.value; sun.intensity = 4.6 * (1 - m); scene.environmentIntensity = lerp(.95, 1.25, m); if (envDay) { const want = m > .5 ? envNight : envDay; if (scene.environment !== want) scene.environment = want; }
  fill.intensity = .35 * m; for (const l of [...glow, ...wash]) l.intensity = l.userData.i * m; for (const l of [...glow, ...wash]) l.visible = m > .02;
  exterior('water').emissive.set('#0b6f86').multiplyScalar(m * .5); exterior('lamp').color.set('#fff3dc').multiplyScalar(lerp(.8, 3.2, m)); scene.fog.color.set('#c6d1d7').lerp(new THREE.Color('#2a2630'), m); for (const h of hills) h.material.color.copy(h.userData.hill).lerp(new THREE.Color('#2c2836'), m).multiplyScalar(lerp(1, .55, m));
  sun.castShadow = m < .98;
}
const sunUpdate = () => { gl.shadowMap.needsUpdate = true; redraw(3); };
function setNight(n) { st.night = n; mixTo = n ? 1 : 0; $('#day').setAttribute('aria-pressed', !n); $('#night').setAttribute('aria-pressed', n); exposure(); if (st.k) (st.mode === 'room' ? probeEnv : setEnv)(st.k); redraw(); }
// reflections inside a flat come from a small capture of that flat
const roomEnv = {}; let innerMats;
function setEnv(k) { for (const q of k ? [k] : ['A', 'C']) { const t = roomEnv[J.T[q][0] + (st.night ? 'n' : 'd')]; if (t) setInnerEnv2(t, q); } }
function capture(k, night) {   // reflections of the room, taken once per flat type and light
  const id = J.T[k][0] + (night ? 'n' : 'd'); if (roomEnv[id]) return; const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 900, rt), g = flats[k];
  const keep = { tm: gl.toneMapping, m: U.mix.value, y: flatRoot.position.y, v: flatRoot.visible, c: U.clip.value, cap: U.capOn.value, s: U.spec.value, g: U.gain.value, sh: gl.shadowMap.needsUpdate, tw: placeTower.last, vis: Object.values(flats).map(q => [q, q.visible, q.userData.top.visible, q.userData.fine[0]?.visible]) };
  setInnerEnv2(null, k); flatRoot.position.y = fy(8) + .012; flatRoot.visible = true; for (const q of Object.values(flats)) { q.visible = q === g; q.userData.top.visible = true; } only(g); placeTower(8, 0, true); U.clip.value = 1e4; U.capOn.value = 0; U.spec.value = 0; U.gain.value = 2; U.mix.value = night ? 1 : 0; gl.toneMapping = THREE.NoToneMapping; gl.shadowMap.needsUpdate = false; light(); flatRoot.updateMatrixWorld(true);
  cc.position.copy(toWorld(g, 2.7, 5.2, 1.3)); cc.update(gl, scene); roomEnv[id] = pm.fromCubemap(rt.texture).texture; rt.dispose();
  gl.toneMapping = keep.tm; U.mix.value = keep.m; flatRoot.position.y = keep.y; flatRoot.visible = keep.v; U.clip.value = keep.c; U.capOn.value = keep.cap; U.spec.value = keep.s; U.gain.value = keep.g; gl.shadowMap.needsUpdate = keep.sh; keep.vis.forEach(([q, v, t, f]) => { q.visible = v; q.userData.top.visible = t; for (const o of q.userData.fine) o.visible = f; }); placeTower(...keep.tw); flatRoot.updateMatrixWorld(true); light(); return true;
}
const innerStd = {}; function setInnerEnv2(t, k) { const n = J.T[k][0]; innerStd[n] ||= (() => { const s = new Set(); flats[k].traverse(o => o.isMesh && o.material.isMeshStandardMaterial && o.material !== innerGlass() && s.add(o.material)); return [...s]; })(); for (const m of innerStd[n]) m.envMap = t; }
function probeEnv(k) { capture(k, st.night); setInnerEnv2(roomEnv[J.T[k][0] + (st.night ? 'n' : 'd')], k); redraw(3); }
async function warm() {   // do the slow one-time work while the tower is still on screen
  const nap = ms => new Promise(r => setTimeout(r, ms)), busy = () => st.mode !== 'tower' || anim; const sel = lastSel;
  for (const [k, n] of [['A', false], ['C', false], ['A', true], ['C', true]]) { while (anim) await nap(120); if (busy()) return; capture(k, n); redraw(3); await nap(60); }
  for (const k of ['A', 'C']) setInnerEnv2(roomEnv[J.T[k][0] + 'd'], k); flatRoot.visible = false; await nap(30); if (busy()) return; const v = [flatRoot.visible, coreG.visible]; flatRoot.visible = coreG.visible = true; const p = gl.compileAsync?.(scene, cam); [flatRoot.visible, coreG.visible] = v; await p; redraw(2);
}
const perf = { r: 0, max: 0, slow: 0, fast: 0 };
function adapt(dt) {   // keep it fluid: lower the resolution a little if frames take too long, raise it again when they do not
  if (dt > .2) return; perf.slow = dt > .022 ? perf.slow + 1 : Math.max(0, perf.slow - 1); perf.fast = dt < .0175 ? perf.fast + 1 : 0;
  if (perf.slow > 14 && perf.r > .62) { perf.r = Math.max(.62, perf.r - .14); perf.slow = perf.fast = 0; size(); } else if (perf.fast > 260 && perf.r < perf.max) { perf.r = Math.min(perf.max, perf.r + .14); perf.fast = 0; size(); }
}

// ------------------------------------------------------------------ side panel
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content; };
function panel() {
  mainB.scrollTop = 0;
  const { mode, floor: f, k } = st; strip.innerHTML = ''; strip.hidden = false; tagList = []; tags.innerHTML = '';
  if (mode === 'tower') {
    mainB.replaceChildren(el(`<h1>Tekdi Residences</h1><p class="lead">14 floors, 56 homes. 2 and 3 BHK. Pick a floor here, or click it on the tower.</p>
      <div class="seg" role="group" aria-label="Home type">${[['all', 'All'], ['2bhk', '2 BHK'], ['3bhk', '3 BHK']].map(([v, t]) => `<button id="t-${v}" data-type="${v}" aria-pressed="${st.type === v}">${t}</button>`).join('')}</div><div id="lift">${Array.from({ length: J.N }, (_, i) => J.N - i).map(n => `<button id="f${n}" data-floor="${n}"><b>${n}</b><span>${openOn(n)} open</span></button>`).join('')}</div>`));
    strip.append(el([['Entrance', 0], ['Garden and pool', 1], ['Rear', 2], ['From above', 3]].map(([t, i]) => `<button id="cam${i}" data-cam="${i}">${t}</button>`).join('')));
  } else if (mode === 'floor') {
    mainB.replaceChildren(el(`<button class="back" data-go="tower">Back to tower</button><h2>Floor ${f}</h2><div class="step"><button id="up" data-floor="${f + 1}" ${f >= J.N ? 'disabled' : ''}>Floor up</button><button id="dn" data-floor="${f - 1}" ${f <= 1 ? 'disabled' : ''}>Floor down</button></div>
      ${['A', 'B', 'C', 'D'].map(q => { const u = unit(f, q); return `<button class="row" data-flat="${q}" id="u${q}"><b>${u.no}</b><strong>${u.type}</strong><i class="${u.open ? 'open' : 'gone'}">${u.open ? 'Available' : 'Booked'}</i><small>${u.carpet} sq ft carpet, ${u.face.toLowerCase()}, ${money(u.lakh)}</small></button>`; }).join('')}`)); strip.hidden = true;
    for (const q of ['A', 'B', 'C', 'D']) { const u = unit(f, q), P = flats[q].userData.info; tag(`<b>${u.no}</b>${u.type}, ${u.open ? 'available' : 'booked'}`, () => toWorld(flats[q], P.W * .5, P.D * .55, 1.7), u.open ? 'open' : 'gone', () => showFlat(f, q)); }
  } else {
    const u = unit(f, k), P = flats[k].userData.info, inside = mode === 'room';
    mainB.replaceChildren(el(`<button class="back" data-go="${inside ? 'flat' : 'floor'}">${inside ? 'Back to 3D plan' : 'Back to floor ' + f}</button><h2>${u.no}, ${u.type}</h2>
      ${inside ? '' : `<p class="price">${money(u.lakh)}</p><p style="margin:0;color:var(--mut)">${u.open ? 'Available' : 'Booked. See the same layout on another floor.'}</p>`}
      ${plan(P)}${inside ? '' : `<button class="btn" id="enter" data-room="0">Step inside</button><button class="btn dark" id="ask" data-go="ask">Enquire on WhatsApp</button><div class="facts"><div><b>${u.carpet} sq ft</b>Carpet area, approx.</div><div><b>${u.balcony} sq ft</b>Balcony</div><div><b>${u.face}</b>Facing</div><div><b>${f} of ${J.N}</b>Floor</div></div>`}
      <ul class="rooms">${P.rooms.map((r, i) => `<li><button data-room="${i}" id="r${i}" ${viewable(P, i) ? '' : 'disabled'}>${r[0]}<span>${dims(r)}</span></button></li>`).join('')}<li><button data-room="-1" id="r-1">Balcony<span>${ftin(P.balcony[1] - .2)} × ${ftin(P.balcony[2] - P.D - .1)}</span></button></li></ul>${inside ? '<button class="btn" id="ask" data-go="ask" style="margin-top:16px">Enquire on WhatsApp</button>' : ''}`));
    if (inside) { P.rooms.forEach((r, i) => viewable(P, i) && strip.append(el(`<button data-room="${i}" aria-pressed="${i === st.room}">${r[0].replace(' and dining', '').replace(' bedroom', '')}</button>`))); strip.append(el(`<button data-room="-1" aria-pressed="${st.room === -1}">Balcony</button>`)); mark(); }
    else { strip.hidden = true; P.rooms.forEach((r, i) => { if (!/Passage|Utility/.test(r[0])) tag(`<b>${r[0]}</b>${dims(r)}`, () => toWorld(flats[k], (r[1] + r[3]) / 2, (r[2] + r[4]) / 2, 1.5), '', viewable(P, i) ? () => showRoom(i) : null); }); }
  }
  redraw();
}
const VK = ['Living and dining', 'Kitchen', 'Parents bedroom', 'Kids bedroom', 'Master bedroom', 'Master bath'], viewable = (P, i) => VK.includes(P.rooms[i][0]);
const openOn = f => ['A', 'B', 'C', 'D'].filter(k => (st.type === 'all' || J.T[k][0] === st.type) && unit(f, k).open).length;
function mark() { document.querySelectorAll('#strip button').forEach(b => { const on = +b.dataset.room === st.room; b.setAttribute('aria-pressed', on); if (on) strip.scrollTo({ left: b.offsetLeft - strip.clientWidth / 2 + b.clientWidth / 2, behavior: calm ? 'auto' : 'smooth' }); }); document.querySelectorAll('#plan .rm').forEach(b => b.classList.toggle('on', st.mode === 'room' && +b.dataset.room === st.room)); }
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
  const u = unit(st.floor, st.k); mainB.replaceChildren(el(`<button class="back" data-go="${st.mode === 'room' ? 'again' : 'flat'}">Back to ${u.no}</button><h2>Book a visit</h2><p class="lead">${u.no}, ${u.type}, floor ${u.f}. This opens WhatsApp with the message ready. You press send.</p>
    <form id="ask-form"><label for="nm">Your name</label><input id="nm" autocomplete="name"><label for="when">Good time to visit</label><select id="when"><option>Weekday morning</option><option>Weekday evening</option><option selected>Saturday</option><option>Sunday</option></select><a class="btn" id="wa" style="margin-top:18px" target="_blank" rel="noopener">Open WhatsApp</a><p>Number: +91 91563 62517</p></form>`));
  const upd = () => { const n = $('#nm').value.trim(); $('#wa').href = `https://wa.me/${WHATSAPP}?text=` + encodeURIComponent(`Hello AUSM Studios, ${n ? 'this is ' + n + '. ' : ''}I saw flat ${u.no} (${u.type}, floor ${u.f}) in the Tekdi Residences 3D demo. I would like to visit: ${$('#when').value}.`); }; $('#ask-form').addEventListener('input', upd); $('#ask-form').addEventListener('submit', e => { e.preventDefault(); upd(); $('#wa').click(); }); upd(); $('#nm').focus({ preventScroll: true });
}

// ---- labels that follow the 3D scene
let tagList = [];
function tag(html, pos, cls, fn) { const b = document.createElement(fn ? 'button' : 'div'); b.className = 'tag ' + cls; b.innerHTML = html; if (fn) b.onclick = fn; tags.append(b); tagList.push([b, pos]); }
const pv = V3();
function drawTags() {
  const w = view.clientWidth, h = view.clientHeight, hide = !!anim, used = [];
  for (const [b, pos] of tagList) { pv.copy(pos()).project(cam); const x = (pv.x * .5 + .5) * w, y = (-pv.y * .5 + .5) * h, bw = b.offsetWidth, bh = b.offsetHeight, r = [x - bw / 2, y - bh / 2, x + bw / 2, y + bh / 2]; const clash = used.some(q => r[0] < q[2] + 3 && r[2] > q[0] - 3 && r[1] < q[3] + 3 && r[3] > q[1] - 3); const off = hide || pv.z > 1 || clash || r[0] < 2 || r[2] > w - 2 || r[1] < 2 || r[3] > h - 2; if (!off) used.push(r); b.style.visibility = off ? 'hidden' : 'visible'; b.style.transform = `translate(${r[0].toFixed(1)}px,${r[1].toFixed(1)}px)`; }
}

// ------------------------------------------------------------------ input
document.addEventListener('click', e => {
  const b = e.target.closest('[data-floor],[data-flat],[data-room],[data-go],[data-type],[data-cam]'); if (!b || b.disabled) return; const d = b.dataset;
  if (d.floor) showFloor(+d.floor); else if (d.flat) showFlat(st.floor, d.flat); else if (d.room !== undefined) showRoom(+d.room);
  else if (d.type) { st.type = d.type; document.querySelectorAll('[data-type]').forEach(q => q.setAttribute('aria-pressed', q === b)); for (let n = 1; n <= J.N; n++) $(`#f${n} span`).textContent = openOn(n) + ' open'; }
  else if (d.cam) { const D = towerDist(), q = [[[.14, .1, .9], [0, 23, 0], 1], [[.8, .34, .52], [5, 17, 2], .98], [[-.55, .34, -.85], [0, 23, 0], 1], [[.35, .95, .6], [0, 20, 0], 1.05]][+d.cam]; fly(V3(...q[0]).multiplyScalar(D * q[2]).add(V3(0, 4, 0)), V3(...q[1]), 34, 1700); }
  else if (d.go === 'tower') showTower(); else if (d.go === 'floor') showFloor(st.floor); else if (d.go === 'flat') showFlat(st.floor, st.k); else if (d.go === 'ask') askForm(); else if (d.go === 'again') panel();
});
document.addEventListener('pointerover', e => { const b = e.target.closest?.('#lift [data-floor]'); if (b && st.mode === 'tower') hover(+b.dataset.floor, false); });
$('#day').onclick = () => setNight(false); $('#night').onclick = () => setNight(true);
$('#wide').onclick = () => { const on = $('#app').classList.toggle('wide'); $('#wide').setAttribute('aria-pressed', on); $('#wide').textContent = on ? 'Show details' : 'Full view'; size(); };

const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), box = new THREE.Box3(), hit = V3(); let down = null, hov = 0;
const aim = e => { const r = canvas.getBoundingClientRect(); ptr.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ptr, cam); };
function hover(f, tip) {
  if (hov !== f || !band.visible) { hov = f; band.visible = !!f; if (f) band.position.set(0, fy(f) + 1.45, -.1); document.querySelectorAll('#lift button').forEach(b => b.classList.toggle('on', +b.dataset.floor === f)); tagList = []; tags.innerHTML = ''; if (f && tip) tag(`<b>Floor ${f}</b>${openOn(f)} open`, () => { const s = Math.sign(cam.position.x) || 1; return V3(s * 15.6, fy(f) + 1.5, cam.position.z > 0 ? 9 : -9); }, 'tip'); redraw(); }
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
addEventListener('keydown', e => { if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return; if (e.key === 'Escape') { if (st.mode === 'room') showFlat(st.floor, st.k); else if (st.mode === 'flat') showFloor(st.floor); else if (st.mode === 'floor') showTower(); } if (st.mode === 'room' && KEY[e.code]) { keys.add(KEY[e.code]); walk = null; e.preventDefault(); redraw(); } });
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
function size() { const w = view.clientWidth, h = view.clientHeight; if (!w || !h) return; gl.setPixelRatio(perf.r || (perf.r = perf.max = PR)); gl.setSize(w, h, false); cam.aspect = w / h; if (st.mode === 'room') cam.fov = inFov(); cam.updateProjectionMatrix(); redraw(3); }
const ro = new ResizeObserver(size); ro.observe(view);
let last = performance.now();
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (dirty > 0 || anim || walk) adapt(raw); if (anim) anim(now); else if (st.mode !== 'room') orbit.update();
  if (st.mode === 'room') stepWalk(dt); const m = U.mix.value; if (Math.abs(m - mixTo) > .001) { U.mix.value = calm ? mixTo : m + clamp(mixTo - m, -dt * 1.1, dt * 1.1); if (Math.abs(U.mix.value - mixTo) < .002) U.mix.value = mixTo; light(); redraw(); }
  const e = gl.toneMappingExposure; if (Math.abs(e - exposure.to) > .002) { gl.toneMappingExposure = lerp(e, exposure.to, calm ? 1 : Math.min(1, dt * 5)); redraw(); }
  if (dirty > 0) { dirty--; sky.position.copy(cam.position); gl.render(scene, cam); drawTags(); }
}

// ------------------------------------------------------------------ start
const ready = () => flatsReady ||= makeFlats();
async function start() {
  want = 2.9e6; const [tj, t, trees, sk, cd, cn, i3, i2] = await Promise.all([json('tower.json'), glb('tower.glb', 1), glb('a_tree.glb', 1), image('sky.webp'), image('card_day.webp', 1), image('card_night.webp', 1), json('3bhk.json'), json('2bhk.json')]);
  J = tj; J.area = { '3bhk': area(i3), '2bhk': area(i2) }; sk.wrapS = THREE.RepeatWrapping; sk.minFilter = THREE.LinearFilter; sk.generateMipmaps = false; skyU.map.value = sk; skyU.rot.value = .5947 - (Math.atan2(SUN.z, SUN.x) / 6.2831853 + .5);
  buildEnv(); outsideScene(t, trees); windowCards(cd, cn); placeTower(0); light(); size(); cam.near = .5; showTower();
  gl.setAnimationLoop(frame); sunUpdate(); $('#load').style.opacity = 0; setTimeout(() => $('#load').hidden = true, 700);
  const h = FIRST.match(/^#(?:floor-(\d+)|flat-(\d+)([1-4]))/); ready().then(() => { if (h && st.mode === 'tower') { if (h[1]) showFloor(clamp(+h[1], 1, J.N)); else { const f = clamp(Math.floor(+(h[2] + h[3]) / 100), 1, J.N); showFlat(f, 'ABCD'[h[3] - 1]); } } });
  ready().then(() => setTimeout(warm, 2300));
  window.tour = { goTo, perf, roomEnv, get walk() { return walk; }, get anim() { return anim; }, st, showFloor, showFlat, showRoom, showTower, setNight, cam, orbit, gl, scene, me, redraw, U, frame, flats };
}
start().catch(e => { console.error(e); $('#loadt').textContent = 'The 3D model could not load. Reload the page to try again.'; });
