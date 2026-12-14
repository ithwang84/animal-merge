// 공룡 봉제인형 (직접 디자인한 귀여운 2등신 공룡들)
// 앞쪽 = +x, 위 = +y. 크기 단위 m. 물리는 공 여러 개를 붙인 모양(phys)으로 처리
import * as THREE from 'three';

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
  const black = mat(0x2b2230, 'eye'), white = mat(0xffffff, 'eye'), pink = mat(0xff9fb4);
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

// 게임용: 부품을 하나로 합친 모양 (인형 하나 = 그리기 한 번). 색은 꼭짓점 색으로
const geoCache = {};
export function dinoGeo(i) {
  if (geoCache[i]) return geoCache[i];
  const { group, phys, R } = buildDino(i);
  group.updateMatrixWorld(true);
  const pos = [], nor = [], uv = [], col = [], idx = [], m3 = new THREE.Matrix3(), v = new THREE.Vector3();
  let off = 0;
  const meshes = []; group.traverse(o => { if (o.isMesh) meshes.push(o); });
  meshes.sort((a, b) => (a.material.userData.eye ? 1 : 0) - (b.material.userData.eye ? 1 : 0));   // 천 먼저, 눈은 뒤에 (따로 반짝이는 재질)
  let clothIdx = -1;
  meshes.forEach(o => {
    if (o.material.userData.eye && clothIdx < 0) clothIdx = idx.length;
    const g = o.geometry, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, c = o.material.color;
    m3.getNormalMatrix(o.matrixWorld);
    for (let k = 0; k < P.count; k++) {
      v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); pos.push(v.x, v.y, v.z);
      v.fromBufferAttribute(N, k).applyMatrix3(m3).normalize(); nor.push(v.x, v.y, v.z);
      uv.push(U ? U.getX(k) : 0, U ? U.getY(k) : 0); col.push(c.r, c.g, c.b);
    }
    if (g.index) for (let k = 0; k < g.index.count; k++) idx.push(g.index.getX(k) + off);
    else for (let k = 0; k < P.count; k++) idx.push(k + off);
    off += P.count;
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx); geo.computeBoundingSphere();
  if (clothIdx < 0) clothIdx = idx.length;
  geo.addGroup(0, clothIdx, 0); geo.addGroup(clothIdx, idx.length - clothIdx, 1);
  return (geoCache[i] = { geo, phys, R });
}
// 봉제 천: 보송한 털 (가장자리에 부드러운 빛, sheen) + 털 결 요철. 눈: 반짝이는 플라스틱 단추
let plushMat = null, goldMat = null, eyeMat = null;
export function dinoMaterial(i) {
  eyeMat = eyeMat || new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .12, clearcoat: 1, clearcoatRoughness: .04 });
  if (i === 7) return [goldMat || (goldMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: fabric(), bumpMap: fuzz(), bumpScale: 1.5,
    roughness: .32, metalness: .75, sheen: .6, sheenRoughness: .4, sheenColor: 0xfff0b0, emissive: 0x3a2400 })), eyeMat];
  return [plushMat || (plushMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: fabric(), bumpMap: fuzz(), bumpScale: 2.5,
    roughness: .88, metalness: 0, sheen: 1, sheenRoughness: .5, sheenColor: 0x8a8a8a })), eyeMat];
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
  const { group } = buildDino(i);
  group.rotation.y = -.6; iconScene.add(group);
  const box = new THREE.Box3().setFromObject(group), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()).length();
  iconCam.position.set(c.x + s * .3, c.y + s * .5, c.z + s * 1.45); iconCam.lookAt(c);
  iconR.render(iconScene, iconCam);
  icons[i] = iconR.domElement.toDataURL();
  iconScene.remove(group);
  return icons[i];
}
