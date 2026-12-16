// 다리 뽑기 기계의 물리 부분 (화면과 따로) — 게임(bridge/index.html)과 node 실험(_test/bridge_sim.mjs)이 같이 씀
//  봉 두 개(다리) 위에 상품 상자, 팔 두 개 크레인. 크레인은 ➡·⬆ 로 자리를 정하면 스스로 내려가 → 오므리고 → 올라감.
//  상자는 판이 끝나도 그 자리 그대로 (몰래 되돌리기 없음). 봉 사이로 빠지면 당첨.
import { fixWorld, setInertia } from './phys.js';

// ---------- 값 (미터·킬로그램·초·뉴턴) ----------
export const BAR = { r: .011, g: .13, len: .5, y: 0 };          // 봉 반지름, 두 봉 안쪽 사이 간격, 길이(앞뒤 z), 봉 윗면 높이
export const BOOTH = { w: .78, d: .5 };                           // 기계 안쪽 폭(x)·깊이(z)
export const BOX = { w: .30, h: .09, d: .16, shell: .2, item: .6, itemY: -.008, shiftX: .02 };   // 상자 크기, 상자 무게, 속 상품 무게·높이, 상품이 옆으로 비켜 놓일 수 있는 폭
export const ARM = { L: .16, px: .035, py: -.03, tip: .028, openA: 1.0, closeA: .3 };   // 팔 길이, 경첩 자리(머리 기준), 끝 갈고리 길이, 벌림·오므림 각도 (끝까지 안 오므림 .3 → 한 번에 쓸어 미는 거리가 짧음)
export const CRANE = { top: .36, minY: .07, vDown: .22, vUp: .22, W: 6, home: { x: -.3, z: .17 }, v: .14 };  // 머리 높이 범위, 내려가기·올라가기 빠르기, 무게(받쳐지면 멈춤), 처음 자리, 옮기는 빠르기
export const TORQUE = { open: 1.2, lower: .4, close: .2, hold: .25 };     // 팔 모터 힘 (N·m) — close/hold 가 '팔 힘'(난이도)
export const MU = { bar: .4, arm: .3, armBar: .15, wall: .2 };            // 상자-봉, 상자-팔 끝(고무), 팔-봉, 상자-벽 마찰
export const DT = 1 / 60;

export function packCOM(sx, B = BOX) { const m = B.shell + B.item; return { x: B.item * sx / m, y: B.item * B.itemY / m, m }; }

export function createRig(CANNON, o = {}) {
  const V = (x, y, z) => new CANNON.Vec3(x, y, z);
  const arms = [];
  const world = new CANNON.World({ gravity: V(0, -9.8, 0) });
  world.solver.iterations = 20; world.allowSleep = false;
  world.broadphase = new CANNON.SAPBroadphase(world);
  fixWorld(CANNON, world);
  const mBar = new CANNON.Material('bar'), mBox = new CANNON.Material('box'), mArm = new CANNON.Material('arm'), mWall = new CANNON.Material('wall');
  const cm = (a, b, f, r = .05) => world.addContactMaterial(new CANNON.ContactMaterial(a, b, { friction: f, restitution: r }));
  cm(mBar, mBox, o.muBar ?? MU.bar); cm(mArm, mBox, o.muArm ?? MU.arm, 0); cm(mArm, mBar, MU.armBar, 0); cm(mWall, mBox, MU.wall); cm(mArm, mWall, .1, 0);

  // ---------- 봉·벽 ----------
  const G1 = 1, G_ARM = 2, G_BOX = 4;
  const fixed = (shape, x, y, z, mat, q) => {
    const b = new CANNON.Body({ mass: 0, material: mat, collisionFilterGroup: G1, collisionFilterMask: G_ARM | G_BOX });
    b.addShape(shape); b.position.set(x, y, z); if (q) b.quaternion.copy(q); b.aabbNeedsUpdate = true; world.addBody(b); return b;
  };
  const gap = o.gap ?? BAR.g, bx = gap / 2 + BAR.r;
  const qBar = new CANNON.Quaternion(); qBar.setFromEuler(Math.PI / 2, 0, 0);       // 원기둥(y축) → 앞뒤(z)로 눕힘
  const bars = [-1, 1].map(s => fixed(new CANNON.Cylinder(BAR.r, BAR.r, BAR.len, 20), s * bx, BAR.y - BAR.r, 0, mBar, qBar));
  const W = BOOTH.w / 2, D = BOOTH.d / 2;
  fixed(new CANNON.Box(V(.1, .6, D + .1)), -W - .1, .1, 0, mWall); fixed(new CANNON.Box(V(.1, .6, D + .1)), W + .1, .1, 0, mWall);
  fixed(new CANNON.Box(V(W + .2, .6, .1)), 0, .1, -D - .1, mWall); fixed(new CANNON.Box(V(W + .2, .6, .1)), 0, .1, D + .1, mWall);

  // ---------- 상품 상자 ----------
  const BX = { ...BOX, ...(o.box || {}) };
  const rig = { world, bars, arms, gap, BX, box: null, sx: 0, wins: 0, tries: 0 };
  rig.newBox = (sx = 0, x = 0, z = 0, yaw = 0) => {
    if (rig.box) world.removeBody(rig.box);
    const c = packCOM(sx, BX), b = new CANNON.Body({ mass: c.m, material: mBox, collisionFilterGroup: G_BOX, collisionFilterMask: G1 | G_ARM | G_BOX,
      linearDamping: .05, angularDamping: .1 });
    b.addShape(new CANNON.Box(V(BX.w / 2, BX.h / 2, BX.d / 2)), V(-c.x, -c.y, 0));
    setInertia(b, [{ hx: BX.w / 2, hy: BX.h / 2, hz: BX.d / 2, m: BX.shell, x: -c.x, y: -c.y, z: 0 },
      { hx: BX.w * .25, hy: BX.h * .35, hz: BX.d * .3, m: BX.item, x: sx - c.x, y: BX.itemY - c.y, z: 0 }]);
    b.quaternion.setFromEuler(0, yaw, 0);
    const off = V(c.x, c.y, 0); b.quaternion.vmult(off, off);
    b.position.set(x + off.x, BAR.y + BX.h / 2 + off.y + .001, z + off.z);
    world.addBody(b); rig.box = b; rig.sx = sx; b.com = c; return b;
  };
  // 상자 가운데(겉모양 기준) 자리
  const _c = V(0, 0, 0);
  rig.boxCenter = (out = V(0, 0, 0)) => { const b = rig.box; _c.set(-b.com.x, -b.com.y, 0); b.quaternion.vmult(_c, out); out.vadd(b.position, out); return out; };

  // ---------- 크레인: 줄에 매달린 머리(무게 W) + 경첩·모터 팔 둘 ----------
  //  머리는 진짜 무게가 있는 물체(돌지는 않음). 줄은 팽팽할 때만 당김 → 상자를 누르는 힘은 크레인 무게까지만,
  //  팔이 상자를 밀어 올리면 크레인이 들림 (예전처럼 스크립트로 내리면 힘이 끝이 없어 상자를 한 번에 쓸어 버렸음)
  const Wc = o.W ?? CRANE.W, ANCHOR = CRANE.top + .3;
  const head = new CANNON.Body({ mass: Wc / 9.8, material: mArm, collisionFilterGroup: G_ARM, collisionFilterMask: G_BOX, fixedRotation: true, allowSleep: false });
  head.addShape(new CANNON.Box(V(.05, .03, .035))); head.isCrane = true; world.addBody(head);
  const car = new CANNON.Body({ mass: 0, type: CANNON.Body.KINEMATIC, collisionFilterGroup: 0, collisionFilterMask: 0 }); world.addBody(car);
  class Rope extends CANNON.Constraint {                   // 위 수레 ↔ 머리 윗면. 길이보다 멀어질 때만 당김
    constructor(a, b, len, att) {
      super(a, b); this.len = len; this.att = att; this.dist = len; this._p = V(0, 0, 0); this._d = V(0, 0, 0);
      const eq = this.eq = new CANNON.ContactEquation(a, b); eq.minForce = -1e4; eq.maxForce = 0; eq.rope = true; this.equations.push(eq);
    }
    update() {
      const a = this.bodyA, b = this.bodyB, eq = this.eq;
      b.quaternion.vmult(this.att, this._p); b.position.vadd(this._p, this._d); this._d.vsub(a.position, this._d);
      this.dist = this._d.length(); this._d.scale(1 / Math.max(1e-6, this.dist), eq.ni);
      eq.ni.scale(this.len, eq.ri); eq.rj.copy(this._p); eq.enabled = this.dist >= this.len - 1e-4;
    }
  }
  const rope = new Rope(car, head, ANCHOR - CRANE.top, V(0, .03, 0)); world.addConstraint(rope);
  const L = ARM.L, T = ARM.tip;
  for (const s of [-1, 1]) {   // s=-1 왼팔, +1 오른팔. 팔 몸 기준: +x = 바깥, -y = 아래, 갈고리는 -x(안쪽)로
    const b = new CANNON.Body({ mass: .05, material: mArm, collisionFilterGroup: G_ARM, collisionFilterMask: G1 | G_BOX, allowSleep: false, angularDamping: .3 });
    b.addShape(new CANNON.Box(V(.006, L / 2, .016)), V(0, -L / 2, 0));
    b.addShape(new CANNON.Box(V(T / 2, .005, .016)), V(-T / 2, -L + .005, 0));
    b.addShape(new CANNON.Sphere(.0075), V(-T, -L + .005, 0));
    b.isCrane = true; b.arm = true;
    world.addBody(b);
    const qa = new CANNON.Quaternion(); qa.setFromEuler(0, s < 0 ? Math.PI : 0, 0);
    const A = { b, s, qa, pv: V(s * ARM.px, ARM.py, 0), ang: 0, tgt: 0 };
    A.h = new CANNON.HingeConstraint(head, b, { pivotA: A.pv, axisA: qa.vmult(V(0, 0, 1)), pivotB: V(0, 0, 0), axisB: V(0, 0, 1), collideConnected: false });
    A.h.enableMotor(); world.addConstraint(A.h);
    arms.push(A);
  }
  const _qi = new CANNON.Quaternion(), _qp = new CANNON.Quaternion(), _q2 = new CANNON.Quaternion(), _zL = V(0, 0, 1);
  const armAngle = A => { head.quaternion.conjugate(_qi); _qi.mult(A.b.quaternion, _qp); A.qa.conjugate(_qi); _qi.mult(_qp, _q2); return 2 * Math.atan2(_q2.z, _q2.w); };
  function placeArms() {                                   // 처음 자리 (머리 기준으로 팔을 놓음)
    for (const A of arms) { const b = A.b;
      b.position.set(head.position.x + A.pv.x, head.position.y + A.pv.y, head.position.z + A.pv.z);
      _q2.setFromAxisAngle(_zL, A.ang); A.qa.mult(_q2, b.quaternion);
      b.velocity.copy(head.velocity); b.angularVelocity.set(0, 0, 0); b.aabbNeedsUpdate = true; }
  }

  // 크레인 상태: cl = 줄 길이
  const cr = rig.crane = { state: 'idle', x: CRANE.home.x, z: CRANE.home.z, y: CRANE.top, open: 0, load: 0, slack: 0, t: 0, stop: '', cl: rope.len };
  car.position.set(cr.x, ANCHOR, cr.z); head.position.set(cr.x, CRANE.top, cr.z); placeArms();
  rig.head = head; rig.rope = rope; rig.car = car;
  rig.teleport = (x, z) => {                               // (실험용) 수레·크레인을 그 자리로 바로
    cr.x = x; cr.z = z; car.position.set(x, ANCHOR, z); head.position.set(x, head.position.y, z); head.velocity.set(0, 0, 0);
    for (const A of arms) A.ang = armAngle(A);
    placeArms();
  };

  // 받쳐지는 힘 (크레인에 닿은 것들이 위로 미는 힘의 합, 참고용)
  function craneLoad() {
    let fy = 0;
    for (const c of world.contacts) { const ci = !!c.bi.isCrane, cj = !!c.bj.isCrane; if (ci === cj) continue; fy += c.multiplier * (ci ? -c.ni.y : c.ni.y); }
    cr.load += (Math.max(0, fy) - cr.load) * .5;
  }
  function driveArms() {
    const st = cr.state, tq = st === 'close' ? (o.close ?? TORQUE.close) : st === 'lift' ? (o.hold ?? TORQUE.hold) : st === 'lower' ? TORQUE.lower : TORQUE.open;
    for (const A of arms) {
      A.ang = armAngle(A);
      const stop = A.ang > ARM.openA + .1;                 // 팔이 더 못 벌어지는 끝(기계 멈춤쇠): 여기서부턴 아주 세게 버팀
      A.tgt = cr.open; A.h.setMotorMaxForce((stop ? 40 : tq) * DT);
      const vmax = st === 'close' || st === 'lift' ? (o.armV ?? 1.6) : 5;   // 오므릴 땐 천천히 (실제 기계처럼 ~1초)
      A.h.setMotorSpeed(Math.max(-vmax, Math.min(vmax, -8 * (A.tgt - A.ang))));
    }
  }
  const clMin = ANCHOR - CRANE.top, clMax = ANCHOR - (o.minY ?? CRANE.minY);
  // 한 스텝: 크레인 순서(벌리기 → 내려가기 → 오므리기 → 올라가기 → 벌리기 → 처음 자리) + 물리
  rig.go = () => { if (cr.state !== 'aim') return false; cr.state = 'open'; cr.t = 0; return true; };
  rig.step = (dt = DT, input = {}) => {
    let tx = cr.x, tz = cr.z;
    cr.t += dt;
    switch (cr.state) {
      case 'aim':                                           // 플레이어가 ➡·⬆ 누르는 동안 (input.vx, input.vz)
        tx = Math.max(-W + .06, Math.min(W - .06, cr.x + (input.vx || 0) * dt));
        tz = Math.max(-D + .05, Math.min(D - .05, cr.z + (input.vz || 0) * dt));
        break;
      case 'open': cr.open = ARM.openA; if (cr.t > .6) { cr.state = 'lower'; cr.t = 0; cr.slack = 0; } break;
      case 'lower':                                         // 줄을 풀어 줌. 머리가 무언가에 얹혀 줄이 느슨해지면 멈춤
        cr.cl = Math.min(clMax, cr.cl + CRANE.vDown * dt);
        cr.slack = rope.dist < cr.cl - .004 ? cr.slack + dt : 0;
        if (cr.cl >= clMax - 1e-6) cr.stop = 'depth'; else if (cr.slack > .12) { cr.stop = 'press'; cr.cl = rope.dist + .003; } else break;
        cr.state = 'close'; cr.t = 0; break;
      case 'close': cr.open = o.closeA ?? ARM.closeA; if (cr.t > 1.2) { cr.state = 'lift'; cr.t = 0; } break;
      case 'lift': cr.cl = Math.max(clMin, Math.min(cr.cl, rope.dist + .01) - CRANE.vUp * dt);   // 줄을 감음 (느슨하면 먼저 팽팽하게)
        if (cr.cl <= clMin + 1e-6 && rope.dist < cr.cl + .01) { cr.state = 'release'; cr.t = 0; } break;
      case 'release': cr.open = ARM.openA * .6; if (cr.t > .8) { cr.state = 'home'; cr.t = 0; } break;
      case 'home': {
        const dx = CRANE.home.x - cr.x, dz = CRANE.home.z - cr.z, d = Math.hypot(dx, dz), v = Math.min(CRANE.v * 1.6, d / dt);
        if (d < 1e-4) { cr.open = 0; if (cr.t > .4) { cr.state = 'idle'; cr.t = 0; } }
        else { tx = cr.x + dx / d * v * dt; tz = cr.z + dz / d * v * dt; cr.t = 0; }
        break;
      }
      default: cr.open = 0;
    }
    // 수레는 정해진 대로, 머리는 옆으로만 수레를 따라감(위아래는 줄·무게·닿는 힘으로)
    car.velocity.set((tx - car.position.x) / dt, 0, (tz - car.position.z) / dt);
    head.velocity.x = (tx - head.position.x) / dt; head.velocity.z = (tz - head.position.z) / dt;
    cr.x = tx; cr.z = tz; rope.len = cr.cl;
    driveArms();
    world.step(dt);
    car.position.set(cr.x, ANCHOR, cr.z);
    cr.y = head.position.y;
    craneLoad();
    if (rig.box && rig.box.position.y < BAR.y - .15 && !rig.box.won) { rig.box.won = true; rig.wins++; if (rig.onWin) rig.onWin(rig.box); }
  };
  rig.insert = () => { if (cr.state !== 'idle') return false; cr.state = 'aim'; cr.t = 0; rig.tries++; return true; };
  rig.armAngle = armAngle;
  return rig;
}
