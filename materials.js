// Materials. Outside: live sun and sky. Inside: light baked in Blender (day and evening), reflections of the room itself.
import * as THREE from 'three';

// mix: lamps and evening sky, da / di: colour and strength of daylight outside / inside, sk: strength of the direct sun, tr: light on far trees, sw: where the sun stands
export const U = { da: { value: new THREE.Vector3(1, 1, 1) }, di: { value: new THREE.Vector3(1, 1, 1) }, sk: { value: 1 }, tr: { value: new THREE.Vector3(1.25, 1.25, 1.25) }, sw: { value: new THREE.Vector3(.374, .74, .555) }, mix: { value: 0 }, clip: { value: 1e4 }, spec: { value: 1 }, capOn: { value: 0 }, gain: { value: 1 }, wb: { value: new THREE.Vector3(1, 1, 1) } };
// reflections: two room captures that are blended while walking from one room to the next
export const E = { a: { value: null }, b: { value: null }, k: { value: 0 }, on: { value: 0 }, lo: { value: [new THREE.Vector3(), new THREE.Vector3()] }, hi: { value: [new THREE.Vector3(), new THREE.Vector3()] }, at: { value: [new THREE.Vector3(), new THREE.Vector3()] }, mir: { value: null }, mirOn: { value: 0 }, mirM: { value: new THREE.Matrix4() } };
export const RANGE = 6;               // baked light = (texel^3) * RANGE

// name: [colour, texture, metres per repeat, roughness, metalness, normal map, normal strength, extra]
const D = {
  wall: ['#f3efe8', 'plaster_d', 1.4, .9, 0, 'plaster_n', .35], accwall: ['#d9d3c5', 'plaster_d', 1.4, .8, 0, 'plaster_n', .3], ceil: ['#faf8f4', , 1, .95], trim: ['#f8f6f1', , 1, .5], tile: ['#ece6dc', 'floor_d', 3.2, 1, 0, , 1, { rough: 'floor_r', mirror: 1 }],
  oak: ['#ffffff', 'oakf_d', 2.08, 1, 0, 'oakf_n', .7, { rough: 'oakf_r' }], herr: ['#ffffff', 'herr_d', 3.4, 1, 0, 'herr_n', .7, { rough: 'herr_r' }], walnut: ['#ffffff', 'walnut_d', 1, .42, 0, 'walnut_n', .5], woak: ['#ffffff', 'woak_d', .8, .5, 0, 'woak_n', .6],
  bathtile: ['#d9d6cf', 'stone_d', 1.8, 1, 0, 'stone_n', .5, { rough: 'stone_r' }], bathwall: ['#ffffff', 'bathw_d', 2.4, .16], lam: ['#f1eee7', , 1, .34], quartz: ['#ffffff', 'quartz_d', 1.6, .14], granite: ['#ffffff', 'gran_d', .5, .12], splash: ['#ffffff', 'zel_d', 1.2, .12, 0, 'zel_n', .6],
  steel: ['#c3c4c5', , 1, .3, .85], brass: ['#d2a565', , 1, .26, .9], black: ['#1b1b1d', , 1, .42], bronze: ['#2f2a26', , 1, .42, .3], sofa: ['#f2ebdf', 'boucle_d', .3, 1, 0, 'boucle_n', 1.3, { sheen: .5 }], sofa2: ['#5b665a', 'velvet_d', .3, .9, 0, 'velvet_n', .8, { sheen: .8 }], chairf: ['#bfae97', 'wool_d', .3, 1, 0, 'wool_n', 1, { sheen: .4 }],
  linen: ['#f7f4ee', 'jersey_d', .3, 1, 0, 'jersey_n', .6, { sheen: .3 }], duvetA: ['#e6dfd3', 'weave_d', .3, 1, 0, 'weave_n', .8, { sheen: .3 }], duvetB: ['#ece3d5', 'weave_d', .3, 1, 0, 'weave_n', .8, { sheen: .3 }], duvetC: ['#b9c6cf', 'jersey_d', .3, 1, 0, 'jersey_n', .8, { sheen: .3 }],
  throwA: ['#6a7565', 'wool_d', .3, 1, 0, 'wool_n', 1.3, { sheen: .6 }], throwB: ['#b0694a', 'wool_d', .3, 1, 0, 'wool_n', 1.3, { sheen: .6 }], throwC: ['#46566b', 'wool_d', .3, 1, 0, 'wool_n', 1.3, { sheen: .6 }], head: ['#a89c8b', 'velvet_d', .3, .9, 0, 'velvet_n', .8, { sheen: .8 }], head2: ['#93998f', 'cord_d', .3, 1, 0, 'cord_n', 1, { sheen: .6 }],
  rust: ['#c06c43', 'velvet_d', .3, .9, 0, 'velvet_n', .9, { sheen: .9 }], sage: ['#8d9a80', 'velvet_d', .3, .9, 0, 'velvet_n', .9, { sheen: .8 }], ochre: ['#cd9d4e', 'velvet_d', .3, .9, 0, 'velvet_n', .9, { sheen: .8 }],
  rug: ['#d9d0bf', 'wool_d', .45, 1, 0, 'wool_n', 1.8, { sheen: .3 }], rug2: ['#9b9c98', 'wool_d', .45, 1, 0, 'wool_n', 1.8, { sheen: .3 }], curtain: ['#d8ccb8', 'weave_d', .3, 1, 0, 'weave_n', .9, { sheen: .25 }], sheer: ['#ffffff', 'weave_d', .2, 1, 0, , 1, { clear: .5 }], towel: ['#f0ece4', 'boucle_d', .2, 1, 0, 'boucle_n', 1],
  frost: ['#eef2f2', , 1, .5], ceramic: ['#f8f7f4', , 1, .1], mirror: ['#e9edee', , 1, .02, 1], screen: ['#07080a', , 1, .06], marble: ['#ffffff', 'slab_d', 2.9, .1], accent: ['#7f897f', , 1, .45], deck: ['#ffffff', 'deck_d', 1.2, .7, 0, 'deck_n', .8], slab: ['#d9d3c9', 'plaster_d', 2, .85, 0, 'plaster_n', .6],
  art1: ['#ffffff', 'art1', 0, .7], art2: ['#ffffff', 'art2', 0, .7], art3: ['#ffffff', 'art3', 0, .7], book: ['#a3603f', , 1, .7], book2: ['#39424f', , 1, .7], book3: ['#d5c8b0', , 1, .7], pot: ['#a1583a', , 1, .8], core: ['#d5cfc4', 'plaster_d', 2, .9, 0, 'plaster_n', .5],
  sofaL: ['#b7ac9b', 'weave_d', .3, .95, 0, 'weave_n', 1.2], orange: ['#e2662a', 'weave_d', .3, .9], leaf: ['#4d7a35', , 1, .7],
  // exterior
  plaster: ['#fbf3e4', 'plaster_d', 2.2, .9, 0, 'plaster_n', .8], plaster2: ['#b9694a', 'plaster_d', 2.2, .88, 0, 'plaster_n', .8], charcoal: ['#57524e', 'plaster_d', 2.2, .8, 0, 'plaster_n', .8], wood: ['#ffffff', 'deck_d', 1, .55, 0, 'deck_n', .6],
  deck2: ['#c9c0b4', 'pav_d', 2, .85, 0, 'pav_n', .6], solar: ['#14213f', , 1, .12, .3], grass: ['#d6f0a8', 'grass_d', 3.2, 1, 0, 'grass_n', 1.4], paving: ['#ffffff', 'pav_d', 2.6, .85, 0, 'pav_n', .8], paving2: ['#e4ddd2', 'pav_d', 2, .85, 0, 'pav_n', .8],
  tile2: ['#cfc8bd', 'pav_d', 2, .6, 0, 'pav_n', .4], water: ['#1f8c9c', , 9, .06, 0, 'wat_n', .1], deckout: ['#ffffff', 'deck_d', 1.4, .7, 0, 'deck_n', .8], pooltile: ['#ece6da', 'trav_d', 1.6, .5, 0, 'trav_n', .6], playmat: ['#c98a5d', , 1, .95], playmat2: ['#4f7f79', , 1, .95],
  lawn: ['#ffffff', 'grass_d', 3.2, 1, 0, 'grass_n', 1.2], soil: ['#ffffff', 'soil_d', 1.7, 1, 0, 'soil_n', 1], pathst: ['#fff8ee', 'paver_d', 1.6, .88, 0, 'paver_n', .9], kerbst: ['#d9d3c8', 'trav_d', 1.3, .9, 0, 'trav_n', .6], whitep: ['#f6f1e7', 'plaster_d', 2.2, .9, 0, 'plaster_n', .7],
  stonew: ['#efe6d8', 'stone_d', 1.1, .9, 0, 'stone_n', 1.1], bars: ['#25211e', , 1, .45, .4], deckp: ['#d8b08a', 'walnut_d', .9, .72, 0, 'walnut_n', .6, { planks: 1 }], deckwood: ['#d8b08a', 'walnut_d', .9, .66, 0, 'walnut_n', .6], coping: ['#ffffff', 'trav_d', 1.6, .55, 0, 'trav_n', .5], mosaic: ['#ffffff', 'mosa_d', .8, .22, 0, 'mosa_n', .55, { pool: 1 }],
  rubA: ['#c0745a', 'epdm_d', .5, .95, 0, 'asp_n', .5], rubB: ['#4f8f8b', 'epdm_d', .5, .95, 0, 'asp_n', .5], rubC: ['#d9bd86', 'epdm_d', .5, .95, 0, 'asp_n', .5], playA: ['#d5542a', , 1, .38], playB: ['#e6a62c', , 1, .38], playC: ['#1f7f88', , 1, .38], roofsh: ['#ffffff', 'shing_d', 1.2, .9, 0, 'shing_n', .9], cush: ['#efe8da', 'weave_d', .3, 1, 0, 'weave_n', .7], canvas: ['#f3ead9', 'weave_d', .4, .95, 0, 'weave_n', .3],
  lobbyfl: ['#ffffff', 'slab_d', 3.1, .1], shaft: ['#7fa04a', , 1, .45], hedge: ['#ffffff', 'hed_d', 1.1, .95, 0, 'hed_n', 1.3], asphalt: ['#ffffff', 'asp_d', 3, .92, 0, 'asp_n', 1.2], carglass: ['#0c1013', , 1, .04, .3], tail: ['#8a1410', , 1, .3],
};

let loader, base, aniso = 8; const cache = {};
export function init(manager, path, an) { loader = new THREE.TextureLoader(manager); base = path; aniso = an || 8; }
export function tex(name, srgb, rep = 1) {
  const k = name + rep; if (cache[k]) return cache[k];
  const t = loader.load(base + name + '.webp?v=17'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / rep, 1 / rep); return cache[k] = t;
}
function make(name) {
  const [c, d, s = 1, r = .8, m = 0, n, ns = 1, x = {}] = D[name] || ['#d8d2c8'];
  const o = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); o.name = name; o.userData.x = x;
  if (d) o.map = tex(d, 1, s || 1);
  if (n) { o.normalMap = tex(n, 0, s); o.normalScale.set(ns, ns); } if (x.rough) o.roughnessMap = tex(x.rough, 0, s);
  return o;
}

const ext = {};
export function exterior(name) {
  if (ext[name]) return ext[name];
  if (name === 'glass') return ext[name] = glass(.5, .5);
  if (name === 'lobbyglass') return ext[name] = glass(.35, .16);
  if (name === 'lamp') { const m = new THREE.MeshBasicMaterial({ color: '#fff3dc' }); m.userData.lamp = 1; return ext[name] = m; }
  const m = make(name);
  if (name === 'grass') m.color.setRGB(.95, 1.5, .62);
  if (name === 'carpaint') { m.color.set('#ffffff'); m.roughness = .16; m.metalness = .4; }
  return ext[name] = m;
}
// reflective pane: adds the sky reflection on top of a slight tint
function glass(ref, alpha) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(ref, ref, ref), metalness: 1, roughness: .02, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); gl_FragColor=vec4(outgoingLight*(.5+1.6*fr),${alpha.toFixed(2)}+.4*fr);`); };
  return m;
}
export const innerGlass = (() => { let m; return () => m || (m = glass(.1, .03)); })();

// ---- baked interior ----
const ENV = `
uniform sampler2D uEa,uEb,uMir; uniform float uEk,uEon,uMirOn; uniform vec3 uLo[2],uHi[2],uAt[2]; varying vec3 vWp; varying vec4 vMir;
#ifdef ENVMAP_TYPE_CUBE_UV
vec3 boxed(vec3 r,int i){ vec3 lo=uLo[i],hi=uHi[i]; vec3 p=vWp; if(any(lessThan(p,lo-.05))||any(greaterThan(p,hi+.05))) return r; p=clamp(p,lo+.001,hi-.001); vec3 a=(hi-p)/r,b=(lo-p)/r,m=max(a,b); float t=min(min(m.x,m.y),m.z); return p+r*t-uAt[i]; }
vec3 roomLight(vec3 r,float rough){ vec3 a=textureCubeUV(uEa,boxed(r,0),rough).rgb; if(uEk<=.001) return a; return mix(a,textureCubeUV(uEb,boxed(r,1),rough).rgb,uEk); }
#endif`;
const START = 'vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); vec3 iblIrradiance=vec3(0.); vec3 irradiance=vec3(0.); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);\n';
const REFL = mirror => `
#ifdef USE_ENVMAP
#ifdef ENVMAP_TYPE_CUBE_UV
float Lo=dot(Lb,vec3(.33)); vec3 rv=reflect(-geometryViewDir,geometryNormal); rv=normalize(mix(rv,geometryNormal,material.roughness*material.roughness)); rv=inverseTransformDirection(rv,viewMatrix);
vec3 rl=uEon>.5?roomLight(rv,material.roughness):getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*clamp(.25+Lo*1.1,0.,1.);
${mirror ? `if(uMirOn>.5){ vec2 q=vMir.xy/vMir.w+(vec4(geometryNormal-normalize(vNormal),0.)*viewMatrix).xz*.12; float d=length(vViewPosition); vec3 mr=textureLod(uMir,q,1.2).rgb*.5+textureLod(uMir,q,2.4).rgb*.35+textureLod(uMir,q,3.6).rgb*.15; rl=mr*1.7; }` : ''}
radiance+=rl*uSpec;
#endif
#endif`;
function hook(m, set, vertexLit, x, cap) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uDay: { value: set.day }, uNight: { value: set.night }, uMix: U.mix, uDi: U.di, uClip: U.clip, uSpec: U.spec, uCap: U.capOn, uGain: U.gain, uWb: U.wb, uEa: E.a, uEb: E.b, uEk: E.k, uEon: E.on, uLo: E.lo, uHi: E.hi, uAt: E.at, uMir: E.mir, uMirOn: E.mirOn, uMirM: E.mirM });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform mat4 uMirM; varying vec3 vWp; varying vec4 vMir;
${vertexLit ? 'attribute vec3 aDay,aNight; varying vec3 vDay,vNight;' : 'attribute vec2 lm; varying vec2 vLm;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=modelMatrix*vec4(transformed,1.); vWp=wq.xyz; vMir=uMirM*wq; ${vertexLit ? `vDay=aDay*aDay*aDay*${RANGE}.; vNight=aNight*aNight*aNight*${RANGE}.;` : 'vLm=lm;'}`);
    const L = vertexLit ? 'vDay' : 'dec(texture2D(uDay,vLm).rgb)', N = vertexLit ? 'vNight' : 'dec(texture2D(uNight,vLm).rgb)';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uDay,uNight; uniform float uMix,uClip,uSpec,uCap,uGain; uniform vec3 uWb,uDi; ${vertexLit ? 'varying vec3 vDay,vNight;' : 'varying vec2 vLm;'}
vec3 dec(vec3 t){return t*t*t*${RANGE.toFixed(1)};}`).replace('#include <cube_uv_reflection_fragment>', '#include <cube_uv_reflection_fragment>' + ENV)
      .replace('#include <clipping_planes_fragment>', 'if(vWp.y>uClip) discard;')
      .replace('#include <lights_fragment_begin>', START + `
vec3 Lb; if(uMix<=.001) Lb=${L}*uWb*uDi*uGain; else if(uMix>=.999) Lb=${N}*vec3(1.,.985,1.02)*uGain*.44; else Lb=mix(${L}*uWb*uDi*uGain,${N}*vec3(1.,.985,1.02)*uGain*.44,uMix); Lb/=1.+max(0.,dot(Lb,vec3(.33))-1.)*.32; irradiance+=Lb*PI;`)
      .replace('#include <lights_fragment_maps>', REFL(x.mirror))
      .replace('#include <opaque_fragment>', `${x.sheen ? `outgoingLight+=diffuseColor.rgb*Lb*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.5)*${x.sheen.toFixed(2)};` : ''}
if(uCap>.5&&!gl_FrontFacing) outgoingLight=${cap};\n#include <opaque_fragment>${x.clear ? `\ngl_FragColor.a=${x.clear.toFixed(2)};` : ''}`);
  };
}
export function interior(name, set) {
  if (name === 'lamp' || name === 'led' || name === 'shade') { const m = new THREE.MeshBasicMaterial({ color: '#fff1d8' }); m.userData.glow = name; return m; }
  const m = make(name), x = m.userData.x; m.side = THREE.DoubleSide; if (x.clear) { m.transparent = true; m.depthWrite = false; }
  const cap = name === 'wall' || name === 'core' ? 'vec3(.062,.052,.046)' : 'diffuse*.32'; hook(m, set, false, x, cap);
  m.customProgramCacheKey = () => 'in' + cap + set.id + JSON.stringify(x); return m;
}
// scanned models: light is stored per vertex
const pc = {};
export function propMat(p) {
  if (pc[p.tex]) return pc[p.tex]; const m = new THREE.MeshStandardMaterial({ map: tex('p_' + p.tex + '_d', 1), normalMap: tex('p_' + p.tex + '_n'), roughness: 1, metalness: 1, side: p.leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: p.alpha === 'MASK' ? .5 : 0 });
  m.roughnessMap = m.metalnessMap = tex('p_' + p.tex + '_r'); hook(m, {}, true, {}, 'diffuse*.32'); m.customProgramCacheKey = () => 'pv'; m.name = 'prop'; return pc[p.tex] = m;
}
export const plantMat = (name, leaf) => new THREE.MeshStandardMaterial({ map: tex('p_' + name + '_d', 1), normalMap: tex('p_' + name + '_n'), roughness: .75, alphaTest: leaf ? .45 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide });

// ---- grounds: soft light baked in Blender, live sun with shadows, evening lamps baked too
const N0 = () => ({ value: null });
export const S = { sd: N0(), sn: N0(), pd: N0(), pn: N0(), lw: N0(), hg: N0(), t: { value: 0 }, kd: { value: 1.05 }, kn: { value: 1.25 }, gc: { value: new THREE.Vector2() }, gc2: { value: new THREE.Vector2() }, rip: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) }, sunV: { value: new THREE.Vector3(0, 1, 0) }, a2c: false };
const PLAN = `
#ifndef PLAN_
#define PLAN_
uniform sampler2D uPd,uPn; uniform float uKd,uKn,uT; uniform vec3 uDa; vec3 dc(vec3 t){return t*t*t*6.;} vec2 planUv(vec3 p){ return vec2(p.x+35.2,-p.z+37.2)/70.4; }
float lampS(vec3 p){ float d=mod(p.x,27.)-13.5; return exp(-(d*d/95.+(p.z-45.4)*(p.z-45.4)/58.))*step(abs(p.x),66.); }
void planLight(vec3 p,out vec3 a,out vec3 n){ vec2 q=planUv(p),e=step(vec2(.004),q)*step(q,vec2(.996)); float k=e.x*e.y; a=mix(vec3(.8),dc(texture2D(uPd,q).rgb),k); n=dc(texture2D(uPn,q).rgb)*k+vec3(1.,.77,.47)*lampS(p)*1.7; }
#endif`;
const WATER = `
uniform sampler2D uWat; uniform vec4 uRip[8];
vec2 waterN(vec2 p){ vec2 a=texture2D(uWat,p*.11+uT*vec2(.012,.019)).xy-.5,b=texture2D(uWat,p*.23-uT*vec2(.021,.009)+.37).xy-.5,c=texture2D(uWat,p*.61+uT*vec2(-.03,.034)).xy-.5; vec2 n=(a+b*.7+c*.35)*.30; for(int i=0;i<8;i++){ vec4 r=uRip[i]; if(r.w>0.){ vec2 d=p-r.xy; float l=length(d)+1e-4,g=uT-r.z,f=l-g*.85; n+=d/l*sin(f*15.)*exp(-f*f*10.)*exp(-g*.8)*r.w*.5; } } return n; }`;
const SOFT = `
float occ=clamp(dot(aD,vec3(.3333))/.8,0.,1.15); iblIrradiance=mix(aD*uKd*uDa*PI,iblIrradiance*occ,uMix); irradiance+=aN*uKn*uMix*PI; radiance*=mix(1.,min(occ,1.),.88);`;
const base0 = () => ({ uSd: S.sd, uSn: S.sn, uPd: S.pd, uPn: S.pn, uMix: U.mix, uT: S.t, uKd: S.kd, uKn: S.kn, uDa: U.da });
const sc = {};
export const lobbyMats = [];
export function siteMat(name, lm, lobby) {
  const key = name + (lm ? 'L' : 'P') + (lobby ? '@' : ''); if (sc[key]) return sc[key];
  if (name === 'lamp' || name === 'led' || name === 'poollight') { const m = new THREE.MeshBasicMaterial({ color: '#fff3dc' }); m.userData.lamp = name; siteLamps.push(m); return sc[key] = m; }
  const m = make(name), x = m.userData.x; if (name === 'lawn') m.color.setRGB(.95, 1.5, .62); if (/play|shaft|cush|canvas/.test(name)) m.side = THREE.DoubleSide; if (lobby) lobbyMats.push(m);
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, base0()); if (x.pool) Object.assign(s.uniforms, { uWat: { value: tex('wat_n') }, uCaus: { value: tex('caus') }, uRip: S.rip });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vSp; ${lm ? 'attribute vec2 lm; varying vec2 vLm;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
#ifdef USE_INSTANCING
vSp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
#else
vSp=(modelMatrix*vec4(transformed,1.)).xyz;
#endif
${lm ? 'vLm=lm;' : ''}`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSp; uniform float uMix; uniform sampler2D uSd,uSn; ${lm ? 'varying vec2 vLm;' : ''}${PLAN}${x.pool ? '\nuniform sampler2D uCaus;' + WATER : ''}`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nvec3 aD,aN; ${lm ? 'aD=dc(texture2D(uSd,vLm).rgb); aN=dc(texture2D(uSn,vLm).rgb);' : 'planLight(vSp,aD,aN);'} ${SOFT}`);
    if (x.planks) f = f.replace('#include <map_fragment>', `float pw=.145,pi_=vSp.x/pw,pf=fract(pi_),id=floor(pi_),fw=fwidth(pi_); vec2 pu=vMapUv+vec2(0.,fract(sin(id*12.98)*437.5)*3.); vec4 sampledDiffuseColor=texture2D(map,pu); diffuseColor*=sampledDiffuseColor; float ln=smoothstep(.035-fw,.035+fw,min(pf,1.-pf)); ln=mix(ln,.94,clamp(fw*2.2-.3,0.,1.)); float en=fract(-vSp.z/2.4+fract(sin(id*7.31)*91.7)); ln*=mix(1.,smoothstep(.0,.0022,min(en,1.-en)),1.-clamp(fw*3.,0.,1.)); diffuseColor.rgb*=(.84+.3*fract(sin(id*3.17)*713.1))*mix(.16,1.,ln);`);
    if (x.pool) f = f.replace('#include <map_fragment>', `float wy=(abs(vSp.x)<3.6&&vSp.z>16.&&vSp.z<22.)?.34:0.; float dep=max(0.,wy-vSp.y); vec2 mu=vMapUv; if(dep>.004&&cameraPosition.y>wy){ vec3 V_=vSp-cameraPosition; vec2 hit=cameraPosition.xz+V_.xz*((wy-cameraPosition.y)/V_.y); mu+=waterN(hit)*min(dep,1.2)*vec2(1.,-1.)*.34; } vec4 sampledDiffuseColor=texture2D(map,mu); diffuseColor*=sampledDiffuseColor;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
if(dep>.004){ vec2 cq=vSp.xz+vec2(.5,.75)*dep*.55; float ca=min(texture2D(uCaus,cq*.36+uT*vec2(.017,.011)).r,texture2D(uCaus,cq*.31-uT*vec2(.013,.018)+.43).r); ca=min(pow(ca,1.43)*4.5*2.1,3.2); float kk=clamp(dep*2.2,0.,1.); reflectedLight.directDiffuse*=mix(1.,.62+ca*.36,kk); reflectedLight.indirectDiffuse*=mix(1.,.86+ca*.1+uMix*ca*.24,kk); vec3 ab=exp(-vec3(.62,.11,.07)*dep*1.9); reflectedLight.directDiffuse*=ab; reflectedLight.indirectDiffuse*=ab; reflectedLight.directSpecular*=0.; reflectedLight.indirectSpecular*=0.; }`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'site' + key + JSON.stringify(x); return sc[key] = m;
}
export const siteLamps = [];
// models with their own picture: benches, stones, trunks
const so = {};
export function solidMat(t, bark) {
  const k = t + (bark ? 'b' : ''); if (so[k]) return so[k]; const m = new THREE.MeshStandardMaterial({ map: tex(t, 1), roughness: .86 }); if (/v_vase/.test(t)) m.roughness = .3; if (/bark1/.test(t)) m.color.setRGB(1.9, 1.8, 1.7); if (/bark0/.test(t)) m.color.setRGB(1.25, 1.2, 1.15);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, base0());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <project_vertex>', '#include <project_vertex>\nvSp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; uniform float uMix;' + PLAN).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nvec3 aD,aN; planLight(vSp,aD,aN); aD=mix(aD,vec3(.62),${bark ? 'smoothstep(.1,2.5,vSp.y)*.8' : 'smoothstep(.0,.8,vSp.y)*.35'}); aN*=${bark ? 'exp(-max(0.,vSp.y-1.)*.35)' : '1.'}; ${SOFT}`); };
  m.customProgramCacheKey = () => 'solid' + (bark ? 1 : 0); return so[k] = m;
}
// leaves: two sided cards that catch the light as one soft volume and move a little in the wind
const lc = {}, TINT = { v_shrb: [.72, 1.0, .5], v_herb: [.8, 1.05, .55], leaf0: [1.25, 1.3, .95], leaf1: [1.2, 1.2, .9], leafp: [.66, .70, .52], v_ursi: [1.7, 1.6, 1.5], v_gaza: [1.35, 1.35, 1.2], v_anth: [1.3, 1.35, 1.1], v_peri: [1.05, 1.1, 1.0], v_fern: [1.15, 1.25, .9] };
export function leafMat(t, kind) {
  if (lc[t]) return lc[t]; const m = new THREE.MeshStandardMaterial({ map: tex(t, 1), roughness: kind === 'plant' ? .62 : .7, side: THREE.DoubleSide, alphaTest: .4, envMapIntensity: 1 }); m.map.wrapS = m.map.wrapT = THREE.ClampToEdgeWrapping; if (kind === 'plant') m.map.wrapS = m.map.wrapT = THREE.RepeatWrapping; const c = TINT[t]; if (c) m.color.setRGB(...c); m.alphaToCoverage = S.a2c;
  const shade = { plant: 'mix(.42,1.,smoothstep(0.,.42,position.y))', tree: 'mix(.5,1.,smoothstep(.12,.42,length((position-vec3(0.,.58,0.))*vec3(1.,1.15,1.))))', palm: 'mix(.62,1.,smoothstep(.1,1.4,length(position.xz)))' }[kind], sway = { plant: 'position.y*.05', tree: 'smoothstep(.2,.9,position.y)*.011', palm: 'length(position.xz)*.022' }[kind];
  m.onBeforeCompile = s => { Object.assign(s.uniforms, base0(), { uSunV: S.sunV, uSw: U.sw });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp,vOr; varying float vSh; uniform float uT; uniform vec3 uSw;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvec3 o_=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vOr=o_; vSh=${shade}; float ph=uT*1.6+o_.x*.7+o_.z*.9; transformed+=vec3(sin(ph+position.y*3.),.25*sin(ph*1.7+position.x*4.),cos(ph*.83+position.x*3.))*${sway};`).replace('#include <project_vertex>', '#include <project_vertex>\nvSp=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;').replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0]=directionalShadowMatrix[0]*vec4(vSp+uSw*${kind === 'plant' ? '.16' : '.62'},1.);\n#endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp,vOr; varying float vSh; uniform float uMix; uniform vec3 uSunV;' + PLAN)
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ vec2 tz=vec2(textureSize(map,0)); vec2 dx=dFdx(vMapUv*tz),dy=dFdy(vMapUv*tz); float ml=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy)))); diffuseColor.a*=1.+ml*.22; }')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\nnormal=normalize(vNormal); normal=normalize(mix(normal,uSunV,${kind === 'plant' ? '.28' : '.22'})); nonPerturbedNormal=normal;`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nvec3 aD,aN; planLight(${kind === 'plant' ? 'vOr' : 'vSp'},aD,aN); ${kind === 'plant' ? 'aD=mix(aD,vec3(.8),.62);' : 'aD=mix(aD,vec3(.78),.72); aN*=exp(-max(0.,vSp.y-.8)*.42);'} ${SOFT}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nfloat bk=pow(max(0.,dot(normalize(-vViewPosition),uSunV)),3.); reflectedLight.directDiffuse*=vSh*(1.+bk*1.4); reflectedLight.indirectDiffuse*=vSh*vSh; reflectedLight.directSpecular*=.35*vSh; reflectedLight.indirectSpecular*=.45*vSh;`); };
  m.customProgramCacheKey = () => 'leaf' + kind; return lc[t] = m;
}
export function grassMat(R, inn) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, base0(), { uLw: S.lw, uHg: S.hg, uGd: { value: tex('grass_d', 1) }, uGc: inn ? S.gc2 : S.gc, uSunV: S.sunV });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 gr; uniform vec2 uGc; uniform sampler2D uLw,uHg,uGd; uniform float uT; varying vec3 vSp,vGc; varying float vH;')
      .replace('#include <begin_vertex>', `vec2 w_=uGc+mod(gr.xy-uGc,${(2 * R).toFixed(1)})-${R.toFixed(1)}; vec2 q_=vec2(w_.x+35.2,-w_.y+37.2)/70.4; float mk=textureLod(uLw,q_,0.).r; float dc_=distance(w_,cameraPosition.xz); float k_=step(.6,mk)*(1.-smoothstep(${(R * .62).toFixed(2)},${(R * .98).toFixed(2)},distance(w_,uGc)))*${inn ? `smoothstep(${(inn - 1.2).toFixed(1)},${inn.toFixed(1)},dc_)` : '1.'}; float a_=gr.z*6.283,ca=cos(a_),sa=sin(a_); vec3 b_=position; b_.xz=mat2(ca,sa,-sa,ca)*b_.xz; b_*=k_*(.72+.5*gr.w); vH=clamp(position.y/.05,0.,1.); b_.xz+=vec2(sin(uT*1.9+w_.x*.9+w_.y*.5),cos(uT*1.4+w_.y*.8))*b_.y*.16;
vec3 transformed=b_+vec3(w_.x,textureLod(uHg,q_,0.).r*.6-.008,w_.y); vGc=textureLod(uGd,vec2(w_.x,-w_.y)/3.2,2.).rgb*mix(vec3(.8,.86,.8),vec3(1.32,1.2,1.05),gr.w*gr.w); vSp=vec3(w_.x,0.,w_.y);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp,vGc; varying float vH; uniform float uMix; uniform vec3 uSunV;' + PLAN)
      .replace('#include <map_fragment>', 'diffuseColor.rgb=vGc*vec3(.95,1.5,.62)*mix(.55,1.62,vH);').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal); nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nvec3 aD,aN; planLight(vSp,aD,aN); ${SOFT}`).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse*=1.+.7*vH*pow(max(0.,dot(normalize(-vViewPosition),uSunV)),2.); reflectedLight.indirectSpecular*=.3; reflectedLight.directSpecular*=.3;'); };
  m.customProgramCacheKey = () => 'grass' + R; return m;
}
// surface of the water: clear from above, mirrors the surroundings at a low angle
export const waterMats = [];
export function waterMat(kind) {
  const m = new THREE.MeshStandardMaterial({ color: '#000000', roughness: .06, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uT: S.t, uMix: U.mix, uDa: U.da, uWat: { value: tex('wat_n') }, uRip: S.rip });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <project_vertex>', '#include <project_vertex>\nvSp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; uniform float uT,uMix; uniform vec3 uDa;' + WATER).replace('#include <normal_fragment_maps>', `vec2 wn=waterN(vSp.xz)*${kind === 'f' ? '1.6' : '1.'}; normal=normalize((viewMatrix*vec4(-wn.x*.42,1.,-wn.y*.42,0.)).xyz);`)
      .replace('#include <opaque_fragment>', 'float fr=.02+.98*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.); vec3 sp=reflectedLight.indirectSpecular*mix(1.1,.6,uMix)+min(reflectedLight.directSpecular*.3,vec3(2.2)); gl_FragColor=vec4(sp+vec3(.012,.05,.06)*(1.-uMix*.8)*mix(min(uDa.g+.12,1.),1.,uMix),clamp(fr*.92+.05,0.,1.));'); };
  m.customProgramCacheKey = () => 'water' + kind; waterMats.push(m); return m;
}
// streets: asphalt with painted lines, lamp light in the evening
const rc = {};
export function roadMat(kind) {
  if (rc[kind]) return rc[kind]; const m = new THREE.MeshStandardMaterial({ map: tex('asp_d', 1, 3), normalMap: tex('asp_n', 0, 3), roughness: .93, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -6 }); m.normalScale.set(.9, .9);
  const street = kind === 'street', W = street ? 4.15 : kind === 'highway' ? 5.55 : 4.85, gap = street ? 27 : 35;
  m.onBeforeCompile = s => { Object.assign(s.uniforms, base0());
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <project_vertex>', '#include <project_vertex>\nvSp=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSp; uniform float uMix; float pnt; float band(float x,float c,float w,float f){ return smoothstep(-f,f,w-abs(x-c))*min(1.,w/max(f*.9,1e-4)); }` + PLAN)
      .replace('#include <map_fragment>', `vec2 rp=vMapUv*3.; float la=rp.x,sa=rp.y; vec4 c0=texture2D(map,vMapUv),c1=texture2D(map,vMapUv*.137+.31),c2=texture2D(map,vMapUv.yx*.041+.13); vec3 ac=c0.rgb*mix(.72,1.38,clamp(c1.g/.13*.5,0.,1.))*mix(.8,1.25,clamp(c2.g/.13*.5,0.,1.))*1.15; ac*=1.-.13*${street ? 'exp(-pow(abs(abs(abs(la)-2.2)-.78)/.32,2.))' : 'exp(-pow(abs(abs(mod(la+1.8,3.6)-1.8)-.8)/.36,2.))'}; ac*=1.-.10*exp(-pow((${street ? 'abs(la)-2.2' : 'mod(la+1.8,3.6)-1.8'})/.4,2.));
float fl=fwidth(la)*.8+1e-4,fs=fwidth(sa)*.8+1e-4; float ln=band(abs(la),${W.toFixed(2)},.055,fl); ${street ? 'ln=max(ln,band(la,0.,.055,fl)*(1.-smoothstep(-fs,fs,abs(mod(sa,6.)-3.)-1.5))); float zs=sa+23.; float zb=(1.-smoothstep(-fs,fs,abs(zs)-1.6))*(1.-smoothstep(-fl,fl,abs(la)-4.0)); ln*=1.-(1.-smoothstep(3.2,3.6,abs(zs))); ln=max(ln,zb*smoothstep(-fl*2.,fl*2.,abs(fract(la/1.05)-.5)*1.05-.26)); ln=max(ln,(1.-smoothstep(-fs,fs,abs(zs-2.9)-.11))*step(la,0.)*step(-4.1,la)); ln=max(ln,(1.-smoothstep(-fs,fs,abs(zs+2.9)-.11))*step(0.,la)*step(la,4.1));' : `ln=max(ln,band(abs(la),${kind === 'highway' ? '1.8' : '0.'},.06,fl)*(1.-smoothstep(-fs,fs,abs(mod(sa,9.)-4.5)-1.5)));`}
ln*=clamp(.62+(c1.r+c0.r-.22)*2.1,.35,1.); pnt=ln; ac=mix(ac,vec3(.66,.65,.60),ln*.92); diffuseColor.rgb*=ac;`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nvec3 aD=vec3(.8),aN; float qs=mod(sa+${(gap / 2).toFixed(1)},${gap.toFixed(1)})-${(gap / 2).toFixed(1)}; float pl=exp(-(qs*qs/(2.*${street ? '46.' : '80.'})+pow(la+${street ? '2.4' : '2.'},2.)/(2.*${street ? '22.' : '40.'}))); aN=vec3(1.,.77,.47)*(pl*${street ? '2.3' : '2.1'}+.05); ${SOFT}`); };
  m.customProgramCacheKey = () => 'road' + kind; return rc[kind] = m;
}
export function vergeMat() {
  const m = new THREE.MeshStandardMaterial({ map: tex('soil_d', 1, 1), roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); m.map = m.map.clone(); m.map.repeat.set(.42, .42); m.color.setRGB(3.1, 3.5, 3.6);
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat lt=vMapUv.x/.42; float nz=texture2D(map,vMapUv*.31).g*3.; diffuseColor.a=1.-smoothstep(5.2,8.3,lt+nz-1.);'); }; m.customProgramCacheKey = () => 'verge'; return m;
}
export function kerbPaint() {   // yellow and black, half a metre each
  const m = new THREE.MeshStandardMaterial({ map: tex('plaster_d', 1, 2), roughness: .85 });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nfloat ks=vMapUv.x*2.; float kf=fwidth(ks); float kk=smoothstep(-kf,kf,abs(fract(ks/1.2)-.5)*1.2-.3); kk=mix(kk,.5,clamp(kf-.4,0.,1.)); diffuseColor.rgb*=mix(vec3(.05,.05,.052),vec3(.86,.56,.07),kk);'); }; m.customProgramCacheKey = () => 'kerbp'; return m;
}
export { PLAN, SOFT, base0 };
