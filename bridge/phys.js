// 물리 엔진(cannon-es) 보정 — 콕! 밀어내기(push/phys.js) 복사 + 풀이 직전 고리(pre: 집게 팔을 '축으로만 도는 물체'로).
//  게임(bridge/index.html)과 node 실험(_test/bridge_sim.mjs)이 같은 파일을 씀 → 실험 결과가 게임과 같게.
// ① 엔진의 '최대 힘'(마찰 한도)은 한 스텝 충격량이라 60배로 먹힘 → 마찰이 접착제처럼 굶.
//    → 마찰 한도를 '그 접촉이 실제로 누르는 힘 × μ'(쿨롱 마찰)로 풀이 반복마다 다시 잡음. 접촉 → 마찰 → 나머지 순서.
// ② 접촉이 깊이 0에서 깜빡여 쌓인 물건이 못 잠듦 → SLOP 만큼은 파묻힌 채로 둠.
// ③ 느리게 닿을 땐(BOUNCE_V 아래) 튕기지 않음.
// ④ SAP 넓은 범위 검사가 처음 한 번만 정렬하는 버그 → 매 스텝 다시 정렬.
// ⑤ 엔진 마찰은 두 방향(앞뒤·옆)을 따로 μ까지 허용(네모 한계) → 미끄러지는 중에도 옆 방향 마찰이 남아 회전을 꽉 잡음
//    (가운데에서 3cm 비껴 밀어도 안 돎). 두 방향을 합친 크기를 μ×누르는 힘 안으로(둥근 한계) — 실제 마찰처럼.
export const SLOP = .001, BOUNCE_V = .3;
let ROUND_CONE = true;
export const setRoundCone = on => { ROUND_CONE = on; };

export function fixWorld(CANNON, world, o = {}) {
  const pre = o.pre || null;
  if (world.broadphase instanceof CANNON.SAPBroadphase) {
    const bp = world.broadphase, pairs = bp.collisionPairs.bind(bp);
    bp.collisionPairs = (w, p1, p2) => { bp.dirty = true; return pairs(w, p1, p2); };
  }
  const _a = new CANNON.Vec3(), _b = new CANNON.Vec3();
  CANNON.ContactEquation.prototype.computeB = function (h) {
    const bi = this.bi, bj = this.bj, ri = this.ri, rj = this.rj, n = this.ni, GA = this.jacobianElementA, GB = this.jacobianElementB;
    ri.cross(n, _a); rj.cross(n, _b);
    n.negate(GA.spatial); _a.negate(GA.rotational); GB.spatial.copy(n); GB.rotational.copy(_b);
    const g = (bj.position.x + rj.x - bi.position.x - ri.x) * n.x + (bj.position.y + rj.y - bi.position.y - ri.y) * n.y + (bj.position.z + rj.z - bi.position.z - ri.z) * n.z + (this.rope ? 0 : SLOP);   // 줄(rope)은 길이 그대로
    const vn = bj.velocity.dot(n) - bi.velocity.dot(n), wn = bj.angularVelocity.dot(_b) - bi.angularVelocity.dot(_a);
    const e = this.restitution > 0 && vn + wn < -BOUNCE_V ? 1 + this.restitution : 1;
    return -g * this.a - (e * vn + wn) * this.b - h * this.computeGiMf();
  };
  const lam = [], Bs = [], iC = [], par = [], mus = [], ord = [], mate = [];
  world.solver.solve = function (dt, w) {
    const eqs = this.equations, N = eqs.length; if (!N) return 0;
    const bodies = w.bodies, nb = bodies.length, cs = w.contacts, fs = w.frictionEquations, nC = cs.length, nF = fs.length, gl = w.gravity.length();
    for (let i = 0; i < nb; i++) { const b = bodies[i]; b.updateSolveMassProperties(); b.vlambda.set(0, 0, 0); b.wlambda.set(0, 0, 0); }
    if (pre) pre();
    lam.length = Bs.length = iC.length = par.length = mus.length = ord.length = mate.length = N;
    for (let i = 0; i < N; i++) { const c = eqs[i]; c._k = i; lam[i] = 0; Bs[i] = c.computeB(dt); iC[i] = 1 / c.computeC(); par[i] = -1; mate[i] = -1; }
    let o = 0;
    for (let i = 0; i < nC; i++) ord[o++] = cs[i]._k;
    for (let i = 0; i < nF; i++) ord[o++] = fs[i]._k;
    for (let i = nF + nC; i < N; i++) ord[o++] = i;
    if (nF === 2 * nC) for (let i = 0; i < nC; i++) {              // 마찰 식 둘 ↔ 그 접촉
      const c = cs[i], f1 = fs[2 * i], f2 = fs[2 * i + 1], im = c.bi.invMass + c.bj.invMass;
      const mu = im > 0 ? f1.maxForce * im / gl : 0;               // 엔진이 넣어 둔 한도(μ×중력×환산질량)에서 μ만 꺼냄
      par[f1._k] = par[f2._k] = c._k; mus[f1._k] = mus[f2._k] = mu;
      if (ROUND_CONE) mate[f2._k] = f1._k;
    }
    let iter = 0; const tol2 = this.tolerance * this.tolerance;
    for (; iter !== this.iterations; iter++) {
      let tot = 0;
      for (let q = 0; q < N; q++) {
        const j = ord[q], c = eqs[j], l0 = lam[j];
        let lo = c.minForce, hi = c.maxForce;
        if (par[j] >= 0) { hi = mus[j] * lam[par[j]]; lo = -hi; }
        let d = iC[j] * (Bs[j] - c.computeGWlambda() - c.eps * l0);
        if (l0 + d < lo) d = lo - l0; else if (l0 + d > hi) d = hi - l0;
        lam[j] += d; tot += d > 0 ? d : -d; c.addToWlambda(d);
        const m = mate[j];
        if (m >= 0) {                                              // 마찰 둘을 합친 크기가 μ×누르는 힘을 넘으면 원 안으로 (네모 한계 → 둥근 한계)
          const a = lam[m], b = lam[j], s2 = a * a + b * b;
          if (s2 > hi * hi && s2 > 0) {
            const s = hi / Math.sqrt(s2), da = a * s - a, db = b * s - b;
            lam[m] += da; eqs[m].addToWlambda(da); lam[j] += db; c.addToWlambda(db);
            tot += (da > 0 ? da : -da) + (db > 0 ? db : -db);
          }
        }
      }
      if (tot * tot < tol2) break;
    }
    for (let i = 0; i < nb; i++) { const b = bodies[i];
      b.vlambda.vmul(b.linearFactor, b.vlambda); b.velocity.vadd(b.vlambda, b.velocity);
      b.wlambda.vmul(b.angularFactor, b.wlambda); b.angularVelocity.vadd(b.wlambda, b.angularVelocity); }
    const inv = 1 / dt; for (let i = 0; i < N; i++) eqs[i].multiplier = lam[i] * inv;   // 식마다 실제 힘(N)
    return iter;
  };
}

// 물체의 관성을 직접 정함: 상자 여러 개(각각 질량·위치)를 합친 진짜 관성 (엔진은 전체 경계 상자로 어림해서 무게중심이 치우친 걸 못 셈)
//  parts: [{ hx, hy, hz, m, x, y, z }]  위치는 물체 원점(=무게중심) 기준
export function setInertia(body, parts) {
  let ix = 0, iy = 0, iz = 0;
  for (const p of parts) {
    const a = 4 * p.hx * p.hx, b = 4 * p.hy * p.hy, c = 4 * p.hz * p.hz;
    ix += p.m * (b + c) / 12 + p.m * (p.y * p.y + p.z * p.z);
    iy += p.m * (a + c) / 12 + p.m * (p.x * p.x + p.z * p.z);
    iz += p.m * (a + b) / 12 + p.m * (p.x * p.x + p.y * p.y);
  }
  body.inertia.set(ix, iy, iz);
  body.invInertia.set(1 / ix, 1 / iy, 1 / iz);
  body.updateInertiaWorld(true);
}
