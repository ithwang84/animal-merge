// 공룡 봉제인형 (직접 디자인한 귀여운 2등신 공룡들)
// 앞쪽 = +x, 위 = +y. 크기 단위 m. 물리는 공 여러 개를 붙인 모양(phys)으로 처리
import * as THREE from 'three';
import { plushParts, finishPlush, plushGeometry, PLUSH_H } from './dinomesh.js';

export const DINO_SCALE = 1.25;                  // 인형 크기 배율 (집게 실험: 1.25배도 잘 잡힘)

export const DINOS = [null,
  { name: '아기 티라노', color: 0x7cc96b, belly: 0xf6eaa8, accent: 0x4f9e48, rare: 1 },
  { name: '트리케라', color: 0x76aee8, belly: 0xe8f2fb, accent: 0xfff6e0, rare: 1 },
  { name: '스테고', color: 0xf5a64e, belly: 0xffe7c4, accent: 0x6cc06a, rare: 1 },
  { name: '브라키오', color: 0xf6d45a, belly: 0xfff4c9, accent: 0xe9a93c, rare: .8 },
  { name: '안킬로', color: 0xae90dc, belly: 0xeee3fb, accent: 0x7d62b3, rare: .8 },
  { name: '프테라', color: 0xf59cba, belly: 0xffe3ec, accent: 0xd9668f, rare: .6 },
  { name: '황금 티라노', color: 0xffcf3f, belly: 0xfff0b0, accent: 0xffffff, rare: .15 },
];

// 천 느낌 (부드러운 털결 + 바늘땀 무늬) — 색은 재질 색으로 곱함
let fabricTex = null;
function fabric() {
  if (fabricTex) return fabricTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 1400; i++) { const v = 225 + Math.random() * 30 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 3); }
  fabricTex = new THREE.CanvasTexture(c); fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping; fabricTex.colorSpace = THREE.SRGBColorSpace;
  return fabricTex;
}
// 털 결 (울퉁불퉁한 짧은 털 → 빛이 고르지 않게 맺힘)
let fuzzTex = null;
function fuzz() {
  if (fuzzTex) return fuzzTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = Math.random() * 255 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.save(); g.translate(Math.random() * 256, Math.random() * 256); g.rotate(Math.random() * 6.3); g.fillRect(0, 0, 1, 4); g.restore(); }
  fuzzTex = new THREE.CanvasTexture(c); fuzzTex.wrapS = fuzzTex.wrapT = THREE.RepeatWrapping; fuzzTex.repeat.set(3, 3);
  return fuzzTex;
}
const mats = {};
function mat(color, kind = 'cloth') {
  const k = kind + color; if (mats[k]) return mats[k];
  if (kind === 'eye') { const m = new THREE.MeshStandardMaterial({ color, roughness: .25, metalness: 0 }); m.userData.eye = true; return (mats[k] = m); }
  if (kind === 'paint') { const m = new THREE.MeshStandardMaterial({ color, map: fabric(), roughness: .95 }); m.userData.paint = true; return (mats[k] = m); }   // 볼터치처럼 천에 물들인 색
  if (kind === 'gold') return (mats[k] = new THREE.MeshStandardMaterial({ color, map: fabric(), roughness: .35, metalness: .45, emissive: 0x4a3200 }));
  const m = new THREE.MeshStandardMaterial({ color, map: fabric(), roughness: .95, metalness: 0 });
  return (mats[k] = m);
}

// 모양 도우미
const SPH = new THREE.SphereGeometry(1, 20, 14), SPH_S = new THREE.SphereGeometry(1, 10, 7), CONE = new THREE.ConeGeometry(1, 1, 10), CYL = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
function blob(g, m, x, y, z, rx, ry = rx, rz = rx, rot) {
  const o = new THREE.Mesh(Math.max(rx, ry, rz) > .035 ? SPH : SPH_S, m); o.position.set(x, y, z); o.scale.set(rx, ry, rz); if (rot) o.rotation.set(...rot);
  o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
function cone(g, m, x, y, z, r, h, rot) {
  const o = new THREE.Mesh(CONE, m); o.position.set(x, y, z); o.scale.set(r, h, r); if (rot) o.rotation.set(...rot);
  o.castShadow = true; g.add(o); return o;
}
function cyl(g, m, x, y, z, r, h, rot) {
  const o = new THREE.Mesh(CYL, m); o.position.set(x, y, z); o.scale.set(r, h, r); if (rot) o.rotation.set(...rot);
  o.castShadow = true; o.receiveShadow = true; g.add(o); return o;
}
// 얼굴: 눈 두 개(반짝임) + 볼터치 + 웃는 입
function face(g, hx, hy, hr, side = .5) {
  const black = mat(0x2b2230, 'eye'), white = mat(0xffffff, 'eye'), pink = mat(0xff8fab, 'paint');
  for (const s of [-1, 1]) {
    const ex = hx + hr * .72, ey = hy + hr * .22, ez = s * hr * side;
    blob(g, black, ex, ey, ez, hr * .17, hr * .2, hr * .17);
    blob(g, white, ex + hr * .12, ey + hr * .08, ez + s * hr * .02, hr * .06);
    blob(g, pink, hx + hr * .6, hy - hr * .12, s * hr * .72, hr * .16, hr * .1, hr * .08);
  }
  // 입: 작은 반달
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(hr * .16, hr * .035, 6, 12, Math.PI), black);
  mouth.position.set(hx + hr * .93, hy - hr * .1, 0); mouth.rotation.set(0, Math.PI / 2, Math.PI); g.add(mouth);
}
function legs(g, m, xs, y, z, r, h) { for (const x of xs) for (const s of [-1, 1]) { cyl(g, m, x, y, s * z, r, h); blob(g, m, x + r * .2, y - h / 2, s * z, r * 1.05, r * .55, r * 1.05); } }
function tail(g, m, x, y, r, len, up = .25) { cone(g, m, x - len / 2, y + Math.sin(up) * len / 2, 0, r, len, [0, 0, Math.PI / 2 + up]); }

// 종류별 모양. 반환: { group, phys: [{ r, x, y, z }], R(대략 반지름) }
export function buildDino(i) {
  const D = DINOS[i], g = new THREE.Group();
  const gold = i === 7;
  const body = gold ? mat(D.color, 'gold') : mat(D.color), belly = mat(D.belly), acc = mat(D.accent);
  let phys;
  if (i === 1 || i === 7) {             // 티라노: 큰 머리, 짧은 팔, 두 다리
    blob(g, body, 0, 0, 0, .105, .1, .09);
    blob(g, belly, .045, -.01, 0, .07, .075, .07);
    blob(g, body, .085, .105, 0, .085, .08, .08);               // 머리
    blob(g, body, .15, .085, 0, .05, .045, .055);               // 주둥이
    face(g, .1, .11, .085, .55);
    for (const s of [-1, 1]) blob(g, body, .085, .005, s * .07, .025, .018, .018, [0, 0, -.6]);   // 짧은 팔
    legs(g, body, [-.01], -.085, .05, .035, .05);
    tail(g, body, -.09, -.01, .05, .15, .2);
    for (let k = 0; k < 4; k++) cone(g, acc, .04 - k * .055, .1 - k * .012 + (k === 0 ? .06 : 0), 0, .018, .04, [0, 0, .3 * k]);
    phys = [{ r: .1, x: 0, y: 0, z: 0 }, { r: .085, x: .1, y: .1, z: 0 }, { r: .045, x: -.16, y: .015, z: 0 }];
  } else if (i === 2) {                 // 트리케라: 목주름 + 뿔 세 개, 네 다리
    blob(g, body, 0, 0, 0, .12, .085, .095);
    blob(g, belly, .02, -.03, 0, .09, .055, .075);
    blob(g, body, .115, .05, 0, .075, .07, .072);
    blob(g, mat(0x5b8fd6), .055, .1, 0, .022, .095, .1, [0, 0, .55]);          // 목주름 (뒤로 젖혀짐)
    for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.6, ux = -Math.sin(.55), uy = Math.cos(.55);
      blob(g, acc, .055 + ux * Math.cos(a) * .09, .1 + uy * Math.cos(a) * .09, Math.sin(a) * .095, .016); }
    for (const s of [-1, 1]) cone(g, acc, .13, .125, s * .035, .014, .06, [s * -.25, 0, -.5]);
    cone(g, acc, .19, .07, 0, .012, .04, [0, 0, -1.1]);
    face(g, .12, .055, .075, .55);
    legs(g, body, [-.06, .06], -.075, .055, .03, .04);
    tail(g, body, -.1, -.01, .04, .1, .1);
    phys = [{ r: .1, x: 0, y: 0, z: 0 }, { r: .075, x: .11, y: .05, z: 0 }, { r: .035, x: -.15, y: 0, z: 0 }];
  } else if (i === 3) {                 // 스테고: 등판 + 꼬리 가시
    blob(g, body, 0, 0, 0, .12, .095, .09);
    blob(g, belly, .02, -.035, 0, .095, .055, .075);
    blob(g, body, .13, .02, 0, .062, .058, .06);
    face(g, .13, .03, .062, .55);
    legs(g, body, [-.06, .06], -.08, .05, .03, .045);
    tail(g, body, -.1, .0, .045, .13, .3);
    for (let k = 0; k < 5; k++) {
      const x = .07 - k * .045, y = .08 + Math.sin((k + .5) / 5 * Math.PI) * .03;
      const p = blob(g, acc, x, y, 0, .028, .042, .01, [0, 0, (k - 2) * .18]);
    }
    for (const s of [-1, 1]) cone(g, acc, -.2, .065, s * .02, .01, .04, [s * .6, 0, .6]);
    phys = [{ r: .1, x: 0, y: .005, z: 0 }, { r: .06, x: .13, y: .02, z: 0 }, { r: .04, x: -.15, y: .03, z: 0 }];
  } else if (i === 4) {                 // 브라키오: 긴 목
    blob(g, body, 0, 0, 0, .11, .085, .085);
    blob(g, belly, .02, -.03, 0, .085, .05, .07);
    cyl(g, body, .07, .1, 0, .036, .17, [0, 0, -.45]);
    blob(g, body, .115, .2, 0, .058, .05, .052);
    blob(g, body, .16, .19, 0, .035, .03, .04);
    face(g, .12, .205, .058, .55);
    for (let k = 0; k < 4; k++) blob(g, acc, -.05 + k * .035, .06 + (k % 2) * .015, (k % 2 ? 1 : -1) * .05, .02, .012, .02);
    legs(g, body, [-.055, .055], -.075, .05, .032, .045);
    tail(g, body, -.1, -.01, .04, .14, .15);
    phys = [{ r: .095, x: 0, y: 0, z: 0 }, { r: .045, x: .07, y: .1, z: 0 }, { r: .06, x: .12, y: .2, z: 0 }, { r: .035, x: -.16, y: .01, z: 0 }];
  } else if (i === 5) {                 // 안킬로: 넓은 등껍질 + 꼬리 곤봉
    blob(g, body, 0, 0, 0, .125, .075, .105);
    blob(g, acc, 0, .03, 0, .118, .06, .1);
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; blob(g, mat(D.belly), Math.cos(a) * .07, .075, Math.sin(a) * .06, .018, .012, .018); }
    blob(g, mat(D.belly), 0, .088, 0, .02, .014, .02);
    blob(g, body, .125, .0, 0, .06, .052, .06);
    face(g, .125, .01, .06, .55);
    legs(g, body, [-.06, .06], -.065, .07, .03, .04);
    tail(g, body, -.11, -.01, .035, .1, .1);
    blob(g, acc, -.19, .005, 0, .038, .03, .045);
    phys = [{ r: .095, x: 0, y: 0, z: 0 }, { r: .055, x: .12, y: 0, z: 0 }, { r: .04, x: -.18, y: .005, z: 0 }];
  } else {                              // 프테라: 날개 + 뒤로 뻗은 볏
    blob(g, body, 0, 0, 0, .085, .09, .08);
    blob(g, belly, .035, -.01, 0, .06, .07, .065);
    blob(g, body, .06, .11, 0, .065, .062, .062);
    cone(g, acc, .13, .1, 0, .025, .08, [0, 0, -Math.PI / 2 - .1]);        // 부리
    cone(g, acc, -.01, .16, 0, .02, .09, [0, 0, Math.PI / 2 + .6]);         // 볏
    face(g, .07, .12, .065, .55);
    for (const s of [-1, 1]) {
      const wgeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      const wing = new THREE.Mesh(wgeo, acc); wing.position.set(-.01, .03, s * .11); wing.scale.set(.09, .02, .12);
      wing.rotation.set(s * .5, 0, 0); wing.castShadow = true; g.add(wing);
    }
    legs(g, body, [.0], -.085, .035, .022, .035);
    phys = [{ r: .085, x: 0, y: 0, z: 0 }, { r: .062, x: .06, y: .11, z: 0 }, { r: .04, x: 0, y: .03, z: .12 }, { r: .04, x: 0, y: .03, z: -.12 }];
  }
  // 물리 모양 중심이 모델 중심 근처가 되게 (무게중심 = 몸통)
  const R = Math.max(...phys.map(p => Math.hypot(p.x, p.y, p.z) + p.r));
  return { group: g, phys, R };
}

// 게임용: 부품을 녹여 붙인 봉제인형 모양 (인형 하나 = 천 + 눈 두 덩어리). 처음 한 번만 만들어 둠
const geoCache = {};
const scaled = (phys, R) => ({ phys: phys.map(q => ({ r: q.r * DINO_SCALE, x: q.x * DINO_SCALE, y: q.y * DINO_SCALE, z: q.z * DINO_SCALE })), R: R * DINO_SCALE });
export function dinoGeo(i) {
  if (geoCache[i]) return geoCache[i];
  const { group, phys, R } = buildDino(i);
  return (geoCache[i] = { geo: plushGeometry(group, { scale: DINO_SCALE }), ...scaled(phys, R) });
}
// 게임 시작 전에 모든 종류를 미리 만듦: Worker 여러 개로 동시에 (안 되면 그냥 여기서)
export async function prepareDinos(useWorkers = true) {
  const todo = []; for (let i = 1; i < DINOS.length; i++) if (!geoCache[i]) todo.push(i);
  if (!todo.length) return;
  let pool = [];
  if (useWorkers) try {
    const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1, todo.length));
    for (let k = 0; k < n; k++) pool.push(new Worker(new URL('./plushworker.js', import.meta.url), { type: 'module' }));
  } catch (e) { pool = []; }
  if (pool.length) {
    const parts = {}; let next = 0, done = 0;
    await new Promise((res, rej) => {
      const timer = setTimeout(() => rej(new Error('timeout')), 15000);
      const send = w => {
        if (next >= todo.length) return;
        const i = todo[next++], { group, phys, R } = buildDino(i), p = plushParts(group);
        parts[i] = { p, phys, R };
        w.postMessage({ id: i, prims: p.prims, paints: p.paints, h: PLUSH_H });
      };
      for (const w of pool) {
        w.onmessage = e => {
          const i = e.data.id, { p, phys, R } = parts[i];
          geoCache[i] = { geo: finishPlush(p, e.data, DINO_SCALE), ...scaled(phys, R) };
          if (++done === todo.length) { clearTimeout(timer); res(); } else send(w);
        };
        w.onerror = e => { clearTimeout(timer); rej(e); };
        send(w);
      }
    }).catch(() => {});
    pool.forEach(w => w.terminate());
  }
  for (const i of todo) dinoGeo(i);                // Worker가 못 한 것은 여기서
}

// 봉제 천 (밍크 원단 느낌): 가장자리에 부드러운 빛(sheen, 천 색으로 물듦) + 촘촘한 털결 요철 + 얼룩덜룩한 색 차이
// 모양에 천 무늬 좌표가 없어서 세 방향에서 비춰 입히는 방식(triplanar)으로 털결을 그림
function plushify(m, fuzzAmt, tint) {
  m.onBeforeCompile = sh => {
    sh.uniforms.fuzzMap = { value: fuzz() }; sh.uniforms.fuzzAmt = { value: fuzzAmt };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vOP = position * length(modelMatrix[0].xyz); vON = normal;   // 큰 인형도 털결 굵기는 같게`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D fuzzMap; uniform float fuzzAmt;
float triH(vec3 p, vec3 n) { vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z);
  return texture2D(fuzzMap, p.yz).r * w.x + texture2D(fuzzMap, p.xz).r * w.y + texture2D(fuzzMap, p.xy).r * w.z; }
vec3 fuzzNormal(vec3 sp, vec3 sn, vec2 dH, float fd) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp)), r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd; return normalize(abs(det) * sn - sign(det) * (dH.x * r1 + dH.y * r2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 fN = normalize(vON);
diffuseColor.rgb *= mix(0.9, 1.06, triH(vOP * 6.0, fN));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float fH = triH(vOP * 34.0, fN) * 0.6 + triH(vOP * 71.0 + 0.37, fN) * 0.4;
normal = fuzzNormal(-vViewPosition, normal, vec2(dFdx(fH), dFdy(fH)) * fuzzAmt, faceDirection);`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_SHEEN
material.sheenColor *= ${tint ? '0.3 + diffuseColor.rgb * 1.2' : 'vec3(1.0)'};
#endif`);
  };
  m.customProgramCacheKey = () => 'plush' + fuzzAmt + tint;
  return m;
}
let plushMat = null, goldMat = null, eyeMat = null;
export function dinoMaterial(i) {
  eyeMat = eyeMat || new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .1, clearcoat: 1, clearcoatRoughness: .03 });
  if (i === 7) return [goldMat || (goldMat = plushify(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, metalness: .7,
    sheen: .7, sheenRoughness: .35, sheenColor: 0xfff0b0, emissive: 0x2a1a00 }), 1.2, false)), eyeMat];
  return [plushMat || (plushMat = plushify(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .9, metalness: 0,
    sheen: 1, sheenRoughness: .42, sheenColor: 0xffffff }), 2.4, true)), eyeMat];
}

// ================= 당첨 팝업용: 입을 벌리는 공룡 (춤·포효) =================
// 종류별 머리 (face()에 준 값: 머리 중심 x·y, 반지름). 입 선 = 머리 중심보다 반지름 .1 아래, 앞쪽 = +x
const HEAD = { 1: [.1, .11, .085], 2: [.12, .055, .075], 3: [.13, .03, .062], 4: [.12, .205, .058], 5: [.125, .01, .06], 6: [.07, .12, .065], 7: [.1, .11, .085] };
// 봉제인형은 한 덩어리 천이라 턱이 따로 없음 → 정점 셰이더에서 입 선 아래·경첩 앞쪽을 경첩 둘레로 돌려 턱을 벌림.
// 벌어지며 늘어난 띠(입 선 바로 아래)는 입 안 색으로 칠함 → 입을 벌린 것처럼 보임. jaw 값(라디안)은 uniform
function addJaw(m, i, U, teeth) {
  const [hx, hy, hr] = HEAD[i].map(v => v * DINO_SCALE), K = teeth ? 4.2 / (hr * 1.2) : 0;   // K = 이빨 간격 (입 너비에 4~5개)
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.jaw = U;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
uniform float jaw; varying float vMouth, vBelow, vTooth, vJz;
const vec2 jawH = vec2(${(hx + hr * .1).toFixed(4)}, ${(hy - hr * .1).toFixed(4)});   // 경첩 (입 선 뒤쪽 끝)
const float jawBand = ${(hr * .2).toFixed(4)}, jawDeep = ${(hr * .62).toFixed(4)};
float jawW(vec3 p, out float band, out float bl, out float fd) {
  float d = jawH.y - p.y;                                  // 입 선에서 얼마나 아래인지
  float below = smoothstep(0.0, jawBand, d), deep = 1.0 - smoothstep(jawDeep - jawBand, jawDeep + jawBand, d);
  float front = smoothstep(jawH.x - jawBand, jawH.x + jawBand, p.x);
  band = front * below * (1.0 - below) * 4.0 * deep; bl = below; fd = front * deep;
  return below * deep * front; }
vec3 jawRot(vec3 v, float a, bool pt) { vec2 d = pt ? v.xy - jawH : v.xy; float c = cos(a), s = sin(a);
  d = vec2(d.x * c - d.y * s, d.x * s + d.y * c); return vec3(pt ? d + jawH : d, v.z); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
float jawBandW, jawBl, jawFd; float jawA = -jaw * jawW(position, jawBandW, jawBl, jawFd);
objectNormal = jawRot(objectNormal, jawA, false); vMouth = clamp(jawBandW * jaw * 3.0, 0.0, 1.0);
vBelow = jawBl; vTooth = jawFd * smoothstep(.2, .45, jaw); vJz = position.z;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed = jawRot(transformed, jawA, true);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying float vMouth, vBelow, vTooth, vJz;`).replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.36, .05, .09), vMouth);
float toothW = 1.0 - (vBelow - .03) / .2;                  // 윗입술에 달린 세모난 천 이빨
float tooth = ${K ? `step(.03, vBelow) * step(0.0, toothW) * step(abs(fract(vJz * ${K.toFixed(2)}) - .5), .5 * toothW) * vTooth` : '0.0'};
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, .98, .92), tooth);`);
  };
  m.customProgramCacheKey = () => 'jaw' + i + (prev ? 'p' : '');
  return m;
}
const showMats = {};
export function dinoShowMaterials(i) {             // [천, 눈·입] + 턱 각도 uniform
  if (showMats[i]) return showMats[i];
  const U = { value: 0 }, gold = i === 7;
  const cloth = gold ? plushify(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .3, metalness: .7, sheen: .7, sheenRoughness: .35, sheenColor: 0xfff0b0, emissive: 0x2a1a00 }), 1.2, false)
    : plushify(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .9, metalness: 0, sheen: 1, sheenRoughness: .42, sheenColor: 0xffffff }), 2.4, true);
  const eye = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .1, clearcoat: 1, clearcoatRoughness: .03 });
  return (showMats[i] = { mats: [addJaw(cloth, i, U, true), addJaw(eye, i, U, false)], jaw: U });
}

// 도감·당첨 그림 (작은 렌더러로 한 번씩 찍어 둠)
let iconR = null, iconScene, iconCam;
const icons = {};
export function dinoIcon(i) {
  if (icons[i]) return icons[i];
  if (!iconR) {
    iconR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    iconR.setSize(160, 160); iconR.outputColorSpace = THREE.SRGBColorSpace;
    iconScene = new THREE.Scene();
    iconScene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8ff, 1.6));
    const d = new THREE.DirectionalLight(0xffffff, 1.6); d.position.set(1, 2, 2); iconScene.add(d);
    iconCam = new THREE.PerspectiveCamera(30, 1, .1, 10);
  }
  const group = new THREE.Mesh(dinoGeo(i).geo, dinoMaterial(i));
  group.rotation.y = -.6; iconScene.add(group);
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length();
  iconCam.position.set(c.x + s * .3, c.y + s * .5, c.z + s * 1.45); iconCam.lookAt(c);
  iconR.render(iconScene, iconCam);
  icons[i] = iconR.domElement.toDataURL();
  iconScene.remove(group);
  return icons[i];
}
