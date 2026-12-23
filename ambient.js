// 배경 소리: 15개는 계산으로 만들고, file:true 24개는 녹음(모두 CC0, 출처 작업/배경소리-출처.json) [1223]
// 각 소리는 처음 켤 때 한 번 버퍼로 만들어 두고 이어 붙여 반복한다
const Ambient = (() => {
  let ctx = null, master = null, cue = null;
  const layers = {};            // name -> {gain}
  const LEN = 12;               // 버퍼 길이(초)

  // lvl: 소리마다 크기를 맞추는 값. cat: 소리 탭의 분류
  const SOUNDS = [
    { id: 'rain', cat: 'rainCat', lvl: .6 },
    { id: 'thunder', cat: 'rainCat', lvl: 1.3, file: true },
    { id: 'tent', cat: 'rainCat', lvl: 1.3, file: true },
    { id: 'carrain', cat: 'rainCat', lvl: 1.3, file: true },
    { id: 'window', cat: 'rainCat', lvl: 1.3, file: true },
    { id: 'wind', cat: 'nature', lvl: .9 },
    { id: 'night', cat: 'nature', lvl: .5 },
    { id: 'fire', cat: 'nature', lvl: .6 },
    { id: 'birds', cat: 'nature', lvl: 1.3, file: true },
    { id: 'frogs', cat: 'nature', lvl: 1.3, file: true },
    { id: 'cicada', cat: 'nature', lvl: 1.3, file: true },
    { id: 'blizzard', cat: 'nature', lvl: 1.3, file: true },
    { id: 'waves', cat: 'water', lvl: .6 },
    { id: 'stream', cat: 'water', lvl: .55 },
    { id: 'drips', cat: 'water', lvl: .5 },
    { id: 'waterfall', cat: 'water', lvl: 1.3, file: true },
    { id: 'undersea', cat: 'water', lvl: 1.3, file: true },
    { id: 'harbor', cat: 'water', lvl: 1.3, file: true },
    { id: 'cafe', cat: 'place', lvl: 1.3, file: true },
    { id: 'train', cat: 'place', lvl: 1.3, file: true },
    { id: 'plane', cat: 'place', lvl: 1.3, file: true },
    { id: 'city', cat: 'place', lvl: 1.3, file: true },
    { id: 'library', cat: 'place', lvl: 1.3, file: true },
    { id: 'projector', cat: 'things', lvl: 1.3, file: true },
    { id: 'vinyl', cat: 'things', lvl: 1.3, file: true },
    { id: 'typewriter', cat: 'things', lvl: 1.3, file: true },
    { id: 'keys', cat: 'things', lvl: 1.3, file: true },
    { id: 'clock', cat: 'things', lvl: 2.2, file: true },
    { id: 'cat', cat: 'things', lvl: 1.3, file: true },
    { id: 'chimes', cat: 'things', lvl: 1.3, file: true },
    { id: 'bowl', cat: 'things', lvl: 1.3, file: true },
    { id: 'white', cat: 'noise', lvl: .22 },
    { id: 'pink', cat: 'noise', lvl: .45 },
    { id: 'noise', cat: 'noise', lvl: .6 },     // 갈색 소음(예전 '잔잔한 소음')
    { id: 'fan', cat: 'noise', lvl: .55 },
    { id: 'heart', cat: 'noise', lvl: .9 },
    { id: 'delta', cat: 'brain', lvl: .16 },
    { id: 'theta', cat: 'brain', lvl: .16 },
    { id: 'alpha', cat: 'brain', lvl: .16 }
  ];
  const LVL = Object.fromEntries(SOUNDS.map((s) => [s.id, s.lvl]));

  // ---------- 녹음한 소리(file) [1223] ----------
  // 공개 웹판은 Hostinger 에서, 앱·로컬 시험은 옆 폴더에서. 파일을 바꾸면 SND_V 를 올린다(한 번 들은 것은 sw 가 담아 둠)
  const SND_V = 1;
  const SND = !window.CineNative && /(^|\.)duriup\.com\.br$/.test(location.hostname) ? 'https://duriup.com.br/media/cine/snd/' : 'snd/';
  const FILE = new Set(SOUNDS.filter((s) => s.file).map((s) => s.id));
  const pend = {};              // 받는 중인 소리
  let onfail = null;
  function load(cx, name) {
    if (!FILE.has(name) || bufs[name]) return Promise.resolve();
    return pend[name] || (pend[name] = fetch(`${SND}${name}.m4a?v=${SND_V}`)
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((ab) => new Promise((ok, no) => { const p = cx.decodeAudioData(ab, ok, no); if (p && p.catch) p.catch(no); }))
      .then((b) => { bufs[name] = seam(cx, b); })
      .finally(() => { delete pend[name]; }));
  }
  // 앞뒤 0.06초(압축 때 생기는 빈칸)를 버리고, 끝 2초를 처음에 겹쳐 이음매를 없앤다
  function seam(cx, b) {
    const sr = b.sampleRate, cut = Math.floor(sr * 0.06), x = Math.floor(sr * 2), n = b.length - cut * 2 - x;
    const out = cx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const src = b.getChannelData(Math.min(c, b.numberOfChannels - 1)), d = out.getChannelData(c);
      d.set(src.subarray(cut, cut + n));
      for (let i = 0; i < x; i++) {
        const k = i / x * Math.PI / 2;
        d[i] = d[i] * Math.sin(k) + src[cut + n + i] * Math.cos(k);
      }
    }
    return out;
  }

  function ensure() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 1;
    master.connect(ctx.destination);
    return ctx;
  }

  // 반복 이음매가 들리지 않도록 끝 1초를 앞에 겹쳐 섞는다
  function loopable(data, sr) {
    const x = Math.floor(sr);
    for (let i = 0; i < x; i++) {
      const t = i / x;
      data[i] = data[i] * t + data[data.length - x + i] * (1 - t);
    }
    return data.subarray(0, data.length - x);
  }

  const bufs = {};              // 소리마다 한 번 만든 버퍼
  function makeBuffer(cx, fill) {
    const sr = cx.sampleRate, n = Math.floor(sr * (LEN + 1));
    const buf = cx.createBuffer(2, n - Math.floor(sr), sr);
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n);
      fill(d, sr, c);
      buf.copyToChannel(loopable(d, sr), c);
    }
    return buf;
  }

  // 갈색 소음(낮고 부드러운 쉬- 소리)
  function brown(d, k = 1) {
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] += last * 3.2 * k;
    }
  }

  // 분홍 소음(빗소리 바탕)
  function pink(d, k = 1) {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520; b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] += (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11 * k;
      b6 = w * 0.115926;
    }
  }

  // 짧은 사인 소리 하나(f0 → f1 로 미끄러지며 사라짐)
  function blip(d, sr, at, f0, f1, len, amp, decay) {
    let ph = 0;
    for (let j = 0; j < len && at + j < d.length; j++) {
      const f = f0 + (f1 - f0) * Math.min(1, j / (0.03 * sr));
      ph += 2 * Math.PI * f / sr;
      d[at + j] += Math.sin(ph) * amp * Math.exp(-j / decay) * Math.min(1, j / 40);
    }
  }

  const RECIPES = {
    rain(d, sr) {
      pink(d);
      // 빗방울: 짧게 튀는 소리를 흩뿌린다
      for (let k = 0; k < LEN * 260; k++) {
        const at = Math.floor(Math.random() * (d.length - 400));
        const amp = 0.05 + Math.random() * 0.12;
        for (let j = 0; j < 300; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / 40);
      }
    },
    wind(d) { pink(d, 1.4); },
    night(d, sr, c) {
      // 풀벌레: 높은 소리가 3~4번씩 떨리고 쉬기를 되풀이. 귀뚜라미마다 좌우 자리가 다르다
      pink(d, 0.06);
      [4300, 4750, 5200].forEach((f, b) => {
        const side = (b + c) % 2 ? 1 : 0.45;
        let t = Math.random() * 0.6;
        while (t < LEN + 1) {
          const pulses = 3 + Math.floor(Math.random() * 2);
          for (let p = 0; p < pulses; p++) {
            const st = Math.floor((t + p * 0.045) * sr), len = Math.floor(0.026 * sr);
            for (let j = 0; j < len && st + j < d.length; j++)
              d[st + j] += Math.sin(2 * Math.PI * f * (st + j) / sr) * 0.11 * side * Math.sin(Math.PI * j / len);
          }
          t += 0.55 + Math.random() * 0.9;
        }
      });
    },
    fire(d, sr) {
      brown(d, 0.55);
      // 장작 타닥 소리
      for (let k = 0; k < LEN * 9; k++) {
        const at = Math.floor(Math.random() * (d.length - 2000));
        const amp = 0.15 + Math.random() * 0.45;
        const len = 200 + Math.floor(Math.random() * 1200);
        for (let j = 0; j < len; j++) d[at + j] += (Math.random() * 2 - 1) * amp * Math.exp(-j / (len / 6));
      }
    },
    waves(d, sr) {
      brown(d);
      // 파도: 7~9초마다 밀려왔다 빠지는 크기 변화
      const period = 7.5 + Math.random() * 1.5;
      for (let i = 0; i < d.length; i++) {
        const ph = (i / sr) / period * Math.PI * 2;
        d[i] *= 0.25 + 0.75 * Math.pow((Math.sin(ph) + 1) / 2, 2.2);
      }
    },
    stream(d, sr) {
      // 시냇물: 물살(분홍 소음) 위에 작은 물방울이 끊임없이
      pink(d, 0.55);
      for (let k = 0; k < LEN * 45; k++) {
        const at = Math.floor(Math.random() * (d.length - sr * 0.1));
        const f = 350 + Math.random() * 900;
        blip(d, sr, at, f, f * 1.6, Math.floor(sr * 0.07), 0.04 + Math.random() * 0.08, sr * 0.015);
      }
    },
    drips(d, sr) {
      // 동굴 물방울: 띄엄띄엄 똑- 하고 메아리
      brown(d, 0.12);
      let t = Math.random() * 0.5;
      while (t < LEN + 1) {
        const at = Math.floor(t * sr), f = 800 + Math.random() * 500, amp = 0.2 + Math.random() * 0.2;
        [[0, 1], [0.12, 0.35], [0.25, 0.15]].forEach(([dt, k]) =>
          blip(d, sr, at + Math.floor(dt * sr), f, f * 2, Math.floor(sr * 0.15), amp * k, sr * 0.025));
        t += 0.4 + Math.random() * 1.3;
      }
    },
    white(d) { for (let i = 0; i < d.length; i++) d[i] += (Math.random() * 2 - 1) * 0.35; },
    pink(d) { pink(d); },
    noise(d) { brown(d); },
    fan(d, sr) {
      // 선풍기: 낮은 바람 소리가 1초에 6번 아주 살짝 출렁
      brown(d, 0.6); pink(d, 0.25);
      for (let i = 0; i < d.length; i++) d[i] *= 1 + 0.05 * Math.sin(2 * Math.PI * 6 * i / sr);
    },
    heart(d, sr) {
      // 심장 박동: 1초에 한 번 쿵-쿵
      for (let s = 0; s < LEN + 1; s++) {
        blip(d, sr, Math.floor(s * sr), 58, 50, Math.floor(sr * 0.22), 0.9, sr * 0.06);
        blip(d, sr, Math.floor((s + 0.3) * sr), 66, 56, Math.floor(sr * 0.18), 0.55, sr * 0.045);
      }
    }
  };

  const FILTER = {
    rain: ['highpass', 400], night: ['highpass', 300], fire: ['lowpass', 2600], waves: ['lowpass', 900],
    stream: ['lowpass', 3200], drips: ['lowpass', 4000], white: ['lowpass', 9000], pink: ['lowpass', 6000],
    noise: ['lowpass', 500], fan: ['lowpass', 1400], heart: ['lowpass', 300]
  };
  // 뇌파(바이노럴): 왼쪽·오른쪽 귀에 조금 다른 음을 들려준다. 이어폰으로만 효과가 있다
  const BEATS = { delta: [140, 2], theta: [180, 6], alpha: [200, 10] };

  // 소리 하나를 cx(실시간 또는 미리 만들기) 위에 그려 g 로 보낸다
  function build(cx, name, g) {
    if (BEATS[name]) {
      const [f, b] = BEATS[name];
      const m = cx.createChannelMerger(2);
      [f, f + b].forEach((hz, ch) => {
        const o = cx.createOscillator();
        o.frequency.value = hz;
        o.connect(m, 0, ch);
        o.start();
      });
      m.connect(g);
    } else if (name === 'wind') {
      // 바람: 소리 높이와 크기가 천천히 오르내린다
      const src = loop(cx, 'wind');
      const bp = cx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.value = 520;
      const amp = cx.createGain(); amp.gain.value = 0.65;
      lfo(cx, 0.07, 320, bp.frequency);
      lfo(cx, 0.11, 0.35, amp.gain);
      src.connect(bp).connect(amp).connect(g);
    } else if (FILE.has(name)) {
      const src = loop(cx, name);
      src.connect(g);
      return src;
    } else {
      const f = cx.createBiquadFilter();
      f.type = FILTER[name][0]; f.frequency.value = FILTER[name][1];
      loop(cx, name).connect(f).connect(g);
    }
  }
  function start(name) {
    ensure();
    if (layers[name]) return layers[name];
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    const l = (layers[name] = { gain: g, v: 0 });
    if (!FILE.has(name)) { build(ctx, name, g); return l; }
    load(ctx, name).then(() => {
      if (layers[name] !== l) return;
      l.src = build(ctx, name, g);
      g.gain.cancelScheduledValues(ctx.currentTime);   // 받는 사이 올라간 크기를 0 에서 다시 서서히
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.setTargetAtTime(loudness(name, l.v), ctx.currentTime, 0.4);
    }).catch(() => { if (layers[name] === l) { g.disconnect(); delete layers[name]; if (onfail) onfail(name); } });
    return l;
  }
  // 녹음 소리는 하나에 약 20MB 라 끄면 메모리에서 비운다
  function release(name) {
    const l = layers[name];
    clearTimeout(l.off);
    l.off = setTimeout(() => {
      if (layers[name] !== l || l.v > 0) return;
      if (l.src) l.src.stop();
      l.gain.disconnect(); delete layers[name]; delete bufs[name];
    }, 3000);
  }
  function loop(cx, name) {
    const src = cx.createBufferSource();
    src.buffer = bufs[name] || (bufs[name] = makeBuffer(cx, RECIPES[name]));
    src.loop = true;
    src.start();
    return src;
  }
  function lfo(cx, hz, depth, param) {
    const o = cx.createOscillator(), k = cx.createGain();
    o.frequency.value = hz; k.gain.value = depth;
    o.connect(k).connect(param);
    o.start();
  }
  const loudness = (name, v) => v * v * (LVL[name] || .5);

  // ---------- 아이폰 ----------
  // 아이폰은 홈으로 나가거나 화면을 끄면 계산 소리(AudioContext)를 멈추고, 돌아와도 되살아나지 않는다 [실측 1222, iOS 15.8].
  // <audio> 는 계속 나오므로, 켠 소리들을 미리 한 덩어리(48초)로 섞어 <audio> 로 되풀이한다.
  const UA = navigator.userAgent;
  const IOS = !window.CineNative && (/iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1));
  // 재생기 둘을 번갈아 EDGE 초 겹쳐 튼다: <audio loop> 는 아이폰에서 처음으로 돌아갈 때 약 1초 끊긴다 [실측 1222]
  const I = { els: [], cur: 0, url: null, on: false, lv: {}, made: '', job: 0, timer: 0, own: 0, onstop: null };
  const SR = 44100, MIX = 48, EDGE = 2;

  function wavUrl(ch, n) {
    const out = new DataView(new ArrayBuffer(44 + n * 4));
    const str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); out.setUint32(4, 36 + n * 4, true); str(8, 'WAVEfmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 2, true);
    out.setUint32(24, SR, true); out.setUint32(28, SR * 4, true); out.setUint16(32, 4, true); out.setUint16(34, 16, true);
    str(36, 'data'); out.setUint32(40, n * 4, true);
    const pcm = new Int16Array(out.buffer, 44);
    for (let c = 0; c < 2; c++) if (ch) { const d = ch[c]; for (let i = 0; i < n; i++) pcm[i * 2 + c] = Math.max(-1, Math.min(1, d[i])) * 32767; }
    return URL.createObjectURL(new Blob([out.buffer], { type: 'audio/wav' }));
  }
  // sec 초짜리로 섞는다. out 이면 끝까지 서서히 작아진다(타이머 마지막 1분)
  async function mixdown(lv, sec, out) {
    const n = Math.floor(SR * sec);
    const cx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(2, n, SR);
    const m = cx.createGain();
    if (out) { m.gain.setValueAtTime(1, 0); m.gain.linearRampToValueAtTime(0, sec); }
    else {   // 앞뒤 EDGE 초는 겹쳤을 때 크기가 고르도록 사인 곡선으로
      const up = new Float32Array(65).map((_, k) => Math.sin(k / 64 * Math.PI / 2));
      m.gain.setValueAtTime(0, 0);
      m.gain.setValueCurveAtTime(up, 0, EDGE);
      m.gain.setValueCurveAtTime(up.slice().reverse(), sec - EDGE - 0.001, EDGE);
    }
    m.connect(cx.destination);
    Object.keys(bufs).forEach((k) => { if (FILE.has(k) && !(k in lv)) delete bufs[k]; });
    await Promise.all(Object.keys(lv).map((k) => load(cx, k).catch(() => { if (onfail) onfail(k); })));
    Object.keys(lv).filter((k) => !FILE.has(k) || bufs[k]).forEach((k) => {
      const g = cx.createGain(); g.gain.value = loudness(k, lv[k]);
      g.connect(m); build(cx, k, g);
    });
    return new Promise((ok, no) => {
      cx.oncomplete = (e) => ok(wavUrl([e.renderedBuffer.getChannelData(0), e.renderedBuffer.getChannelData(1)], n));
      const p = cx.startRendering();
      if (p && p.catch) p.catch(no);
    });
  }
  const iosLevels = () => Object.fromEntries(Object.entries(I.lv).filter(([, v]) => v > 0));
  function iosEls() {
    if (I.els.length) return I.els;
    I.els = [0, 1].map((n) => {
      const el = new Audio();
      const turn = () => {   // 끝나기 EDGE 초 전에 다른 재생기를 처음부터
        if (!I.on || I.cur !== n || I.made === 'fade' || !I.made) return;
        const o = I.els[1 - n];
        I.own = Date.now(); I.cur = 1 - n; o.loop = false;
        if (o.src !== I.url) o.src = I.url; else o.currentTime = 0;
        o.play().catch(() => {});
      };
      el.addEventListener('timeupdate', () => { if (el.duration > EDGE * 3 && el.duration - el.currentTime <= EDGE + 0.2) turn(); });
      el.addEventListener('ended', turn);
      el.addEventListener('pause', () => setTimeout(() => {   // 전화·시리가 멈췄을 때 앱에 알림
        if (I.on && I.els.every((x) => x.paused) && Date.now() - I.own > 3000 && I.made && I.onstop) I.onstop();
      }, 600));
      return el;
    });
    return I.els;
  }
  const iosPause = () => { I.own = Date.now(); I.els.forEach((x) => x.pause()); };
  // 쉬는 재생기에 새 음원을 넣고, 소리가 나기 시작하면 앞의 것을 멈춘다(못 틀면 앞의 것이 그대로 이어진다)
  function iosSwap(url, made) {
    const n = 1 - I.cur, el = iosEls()[n], prev = I.els[I.cur], old = I.url, oldMade = I.made;
    I.own = Date.now(); I.url = url; I.made = made; I.cur = n;
    el.loop = false; el.src = url;
    if (made !== 'fade') el.addEventListener('loadedmetadata', () => { el.currentTime = EDGE * 0.6; }, { once: true });
    el.play().then(() => {
      I.own = Date.now(); prev.pause();
      if (old && old !== url) setTimeout(() => URL.revokeObjectURL(old), 4000);
    }).catch(() => { if (I.url === url && !prev.paused) { I.cur = 1 - n; I.url = old; I.made = oldMade; } });
  }
  function iosUpdate(wait) {
    clearTimeout(I.timer);
    I.timer = setTimeout(() => {
      if (!I.on) return;
      const lv = iosLevels(), key = JSON.stringify(lv);
      if (key === '{}') { I.job++; I.made = ''; iosPause(); return; }
      if (key === I.made) { if (I.els.every((x) => x.paused)) { I.own = Date.now(); I.els[I.cur].play().catch(() => {}); } return; }
      const job = ++I.job;
      mixdown(lv, MIX, false).then((u) => {
        if (job !== I.job || !I.on) return URL.revokeObjectURL(u);
        iosSwap(u, key);
      }).catch(() => {});
    }, wait);
  }
  const ios = {
    set(name, v) { if ((I.lv[name] || 0) === v) return; I.lv[name] = v; if (I.on) iosUpdate(I.made ? 350 : 30); },
    // 손가락으로 누른 그 순간 <audio> 를 한 번 틀어 두어야 뒤이은 재생이 허락된다 → 소리 없는 음원부터
    resume() {
      I.on = true;
      if (!I.els.length) {
        const u = wavUrl(null, SR); I.own = Date.now();
        iosEls().forEach((el) => { el.loop = true; el.src = u; el.play().catch(() => {}); });
      }
      iosUpdate(30);
    },
    suspend() { I.on = false; I.job++; clearTimeout(I.timer); iosPause(); },
    fadeTo(v, sec) {
      if (v > 0) { if (I.made === 'fade') { I.made = ''; if (I.on) iosUpdate(30); } return; }
      if (sec < 5) { I.job++; clearTimeout(I.timer); iosPause(); return; }
      const lv = iosLevels(); if (!I.on || !Object.keys(lv).length) return;
      const job = ++I.job;
      mixdown(lv, sec, true).then((u) => { if (job !== I.job || !I.on) return URL.revokeObjectURL(u); iosSwap(u, 'fade'); }).catch(() => {});
    }
  };
  // 호흡 안내음은 화면을 보며 쓰니 계산 소리 그대로. 화면 밖에 다녀오면 멈춘 틀을 버리고 새로 만든다
  if (IOS) document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ctx) { try { ctx.close(); } catch (e) { /* 이미 닫힘 */ } ctx = master = cue = null; }
  });

  return {
    sounds: SOUNDS,
    names: SOUNDS.map((s) => s.id),
    cats: ['rainCat', 'nature', 'water', 'place', 'things', 'noise', 'brain'],
    ios: IOS,
    onStop(fn) { I.onstop = fn; },
    onFail(fn) { onfail = fn; },   // 소리 파일을 못 받음
    // v: 0~1
    set(name, v) {
      if (IOS) return ios.set(name, v);
      if (v <= 0 && !layers[name]) return;
      const l = start(name);
      l.v = v;
      if (v <= 0 && FILE.has(name)) release(name);
      l.gain.gain.setTargetAtTime(loudness(name, v), ctx.currentTime, 0.4);
    },
    resume() { if (IOS) return ios.resume(); ensure(); if (ctx.state !== 'running') ctx.resume(); },
    suspend() { if (IOS) return ios.suspend(); if (ctx && ctx.state === 'running') ctx.suspend(); },
    fadeTo(v, sec) {
      if (IOS) return ios.fadeTo(v, sec);
      if (!ctx) return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(v, ctx.currentTime + sec);
    },
    // 호흡 안내음: 들이쉴 때 커지고 내쉴 때 작아지는 부드러운 화음
    cue(level, sec) {
      ensure();
      if (ctx.state !== 'running') ctx.resume();
      if (!cue) {
        cue = ctx.createGain(); cue.gain.value = 0;
        const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
        [196, 293.7, 392].forEach((hz, i) => {
          const o = ctx.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = hz;
          o.connect(lp); o.start();
        });
        lp.connect(cue).connect(ctx.destination);
      }
      cue.gain.cancelScheduledValues(ctx.currentTime);
      cue.gain.setValueAtTime(cue.gain.value, ctx.currentTime);
      cue.gain.linearRampToValueAtTime(level * 0.06, ctx.currentTime + Math.max(0.05, sec));
    }
  };
})();
