// 봉제인형 모양: three.js 부품 묶음 → 계산용 부품 목록, 계산 결과 → 화면용 모양 (눈·입 단추 붙이기)
import * as THREE from 'three';
import { len2, len3, makeSdf, makeGrad, buildCloth } from './plushcore.js';

export const PLUSH_H = .0065;                     // 격자 간격 (작을수록 매끈하지만 느림)
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _m4 = new THREE.Matrix4(), _m3 = new THREE.Matrix3();

function makePrim(o) {
  o.matrixWorld.decompose(_p, _q, _s);
  const t = o.geometry.type;
  let kind, br, minR;
  if (t === 'SphereGeometry') { kind = 0; br = Math.max(_s.x, _s.y, _s.z); minR = Math.min(_s.x, _s.y, _s.z); }
  else if (t === 'ConeGeometry') { kind = 1; br = len2(_s.x, _s.y / 2); minR = _s.x * .7; }
  else if (t === 'CylinderGeometry') { kind = 2; br = len2(_s.x, _s.y / 2); minR = Math.min(_s.x, _s.y / 2); }
  else return null;
  _m3.setFromMatrix4(_m4.makeRotationFromQuaternion(_q.clone().invert()));
  const c = o.material.color;
  return { kind, px: _p.x, py: _p.y, pz: _p.z, m: [..._m3.elements], sx: _s.x, sy: _s.y, sz: _s.z, br,
    k: Math.min(.03, Math.max(.005, minR * .55)), col: [c.r, c.g, c.b], paint: !!o.material.userData.paint };
}
// 부품 묶음 → { prims(천 부품, 큰 것부터), paints(볼터치), attach(눈·입) }
export function plushParts(group) {
  group.updateMatrixWorld(true);
  const prims = [], paints = [], attach = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    if (o.material.userData.eye) { attach.push(o); return; }
    const P = makePrim(o);
    if (!P) attach.push(o); else (P.paint ? paints : prims).push(P);
  });
  prims.sort((a, b) => b.br - a.br);
  return { prims, paints, attach };
}
// 천(cloth: buildCloth 결과) + 눈·입 → BufferGeometry (그룹 0 = 천, 그룹 1 = 눈·입)
// 눈은 실제 인형의 안전눈처럼 표면에 반쯤 박힌 납작한 단추로 (작은 흰 반짝이는 자기 눈을 따라감)
export function finishPlush({ prims, attach }, cloth, scale = 1) {
  const sdf = makeSdf(prims), grad = makeGrad(sdf, .002);
  const wp = new THREE.Vector3(), ws = new THREE.Vector3();
  const info = attach.map(o => {
    o.getWorldPosition(wp); o.getWorldScale(ws);
    const tube = o.geometry.parameters && o.geometry.parameters.tube;
    const c = o.material.color;
    return { o, c: wp.toArray(), r: tube || Math.min(ws.x, ws.y, ws.z), white: c.r > .9 && c.g > .9 && c.b > .9 };
  });
  for (const a of info) if (!a.white) {
    const [x, y, z] = a.c, g = grad(x, y, z), d = sdf(x, y, z), sink = a.r * .35;
    a.T = { from: a.c, to: [x - g[0] * (d + sink), y - g[1] * (d + sink), z - g[2] * (d + sink)], g, f: .65 };
  }
  for (const a of info) if (a.white) {
    let best = null, bd = 1e9;
    for (const b of info) if (!b.white) { const dd = len3(a.c[0] - b.c[0], a.c[1] - b.c[1], a.c[2] - b.c[2]); if (dd < bd) { bd = dd; best = b; } }
    a.T = best ? best.T : { from: a.c, to: a.c, g: [0, 1, 0], f: 1 };
  }
  const nC = cloth.P.length / 3, extraV = [], extraN = [], extraC = [], extraI = [];
  const m3 = new THREE.Matrix3(), vv = new THREE.Vector3();
  for (const a of info) {
    const o = a.o, T = a.T, [gx, gy, gz] = T.g, g0 = o.geometry, Pa = g0.attributes.position, Na = g0.attributes.normal, c = o.material.color, base = nC + extraV.length / 3;
    m3.getNormalMatrix(o.matrixWorld);
    for (let q = 0; q < Pa.count; q++) {
      vv.fromBufferAttribute(Pa, q).applyMatrix4(o.matrixWorld);
      let ux = vv.x - T.from[0], uy = vv.y - T.from[1], uz = vv.z - T.from[2]; const al = (ux * gx + uy * gy + uz * gz) * (T.f - 1);
      extraV.push(T.to[0] + ux + gx * al, T.to[1] + uy + gy * al, T.to[2] + uz + gz * al);
      vv.fromBufferAttribute(Na, q).applyMatrix3(m3).normalize(); const an = (vv.x * gx + vv.y * gy + vv.z * gz) * (1 / T.f - 1);
      vv.set(vv.x + gx * an, vv.y + gy * an, vv.z + gz * an).normalize(); extraN.push(vv.x, vv.y, vv.z); extraC.push(c.r, c.g, c.b);
    }
    if (g0.index) for (let q = 0; q < g0.index.count; q++) extraI.push(g0.index.getX(q) + base); else for (let q = 0; q < Pa.count; q++) extraI.push(q + base);
  }
  const nV = nC + extraV.length / 3, pos = new Float32Array(nV * 3), nor = new Float32Array(nV * 3), col = new Float32Array(nV * 3);
  pos.set(cloth.P); pos.set(extraV, cloth.P.length); for (let k = 0; k < pos.length; k++) pos[k] *= scale;
  nor.set(cloth.N); nor.set(extraN, cloth.N.length); col.set(cloth.C); col.set(extraC, cloth.C.length);
  const nI = cloth.idx.length + extraI.length, index = nV > 65535 ? new Uint32Array(nI) : new Uint16Array(nI);
  index.set(cloth.idx); index.set(extraI, cloth.idx.length);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.addGroup(0, cloth.idx.length, 0); geo.addGroup(cloth.idx.length, extraI.length, 1);
  geo.computeBoundingSphere();
  return geo;
}
// 한 번에 (Worker 없이) 만들기
export function plushGeometry(group, { h = PLUSH_H, scale = 1 } = {}) {
  const parts = plushParts(group);
  return finishPlush(parts, buildCloth(parts.prims, parts.paints, h), scale);
}
