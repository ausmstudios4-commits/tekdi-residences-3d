// Materials. Exterior uses live sun + sky. Interiors use light baked in Blender (day and evening maps).
import * as THREE from 'three';

export const U = { mix: { value: 0 }, clip: { value: 1e4 }, spec: { value: 1 }, capOn: { value: 0 }, gain: { value: 1 } };
export const RANGE = 6;               // baked light = (texel^3) * RANGE

// name: [colour, texture, metres per repeat, roughness, metalness, normal map, normal strength]
const D = {
  wall: ['#f1ede6', 'pla_d', 2, .9, 0, 'pla_n', .5], ceil: ['#f6f3ee', , 1, .95], tile: ['#ffffff', 'tile_d', 1.6, .16], oak: ['#ffffff', 'oak_d', 1.7, .42, 0, 'oak_n', .6],
  walnut: ['#ffffff', 'wal_d', 1.1, .42, 0, 'wal_n', .5], bathtile: ['#ffffff', 'bath_d', .6, .3], lam: ['#e6e1d8', , 1, .38], granite: ['#ffffff', 'gran_d', .5, .12],
  steel: ['#b9babb', , 1, .32, .6], brass: ['#c99a55', , 1, .3, .6], black: ['#17171a', , 1, .45], bronze: ['#4a4038', , 1, .5, .1], sofa: ['#b7ac9b', 'lin_d', .3, .95, 0, 'lin_n', 1.2],
  sofa2: ['#3c5352', 'lin_d', .3, .95, 0, 'lin_n', 1.2], linen: ['#efe9df', 'lin_d', .3, .95, 0, 'lin_n', .8], duvetA: ['#5f7672', 'lin_d', .3, .95, 0, 'lin_n', 1], duvetB: ['#b36544', 'lin_d', .3, .95, 0, 'lin_n', 1],
  duvetC: ['#4a6285', 'lin_d', .3, .95, 0, 'lin_n', 1], orange: ['#e2662a', 'lin_d', .3, .9, 0, 'lin_n', 1], rug: ['#ffffff', 'rug_d', .5, 1, 0, 'rug_n', 1], curtain: ['#e3d9c8', 'lin_d', .3, .95, 0, 'lin_n', .7],
  ceramic: ['#f7f6f3', , 1, .1], mirror: ['#dfe5e6', , 1, .3, .75], screen: ['#0b0c10', , 1, .08], bathwall: ['#e4ddd2', 'tile_d', 1.2, .2], marble: ['#ffffff', 'tile_d', 2.4, .14], accent: ['#7f897f', , 1, .45],
  deck: ['#ffffff', 'wood_d', .9, .6, 0, 'wal_n', .6], slab: ['#d9d3c9', 'pla_d', 2, .85, 0, 'pla_n', .6], art1: ['#ffffff', 'art1', 0, .8], art2: ['#ffffff', 'art2', 0, .8], book: ['#a7703f', , 1, .8], pot: ['#a1583a', , 1, .8], leaf: ['#4d7a35', , 1, .7],
  core: ['#d5cfc4', 'pla_d', 2, .9, 0, 'pla_n', .5], probe: ['#fff'],
  // exterior
  plaster: ['#efe9de', 'pla_d', 2.4, .88, 0, 'pla_n', .8], plaster2: ['#b06a48', 'pla_d', 2.4, .85, 0, 'pla_n', .9], charcoal: ['#4a4744', 'pla_d', 2.4, .8, 0, 'pla_n', .8], wood: ['#ffffff', 'wood_d', 1, .55, 0, 'wal_n', .5],
  deck2: ['#c9c0b4', 'pav_d', 2, .85, 0, 'pav_n', .6], solar: ['#14213f', , 1, .12, .3], grass: ['#ffffff', 'gra_d', 3.2, 1, 0, 'gra_n', 1], paving: ['#ffffff', 'pav_d', 2.6, .85, 0, 'pav_n', .8], paving2: ['#e4ddd2', 'pav_d', 2, .85, 0, 'pav_n', .8],
  tile2: ['#cfc8bd', 'pav_d', 2, .6, 0, 'pav_n', .4], water: ['#1f8c9c', , 9, .1, 0, 'wat_n', .1], deckout: ['#ffffff', 'wood_d', 1.4, .7, 0, 'wal_n', .6], pooltile: ['#d8d2c8', 'bath_d', .6, .4], playmat: ['#c98a5d', , 1, .95], playmat2: ['#4f7f79', , 1, .95],
  hedge: ['#ffffff', 'hed_d', 1.1, .95, 0, 'hed_n', 1.3], asphalt: ['#ffffff', 'asp_d', 4, .92, 0, 'asp_n', 1], carglass: ['#0c1013', , 1, .06, .2], tail: ['#8a1410', , 1, .3],
};
const INNER_FLAT = new Set(['linen']);

let loader, base; const cache = {};
export function init(manager, path) { loader = new THREE.TextureLoader(manager); base = path; }
export function tex(name, srgb, rep = 1) {
  const k = name + rep; if (cache[k]) return cache[k];
  const t = loader.load(base + name + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1 / rep, 1 / rep); return cache[k] = t;
}

const PROP = { modern_arm_chair_01_legs: 1, modern_arm_chair_01_pillow: 1, modern_coffee_table_01: 1 };
function make(name) {
  if (PROP[name]) return new THREE.MeshStandardMaterial({ map: tex('p_' + name + '_d', 1), normalMap: tex('p_' + name + '_n'), roughnessMap: tex('p_' + name + '_r'), roughness: 1, metalness: 0 });
  const [c, d, s = 1, r = .8, m = 0, n, ns = 1] = D[name] || ['#d8d2c8'];
  const o = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); o.name = name;
  if (d && s) o.map = tex(d, 1, s); else if (d) { o.userData.art = d; o.map = tex(d, 1, 1); }
  if (n) { o.normalMap = tex(n, 0, s); o.normalScale.set(ns, ns); }
  return o;
}

const ext = {};
export function exterior(name) {
  if (ext[name]) return ext[name];
  if (name === 'glass') return ext[name] = glass(.42, '#20303a', .5);
  if (name === 'lobbyglass') return ext[name] = glass(.3, '#2b3b40', .18);
  if (name === 'lamp') { const m = new THREE.MeshBasicMaterial({ color: '#fff3dc' }); m.userData.lamp = 1; return ext[name] = m; }
  const m = make(name);
  if (name === 'carpaint') { m.color.set('#ffffff'); m.roughness = .22; m.metalness = .35; }
  return ext[name] = m;
}

// reflective pane: adds the sky reflection on top of a slight tint
function glass(ref, tint, alpha) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(ref, ref, ref), metalness: 1, roughness: .03, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.); gl_FragColor=vec4(outgoingLight*(.55+1.6*fr),${alpha.toFixed(2)}+.4*fr);`); };
  return m;
}
export const innerGlass = (() => { let m; return () => m || (m = glass(.12, '', .05)); })();

// ---- baked interior ----
export function interior(name, set) {
  if (name === 'lamp') return new THREE.MeshBasicMaterial({ color: '#fff1d8' });
  const m = make(name); m.side = THREE.DoubleSide; m.envMapIntensity = 1;
  const cap = name === 'wall' || name === 'core' ? 'vec3(.062,.052,.046)' : 'diffuse*.32';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uDay: { value: set.day }, uNight: { value: set.night }, uMix: U.mix, uClip: U.clip, uSpec: U.spec, uCap: U.capOn, uGain: U.gain });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n#ifndef USE_UV1\nattribute vec2 uv1;\n#endif\nvarying vec2 vLm; varying float vWy;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvLm=uv1; vWy=(modelMatrix*vec4(transformed,1.)).y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uDay,uNight; uniform float uMix,uClip,uSpec,uCap,uGain; varying vec2 vLm; varying float vWy;
vec3 dec(vec3 t){return t*t*t*${RANGE.toFixed(1)};}`)
      .replace('#include <clipping_planes_fragment>', `if(vWy>uClip) discard;`)
      .replace('#include <lights_fragment_begin>', `
vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.);
vec3 iblIrradiance=vec3(0.); vec3 irradiance=vec3(0.); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);
vec3 Lb=mix(dec(texture2D(uDay,vLm).rgb)*vec3(.93,1.,1.1)*uGain,dec(texture2D(uNight,vLm).rgb)*vec3(1.,.98,.98)*(uGain*.6),uMix); Lb/=1.+max(0.,dot(Lb,vec3(.33))-1.1)*.55; irradiance+=Lb*PI;`)
      .replace('#include <lights_fragment_maps>', `
#ifdef USE_ENVMAP
float Lo=dot(Lb,vec3(.33)); radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*uSpec*clamp(.25+Lo*1.1,.0,1.);
#endif`)
      .replace('#include <opaque_fragment>', `if(uCap>.5&&!gl_FrontFacing) outgoingLight=${cap};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'in' + cap + set.id;
  return m;
}

// plants lit by a probe value stored per pot
export function plantMat(name, leaf) {
  const m = new THREE.MeshStandardMaterial({ map: tex('p_' + name + '_d', 1), normalMap: tex('p_' + name + '_n'), roughness: .75, alphaTest: leaf ? .45 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide }); return m;
}
export function probeLit(m, probe) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uPd: { value: probe.day }, uPn: { value: probe.night }, uMix: U.mix, uClip: U.clip, uGain: U.gain });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWy; varying vec3 vWn;').replace('#include <project_vertex>', '#include <project_vertex>\nvWy=(modelMatrix*vec4(transformed,1.)).y; vWn=normalize(mat3(modelMatrix)*objectNormal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uPd,uPn; uniform float uMix,uClip,uGain; varying float vWy; varying vec3 vWn;').replace('#include <clipping_planes_fragment>', 'if(vWy>uClip) discard;')
      .replace('#include <lights_fragment_begin>', 'vec3 geometryPosition=-vViewPosition; vec3 geometryNormal=normal; vec3 geometryViewDir=normalize(vViewPosition); vec3 geometryClearcoatNormal=vec3(0.); vec3 iblIrradiance=vec3(0.); vec3 irradiance=mix(uPd,uPn,uMix)*uGain*.8*PI*(.8+.45*vWn.y+.25*normal.x); vec3 radiance=vec3(0.); vec3 clearcoatRadiance=vec3(0.);').replace('#include <lights_fragment_maps>', '');
  };
  m.customProgramCacheKey = () => 'pr'; return m;
}
