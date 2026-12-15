// 인형에 다는 것들 (화면용): 볼체인 / 스웨이드 끈 고리 / 키링 + 흔들리는 종이 택, 엉덩이 쪽 천 라벨
// 끈·사슬은 점 여러 개를 잇는 흉내 물리(Verlet)로 처지고 인형 위에 걸쳐짐 — cannon 물체는 안 씀(가벼움).
// 집게 갈래 끝이 끈 밑으로 들어가거나 링을 꿰면 '걸림'(hookTest) → index.html 이 갈래 끝과 인형을 끈 제약으로 이음.
// 브랜드 '쿵쿵공룡'은 이 게임에서 지어낸 이름
import * as THREE from 'three';
import { canvasTex } from './arcade.js';

const SIGN = '"Black Han Sans", "Do Hyeon", sans-serif';
export const STRAP_TYPES = ['ball', 'cord', 'key'];
//  n: 점 수, len: 끈 길이(고리면 둘레), r: 굵기(충돌), loop: 양 끝이 인형에 붙은 고리인지,
//  stiff: 둥근 고리 모양으로 돌아가려는 힘(스텝마다 비율), lean: 고리가 옆으로 눕는 최대 각도(rad)
//  스웨이드 끈은 빳빳해서 고리가 서 있고(구멍이 열림), 볼체인은 흐물흐물 처짐
const SPEC = {
  ball: { n: 26, len: .17, r: .003, loop: true, stiff: .1, lean: 1.2 },    // 볼체인 (둘레 17cm) 흐물흐물
  cord: { n: 22, len: .24, r: .0035, loop: true, stiff: .3, lean: .75 },   // 스웨이드 끈 고리 (둘레 24cm) 조금 빳빳
  key: { n: 5, len: .045, r: .003, loop: false },                           // 키링: 작은 사슬 4.5cm + 끝에 열고 닫는 링
};
export const KEY_R = .021;                            // 키링 링 반지름 (갈래 끝 공 3.4cm가 지나갈 만큼)
const LEG_A = .45;                                    // 고리 두 다리가 솔기에서 벌어져 나오는 각도 (rad)
const HOLE_MIN_AREA = .0012, HOLE_MARGIN = .003;      // 갈래 끝이 지나갈 만큼 고리 구멍이 열려 있어야 걸림

// ---- 재질·모양 (모두 같이 씀)
const chrome = new THREE.MeshStandardMaterial({ color: 0xe4e7ee, metalness: 1, roughness: .16 });
const suede = new THREE.MeshStandardMaterial({ color: 0x8a5634, roughness: .95 });
const beadGeo = new THREE.SphereGeometry(SPEC.ball.r * .95, 8, 6);
const cordGeo = new THREE.CylinderGeometry(SPEC.cord.r, SPEC.cord.r, 1, 7).rotateX(Math.PI / 2);   // +z 방향 길이 1
const cordJointGeo = new THREE.SphereGeometry(SPEC.cord.r, 7, 5);
const linkGeo = new THREE.TorusGeometry(.0055, .0013, 5, 12).scale(1, 1.5, 1);     // 길쭉한 사슬 고리
const keyRingGeo = new THREE.TorusGeometry(KEY_R, .0028, 8, 36);
const gateGeo = new THREE.CylinderGeometry(.0034, .0034, .012, 8);
const tubeGeo = new THREE.CylinderGeometry(.0028, .0028, .011, 8);                 // 볼체인 이음쇠
const swivelGeo = new THREE.CylinderGeometry(.0035, .0028, .012, 8);

// ---- 종이 택 (앞면: 로고, 뒷면: 바코드 느낌)
let cardMats = null;
function cardMaterials() {
  if (cardMats) return cardMats;
  const front = canvasTex(128, 160, (g, w, h) => {
    g.fillStyle = '#fff6e8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff5fa2'; g.fillRect(0, 0, w, 44);
    g.fillStyle = '#fff6e8'; g.beginPath(); g.arc(w / 2, 18, 7, 0, 7); g.fill();
    g.strokeStyle = '#d23d80'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#3a2a4a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `40px ${SIGN}`; g.fillText('쿵쿵', w / 2, 76); g.fillText('공룡', w / 2, 114);
    g.font = '13px sans-serif'; g.fillStyle = '#ff5fa2'; g.fillText('♥ KUNGKUNG DINO ♥', w / 2, 146);
  });
  const back = canvasTex(128, 160, (g, w, h) => {
    g.fillStyle = '#fff6e8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff6e8'; g.beginPath(); g.arc(w / 2, 18, 7, 0, 7); g.fill();
    g.strokeStyle = '#c9b9a6'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#3a2a4a'; g.font = '12px sans-serif'; g.textAlign = 'center';
    g.fillText('3세 이상 · 세탁 가능', w / 2, 52);
    for (let x = 22; x < w - 22; x += 3) { const bw = Math.random() < .4 ? 2 : 1; g.fillRect(x, 70, bw, 50); }
    g.fillText('0 12345 67890', w / 2, 138);
  });
  const m = map => new THREE.MeshStandardMaterial({ map, roughness: .8 });
  return (cardMats = [m(front), m(back)]);
}
const CARD_W = .03, CARD_H = .038;
const cardGeo = new THREE.PlaneGeometry(CARD_W, CARD_H).translate(0, -CARD_H / 2, 0);   // 위쪽 가운데(구멍)가 원점

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3();
const _C = new THREE.Vector3(), _M = new THREE.Vector3(), _U = new THREE.Vector3(), _V = new THREE.Vector3(), _X = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _up = new THREE.Vector3(0, 1, 0);
// a→b 를 잇는 길이 len 의 막대(+z 방향 모양)를 놓는 행렬
function segMatrix(a, b, out) {
  _v.subVectors(b, a); const l = _v.length() || 1e-4; _v.multiplyScalar(1 / l);
  _q.setFromUnitVectors(_z, _v); _w.addVectors(a, b).multiplyScalar(.5); _s.set(1, 1, l);
  return out.compose(_w, _q, _s);
}

// ---- 끈 하나 만들기. bounds: 기계 안쪽 경계와 배출구(바닥 없음)
export function makeStrap(scene, type, withCard, bounds) {
  const S = SPEC[type], n = S.n, seg = S.len / (n - 1);
  const P = Array.from({ length: n }, () => new THREE.Vector3()), Q = Array.from({ length: n }, () => new THREE.Vector3());
  const root = new THREE.Group(); scene.add(root);
  let beads = null, cyl = null, joints = null, links = null, tube = null, ring = null, swivel = null, nBeads = 0;
  if (type === 'ball') {
    nBeads = Math.floor(S.len / .0064);
    beads = new THREE.InstancedMesh(beadGeo, chrome, nBeads); beads.frustumCulled = false; root.add(beads);
    tube = new THREE.Mesh(tubeGeo, chrome); root.add(tube);
  } else if (type === 'cord') {
    cyl = new THREE.InstancedMesh(cordGeo, suede, n - 1); cyl.frustumCulled = false; cyl.castShadow = true; root.add(cyl);
    joints = new THREE.InstancedMesh(cordJointGeo, suede, n); joints.frustumCulled = false; root.add(joints);
  } else {
    links = new THREE.InstancedMesh(linkGeo, chrome, n - 2); links.frustumCulled = false; root.add(links);
    swivel = new THREE.Mesh(swivelGeo, chrome); root.add(swivel);
    ring = new THREE.Group(); const t = new THREE.Mesh(keyRingGeo, chrome); t.castShadow = true; ring.add(t);
    const gate = new THREE.Mesh(gateGeo, chrome); gate.position.set(KEY_R * .97, 0, 0); ring.add(gate);   // 링 여닫이 부분
    root.add(ring);
  }
  // 종이 택: 꿰맨 자리에 매달려 흔들림
  let card = null; const B = new THREE.Vector3(), Bp = new THREE.Vector3(); let cardInit = false;
  if (withCard) {
    const [mf, mb] = cardMaterials(); card = new THREE.Group();
    const f = new THREE.Mesh(cardGeo, mf), b = new THREE.Mesh(cardGeo, mb); b.rotation.y = Math.PI; f.position.z = .0006; b.position.z = -.0006; f.castShadow = true;
    card.add(f, b); root.add(card);
  }
  let pin = -1, inited = false;
  const ringN = new THREE.Vector3(1, 0, 0), ringC = new THREE.Vector3(), keyPin = new THREE.Vector3(), lastTip = new THREE.Vector3();
  const rotX90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), rotY90 = new THREE.Quaternion().setFromAxisAngle(_up, Math.PI / 2);
  // 고리: 두 다리가 솔기(A)에서 인형 바깥(N) 쪽으로 조금 벌어져 나옴. side = 고리 면 방향(고리가 돌아가면 따라감)
  const side = new THREE.Vector3(), L1 = new THREE.Vector3(), L2 = new THREE.Vector3(), Nv = new THREE.Vector3(0, 1, 0), aimV = new THREE.Vector3();
  // 고리 원래 모양: 다리 두 점(간격 2·seg·sin LEG_A) 사이를 잇는 원호 (둘레 = len - 2seg) → 반지름 ringR, 벌어진 각 ringD
  let ringR = (S.len - 2 * seg) / (2 * Math.PI), ringD = 0;
  for (let k = 0; k < 8; k++) { ringD = Math.asin(Math.min(1, seg * Math.sin(LEG_A) / ringR)); ringR = (S.len - 2 * seg) / (2 * Math.PI - 2 * ringD); }
  const ringCos = new Float32Array(n), ringSin = new Float32Array(n);   // 점마다 원 위 각도 (미리 계산)
  for (let i = 1; i < n - 1; i++) { const th = ringD + (i - 1) / (n - 3) * (2 * Math.PI - 2 * ringD); ringCos[i] = Math.cos(th); ringSin[i] = Math.sin(th); }

  function reset(A, N) {        // 꿰맨 자리 위로 세운 모양에서 시작 (곧 처짐)
    if (N) Nv.set(N.x, N.y, N.z);
    if (S.loop) {
      const rc = S.len / (2 * Math.PI), ang = Math.random() * Math.PI;
      side.set(Math.cos(ang), 0, Math.sin(ang)); side.addScaledVector(Nv, -Nv.dot(side)).normalize();
      for (let i = 0; i < n; i++) { const t = i / (n - 1) * Math.PI * 2; P[i].copy(A).addScaledVector(side, Math.sin(t) * rc).addScaledVector(Nv, (1 - Math.cos(t)) * rc); }
    } else for (let i = 0; i < n; i++) P[i].copy(A).addScaledVector(Nv, i * seg);
    for (let i = 0; i < n; i++) Q[i].copy(P[i]);
    inited = true; cardInit = false;
  }
  // 한 스텝: 중력·관성 → (고리는 둥근 모양 쪽으로) → 길이 맞추기 → 인형(공)·갈래 끝·바닥·벽에 안 파고들게
  //  A: 꿰맨 자리, N: 그 자리의 바깥 방향(인형이 굴러도 따라 돔), tip: 걸렸을 때 그 갈래 끝
  function step(h, A, spheres, tip, N) {
    if (!isFinite(A.x + A.y + A.z)) return;
    if (N && isFinite(N.x + N.y + N.z)) Nv.set(N.x, N.y, N.z);
    if (!inited) reset(A);
    const g = 9.8 * h * h;
    for (let i = 0; i < n; i++) {
      const p = P[i], q = Q[i];
      const vx = (p.x - q.x) * .985, vy = (p.y - q.y) * .985, vz = (p.z - q.z) * .985;
      q.copy(p); p.x += vx; p.y += vy - g; p.z += vz;
    }
    let pinPt = null;
    if (pin >= 0 && tip) {
      if (type === 'key') {                          // 링이 갈래 끝에 걸쳐짐 → 사슬 끝은 링 반대쪽(갈래 끝에서 2R)
        _b.subVectors(A, tip); const l = _b.length(); _b.multiplyScalar(l > 1e-6 ? 1 / l : 0);
        keyPin.copy(tip).addScaledVector(_b, 2 * KEY_R); pinPt = keyPin; lastTip.copy(tip);
      } else pinPt = tip;
    }
    if (S.loop) {                                    // 다리 두 점: 솔기에서 N 쪽으로 ±LEG_A 벌어져 나옴
      _w.subVectors(P[3], P[n - 4]); _w.addScaledVector(Nv, -_w.dot(Nv));
      if (_w.lengthSq() > 1e-8) side.copy(_w).normalize();
      else { side.addScaledVector(Nv, -side.dot(Nv)); if (side.lengthSq() < 1e-6) side.set(Nv.y, -Nv.x, 0); side.normalize(); }
      const c = Math.cos(LEG_A) * seg, s = Math.sin(LEG_A) * seg;
      L1.copy(A).addScaledVector(Nv, c).addScaledVector(side, s); L2.copy(A).addScaledVector(Nv, c).addScaledVector(side, -s);
    }
    if (S.loop && S.stiff && pin < 0) {              // 둥근 고리 모양 쪽으로 당김 (눕는 각도는 lean 까지만)
      _a.addVectors(L1, L2).multiplyScalar(.5);
      _U.set(0, 0, 0); for (let i = 2; i < n - 2; i++) _U.add(P[i]);
      _U.multiplyScalar(1 / (n - 4)).sub(_a); _U.addScaledVector(side, -_U.dot(side));
      if (_U.lengthSq() < 1e-8) _U.copy(Nv); _U.normalize();
      const cl = _U.dot(Nv);
      if (cl < Math.cos(S.lean)) {
        _b.copy(_U).addScaledVector(Nv, -cl); if (_b.lengthSq() < 1e-8) _b.crossVectors(side, Nv); _b.normalize();
        _U.copy(Nv).multiplyScalar(Math.cos(S.lean)).addScaledVector(_b, Math.sin(S.lean));
      }
      _C.copy(_a).addScaledVector(_U, ringR * Math.cos(ringD));   // 원 중심
      for (let i = 2; i < n - 2; i++) {
        _X.copy(_C).addScaledVector(_U, -ringR * ringCos[i]).addScaledVector(side, ringR * ringSin[i]);
        P[i].lerp(_X, S.stiff);
      }
    }
    const fix = () => { P[0].copy(A); if (S.loop) { P[n - 1].copy(A); P[1].copy(L1); P[n - 2].copy(L2); } if (pinPt) P[pin].copy(pinPt); };
    const isFixed = i => i === 0 || (S.loop && (i === n - 1 || i === 1 || i === n - 2)) || (pinPt && i === pin);
    for (let it = 0; it < 10; it++) {
      fix();
      for (let i = 0; i < n - 1; i++) {
        const a = P[i], b = P[i + 1], fa = isFixed(i), fb = isFixed(i + 1);
        _v.subVectors(b, a); const d = _v.length(); if (d < 1e-7) continue;
        const k = (d - seg) / d;
        if (fa && fb) continue;
        if (fa) b.addScaledVector(_v, -k); else if (fb) a.addScaledVector(_v, k);
        else { a.addScaledVector(_v, k * .5); b.addScaledVector(_v, -k * .5); }
      }
    }
    fix();
    // 충돌 (점마다): 인형 공들, 바닥(배출구 위는 없음), 벽
    const r = S.r, bd = bounds;
    for (let i = 0; i < n; i++) {
      if (isFixed(i)) continue;
      const p = P[i]; let hit = false;
      for (let j = 0; j < spheres.length; j += 4) {
        const dx = p.x - spheres[j], dy = p.y - spheres[j + 1], dz = p.z - spheres[j + 2], rr = spheres[j + 3] + r, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < rr * rr && d2 > 1e-10) { const d = Math.sqrt(d2), k = rr / d; p.x = spheres[j] + dx * k; p.y = spheres[j + 1] + dy * k; p.z = spheres[j + 2] + dz * k; hit = true; }
      }
      const overHole = p.x < bd.hx1 && p.z > bd.hz0;
      if (!overHole && p.y < r && p.y > -.3) { p.y = r; hit = true; }
      if (p.x < bd.x0 + r) p.x = bd.x0 + r; if (p.x > bd.x1 - r) p.x = bd.x1 - r;
      if (p.z < bd.z0 + r) p.z = bd.z0 + r; if (p.z > bd.z1 - r) p.z = bd.z1 - r;
      if (hit) Q[i].lerp(p, .6);                    // 닿으면 미끄러지지 않게 (마찰)
    }
    for (let i = 0; i < n; i++) if (!isFinite(P[i].x + P[i].y + P[i].z)) { reset(A); break; }
    if (type === 'key') updateRingFrame();
  }
  // 키링 링: 사슬 끝에 매달려 사슬 방향으로 늘어짐 (걸렸으면 갈래 끝에 위쪽 안쪽이 걸쳐짐)
  function updateRingFrame() {
    const e = P[n - 1];
    if (pin === n - 1) { _v.subVectors(e, lastTip).normalize(); ringC.copy(lastTip).addScaledVector(_v, KEY_R); }   // 걸림: 갈래 끝 ~ 사슬 끝 사이
    else { _v.subVectors(e, P[n - 2]); if (_v.lengthSq() < 1e-10) _v.set(0, -1, 0); _v.normalize(); ringC.copy(e).addScaledVector(_v, KEY_R); }
    _w.copy(ringN).addScaledVector(_v, -ringN.dot(_v)); if (_w.lengthSq() < 1e-4) _w.set(0, 0, 1).addScaledVector(_v, -_v.z);
    ringN.copy(_w.normalize());
  }
  // 갈래 끝(tip)이 걸리는지: 고리는 지난 스텝(prev)→지금 사이에 고리 구멍(끈이 둘러싼 면)을 통과했을 때,
  //  키링은 링 구멍 근처를 지날 때. 걸린 점 번호(고리는 가운데 점 = 갈래에 걸쳐질 곳) 또는 -1
  function loopPlane() {        // 고리 중심 _C, 면 방향 _M(단위), 넓이 — Newell 방법
    const m = n - 1; _C.set(0, 0, 0); _M.set(0, 0, 0);
    for (let i = 0; i < m; i++) {
      const a = P[i], b = P[(i + 1) % m]; _C.add(a);
      _M.x += (a.y - b.y) * (a.z + b.z); _M.y += (a.z - b.z) * (a.x + b.x); _M.z += (a.x - b.x) * (a.y + b.y);
    }
    _C.multiplyScalar(1 / m); const l = _M.length(); if (l > 1e-12) _M.multiplyScalar(1 / l);
    return l / 2;
  }
  let why = '';                 // 시험용: 마지막 판정에서 안 걸린 이유
  function hookTest(tip, prev) {
    if (!S.loop) return tip.distanceTo(ringC) < KEY_R + .012 ? n - 1 : -1;
    why = 'prev'; if (!prev) return -1;
    why = 'area'; if (loopPlane() < HOLE_MIN_AREA) return -1;
    const s0 = (prev.x - _C.x) * _M.x + (prev.y - _C.y) * _M.y + (prev.z - _C.z) * _M.z;
    const s1 = (tip.x - _C.x) * _M.x + (tip.y - _C.y) * _M.y + (tip.z - _C.z) * _M.z;
    why = 'side'; if ((s0 > 0) === (s1 > 0) || s0 === s1) return -1;        // 면을 안 지남
    const t = s0 / (s0 - s1);
    _X.set(prev.x + (tip.x - prev.x) * t - _C.x, prev.y + (tip.y - prev.y) * t - _C.y, prev.z + (tip.z - prev.z) * t - _C.z);
    _U.subVectors(P[0], _C); _U.addScaledVector(_M, -_U.dot(_M)); if (_U.lengthSq() < 1e-10) return -1; _U.normalize();
    _V.crossVectors(_M, _U);
    const xu = _X.dot(_U), xv = _X.dot(_V), m = n - 1;
    let inside = false, dmin = 1;
    for (let i = 0; i < m; i++) {                    // 면에 펼친 다각형 안에 있는지 + 끈까지 거리
      _a.subVectors(P[i], _C); _b.subVectors(P[(i + 1) % m], _C);
      const au = _a.dot(_U), av = _a.dot(_V), bu = _b.dot(_U), bv = _b.dot(_V);
      if ((av > xv) !== (bv > xv) && xu < au + (xv - av) * (bu - au) / (bv - av)) inside = !inside;
      const eu = bu - au, ev = bv - av, e2 = eu * eu + ev * ev || 1e-12, k = Math.max(0, Math.min(1, ((xu - au) * eu + (xv - av) * ev) / e2));
      dmin = Math.min(dmin, Math.hypot(xu - au - eu * k, xv - av - ev * k));
    }
    if (inside && dmin > HOLE_MARGIN) return Math.floor(m / 2);
    why = (inside ? 'margin ' : 'out ') + (dmin * 100).toFixed(1) + ' dy' + (_X.y * 100).toFixed(1);   // 드물게만 (면을 지났을 때)
    return -1;
  }
  const hookLen = k => S.loop ? Math.min(k, n - 1 - k) * seg : S.len + 2 * KEY_R;
  function aim() {              // 노릴 곳: 고리는 구멍 가운데, 키링은 링 가운데
    if (!S.loop) return ringC;
    aimV.set(0, 0, 0); for (let i = 0; i < n - 1; i++) aimV.add(P[i]); return aimV.multiplyScalar(1 / (n - 1));
  }

  // 그리기
  function render(dt) {
    if (!inited) return;
    if (type === 'ball') {
      let acc = 0, si = 0, segi = 0;
      for (let b = 0; b < nBeads; b++) {
        const want = b * .0064;
        while (segi < n - 2 && acc + P[segi].distanceTo(P[segi + 1]) < want) { acc += P[segi].distanceTo(P[segi + 1]); segi++; }
        const L = P[segi].distanceTo(P[segi + 1]) || 1e-4, t = Math.min(1, (want - acc) / L);
        _a.lerpVectors(P[segi], P[segi + 1], t); _m.makeTranslation(_a.x, _a.y, _a.z); beads.setMatrixAt(b, _m); si++;
      }
      beads.instanceMatrix.needsUpdate = true;
      segMatrix(P[0], P[2], _m); _m.decompose(_w, _q, _s); tube.position.copy(_w); tube.quaternion.copy(_q).multiply(rotX90);
    } else if (type === 'cord') {
      for (let i = 0; i < n - 1; i++) cyl.setMatrixAt(i, segMatrix(P[i], P[i + 1], _m));
      for (let i = 0; i < n; i++) joints.setMatrixAt(i, _m.makeTranslation(P[i].x, P[i].y, P[i].z));
      cyl.instanceMatrix.needsUpdate = true; joints.instanceMatrix.needsUpdate = true;
    } else {
      for (let i = 0; i < n - 2; i++) {
        _a.copy(P[i]); _b.copy(P[i + 1]); _v.subVectors(_b, _a).normalize();
        _q.setFromUnitVectors(_up, _v); if (i % 2) _q.multiply(rotY90);   // 사슬은 번갈아 90°
        _w.addVectors(_a, _b).multiplyScalar(.5); _m.compose(_w, _q, _s.set(1, 1, 1)); links.setMatrixAt(i, _m);
      }
      links.instanceMatrix.needsUpdate = true;
      _v.subVectors(P[n - 1], P[n - 2]).normalize(); swivel.position.lerpVectors(P[n - 2], P[n - 1], .5); swivel.quaternion.setFromUnitVectors(_up, _v);
      // 링: 면이 (사슬 방향, ringN에 수직인 방향)을 품도록
      const dir = _a.subVectors(ringC, P[n - 1]).normalize();
      _b.crossVectors(dir, ringN).normalize();
      _m.makeBasis(_b, dir.clone().negate(), ringN); ring.quaternion.setFromRotationMatrix(_m); ring.position.copy(ringC);
    }
    if (card) {                                     // 꿰맨 자리에 매달린 종이 택 (흔들림)
      const Pv = P[0];
      if (!cardInit || dt <= 0) { B.copy(Pv); B.y -= CARD_H; Bp.copy(B); cardInit = true; }
      else {
        _v.subVectors(B, Bp).multiplyScalar(.94); Bp.copy(B); B.add(_v); B.y -= 9.8 * dt * dt;
        _v.subVectors(B, Pv).setLength(CARD_H); B.copy(Pv).add(_v);
      }
      const up = _a.subVectors(Pv, B).normalize(), nrm = _b.set(0, 0, 1).addScaledVector(up, -up.z).normalize(), side = _w.crossVectors(up, nrm);
      _m.makeBasis(side, up, nrm); card.quaternion.setFromRotationMatrix(_m); card.position.copy(Pv);
    }
  }
  return {
    type, pts: P, reset, step, hookTest, hookLen, aim, render,
    pin(k) { pin = k; }, unpin() { pin = -1; }, get pinned() { return pin; }, get why() { return why; },
    dispose() { scene.remove(root); beads?.dispose(); cyl?.dispose(); joints?.dispose(); links?.dispose(); },
  };
}

// ---- 천 라벨: 엉덩이 옆 솔기에 꿰맨 작은 라벨 (종류마다 붙일 자리를 한 번 찾아 둠)
let labelMat = null;
function labelMaterial() {
  if (labelMat) return labelMat;
  const map = canvasTex(64, 96, (g, w, h) => {
    g.fillStyle = '#fbfaf7'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff5fa2'; g.fillRect(0, h - 14, w, 14);
    g.fillStyle = '#3a2a4a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `17px ${SIGN}`; g.fillText('쿵쿵', w / 2, 24); g.fillText('공룡', w / 2, 44);
    g.font = '8px sans-serif'; g.fillText('POLYESTER 100%', w / 2, 64); g.fillText('○ △ ⊠', w / 2, 75);
    g.strokeStyle = 'rgba(0,0,0,.12)'; g.lineWidth = 1; for (let x = 0; x < w; x += 3) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }   // 천 결
  });
  return (labelMat = new THREE.MeshStandardMaterial({ map, roughness: .75, side: THREE.DoubleSide }));
}
const LBL_W = .024, LBL_H = .036;
const labelGeo = new THREE.PlaneGeometry(LBL_W, LBL_H).translate(0, -LBL_H / 2, 0);   // 위쪽 가장자리(바느질)가 원점
const anchorCache = new Map();
function labelAnchor(lv, geo) {
  if (anchorCache.has(lv)) return anchorCache.get(lv);
  geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(-.62, -.28, .73).normalize();
  const probe = new THREE.Mesh(geo, [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]);
  const rc = new THREE.Raycaster(c.clone().addScaledVector(dir, 2), dir.clone().negate());
  const hit = rc.intersectObject(probe, false).find(h => h.face && (h.face.materialIndex ?? 0) === 0) || rc.intersectObject(probe, false)[0];
  let a = null;
  if (hit) {
    const n = hit.face.normal.clone().normalize();
    const down = new THREE.Vector3(0, -1, 0).addScaledVector(n, n.y).normalize();   // 표면을 따라 아래쪽
    if (down.lengthSq() < .5) down.set(-1, 0, 0);
    const hingeX = new THREE.Vector3().crossVectors(down.clone().negate(), n).normalize();
    const m = new THREE.Matrix4().makeBasis(hingeX, down.clone().negate(), n);
    const q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -.5));   // 아래쪽이 살짝 들림 (표면 밖으로)
    a = { pos: hit.point.clone().addScaledVector(n, .002), q };
  }
  anchorCache.set(lv, a);
  return a;
}
// 인형 메시에 라벨을 붙임 (메시 크기 배율 s 와 상관없이 같은 크기)
export function addSewnLabel(mesh, lv, s) {
  const a = labelAnchor(lv, mesh.geometry); if (!a) return null;
  const lab = new THREE.Mesh(labelGeo, labelMaterial());
  lab.position.copy(a.pos); lab.quaternion.copy(a.q); lab.scale.setScalar(1 / s);
  mesh.add(lab); return lab;
}
