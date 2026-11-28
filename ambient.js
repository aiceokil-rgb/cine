// 배경 소리: 외부 효과음 없이 계산으로 만든다(저작권 걱정 없음)
// 각 소리는 처음 켤 때 한 번 버퍼로 만들어 두고 이어 붙여 반복한다
const Ambient = (() => {
  let ctx = null, master = null, cue = null;
  const layers = {};            // name -> {gain}
  const LEN = 12;               // 버퍼 길이(초)

  // lvl: 소리마다 크기를 맞추는 값. cat: 소리 탭의 분류
  const SOUNDS = [
    { id: 'rain', cat: 'nature', lvl: .6 },
    { id: 'wind', cat: 'nature', lvl: .9 },
    { id: 'night', cat: 'nature', lvl: .5 },
    { id: 'fire', cat: 'nature', lvl: .6 },
    { id: 'waves', cat: 'water', lvl: .6 },
    { id: 'stream', cat: 'water', lvl: .55 },
    { id: 'drips', cat: 'water', lvl: .5 },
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

  function makeBuffer(fill) {
    const sr = ctx.sampleRate, n = Math.floor(sr * (LEN + 1));
    const buf = ctx.createBuffer(2, n - Math.floor(sr), sr);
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

  function start(name) {
    ensure();
    if (layers[name]) return layers[name];
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(master);
    if (BEATS[name]) {
      const [f, b] = BEATS[name];
      const m = ctx.createChannelMerger(2);
      [f, f + b].forEach((hz, ch) => {
        const o = ctx.createOscillator();
        o.frequency.value = hz;
        o.connect(m, 0, ch);
        o.start();
      });
      m.connect(g);
    } else if (name === 'wind') {
      // 바람: 소리 높이와 크기가 천천히 오르내린다
      const src = loop('wind');
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.Q.value = 0.8; bp.frequency.value = 520;
      const amp = ctx.createGain(); amp.gain.value = 0.65;
      lfo(0.07, 320, bp.frequency);
      lfo(0.11, 0.35, amp.gain);
      src.connect(bp).connect(amp).connect(g);
    } else {
      const f = ctx.createBiquadFilter();
      f.type = FILTER[name][0]; f.frequency.value = FILTER[name][1];
      loop(name).connect(f).connect(g);
    }
    return (layers[name] = { gain: g });
  }
  function loop(name) {
    const src = ctx.createBufferSource();
    src.buffer = makeBuffer(RECIPES[name]);
    src.loop = true;
    src.start();
    return src;
  }
  function lfo(hz, depth, param) {
    const o = ctx.createOscillator(), k = ctx.createGain();
    o.frequency.value = hz; k.gain.value = depth;
    o.connect(k).connect(param);
    o.start();
  }

  return {
    sounds: SOUNDS,
    names: SOUNDS.map((s) => s.id),
    cats: ['nature', 'water', 'noise', 'brain'],
    // v: 0~1
    set(name, v) {
      if (v <= 0 && !layers[name]) return;
      const l = start(name);
      l.gain.gain.setTargetAtTime(v * v * (LVL[name] || .5), ctx.currentTime, 0.4);
    },
    resume() { ensure(); if (ctx.state !== 'running') ctx.resume(); },
    suspend() { if (ctx && ctx.state === 'running') ctx.suspend(); },
    fadeTo(v, sec) {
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
