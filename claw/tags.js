// 인형에 다는 것들 (화면용): 볼체인 / 스웨이드 끈 고리 / 키링 + 흔들리는 종이 택, 엉덩이 쪽 천 라벨
// 끈·사슬은 점 여러 개를 잇는 흉내 물리(Verlet)로 처지고 인형 위에 걸쳐짐 — cannon 물체는 안 씀(가벼움).
// 집게 갈래 끝이 끈 밑으로 들어가거나 링을 꿰면 '걸림'(hookTest) → index.html 이 갈래 끝과 인형을 끈 제약으로 이음.
// 브랜드 '쿵쿵공룡'은 이 게임에서 지어낸 이름
import * as THREE from 'three';
import { canvasTex } from './arcade.js';

const SIGN = '"Black Han Sans", "Do Hyeon", sans-serif';
export const STRAP_TYPES = ['ball', 'cord', 'key'];
//  n: 점 수, len: 끈 길이(고리면 둘레), r: 굵기(충돌), loop: 양 끝이 인형에 붙은 고리인지
//  shape: 원래 모양(물방울 고리)으로 돌아가려는 세기(스텝마다 비율, 빳빳한 끈만), fold: 이보다 날카롭게는 안 접힘,
//  grav: 무게감(빳빳함에 견줘 가벼운 끈은 작게 → 덜 처짐)
const SPEC = {
  ball: { n: 26, len: .17, r: .003, loop: true, fold: .75 },                          // 볼체인 (둘레 17cm) 흐물흐물
  cord: { n: 22, len: .24, r: .0035, loop: true, fold: .8, shape: .1, grav: .5 },      // 스웨이드 끈 고리 (둘레 24cm) 조금 빳빳해서 서 있음
  key: { n: 5, len: .045, r: .003, loop: false },                                      // 키링: 작은 사슬 4.5cm + 끝에 열고 닫는 링
};
export const KEY_R = .021;                            // 키링 링 반지름 (갈래 끝 공 3.4cm가 지나갈 만큼)
const LEG_A = .7;                                     // 끈 고리 두 다리가 솔기에서 벌어져 나오는 각도 (rad)
const HOLE_MIN_AREA = .0012, HOLE_MARGIN = .003;      // 갈래 끝이 지나갈 만큼 고리 구멍이 열려 있어야 걸림
const ITERS = 8, DAMP = .985, FRICTION = .6;          // 한 스텝에 맞추는 횟수 / 공기 저항 / 닿은 점이 덜 미끄러지는 정도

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
//  흉내 물리(위치 기반): 점마다 중력·관성 → [길이 맞추기 → 덜 꺾이게 → 충돌]을 여러 번 → 마지막엔 길이부터
//  (줄은 늘어나지 않는 게 먼저: 인형 사이에 끼면 길게 늘어나는 대신 조금 파묻힘)
export function makeStrap(scene, type, withCard, bounds) {
  const S = SPEC[type], n = S.n, seg = S.len / (n - 1);
  const np = S.loop ? n : n + 1;                    // 키링: 사슬 끝 뒤에 '링 반대쪽 끝' 점 하나 더 (링 = 길이 2R 막대처럼)
  const P = Array.from({ length: np }, () => new THREE.Vector3()), Q = Array.from({ length: np }, () => new THREE.Vector3());
  const SL = new Float32Array(np - 1).fill(seg); if (!S.loop) SL[n - 1] = 2 * KEY_R;
  const fixedF = new Uint8Array(np), hitF = new Uint8Array(np);
  const m = n - 1, Rr = seg / (2 * Math.sin(Math.PI / m));
  // 빳빳한 끈 고리의 원래 모양 = 물방울: 솔기에서 곧은 다리 둘이 ±LEG_A 로 나와 둥근 호로 이어짐 (tx = 솔기 방향, ty = 바깥 방향)
  let tx = null, ty = null;
  if (S.shape) {
    tx = new Float32Array(n); ty = new Float32Array(n);
    const ta = Math.tan(LEG_A), turn = Math.PI + 2 * LEG_A, leg = S.len / (2 + ta * turn), rho = leg * ta, cy = leg * Math.cos(LEG_A) + rho * Math.sin(LEG_A);
    for (let i = 0; i < n; i++) {
      const s = i * seg;
      if (s <= leg) { tx[i] = s * Math.sin(LEG_A); ty[i] = s * Math.cos(LEG_A); }
      else if (s >= S.len - leg) { tx[i] = -(S.len - s) * Math.sin(LEG_A); ty[i] = (S.len - s) * Math.cos(LEG_A); }
      else { const th = -LEG_A + (s - leg) / rho; tx[i] = rho * Math.cos(th); ty[i] = cy + rho * Math.sin(th); }
    }
  }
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
  // 종이 택: 꿰맨 자리에 매달려 흔들리고 인형 겉에 얹힘
  let card = null; const B = new THREE.Vector3(), Bq = new THREE.Vector3(), cardN = new THREE.Vector3(0, 0, 1); let cardInit = false;
  if (withCard) {
    const [mf, mb] = cardMaterials(); card = new THREE.Group();
    const f = new THREE.Mesh(cardGeo, mf), b = new THREE.Mesh(cardGeo, mb); b.rotation.y = Math.PI; f.position.z = .0006; b.position.z = -.0006; f.castShadow = true;
    card.add(f, b); root.add(card);
  }
  let pin = -1, inited = false, calm = 0;
  const ringN = new THREE.Vector3(1, 0, 0), ringC = new THREE.Vector3();
  const rotX90 = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2), rotY90 = new THREE.Quaternion().setFromAxisAngle(_up, Math.PI / 2);
  // 고리 두 다리: 솔기(A)에서 인형 바깥(Nv) 쪽으로 ±LEG_A 벌어져 나옴. side = 솔기 방향(인형에 붙어 같이 돎)
  const side = new THREE.Vector3(1, 0, 0), L1 = new THREE.Vector3(), L2 = new THREE.Vector3(), Nv = new THREE.Vector3(0, 1, 0), aimV = new THREE.Vector3();

  function frame(N, Sd) {
    if (N && isFinite(N.x + N.y + N.z)) Nv.set(N.x, N.y, N.z).normalize();
    if (Sd && isFinite(Sd.x + Sd.y + Sd.z)) side.set(Sd.x, Sd.y, Sd.z);
    side.addScaledVector(Nv, -side.dot(Nv)); if (side.lengthSq() < 1e-6) side.set(Nv.y, -Nv.x, 0); side.normalize();
  }
  function reset(A, N, Sd) {    // 꿰맨 자리 위로 세운 모양에서 시작 (곧 처짐)
    frame(N, Sd);
    if (tx) for (let i = 0; i < n; i++) P[i].copy(A).addScaledVector(side, tx[i]).addScaledVector(Nv, ty[i]);
    else if (S.loop) for (let i = 0; i < n; i++) { const t = i / (n - 1) * Math.PI * 2; P[i].copy(A).addScaledVector(side, Math.sin(t) * Rr).addScaledVector(Nv, (1 - Math.cos(t)) * Rr); }
    else { let d = 0; for (let i = 0; i < np; i++) { P[i].copy(A).addScaledVector(Nv, d).addScaledVector(side, d * .3); d += SL[i] || 0; } }
    for (let i = 0; i < np; i++) Q[i].copy(P[i]);
    inited = true; cardInit = false; calm = 0;
  }
  // 두 점 사이 거리를 L 로 (k = 세기 0~1, lo = true 면 L 보다 가까울 때만 벌림)
  function link(i, j, L, k, lo) {
    const fa = fixedF[i], fb = fixedF[j]; if (fa && fb) return;
    const a = P[i], b = P[j], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 1e-7 || (lo && d >= L)) return;
    const c = (d - L) / d * k;
    if (fa) { b.x -= dx * c; b.y -= dy * c; b.z -= dz * c; }
    else if (fb) { a.x += dx * c; a.y += dy * c; a.z += dz * c; }
    else { const h = c * .5; a.x += dx * h; a.y += dy * h; a.z += dz * h; b.x -= dx * h; b.y -= dy * h; b.z -= dz * h; }
  }
  // 고정된 곳에서 줄을 따라 잰 길이보다 멀리는 못 감 (매달린 줄이 무게로 늘어나 보이는 걸 막음)
  const pathA = new Float32Array(np);               // 꿰맨 자리에서 줄을 따라 잰 길이 (고리는 가까운 쪽으로)
  { let d = 0; for (let i = 0; i < np; i++) { pathA[i] = d; d += SL[i] || 0; } if (S.loop) for (let i = 0; i < n; i++) pathA[i] = Math.min(i, n - 1 - i) * seg; }
  function clampTo(p, c, L) {
    const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, d2 = dx * dx + dy * dy + dz * dz;
    if (d2 > L * L) { const k = L / Math.sqrt(d2); p.x = c.x + dx * k; p.y = c.y + dy * k; p.z = c.z + dz * k; }
  }
  function reachLimit(A, pinPt) {
    for (let i = 1; i < np; i++) {
      if (fixedF[i]) continue;
      clampTo(P[i], A, pathA[i]);
      if (pinPt) { let d = 0; const a = Math.min(i, pin), b = Math.max(i, pin); for (let k = a; k < b; k++) d += SL[k]; clampTo(P[i], pinPt, d); }
    }
  }
  // 점 하나를 공들·바닥·벽 밖으로. 닿았으면 true (_hn 에 마지막으로 닿은 면 방향)
  const _hn = new THREE.Vector3();
  function pushOut(p, r, spheres) {
    let hit = false;
    for (let j = 0; j < spheres.length; j += 4) {
      const dx = p.x - spheres[j], dy = p.y - spheres[j + 1], dz = p.z - spheres[j + 2], rr = spheres[j + 3] + r, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < rr * rr && d2 > 1e-10) { const d = Math.sqrt(d2), k = rr / d; p.x = spheres[j] + dx * k; p.y = spheres[j + 1] + dy * k; p.z = spheres[j + 2] + dz * k; _hn.set(dx / d, dy / d, dz / d); hit = true; }
    }
    const bd = bounds;
    if (!(p.x < bd.hx1 && p.z > bd.hz0) && p.y < r && p.y > -.3) { p.y = r; _hn.set(0, 1, 0); hit = true; }   // 바닥 (배출구 위는 없음)
    if (p.x < bd.x0 + r) p.x = bd.x0 + r; else if (p.x > bd.x1 - r) p.x = bd.x1 - r;
    if (p.z < bd.z0 + r) p.z = bd.z0 + r; else if (p.z > bd.z1 - r) p.z = bd.z1 - r;
    return hit;
  }
  // 한 스텝.  A: 꿰맨 자리, N: 그 자리의 바깥 방향, Sd: 솔기 방향(둘 다 인형이 굴러도 따라 돎), tip: 걸렸을 때 걸쳐질 자리
  //  돌려주는 값: 이번 스텝에 가장 많이 움직인 점의 거리 (가만히 있는지 알아보려고)
  function step(h, A, spheres, tip, N, Sd) {
    if (!isFinite(A.x + A.y + A.z)) return 0;
    frame(N, Sd);
    if (!inited) reset(A);
    const g = 9.8 * h * h * (S.grav || 1);
    for (let i = 0; i < np; i++) {
      const p = P[i], q = Q[i];
      const vx = (p.x - q.x) * DAMP, vy = (p.y - q.y) * DAMP, vz = (p.z - q.z) * DAMP;
      q.copy(p); p.x += vx; p.y += vy - g; p.z += vz;
    }
    const pinPt = pin >= 0 && tip ? tip : null;
    fixedF.fill(0); fixedF[0] = 1; hitF.fill(0);
    if (S.loop) fixedF[n - 1] = 1;
    if (tx) {                                        // 빳빳한 끈: 솔기에 꿰맨 첫 마디는 인형에 붙어 있고, 나머지는 원래 모양 쪽으로 살짝 당겨짐
      fixedF[1] = fixedF[n - 2] = 1;
      L1.copy(A).addScaledVector(side, tx[1]).addScaledVector(Nv, ty[1]); L2.copy(A).addScaledVector(side, tx[n - 2]).addScaledVector(Nv, ty[n - 2]);
      if (!pinPt) for (let i = 2; i < n - 2; i++) { const p = P[i], k = S.shape;
        p.x += (A.x + side.x * tx[i] + Nv.x * ty[i] - p.x) * k; p.y += (A.y + side.y * tx[i] + Nv.y * ty[i] - p.y) * k; p.z += (A.z + side.z * tx[i] + Nv.z * ty[i] - p.z) * k; }
    }
    if (pinPt) fixedF[pin] = 1;
    const fix = () => { P[0].copy(A); if (S.loop) { P[n - 1].copy(A); if (tx) { P[1].copy(L1); P[n - 2].copy(L2); } } if (pinPt) P[pin].copy(pinPt); };
    for (let it = 0; it < ITERS; it++) {
      fix();
      for (let i = 0; i < np - 1; i++) link(i, i + 1, SL[i], 1);
      if (S.fold) for (let i = 0; i < n - 2; i++) link(i, i + 2, S.fold * 2 * seg, 1, true);   // 날카롭게 접히지만 않게
      reachLimit(A, pinPt);
      for (let i = 0; i < np; i++) if (!fixedF[i] && pushOut(P[i], S.r, spheres)) hitF[i] = 1;
    }
    // 마무리: 줄은 늘어나지 않는 게 먼저 (길이 → 닿을 수 있는 거리)
    fix(); for (let i = 0; i < np - 1; i++) link(i, i + 1, SL[i], 1);
    fix(); for (let i = np - 2; i >= 0; i--) link(i, i + 1, SL[i], 1);
    reachLimit(A, pinPt); fix();
    let mv = 0;
    for (let i = 0; i < np; i++) {
      const p = P[i];
      if (!isFinite(p.x + p.y + p.z)) { reset(A); return 1; }
      if (hitF[i]) Q[i].lerp(p, FRICTION);             // 닿은 점은 잘 안 미끄러짐
      if (calm > 0) Q[i].copy(p);                      // 막 걸렸을 땐 튀지 않게 속도를 죽임
      const d = p.distanceToSquared(Q[i]); if (d > mv) mv = d;
    }
    if (calm > 0) calm--;
    if (type === 'key') updateRingFrame(spheres);
    if (card) stepCard(9.8 * h * h, spheres);
    return Math.sqrt(mv);
  }
  // 키링 링: 사슬 끝 ~ 링 반대쪽 끝 사이. 인형에 닿아 있으면 그 겉면에 눕고, 아니면 사슬에 매달려 늘어짐
  function updateRingFrame(spheres) {
    const a = P[n - 1], e = P[n];
    ringC.addVectors(a, e).multiplyScalar(.5);
    _v.subVectors(e, a); if (_v.lengthSq() < 1e-10) _v.set(0, -1, 0); _v.normalize();
    let best = .012, hx = 0, hy = 0, hz = 0, found = false;   // 링 가운데에서 가장 가까운 겉면 (1.2cm 안)
    for (let j = 0; j < spheres.length; j += 4) {
      const dx = ringC.x - spheres[j], dy = ringC.y - spheres[j + 1], dz = ringC.z - spheres[j + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), gap = d - spheres[j + 3];
      if (gap < best && d > 1e-6) { best = gap; hx = dx / d; hy = dy / d; hz = dz / d; found = true; }
    }
    if (!found && ringC.y < .012 && !(ringC.x < bounds.hx1 && ringC.z > bounds.hz0)) { hx = 0; hy = 1; hz = 0; found = true; }
    if (found) { _w.set(hx, hy, hz); if (_w.dot(ringN) < 0) _w.negate(); ringN.lerp(_w, .25); }
    _w.copy(ringN).addScaledVector(_v, -ringN.dot(_v)); if (_w.lengthSq() < 1e-4) _w.set(0, 0, 1).addScaledVector(_v, -_v.z);
    ringN.copy(_w.normalize());
  }
  // 종이 택: 꿰맨 자리에 매달린 점 하나 (인형 겉에 얹히면 그 면을 따라 누움)
  function stepCard(g, spheres) {
    const A = P[0];
    if (!cardInit) { B.set(A.x + (Math.random() - .5) * .01, A.y - CARD_H, A.z + (Math.random() - .5) * .01); Bq.copy(B); cardInit = true; }
    const vx = (B.x - Bq.x) * .96, vy = (B.y - Bq.y) * .96, vz = (B.z - Bq.z) * .96;
    Bq.copy(B); B.x += vx; B.y += vy - g; B.z += vz;
    let hit = false;
    for (let k = 0; k < 3; k++) {
      _v.subVectors(B, A); if (_v.lengthSq() < 1e-10) _v.set(0, -1, 0); B.copy(A).addScaledVector(_v.normalize(), CARD_H);
      if (pushOut(B, .004, spheres)) { hit = true; _w.copy(_hn); }
    }
    _v.subVectors(B, A); if (_v.lengthSq() < 1e-10) _v.set(0, -1, 0); B.copy(A).addScaledVector(_v.normalize(), CARD_H);
    if (hit) { if (_w.dot(cardN) < 0 && cardN.lengthSq() > .5) _w.negate(); cardN.lerp(_w, .3).normalize(); Bq.lerp(B, .5); }
    if (!isFinite(B.x + B.y + B.z)) cardInit = false;
  }
  // 갈래 끝(tip)이 걸리는지: 고리는 지난 스텝(prev)→지금 사이에 고리 구멍(끈이 둘러싼 면)을 통과했을 때,
  //  키링은 링 구멍 근처를 지날 때. 걸린 점 번호(고리는 가운데 점 = 갈래에 걸쳐질 곳) 또는 -1
  function loopPlane() {        // 고리 중심 _C, 면 방향 _M(단위), 넓이 — Newell 방법
    _C.set(0, 0, 0); _M.set(0, 0, 0);
    for (let i = 0; i < m; i++) {
      const a = P[i], b = P[(i + 1) % m]; _C.add(a);
      _M.x += (a.y - b.y) * (a.z + b.z); _M.y += (a.z - b.z) * (a.x + b.x); _M.z += (a.x - b.x) * (a.y + b.y);
    }
    _C.multiplyScalar(1 / m); const l = _M.length(); if (l > 1e-12) _M.multiplyScalar(1 / l);
    return l / 2;
  }
  let why = '';                 // 시험용: 마지막 판정에서 안 걸린 이유
  function hookTest(tip, prev) {
    if (!S.loop) return tip.distanceTo(ringC) < KEY_R + .012 ? n : -1;
    why = 'prev'; if (!prev) return -1;
    why = 'area'; if (loopPlane() < HOLE_MIN_AREA) return -1;
    const s0 = (prev.x - _C.x) * _M.x + (prev.y - _C.y) * _M.y + (prev.z - _C.z) * _M.z;
    const s1 = (tip.x - _C.x) * _M.x + (tip.y - _C.y) * _M.y + (tip.z - _C.z) * _M.z;
    why = 'side'; if ((s0 > 0) === (s1 > 0) || s0 === s1) return -1;        // 면을 안 지남
    const t = s0 / (s0 - s1);
    _X.set(prev.x + (tip.x - prev.x) * t - _C.x, prev.y + (tip.y - prev.y) * t - _C.y, prev.z + (tip.z - prev.z) * t - _C.z);
    _U.subVectors(P[0], _C); _U.addScaledVector(_M, -_U.dot(_M)); if (_U.lengthSq() < 1e-10) return -1; _U.normalize();
    _V.crossVectors(_M, _U);
    const xu = _X.dot(_U), xv = _X.dot(_V);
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

  // 그리기 (물리는 step 에서 끝남 — 여기선 모양만 옮김)
  function render() {
    if (!inited) return;
    if (type === 'ball') {
      let acc = 0, segi = 0;
      for (let b = 0; b < nBeads; b++) {
        const want = b * .0064;
        while (segi < n - 2 && acc + P[segi].distanceTo(P[segi + 1]) < want) { acc += P[segi].distanceTo(P[segi + 1]); segi++; }
        const L = P[segi].distanceTo(P[segi + 1]) || 1e-4, t = Math.min(1, (want - acc) / L);
        _a.lerpVectors(P[segi], P[segi + 1], t); _m.makeTranslation(_a.x, _a.y, _a.z); beads.setMatrixAt(b, _m);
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
      // 링: 사슬 끝과 반대쪽 끝을 지름으로, 면 방향 ringN
      const dir = _a.subVectors(P[n], P[n - 1]).normalize();
      _b.crossVectors(dir, ringN).normalize();
      _m.makeBasis(_b, _v.copy(dir).negate(), ringN); ring.quaternion.setFromRotationMatrix(_m); ring.position.copy(ringC);
    }
    if (card && cardInit) {
      const Pv = P[0], up = _a.subVectors(Pv, B).normalize();
      const nrm = _b.copy(cardN).addScaledVector(up, -cardN.dot(up)); if (nrm.lengthSq() < 1e-6) nrm.set(up.y, -up.x, 0); nrm.normalize();
      _m.makeBasis(_w.crossVectors(up, nrm), up, nrm); card.quaternion.setFromRotationMatrix(_m); card.position.copy(Pv).addScaledVector(nrm, .003);
    }
  }
  return {
    type, pts: P, reach: (S.loop ? S.len / 2 : S.len + 2 * KEY_R) + .03, reset, step, hookTest, hookLen, aim, render,
    pin(k) { pin = k; calm = 3; }, unpin() { pin = -1; }, get pinned() { return pin; }, get why() { return why; },
    segErr() { let e = 0; for (let i = 0; i < np - 1; i++) e = Math.max(e, Math.abs(P[i].distanceTo(P[i + 1]) - SL[i]) / SL[i]); return e; },   // 마디 길이 오차 (점검용)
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
