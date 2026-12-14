// 몽글몽글 동물원 캐릭터 그림 (zodiac/index.html 에서 떼어 옴)
// window.CHARS = { DANGO, MAX, PARTS, HALF_W, TOP, drawPiece }
(() => {
  const DANGO = [
    null,
    { name: '쥐', s: 12, pts: 0, ear: 'mouse', custom: 'mouse', color: '#cfc7d6', shade: '#8f86a0' },
    { name: '소', s: 15, pts: 5, ear: 'cow', custom: 'cow', color: '#fffaf2', shade: '#b8a898', patch: '#5a4a48' },
    { name: '호랑이', s: 18, pts: 10, ear: 'round', custom: 'tiger', color: '#ffb347', shade: '#c97a20' },
    { name: '토끼', s: 22, pts: 20, ear: 'bunny', custom: 'bunny', color: '#ffffff', shade: '#d2c7de' },
    { name: '용', s: 26, pts: 35, ear: 'cow', custom: 'dragon', color: '#7fd0a8', shade: '#4fa080' },
    { name: '뱀', s: 30, pts: 60, ear: 'none', custom: 'snake', color: '#a8d870', shade: '#6f9a40', patch: '#7fb850' },
    { name: '말', s: 34, pts: 100, ear: 'soft', custom: 'horse', color: '#c98a55', shade: '#8a5a32', mane: '#6b4228' },
    { name: '양', s: 38, pts: 160, ear: 'none', custom: 'sheep', color: '#fffdf6', shade: '#c8b8a0', face: '#f3d6b8' },
    { name: '원숭이', s: 42, pts: 250, ear: 'side', custom: 'monkey', color: '#b07a4e', shade: '#7a5030', face: '#f6d6b0' },
    { name: '닭', s: 46, pts: 400, ear: 'comb', custom: 'rooster', color: '#ffffff', shade: '#d8c8b0' },
    { name: '개', s: 51, pts: 650, ear: 'flop', custom: 'dog', color: '#f6dcaa', shade: '#c9b49a', earColor: '#8a5a3a', patch: '#c08a55', rim: '#b98a5a' },
    { name: '돼지', s: 56, pts: 1000, ear: 'pig', custom: 'pig', color: '#ffc2cf', shade: '#e08aa0' },
    { name: '장화 신은 고양이', s: 61, pts: 1600, ear: 'hat', custom: 'puss', color: '#c9cbd8', shade: '#8e90a0', stripe: '#9a9cae', hat: '#6a3a5a', feather: '#ffe9f0' },
  ];
  const SIZE = 1.35;         // 동물 크기 배율 (크게 하려면 숫자를 올리기)
  DANGO.forEach(d => { if (d) d.s = Math.round(d.s * SIZE); });
  const MAX = DANGO.length - 1;
  const MAX_BONUS = 5000;    // 고양이 두 마리가 만나면 사라지며 보너스
  const BOUNCE = 0.15;       // 튀는 정도 (0 = 안 튐, 1 = 끝없이 튐)

  // ---- 충돌 모양 : 머리(원) + 작고 둥근 귀(원) ----  (머리 중심 기준 좌표)
  function partsOf(lv) {
    const d = DANGO[lv], s = d.s, P = [{ x: 0, y: 0, r: s }];
    const pair = (x, y, r) => { P.push({ x: -x, y, r }, { x, y, r }); };
    switch (d.ear) {
      case 'round': pair(s * .64, -s * .64, s * .27); break;
      case 'soft':  pair(s * .56, -s * .68, s * .27); break;
      case 'fox':   pair(s * .56, -s * .72, s * .3); break;
      case 'flop':  pair(s * .86, -s * .1, s * .26); break;
      case 'koala': pair(s * .78, -s * .42, s * .34); break;
      case 'tuft':  pair(s * .56, -s * .76, s * .19); break;
      case 'bunny': pair(s * .32, -s * 1.0, s * .22); pair(s * .36, -s * 1.3, s * .2); break;
      case 'mouse': pair(s * .68, -s * .6, s * .34); break;
      case 'cow':   pair(s * .5, -s * .88, s * .16); pair(s * .9, -s * .25, s * .2); break;
      case 'side':  pair(s * .92, -s * .05, s * .28); break;
      case 'comb':  P.push({ x: 0, y: -s * 1.12, r: s * .21 }); pair(s * .22, -s * 1.0, s * .18); break;
      case 'pig':   pair(s * .58, -s * .72, s * .22); break;
      case 'hat':   P.push({ x: 0, y: -s * .98, r: s * .34 }); pair(s * .58, -s * .78, s * .18); pair(s * .74, -s * .62, s * .2); break;
    }
    return P;
  }
  const PARTS = [null], HALF_W = [null], TOP = [null], EXT = [null];
  for (let lv = 1; lv <= MAX; lv++) {
    const P = partsOf(lv);
    PARTS[lv] = P;
    HALF_W[lv] = Math.max(...P.map(p => Math.abs(p.x) + p.r));
    TOP[lv] = Math.min(...P.map(p => p.y - p.r));
    EXT[lv] = Math.max(...P.map(p => Math.hypot(p.x, p.y) + p.r));
  }

  // ---- 그리기 (머리 중심 (0,0) 기준) ----
  function circle(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); }
  function oval(g, x, y, rx, ry, rot = 0) { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
  // 끝이 둥근 귀 (아래 폭 w, 높이 h, 기울기 tilt)
  function softEar(g, cx, cy, w, h, tilt) {
    g.save(); g.translate(cx, cy); g.rotate(tilt);
    g.beginPath();
    g.moveTo(-w / 2, h * .35);
    g.bezierCurveTo(-w * .55, -h * .2, -w * .25, -h * .62, 0, -h * .62);
    g.bezierCurveTo(w * .25, -h * .62, w * .55, -h * .2, w / 2, h * .35);
    g.closePath();
    g.restore();
  }
  function sparkle(g, x, y, s, c = '#fff6c2') {
    g.fillStyle = c; g.beginPath();
    g.moveTo(x, y - s); g.quadraticCurveTo(x, y, x + s, y); g.quadraticCurveTo(x, y, x, y + s);
    g.quadraticCurveTo(x, y, x - s, y); g.quadraticCurveTo(x, y, x, y - s);
    g.fill();
  }
  function fillStroke(g, fill, stroke, lw = 3) {
    g.fillStyle = fill; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
  }

  function drawEars(g, d, s, front) {
    const ec = d.earColor || d.color, inner = d.inner || '#ffc6d3';
    for (const sx of [-1, 1]) {
      switch (d.ear) {
        case 'round':
          if (front) break;
          circle(g, sx * s * .64, -s * .64, s * .27); fillStroke(g, ec, d.shade);
          circle(g, sx * s * .64, -s * .64, s * .15); g.fillStyle = inner; g.fill();
          break;
        case 'soft': case 'fox': {
          if (front) break;
          const k = d.ear === 'fox' ? 1.15 : 1;
          softEar(g, sx * s * .56, -s * .66, s * .62 * k, s * .78 * k, sx * .35);
          fillStroke(g, ec, d.shade);
          softEar(g, sx * s * .56, -s * .63, s * .32 * k, s * .45 * k, sx * .35);
          g.fillStyle = inner; g.fill();
          break;
        }
        case 'flop':
          if (!front) break;
          oval(g, sx * s * .84, -s * .08, s * .25, s * .4, -sx * .3); fillStroke(g, ec, d.shade);
          break;
        case 'koala':
          if (front) break;
          circle(g, sx * s * .78, -s * .42, s * .34); fillStroke(g, d.color, d.shade);
          circle(g, sx * s * .78, -s * .4, s * .2); g.fillStyle = inner; g.fill();
          break;
        case 'tuft':
          if (front) break;
          softEar(g, sx * s * .56, -s * .74, s * .36, s * .5, sx * .45);
          fillStroke(g, d.color, d.shade);
          break;
        case 'bunny':
          if (front) break;
          g.save(); g.translate(sx * s * .34, -s * 1.12); g.rotate(sx * .1);
          oval(g, 0, 0, s * .21, s * .4); fillStroke(g, ec, d.shade);
          oval(g, 0, s * .03, s * .1, s * .28); g.fillStyle = inner; g.fill();
          g.restore();
          break;
      }
    }
  }

  // ---- 캐릭터별 눈 모양 ----
  //   big(초롱초롱) bead(콩알) bean(세로 콩) happy(^ ^) puppy(왕눈) sly(치켜뜬 눈)
  //   sleepy(‿ ‿ 졸린 눈) wide(동그란 점) panda shiny(반짝 큰 눈) wink(윙크) owl lash(속눈썹)
  const EYE_SCALE = 1.45;   // 눈 크기 배율 (크게 하려면 숫자를 올리기)
  function drawEyes(g, d, r0, fy, eyeX, eyeC) {
    const style = d.eye || 'big';
    const r = r0 * EYE_SCALE;           // 눈 크기 계산용
    eyeX = eyeX * (1 + (EYE_SCALE - 1) * .35);   // 눈이 커진 만큼 살짝 벌리기
    const lineEye = (ex, up) => {      // 선으로 그린 눈: up=true 는 ^ , false 는 ‿
      g.strokeStyle = eyeC; g.lineWidth = Math.max(1.6, r * .055); g.lineCap = 'round';
      g.beginPath();
      if (up) g.arc(ex, fy + r * .05, r * .095, Math.PI * 1.15, Math.PI * 1.85);
      else g.arc(ex, fy - r * .05, r * .095, Math.PI * .15, Math.PI * .85);
      g.stroke();
    };
    const dotEye = (ex, rx, ry, hl = 1, rot = 0) => {
      oval(g, ex, fy, rx, ry, rot); g.fillStyle = eyeC; g.fill();
      g.fillStyle = '#fff';
      if (hl >= 1) { circle(g, ex + rx * .32, fy - ry * .36, Math.max(.8, rx * .38)); g.fill(); }
      if (hl >= 2) { circle(g, ex - rx * .3, fy + ry * .34, Math.max(.6, rx * .17)); g.fill(); }
      if (hl >= 3) { circle(g, ex + rx * .05, fy + ry * .1, Math.max(.5, rx * .12)); g.fill(); }
    };
    for (const sx of [-1, 1]) {
      const ex = sx * eyeX;
      switch (style) {
        case 'bead':   dotEye(ex, r * .075, r * .08, 1); break;
        case 'bean':   dotEye(ex, r * .08, r * .14, 2); break;
        case 'happy':  lineEye(ex, true); break;
        case 'sleepy': lineEye(ex, false); break;
        case 'puppy':  dotEye(ex * 1.05, r * .135, r * .14, 2); break;
        case 'sly':    dotEye(ex, r * .115, r * .065, 1, -sx * .35); break;
        case 'wide':   dotEye(ex * 1.18, r * .075, r * .1, 1); break;
        case 'shiny':  dotEye(ex, r * .115, r * .135, 3); break;
        case 'wink':
          if (sx > 0) lineEye(ex, true); else dotEye(ex, r * .1, r * .12, 2);
          break;
        case 'panda':
          oval(g, ex, fy, r * .1, r * .12); g.fillStyle = '#fff'; g.fill();
          oval(g, ex + sx * r * .01, fy + r * .015, r * .065, r * .08); g.fillStyle = eyeC; g.fill();
          circle(g, ex + r * .025, fy - r * .03, r * .025); g.fillStyle = '#fff'; g.fill();
          break;
        case 'owl':
          dotEye(ex, r * .13, r * .14, 2);
          break;
        case 'lash':
          dotEye(ex, r * .1, r * .12, 2);
          g.strokeStyle = eyeC; g.lineWidth = Math.max(1.2, r * .03); g.lineCap = 'round';
          for (const k of [0, 1, 2]) {
            const a = -Math.PI / 2 + sx * (.55 + k * .3);
            g.beginPath();
            g.moveTo(ex + Math.cos(a) * r * .1, fy + Math.sin(a) * r * .12);
            g.lineTo(ex + Math.cos(a) * r * .17, fy + Math.sin(a) * r * .19);
            g.stroke();
          }
          break;
        case 'calm':   // 작은 눈 + 눈썹
          dotEye(ex, r * .075, r * .075, 0);
          g.strokeStyle = eyeC; g.lineWidth = Math.max(1.2, r * .035); g.lineCap = 'round';
          g.beginPath(); g.moveTo(ex + sx * r * .08, fy - r * .15); g.lineTo(ex - sx * r * .07, fy - r * .19); g.stroke();
          break;
        default:       dotEye(ex, r * .115, r * .135, 2);   // big
      }
    }
  }

  // ================= 일러스트 스타일 캐릭터 (고양이 / 강아지 / 펭귄) =================
  //   굵은 갈색 외곽선 + 큰 눈(색 테두리 + 반짝점) + 빗금 볼터치
  const OUT = '#a08470';   // 캐릭터 테두리 색 (진하게 하려면 #4a3328)
  function cEye(g, x, y, s, rim) {            // 큰 눈: 진한 눈동자 + 아래쪽 색 테두리 + 하이라이트
    g.save();
    oval(g, x, y, s * .17, s * .19); g.fillStyle = '#3a2820'; g.fill();
    oval(g, x, y, s * .17, s * .19); g.clip();
    circle(g, x + s * .05, y + s * .13, s * .14); g.fillStyle = rim; g.fill();
    circle(g, x + s * .02, y + s * .02, s * .145); g.fillStyle = '#3a2820'; g.fill();
    g.restore();
    circle(g, x - s * .05, y - s * .07, s * .05); g.fillStyle = '#fff'; g.fill();
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = Math.max(1, s * .025); g.lineCap = 'round';
    g.beginPath(); g.moveTo(x + s * .05, y + s * .09); g.lineTo(x + s * .1, y + s * .06); g.stroke();
  }
  function cBlush(g, x, y, s) {               // 빗금 볼터치
    oval(g, x, y, s * .17, s * .1); g.fillStyle = 'rgba(255,140,150,.45)'; g.fill();
    g.strokeStyle = 'rgba(225,105,120,.55)'; g.lineWidth = Math.max(1, s * .02); g.lineCap = 'round';
    for (const k of [-1, 0, 1]) {
      g.beginPath(); g.moveTo(x + k * s * .06 - s * .02, y + s * .04); g.lineTo(x + k * s * .06 + s * .02, y - s * .04); g.stroke();
    }
  }
  function cMouth(g, s, y, nose) {            // 분홍 코 + ㅅ 입
    g.beginPath();
    g.moveTo(-s * .06, y - s * .035); g.quadraticCurveTo(0, y - s * .05, s * .06, y - s * .035);
    g.quadraticCurveTo(s * .02, y + s * .04, 0, y + s * .045); g.quadraticCurveTo(-s * .02, y + s * .04, -s * .06, y - s * .035);
    g.fillStyle = nose; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(0, y + s * .045); g.lineTo(0, y + s * .1);
    g.moveTo(-s * .1, y + s * .14); g.quadraticCurveTo(-s * .04, y + s * .14, 0, y + s * .1);
    g.quadraticCurveTo(s * .04, y + s * .14, s * .1, y + s * .14);
    g.stroke();
  }

  function catHead(g, s) {                    // 귀가 이어진 넓적한 고양이 얼굴
    g.beginPath();
    g.moveTo(-s * .98, s * .12);
    g.bezierCurveTo(-s * 1.02, -s * .3, -s * .92, -s * .55, -s * .8, -s * .66);
    g.quadraticCurveTo(-s * .84, -s * .98, -s * .66, -s * 1.0);
    g.quadraticCurveTo(-s * .52, -s * .98, -s * .34, -s * .82);
    g.quadraticCurveTo(0, -s * .93, s * .34, -s * .82);
    g.quadraticCurveTo(s * .52, -s * .98, s * .66, -s * 1.0);
    g.quadraticCurveTo(s * .84, -s * .98, s * .8, -s * .66);
    g.bezierCurveTo(s * .92, -s * .55, s * 1.02, -s * .3, s * .98, s * .12);
    g.bezierCurveTo(s * .96, s * .72, s * .52, s * .97, 0, s * .97);
    g.bezierCurveTo(-s * .52, s * .97, -s * .96, s * .72, -s * .98, s * .12);
    g.closePath();
  }
  function drawCat(g, d, s) {
    const lw = Math.max(1.8, s * .06);
    catHead(g, s); g.fillStyle = d.color; g.fill();
    g.save(); catHead(g, s); g.clip();
    // 흰 주둥이 + 턱
    oval(g, 0, s * .62, s * .55, s * .45); g.fillStyle = '#fffdf8'; g.fill();
    // 이마 줄무늬
    g.fillStyle = d.stripe;
    for (const [x, w, h] of [[0, .07, .42], [-.2, .06, .3], [.2, .06, .3]]) {
      g.beginPath(); g.ellipse(x * s, -s * .72, w * s, h * s, x * .9, 0, Math.PI * 2); g.fill();
    }
    // 볼 줄무늬
    g.strokeStyle = d.stripe; g.lineWidth = s * .06; g.lineCap = 'round';
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.moveTo(sx * s * 1.0, s * (.05 + k * .16)); g.lineTo(sx * s * .8, s * (.08 + k * .16)); g.stroke();
    }
    g.restore();
    // 귀 안쪽
    g.fillStyle = '#ffb3bd';
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * s * .76, -s * .7); g.quadraticCurveTo(sx * s * .75, -s * .92, sx * s * .65, -s * .92);
      g.quadraticCurveTo(sx * s * .55, -s * .9, sx * s * .46, -s * .8); g.closePath(); g.fill();
    }
    catHead(g, s); g.strokeStyle = OUT; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke();
    // 얼굴
    cEye(g, -s * .38, s * .1, s, d.rim); cEye(g, s * .38, s * .1, s, d.rim);
    cBlush(g, -s * .58, s * .42, s); cBlush(g, s * .58, s * .42, s);
    cMouth(g, s, s * .36, '#ffa0ae');
    // 수염
    g.strokeStyle = '#fff'; g.lineWidth = Math.max(1, s * .028); g.lineCap = 'round';
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.moveTo(sx * s * .82, s * (.36 + k * .1)); g.lineTo(sx * s * 1.1, s * (.3 + k * .14)); g.stroke();
    }
  }

  function drawDog(g, d, s) {
    const lw = Math.max(1.8, s * .06);
    // 머리
    oval(g, 0, 0, s * .98, s * .95); g.fillStyle = d.color; g.fill();
    g.save(); oval(g, 0, 0, s * .98, s * .95); g.clip();
    oval(g, s * .38, -s * .05, s * .32, s * .3); g.fillStyle = d.patch; g.fill();        // 한쪽 눈 얼룩
    oval(g, 0, s * .55, s * .5, s * .38); g.fillStyle = '#fffdf8'; g.fill();          // 흰 주둥이
    g.restore();
    oval(g, 0, 0, s * .98, s * .95); g.strokeStyle = OUT; g.lineWidth = lw; g.stroke();
    // 처진 귀
    for (const sx of [-1, 1]) {
      g.beginPath();
      g.moveTo(sx * s * .42, -s * .82);
      g.bezierCurveTo(sx * s * 1.05, -s * .9, sx * s * 1.22, -s * .05, sx * s * .98, s * .34);
      g.bezierCurveTo(sx * s * .82, s * .5, sx * s * .6, s * .25, sx * s * .64, -s * .2);
      g.quadraticCurveTo(sx * s * .62, -s * .55, sx * s * .42, -s * .82);
      g.closePath();
      g.fillStyle = d.earColor; g.fill();
      g.strokeStyle = OUT; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke();
    }
    // 눈 + 눈썹 점
    cEye(g, -s * .36, s * .08, s, d.rim); cEye(g, s * .36, s * .08, s, d.rim);
    g.fillStyle = d.earColor;
    for (const sx of [-1, 1]) { oval(g, sx * s * .32, -s * .2, s * .07, s * .045, sx * .2); g.fill(); }
    cBlush(g, -s * .6, s * .4, s); cBlush(g, s * .6, s * .4, s);
    // 큰 코 + 메롱
    g.beginPath();
    g.moveTo(-s * .12, s * .3); g.quadraticCurveTo(0, s * .25, s * .12, s * .3);
    g.quadraticCurveTo(s * .1, s * .42, 0, s * .44); g.quadraticCurveTo(-s * .1, s * .42, -s * .12, s * .3);
    g.fillStyle = '#3a2820'; g.fill();
    oval(g, -s * .04, s * .31, s * .035, s * .02); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill();
    oval(g, 0, s * .6, s * .075, s * .09); g.fillStyle = '#ff8fa8'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, s * .44); g.lineTo(0, s * .5);
    g.moveTo(-s * .13, s * .52); g.quadraticCurveTo(-s * .05, s * .56, 0, s * .5);
    g.quadraticCurveTo(s * .05, s * .56, s * .13, s * .52);
    g.stroke();
  }

  function drawPenguin(g, d, s) {
    const lw = Math.max(1.8, s * .06);
    // 날개 (뒤)
    for (const sx of [-1, 1]) {
      oval(g, sx * s * .95, s * .35, s * .16, s * .3, sx * .55);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lw; g.stroke();
    }
    // 머리
    circle(g, 0, 0, s * .97); g.fillStyle = d.color; g.fill();
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    // 하트 모양 흰 얼굴
    g.beginPath();
    g.moveTo(0, -s * .32);
    g.bezierCurveTo(-s * .2, -s * .62, -s * .92, -s * .52, -s * .82, s * .15);
    g.bezierCurveTo(-s * .75, s * .7, -s * .3, s * .95, 0, s * .95);
    g.bezierCurveTo(s * .3, s * .95, s * .75, s * .7, s * .82, s * .15);
    g.bezierCurveTo(s * .92, -s * .52, s * .2, -s * .62, 0, -s * .32);
    g.fillStyle = '#fffdf8'; g.fill();
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lw; g.stroke();
    // 머리 위 삐침 털
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.5, s * .05); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(-s * .02, -s * .96); g.quadraticCurveTo(-s * .1, -s * 1.15, -s * .02, -s * 1.2);
    g.moveTo(s * .05, -s * .96); g.quadraticCurveTo(s * .12, -s * 1.1, s * .2, -s * 1.1);
    g.stroke();
    // 눈 / 볼 / 부리
    cEye(g, -s * .36, s * .12, s, d.rim); cEye(g, s * .36, s * .12, s, d.rim);
    cBlush(g, -s * .58, s * .45, s); cBlush(g, s * .58, s * .45, s);
    g.beginPath();
    g.moveTo(-s * .12, s * .33); g.quadraticCurveTo(0, s * .27, s * .12, s * .33);
    g.quadraticCurveTo(s * .05, s * .48, 0, s * .5); g.quadraticCurveTo(-s * .05, s * .48, -s * .12, s * .33);
    g.fillStyle = '#ffab45'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .035); g.lineJoin = 'round'; g.stroke();
  }
  // ---- 나머지 11종 (같은 일러스트 스타일) ----
  function lwOf(s) { return Math.max(1.8, s * .06); }
  function outCircle(g, x, y, r, fill, s) {
    circle(g, x, y, r); g.fillStyle = fill; g.fill();
    g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
  }
  function outOval(g, x, y, rx, ry, rot, fill, s) {
    oval(g, x, y, rx, ry, rot); g.fillStyle = fill; g.fill();
    g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
  }
  function roundEars(g, s, color, inner, x = .64, y = -.64, r = .27) {
    for (const sx of [-1, 1]) {
      outCircle(g, sx * s * x, s * y, s * r, color, s);
      circle(g, sx * s * x, s * y, s * r * .55); g.fillStyle = inner; g.fill();
    }
  }
  function eyes(g, s, y, rim, k = 1, gap = .37, ring) {
    for (const sx of [-1, 1]) {
      if (ring) { circle(g, sx * s * gap, y, s * .2 * k); g.fillStyle = ring; g.fill(); }
      cEye(g, sx * s * gap, y, s * k, rim);
    }
  }
  function blush(g, s, y = .42, x = .58) { cBlush(g, -s * x, s * y, s); cBlush(g, s * x, s * y, s); }
  function smallNoseMouth(g, s, y, nose) { cMouth(g, s, y, nose); }
  function softEarPath(g, bx, by, w, h, tilt) {     // 끝이 둥근 세모 귀
    g.save(); g.translate(bx, by); g.rotate(tilt);
    g.beginPath();
    g.moveTo(-w / 2, h * .3);
    g.bezierCurveTo(-w * .5, -h * .25, -w * .2, -h * .7, 0, -h * .7);
    g.bezierCurveTo(w * .2, -h * .7, w * .5, -h * .25, w / 2, h * .3);
    g.closePath();
    g.restore();
  }

  function drawChick(g, d, s) {
    // 삐침 털
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.5, s * .06); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -s * .95); g.quadraticCurveTo(-s * .12, -s * 1.2, s * .02, -s * 1.28);
    g.moveTo(s * .06, -s * .95); g.quadraticCurveTo(s * .2, -s * 1.12, s * .3, -s * 1.08);
    g.stroke();
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .7, s * .6, s * .4); g.fillStyle = '#fff3b8'; g.fill();
    g.restore();
    eyes(g, s, s * .05, '#c98a2a', 1.05);
    blush(g, s, .38);
    // 부리
    g.beginPath();
    g.moveTo(-s * .13, s * .3); g.quadraticCurveTo(0, s * .22, s * .13, s * .3);
    g.quadraticCurveTo(0, s * .46, -s * .13, s * .3);
    g.fillStyle = '#ff9a3c'; g.fill(); g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .04); g.lineJoin = 'round'; g.stroke();
  }

  function drawHamster(g, d, s) {
    roundEars(g, s, d.color, '#ffb0bd');
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .62, s * .75, s * .5); g.fillStyle = '#fffaf2'; g.fill();          // 흰 볼주머니
    oval(g, 0, -s * .75, s * .1, s * .22); g.fillStyle = d.stripe; g.fill();           // 이마 줄
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .05, '#8a5a3a');
    blush(g, s, .4, .6);
    smallNoseMouth(g, s, s * .32, '#ff9fb0');
  }

  function drawSquirrel(g, d, s) {
    roundEars(g, s, d.color, '#f6d2a8');
    for (const sx of [-1, 1]) {                       // 귀 끝 털
      g.strokeStyle = OUT; g.lineWidth = Math.max(1.4, s * .05); g.lineCap = 'round';
      g.beginPath(); g.moveTo(sx * s * .7, -s * .88); g.quadraticCurveTo(sx * s * .78, -s * 1.02, sx * s * .7, -s * 1.08); g.stroke();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .6, s * .62, s * .45); g.fillStyle = '#fff2df'; g.fill();
    g.fillStyle = d.stripe;
    for (const [x, h] of [[0, .3], [-.18, .22], [.18, .22]]) { oval(g, x * s, -s * .8, s * .055, s * h, x * .8); g.fill(); }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .06, '#7a4a20');
    blush(g, s);
    smallNoseMouth(g, s, s * .34, '#6b4226');
  }

  function drawFox(g, d, s) {
    for (const sx of [-1, 1]) {                       // 끝이 둥근 큰 귀 + 진한 귀 끝
      softEarPath(g, sx * s * .56, -s * .66, s * .62, s * .85, sx * .3);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
      softEarPath(g, sx * s * .56, -s * .64, s * .32, s * .5, sx * .3);
      g.fillStyle = '#fff1dc'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    g.fillStyle = '#fff6e8';                          // 크림색 볼
    oval(g, -s * .42, s * .55, s * .58, s * .45, .45); g.fill();
    oval(g, s * .42, s * .55, s * .58, s * .45, -.45); g.fill();
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .05, '#d0782a');
    blush(g, s, .4, .62);
    smallNoseMouth(g, s, s * .34, '#3a2820');
  }

  function drawPanda(g, d, s) {
    roundEars(g, s, '#3b3540', '#3b3540');
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.fillStyle = '#3b3540';                          // 눈 무늬
    oval(g, -s * .37, s * .08, s * .24, s * .28, .5); g.fill();
    oval(g, s * .37, s * .08, s * .24, s * .28, -.5); g.fill();
    eyes(g, s, s * .07, '#8a8aa8', .95, .37, '#fff');
    blush(g, s, .45, .62);
    smallNoseMouth(g, s, s * .36, '#3b3540');
  }

  function drawKoala(g, d, s) {
    for (const sx of [-1, 1]) {                       // 복슬복슬 큰 귀
      outCircle(g, sx * s * .78, -s * .42, s * .36, d.color, s);
      circle(g, sx * s * .78, -s * .4, s * .22); g.fillStyle = '#fbf6f8'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    eyes(g, s, -s * .02, '#6f7a8a', .95, .4);
    blush(g, s, .42, .64);
    oval(g, 0, s * .28, s * .17, s * .21); g.fillStyle = '#3a3440'; g.fill();          // 큰 코
    oval(g, -s * .05, s * .2, s * .05, s * .035); g.fillStyle = 'rgba(255,255,255,.6)'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * .08, s * .58); g.quadraticCurveTo(0, s * .63, s * .08, s * .58); g.stroke();
  }

  function drawRaccoon(g, d, s) {
    roundEars(g, s, d.color, '#4a4040');
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    g.fillStyle = '#4a4040';                          // 눈가 가면 무늬
    oval(g, -s * .36, s * .08, s * .34, s * .24, -.15); g.fill();
    oval(g, s * .36, s * .08, s * .34, s * .24, .15); g.fill();
    oval(g, 0, s * .58, s * .42, s * .34); g.fillStyle = '#fffaf2'; g.fill();          // 흰 주둥이
    g.fillStyle = '#fffaf2';                          // 흰 눈썹
    for (const sx of [-1, 1]) { oval(g, sx * s * .34, -s * .24, s * .13, s * .06, sx * .15); g.fill(); }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .08, '#9a8a7a', .95, .37, '#fff');
    blush(g, s, .45, .64);
    smallNoseMouth(g, s, s * .38, '#3a2820');
  }

  function drawBear(g, d, s) {
    roundEars(g, s, d.color, '#e8b98a');
    outCircle(g, 0, 0, s * .97, d.color, s);
    outOval(g, 0, s * .4, s * .36, s * .27, 0, '#f2d3ad', s);                        // 주둥이
    eyes(g, s, -s * .02, '#8a5a32', 1, .38);
    blush(g, s, .32, .66);
    g.beginPath();                                    // 코
    g.moveTo(-s * .1, s * .3); g.quadraticCurveTo(0, s * .25, s * .1, s * .3);
    g.quadraticCurveTo(s * .08, s * .4, 0, s * .41); g.quadraticCurveTo(-s * .08, s * .4, -s * .1, s * .3);
    g.fillStyle = '#3a2820'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, s * .41); g.lineTo(0, s * .47);
    g.moveTo(-s * .11, s * .5); g.quadraticCurveTo(-s * .04, s * .53, 0, s * .47);
    g.quadraticCurveTo(s * .04, s * .53, s * .11, s * .5);
    g.stroke();
  }

  function drawLion(g, d, s) {
    // 갈기: 둥근 꽃잎 모양 테두리
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      circle(g, Math.cos(a) * s * .78, Math.sin(a) * s * .78, s * .24);
      g.fillStyle = d.mane; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    }
    circle(g, 0, 0, s * .8); g.fillStyle = d.mane; g.fill();
    roundEars(g, s, d.color, '#f3b56a', .46, -.5, .17);
    outCircle(g, 0, 0, s * .66, d.color, s);
    outOval(g, 0, s * .3, s * .26, s * .19, 0, '#fff0d6', s);
    eyes(g, s * .72, -s * .04, '#c78a2a', 1, .38);
    cBlush(g, -s * .44, s * .26, s * .7); cBlush(g, s * .44, s * .26, s * .7);
    g.beginPath();
    g.moveTo(-s * .08, s * .22); g.quadraticCurveTo(0, s * .18, s * .08, s * .22);
    g.quadraticCurveTo(s * .06, s * .3, 0, s * .31); g.quadraticCurveTo(-s * .06, s * .3, -s * .08, s * .22);
    g.fillStyle = '#8a4a2a'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .028); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, s * .31); g.lineTo(0, s * .36);
    g.moveTo(-s * .08, s * .38); g.quadraticCurveTo(-s * .03, s * .4, 0, s * .36);
    g.quadraticCurveTo(s * .03, s * .4, s * .08, s * .38);
    g.stroke();
  }

  function drawOwl(g, d, s) {
    for (const sx of [-1, 1]) {                       // 둥근 귀깃
      softEarPath(g, sx * s * .55, -s * .72, s * .42, s * .5, sx * .45);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .72, s * .55, s * .45); g.fillStyle = '#fff1c0'; g.fill();          // 배 깃털
    g.strokeStyle = 'rgba(180,120,20,.55)'; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round';
    for (const [x, y] of [[-.18, .55], [.18, .55], [0, .72], [-.3, .75], [.3, .75]]) {
      g.beginPath(); g.moveTo(x * s - s * .06, y * s); g.quadraticCurveTo(x * s, y * s + s * .07, x * s + s * .06, y * s); g.stroke();
    }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    for (const sx of [-1, 1]) outCircle(g, sx * s * .34, -s * .05, s * .27, '#fffdf4', s);   // 큰 눈 테
    eyes(g, s, -s * .05, '#e0a020', 1.1, .34);
    blush(g, s, .3, .66);
    g.beginPath();                                    // 부리
    g.moveTo(-s * .09, s * .2); g.quadraticCurveTo(0, s * .15, s * .09, s * .2);
    g.quadraticCurveTo(0, s * .38, -s * .09, s * .2);
    g.fillStyle = '#ff9a3c'; g.fill(); g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .035); g.lineJoin = 'round'; g.stroke();
  }

  function drawRabbit(g, d, s) {
    for (const sx of [-1, 1]) {                       // 긴 귀
      g.save(); g.translate(sx * s * .34, -s * 1.12); g.rotate(sx * .12);
      outOval(g, 0, 0, s * .21, s * .42, 0, d.color, s);
      oval(g, 0, s * .04, s * .1, s * .3); g.fillStyle = '#ffc2d2'; g.fill();
      g.restore();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    // 이마의 작은 초승달
    g.beginPath(); g.arc(0, -s * .55, s * .11, .6, Math.PI * 2 - .6, false);
    g.arc(s * .05, -s * .57, s * .09, Math.PI * 2 - .9, .9, true); g.closePath();
    g.fillStyle = '#ffd34d'; g.fill();
    eyes(g, s, s * .06, '#d48aa8');
    blush(g, s, .4, .6);
    smallNoseMouth(g, s, s * .33, '#ff9fb4');
  }

  // ================= 12간지 캐릭터 (같은 일러스트 스타일) =================
  function nostrils(g, s, y, gap = .1, c = '#c0606e') {
    g.fillStyle = c;
    for (const sx of [-1, 1]) { oval(g, sx * s * gap, y, s * .045, s * .06); g.fill(); }
  }
  function smileLine(g, s, y, w = .1) {
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .03); g.lineCap = 'round';
    g.beginPath(); g.moveTo(-s * w, y); g.quadraticCurveTo(0, y + s * .07, s * w, y); g.stroke();
  }
  function hornPath(g, s, sx, color) {             // 끝이 둥근 작은 뿔
    g.save(); g.translate(sx * s * .48, -s * .84); g.rotate(sx * .35);
    g.beginPath();
    g.moveTo(-s * .1, s * .12); g.quadraticCurveTo(-s * .11, -s * .14, 0, -s * .2);
    g.quadraticCurveTo(s * .11, -s * .14, s * .1, s * .12); g.closePath();
    g.fillStyle = color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
    g.restore();
  }

  function drawMouse(g, d, s) {                       // 1 쥐
    for (const sx of [-1, 1]) {
      outCircle(g, sx * s * .68, -s * .6, s * .34, d.color, s);
      circle(g, sx * s * .68, -s * .58, s * .2); g.fillStyle = '#ffb8c6'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .62, s * .55, s * .42); g.fillStyle = '#fbf6fa'; g.fill();
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .04, '#8a7a9a');
    blush(g, s, .38, .6);
    smallNoseMouth(g, s, s * .3, '#ff8fa6');
    g.strokeStyle = 'rgba(120,95,80,.55)'; g.lineWidth = Math.max(1, s * .025); g.lineCap = 'round';
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.moveTo(sx * s * .32, s * (.36 + k * .08)); g.lineTo(sx * s * .7, s * (.3 + k * .14)); g.stroke();
    }
  }

  function drawCow(g, d, s) {                         // 2 소
    hornPath(g, s, -1, '#ffe3a0'); hornPath(g, s, 1, '#ffe3a0');
    for (const sx of [-1, 1]) {                       // 옆으로 난 귀
      outOval(g, sx * s * .92, -s * .3, s * .24, s * .14, sx * .35, d.color, s);
      oval(g, sx * s * .92, -s * .3, s * .13, s * .07, sx * .35); g.fillStyle = '#ffc2cc'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    g.fillStyle = d.patch;                            // 얼룩
    oval(g, -s * .66, -s * .66, s * .3, s * .22, .5); g.fill();
    oval(g, s * .82, s * .12, s * .2, s * .28, -.3); g.fill();
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, -s * .06, '#8a6a5a', 1, .38);
    outOval(g, 0, s * .5, s * .5, s * .32, 0, '#ffc6cf', s);   // 큰 분홍 코
    nostrils(g, s, s * .48, .2);
    blush(g, s, .22, .66);
    smileLine(g, s, s * .66, .12);
  }

  function drawTiger(g, d, s) {                       // 3 호랑이
    roundEars(g, s, d.color, '#3a3036');
    for (const sx of [-1, 1]) { circle(g, sx * s * .64, -s * .62, s * .1); g.fillStyle = '#fff6ea'; g.fill(); }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .6, s * .58, s * .42); g.fillStyle = '#fff8ee'; g.fill();
    g.fillStyle = '#4a3a3a';                          // 줄무늬
    for (const [x, h] of [[0, .3], [-.2, .22], [.2, .22]]) { oval(g, x * s, -s * .86, s * .06, s * h, x * .8); g.fill(); }
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.ellipse(sx * s * .92, s * (-.05 + k * .2), s * .2, s * .05, sx * .1, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .04, '#d08a2a');
    blush(g, s, .38, .62);
    smallNoseMouth(g, s, s * .3, '#ff8fa0');
  }

  function drawBunny(g, d, s) {                       // 4 토끼
    for (const sx of [-1, 1]) {
      g.save(); g.translate(sx * s * .34, -s * 1.12); g.rotate(sx * .12);
      outOval(g, 0, 0, s * .21, s * .42, 0, d.color, s);
      oval(g, 0, s * .04, s * .1, s * .3); g.fillStyle = '#ffc2d2'; g.fill();
      g.restore();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    eyes(g, s, s * .06, '#d48aa8');
    blush(g, s, .4, .6);
    smallNoseMouth(g, s, s * .33, '#ff9fb4');
  }

  function drawDragon(g, d, s) {                      // 5 용
    hornPath(g, s, -1, '#ffd34d'); hornPath(g, s, 1, '#ffd34d');
    for (const sx of [-1, 1]) {                       // 지느러미 귀
      softEarPath(g, sx * s * .9, -s * .2, s * .34, s * .46, sx * 1.1);
      g.fillStyle = '#9fe0c8'; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .66, s * .55, s * .4); g.fillStyle = '#fff3c8'; g.fill();
    g.fillStyle = d.shade;                            // 이마 비늘
    for (const [x, y] of [[0, -.66], [-.17, -.56], [.17, -.56]]) { circle(g, x * s, y * s, s * .07); g.fill(); }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .02, '#e0a020');
    blush(g, s, .34, .62);
    nostrils(g, s, s * .36, .09, '#3a6a5a');
    smileLine(g, s, s * .5, .14);
    g.strokeStyle = '#ffd34d'; g.lineWidth = Math.max(1.4, s * .04); g.lineCap = 'round';   // 수염
    for (const sx of [-1, 1]) {
      g.beginPath(); g.moveTo(sx * s * .2, s * .42); g.quadraticCurveTo(sx * s * .6, s * .4, sx * s * .8, s * .62); g.stroke();
    }
  }

  function drawSnake(g, d, s) {                       // 6 뱀
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .66, s * .6, s * .4); g.fillStyle = '#fff6c8'; g.fill();
    g.fillStyle = d.patch;                            // 무늬
    for (const [x, y, r] of [[0, -.7, .13], [-.42, -.55, .1], [.42, -.55, .1], [-.75, -.15, .09], [.75, -.15, .09]]) { circle(g, x * s, y * s, r * s); g.fill(); }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, s * .02, '#e0c030', 1.05);
    blush(g, s, .34, .6);
    smileLine(g, s, s * .36, .16);
    g.strokeStyle = '#ff6b7e'; g.lineWidth = Math.max(1.4, s * .045); g.lineCap = 'round';   // 갈라진 혀
    g.beginPath(); g.moveTo(0, s * .42); g.lineTo(0, s * .58);
    g.moveTo(0, s * .58); g.lineTo(-s * .05, s * .66); g.moveTo(0, s * .58); g.lineTo(s * .05, s * .66); g.stroke();
  }

  function drawHorse(g, d, s) {                       // 7 말
    for (const sx of [-1, 1]) {
      softEarPath(g, sx * s * .56, -s * .66, s * .4, s * .62, sx * .3);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
      softEarPath(g, sx * s * .56, -s * .64, s * .2, s * .36, sx * .3); g.fillStyle = '#f6c0a8'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    g.fillStyle = d.mane;                             // 앞머리 갈기
    for (const [x, y, r] of [[-.22, -.9, .26], [.05, -.95, .26], [.3, -.85, .22]]) { circle(g, x * s, y * s, r * s); g.fill(); }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    eyes(g, s, -s * .06, '#8a5a32', 1, .4);
    outOval(g, 0, s * .5, s * .46, s * .32, 0, '#f6dcc0', s);   // 주둥이
    nostrils(g, s, s * .46, .17, '#8a5a40');
    blush(g, s, .22, .68);
    smileLine(g, s, s * .64, .1);
  }

  function drawSheep(g, d, s) {                       // 8 양
    for (let i = 0; i < 14; i++) {                    // 복슬복슬 털
      const a = i / 14 * Math.PI * 2;
      circle(g, Math.cos(a) * s * .76, Math.sin(a) * s * .76, s * .25);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    }
    circle(g, 0, 0, s * .8); g.fillStyle = d.color; g.fill();
    for (const sx of [-1, 1]) {                       // 처진 귀
      outOval(g, sx * s * .64, -s * .08, s * .2, s * .11, sx * .5, d.face, s);
    }
    outOval(g, 0, s * .08, s * .55, s * .6, 0, d.face, s);    // 얼굴
    for (const [x, y, r] of [[-.2, -.62, .16], [0, -.7, .17], [.2, -.62, .16]]) {   // 앞머리 털
      circle(g, x * s, y * s, r * s); g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s) * .8; g.stroke();
    }
    eyes(g, s * .8, s * .02, '#8a7a6a', 1, .38);
    cBlush(g, -s * .36, s * .3, s * .75); cBlush(g, s * .36, s * .3, s * .75);
    smallNoseMouth(g, s * .8, s * .26, '#c07a6a');
  }

  function drawMonkey(g, d, s) {                      // 9 원숭이
    for (const sx of [-1, 1]) {
      outCircle(g, sx * s * .92, -s * .05, s * .28, d.color, s);
      circle(g, sx * s * .92, -s * .05, s * .16); g.fillStyle = d.face; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.beginPath();                                    // 하트 모양 얼굴
    g.moveTo(0, -s * .38);
    g.bezierCurveTo(-s * .2, -s * .66, -s * .8, -s * .55, -s * .74, s * .05);
    g.bezierCurveTo(-s * .7, s * .62, -s * .3, s * .84, 0, s * .84);
    g.bezierCurveTo(s * .3, s * .84, s * .7, s * .62, s * .74, s * .05);
    g.bezierCurveTo(s * .8, -s * .55, s * .2, -s * .66, 0, -s * .38);
    g.fillStyle = d.face; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s) * .7; g.stroke();
    eyes(g, s, s * .02, '#a06a3a', 1, .34);
    blush(g, s, .36, .56);
    nostrils(g, s, s * .32, .06, '#8a5a40');
    smileLine(g, s, s * .48, .18);
  }

  function drawRooster(g, d, s) {                     // 10 닭
    g.fillStyle = '#ff5a5a';                          // 볏
    for (const [x, y, r] of [[-.22, -1.0, .18], [0, -1.12, .21], [.22, -1.0, .18]]) {
      circle(g, x * s, y * s, r * s); g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    eyes(g, s, s * .0, '#d0a040');
    blush(g, s, .32, .62);
    g.beginPath();                                    // 부리
    g.moveTo(-s * .14, s * .22); g.quadraticCurveTo(0, s * .14, s * .14, s * .22);
    g.quadraticCurveTo(0, s * .4, -s * .14, s * .22);
    g.fillStyle = '#ffb02e'; g.fill(); g.strokeStyle = OUT; g.lineWidth = Math.max(1.2, s * .04); g.lineJoin = 'round'; g.stroke();
    outOval(g, 0, s * .5, s * .08, s * .12, 0, '#ff5a5a', s);   // 턱볏
  }

  function drawPig(g, d, s) {                         // 12 돼지
    for (const sx of [-1, 1]) {
      softEarPath(g, sx * s * .58, -s * .66, s * .42, s * .5, sx * .45);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
      softEarPath(g, sx * s * .58, -s * .64, s * .22, s * .28, sx * .45); g.fillStyle = '#ff9fb4'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    eyes(g, s, -s * .06, '#d07a8a', 1, .4);
    blush(g, s, .26, .66);
    outOval(g, 0, s * .36, s * .3, s * .22, 0, '#ffaabd', s);   // 코
    nostrils(g, s, s * .36, .1, '#c0506a');
    smileLine(g, s, s * .66, .1);
  }

  function drawPuss(g, d, s) {                        // 13 장화 신은 고양이 (앙칼진 표정 + 깃털 모자)
    for (const sx of [-1, 1]) {                       // 귀 (모자 옆으로 삐죽)
      softEarPath(g, sx * s * .7, -s * .58, s * .46, s * .62, sx * .55);
      g.fillStyle = d.color; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.lineJoin = 'round'; g.stroke();
      softEarPath(g, sx * s * .7, -s * .56, s * .24, s * .36, sx * .55); g.fillStyle = '#ffb3c0'; g.fill();
    }
    outCircle(g, 0, 0, s * .97, d.color, s);
    g.save(); circle(g, 0, 0, s * .97); g.clip();
    oval(g, 0, s * .66, s * .55, s * .42); g.fillStyle = '#fbfbff'; g.fill();          // 흰 주둥이
    g.strokeStyle = d.stripe; g.lineWidth = s * .07; g.lineCap = 'round';                 // 볼 줄무늬
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.moveTo(sx * s * 1.0, s * (-.05 + k * .16)); g.lineTo(sx * s * .8, s * (-.02 + k * .16)); g.stroke();
    }
    g.restore();
    circle(g, 0, 0, s * .97); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();

    // 앙칼진 눈: 금빛 눈동자 + 눈꼬리가 올라간 반쯤 감은 눈꺼풀
    for (const sx of [-1, 1]) {
      const ex = sx * s * .38, ey = s * .08;
      g.save();
      oval(g, ex, ey, s * .17, s * .15); g.fillStyle = '#e8c33a'; g.fill();
      oval(g, ex, ey, s * .17, s * .15); g.clip();
      oval(g, ex + sx * s * .01, ey + s * .01, s * .06, s * .13); g.fillStyle = '#2e2420'; g.fill();
      circle(g, ex - s * .03, ey - s * .02, s * .035); g.fillStyle = '#fff'; g.fill();
      g.beginPath();                                  // 눈꺼풀 (안쪽이 낮고 바깥이 높음)
      g.moveTo(ex - s * .22, ey - s * .2);
      g.lineTo(ex + s * .22, ey - s * .2);
      g.lineTo(ex + sx * s * .2, ey - s * .1);
      g.lineTo(ex - sx * s * .2, ey - s * .0);
      g.closePath(); g.fillStyle = d.color; g.fill();
      g.restore();
      g.strokeStyle = '#3a2820'; g.lineWidth = Math.max(1.6, s * .045); g.lineCap = 'round';   // 눈꺼풀 선
      g.beginPath(); g.moveTo(ex - sx * s * .19, ey - s * .005); g.lineTo(ex + sx * s * .2, ey - s * .1); g.stroke();
      g.beginPath(); g.moveTo(ex + sx * s * .2, ey - s * .1); g.lineTo(ex + sx * s * .27, ey - s * .14); g.stroke();   // 눈꼬리
    }
    blush(g, s, .38, .62);
    // 코 + 씩 웃는 입 (한쪽만 올라감) + 송곳니
    g.beginPath();
    g.moveTo(-s * .06, s * .3); g.quadraticCurveTo(0, s * .27, s * .06, s * .3);
    g.quadraticCurveTo(s * .02, s * .37, 0, s * .37); g.quadraticCurveTo(-s * .02, s * .37, -s * .06, s * .3);
    g.fillStyle = '#ff8fa0'; g.fill();
    g.strokeStyle = OUT; g.lineWidth = Math.max(1.3, s * .032); g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, s * .37); g.lineTo(0, s * .42);
    g.moveTo(-s * .12, s * .44); g.quadraticCurveTo(-s * .05, s * .48, 0, s * .42);
    g.quadraticCurveTo(s * .08, s * .47, s * .17, s * .36);
    g.stroke();
    g.beginPath(); g.moveTo(s * .07, s * .45); g.lineTo(s * .1, s * .53); g.lineTo(s * .125, s * .435); g.closePath();
    g.fillStyle = '#fff'; g.fill(); g.lineWidth = Math.max(1, s * .02); g.stroke();
    // 수염
    g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = Math.max(1, s * .026);
    for (const sx of [-1, 1]) for (const k of [0, 1]) {
      g.beginPath(); g.moveTo(sx * s * .8, s * (.36 + k * .1)); g.lineTo(sx * s * 1.08, s * (.28 + k * .16)); g.stroke();
    }
    // 깃털 모자 (살짝 기울임)
    g.save(); g.translate(0, -s * .84); g.rotate(-.12); g.scale(1.3, 1.3);
    g.beginPath();                                    // 깃털
    g.moveTo(s * .2, -s * .12);
    g.bezierCurveTo(s * .55, -s * .55, s * .95, -s * .45, s * 1.0, -s * .1);
    g.bezierCurveTo(s * .75, -s * .3, s * .5, -s * .25, s * .2, -s * .12);
    g.fillStyle = d.feather; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s) * .8; g.lineJoin = 'round'; g.stroke();
    g.beginPath();                                    // 모자 몸통
    g.moveTo(-s * .36, s * .02);
    g.bezierCurveTo(-s * .38, -s * .42, s * .38, -s * .42, s * .36, s * .02);
    g.closePath(); g.fillStyle = d.hat; g.fill(); g.strokeStyle = OUT; g.lineWidth = lwOf(s); g.stroke();
    g.fillStyle = '#ffd34d'; g.fillRect(-s * .35, -s * .1, s * .7, s * .09);            // 금색 띠
    outOval(g, 0, s * .04, s * .74, s * .13, 0, d.hat, s);                                // 챙
    g.restore();
  }

  const CUSTOM = { puss: drawPuss, mouse: drawMouse, cow: drawCow, tiger: drawTiger, bunny: drawBunny, dragon: drawDragon, snake: drawSnake,
    horse: drawHorse, sheep: drawSheep, monkey: drawMonkey, rooster: drawRooster, pig: drawPig, cat: drawCat, dog: drawDog, penguin: drawPenguin, chick: drawChick, hamster: drawHamster,
    squirrel: drawSquirrel, fox: drawFox, panda: drawPanda, koala: drawKoala, raccoon: drawRaccoon,
    bear: drawBear, lion: drawLion, owl: drawOwl, rabbit: drawRabbit };

  function drawPiece(g, lv, sc = 1) {
    const d = DANGO[lv], s = d.s;
    g.save();
    g.scale(sc, sc);
    if (d.custom) { CUSTOM[d.custom](g, d, s); g.restore(); return; }
    drawEars(g, d, s, false);

    // 사자 갈기 (동글동글)
    let r = s;
    if (d.ear === 'mane') {
      g.fillStyle = d.maneColor;
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; circle(g, Math.cos(a) * s * .78, Math.sin(a) * s * .78, s * .25); g.fill(); }
      r = s * .76;
    }
    // 머리
    circle(g, 0, 0, r); g.fillStyle = d.color; g.fill();
    g.save(); circle(g, 0, 0, r); g.clip();
    if (d.belly) { oval(g, 0, r * .62, r * .8, r * .55); g.fillStyle = d.belly; g.fill(); }
    if (d.stripe) { oval(g, 0, -r * .72, r * .12, r * .32); g.fillStyle = '#8a5428'; g.fill(); }
    if (d.patch) { oval(g, r * .55, -r * .58, r * .48, r * .4, .4); g.fillStyle = d.patch; g.fill(); }
    if (d.cheeks) {
      g.fillStyle = '#fff3e0';
      oval(g, -r * .42, r * .5, r * .55, r * .42, .4); g.fill();
      oval(g, r * .42, r * .5, r * .55, r * .42, -.4); g.fill();
    }
    if (d.penguin) {   // 하트 모양 흰 얼굴
      g.fillStyle = '#fffaf2';
      circle(g, -r * .3, r * .15, r * .5); g.fill();
      circle(g, r * .3, r * .15, r * .5); g.fill();
      oval(g, 0, r * .5, r * .55, r * .45); g.fill();
    }
    if (d.raccoon) {   // 눈 주위 무늬
      g.fillStyle = '#4a4f78';
      oval(g, -r * .32, r * .1, r * .26, r * .2, -.25); g.fill();
      oval(g, r * .32, r * .1, r * .26, r * .2, .25); g.fill();
    }
    if (d.owl) {
      g.fillStyle = '#fff1b8';
      oval(g, 0, r * .62, r * .55, r * .45); g.fill();
    }
    const sh = g.createRadialGradient(0, -r * .25, r * .45, 0, 0, r * 1.1);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, d.shade + '88');
    g.fillStyle = sh; g.fillRect(-r, -r, r * 2, r * 2);
    g.restore();
    circle(g, 0, 0, r); g.strokeStyle = d.shade; g.lineWidth = 3; g.stroke();

    drawEars(g, d, s, true);

    if (d.chick) {     // 동글 깃털
      g.fillStyle = d.color; g.strokeStyle = d.shade; g.lineWidth = 2;
      for (const a of [-.45, 0, .45]) {
        g.save(); g.translate(0, -r * .9); g.rotate(a);
        oval(g, 0, -r * .14, r * .11, r * .2); g.fill(); g.stroke(); g.restore();
      }
    }

    // ---- 얼굴 (눈은 조금 아래, 크고 반짝) ----
    const fy = r * .1;
    const eyeX = r * .32;
    const eyeC = d.panda || d.raccoon ? '#1e1a22' : '#3a2a22';
    if (d.panda) {
      g.fillStyle = '#35303a';
      oval(g, -eyeX, fy, r * .2, r * .24, .45); g.fill();
      oval(g, eyeX, fy, r * .2, r * .24, -.45); g.fill();
    }
    if (d.owl) {
      for (const sx of [-1, 1]) { circle(g, sx * eyeX, fy, r * .22); g.fillStyle = '#fffaf0'; g.fill(); }
    }
    if (d.muzzle) { oval(g, 0, fy + r * .3, r * .3, r * .22); g.fillStyle = d.muzzle; g.fill(); }
    drawEyes(g, d, r, fy, eyeX, eyeC);   // 캐릭터별 눈
    // 볼터치
    g.fillStyle = 'rgba(255,135,160,.5)';
    for (const sx of [-1, 1]) { oval(g, sx * r * .56, fy + r * .24, r * .16, r * .1); g.fill(); }
    // 코 / 부리
    if (d.chick || d.owl || d.penguin) {
      oval(g, 0, fy + r * .2, r * .1, r * .07); g.fillStyle = '#ffa24a'; g.fill();
    } else {
      if (d.bigNose) { oval(g, 0, fy + r * .18, r * .15, r * .19); g.fillStyle = '#3e3846'; g.fill(); }
      else if (d.nose) { oval(g, 0, fy + r * .17, r * .07, r * .05); g.fillStyle = d.nose; g.fill(); }
      // ω 입
      g.strokeStyle = '#5a3e2b'; g.lineWidth = Math.max(1.1, r * .045); g.lineCap = 'round';
      const my = fy + r * (d.bigNose ? .4 : .25);
      g.beginPath();
      g.arc(-r * .055, my, r * .055, .2, Math.PI - .2);
      g.moveTo(r * .11 - r * .055 * (1 - Math.cos(.2)) , my + r * .055 * Math.sin(.2));
      g.arc(r * .055, my, r * .055, .2, Math.PI - .2);
      g.stroke();
    }
    if (d.whisker) {
      g.strokeStyle = 'rgba(120,95,80,.5)'; g.lineWidth = 1.4; g.lineCap = 'round';
      for (const sx of [-1, 1]) for (const k of [0, .1]) {
        g.beginPath(); g.moveTo(sx * r * .7, fy + r * (.2 + k)); g.lineTo(sx * r * .95, fy + r * (.16 + k * 1.6)); g.stroke();
      }
    }
    g.restore();
  }

  window.CHARS = { DANGO, MAX, PARTS, HALF_W, TOP, drawPiece };
})();
