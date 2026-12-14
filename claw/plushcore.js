// 봉제인형 모양 계산 (순수 계산만 — 화면 스레드와 Worker 양쪽에서 씀)
// 부품(타원체·원뿔·원기둥)을 '녹여 붙인' 매끈한 표면(SDF) → 다각형(surface nets) + 색(천 조각·바느질 선·볼터치·그늘)
export const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z), len2 = (x, y) => Math.sqrt(x * x + y * y);   // Math.hypot은 느림
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };

export function primD(P, x, y, z) {
  const vx = x - P.px, vy = y - P.py, vz = z - P.pz, m = P.m;
  const lx = m[0] * vx + m[3] * vy + m[6] * vz, ly = m[1] * vx + m[4] * vy + m[7] * vz, lz = m[2] * vx + m[5] * vy + m[8] * vz;
  if (P.kind === 0) {                                // 타원체 (근사 거리)
    const ax = lx / P.sx, ay = ly / P.sy, az = lz / P.sz, k0 = len3(ax, ay, az), k1 = len3(ax / P.sx, ay / P.sy, az / P.sz);
    return k1 < 1e-9 ? -Math.min(P.sx, P.sy, P.sz) : k0 * (k0 - 1) / k1;
  }
  if (P.kind === 1) {                                // 원뿔 (끝을 뭉툭하게 = 솜 넣은 천 뿔)
    const h = P.sy / 2, r1 = (P.sx + P.sz) / 2, r2 = r1 * .22, qx = len2(lx, lz), qy = ly;
    const k2x = r2 - r1, k2y = 2 * h;
    const cax = qx - Math.min(qx, qy < 0 ? r1 : r2), cay = Math.abs(qy) - h;
    const t = Math.max(0, Math.min(1, ((r2 - qx) * k2x + (h - qy) * k2y) / (k2x * k2x + k2y * k2y)));
    const cbx = qx - r2 + k2x * t, cby = qy - h + k2y * t;
    const s = cbx < 0 && cay < 0 ? -1 : 1;
    return s * Math.sqrt(Math.min(cax * cax + cay * cay, cbx * cbx + cby * cby)) - r2 * .3;
  }
  const dx = len2(lx, lz) - (P.sx + P.sz) / 2, dy = Math.abs(ly) - P.sy / 2;   // 원기둥
  return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0));
}
export function makeSdf(prims) {
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < prims.length; i++) {
      const P = prims[i], lb = len3(x - P.px, y - P.py, z - P.pz) - P.br;
      if (lb > d + P.k) continue;                    // 이 부품은 영향 없음 (빠르게 건너뜀)
      d = smin(d, primD(P, x, y, z), P.k);
    }
    return d;
  };
}

export function makeGrad(sdf, eps) {             // 사면체 4점으로 기울기 (6점보다 빠름)
  return (x, y, z) => {
    const a = sdf(x + eps, y - eps, z - eps), b = sdf(x - eps, y - eps, z + eps), c = sdf(x - eps, y + eps, z - eps), d = sdf(x + eps, y + eps, z + eps);
    const gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d, l = len3(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l];
  };
}
// 천 부분 만들기. prims: 부품들(큰 것부터), paints: 물들인 색(볼터치), h: 격자 간격
export function buildCloth(prims, paints, h) {
  const sdf = makeSdf(prims);
  // 격자
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const P of prims) { x0 = Math.min(x0, P.px - P.br); y0 = Math.min(y0, P.py - P.br); z0 = Math.min(z0, P.pz - P.br); x1 = Math.max(x1, P.px + P.br); y1 = Math.max(y1, P.py + P.br); z1 = Math.max(z1, P.pz + P.br); }
  x0 -= 2 * h; y0 -= 2 * h; z0 -= 2 * h;
  const nx = Math.ceil((x1 - x0) / h) + 3, ny = Math.ceil((y1 - y0) / h) + 3, nz = Math.ceil((z1 - z0) / h) + 3;
  const V = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  // 먼저 성기게 계산 → 표면 근처만 촘촘히 (속도)
  const S = 4, cx = Math.ceil((nx - 1) / S) + 1, cy = Math.ceil((ny - 1) / S) + 1, cz = Math.ceil((nz - 1) / S) + 1;
  const Cv = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) Cv[i + cx * (j + cy * k)] = sdf(x0 + i * S * h, y0 + j * S * h, z0 + k * S * h);
  const band = S * h * 1.8;
  for (let k = 0; k < nz; k++) {
    const ck = Math.min(cz - 2, k / S | 0), fk = k / S - ck;
    for (let j = 0; j < ny; j++) {
      const cj = Math.min(cy - 2, j / S | 0), fj = j / S - cj;
      for (let i = 0; i < nx; i++) {
        const ci = Math.min(cx - 2, i / S | 0), fi = i / S - ci, b = ci + cx * (cj + cy * ck);
        const c000 = Cv[b], c100 = Cv[b + 1], c010 = Cv[b + cx], c110 = Cv[b + cx + 1], o = cx * cy;
        const c001 = Cv[b + o], c101 = Cv[b + o + 1], c011 = Cv[b + o + cx], c111 = Cv[b + o + cx + 1];
        const mn = Math.min(Math.abs(c000), Math.abs(c100), Math.abs(c010), Math.abs(c110), Math.abs(c001), Math.abs(c101), Math.abs(c011), Math.abs(c111));
        const same = (c000 > 0) === (c111 > 0) && (c000 > 0) === (c100 > 0) && (c000 > 0) === (c010 > 0) && (c000 > 0) === (c001 > 0) && (c000 > 0) === (c110 > 0) && (c000 > 0) === (c101 > 0) && (c000 > 0) === (c011 > 0);
        if (same && mn > band) {
          const a = c000 + (c100 - c000) * fi, bq = c010 + (c110 - c010) * fi, c = c001 + (c101 - c001) * fi, d = c011 + (c111 - c011) * fi;
          const e = a + (bq - a) * fj, f = c + (d - c) * fj; V[id(i, j, k)] = e + (f - e) * fk;
        } else V[id(i, j, k)] = sdf(x0 + i * h, y0 + j * h, z0 + k * h);
      }
    }
  }
  // 칸마다 꼭짓점 하나 (표면이 지나가는 칸)
  const cellV = new Int32Array(nx * ny * nz).fill(-1), P = [], N = [];
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8), eps = h * .3;
  const grad = makeGrad(sdf, eps);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { cv[c] = V[id(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2 & 1))]; if (cv[c] < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      if ((cv[a] < 0) === (cv[b] < 0)) continue;
      const t = cv[a] / (cv[a] - cv[b]);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2 & 1) + ((b >> 2 & 1) - (a >> 2 & 1)) * t; n++;
    }
    let x = x0 + (i + sx / n) * h, y = y0 + (j + sy / n) * h, z = z0 + (k + sz / n) * h;
    let g = grad(x, y, z); const d = sdf(x, y, z);                 // 표면 위로 정확히 끌어올림
    x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; g = grad(x, y, z);
    cellV[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(g[0], g[1], g[2]);
  }
  // 면: 부호가 바뀌는 격자 변마다 그 변을 둘러싼 칸 4개를 사각형으로
  const idx = [];
  const quad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    // 방향 확인 (법선과 같은 쪽으로)
    const ax = P[b * 3] - P[a * 3], ay = P[b * 3 + 1] - P[a * 3 + 1], az = P[b * 3 + 2] - P[a * 3 + 2];
    const bx = P[c * 3] - P[a * 3], by = P[c * 3 + 1] - P[a * 3 + 1], bz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = ay * bz - az * by, fy = az * bx - ax * bz, fz = ax * by - ay * bx;
    const flip = fx * N[a * 3] + fy * N[a * 3 + 1] + fz * N[a * 3 + 2] < 0;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = V[id(i, j, k)] < 0;
    if (v !== V[id(i + 1, j, k)] < 0) quad(cellV[id(i, j - 1, k - 1)], cellV[id(i, j, k - 1)], cellV[id(i, j, k)], cellV[id(i, j - 1, k)]);
    if (v !== V[id(i, j + 1, k)] < 0) quad(cellV[id(i - 1, j, k - 1)], cellV[id(i, j, k - 1)], cellV[id(i, j, k)], cellV[id(i - 1, j, k)]);
    if (v !== V[id(i, j, k + 1)] < 0) quad(cellV[id(i - 1, j - 1, k)], cellV[id(i, j - 1, k)], cellV[id(i, j, k)], cellV[id(i - 1, j, k)]);
  }
  // 색: 가장 가까운 천 조각 색 + 바느질 선 + 볼터치 + 그늘
  const C = [], AO = [[.012, 1], [.024, .7], [.04, .5], [.06, .35]];
  for (let v = 0; v < P.length / 3; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], nx_ = N[v * 3], ny_ = N[v * 3 + 1], nz_ = N[v * 3 + 2];
    let d1 = 1e9, d2 = 1e9, best = null, second = null;
    for (const Q of prims) {
      if (len3(x - Q.px, y - Q.py, z - Q.pz) - Q.br > d2) continue;   // 멀리 있는 부품은 건너뜀
      const d = primD(Q, x, y, z); if (d < d1) { d2 = d1; second = best; d1 = d; best = Q; } else if (d < d2) { d2 = d; second = Q; } }
    let [r, g, b] = best.col;
    for (const Q of paints) {                        // 볼터치: 가운데 진하고 가장자리로 번짐
      const vx = x - Q.px, vy = y - Q.py, vz = z - Q.pz, m = Q.m;
      const lx = (m[0] * vx + m[3] * vy + m[6] * vz) / Q.sx, ly = (m[1] * vx + m[4] * vy + m[7] * vz) / Q.sy, lz = (m[2] * vx + m[5] * vy + m[8] * vz) / Q.sz;
      const e = len3(lx, ly, lz), w = Math.max(0, Math.min(1, (1.5 - e) / .9)) * .85, ww = w * w * (3 - 2 * w);
      r += (Q.col[0] - r) * ww; g += (Q.col[1] - g) * ww; b += (Q.col[2] - b) * ww;
    }
    const diff = second && (second.col[0] !== best.col[0] || second.col[1] !== best.col[1] || second.col[2] !== best.col[2]);
    const seam = diff ? Math.max(0, 1 - (d2 - d1) / (h * 1.2)) : 0;
    let occ = 0; for (const [t, wt] of AO) occ += Math.max(0, t - sdf(x + nx_ * t, y + ny_ * t, z + nz_ * t)) / t * wt;
    const ao = Math.max(.42, Math.min(1, 1 - occ * .42)), k = ao * (1 - seam * .3);
    C.push(r * k, g * k, b * k);
  }
  return { P: Float32Array.from(P), N: Float32Array.from(N), C: Float32Array.from(C), idx: Uint32Array.from(idx) };
}
