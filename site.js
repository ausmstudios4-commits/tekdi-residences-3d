// The grounds: baked soft light on every surface, scanned plants near the visitor, pictures of them far away, grass, water.
import * as THREE from 'three';
import { U, S, tex, siteMat, leafMat, waterMat, solidMat } from './materials.js?v=17';

const HIDE = new THREE.Matrix4().makeScale(0, 0, 0), UP = new THREE.Vector3(0, 1, 0);
export async function buildSite(C) {   // C: helpers of the viewer
  const { scene, json, pack, image, geom, phone, sun, gl } = C, A = new THREE.Group(); A.name = 'grounds'; const half = phone || gl.capabilities.maxTextureSize < 4096 ? '_s' : '';
  const [J, sb, V, vb, wk, lw, hg, pd, pn, sd, sn, SP, spr] = await Promise.all([json('site.json'), pack('site', true), json('veg.json'), pack('veg', true), image('walk.png'), image('lawn.webp'), image('hgt.png'), image('plan_day.webp'), image('plan_night.webp'), image('site_day' + half + '.webp', 0, true), image('site_night' + half + '.webp', 0, true), json('sprites.json'), image('sprites.webp', 1)]);
  for (const t of [sd, sn]) t.anisotropy = 4; S.sd.value = sd; S.sn.value = sn; S.pd.value = pd; S.pn.value = pn; S.lw.value = lw; S.hg.value = hg;
  // ---------------------------------------------------------------- built parts
  const inner = [], water = [], glass = [];
  for (const p of J.parts) {
    const g = geom(sb, p, true); let m;
    if (p.m === 'lobbyglass') { m = new THREE.Mesh(g, C.exterior('lobbyglass')); m.renderOrder = 4; glass.push(m); }
    else if (p.m.startsWith('water')) { m = new THREE.Mesh(g, waterMat(p.m.slice(6))); m.renderOrder = 3; water.push(m); }
    else { const inn = p.m.endsWith('@'), n = inn ? p.m.slice(0, -1) : p.m; m = new THREE.Mesh(g, siteMat(n, !!p.lm, inn)); if (inn) inner.push(m); m.castShadow = !/lamp|led|poollight|lawn|soil|pathst|paving|tile2|deckp|rub|lobbyfl|rug/.test(n); m.receiveShadow = !/lamp|led|poollight/.test(n); }
    m.name = p.m; m.matrixAutoUpdate = false; A.add(m);
  }
  // sliding doors of the lobby
  const doors = [-1, 1].map(s => { const d = new THREE.Group(), g = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.5), C.exterior('lobbyglass')), f = siteMat('bronze', false, false); g.position.set(0, 1.32, 0); g.renderOrder = 4; d.add(g); for (const [x, y, w, h] of [[-.6, 1.32, .05, 2.54], [.6, 1.32, .05, 2.54], [0, .09, 1.2, .07], [0, 2.57, 1.2, .06]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .045), f); b.position.set(x, y, 0); d.add(b); } const h = new THREE.Mesh(new THREE.BoxGeometry(.03, .9, .1), siteMat('steel', false, false)); h.position.set(-s * .5, 1.2, 0); d.add(h); d.position.set(s * .615, 0, 8.97); d.userData.s = s; A.add(d); return d; });
  // ---------------------------------------------------------------- walking map
  const cv = document.createElement('canvas'); cv.width = J.grid[3]; cv.height = J.grid[4]; const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(wk.image, 0, 0); const px = cx.getImageData(0, 0, cv.width, cv.height).data, [gx, gy, cs, gw, gh] = J.grid, H = new Float32Array(gw * gh), free = new Uint8Array(gw * gh), high = new Uint8Array(gw * gh); for (let i = 0; i < gw * gh; i++) { H[i] = px[i * 4] * .02 - 2.5; free[i] = px[i * 4 + 1] < 128 ? 1 : 0; high[i] = px[i * 4 + 2] > 128 ? 1 : 0; } wk.dispose();
  const cell = (x, z) => { const i = Math.floor((x - gx) / cs), j = Math.floor((-z - gy) / cs); return i < 0 || j < 0 || i >= gw || j >= gh ? -1 : j * gw + i; };
  const map = { free: (x, z) => { const c = cell(x, z); return c >= 0 && free[c] === 1; }, height(x, z) { const u = (x - gx) / cs - .5, v = (-z - gy) / cs - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; if (i < 0 || j < 0 || i > gw - 2 || j > gh - 2) return 0; const k = j * gw + i, h = [H[k], H[k + 1], H[k + gw], H[k + gw + 1]], m = H[cell(x, z)]; for (let q = 0; q < 4; q++) if (h[q] < -2.4 || Math.abs(h[q] - m) > .3) h[q] = m; return (h[0] * (1 - a) + h[1] * a) * (1 - b) + (h[2] * (1 - a) + h[3] * a) * b; }, raw: (x, z) => { const c = cell(x, z); return c < 0 ? -9 : H[c]; } };
  // ---------------------------------------------------------------- plants: real ones close by, small pictures further away
  const G = {}, P = {}; for (const p of V) { G[p.name] = geom(vb, p, true); P[p.name] = p; }
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new THREE.Vector3(), P3 = new THREE.Vector3();
  const mat = (x, y, z, s, r) => M4.compose(P3.set(x, z, -y), Q.setFromAxisAngle(UP, r), S3.set(s, s, s)).clone();
  const kinds = {}; const alias = { bench: 'bench0', table: 'table0', cover: 'cover0', vase: 'vase0', pach: 'pach0' };
  for (const [k, x, y, z, s, r] of J.inst) { const n = alias[k] || k; if (!G[n]) continue; (kinds[n] ||= []).push({ x, y, z, s, r, m: mat(x, y, z, s, r) }); }
  for (const [k, x, y, a] of J.cars) if (k === 'cover') (kinds.cover0 ||= []).push({ x, y, z: .05, s: 1, r: a * Math.PI / 180 + Math.PI / 2, m: mat(x, y, .05, 1, a * Math.PI / 180 + Math.PI / 2) });
  const near = [], casters = new THREE.Group(); casters.visible = false; A.add(casters); const far = [];
  const inst = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, Math.max(1, n)); q.frustumCulled = false; q.matrixAutoUpdate = false; q.receiveShadow = true; return q; };
  for (const [n, L] of Object.entries(kinds)) {
    const solid = !P[n].leaf, m = solid ? solidMat(P[n].tex) : leafMat(P[n].tex, 'plant'), q = inst(G[n], m, L.length); A.add(q); if (solid && !/rock|boul/.test(n)) { L.forEach((o, i) => q.setMatrixAt(i, o.m)); q.castShadow = true; continue; }
    near.push({ q, L, R: phone ? 12 : /pach|rock|boul/.test(n) ? 28 : /shrb|fern/.test(n) ? 23 : 18, n }); if (!phone || /shrb|pach/.test(n)) { const c = inst(G[n], m, L.length); L.forEach((o, i) => c.setMatrixAt(i, o.m)); c.castShadow = true; c.receiveShadow = false; casters.add(c); }
    const at = SP.at[n]; if (at) for (const o of L) far.push({ o, at });
  }
  // ---------------------------------------------------------------- trees and palms
  const T = [[], [], [], []]; for (const t of J.trees) { const [k, x, y, h, r] = t, z = t[5] ?? Math.max(0, map.raw(x, -y)) * (k < 2 ? 1 : 0) + (k < 2 ? 0 : .1); T[k].push({ x, y, z, s: h, r, m: mat(x, y, z, h, r), k }); }
  const treeNear = [];
  [0, 1].forEach(k => { for (const a of ['trunk', 'branch', 'leaf']) { const n = `tree${k}_${a}`, m = a === 'leaf' ? leafMat(P[n].tex, 'tree') : solidMat(P[n].tex, true), q = inst(G[n], m, T[k].length); A.add(q); treeNear.push({ q, L: T[k], R: phone ? 17 : a === 'branch' ? 26 : 36 }); if (!phone || a === 'leaf') { const c = inst(G[n], m, T[k].length); T[k].forEach((o, i) => c.setMatrixAt(i, o.m)); c.castShadow = true; casters.add(c); } } });
  [2, 3].forEach(k => { for (const a of ['trunk', 'shaft', 'leaf']) { const n = ['palmA_', 'palmB_'][k - 2] + a, m = a === 'leaf' ? leafMat(P[n].tex, 'palm') : a === 'shaft' ? siteMat('shaft', false, false) : solidMat(P[n].tex, true), q = inst(G[n], m, T[k].length); T[k].forEach((o, i) => q.setMatrixAt(i, o.m)); q.castShadow = true; A.add(q); } });
  // far pictures: plants
  const fg = new THREE.PlaneGeometry(1, 1), fa = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, far.length) * 4), 4), fc = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, far.length) * 2), 2); fa.setUsage(THREE.DynamicDrawUsage); fc.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('at', fa); fg.setAttribute('ce', fc);
  const farM = new THREE.InstancedMesh(fg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: spr }, m: U.mix, tr: U.tr, pd: S.pd, pn: S.pn, fc: { value: scene.fog.color }, grid: { value: new THREE.Vector2(SP.cols, SP.rows) } },
    vertexShader: 'attribute vec4 at; attribute vec2 ce; uniform vec2 grid; varying vec2 u,pq; varying float hy,d; void main(){ vec3 f=normalize(cameraPosition-at.xyz); vec3 r=normalize(vec3(f.z,0.,-f.x)); vec3 w=normalize(mix(vec3(0.,1.,0.),cross(f,r),smoothstep(.55,.95,f.y))); u=(ce+vec2(position.x+.5,.5-position.y))/grid; hy=position.y+.5; pq=vec2(at.x+35.2,-at.z+37.2)/70.4; vec3 p=at.xyz+(r*position.x+w*position.y)*at.w; vec4 e=viewMatrix*vec4(p,1.); d=-e.z; gl_Position=projectionMatrix*e; }',
    fragmentShader: `uniform sampler2D t,pd,pn; uniform float m; uniform vec3 fc,tr; varying vec2 u,pq; varying float hy,d; vec3 dec(vec3 c){return c*c*c*6.;} void main(){ vec4 c=texture2D(t,u); if(c.a<.4) discard; float ao=mix(.8,clamp(dot(dec(texture2D(pd,pq).rgb),vec3(.3333)),.1,1.),.4); vec3 nt=dec(texture2D(pn,pq).rgb); vec3 b=c.rgb*vec3(1.05,1.12,.86)*(.45+.75*hy); b=b*(tr*.8*mix(.35+1.15*ao,1.15,m)+nt*1.1*m); gl_FragColor=vec4(mix(b,fc,smoothstep(300.,9000.,d)),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), Math.max(1, far.length)); farM.frustumCulled = false; farM.name = 'far plants'; for (let i = 0; i < far.length; i++) farM.setMatrixAt(i, new THREE.Matrix4()); A.add(farM);
  // ---------------------------------------------------------------- grass around the visitor
  const grass = []; if (!phone || true) for (const [R, n, h, w, bl] of phone ? [[5, 7000, .062, .009, 4]] : [[5.5, 19000, .068, .0078, 6], [16, 40000, .07, .017, 5]]) {
    let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pos = [], idx = [], cen = []; for (let b = 0; b < bl; b++) { const a = rnd() * 6.283, r = rnd() * .055, x = Math.cos(a * 3.1) * r, z = Math.sin(a * 3.1) * r, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2, le = (.6 + rnd() * .7) * h, bx = Math.cos(a + 1.57) * le * (.25 + rnd() * .5), bz = Math.sin(a + 1.57) * le * (.25 + rnd() * .5), k = pos.length / 3; if (R > 6) { pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + bx, le, z + bz); idx.push(k, k + 1, k + 2); continue; } pos.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x + bx * .4 - dx * .7, le * .6, z + bz * .4 - dz * .7, x + bx * .4 + dx * .7, le * .6, z + bz * .4 + dz * .7, x + bx, le, z + bz); idx.push(k, k + 1, k + 3, k, k + 3, k + 2, k + 2, k + 3, k + 4); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(idx); const o = new Float32Array(n * 4); for (let i = 0; i < n; i++) o.set([rnd() * R * 2, rnd() * R * 2, rnd(), rnd()], i * 4); g.setAttribute('gr', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, C.grassMat(R, R < 6 ? 0 : 5.2)); m.frustumCulled = false; m.receiveShadow = true; m.name = 'grass'; A.add(m); grass.push(m);
  }
  // fountain: drops on their way down from the bowl
  const nd = phone ? 160 : 420, dg = new THREE.InstancedBufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); dg.setIndex([0, 1, 2, 0, 2, 3]); { const a = new Float32Array(nd * 4); for (let i = 0; i < nd; i++) a.set([Math.random(), Math.random(), Math.random(), i % 5 < 2 ? 0 : 1], i * 4); dg.setAttribute('k', new THREE.InstancedBufferAttribute(a, 4)); dg.instanceCount = nd; }
  const drops = new THREE.Mesh(dg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: S.t, m: U.mix }, vertexShader: `attribute vec4 k; uniform float t; varying float a; varying vec2 u; void main(){ float g=6.283*k.x, T=k.w<.5?.62:.52, q=fract(t/T*(.9+.2*k.z)+k.y), s=q*T; vec3 o=vec3(0.,0.,18.9), dir=vec3(cos(g),0.,sin(g)); vec3 p=k.w<.5?o+vec3(0.,1.62,0.)+dir*(.3+.75*s*(.8+.4*k.z))+vec3(0.,1.35*s-4.9*s*s,0.):o+vec3(0.,1.06,0.)+dir*(1.0+.55*s*(.8+.4*k.z))+vec3(0.,.1*s-4.9*s*s,0.); float vy=(k.w<.5?1.35:.1)-9.8*s; p.y=max(p.y,.34); a=(1.-smoothstep(.85,1.,q))*smoothstep(0.,.06,q); vec4 e=viewMatrix*vec4(p,1.); u=position.xy; e.xy+=vec2(position.x*.011,(position.y-.5)*clamp(abs(vy)*.028,.02,.11)); gl_Position=projectionMatrix*e; }`, fragmentShader: `uniform float m; varying float a; varying vec2 u; void main(){ float s=1.-abs(u.x)*2.; gl_FragColor=vec4(mix(vec3(.95,.98,1.),vec3(.55,.62,.72),m),a*s*.55);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); drops.frustumCulled = false; drops.renderOrder = 5; A.add(drops);
  scene.add(A);
  // ---------------------------------------------------------------- choose what is drawn in full, whenever the visitor has moved on
  const last = new THREE.Vector3(1e9, 0, 0), foc = new THREE.Vector3(), dir = new THREE.Vector3(); const trees = T[0].concat(T[1]); for (const t of trees) t.near = false;
  function sort(cam, force) {
    foc.copy(cam.position); if (!force && last.distanceToSquared(foc) < 1.2) return false; last.copy(foc); const high = foc.y > 24; let nf = 0; const X = foc.x, Z = foc.z;
    for (const s of near) { let c = 0; const r2 = s.R * s.R; for (const o of s.L) { const dx = o.x - X, dz = -o.y - Z; o.near = !high && dx * dx + dz * dz + foc.y * foc.y * .5 < r2; if (o.near) s.q.setMatrixAt(c++, o.m); } s.q.count = c; s.q.visible = c > 0; s.q.instanceMatrix.needsUpdate = true; }
    for (const { o, at } of far) if (!o.near) { fa.setXYZW(nf, o.x, o.z + at[3] * o.s, -o.y, at[2] * o.s); fc.setXY(nf, at[0], at[1]); nf++; } farM.count = nf; fa.needsUpdate = fc.needsUpdate = true;
    for (const s of treeNear) { let c = 0; for (const o of s.L) { const d = Math.hypot(o.x - X, -o.y - Z, foc.y * .6); o['n' + s.R] = d < s.R; if (d < s.R) s.q.setMatrixAt(c++, o.m); } s.q.count = c; s.q.visible = c > 0; s.q.instanceMatrix.needsUpdate = true; }
    const R = phone ? 17 : 36; C.farTrees?.(trees.map(o => o['n' + R])); return true;
  }
  function update(cam, t, eye) { S.t.value = t; sort(cam); const on = eye && cam.position.y < 9; for (const g of grass) g.visible = on; if (on) { cam.getWorldDirection(dir); S.gc.value.set(cam.position.x + dir.x * 3.4, cam.position.z + dir.z * 3.4); S.gc2.value.set(cam.position.x + dir.x * 11, cam.position.z + dir.z * 11); } }
  const tall = (x, z) => { const c = cell(x, z); return c >= 0 && high[c] === 1; }, inPool = (x, z) => x > 24.1 && x < 29.7 && z > -3.1 && z < 12.1 || Math.hypot(x - 26.9, z - 14.95) < 2.02;
  return { J, tall, inPool, group: A, map, water, inner, casters, trees, sort, update, doors, glass, grass, near, treeNear, farM, drops };
}
