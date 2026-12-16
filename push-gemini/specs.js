// 콕! 밀어내기 물리 값 — 게임(index.html)과 node 실험(_test/push_sim2.mjs)이 같이 씀 (실험 결과가 게임과 같게)
export const SHELF = { w: .72, d: .20, t: .008, y: [.30, .52, .74, .96, 1.18] };   // 선반 윗면 높이들, 앞 끝 z=+d/2, 뒤 끝 z=-d/2

// 밀대: 모터가 끄는 막대. 모터 힘(F, N)에 한계가 있어서 무거운 상품은 느리게 밀림 (마찰 = 무게 × μ 를 이겨야 함)
//  v: 아무것도 안 밀 때 나가는 빠르기, M: 막대+미끄럼틀 무게(부딪힐 때 상품에 주는 운동량), end: 막대 끝 '표면'이 멈추는 z
//  end = 선반 뒤 끝(-d/2): 막대가 선반 끝까지 밀어 줌 (사용자 요청 2026-12-16) → 제대로 밀면 떨어지고, 비껴 밀면 돌아서 걸림
export const ROD = { r: .012, len: .34, z0: .16, end: -.10, v: .26, back: .35, M: 1.2, F: 1.8 };

// 상품 포장(앞이 투명한 창): 크기(m), 포장 무게 box, 상품 무게 item (kg), 상품 높이 위치 itemY(포장 가운데 기준),
//  상품을 옆으로 비켜 놓을 수 있는 폭 shiftX — 상품이 보이는 만큼 무게중심도 그쪽으로 감 (보고 노릴 수 있게)
//  shiftZ: 앞뒤로 비켜 놓는 폭 — 0 (앞뒤 자리로 운이 갈리면 불공정: 앞쪽에 앉은 상품은 잘 밀어도 0%였음), pitch: 한 줄에 놓는 간격
export const PACKS = {
  keyring: { w: .10, h: .12, d: .06, box: .03, item: .10, itemY: -.005, shiftX: .008, shiftZ: 0, pitch: .125 },    // 공룡 키링: 가벼움
  robot:   { w: .09,  h: .165, d: .065, box: .05, item: .25, itemY: -.03, shiftX: .012, shiftZ: 0, pitch: .125 }, // 로봇: 키 크고 받침이 무거움
  car:     { w: .13,  h: .085, d: .063, box: .05, item: .34, itemY: -.016, shiftX: .016, shiftZ: 0, pitch: .165 }, // 미니카: 무겁고 납작함 (쇠)
};
export const MU = { glass: .35, rod: .1 };          // 포장(종이)-유리 선반, 포장-막대(매끈한 끝) 마찰계수 — 막대 끝이 미끄러워야 비껴 밀 때 돎

// 상품 하나의 무게중심 (포장 가운데 기준): 상품을 sx 만큼 옆으로 비켜 놓았을 때
export function packCOM(p, sx, sz = 0) {
  const m = p.box + p.item;
  return { x: p.item * sx / m, y: p.item * p.itemY / m, z: p.item * sz / m, m };
}
// 관성 (빈 포장 껍데기 + 속 상품 덩어리), 위치는 무게중심 기준
export function packParts(p, sx, sz = 0) {
  const c = packCOM(p, sx, sz);
  return [{ hx: p.w / 2, hy: p.h / 2, hz: p.d / 2, m: p.box, x: -c.x, y: -c.y, z: -c.z },
    { hx: p.w * .3, hy: p.h * .3, hz: p.d * .3, m: p.item, x: sx - c.x, y: p.itemY - c.y, z: sz - c.z }];
}
// 막대 모터: 지난 스텝에 상품이 막대를 되미는 힘(fz, +z 방향)을 받아 이번 스텝 속도를 정함 (v 는 -z 로 나가면 음수)
export function rodMotor(v, fz, dt, R = ROD) {
  const fm = Math.max(-R.F, Math.min(R.F, R.M * (-R.v - v) / dt));   // 목표 속도로 가려는 모터 힘 (한계 F)
  v += (fm + fz) / R.M * dt;
  return Math.max(-R.v, Math.min(0, v));
}
