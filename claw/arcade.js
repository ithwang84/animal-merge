// 오락실 분위기: 주변 방(반사·배경용), 네온 텍스처, 빛 번짐(블룸)
// 모두 직접 그린 그림 (외부 이미지 없음)
import * as THREE from 'three';
import { EffectComposer } from './lib/addons/postprocessing/EffectComposer.js';
import { RenderPass } from './lib/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './lib/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './lib/addons/postprocessing/OutputPass.js';

export function canvasTex(w, h, paint, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  paint(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// 밝기가 1보다 큰 색 (빛 번짐이 생기는 네온용)
export const hdr = (hex, k) => new THREE.Color(hex).multiplyScalar(k);

// 오락실 카펫 (어두운 바탕 + 형광 무늬)
export function paintCarpet(g, w, h) {
  g.fillStyle = '#0d0a1c'; g.fillRect(0, 0, w, h);
  const cols = ['#ff3d9a', '#2fd8ff', '#ffd23f', '#9b5cff', '#3dff9a'];
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.lineWidth = 4; g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h, c = cols[i % cols.length], k = i % 4, r = 6 + rnd() * 10;
    g.strokeStyle = c; g.fillStyle = c; g.globalAlpha = .75;
    g.beginPath();
    if (k === 0) { g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
    else if (k === 1) { g.moveTo(x - r, y + r); g.lineTo(x, y - r); g.lineTo(x + r, y + r); g.closePath(); g.stroke(); }
    else if (k === 2) { g.moveTo(x - r * 1.5, y); for (let t = 0; t <= 1; t += .1) g.lineTo(x - r * 1.5 + t * r * 3, y + Math.sin(t * Math.PI * 3) * r * .6); g.stroke(); }
    else { g.arc(x, y, r * .35, 0, Math.PI * 2); g.fill(); }
  }
  g.globalAlpha = 1;
}
// 타일 벽
function paintTiles(g, w, h, base = [28, 34, 52]) {
  const n = 8, sz = w / n;
  g.fillStyle = '#07080c'; g.fillRect(0, 0, w, h);
  let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = .85 + rnd() * .3;
    g.fillStyle = `rgb(${base[0] * v | 0},${base[1] * v | 0},${base[2] * v | 0})`;
    g.fillRect(x * sz + 2, y * sz + 2, sz - 4, sz - 4);
    g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x * sz + 2, y * sz + 2, sz - 4, 3);
  }
}
// 다른 인형뽑기 기계 유리 안 (밝은 조명 + 알록달록 인형 덩어리)
function paintPrizes(g, w, h, hue) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, `hsl(${hue},70%,78%)`); gr.addColorStop(.5, `hsl(${hue},60%,48%)`); gr.addColorStop(1, `hsl(${hue},55%,22%)`);
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  let s = hue + 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `hsl(${(hue + rnd() * 300) % 360},75%,${55 + rnd() * 20}%)`;
    g.beginPath(); g.arc(rnd() * w, h * .55 + rnd() * h * .45, 8 + rnd() * 10, 0, Math.PI * 2); g.fill();
  }
}
// 네온 글자/모양 (어두운 바탕 위 빛나는 관)
export function neonText(g, text, x, y, size, color, font = '"Black Han Sans", "Jua", sans-serif') {
  g.font = `${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.save(); g.shadowColor = color; g.shadowBlur = size * .35;
  g.strokeStyle = color; g.lineWidth = size * .11; g.strokeText(text, x, y);
  g.shadowBlur = size * .15; g.strokeText(text, x, y); g.restore();
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = size * .035; g.strokeText(text, x, y);
}

// ================= 오락실 방 → 반사·배경용 환경맵 =================
// 보는 사람(기계 가운데 높이)이 원점. 바닥 y=-2.05 (게임 장면의 받침장 바닥 높이와 맞춤)
export function buildRoomEnv(renderer) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x040308);
  const FY = -2.05, CY = 2.45, BZ = -6.5, FZ = 7.5, SX = 6.8;
  const basic = (color, k = 1, o = {}) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), ...o }); return m; };
  const box = (w, h, d, m, x, y, z, ry = 0, parent = room) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.y = ry; parent.add(o); return o; };
  const plane = (w, h, m, x, y, z, rx = 0, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0); room.add(o); return o; };

  // 바닥 카펫
  const carpet = canvasTex(512, 512, paintCarpet); carpet.wrapS = carpet.wrapT = THREE.RepeatWrapping; carpet.repeat.set(7, 7);
  plane(SX * 2, FZ - BZ, basic(0xffffff, .55, { map: carpet }), 0, FY, (FZ + BZ) / 2, -Math.PI / 2);
  // 타일 벽 (아래쪽은 더 어두운 판)
  const tiles = canvasTex(256, 256, (g, w, h) => paintTiles(g, w, h)); tiles.wrapS = tiles.wrapT = THREE.RepeatWrapping;
  const wallM = (len) => { const t = tiles.clone(); t.repeat.set(len / .9, (CY - FY) / .9); t.needsUpdate = true; return basic(0xffffff, .9, { map: t }); };
  plane(SX * 2, CY - FY, wallM(SX * 2), 0, (FY + CY) / 2, BZ);
  plane(SX * 2, CY - FY, wallM(SX * 2), 0, (FY + CY) / 2, FZ, 0, Math.PI);
  plane(FZ - BZ, CY - FY, wallM(FZ - BZ), -SX, (FY + CY) / 2, (FZ + BZ) / 2, 0, Math.PI / 2);
  plane(FZ - BZ, CY - FY, wallM(FZ - BZ), SX, (FY + CY) / 2, (FZ + BZ) / 2, 0, -Math.PI / 2);
  // 천장 + 줄지어 있는 조명판
  plane(SX * 2, FZ - BZ, basic(0x0a0a10), 0, CY, (FZ + BZ) / 2, Math.PI / 2);
  const lamp = basic(0xfff1dc, 2.4);
  for (let x = -4.5; x <= 4.6; x += 3) for (let z = -5; z <= 6.5; z += 2.4) plane(1.6, .32, lamp, x, CY - .02, z, Math.PI / 2);
  // 천장 가장자리 네온 줄
  const nPink = basic(0xff2d95, 5), nCyan = basic(0x22d8ff, 5), nViolet = basic(0x9b5cff, 5);
  box(SX * 2, .05, .05, nPink, 0, CY - .15, BZ + .05);
  box(.05, .05, FZ - BZ, nCyan, -SX + .05, CY - .15, (FZ + BZ) / 2);
  box(.05, .05, FZ - BZ, nViolet, SX - .05, CY - .15, (FZ + BZ) / 2);
  box(SX * 2, .05, .05, nCyan, 0, CY - .15, FZ - .05);

  // 다른 인형뽑기 기계들 (정면이 +z)
  const machine = (x, z, ry, hue) => {
    const g = new THREE.Group(); g.position.set(x, FY, z); g.rotation.y = ry; room.add(g);
    const paint = basic(new THREE.Color().setHSL(hue / 360, .6, .18), 1);
    box(1.3, .95, 1.2, paint, 0, .475, 0, 0, g);
    const inside = canvasTex(128, 128, (c, w, h) => paintPrizes(c, w, h, hue));
    box(1.2, 1.25, 1.1, basic(0xffffff, .75, { map: inside }), 0, .95 + .625, 0, 0, g);
    const sign = basic(new THREE.Color().setHSL(hue / 360, 1, .55), 2.2);
    box(1.32, .34, 1.22, sign, 0, 2.2 + .17, 0, 0, g);
    const led = basic(new THREE.Color().setHSL(((hue + 40) % 360) / 360, 1, .6), 6);
    for (const sx of [-1, 1]) box(.035, 1.3, .035, led, sx * .64, .95 + .65, .6, 0, g);
    box(1.3, .035, .035, led, 0, .95, .62, 0, g);
    box(.3, .16, .02, basic(0x111111), -.3, .45, .61, 0, g);                 // 배출구 문
  };
  const hues = [330, 190, 50, 280, 140, 15, 210, 300];
  [-4.6, -3, -1.4, 1.4, 3, 4.6].forEach((x, i) => machine(x, BZ + .9, 0, hues[i % hues.length]));
  [-3.8, -1.9, 0, 1.9, 3.8].forEach((z, i) => { machine(-SX + .9, z, Math.PI / 2, hues[(i + 3) % hues.length]); machine(SX - .9, z, -Math.PI / 2, hues[(i + 5) % hues.length]); });
  [-3, 3].forEach((x, i) => machine(x, FZ - 1, Math.PI, hues[(i + 2) % hues.length]));
  // 뒤쪽(보는 사람 뒤) 입구: 밝은 문
  plane(1.6, 2.3, basic(0xffe6c8, .6), 0, FY + 1.15, FZ - .02, 0, Math.PI);

  // 벽 위쪽 네온 간판
  const signTex = canvasTex(1024, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    neonText(g, 'GAME ZONE', w / 2, h / 2, 150, '#ff3d9a', '"Black Han Sans", sans-serif');
  });
  plane(4.2, 1.05, basic(0xffffff, 3, { map: signTex, blending: THREE.AdditiveBlending, transparent: true }), 0, 1.3, BZ + .03);
  const starTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2, h / 2); g.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 45 : 100, a = i / 10 * Math.PI * 2 - Math.PI / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.shadowColor = '#ffd23f'; g.shadowBlur = 30; g.strokeStyle = '#ffd23f'; g.lineWidth = 12; g.stroke(); g.restore();
  });
  const starM = basic(0xffffff, 3, { map: starTex, blending: THREE.AdditiveBlending, transparent: true });
  plane(1.1, 1.1, starM, -4.3, 1.4, BZ + .03); plane(1.1, 1.1, starM, 4.3, 1.4, BZ + .03);
  const sideTex = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); neonText(g, '인형뽑기', w / 2, h / 2, 160, '#2fd8ff'); });
  plane(3.4, .85, basic(0xffffff, 3, { map: sideTex, blending: THREE.AdditiveBlending, transparent: true }), -SX + .03, 1.35, -.5, 0, Math.PI / 2);
  const side2 = canvasTex(1024, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); neonText(g, 'PLAY ★ WIN', w / 2, h / 2, 140, '#9b5cff', '"Black Han Sans", sans-serif'); });
  plane(3.4, .85, basic(0xffffff, 3, { map: side2, blending: THREE.AdditiveBlending, transparent: true }), SX - .03, 1.35, -.5, 0, -Math.PI / 2);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(room, 0, .1, 40);
  pmrem.dispose();
  room.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  return rt.texture;
}

// ================= 빛 번짐 (고화질일 때만) =================
export function makeComposer(renderer, scene, camera) {
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .45, .4, 1.0);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, bloom };
}
