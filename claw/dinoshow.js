// 당첨 팝업의 3D 공룡: 춤추기 또는 입 벌리고 포효하기 (둘 중 무작위)
// 작은 렌더러 하나를 만들어 두고 팝업마다 다시 씀. WebGL이 안 되면 null을 돌려줌 → 그림으로 대신
import * as THREE from 'three';
import { dinoGeo, dinoShowMaterials } from './dinos.js';

let R = null, scene, cam, holder, spin, shadow, mesh = null, cur = null, raf = 0, act = 'roar', t0 = 0, base = null;
const ease = k => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k;

function init() {
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return false; }
  R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8c8ff, 1.5));
  const d = new THREE.DirectionalLight(0xffffff, 1.7); d.position.set(1.5, 2.5, 2.5); scene.add(d);
  const rim = new THREE.DirectionalLight(0xffc8ff, .8); rim.position.set(-2, 1, -1.5); scene.add(rim);
  cam = new THREE.PerspectiveCamera(30, 1, .05, 20);
  holder = new THREE.Group(); spin = new THREE.Group(); holder.add(spin); scene.add(holder);
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; scene.add(shadow);
  return true;
}

// el 안에 공룡 lv를 띄움. 성공하면 true
export function showDino(el, lv, w = 250, h = 210) {
  if (!R && !init()) return false;
  if (mesh) spin.remove(mesh);
  const G = dinoGeo(lv); cur = dinoShowMaterials(lv);
  mesh = new THREE.Mesh(G.geo, cur.mats); spin.add(mesh);
  mesh.rotation.y = -.75;                               // 얼굴(+x)이 비스듬히 이쪽을 보게
  mesh.position.set(0, 0, 0); mesh.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(mesh), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  mesh.position.set(-c.x, -box.min.y, -c.z);            // 발바닥이 y=0, 가운데가 원점
  base = { h: s.y, r: Math.max(s.x, s.z) };
  shadow.scale.set(base.r * 1.3, base.r * 1.0, 1);
  const size = Math.max(s.y * 1.3, base.r * 1.2);      // 뛰어오르고 커지고 빙글 도는 만큼만 여유
  cam.aspect = w / h; cam.updateProjectionMatrix();
  const dist = size / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.05;
  cam.position.set(0, s.y * .7 + dist * .16, dist); cam.lookAt(0, s.y * .58, 0);
  R.setSize(w, h); el.appendChild(R.domElement);
  play(Math.random() < .5 ? 'dance' : 'roar');
  if (!raf) raf = requestAnimationFrame(frame);
  return true;
}
export function play(kind) { act = kind; t0 = performance.now(); return kind; }
export function stopDino() { if (raf) cancelAnimationFrame(raf); raf = 0; if (R && R.domElement.parentNode) R.domElement.remove(); }

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!R.domElement.isConnected || !R.domElement.offsetParent) { stopDino(); return; }   // 팝업이 닫힘(지워졌거나 숨겨짐) → 그만 그림 (발열)
  draw(now);
}
// 시험용: kind 동작의 t초 모습을 찍어 그림 주소로
export function snapDino(kind, t) { act = kind; t0 = performance.now() - t * 1000; draw(performance.now()); return R.domElement.toDataURL(); }
function draw(now) {
  const t = (now - t0) / 1000, H = base.h;
  let y = 0, rz = 0, ry = 0, sc = 1, sy = 1, jaw = 0, x = 0;
  if (act === 'roar') {                                    // 숨 들이쉬며 웅크림 → 앞으로 내밀며 크아앙(입 크게) → 부르르 → 입 다묾
    if (t < .35) { const k = ease(t / .35); rz = .3 * k; sy = 1 - .07 * k; jaw = .12 * k; }
    else if (t < .5) { const k = ease((t - .35) / .15); rz = lerp(.3, -.14, k); sc = lerp(1, 1.12, k); sy = lerp(.93, 1, k); jaw = lerp(.12, .75, k); }
    else if (t < 1.35) { rz = -.14 + Math.sin(t * 55) * .025; ry = Math.sin(t * 43) * .07; x = Math.sin(t * 61) * H * .015; sc = 1.12; jaw = .75 + Math.sin(t * 31) * .06; }
    else if (t < 1.8) { const k = ease((t - 1.35) / .45); rz = lerp(-.14, 0, k); sc = lerp(1.12, 1, k); jaw = lerp(.75, 0, k); }
    else { y = Math.sin((t - 1.8) * 3) * H * .02; ry = Math.sin((t - 1.8) * 1.6) * .15; }
  } else {                                                 // 춤: 박자에 맞춰 통통 뛰며 좌우로 흔들고, 입을 벙긋벙긋 (노래), 마지막에 한 바퀴
    const B = .36, ph = t / B, hop = Math.abs(Math.sin(Math.PI * ph));
    if (t < B * 8) {
      y = hop * H * .16; sy = 1 + (hop - .5) * .1; rz = Math.sin(Math.PI * ph) * .22 * (Math.floor(ph) % 2 ? -1 : 1);
      ry = Math.sin(Math.PI * ph / 2) * .45; jaw = Math.max(0, Math.sin(2 * Math.PI * ph)) * .35;
      if (t > B * 6) ry += ease((t - B * 6) / (B * 2)) * Math.PI * 2;    // 한 바퀴 빙글
    } else { const u = t - B * 8; y = Math.sin(u * 3) * H * .02; ry = Math.sin(u * 1.6) * .15; }
  }
  holder.position.set(x, y, 0); holder.rotation.set(0, 0, rz); holder.scale.set(sc, sc * sy, sc);
  spin.rotation.y = ry;
  cur.jaw.value = jaw;
  const k = 1 / (1 + y / H * 3); shadow.scale.set(base.r * 1.3 * k, base.r * k, 1); shadow.material.opacity = k;
  R.render(scene, cam);
}
