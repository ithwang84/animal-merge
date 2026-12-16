// 오락실 배경음악 — 직접 지은 곡을 WebAudio로 합성해 연주 (음원 파일 없음 → 저작권 걱정 없음)
//   fun   : 기다릴 때 나오는 신나는 곡
//   tense : 판을 하는 동안 긴장되는 곡 (남은 시간이 적으면 빨라짐)
//   roll  : 집게가 내려가거나 막대가 밀 때 '두구두구' (점점 커지다 그대로)
//   off   : 조용히 (판이 막 끝났을 때 · 꺼 두었을 때)
// 쓰는 법: const music = createMusic(() => 오디오컨텍스트 또는 null, 'claw' | 'push');
//          매 프레임 music.update('fun' | 'tense' | 'roll' | 'off', 급함);
// 인형뽑기(claw)와 콕! 밀어내기(push)가 같이 씀

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = s => { const m = /^([A-G])([b#]?)(\d)$/.exec(s); if (!m) throw new Error('음 이름?: ' + s); return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = n => 440 * 2 ** ((n - 69) / 12);
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] };
const chordOf = s => { const m = /^([A-G][b#]?)(.*)$/.exec(s); return { pc: midi(m[1] + '4') % 12, iv: QUAL[m[2]] }; };
const above = (pc, lo) => lo + ((pc - lo) % 12 + 12) % 12;        // lo 이상에서 가장 낮은 그 음

// 멜로디 한 마디: 16칸을 띄어쓰기로 ('-' = 앞 음 늘임, '.' = 쉼) → 칸별 { n: 음, len: 칸 수 }
function melBar(str) {
  const tk = str.trim().split(/\s+/), out = {};
  if (tk.length !== 16) throw new Error('16칸이 아님: ' + str);
  tk.forEach((t, i) => { if (t === '-' || t === '.') return; let len = 1; while (tk[i + len] === '-') len++; out[i] = { n: midi(t), len }; });
  return out;
}
// 베이스 한 마디: 16글자 (R 근음, O 한 옥타브 위, 5 다섯째 음, - 늘임, . 쉼)
function bassBar(str) {
  const out = {};
  if (str.length !== 16) throw new Error('16칸이 아님: ' + str);
  [...str].forEach((c, i) => { if (!'RO5'.includes(c)) return; let len = 1; while (str[i + len] === '-') len++; out[i] = { d: c === 'O' ? 12 : c === '5' ? 7 : 0, len }; });
  return out;
}

// ================= 곡 (직접 지음) =================
// 마디는 16칸(16분음표). 섹션 = 4마디. ch = 마디별 화음.
const SONGS = {
  claw: {
    // 신나는 곡: F장조, 통통 튀는 베이스 + 칩튠 멜로디
    fun: {
      bpm: 124,
      lead: { type: 'square', lp: 3000, vol: .065, decay: .12, sus: .5 },
      arp: { type: 'triangle', lo: 65, vol: .05 },
      bassV: { type: 'square', lp: 650, vol: .15 },
      drums: {
        i: { k: 'x...x...x...x...', o: '..x...x...x...x.' },
        a: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' },
        b: { k: 'x...x...x...x...', s: '....x.......x..x', h: 'x...x...x...x...', o: '..x...x...x...x.' },
        c: { k: 'x.......x.......', h: '..x...x...x...x.' },
      },
      bass: { a: 'R-.O-.R-R-.O-.R-' },
      sec: {
        I: { ch: 'F Dm Bb C', dr: 'i', bass: 'a', arp: 'u' },
        A: { ch: 'F Dm Bb C', dr: 'a', bass: 'a', mel: [
          'A4 . C5 . F5 - - . C5 . F5 . G5 - A5 .',
          'A5 . F5 . D5 - - . . . D5 . E5 . F5 .',
          'F5 - D5 . Bb4 . D5 . F5 - G5 . F5 . D5 .',
          'E5 - - . C5 . E5 . G5 - - - . . . .'] },
        A2: { ch: 'F Dm Bb C', dr: 'a', bass: 'a', arp: 'u', mel: [
          'A4 . C5 . F5 - - . C5 . F5 . G5 - A5 .',
          'A5 . F5 . D5 - - . . . F5 . A5 . C6 .',
          'D6 - C6 . Bb5 . A5 . F5 - - . D5 . F5 .',
          'G5 - - . E5 . G5 . C6 - - - Bb5 - G5 .'] },
        B: { ch: 'Bb C Am Dm', dr: 'b', bass: 'a', arp: 'u', mel: [
          'D5 - - - F5 - - - Bb5 - - - A5 - G5 -',
          'G5 - - - E5 - - - C5 - - - E5 - G5 -',
          'A5 - - - E5 - - - C5 - - - E5 - A5 -',
          'F5 - - - - - - - D5 - E5 - F5 - A5 -'] },
        B2: { ch: 'Gm C F C', dr: 'b', bass: 'a', arp: 'u', mel: [
          'Bb5 - - - G5 - - - D5 - - - G5 - Bb5 -',
          'C6 - - - Bb5 - A5 - G5 - - - E5 - C5 -',
          'A5 - - . C6 - - . A5 . G5 . F5 - - .',
          'G5 - - - - - - - . . E5 . D5 . C5 .'] },
        C: { ch: 'F Dm Bb C', dr: 'c', bass: 'a', arp: 'u' },
      },
      order: 'I A A2 B B2 A A2 C',
    },
    // 긴장되는 곡: D단조, 째깍째깍 + 심장 소리 + 맴도는 음
    tense: {
      bpm: 124,
      lead: { type: 'triangle', vol: .09, a: .03, decay: .7, sus: .7, r: .25 },
      arp: { type: 'square', lp: 1400, lo: 53, vol: .035 },
      bassV: { type: 'sawtooth', lp: 420, vol: .2 },
      drums: { t: { k: 'X..x....X..x....', h: 'xxxxxxxxxxxxxxxx' } },
      bass: { t: 'R.R.R.R.R.R.R.R.' },
      sec: {
        T1: { ch: 'Dm Dm Bb A', dr: 't', bass: 't', arp: 'o' },
        T2: { ch: 'Gm Dm Bb A', dr: 't', bass: 't', arp: 'o', mel: [
          'D6 - - - - - - - Bb5 - - - - - - -',
          'A5 - - - - - - - F5 - - - - - - -',
          'F5 - - - - - - - D5 - - - - - - -',
          'E5 - - - - - - - C#6 - - - - - - -'] },
      },
      order: 'T1 T2',
    },
  },
  push: {
    // 신나는 곡: A단조 댄스, 옥타브 베이스 + 신스 리드
    fun: {
      bpm: 132,
      lead: { type: 'saw2', lp: 2400, vol: .045, decay: .15, sus: .55 },
      arp: { type: 'square', lp: 2000, lo: 64, vol: .03 },
      bassV: { type: 'sawtooth', lp: 600, vol: .16 },
      drums: {
        i: { k: 'x...x...x...x...', h: 'xxxxxxxxxxxxxxxx' },
        a: { k: 'x...x...x...x...', s: '....x.......x...', h: 'xxxxxxxxxxxxxxxx' },
        b: { k: 'x...x...x...x.x.', s: '....x.......x...', h: 'x...x...x...x...', o: '..x...x...x...x.' },
        c: { k: 'x.......x.......', o: '..x...x...x...x.' },
      },
      bass: { a: 'R-O-R-O-R-O-R-O-' },
      sec: {
        I: { ch: 'Am F C G', dr: 'i', bass: 'a', arp: 'u' },
        A: { ch: 'Am F C G', dr: 'a', bass: 'a', mel: [
          'A4 . C5 . E5 . A5 - G5 . E5 . C5 . D5 .',
          'F5 - - . C5 . A4 . F5 - E5 . C5 . A4 .',
          'G5 - - . E5 . C5 . G5 - - . A5 . G5 .',
          'D5 - - . B4 . D5 . G5 - - - . . . .'] },
        A2: { ch: 'Am F C G', dr: 'a', bass: 'a', arp: 'u', mel: [
          'A4 . C5 . E5 . A5 - G5 . E5 . C5 . D5 .',
          'A5 - - . F5 . C5 . A5 - G5 . F5 . E5 .',
          'G5 - - . E5 . G5 . C6 - - . B5 . A5 .',
          'B5 - - - G5 - - - D5 . E5 . F5 . G5 .'] },
        B: { ch: 'F G Em Am', dr: 'b', bass: 'a', arp: 'u', mel: [
          'A5 - - - C6 - - - A5 - - - F5 - - -',
          'G5 - - - B5 - - - D6 - - - B5 - - -',
          'G5 - - - E5 - - - B4 - - - E5 - G5 -',
          'A5 - - - - - - - E5 - - - C5 - E5 -'] },
        B2: { ch: 'F G Am G', dr: 'b', bass: 'a', arp: 'u', mel: [
          'F5 - - - A5 - - - C6 - - - A5 - - -',
          'B5 - - - D6 - - - B5 - - - G5 - - -',
          'A5 - - . E5 . A5 . C6 - - . B5 . A5 .',
          'B5 - - - - - - - . . G5 . E5 . D5 .'] },
        C: { ch: 'Am F C G', dr: 'c', bass: 'a', arp: 'u' },
      },
      order: 'I A A2 B B2 A A2 C',
    },
    // 긴장되는 곡: A단조, 째깍째깍 + 심장 소리 + 맴도는 음
    tense: {
      bpm: 132,
      lead: { type: 'triangle', vol: .09, a: .03, decay: .7, sus: .7, r: .25 },
      arp: { type: 'square', lp: 1400, lo: 53, vol: .035 },
      bassV: { type: 'sawtooth', lp: 420, vol: .2 },
      drums: { t: { k: 'X..x....X..x....', h: 'xxxxxxxxxxxxxxxx' } },
      bass: { t: 'R.R.R.R.R.R.R.R.' },
      sec: {
        T1: { ch: 'Am Am F E', dr: 't', bass: 't', arp: 'o' },
        T2: { ch: 'Dm Am F E', dr: 't', bass: 't', arp: 'o', mel: [
          'F5 - - - - - - - D5 - - - - - - -',
          'E5 - - - - - - - C5 - - - - - - -',
          'C5 - - - - - - - A4 - - - - - - -',
          'B4 - - - - - - - G#5 - - - - - - -'] },
      },
      order: 'T1 T2',
    },
  },
};
const ARP = { u: '0123432101234321', o: '3212321232123212' };   // 화음 음 번호 (0 근음, 1 셋째, 2 다섯째, 3 한 옥타브 위 근음 …)

function compile(song) {
  const bars = [];
  for (const name of song.order.split(' ')) {
    const sc = song.sec[name], chs = sc.ch.split(' ');
    chs.forEach((c, i) => bars.push({ ch: chordOf(c), dr: song.drums[sc.dr] || {}, bass: sc.bass ? bassBar(song.bass[sc.bass]) : null,
      arp: sc.arp ? ARP[sc.arp] : null, mel: sc.mel ? melBar(sc.mel[i]) : null }));
  }
  return { ...song, bars };
}

export function createMusic(getCtx, which) {
  const S = SONGS[which], songs = { fun: compile(S.fun), tense: compile(S.tense) };
  const VOL = .3;                                             // 효과음보다 살짝 작게
  let ctx = null, bus = null, noise = null, cur = 'off', step = 0, barI = 0, nextT = 0, rollT = 0, timpT = 0, funBar = 0;

  function init() {
    bus = ctx.createGain(); bus.gain.value = 0;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = .005; comp.release.value = .15;
    bus.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  // ---- 악기
  function voice(type, f, t, dur, vol, o = {}) {
    const g = ctx.createGain(), out = o.lp ? ctx.createBiquadFilter() : g;
    if (o.lp) { out.type = 'lowpass'; out.frequency.value = o.lp; out.Q.value = .8; out.connect(g); }
    const oscs = type === 'saw2' ? [['sawtooth', -9], ['sawtooth', 9]] : [[type, 0]];
    for (const [ty, det] of oscs) { const s = ctx.createOscillator(); s.type = ty; s.frequency.setValueAtTime(f, t); s.detune.value = det; s.connect(out); s.start(t); s.stop(t + dur + (o.r || .06) * 4 + .05); }
    const a = o.a || .005;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setTargetAtTime(vol * (o.sus ?? .5), t + a, o.decay || .1);
    g.gain.setTargetAtTime(0, t + dur, (o.r || .06) / 3);
    g.connect(bus);
  }
  function noiseHit(t, vol, len, type, freq, q = .8) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * .8); s.stop(t + len + .02);
  }
  function kick(t, vol) {
    const s = ctx.createOscillator(), g = ctx.createGain();
    s.frequency.setValueAtTime(150, t); s.frequency.exponentialRampToValueAtTime(42, t + .13);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .3);
    s.connect(g).connect(bus); s.start(t); s.stop(t + .32);
  }
  const snare = (t, vol, len = .15) => { noiseHit(t, vol, len, 'bandpass', 1900, .9); voice('triangle', 190, t, .04, vol * .5, { decay: .03, sus: .1, r: .03 }); };
  const timp = (t, vol) => { const s = ctx.createOscillator(), g = ctx.createGain(); s.frequency.setValueAtTime(90, t); s.frequency.exponentialRampToValueAtTime(78, t + .5);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + .7); s.connect(g).connect(bus); s.start(t); s.stop(t + .72); noiseHit(t, vol * .3, .08, 'lowpass', 400); };
  const hitOf = (p, s) => !p || p[s] === '.' || p[s] === undefined ? 0 : p[s] === 'X' ? 1.2 : 1;

  // 한 칸 연주
  function play(sg, b, s, t, sp) {
    let k;
    if ((k = hitOf(b.dr.k, s))) kick(t, .62 * k);
    if ((k = hitOf(b.dr.s, s))) snare(t, .26 * k);
    if ((k = hitOf(b.dr.h, s))) noiseHit(t, (s % 4 ? .028 : .045) * k, .035, 'highpass', 7500);
    if ((k = hitOf(b.dr.o, s))) noiseHit(t, .06 * k, .14, 'highpass', 6500);
    const B = b.bass?.[s];
    if (B) voice(sg.bassV.type, hz(above(b.ch.pc, 33) + B.d), t, B.len * sp * .85, sg.bassV.vol, { lp: sg.bassV.lp, decay: .12, sus: .55, r: .03 });
    if (b.arp && b.arp[s] !== '.') {
      const base = above(b.ch.pc, sg.arp.lo), tones = [...b.ch.iv.map(x => base + x), ...b.ch.iv.map(x => base + 12 + x)];
      const i = +b.arp[s], n = i < 3 ? tones[i] : base + 12 + b.ch.iv[(i - 3) % 3];
      voice(sg.arp.type, hz(n), t, sp * .7, sg.arp.vol, { lp: sg.arp.lp, decay: .06, sus: .25, r: .03 });
    }
    const M = b.mel?.[s];
    if (M) voice(sg.lead.type, hz(M.n), t, M.len * sp * .9, sg.lead.vol, sg.lead);
  }
  // 다음 칸까지 걸리는 시간을 돌려 줌
  function tick(t, want, hurry) {
    if (want !== cur && (cur === 'off' || want === 'off' || want === 'roll' || cur === 'roll' || step % 4 === 0)) {   // 박에 맞춰 바꿈 (두구두구·조용히는 바로)
      if (cur === 'fun') funBar = barI;
      cur = want; step = 0; rollT = 0; timpT = 0; barI = cur === 'fun' ? funBar : 0;
      bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(cur === 'off' ? 0 : VOL, t, cur === 'off' ? .08 : .02);
    }
    if (cur === 'off') return .05;
    if (cur === 'roll') {
      const k = Math.min(1, rollT / 2.5), iv = .1 - k * .052;              // 점점 빠르고 크게
      snare(t, .07 + k * .2, .07);
      if (t >= timpT) { timp(t, .45 + k * .2); timpT = t + .47; }
      rollT += iv; return iv;
    }
    const sg = songs[cur], sp = 60 / sg.bpm / 4 / (hurry && cur === 'tense' ? 1.25 : 1);
    play(sg, sg.bars[barI], step % 16, t, sp);
    step++; if (step % 16 === 0) barI = (barI + 1) % sg.bars.length;
    return sp;
  }
  function update(mode, hurry = false, now) {
    const c = getCtx();
    if (!c) { if (bus && cur !== 'off') { bus.gain.cancelScheduledValues(ctx.currentTime); bus.gain.setTargetAtTime(0, ctx.currentTime, .05); if (cur === 'fun') funBar = barI; cur = 'off'; } return; }
    if (c !== ctx) { ctx = c; init(); nextT = 0; }
    if (now === undefined) now = ctx.currentTime;
    if (nextT < now - .05) nextT = now + .03;                   // 화면을 내렸다 돌아오면 다시 맞춤 (밀린 음은 건너뜀)
    while (nextT < now + .25) nextT += tick(nextT, mode, hurry);
  }
  return { update, get mode() { return cur; } };
}
