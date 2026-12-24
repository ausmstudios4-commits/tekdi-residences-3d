// Materials. Outside: live sun and sky. Inside: light baked in Blender (day and evening), reflections of the room itself.
import * as THREE from 'three';

export const U = { mix: { value: 0 }, clip: { value: 1e4 }, spec: { value: 1 }, capOn: { value: 0 }, gain: { value: 1 }, wb: { value: new THREE.Vector3(1, 1, 1) } };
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
  hedge: ['#ffffff', 'hed_d', 1.1, .95, 0, 'hed_n', 1.3], asphalt: ['#ffffff', 'asp_d', 3, .92, 0, 'asp_n', 1.2], carglass: ['#0c1013', , 1, .04, .3], tail: ['#8a1410', , 1, .3],
};

let loader, base, aniso = 8; const cache = {};
export function init(manager, path, an) { loader = new THREE.TextureLoader(manager); base = path; aniso = an || 8; }
export function tex(name, srgb, rep = 1) {
  const k = name + rep; if (cache[k]) return cache[k];
  const t = loader.load(base + name + '.webp?v=12'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / rep, 1 / rep); return cache[k] = t;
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
    Object.assign(s.uniforms, { uDay: { value: set.day }, uNight: { value: set.night }, uMix: U.mix, uClip: U.clip, uSpec: U.spec, uCap: U.capOn, uGain: U.gain, uWb: U.wb, uEa: E.a, uEb: E.b, uEk: E.k, uEon: E.on, uLo: E.lo, uHi: E.hi, uAt: E.at, uMir: E.mir, uMirOn: E.mirOn, uMirM: E.mirM });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform mat4 uMirM; varying vec3 vWp; varying vec4 vMir;
${vertexLit ? 'attribute vec3 aDay,aNight; varying vec3 vDay,vNight;' : 'attribute vec2 lm; varying vec2 vLm;'}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\nvec4 wq=modelMatrix*vec4(transformed,1.); vWp=wq.xyz; vMir=uMirM*wq; ${vertexLit ? `vDay=aDay*aDay*aDay*${RANGE}.; vNight=aNight*aNight*aNight*${RANGE}.;` : 'vLm=lm;'}`);
    const L = vertexLit ? 'vDay' : 'dec(texture2D(uDay,vLm).rgb)', N = vertexLit ? 'vNight' : 'dec(texture2D(uNight,vLm).rgb)';
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uDay,uNight; uniform float uMix,uClip,uSpec,uCap,uGain; uniform vec3 uWb; ${vertexLit ? 'varying vec3 vDay,vNight;' : 'varying vec2 vLm;'}
vec3 dec(vec3 t){return t*t*t*${RANGE.toFixed(1)};}`).replace('#include <cube_uv_reflection_fragment>', '#include <cube_uv_reflection_fragment>' + ENV)
      .replace('#include <clipping_planes_fragment>', 'if(vWp.y>uClip) discard;')
      .replace('#include <lights_fragment_begin>', START + `
vec3 Lb; if(uMix<=.001) Lb=${L}*uWb*uGain; else if(uMix>=.999) Lb=${N}*vec3(1.,.985,1.02)*uGain*.44; else Lb=mix(${L}*uWb*uGain,${N}*vec3(1.,.985,1.02)*uGain*.44,uMix); Lb/=1.+max(0.,dot(Lb,vec3(.33))-1.)*.32; irradiance+=Lb*PI;`)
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
