// Walking through the project with a person: W A S D, run, look around, lift, pool. Also a few residents on their evening round.
import * as THREE from 'three';
import { U, S, tex } from './materials.js?v=17';

const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const PLAN = `uniform sampler2D uPd,uPn; vec3 dc(vec3 t){return t*t*t*6.;}
void planLight(vec3 p,out vec3 a,out vec3 n){ vec2 q=vec2(p.x+35.2,-p.z+37.2)/70.4,e=step(vec2(.004),q)*step(q,vec2(.996)); float k=e.x*e.y; a=mix(vec3(.8),dc(texture2D(uPd,q).rgb),k); float d=mod(p.x,27.)-13.5; n=dc(texture2D(uPn,q).rgb)*k+vec3(1.,.77,.47)*exp(-(d*d/95.+(p.z-45.4)*(p.z-45.4)/58.))*step(abs(p.x),66.)*1.7; }`;
const BONE = `attribute vec4 sj,sw; uniform sampler2D uBones; uniform vec4 uF1,uF2; uniform vec4 uAt;
mat4 bone(float f,float j){ int x=int(j+.5)*3,y=int(f+.5); vec4 a=texelFetch(uBones,ivec2(x,y),0),b=texelFetch(uBones,ivec2(x+1,y),0),c=texelFetch(uBones,ivec2(x+2,y),0); return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.); }
mat4 pose(float f){ return bone(f,sj.x)*sw.x+bone(f,sj.y)*sw.y+bone(f,sj.z)*sw.z+bone(f,sj.w)*sw.w; }
mat4 clipM(vec4 F){ return pose(F.x)*(1.-F.z)+pose(F.y)*F.z; }
mat4 skinM(){ mat4 m=clipM(uF1); if(uF2.w>.001) m=m*(1.-uF2.w)+clipM(uF2)*uF2.w; return m; }`;

export async function loadPeople(C) {
  const [J, buf] = await Promise.all([C.json('avatar.json'), C.pack('avatar')]), K = {};
  for (const [who, d] of Object.entries(J)) {
    const bt = new THREE.DataTexture(new Float32Array(buf, d.mats, d.bones * 12 * d.frames), d.bones * 3, d.frames, THREE.RGBAFormat, THREE.FloatType); bt.needsUpdate = true; const parts = d.parts.map(p => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, p.p, p.nv * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, p.n, p.nv * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, p.u, p.nv * 2), 2)); g.setAttribute('sj', new THREE.BufferAttribute(new Uint8Array(buf, p.j, p.nv * 4), 4)); g.setAttribute('sw', new THREE.BufferAttribute(new Uint8Array(buf, p.w, p.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf, p.i, p.nf * 3), 1)); g.boundingSphere = new THREE.Sphere(V3(0, 1, 0), 1.6); return { g, m: p.m }; });
    K[who] = { d, bt, parts, clips: d.clips };
  }
  // the pictures first, so that nobody appears as a black figure
  const need = Object.entries(K).flatMap(([who, k]) => k.parts.flatMap(p => [tex(`av_${who}_${p.m}_color`, 1), ...(p.m === 'opacity' ? [] : [tex(`av_${who}_${p.m}_normal`)])])), t0 = performance.now(); while (need.some(t => !t.image) && performance.now() - t0 < 9000) await new Promise(r => setTimeout(r, 40));
  return K;
}
// one person: skinned on the graphics card, two clips blended
export class Person {
  constructor(C, K, who, tint) {
    this.K = K[who]; this.who = who; this.g = new THREE.Group(); this.u = { uBones: { value: this.K.bt }, uF1: { value: new THREE.Vector4() }, uF2: { value: new THREE.Vector4() }, uAt: { value: new THREE.Vector4() }, uSunK: { value: 1 }, uIn: { value: 0 }, uAmb: { value: new THREE.Vector3(1, 1, 1) } }; this.phase = Math.random(); this.speed = 0; this.w = 0; this.mats = [];
    for (const p of this.K.parts) {
      const op = p.m === 'opacity', m = new THREE.MeshStandardMaterial({ map: tex(`av_${who}_${p.m}_color`, 1), roughness: p.m === 'head' ? .62 : .82, transparent: false, alphaTest: op ? .35 : 0, side: op ? THREE.DoubleSide : THREE.FrontSide }); if (!op) { m.normalMap = tex(`av_${who}_${p.m}_normal`); m.normalScale.set(.8, .8); } if (tint && p.m === 'body') m.color.set(tint);
      m.onBeforeCompile = s => { Object.assign(s.uniforms, this.u, { uPd: S.pd, uPn: S.pn, uMix: U.mix, uKd: S.kd, uKn: S.kn });
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;\n' + BONE).replace('#include <beginnormal_vertex>', 'mat4 sk=skinM(); vec3 objectNormal=normalize(mat3(sk)*normal.xyz);\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif').replace('#include <begin_vertex>', 'vec3 transformed=(sk*vec4(position,1.)).xyz;').replace('#include <project_vertex>', '#include <project_vertex>\nvSp=(modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; uniform float uMix,uSunK,uIn,uKd,uKn; uniform vec3 uAmb; uniform vec4 uAt;\n' + PLAN)
          .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nif(uIn<.5){ vec3 aD,aN; planLight(vec3(uAt.x,0.,uAt.z),aD,aN); float up=.62+.38*inverseTransformDirection(normal,viewMatrix).y; float occ=clamp(dot(aD,vec3(.3333))/.8,.12,1.1); iblIrradiance=mix(iblIrradiance*mix(vec3(1.),aD/.8,.85),iblIrradiance*occ,uMix); irradiance+=aN*uKn*uMix*PI*.72*up; radiance*=occ; } else { iblIrradiance*=uAmb; radiance*=uAmb*.6; }`)
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=uSunK; reflectedLight.directSpecular*=uSunK*.6;'); };
      m.customProgramCacheKey = () => 'person' + (op ? 1 : 0); const q = new THREE.Mesh(p.g, m); q.frustumCulled = false; q.receiveShadow = true; this.mats.push(m); this.g.add(q);
    }
    // shadow on the ground: the body pressed flat along the sun, only where the sun really reaches
    this.shU = Object.assign({ uSun: { value: C.sunDir }, uY: { value: 0 }, uMap: { value: null }, uSM: { value: C.sun.shadow.matrix }, uMix: U.sk, uK: { value: 1 } }, { uBones: this.u.uBones, uF1: this.u.uF1, uF2: this.u.uF2, uAt: this.u.uAt }); const sm = new THREE.ShaderMaterial({ uniforms: this.shU, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp,
      vertexShader: BONE + 'uniform vec3 uSun; uniform float uY; uniform mat4 uSM; varying vec4 vS; varying float vD; void main(){ vec4 p=modelMatrix*vec4((skinM()*vec4(position,1.)).xyz,1.); float h=max(0.,p.y-uY); vD=h; p.xyz-=uSun*(h/max(uSun.y,.09)); p.y=uY+.014; vS=uSM*vec4(p.xyz+vec3(0.,.03,0.),1.); gl_Position=projectionMatrix*viewMatrix*p; }',
      fragmentShader: '#include <packing>\nuniform sampler2D uMap; uniform float uMix,uK; varying vec4 vS; varying float vD; void main(){ vec3 q=vS.xyz/vS.w; float lit=0.; for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) lit+=step(q.z-.0006,unpackRGBAToDepth(texture2D(uMap,q.xy+vec2(i,j)*.0004))); gl_FragColor=vec4(.02,.03,.05,.62*lit/9.*uMix*uK*(1.-vD*.12)); }' });
    this.sh = this.K.parts.filter(p => p.m !== 'opacity').map(p => { const q = new THREE.Mesh(p.g, sm); q.frustumCulled = false; q.renderOrder = 1; this.g.add(q); return q; }); this.C = C;
    // soft dark patch below the feet
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, uniforms: { k: { value: .5 } }, vertexShader: 'varying vec2 u; void main(){u=uv-.5; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u; uniform float k; void main(){ float d=length(u*vec2(1.,1.15))*2.; float a=1.-smoothstep(0.,1.,d); gl_FragColor=vec4(0.,0.,0.,a*a*k); }' })); this.blob.position.y = .012; this.blob.renderOrder = 1; this.g.add(this.blob);
  }
  set(clip, slot, t, weight) { const c = this.K.clips[clip], f = ((t % c.n) + c.n) % c.n, a = Math.floor(f); slot.set(c.first + a, c.first + (a + 1) % c.n, f - a, weight); }
  // speed in metres per second -> clip mix. phase runs with the steps so that the feet do not slide
  animate(dt, speed, fwd = 1) {
    this.speed = speed; const [idle, walk, run] = this.K.clips; this.idleT = (this.idleT || Math.random() * 80) + dt * 30; const wv = walk.speed, rv = run.speed, m = clamp((speed - 1.7) / 1.1, 0, 1); const cyc = lerp(walk.n / 30 * wv, run.n / 30 * rv, m); this.phase += dt * speed / cyc * fwd; const go = clamp(speed / .55, 0, 1); this.mv = this.mv ?? 0; this.mv += (go - this.mv) * (1 - Math.exp(-dt * 11));
    if (this.mv < .02) { this.set(0, this.u.uF1.value, this.idleT, 1); this.u.uF2.value.w = 0; } else if (this.mv < .98) { this.set(0, this.u.uF1.value, this.idleT, 1); this.set(m > .5 ? 2 : 1, this.u.uF2.value, this.phase * (m > .5 ? run.n : walk.n), this.mv); } else { this.set(1, this.u.uF1.value, this.phase * walk.n, 1); this.set(2, this.u.uF2.value, this.phase * run.n, m); }
  }
  place(p, yaw, y) { this.g.position.copy(p); this.g.rotation.y = yaw; this.u.uAt.value.set(p.x, y ?? p.y, p.z, 0); this.shU.uY.value = y ?? p.y; const map = this.C.sun.shadow.map?.texture; this.shU.uMap.value = map || null; const on = !!map && this.u.uSunK.value > 0 && U.sk.value > .03; for (const q of this.sh) q.visible = on; }
}

export async function buildWalk(C, site) {
  const { scene, cam, canvas, view, phone, sun, flats, st, J, fy, inside } = C, KP = await loadPeople(C), hidden = V3(0, -50, 0); const men = { man: new Person(C, KP, 'man'), woman: new Person(C, KP, 'woman') }; for (const p of Object.values(men)) { p.g.visible = false; scene.add(p.g); }
  let who = 'man'; try { who = localStorage.getItem('who') === 'woman' ? 'woman' : 'man'; } catch { }
  const W = { on: false, place: 'site', pos: V3(0, .05, 31), yaw: Math.PI, cy: 0, cp: .16, dist: 3.4, want: 3.4, first: false, vel: 0, vy: 0, air: false, drag: null, still: 9, keys: new Set(), stick: null, prompt: null, push: 0, ripT: 0, rip: 0, dNow: 3.4, bob: 0 };
  const SPOTS = { gate: { x: 0, z: 34.4, a: Math.PI, t: 'Main gate' }, lobby: { x: 0, z: 12.6, a: Math.PI, t: 'Lobby' }, garden: { x: 6.4, z: -14.7, a: -2.38, t: 'Garden' }, pool: { x: 22.3, z: 15.9, a: 2.78, t: 'Pool' }, play: { x: -21, z: 9.8, a: -2.3, t: 'Kids area' }, gazebo: { x: -11, z: -20.4, a: -Math.PI / 2, t: 'Gazebo' }, road: { x: 11.5, z: 37.75, a: -1.32, t: 'Road' } };
  const person = () => men[who];
  // ---- where one can stand
  const inFlat = () => W.place === 'flat', G = () => flats[st.k], bits = {};
  function tall(info) { if (info.tallMap) return info.tallMap; const b = atob(info.tall), w = Math.ceil(info.W / .1), h = Math.ceil(info.balcony[2] / .1), o = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) o[i] = b.charCodeAt(i >> 3) >> (7 - (i & 7)) & 1; return info.tallMap = { o, w, h }; }
  const uv = (x, z) => { const g = G(), q = g.worldToLocal(V3(x, g.getWorldPosition(V3()).y, z)); return [q.x, -q.z]; };
  function solidAt(x, y, z) {   // for the camera
    if (inFlat()) { const [u, v] = uv(x, z), t = tall(G().userData.info), i = Math.floor(u / .1), j = Math.floor(v / .1), B = G().userData.info; if (u < .12 || v < .12 || u > B.W - .12) return true; if (v > B.D && u > B.balcony[1] + 2.5) return true; if (i < 0 || j < 0 || i >= t.w || j >= t.h) return false; return t.o[j * t.w + i] === 1; }
    if (y > 2.75 && !(Math.abs(x) < 15.2 && z > -9.3 && z < 15.4)) return false; return site.tall(x, z);
  }
  const canStand = (x, z, y) => { if (inFlat()) { const N = G().userData.info.grid, [u, v] = uv(x, z), i = Math.floor(u / N.S), j = Math.floor(v / N.S); return i >= 0 && j >= 0 && i < N.w && j < N.h && N.ok[j * N.w + i] ? y : null; } if (!site.map.free(x, z)) return null; const h = site.map.height(x, z); return h < -3 ? null : h; };
  const step = (x, z) => { if (!inFlat() && C.hit?.(x, z) && !C.hit(W.pos.x, W.pos.z)) return null; const h = canStand(x, z, W.pos.y); return h !== null && h - W.pos.y < .37 && h - W.pos.y > -1.6 ? h : null; };
  // ---- controls
  const KEY = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', KeyQ: 'tl', KeyE: 'act', Enter: 'act', Space: 'act' };
  addEventListener('keydown', e => { if (!W.on || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.ctrlKey || e.metaKey) return; const k = KEY[e.code]; if (k === 'act') { if (W.prompt && !e.repeat) { e.preventDefault(); W.prompt.go(); } return; } if (e.code === 'KeyV' && !e.repeat) { setFirst(!W.first); return; } if (k) { W.keys.add(k); e.preventDefault(); C.hideHint(); } });
  addEventListener('keyup', e => W.keys.delete(KEY[e.code])); addEventListener('blur', () => W.keys.clear());
  const pts = new Map();
  canvas.addEventListener('pointerdown', e => { if (!W.on) return; pts.set(e.pointerId, [e.clientX, e.clientY]); try { canvas.setPointerCapture(e.pointerId); } catch { } W.drag = { x: e.clientX, y: e.clientY, cy: W.cy, cp: W.cp, id: e.pointerId }; W.vy_ = 0; canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', e => { if (!W.on) return; if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (W.pinch) W.want = clamp(W.want * W.pinch / d, 1.1, inFlat() ? 2.6 : 8); W.pinch = d; return; } const d = W.drag; if (!d || d.id !== e.pointerId) return; const k = 2.9 / view.clientHeight; W.cy = d.cy - (e.clientX - d.x) * k; W.cp = clamp(d.cp + (e.clientY - d.y) * k * .8, W.first ? -1.25 : -.42, 1.25); W.still = 0; });
  const end = e => { pts.delete(e.pointerId); W.pinch = 0; if (W.drag?.id === e.pointerId) W.drag = null; if (W.on) canvas.style.cursor = 'grab'; }; addEventListener('pointerup', end); addEventListener('pointercancel', end);
  canvas.addEventListener('wheel', e => { if (!W.on) return; e.preventDefault(); const w = W.want * (1 + Math.sign(e.deltaY) * .13); if (w < 1 && !W.first) return setFirst(true); if (W.first) { if (e.deltaY > 0) { setFirst(false); W.want = 1.3; } return; } W.want = clamp(w, 1, inFlat() ? 2.6 : 9); }, { passive: false });
  // thumb stick for phones
  const pad = document.querySelector('#stick'), nub = pad?.firstElementChild; if (pad) { let id = null, r = null; const mv = e => { const x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); W.stick = [x / l, -y / l]; nub.style.transform = `translate(${x / l * 34}px,${y / l * 34}px)`; }; pad.addEventListener('pointerdown', e => { id = e.pointerId; r = pad.getBoundingClientRect(); try { pad.setPointerCapture(id); } catch { } mv(e); C.hideHint(); e.preventDefault(); }); pad.addEventListener('pointermove', e => e.pointerId === id && mv(e)); const off = e => { if (e.pointerId === id) { id = null; W.stick = null; nub.style.transform = ''; } }; pad.addEventListener('pointerup', off); pad.addEventListener('pointercancel', off); }
  const act = document.querySelector('#act'); act.addEventListener('click', () => W.prompt?.go());
  function setFirst(v) { W.first = v; C.onView?.(v); C.redraw(); }
  function ripple(a) { const r = S.rip.value[W.rip++ % 8]; r.set(W.pos.x, W.pos.z, S.t.value, a); }
  // ---- one step
  const fw = V3(), tgt = V3(), cur = V3(), head = V3();
  function update(dt, t) {
    residents.update(dt); if (!W.on) return false; const k = W.keys; let mx = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0), mz = (k.has('f') ? 1 : 0) - (k.has('b') ? 1 : 0), run = k.has('run'); if (W.stick) { [mx, mz] = W.stick; run = Math.hypot(mx, mz) > .93; } if (W.auto) { mz = 1; mx = 0; }
    const mag = Math.min(1, Math.hypot(mx, mz)), depth = inFlat() ? 0 : Math.max(0, -W.pos.y - .02), wet = depth > .3 && !inFlat() && site.inPool(W.pos.x, W.pos.z); let top = inFlat() ? (run ? 2.3 : 1.35) : (run ? 3.7 : 1.55); if (wet) top *= lerp(1, .5, clamp(depth, 0, 1)); const goal = mag > .08 ? top * (W.stick ? clamp(mag * 1.1, .4, 1) : 1) : 0; W.vel += (goal - W.vel) * (1 - Math.exp(-dt * (goal > W.vel ? 7 : 10)));
    if (mag > .08) { const a = W.cy + Math.atan2(-mx, mz); W.yaw += turn(W.yaw, a) * (1 - Math.exp(-dt * 11)); W.still += dt; if (!W.drag && Math.abs(mx) > .2 && mz > -.3) W.cy -= mx * dt * .75; } else W.still += dt;
    // move, slide along what is in the way
    let moved = 0; if (W.vel > .02) { const d = W.vel * dt, n = Math.max(1, Math.ceil(d / .08)); for (let i = 0; i < n; i++) { const s = d / n; let h = null, a = W.yaw; for (const o of [0, .35, -.35, .8, -.8, 1.25, -1.25]) { const x = W.pos.x + -Math.sin(W.yaw + o) * s * Math.cos(o), z = W.pos.z + -Math.cos(W.yaw + o) * s * Math.cos(o); h = step(x, z); if (h !== null) { W.pos.x = x; W.pos.z = z; moved += s * Math.cos(o); W.floor = h; break; } } if (h === null) { W.push += dt / n; if (W.push > .3 && !inFlat()) { const x = W.pos.x - Math.sin(W.yaw) * .55, z = W.pos.z - Math.cos(W.yaw) * .55, q = canStand(x, z, 0); if (q !== null && q > W.pos.y && q - W.pos.y < 1.45 && site.inPool(W.pos.x, W.pos.z)) { W.pos.x = x; W.pos.z = z; W.floor = q; W.push = 0; W.vault = 1; } } } else W.push = 0; } }
    const f = W.floor ?? W.pos.y; if (inFlat()) { W.pos.y = C.flatY(); W.vy = 0; } else if (f < W.pos.y - .3) { W.vy -= 9.8 * dt; W.pos.y = Math.max(f, W.pos.y + W.vy * dt); if (W.pos.y <= f + .001) { W.vy = 0; } if (!W.air && site.inPool(W.pos.x, W.pos.z) && W.pos.y < 0) { W.air = true; for (let i = 0; i < 3; i++) ripple(1.6 - i * .4); } } else { W.vy = 0; W.pos.y += (f - W.pos.y) * (1 - Math.exp(-dt * (W.vault ? 6 : 13))); if (Math.abs(f - W.pos.y) < .01) W.vault = 0; } if (!site.inPool(W.pos.x, W.pos.z)) W.air = false;
    if (wet && W.vel > .15 && t - W.ripT > .24) { W.ripT = t; ripple(clamp(W.vel * .75, .25, .9)); }
    const p = person(); p.animate(dt, Math.min(W.vel, moved / Math.max(dt, 1e-4) + .05) * (wet ? 1.15 : 1)); p.place(W.pos, W.yaw + Math.PI, W.pos.y); p.u.uSunK.value = inFlat() ? 0 : 1; p.u.uIn.value = inFlat() ? 1 : 0; p.blob.material.uniforms.k.value = inFlat() ? .5 : .42; p.blob.visible = !wet;
    if (inFlat()) { const m = C.roomEnvMap(); for (const q of p.mats) if (q.envMap !== m) { q.envMap = m; q.needsUpdate = !q.__e; q.__e = 1; } } else for (const q of p.mats) if (q.envMap) { q.envMap = null; q.needsUpdate = true; q.__e = 0; }
    // camera behind the shoulder, pulled in when a wall is in the way
    head.set(W.pos.x, W.pos.y + (W.first ? 1.6 : inFlat() ? 1.42 : 1.46), W.pos.z); const cp = W.cp, dirx = Math.sin(W.cy) * Math.cos(cp), diry = Math.sin(cp), dirz = Math.cos(W.cy) * Math.cos(cp); if (W.first) { W.dNow = 0; cam.position.copy(head).addScaledVector(fw.set(-Math.sin(W.yaw), 0, -Math.cos(W.yaw)), .1); if (W.vel > .1) cam.position.y += Math.sin(p.phase * TAU * 2) * .012; } else {
      const D = Math.min(W.want, inFlat() ? 2.3 : 9); let d = 0; const ry = inFlat() ? -99 : W.pos.y; for (; d < D; d += .07) { const x = head.x + dirx * (d + .16), y = head.y + diry * d, z = head.z + dirz * (d + .16); if (solidAt(x, y, z)) break; if (!inFlat()) { const h = site.map.raw(x, z); if (y < (h > -3 ? Math.max(h, 0) : -.3) + .16) break; if (y > 3.95 && Math.abs(x) < 14.9 && z > -9.2 && z < 9.3) break; if (y > 3.3 && Math.abs(x) < 5.9 && z > 8.9 && z < 14.7) break; } else if (y > C.flatY() + 2.6 || y < C.flatY() + .12) break; } d = Math.min(D, Math.max(0, d - .04)); W.dNow = d < W.dNow ? lerp(W.dNow, d, 1 - Math.exp(-dt * 22)) : lerp(W.dNow, d, 1 - Math.exp(-dt * 4)); if (W.dNow > d + .25) W.dNow = d + .25; const sh = Math.min(1, W.dNow / 2) * (inFlat() ? .26 : .46), rx = Math.cos(W.cy), rz = -Math.sin(W.cy); let so = 0; for (; so < sh; so += .08) if (solidAt(head.x + dirx * W.dNow + rx * (so + .16), head.y + diry * W.dNow, head.z + dirz * W.dNow + rz * (so + .16))) break; W.sNow = lerp(W.sNow ?? 0, Math.min(so, sh), 1 - Math.exp(-dt * 6)); cam.position.set(head.x + dirx * W.dNow + rx * W.sNow, head.y + diry * W.dNow, head.z + dirz * W.dNow + rz * W.sNow); }
    cam.rotation.set(-cp, W.cy, 0, 'YXZ'); p.g.visible = !W.first && W.dNow > .5; const fov = inFlat() ? 66 : W.first ? 64 : 56 + clamp(W.vel - 1.6, 0, 2) * 2.2; if (Math.abs(cam.fov - fov) > .05) { cam.fov = lerp(cam.fov, fov, 1 - Math.exp(-dt * 5)); cam.updateProjectionMatrix(); }
    prompts(); for (const d of site.doors) { const o = !inFlat() && Math.abs(W.pos.x) < 2.6 && Math.abs(W.pos.z - 8.9) < 2.8 ? 1 : residents.near(0, 8.9, 2.4) ? 1 : 0; d.userData.o = lerp(d.userData.o || 0, o, 1 - Math.exp(-dt * 5)); d.position.x = d.userData.s * (.615 + 1.16 * d.userData.o); }
    if (inFlat()) C.onFlatMove(...uv(W.pos.x, W.pos.z)); return true;
  }
  function prompts() {
    let q = null; if (inFlat()) { const m = G().userData.info.main, [u, v] = uv(W.pos.x, W.pos.z); if (v < 1.5 && u > m[0] - .6 && u < m[1] + .6) q = { t: 'Go to the lift', go: () => C.openLift(true) }; }
    else for (const [x, y] of site.J.lifts) if (Math.hypot(W.pos.x - x, -W.pos.z - y) < 1.25) q = { t: 'Take the lift', go: () => C.openLift(false) };
    if ((q?.t) !== (W.prompt?.t)) { act.hidden = !q; if (q) act.innerHTML = `${phone ? '' : '<kbd>E</kbd>'}${q.t}`; } W.prompt = q;
  }
  // ---- residents out for a walk
  const residents = (() => {
    const L = []; let on = false; const loop = (pts, sp, who, tint, off) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, 0, -y)), true, 'centripetal'), len = c.getLength(); const p = new Person(C, KP, who, tint); p.g.visible = false; scene.add(p.g); L.push({ p, c, len, s: off * len, sp, w: sp }); };
    const R = 31.9, r = 3.4, ring = [[-R, -32.6 + r], [-R + r, -32.6], [0, -32.6], [R - r, -32.6], [R, -32.6 + r], [R, -10], [R, 10], [R, 27.4 - r], [R - r, 27.4], [0, 27.4], [-R + r, 27.4], [-R, 27.4 - r], [-R, 8], [-R, -12]], inn = [[4.15, 20.4], [2.9, 17.5], [0, 16.25], [-2.9, 17.5], [-4.15, 20.4], [-2.9, 23.3], [0, 24.55], [2.9, 23.3]], wide = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU; return [Math.cos(a) * 18.6 * (Math.abs(Math.cos(a)) > .72 ? .93 : 1), -4 + Math.sin(a) * 15.8]; });
    loop(ring, 1.32, 'woman', '#e9dcd2', .08); loop(ring, 2.75, 'man', '#c9d2dc', .46); loop([...ring].reverse(), 1.22, 'man', '#b9b2a6', .3); loop(inn, 1.05, 'woman', '#c8d6cf', .2); if (!phone) { loop([...ring].reverse(), 1.4, 'woman', '#b7c0d6', .72); }
    const a = V3(), b = V3(); return { L, show(v) { on = v; for (const q of L) q.p.g.visible = v; }, near: (x, z, d) => on && L.some(q => Math.hypot(q.p.g.position.x - x, q.p.g.position.z - z) < d), update(dt) {
      if (!on) return; for (const q of L) { let v = q.sp; if (W.on && !inFlat() && Math.hypot(q.p.g.position.x - W.pos.x, q.p.g.position.z - W.pos.z) < 1.3) { q.c.getPointAt((q.s / q.len) % 1, a); q.c.getPointAt(((q.s + .8) / q.len) % 1, b); if ((W.pos.x - a.x) * (b.x - a.x) + (W.pos.z - a.z) * (b.z - a.z) > 0) v = 0; } q.w += (v - q.w) * (1 - Math.exp(-dt * 6)); q.s = (q.s + q.w * dt) % q.len; q.c.getPointAt(q.s / q.len, a); q.c.getPointAt(((q.s + .5) / q.len) % 1, b); const y = Math.max(0, site.map.height(a.x, a.z)); const yaw = Math.atan2(b.x - a.x, b.z - a.z); a.y = y; q.p.animate(dt, q.w); q.p.place(a, yaw, y); q.p.blob.material.uniforms.k.value = .42; }
    } };
  })();
  function show(v) { for (const [n, p] of Object.entries(men)) p.g.visible = v && n === who; }
  return { W, SPOTS, update, residents, person, men, setFirst, get who() { return who; }, set who(v) { men[who].g.visible = false; who = v; try { localStorage.setItem('who', v); } catch { } men[who].g.visible = W.on; },
    enter(place, x, z, yaw) { W.on = true; W.place = place; W.pos.set(x, place === 'flat' ? C.flatY() : 0, z); if (place === 'site') { let h = site.map.height(x, z); W.pos.y = W.floor = h; } else W.floor = W.pos.y; W.yaw = W.cy = yaw - Math.PI; W.cy = W.yaw; W.cp = place === 'flat' ? .12 : .15; W.want = place === 'flat' ? 2.1 : 3.4; W.dNow = W.want; W.vel = W.vy = 0; W.keys.clear(); W.prompt = null; act.hidden = true; show(true); canvas.style.cursor = 'grab'; residents.show(place === 'site'); },
    leave() { W.on = false; W.keys.clear(); W.stick = null; act.hidden = true; show(false); W.prompt = null; }, camPose() { const h = V3(W.pos.x, W.pos.y + 1.46, W.pos.z), cp = W.cp; return { p: h.clone().add(V3(Math.sin(W.cy) * Math.cos(cp), Math.sin(cp), Math.cos(W.cy) * Math.cos(cp)).multiplyScalar(W.want)), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(-cp, W.cy, 0, 'YXZ')) }; } };
}
