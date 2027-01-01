// Cinema Ballad — 모드를 고르면 곡이 겹쳐 넘어가며 끊김 없이 이어진다
// 화면: 홈 · 음악 · 소리 · 수면(알람·기록) + 재생 화면 + 호흡
const MODES = ['focus', 'relax', 'sleep', 'memory'];
const XFADE = 8;                       // 곡 사이 겹침(초)
const MODE_VOL = { focus: 0.85, relax: 0.8, sleep: 0.6, memory: 0.85 };
const SLEEP_TIMER_OPTS = [15, 30, 45, 60, 90, 0];
const FADE_OPTS = [30, 60, 180, 300];
const AUDIO_CACHE = 'cine-audio-v1';
const MEDIA = 'https://duriup.com.br/media/cine/';   // 웹판 곡(audio/)·영상(video/) 자리 — Hostinger, CORS 허용(.htaccess)
const NATIVE = window.CineNative || null;   // 안드로이드 앱 안: 곡이 앱 안에 있고, 알림창 버튼·알람은 앱이 맡는다

// 미리 만든 믹스(이름은 i18n 키)
const PRESETS = [
  { key: 'mixRainyNight', layers: { rain: 60, fire: 20, night: 15 } },
  { key: 'mixSeaside', layers: { waves: 65, wind: 25 } },
  { key: 'mixFireside', layers: { fire: 60, rain: 30 } },
  { key: 'mixDeepSleep', layers: { noise: 50, delta: 40, heart: 20 } },
  { key: 'mixFocus', layers: { pink: 40, alpha: 40, stream: 25 } },
  { key: 'mixCinema', layers: { projector: 45, vinyl: 40, window: 35 } },
  { key: 'mixCafe', layers: { cafe: 50, window: 45 } },
  { key: 'mixTrain', layers: { train: 60, rain: 25 } },
  { key: 'mixCamp', layers: { tent: 55, frogs: 25, fire: 35 } }
];
// 호흡: [동작, 초]
const PATTERNS = {
  calm: [['inhale', 4], ['exhale', 6]],
  box: [['inhale', 4], ['hold', 4], ['exhale', 4], ['hold', 4]],
  sleep: [['inhale', 4], ['hold', 7], ['exhale', 8]]
};
const PAT_KEY = { calm: 'patCalm', box: 'patBox', sleep: 'patSleep' };

// 소리 그림(선 그림, 24칸)
const ICONS = {
  rain: '<path d="M7 15a4 4 0 0 1 .4-8 5 5 0 0 1 9.6 1.5A3.3 3.3 0 0 1 17 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>',
  wind: '<path d="M3 8h11a3 3 0 1 0-3-3M3 12h15a3 3 0 1 1-3 3M3 16h7"/>',
  night: '<path d="M16 4a7 7 0 1 0 4.5 11.5A6 6 0 0 1 16 4z"/><path d="M5 4v3M3.5 5.5h3M8 10v2M7 11h2"/>',
  fire: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2.5 1.2-3.8 2.4-5 0 2 .9 3.3 2.1 3.3C11.5 8 11 5.5 12 3z"/><path d="M5 21h14"/>',
  waves: '<path d="M2 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0M2 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0"/>',
  stream: '<path d="M5 3c4 2.5-2 6 2 9s-2 6.5 2 9M12 3c4 2.5-2 6 2 9s-2 6.5 2 9"/><circle cx="19" cy="7" r="1"/><circle cx="18" cy="16" r="1"/>',
  drips: '<path d="M12 3c2.8 4.4 5.5 7.3 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 10.3 9.2 7.4 12 3z"/><path d="M9.5 14a2.5 2.5 0 0 0 2.5 2.5"/>',
  white: '<path d="M3 12h1M6 8v8M9 4v16M12 9v6M15 6v12M18 10v4M21 12h0"/>',
  pink: '<path d="M2 12c1.5-5 3-5 4.5 0s3 5 4.5 0 3-5 4.5 0 3 5 4.5 0"/>',
  noise: '<path d="M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-5 5-3"/><path d="M2 19h20" opacity=".5"/>',
  fan: '<circle cx="12" cy="12" r="1.6"/><path d="M12 10.4C11 6 13 3 15.6 4c2 .9.4 5-3.6 6.4M13.6 12.4c4.4 1 6.6 3.4 5.6 5.8-.9 2-5 .3-5.6-5.8M10.5 12.6C6.4 14 3.6 12.6 4 10c.3-2.2 4.6-1.6 6.5 2.6"/>',
  heart: '<path d="M3 12h4l2-4.5 3 9 2.2-4.5H21"/>',
  delta: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><text x="12" y="19" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">δ</text>',
  theta: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><text x="12" y="19" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">θ</text>',
  alpha: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/><text x="12" y="19" font-size="7" text-anchor="middle" stroke="none" fill="currentColor">α</text>',
  thunder: '<path d="M7 13a4 4 0 0 1 .4-8 5 5 0 0 1 9.6 1.5A3.3 3.3 0 0 1 17 13"/><path d="M12.5 10l-3 5h4l-2.5 5"/><path d="M6.5 16l-1 2.5M17.5 16l-1 2.5"/>',
  tent: '<path d="M3 20L12 8l9 12zM12 8v0M9.5 20l2.5-5 2.5 5"/><path d="M6 3l-1 2.5M12 2l-1 2.5M18 3l-1 2.5"/>',
  carrain: '<path d="M4 18v-4l2-5h12l2 5v4zM4 14h16"/><circle cx="7.5" cy="18" r="1.6"/><circle cx="16.5" cy="18" r="1.6"/><path d="M7 3L6 5.5M12 3l-1 2.5M17 3l-1 2.5"/>',
  window: '<rect x="4" y="3" width="16" height="18" rx="1.5"/><path d="M12 3v18M4 12h16M7.5 6v2M16 6.5v2M8.5 15v2.5M16.5 15v2"/>',
  birds: '<path d="M4 13c0-4 3-7 7-7 2.5 0 4 1.5 4.5 3.5L20 11l-4.5 1.5C15 16 12 18 9 18H4l3-2.5C5 15 4 14 4 13z"/><circle cx="12" cy="9.5" r=".6"/><path d="M9 18v3M12 17.5V21"/>',
  frogs: '<path d="M4 14c0-4 3.5-6 8-6s8 2 8 6-3.5 5.5-8 5.5S4 18 4 14z"/><circle cx="7.5" cy="7.5" r="2.3"/><circle cx="16.5" cy="7.5" r="2.3"/><path d="M8 14.5c2.4 1.8 5.6 1.8 8 0"/>',
  cicada: '<path d="M12 5c1.8 0 3 1.4 3 3.5v7c0 2.5-1.2 4.5-3 4.5s-3-2-3-4.5v-7C9 6.4 10.2 5 12 5z"/><path d="M9 10c-3 2-4.5 5.5-4 9 2-.8 3.5-2 4.5-4M15 10c3 2 4.5 5.5 4 9-2-.8-3.5-2-4.5-4M10.5 5L9 2.500M13.5 5L15 2.5"/>',
  blizzard: '<path d="M12 3v18M4.2 7.500l15.6 9M19.8 7.500l-15.6 9"/><path d="M9.5 4.500L12 7l2.5-2.500M9.5 19.500L12 17l2.5 2.5"/>',
  waterfall: '<path d="M3 5h6v11M21 5h-6v11M12 5v9M9 5h6"/><path d="M3 19c1.5-1.5 3-1.5 4.5 0s3 1.5 4.5 0 3-1.5 4.5 0 3 1.5 4.5 0"/>',
  undersea: '<path d="M3 13c3-5 9-6 13-2l4-3v10l-4-3c-4 4-10 3-13-2z"/><circle cx="7.5" cy="12" r=".7"/><circle cx="6" cy="5.5" r="1.2"/><circle cx="10" cy="3.5" r=".8"/>',
  harbor: '<path d="M3 16h18l-2.5 4h-13zM11 16V3l7 10h-7M8.5 13V7L5 13z"/>',
  cafe: '<path d="M5 9h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10.500h1.500a2.5 2.5 0 0 1 0 5H17"/><path d="M8.5 6c0-1.5 1-1.5 1-3M12.5 6c0-1.5 1-1.5 1-3"/>',
  train: '<rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 11h14M12 3v8M8 21l2-4M16 21l-2-4"/><circle cx="8.5" cy="14" r=".7"/><circle cx="15.5" cy="14" r=".7"/>',
  plane: '<path d="M12 2.500c1 0 1.5 1.2 1.5 2.500v4.500l7 4.500v2l-7-2v4l2 1.500V21L12 20l-3.5 1v-1.500l2-1.500v-4l-7 2v-2l7-4.500V5c0-1.3.5-2.5 1.5-2.500z"/>',
  city: '<path d="M3 21V10h5v11M8 21V4h7v17M15 21v-9h6v9M2 21h20"/><path d="M11 8h1M11 12h1M11 16h1M18 15.500h.500M5.5 13.500H6"/>',
  library: '<path d="M12 6c-2-1.5-5-2-8-1.500V18c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.500V4.500C17 4 14 4.5 12 6zM12 6v13.5"/>',
  projector: '<circle cx="8" cy="6.5" r="3.5"/><circle cx="15.5" cy="7.5" r="2.5"/><rect x="4" y="11" width="12" height="7" rx="1.5"/><path d="M16 13.500l5-2v6l-5-2M7 18l-1.5 3M13 18l1.5 3"/>',
  vinyl: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r=".6"/><path d="M6.5 12A5.5 5.5 0 0 1 12 6.500M17.5 12a5.5 5.5 0 0 1-5.5 5.5"/>',
  typewriter: '<path d="M7 10V3h10v7M4 10h16v3H4zM5 13l-1.5 7h17L19 13"/><path d="M9.5 6h5M8 16h0M11 16h0M14 16h0M17 16h0M9 18.300h6"/>',
  keys: '<rect x="2.5" y="6.5" width="19" height="11" rx="2"/><path d="M6 10h0M9 10h0M12 10h0M15 10h0M18 10h0M7.5 14h9"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3.5 2M12 3.500V5M12 19v1.500M3.5 12H5M19 12h1.5"/>',
  cat: '<path d="M5 10V4l4 3h6l4-3v6a7.5 7.5 0 0 1-14 0z"/><path d="M5 10c0 5 3 9 7 9s7-4 7-9"/><path d="M9 11.500h0M15 11.500h0M11 14.500l1 .8 1-.800M2.5 13l3 .500M21.5 13l-3 .5"/>',
  chimes: '<path d="M5 6h14M12 3v3M7 6v8M10.3 6v11M13.7 6v9M17 6v7"/><circle cx="12" cy="20" r="1.3"/>',
  bowl: '<path d="M4 11h16c0 5-3.5 8-8 8s-8-3-8-8zM9 21h6"/><path d="M8 7c0-1.5 1-1.5 1-3M12 7c0-1.5 1-1.5 1-3M16 7c0-1.5 1-1.5 1-3"/>'
};
const svg = (inner, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24">${inner}</svg>`;
const HEART = '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>';
const MOON = '<path d="M20 15A8 8 0 1 1 9 4a6.5 6.5 0 0 0 11 11z"/>';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const store = {
  get(k, d) { try { const v = localStorage.getItem('cs.' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('cs.' + k, JSON.stringify(v)); } catch {} }
};
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const S = {
  lang: store.get('lang', null) || detectLang(),
  data: null, trackMode: {}, mode: null, pool: null, poolLabel: null, queue: [], hist: [], cur: null,
  playing: false, ambOnly: false,
  timerMin: 0, timerEnd: 0, fading: false,
  layers: store.get('layers', {}), musicVol: store.get('musicVol', 80),
  favs: store.get('favs', []), mixes: store.get('mixes', []),
  recent: store.get('recent', []),
  tab: 'home', musicCat: 'all', soundCat: 'all',
  sleep: store.get('sleep', { log: [], open: null }),
  sleepTimer: store.get('sleepTimer', 30),
  sleepWhat: store.get('sleepWhat', 'music'),   // 'music' | 'sound' | 'both'
  sleepSnd: store.get('sleepSnd', null),       // 고른 잠 소리 { name, layers } (없으면 지금 켜 둔 소리)
  sleepTouched: false,                         // 이번에 직접 골랐는지(듣던 것이 있으면 그것이 기본)
  bed: store.get('bed', { on: false, h: 22, m: 30 }),
  alarm: store.get('alarm', { on: false, h: 7, m: 0, src: null, fade: 60, snooze: true })
};

// 아이폰·아이패드: 웹이 소리 크기를 못 바꾸고(volume 늘 1), 누르지 않은 오디오는 저절로 못 튼다
// → 오디오 하나로 이어 틀고(겹침 없음), 음악 크기 막대는 숨김(폰 음량 단추) [1222 아이폰 점검]
const IOS = !NATIVE && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

function detectLang() {
  const l = (navigator.language || 'pt').slice(0, 2).toLowerCase();
  return LANG[l] ? l : 'pt';
}
const t = (k, v) => {
  let s = (LANG[S.lang] && LANG[S.lang][k]) || LANG.en[k] || k;
  if (v) for (const [a, b] of Object.entries(v)) s = s.replace('{' + a + '}', b);
  return s;
};
const locale = () => ({ pt: 'pt-BR', en: 'en-US', es: 'es', ko: 'ko-KR', zh: 'zh-CN' }[S.lang]);
const clock = (ts) => new Date(ts).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
const clockMin = (m) => { const d = new Date(); d.setHours(0, (Math.round(m) % 1440 + 1440) % 1440, 0, 0); return clock(d); };
const dur = (min) => {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return S.lang === 'ko' ? `${h}시간 ${m}분` : S.lang === 'zh' ? `${h}小时${m}分钟` : `${h}h ${m}min`;
};
const secLabel = (s) => (s < 60 ? s + t('sec') : s / 60 + ' ' + t('min'));

// ---------- 화면 문구 ----------
function applyLang() {
  document.documentElement.lang = locale();
  $$('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
  $$('[data-i18n-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
  $('#greet').textContent = t(partOfDay());
  renderAll();
  renderTimerOpts();
  if (S.mode) $('#modeName').textContent = S.poolLabel || t(S.mode);
  updateTimerLabel();
}
function renderAll() {
  renderHome(); renderMusic(); renderSounds(); renderSleep(); renderPlayerLayers(); renderMini();
}

function partOfDay() {
  const h = new Date().getHours();
  return h < 5 ? 'lateNight' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : h < 22 ? 'evening' : 'lateNight';   // 'night' 는 귀뚜라미 소리 이름이라 따로
}
function recommendedMode() {
  const h = new Date().getHours();
  return h >= 5 && h < 12 ? 'focus' : h < 17 && h >= 12 ? 'relax' : h >= 17 && h < 21 ? 'memory' : 'sleep';
}

// ---------- 탭 ----------
// 글자 크기를 키운 폰(안드로이드 앱·인스타 안 창)이나 시작 단추 묶음이 화면의 1/3 가까이 되는 작은 화면 = body.bigtext [1230]
function fitBig() {
  const m = document.createElement('span'); m.textContent = 'M';
  m.style.cssText = 'position:absolute;visibility:hidden;font:20px/1 sans-serif';
  document.body.appendChild(m);
  const z = m.offsetHeight / 20; m.remove();
  document.body.style.setProperty('--z', Math.max(1, z));
  const d = document.querySelector('.night .dock');
  document.body.classList.toggle('bigtext', z > 1.2 || (!!d && d.offsetHeight > innerHeight * 0.3));
}
addEventListener('resize', fitBig);

function showTab(name) {
  if (name === 'sleep' && S.tab !== 'sleep') S.sleepTouched = false;
  S.tab = name;
  syncDim();
  $$('.tab').forEach((el) => (el.hidden = el.id !== 'tab-' + name));
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === name));
  window.scrollTo(0, 0);
  if (window.DuriupKit) DuriupKit.navTab(name);   // 뒤로 가기 = 바로 전 탭(kit nav)
  ({ home: renderHome, music: renderMusic, sounds: renderSounds, sleep: renderSleep, info: renderInfo })[name]();
  fitBig();
  moveHead(name);
}

// 머리줄 단추 (?)·나가기도 하나(#dkHead)를 지금 탭 머리줄 오른쪽으로 옮긴다 — 모든 탭에 있게 [검증실 1224]
function moveHead(name) {
  const top = $(`#tab-${name} > .top`), head = $('#dkHead');
  if (top && head && head.parentNode !== top) top.appendChild(head);
}

// ---------- 정보: 채널·사용법·문의 ----------
const CONTACT = 'contato@duriup.com.br';
const APP_VERSION = '1.0.22';   // sw.js 의 v · novidades.json 맨 앞 판과 같게
const SHARE_URL = 'https://cine.duriup.com.br/';
const SHARE_TEXT = {
  pt: 'Música de cinema para focar, relaxar e dormir — grátis, no navegador:',
  es: 'Música de cine para concentrarte, relajarte y dormir — gratis, en el navegador:',
  en: 'Movie music to focus, relax and sleep — free, in your browser:',
  ko: '집중·휴식·수면을 위한 영화 음악 — 무료, 브라우저에서 바로:',
  zh: '用于专注、放松和睡眠的电影音乐——免费，浏览器即用：'
};
// Mais 탭 자리 A: 이 앱 고유 설정(언어·설치 줄은 kit 1.4 가 그림 — 여기 넣지 않음)
// 테마 = 밝게·어둡게 두 가지만, 저장값 없으면 어둡게(<head> 스크립트가 먼저 붙임) [KIL 1213]
const curTheme = () => (document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark');
function applyTheme(m) {
  m = m === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', m);
  store.set('theme', m);
  $('#metaTheme').setAttribute('content', m === 'light' ? '#f6f0e4' : '#0d0b09');
  if (window.DuriupKit && DuriupKit.themeSync) DuriupKit.themeSync();
}
const openHow = () => { $('#howSheet').hidden = false; };
const setLang = (code) => { S.lang = code; store.set('lang', S.lang); applyLang(); };
const MAIS_SETTINGS = !NATIVE ? [] : [   // 알람은 안드로이드 앱에서만 — 웹판에는 알람 자리를 모두 뺌 [기획부 1222]
  { icon: '⏰', label: { pt: 'Alarme', es: 'Alarma', en: 'Alarm', ko: '알람', zh: '闹钟' },
    onClick: () => { showTab('sleep'); $('#alarmCard').scrollIntoView({ behavior: 'smooth' }); } }
];
// 앱 소개 페이지 — 꼬리표: 웹 cine-mais / 안드로이드 cine-app (kit README 꼬리표 표, 1205 고침)
const ABOUT_URL = 'https://duriup.com.br/apps/cine-sound/?src=' + (NATIVE ? 'cine-app' : 'cine-mais');
function renderInfo() {
  $('#howList').innerHTML = [1, 2, 3, 4, 5].map((i) => `<li>${esc(t((NATIVE ? 'how' : i > 3 ? 'howWeb' : 'how') + i))}</li>`).join('');
  if (S.data && S.data.channel) $('#subLink').href = S.data.channel + '?sub_confirmation=1';
}

// ---------- 홈 ----------
function renderHome() {
  if (!S.data) return;
  const rec = recommendedMode();
  const order = [rec, ...MODES.filter((m) => m !== rec)];
  $('#modes').innerHTML = order.map((m) => {
    const img = S.data.modes[m] && S.data.modes[m].img;
    return `<button class="mode ${m === rec ? 'rec' : ''}" data-mode="${m}">
      <span class="mode-bg" style="${img ? `background-image:url('${img}')` : ''}"></span>
      <span class="mode-txt">
        ${m === rec ? `<em>${t('recommended')}</em>` : ''}
        <strong>${t(m)}</strong><small>${t(m + 'Sub')}</small>
      </span></button>`;
  }).join('');

  const a = S.alarm;
  $('#quick').innerHTML = `
    <button class="tile" data-go="breath">${svg('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/>')}<b>${t('breath')}</b><small>${t('breathSub')}</small></button>
    ${!NATIVE ? '' : `<button class="tile" data-go="alarm">${svg('<circle cx="12" cy="13" r="7"/><path d="M12 9v4l2.5 2M5 4L3 6M19 4l2 2"/>')}<b>${t('alarm')}</b>${a.on ? `<small>${clockMin(a.h * 60 + a.m)}</small>` : ''}</button>`}
    <button class="tile" data-go="mixes">${svg(ICONS.rain)}<b>${t('mixes')}</b><small>${PRESETS.length + S.mixes.length}</small></button>`;

  $('#picks').innerHTML = todayPicks().map((id) => {
    const tr = S.data.tracks[id];
    return `<div class="pick" data-play="${id}" data-list="picks">
      <span class="pick-img" style="${tr.img ? `background-image:url('${tr.img}')` : ''}"></span>
      <b>${esc(tr.title)}</b><small>${t(S.trackMode[id])}</small></div>`;
  }).join('');
  renderWeekly();
  renderMorning();
}

// 날짜마다 같은 8곡(하루 동안 바뀌지 않게)
function todayPicks() {
  const ids = MODES.flatMap((m) => (S.data.modes[m] || {}).tracks || []).filter((id) => !(S.data.tracks[id] || {}).wk);
  let seed = +new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, 8);
}

// ---------- 음악 탭 ----------
function listFor(key) {
  if (!S.data) return [];
  if (key === 'all') return MODES.flatMap((m) => (S.data.modes[m] || {}).tracks || []);
  if (key === 'liked') return S.favs.filter((id) => S.data.tracks[id]);
  if (key === 'picks') return todayPicks();
  if (key === 'week') return WK.ids.slice();
  return (S.data.modes[key] && S.data.modes[key].tracks) || [];
}
function listLabel(key) { return key === 'all' ? t('musicTitle') : key === 'picks' ? t('todayPicks') : key === 'week' ? t('newWeek') : t(key); }

function renderMusic() {
  if (!S.data) return;
  const cats = ['all', 'liked', ...MODES];
  $('#musicCats').innerHTML = selRow('musicCat', (S.musicCat === 'liked' ? '♥ ' : '') + t(S.musicCat));
  const ids = listFor(S.musicCat);
  $('#musicCount').textContent = t('tracks', { n: ids.length });
  $('#trackList').innerHTML = ids.length ? ids.map((id) => trackRow(id, S.musicCat)).join('')
    : `<p class="hint">${t('noLiked')}</p>`;
}
function trackRow(id, listKey) {
  const tr = S.data.tracks[id], fav = S.favs.includes(id), cur = S.cur && S.cur.id === id;
  return `<div class="row ${cur ? 'cur' : ''}" data-play="${id}" data-list="${listKey}">
    <span class="thumb" style="${tr.img ? `background-image:url('${tr.img}')` : ''}"></span>
    <span class="row-txt"><b>${esc(tr.title)}${tr.wk && WK.ids.includes(id) && wkBadge() ? ` <em class="nv">${t('novo')}</em>` : ''}</b><small>${esc(tr.album)} · ${t(S.trackMode[id])}</small></span>
    <button class="heart ${fav ? 'on' : ''}" data-fav="${id}" aria-label="${t('like')}">${svg(HEART)}</button></div>`;
}
function toggleFav(id) {
  const i = S.favs.indexOf(id);
  if (i >= 0) S.favs.splice(i, 1); else S.favs.unshift(id);
  store.set('favs', S.favs);
  renderMusic(); updateFavBtn();
}
function updateFavBtn() { $('#favBtn').classList.toggle('on', !!(S.cur && S.favs.includes(S.cur.id))); }

// ---------- 소리 탭 ----------
const anyLayer = () => Ambient.names.some((n) => (S.layers[n] || 0) > 0);
const activeNames = () => Ambient.names.filter((n) => (S.layers[n] || 0) > 0);

function renderSounds() {
  const cats = ['all', 'mixes', ...Ambient.cats];
  $('#soundCats').innerHTML = selRow('soundCat', t(S.soundCat === 'noise' ? 'noiseCat' : S.soundCat));
  const mixes = S.soundCat === 'mixes';
  $('#soundGrid').hidden = mixes;
  $('#mixList').hidden = !mixes;
  $('#brainHint').hidden = S.soundCat !== 'brain';
  if (mixes) renderMixes();
  else $('#soundGrid').innerHTML = Ambient.sounds.filter((s) => S.soundCat === 'all' || s.cat === S.soundCat).map((s, i, a) => {
    const on = (S.layers[s.id] || 0) > 0;
    const head = S.soundCat === 'all' && (!i || a[i - 1].cat !== s.cat) ? `<h3 class="pl-head">${t(s.cat === 'noise' ? 'noiseCat' : s.cat)}</h3>` : '';
    return `${head}<button class="plaque ${on ? 'on' : ''}" data-snd="${s.id}">
      <span class="pl-ic">${svg(ICONS[s.id])}</span><span class="pl-name">${t(s.id)}</span>
      ${s.cat === 'brain' ? `<small>${t(s.id + 'Sub')}</small>` : ''}</button>`;
  }).join('');
  renderActivePanel();
}
function renderMixes() {
  const card = (name, layers, attr, del) => `<div class="mix" ${attr}>
      <span class="mix-ics">${Object.keys(layers).filter((k) => ICONS[k]).map((k) => svg(ICONS[k])).join('')}</span>
      <b>${esc(name)}</b>${del}</div>`;
  $('#mixList').innerHTML =
    S.mixes.map((m, i) => card(m.name, m.layers, `data-mix="u${i}"`, `<button class="x" data-delmix="${i}" aria-label="${t('delete')}">×</button>`)).join('') +
    PRESETS.map((p, i) => card(t(p.key), p.layers, `data-mix="p${i}"`, '')).join('');
}
function sliderRows(names) {
  return names.map((n) => `<label class="slider"><span>${t(n)}</span>
    <input type="range" min="0" max="100" value="${S.layers[n] || 0}" data-layer="${n}"></label>`).join('');
}
function renderActivePanel() {
  // 켜진 소리 판은 목록 위에. 아래쪽 소리를 누를 때 목록이 밀려 손가락 밑이 바뀌지 않게 그만큼 따라 내린다 [1223]
  const names = activeNames(), el = $('#activePanel'), y = window.scrollY;
  const top = () => (S.soundCat === 'mixes' ? $('#mixList') : $('#soundGrid')).getBoundingClientRect().top + window.scrollY, was = top();
  el.hidden = !names.length;
  $('#activePanel').innerHTML = names.length ? `
    <p class="mixer-title">${t('activeSounds')}</p>
    <div class="layers">${sliderRows(names)}</div>
    <div class="sheet-row end"><button class="chip" id="clearSounds">${t('clearAll')}</button><button class="chip on" id="saveMixBtn">${t('saveMix')}</button></div>`
    : '';
  if (S.tab === 'sounds' && y > 60 && top() !== was) window.scrollTo(0, Math.max(0, y + top() - was));
}
function toggleSound(n) {
  S.layers[n] = (S.layers[n] || 0) > 0 ? 0 : 55;
  layersChanged();
}
function applyMix(layers) {
  Ambient.names.forEach((n) => (S.layers[n] = layers[n] || 0));
  layersChanged();
}
// 소리를 켜고 끌 때: 음악이 멈춰 있으면 소리만 튼다
function layersChanged() {
  store.set('layers', S.layers);
  if (S.sleepSnd && anyLayer()) setSleepSnd(null);
  if (S.bed.on) saveBed();   // 알림 글에 어젯밤 소리 이름이 들어간다
  if (anyLayer()) {
    if (!S.playing) S.ambOnly = true;
    Ambient.resume(); Ambient.fadeTo(1, 0.6);
  } else if (!S.playing) S.ambOnly = false;
  applyLayers();
  renderSounds(); renderPlayerLayers();
  setPlayingUI();
}
function applyLayers() { Ambient.names.forEach((n) => Ambient.set(n, (S.layers[n] || 0) / 100)); }

// ---------- 재생 엔진 (오디오 두 개를 번갈아 쓴다) ----------
const decks = [new Audio(), new Audio()];
decks.forEach((a) => { a.preload = 'auto'; a.crossOrigin = 'anonymous'; });
let active = 0;
const fades = new Map();             // audio -> interval
const isActive = () => S.playing || S.ambOnly;

function targetVol() { return (S.musicVol / 100) * (MODE_VOL[S.mode] || 0.8); }

function fade(a, to, sec, done) {
  clearInterval(fades.get(a));
  const from = a.volume, steps = Math.max(1, Math.round(sec * 10));
  let i = 0;
  fades.set(a, setInterval(() => {
    i++;
    a.volume = Math.min(1, Math.max(0, from + (to - from) * (i / steps)));
    if (i >= steps) { clearInterval(fades.get(a)); fades.delete(a); done && done(); }
  }, 100));
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// 섞되 최근 들은 곡은 뒤로(앱을 다시 열어도 기억, 기기 안에만) [1219 곡 되풀이]
const RECENT_MAX = 30;
function freshOrder(list) {
  const a = shuffle(list);
  if (a.length < 3) return a;
  const keep = Math.min(RECENT_MAX, Math.floor(a.length / 2));
  const rec = S.recent.slice(-keep);
  const fresh = a.filter((id) => !rec.includes(id));
  const old = rec.filter((id) => a.includes(id)); // 오래전에 들은 것부터
  return fresh.concat(old);
}
function nextTrack() {
  if (!S.queue.length) {
    S.queue = freshOrder(S.pool || S.data.modes[S.mode].tracks);
    if (S.cur && S.queue[0] === S.cur.id && S.queue.length > 1) S.queue.push(S.queue.shift());
  }
  for (let k = S.queue.length; k > 0 && !wkPlayable(S.queue[0]); k--) S.queue.shift();   // 인터넷 없으면 안 받아 둔 주간 곡은 건너뜀
  if (!S.queue.length) {
    const all = S.pool || S.data.modes[S.mode].tracks, ok = all.filter(wkPlayable);
    S.queue = freshOrder(ok.length ? ok : all);
  }
  return S.data.tracks[S.queue.shift()];
}
function markHeard(id) {
  S.recent = S.recent.filter((x) => x !== id).concat(id).slice(-RECENT_MAX);
  store.set('recent', S.recent);
}

function playTrack(tr, cross, back) {
  if (S.cur && !back && S.cur.id !== tr.id) { S.hist.push(S.cur.id); if (S.hist.length > 50) S.hist.shift(); }
  const prev = decks[active];
  if (!IOS) active = 1 - active;
  const a = decks[active];
  if (IOS) S.swap = Date.now(); else a.volume = 0;
  S.cur = tr;
  markHeard(tr.id);
  if (tr.wk ? WK.ready.has(tr.id) : DL.has(tr.id)) {          // 받아 둔 곡: 기기 안 파일로
    const deck = active;
    if (IOS && !a.src) { a.src = tr.src; a.play().catch(() => {}); }   // 첫 누름 안에서 바로 틀어 두어야 뒤이은 재생이 허락된다
    wkLocal(tr, deck).then((u) => { if (S.cur !== tr) return; a.src = u || tr.src; a.currentTime = 0; a.play().catch(() => {}); });
  } else {
    a.src = tr.src;
    a.currentTime = 0;
    a.play().catch(() => {});
    if (tr.wk) wkSave(tr);
  }
  if (!IOS) fade(a, targetVol(), cross ? XFADE : 1.5);
  if (!IOS && !prev.paused) fade(prev, 0, cross ? XFADE : 1, () => prev.pause());
  showTrack(tr);
}

function onTick() {
  const a = decks[active];
  if (!IOS && S.playing && !S.fading && a.duration && a.currentTime > a.duration - XFADE) {
    S.fading = true;
    playTrack(nextTrack(), true);
    setTimeout(() => (S.fading = false), (XFADE + 1) * 1000);
  }
  if (S.timerEnd) {
    const left = S.timerEnd - Date.now();
    if (left <= 60000 && left > 0 && !S.timerFading) {
      S.timerFading = true;
      if (!IOS) fade(decks[active], 0, left / 1000);
      Ambient.fadeTo(0, left / 1000);
    }
    // 아이폰은 음악을 서서히 줄일 수 없다 → 뚝 끊지 않고 지금 곡이 끝나면 멈춘다(아래 ended)
    if (left <= 0) { if (!IOS || !S.playing) timerDone(); else updateTimerLabel(); }
    else updateTimerLabel();
  }
}
function timerDone() { S.timerMin = 0; S.timerEnd = 0; stopAll(); toast(t('timerEnd')); updateTimerLabel(); renderTimerOpts(); }
setInterval(onTick, 500);
decks.forEach((a) => a.addEventListener('ended', () => {
  if (a !== decks[active] || !S.playing || S.fading) return;
  if (IOS && S.timerEnd && S.timerEnd <= Date.now()) return timerDone();
  playTrack(nextTrack(), false);
}));
// 곡을 못 읽음: 다른 곡으로 넘어가되, 세 번 이어 실패하면 멈춘다(인터넷이 끊겼을 때 끝없이 넘기지 않게)
let errRun = 0;
decks.forEach((a) => a.addEventListener('playing', () => { errRun = 0; }));
decks.forEach((a) => a.addEventListener('error', () => {
  if (a !== decks[active] || !S.playing || !a.getAttribute('src')) return;
  if (!navigator.onLine || errRun >= 2) toast(t('offline'));
  if (++errRun >= 3) { errRun = 0; return stopAll(); }
  setTimeout(() => S.playing && playTrack(nextTrack(), false), 1500);
}));
// 아이폰: 전화·시리·다른 앱 소리가 음악을 멈추면 화면도 멈춤으로(눌러서 다시 틀 수 있게)
if (IOS) decks.forEach((a) => a.addEventListener('pause', () => setTimeout(() => {
  if (S.playing && a.paused && !a.ended && !a.error && Date.now() - (S.swap || 0) > 3000) stopAll();
}, 600)));
// 소리 파일을 못 받음(인터넷 없음 등): 그 소리만 끄고 알린다
Ambient.onFail((n) => {
  if (!(S.layers[n] > 0)) return;
  S.layers[n] = 0; layersChanged();
  toast(t(navigator.onLine ? 'dlFail' : 'sndOffline'));
});
if (IOS) Ambient.onStop(() => { if (S.ambOnly && !S.playing) stopAll(); });

function start() {
  S.timerFading = false;
  Ambient.resume();
  Ambient.fadeTo(1, 1);
  applyLayers();
  if (S.mode) {
    S.playing = true;
    const a = decks[active];
    if (S.cur && a.src && a.currentTime > 0) { a.play().catch(() => {}); if (!IOS) fade(a, targetVol(), 1.5); }
    else playTrack(nextTrack(), false);
  } else S.ambOnly = anyLayer();
  setPlayingUI();
}
function stopAll() {
  S.playing = false;
  S.ambOnly = false;
  if (IOS) decks[active].pause(); else decks.forEach((a) => fade(a, 0, 1, () => a.pause()));
  Ambient.fadeTo(0, 1);
  setTimeout(() => !isActive() && Ambient.suspend(), 1200);
  setPlayingUI();
}
const togglePlay = () => (isActive() ? stopAll() : start());
// 아래 띠 ✕: 다 멈추고 배경 소리를 끈 뒤 띠를 치운다(다시 틀면 돌아온다). 저장한 믹스는 그대로 [KIL 1228]
function closeMini() {
  stopAll(); setTimer(0); store.set('miniOff', true);
  if (anyLayer()) applyMix({});
  if ('mediaSession' in navigator) { navigator.mediaSession.metadata = null; nowKey = ''; }
  renderMini();
}

// 이전: 바로 전에 들은 곡(없으면 지금 곡을 처음부터)
function prevTrack() {
  if (!S.mode || !S.cur) return;
  let tr = S.cur;
  if (S.hist.length) {
    S.queue.unshift(S.cur.id);
    tr = S.data.tracks[S.hist.pop()];
  }
  const wasOff = !S.playing;
  S.playing = true; S.ambOnly = false;
  playTrack(tr, false, true);
  if (wasOff) { S.timerFading = false; Ambient.resume(); Ambient.fadeTo(1, 1); applyLayers(); setPlayingUI(); }
}

// ---------- 재생 화면 ----------
function openMode(m, quiet) {
  const switching = S.mode !== m || S.pool;
  S.mode = m; S.pool = null; S.poolLabel = null;
  store.set('lastMode', m);
  $('#modeName').textContent = t(m);
  if (switching) { S.queue = []; S.hist = []; S.cur = null; decks.forEach((a) => a.pause()); }
  if (switching || !S.playing) start();
  if (quiet) { renderPlayerLayers(); renderMini(); } else openPlayer();
}
function playFrom(id, listKey) {
  const tr = S.data.tracks[id], list = listFor(listKey);
  S.mode = S.trackMode[id] || 'relax';
  S.pool = list.length ? list : null;
  S.poolLabel = listLabel(listKey);
  S.queue = freshOrder(list.filter((x) => x !== id));
  S.hist = [];
  $('#modeName').textContent = S.poolLabel;
  S.playing = true; S.ambOnly = false; S.timerFading = false;
  Ambient.resume(); Ambient.fadeTo(1, 1); applyLayers();
  playTrack(tr, false);
  setPlayingUI();
  openPlayer();
}
let backY = 0;   // 재생 화면을 닫으면 보던 자리로
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';   // 뒤로 갈 때 브라우저가 맨 위로 되돌리지 않게
function openPlayer() {
  const wasHidden = $('#player').hidden;
  if (wasHidden) backY = window.scrollY;
  $('#player').hidden = false;
  playVid();
  document.body.classList.add('in-player');
  if (wasHidden) window.scrollTo(0, 0);   // 밀린 채 열리면 맨 위 뒤로 단추가 안 보인다(아이폰엔 뒤로 버튼이 없음) [실측 1222]
  renderPlayerLayers();
  renderMini();
  updateDlBtn();
}
function closePlayer() {
  const wasOpen = document.body.classList.contains('in-player');   // 폰 뒤로(kit)는 화면을 먼저 숨기고 부른다
  $('#player').hidden = true;
  $('#screenVid').pause();
  document.body.classList.remove('in-player');
  renderMini();
  if (S.tab === 'music') renderMusic();
  if (wasOpen) window.scrollTo(0, backY);
}

function showTrack(tr) {
  $('#trackTitle').textContent = tr.title;
  $('#trackAlbum').textContent = tr.album;
  const sc = $('#scene'), scr = $('#screen'), vid = $('#screenVid');
  sc.classList.remove('show'); scr.classList.remove('show'); vid.classList.remove('on');
  setTimeout(() => {
    const bg = tr.img ? `url('${tr.img}')` : '';
    sc.style.backgroundImage = bg; sc.classList.add('show');
    $('#screenImg').style.backgroundImage = bg;
    if (tr.video) { vid.src = tr.video; playVid(); } else { vid.removeAttribute('src'); vid.load(); }
    scr.classList.add('show');
  }, 400);
  const mv = $('#mvLink');
  if (tr.yt) { mv.href = tr.yt; mv.hidden = false; } else mv.hidden = true;
  updateFavBtn();
  renderMini();
  sendNow();
}

// 알림창·잠금 화면에 보일 이름: 소리만 날 때는 소리 이름, 아니면 지금 곡(아래 재생기와 같게) [1225]
let nowKey = '';
function sendNow() {
  const amb = S.ambOnly && !S.playing, tr = S.cur;
  if (!amb && !(tr && S.mode)) return;
  const title = amb ? t('soundsOnly') : tr.title;
  const artist = amb ? activeNames().map((n) => t(n)).join(' · ') : 'Cinema Ballad · ' + (S.poolLabel || t(S.mode));
  const img = amb ? '' : (tr.img || ''), key = [title, artist, img].join('|');
  if (key === nowKey) return;
  nowKey = key;
  if (NATIVE) NATIVE.track(title, artist, !amb && tr.wk ? '' : img);
  else if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({
      title, artist, album: amb ? 'Cinema Ballad' : tr.album,
      artwork: img ? [{ src: new URL(img, location.href).href, sizes: '720x720', type: 'image/webp' }]
        : [{ src: new URL('icons/icon-512.png', location.href).href, sizes: '512x512', type: 'image/png' }]
    });
  }
}

// 곡 장면 영상은 재생 화면이 보일 때만 돈다(배터리)
function playVid() {
  const vid = $('#screenVid');
  if (vid.getAttribute('src') && !$('#player').hidden && !document.hidden) vid.play().catch(() => {});
}
$('#screenVid').addEventListener('playing', (e) => e.target.classList.add('on'));

function setPlayingUI() {
  document.body.classList.toggle('playing', isActive());
  if (S.tab === 'sleep') renderSleepNow();
  sendNow();
  if (NATIVE) NATIVE.state(isActive());
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = isActive() ? 'playing' : 'paused';
  renderMini();
}

if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => start());
  navigator.mediaSession.setActionHandler('pause', () => stopAll());
  navigator.mediaSession.setActionHandler('nexttrack', () => S.mode && playTrack(nextTrack(), false));
  navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
}

function renderPlayerLayers() {
  const names = activeNames();
  $('#layers').innerHTML = sliderRows(names);
  $('#bgOff').hidden = !names.length;
  $('#bgNames').textContent = names.map((n) => t(n)).join(' · ');
}

// ---------- 작은 재생 막대 ----------
function renderMini() {
  if (isActive() && store.get('miniOff', false)) store.set('miniOff', false);
  const show = !store.get('miniOff', false) && !!(S.mode || anyLayer()) && $('#player').hidden && $('#breath').hidden;
  $('#mini').hidden = !show;
  document.body.classList.toggle('has-mini', show);
  if (!show) return;
  const music = S.cur && S.mode && !(S.ambOnly && !S.playing);   // 곡을 멈추고 소리만 켜면 멈춘 곡 이름을 남기지 않는다 [검증실 1224]
  $('#miniTitle').textContent = music ? S.cur.title : t('soundsOnly');
  $('#miniSub').textContent = [music ? (S.poolLabel || t(S.mode)) : '', activeNames().map((n) => t(n)).join(' · ')].filter(Boolean).join(' + ');
  $('#miniImg').style.backgroundImage = music && S.cur.img ? `url('${S.cur.img}')` : '';
}

// ---------- 타이머 ----------
function renderTimerOpts() {
  const cur = timerPickOnly ? S.sleepTimer : S.timerMin;
  $('#timerOpts').innerHTML = SLEEP_TIMER_OPTS.map((m) =>
    `<button class="${m === cur ? 'on' : ''}" data-min="${m}">${timerName(m)}</button>`).join('');
}
// 목록에 없는 시간도 1분 단위로 직접 정한다 [KIL 1228]. 고른 값은 sleepTimer 로 남아 다음에도 그대로 쓴다.
let timerPickOnly = false;   // 잠들기 전 수면 탭에서 열면 고르기만 하고 타이머는 걸지 않는다
const isCustom = (m) => !!m && !SLEEP_TIMER_OPTS.includes(m);
function openTimer(pickOnly) {
  timerPickOnly = pickOnly;
  renderTimerOpts();
  const cur = pickOnly ? S.sleepTimer : S.timerMin;
  const v = isCustom(cur) ? cur : store.get('customTimer', 20);
  const fill = (el, n, sel) => { el.innerHTML = Array.from({ length: n }, (_, i) => `<option value="${i}"${i === sel ? ' selected' : ''}>${i}</option>`).join(''); };
  fill($('#cusH'), 13, Math.floor(v / 60));
  fill($('#cusM'), 60, v % 60);
  $('#cusGo').disabled = false;
  $('#timerSheet').hidden = false;
}
const cusValue = () => +$('#cusH').value * 60 + +$('#cusM').value;
// 수면 탭에서 고른 시간: 다음 잠들기에 쓰고 알림 시각도 따라간다
function pickSleepTimer(m) {
  S.sleepTimer = m; store.set('sleepTimer', m);
  if (S.bed.on) saveBed();
  followBed(); renderSleepNow();
}
function applyTimer(m) {
  $('#timerSheet').hidden = true;
  if (timerPickOnly) return pickSleepTimer(m);
  setTimer(m);
  if (S.tab === 'sleep') pickSleepTimer(m);
}
function setTimer(m) {
  S.timerMin = m;
  S.timerEnd = m ? Date.now() + m * 60000 : 0;
  if (S.timerFading && isActive()) { Ambient.fadeTo(1, 1); if (!IOS && S.playing) fade(decks[active], targetVol(), 1); }   // 줄어드는 중에 시간을 늘리면 소리를 되돌린다
  S.timerFading = false;
  updateTimerLabel();
  renderTimerOpts();
}
function updateTimerLabel() {
  tickSleep();
  if (!S.timerEnd) { $('#timerVal').textContent = ''; return; }
  const left = Math.max(0, Math.ceil((S.timerEnd - Date.now()) / 60000));
  $('#timerVal').textContent = left + ' ' + t('min');
}

// ---------- 수면: 잠들기·기록 ----------
function saveSleep() { store.set('sleep', S.sleep); }
function sleepState() {
  const o = S.sleep.open;
  if (!o) return null;
  const age = Date.now() - o;
  if (age > 16 * 3600e3) { S.sleep.open = null; saveSleep(); return null; }   // 너무 오래된 기록은 버린다
  return age > 3 * 3600e3 && !isActive() ? 'ask' : 'sleeping';
}
// [잠들기 시작]을 눌러야만 시작한다. 듣던 것이 있고 다시 고르지 않았으면 끊지 않고 시간만 건다 [KIL 1227]
function startSleep() {
  const live = liveWhat(), keep = live && !S.sleepTouched, what = sleepSel(), snd = sleepSnd();
  S.sleep.open = Date.now(); saveSleep();
  setTimer(S.sleepTimer);
  if (!keep) {
    S.sleepWhat = what; store.set('sleepWhat', what);
    const layers = what === 'music' ? {} : snd.layers;
    if (what !== 'music') setSleepSnd(snd);
    else if (anyLayer()) setSleepSnd(snd);      // 음악만 골라 소리를 꺼도 다음에 고른 소리는 남긴다
    Ambient.names.forEach((n) => (S.layers[n] = layers[n] || 0));
    store.set('layers', S.layers);
    if (what === 'sound') {
      S.playing = false; S.ambOnly = true; S.timerFading = false;
      if (IOS) decks[active].pause(); else decks.forEach((a) => fade(a, 0, 1, () => a.pause()));
      Ambient.resume(); Ambient.fadeTo(1, 1); applyLayers();
    } else {
      S.ambOnly = false;
      Ambient.resume(); Ambient.fadeTo(1, 1); applyLayers();
      if (!S.playing) { S.timerFading = false; openMode('sleep', true); }
    }
    renderPlayerLayers(); renderSounds();
  } else if (S.timerFading) { Ambient.fadeTo(1, 1); }
  S.sleepTouched = false;
  renderSleep(); setPlayingUI(); window.scrollTo(0, 0);
  toast(t('sleepWell'));
}
function stopSleep() {
  stopAll(); setTimer(0);
  if (S.sleep.open && Date.now() - S.sleep.open < 20 * 60000) { S.sleep.open = null; saveSleep(); }   // 바로 멈춘 것은 잠이 아니다
  renderSleep();
}
function againSleep() { S.sleep.open = null; saveSleep(); setTimer(0); renderSleep(); }
function closeSleep(end) {
  const s = S.sleep.open;
  S.sleep.open = null;
  if (s && end - s >= 20 * 60000 && end - s <= 16 * 3600e3) {
    S.sleep.log.push({ s, e: end });
    S.sleep.log = S.sleep.log.slice(-90);
    toast(t('recorded'));
  }
  saveSleep();
  renderHome(); renderSleep();
}
// 알람을 끈 시각(안드로이드가 기억해 둔 것)을 받아 기록을 닫는다
function checkWake() {
  if (!NATIVE || !NATIVE.takeWake) return;
  const w = +NATIVE.takeWake();
  if (w > 0 && S.sleep.open) {
    closeSleep(w);
    setTimer(0); closeBreath(); closePlayer(); showTab('sleep');   // 알람을 끄고 들어오면 지난밤 기록을 보여 준다
  }
}

// ---------- 잠잘 시간 알림 [KIL 1223] ----------
// 안드로이드 앱: 정한 시각에 알림(BedReminder). 웹판: 웹은 정한 시각에 알릴 수 없어 폰 달력에 매일 일정으로 넣는다.
const bedTime = () => `${String(S.bed.h).padStart(2, '0')}:${String(S.bed.m).padStart(2, '0')}`;
const ANDROID_WEB = !NATIVE && /Android/.test(navigator.userAgent);
function bedMsgs() {
  const on = activeNames().filter((n) => !['delta', 'theta', 'alpha'].includes(n)).slice(0, 3).map((n) => t(n)).join(' + ');
  const m = S.sleepTimer;
  return [
    [t('bedN1'), on ? t('bedN1b', { s: on }) : t('bedN1c')],
    [t('bedN2'), t(m ? 'bedN2b' : 'bedN2c')],
    [t('bedN3'), m ? t('bedN3b', { n: m }) : t('bedN3c')]
  ];
}
function saveBed() {
  store.set('bed', S.bed);
  if (NATIVE && NATIVE.setBed) NATIVE.setBed(JSON.stringify({ on: S.bed.on, h: S.bed.h, m: S.bed.m, skip: S.bed.skip || 0, channel: t('bed'), msgs: bedMsgs() }));
}
// 끌 시간을 고르거나 잠들기를 시작하면 알림 시각도 "지금 + 고른 시간"으로 따라간다 [KIL 1228]. 손으로 고친 값은 다음에 다시 고를 때까지 남는다.
// 웹은 달력 파일이 5분 간격이라 5분 단위로 올린다. 이미 듣기 시작했으면 오늘은 건너뛰고 내일부터 알린다(잠든 뒤 알림 소리로 깨지 않게).
const snap5 = (min) => (NATIVE ? min : Math.round(min / 5) * 5) % 1440;
function setBedAt(min) { S.bed.h = Math.floor(min / 60); S.bed.m = min % 60; }
function followBed() {
  if (!S.sleepTimer) return;
  const d = new Date(Date.now() + S.sleepTimer * 60000);
  setBedAt(snap5(d.getHours() * 60 + d.getMinutes()));
  if (sleepState() === 'sleeping') S.bed.skip = Date.now() + (S.sleepTimer + 60) * 60000; else delete S.bed.skip;
  saveBed(); renderBed();
}
// 안드로이드 크롬은 달력 파일을 잘 못 열어 구글 캘린더 새 일정 화면으로, 나머지(아이폰·PC)는 달력 파일로
function bedCalUrl() {
  const hm = bedTime().replace(':', '');
  if (!ANDROID_WEB) return `cal/${S.lang}-${hm}.ics`;
  const d = new Date(); d.setHours(S.bed.h, S.bed.m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
  const f = (x) => `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}T${String(x.getHours()).padStart(2, '0')}${String(x.getMinutes()).padStart(2, '0')}00`;
  const q = { action: 'TEMPLATE', text: t('bedCalTitle'), dates: `${f(d)}/${f(new Date(+d + 15 * 60000))}`, recur: 'RRULE:FREQ=DAILY',
    details: `${t('bedCalText')} https://cine.duriup.com.br/?go=sono&src=agenda` };
  try { q.ctz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch {}
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams(q);
}
function renderBed() {
  const blocked = NATIVE && S.bed.on && NATIVE.bedAllowed && !NATIVE.bedAllowed();
  $('#bedCard').innerHTML = NATIVE ? `
    <div class="row-between"><p class="card-title">${t('bed')}</p>
      <label class="switch"><input type="checkbox" id="bedOn" ${S.bed.on ? 'checked' : ''}><span></span></label></div>
    <p class="muted small">${t('bedSub')}</p>
    <input type="time" id="bedTime" class="time-in" value="${bedTime()}">
    ${blocked ? `<div class="warn"><span>${t('bedNeed')}</span><button class="chip on" id="bedAllowBtn">${t('allow')}</button></div>` : ''}`
    : `<p class="card-title">${t('bed')}</p>
    <p class="muted small">${t('bedSubWeb')}</p>
    <div class="bed-row"><input type="time" id="bedTime" class="time-in" step="300" aria-label="${t('bed')}" value="${bedTime()}"><a class="out" id="bedCal" href="${esc(bedCalUrl())}" target="_blank" rel="noopener">${t('bedAdd')}</a></div>
    ${ANDROID_WEB ? `<p class="muted small">${t('bedCheck')}</p>` : ''}`;
}
// 알림이나 달력 일정을 눌러 들어옴 → 수면 탭
function checkBed() {
  if (!NATIVE || !NATIVE.takeBed || !NATIVE.takeBed()) return false;
  closeBreath(); closePlayer(); showTab('sleep'); window.scrollTo(0, 0);
  return true;
}

function renderMorning() {
  // 처음 수면 기록이 생긴 뒤 한 번만: 매일 알려 드릴까요?
  if (sleepState() !== 'ask' && S.sleep.log.length && !S.bed.on && !store.get('bedAsked', false)) {
    $('#morningCard').innerHTML = `<div class="card ask"><p>${t('bedAsk')}</p>
      <div class="sheet-row end"><button class="chip" id="bedNo">${t('no')}</button><button class="chip on" id="bedYes">${t('bedYes')}</button></div></div>`;
    return;
  }
  $('#morningCard').innerHTML = sleepState() === 'ask' ? `<div class="card ask">
      <p>${t('morningAsk')}</p>
      <div class="sheet-row end"><button class="chip" id="askNo">${t('no')}</button><button class="chip on" id="askYes">${t('yes')}</button></div></div>` : '';
}

// ---------- 한 줄 고르는 칸 + 아래에서 올라오는 창 ----------
const selRow = (key, label) => `<button class="sel" data-sel="${key}"><b>${esc(label)}</b><i>▾</i></button>`;
let pickDone = null;
function openPick(title, opts, done) {
  pickDone = done;
  $('#pickTitle').textContent = title;
  $('#pickList').innerHTML = opts.map((o) => `<button class="opt ${o.on ? 'on' : ''}" data-opt="${o.v}"><b>${esc(o.label)}</b>${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</button>`).join('');
  $('#pickSheet').hidden = false;
  $('#pickSheet .sheet-box').scrollTop = 0;
}
function openSel(key) {
  if (key === 'musicCat') return openPick(t('musicTitle'), ['all', 'liked', ...MODES].map((c) => ({ v: c, label: (c === 'liked' ? '♥ ' : '') + t(c), sub: t('tracks', { n: listFor(c).length }), on: c === S.musicCat })), (v) => { S.musicCat = v; renderMusic(); });
  if (key === 'soundCat') return openPick(t('soundsTitle'), ['all', 'mixes', ...Ambient.cats].map((c) => ({ v: c, label: t(c === 'noise' ? 'noiseCat' : c), on: c === S.soundCat })), (v) => { S.soundCat = v; renderSounds(); });
  if (key === 'snd') {
    const cur = sleepSnd(), list = [];
    if (anyLayer()) list.push({ name: t('nowOn'), layers: Object.fromEntries(activeNames().map((n) => [n, S.layers[n]])), now: true });
    S.mixes.forEach((m) => list.push({ name: m.name, layers: m.layers }));
    PRESETS.forEach((p) => list.push({ name: t(p.key), layers: p.layers }));
    const same = (a, b) => JSON.stringify(Object.keys(a).sort()) === JSON.stringify(Object.keys(b).sort());
    const onIdx = list.findIndex((x) => same(x.layers, cur.layers));
    const opts = list.map((x, i) => ({ v: String(i), label: x.name, sub: sndNames(x.layers, 3), on: i === onIdx }));
    opts.push({ v: 'go', label: t('pickInSounds') });
    return openPick(t('pickSleepSound'), opts, (v) => {
      if (v === 'go') { S.soundCat = 'all'; return showTab('sounds'); }
      const x = list[+v];
      setSleepSnd(x.now ? null : { name: x.name, layers: x.layers });
      if (S.sleepTouched !== true && liveWhat()) S.sleepWhat = liveWhat();
      if (sleepSel() === 'music') S.sleepWhat = 'sound';
      S.sleepTouched = true; renderSleepNow();
    });
  }
}

// ---------- 수면 탭: 무엇을 · 언제까지 ----------
function setSleepSnd(v) { S.sleepSnd = v; store.set('sleepSnd', v); }
const sndNames = (layers, max) => { const k = Object.keys(layers).filter((n) => layers[n] > 0); return k.slice(0, max).map((n) => t(n)).join(' · ') + (k.length > max ? ' +' + (k.length - max) : ''); };
function sleepSnd() {
  if (S.sleepSnd && sndNames(S.sleepSnd.layers, 1)) return S.sleepSnd;
  if (anyLayer()) return { layers: Object.fromEntries(activeNames().map((n) => [n, S.layers[n]])) };
  return { layers: PRESETS[0].layers };
}
const liveWhat = () => (!isActive() ? null : S.playing ? (anyLayer() ? 'both' : 'music') : 'sound');
const sleepSel = () => (S.sleepTouched ? S.sleepWhat : liveWhat() || S.sleepWhat);
const timerName = (m) => {
  if (!m) return t('neverOff');
  const sp = S.lang === 'ko' || S.lang === 'zh' ? '' : ' ';
  if (!isCustom(m) || m < 60) return m + sp + t('min');
  return [Math.floor(m / 60) + sp + t('hourU'), m % 60 ? (m % 60) + sp + t('min') : ''].filter(Boolean).join(' ');
};
// "음악 + 빗소리" 처럼 짧게. live = 지금 나오는 것 그대로
function whatName(what, live) {
  const snd = live ? sndNames(S.layers, 2) : sndNames(sleepSnd().layers, 2);
  const music = live && S.cur && S.mode !== 'sleep' ? S.cur.title : t('sleepMusic');
  return what === 'music' ? music : what === 'sound' ? snd : t('musicPlus', { s: snd });
}
function sumLine() {
  const w = whatName(sleepSel(), !S.sleepTouched && !!liveWhat()), m = S.sleepTimer;
  if (!m) return t('sumNever', { w });
  return t(IOS && sleepSel() !== 'sound' ? 'sumIos' : 'sumAt', { w, t: clock(Date.now() + m * 60000) });
}
function untilLine() {
  if (!S.timerEnd) return t('offNever');
  if (IOS && S.playing) return S.timerEnd <= Date.now() ? t('ending') : t('offIos', { t: clock(S.timerEnd) });
  return t('offAt', { t: clock(S.timerEnd) });
}
function leftLine() {
  if (!S.timerEnd) return '∞';
  const s = Math.max(0, Math.round((S.timerEnd - Date.now()) / 1000)), h = Math.floor(s / 3600);
  const mm = String(Math.floor(s / 60) % 60), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
}
function tickSleep() {
  if (S.tab !== 'sleep') return;
  const c = $('#sleepCnt'); if (c) { c.textContent = leftLine(); $('#sleepUntil').textContent = untilLine(); }
}
setInterval(() => { const el = $('#sleepSum'); if (el && S.tab === 'sleep') el.textContent = sumLine(); }, 15000);
const nightDim = () => sleepState() === 'sleeping';
function syncDim() { document.body.classList.toggle('sleep-dim', S.tab === 'sleep' && nightDim()); }

function renderSleep() {
  renderSleepNow();
  renderBed();
  renderAlarm();
  renderStats();
}
function renderSleepNow() {
  const st = sleepState(), a = S.alarm, on = isActive();
  const img = S.data && S.data.tracks['m4-what-the-fog-hides'];
  if (img && img.img) $('#sleepScene').style.backgroundImage = `url('${img.img}')`;
  const alarmRow = !NATIVE ? '' : `<div class="nl"><span>${a.on ? t('alarmAt', { t: clockMin(a.h * 60 + a.m) }) : t('alarmOff')}</span>
    <button class="out" data-go="alarm">${t('setAlarm')}</button>
    <span class="switch"><input type="checkbox" id="alarmOnTop" ${a.on ? 'checked' : ''} aria-label="${t('alarm')}"><span></span></span></div>`;
  syncDim();
  if (st === 'sleeping') {
    const what = on ? whatName(liveWhat(), true) : '';
    $('#sleepNow').innerHTML = `<div class="run">
      ${on ? `<p class="count" id="sleepCnt">${leftLine()}</p><p class="muted" id="sleepUntil">${untilLine()}</p>
      <button class="run-what" data-go="${S.playing ? 'player' : 'sounds'}">${esc(what)}</button>`
    : `<p class="stopped">${t('stopped')}</p>`}
      <div class="run-btns">${on ? `${S.timerEnd ? `<button id="plusBtn">${t('plus15')}</button>` : ''}<button id="timerBtn2">${t('chgTime')}</button><button id="stopSleepBtn">${t('stop')}</button>`
    : `<button id="againBtn">${t('again')}</button>`}</div>
      ${alarmRow}
      <p class="muted small">${t('sleepingSince', { t: clock(S.sleep.open) })}</p>
      <button class="out big" id="wokeBtn">${t('wokeUp')}</button></div>`;
    return;
  }
  const sel = sleepSel(), live = !S.sleepTouched && !!liveWhat();
  const picked = sel === 'music' ? (live && S.cur ? S.cur.title : t('sleepMusicN', { n: listFor('sleep').length }))
    : (live ? sndNames(S.layers, 3) : sleepSnd().name || sndNames(sleepSnd().layers, 3));
  const cards = [['music', 'wMusic', '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>'],
    ['sound', 'wSound', ICONS.rain], ['both', 'wBoth', '<path d="M12 5v14M5 12h14"/>']];
  $('#sleepNow').innerHTML = `
    <div class="ask"><h1>${t('sleepAsk')}</h1><p>${t('sleepAsk2')}</p></div>
    <div class="what">${cards.map(([v, k, ic]) => `<button class="${v === sel ? 'on' : ''}" data-what="${v}">${svg(ic)}<span>${t(k)}</span></button>`).join('')}</div>
    <div class="picked"><b>${live ? `<em>${t('playingNow')}</em> ` : ''}${esc(picked)}</b>${sel === 'music' ? '' : `<button class="out" data-sel="snd">${t('change')}</button>`}</div>
    <p class="lab">${t('whenOff')}</p>
    <div class="times">${SLEEP_TIMER_OPTS.map((m) => `<button class="${m === S.sleepTimer ? 'on' : ''}" data-stimer="${m}">${timerName(m)}</button>`).join('')}<button class="wide ${isCustom(S.sleepTimer) ? 'on' : ''}" data-scustom="1">${isCustom(S.sleepTimer) ? `${t('timerCustom')} · ${timerName(S.sleepTimer)}` : t('timerCustom')}</button></div>
    ${alarmRow}
    ${st === 'ask' ? `<div class="nl"><span>${t('sleepingSince', { t: clock(S.sleep.open) })}</span><button class="out" id="wokeBtn">${t('wokeUp')}</button></div>` : ''}
    <div class="dock"><p class="sum" id="sleepSum">${esc(sumLine())}</p>
      <button class="btn-gold" id="startSleepBtn">${svg(MOON)} ${t('startSleep')}</button></div>`;
}

function renderAlarm() {
  $('#alarmCard').hidden = !NATIVE;
  if (!NATIVE) return;
  const a = S.alarm;
  if (!a.src && S.data && S.data.modes.relax) a.src = S.data.modes.relax.tracks[0];
  const tr = S.data && S.data.tracks[a.src];
  const info = NATIVE && NATIVE.alarmInfo ? JSON.parse(NATIVE.alarmInfo()) : null;
  const hh = String(a.h).padStart(2, '0'), mm = String(a.m).padStart(2, '0');
  $('#alarmCard').innerHTML = `
    <div class="row-between"><p class="card-title">${t('alarm')}</p>
      <label class="switch"><input type="checkbox" id="alarmOn" ${a.on ? 'checked' : ''}><span></span></label></div>
    <input type="time" id="alarmTime" class="time-in" value="${hh}:${mm}">
    ${a.on && info && !info.exact ? `<div class="warn"><span>${t('exactNeed')}</span><button class="chip on" id="exactBtn">${t('allow')}</button></div>` : ''}
    ${a.on && info && info.full === false ? `<div class="warn"><span>${t('fullNeed')}</span><button class="chip on" id="fullBtn">${t('allow')}</button></div>` : ''}
    <button class="set-row" id="alarmSoundBtn"><span>${t('alarmSound')}</span><span class="muted">${tr ? esc(tr.title) : ''} ›</span></button>
    <div class="set-row"><span>${t('fadeIn')}</span><span class="chips-sm">${FADE_OPTS.map((s) => `<button class="chip ${s === a.fade ? 'on' : ''}" data-fade="${s}">${secLabel(s)}</button>`).join('')}</span></div>
    <label class="set-row"><span>${t('snooze')}</span><span class="switch"><input type="checkbox" id="snoozeOn" ${a.snooze ? 'checked' : ''}><span></span></span></label>`;
}
function saveAlarm() {
  store.set('alarm', S.alarm);
  const a = S.alarm, tr = S.data && S.data.tracks[a.src];
  if (NATIVE && NATIVE.setAlarm) NATIVE.setAlarm(JSON.stringify({
    on: a.on, h: a.h, m: a.m, fade: a.fade, snooze: a.snooze,
    src: tr ? tr.src : '', img: tr ? tr.img : '', title: tr ? tr.title : 'Cinema Ballad', label: t('alarm'),
    stopLabel: t('alarmStop'), snoozeLabel: t('snoozeBtn'), tapHint: t('tapToStop')
  }));
  renderHome();
  if (S.tab === 'sleep') renderSleep(); else renderAlarm();
}

// 알람 소리 고르기(미리 듣기)
const pv = new Audio();
function renderAlarmSounds() {
  $('#alarmSounds').innerHTML = MODES.flatMap((m) => (S.base || {})[m] || (S.data.modes[m] || {}).tracks || []).map((id) => {   // 알람은 앱 안 곡만(인터넷 없이 울려야 함)
    const tr = S.data.tracks[id];
    return `<div class="row ${id === S.alarm.src ? 'cur' : ''}" data-asnd="${id}">
      <span class="thumb" style="${tr.img ? `background-image:url('${tr.img}')` : ''}"><button class="pv" data-pv="${id}" aria-label="${t('play')}">${svg('<path d="M8 5l11 7-11 7z"/>')}</button></span>
      <span class="row-txt"><b>${esc(tr.title)}</b><small>${t(S.trackMode[id])}</small></span>
      <span class="radio ${id === S.alarm.src ? 'on' : ''}"></span></div>`;
  }).join('');
}
function preview(id) {
  if (pv.dataset.id === id && !pv.paused) { pv.pause(); return; }
  pv.src = S.data.tracks[id].src; pv.dataset.id = id; pv.volume = 0.7; pv.currentTime = 0;
  pv.play().catch(() => {});
  setTimeout(() => pv.dataset.id === id && pv.pause(), 20000);
}

function renderStats() {
  const log = S.sleep.log, last = log[log.length - 1];
  let html = `<p class="card-title">${t('lastNight')}</p>`;
  if (last) {
    const m = (last.e - last.s) / 60000;
    html += `<div class="arc">
      <svg viewBox="0 0 300 160"><defs><linearGradient id="ag" x1="0" x2="1"><stop offset="0" stop-color="#7d6a9e"/><stop offset="1" stop-color="#d9b26a"/></linearGradient></defs>
        <path d="M30 150 A120 120 0 0 1 270 150" fill="none" stroke="url(#ag)" stroke-width="14" stroke-linecap="round"/></svg>
      <div class="arc-mid"><b>${dur(m)}</b></div>
      <span class="arc-l">${svg(MOON)}${clock(last.s)}</span>
      <span class="arc-r">${svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/>')}${clock(last.e)}</span></div>`;
  } else { $('#sleepStats').innerHTML = html + `<p class="muted small">${t('noRecordShort')}</p>`; return; }

  // 지난 7일(일어난 날 기준)
  const days = [], now = new Date();
  for (let d = 6; d >= 0; d--) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - d);
    const mins = log.filter((r) => new Date(r.e).toDateString() === day.toDateString()).reduce((s, r) => s + (r.e - r.s) / 60000, 0);
    days.push({ day, mins });
  }
  html += `<p class="card-title sp">${t('week')}</p><div class="bars">${days.map(({ day, mins }) => `
    <div class="bar"><small>${mins ? (mins / 60).toFixed(1) : ''}</small><i style="height:${Math.min(100, mins / 6)}%"></i><span>${t('days')[day.getDay()]}</span></div>`).join('')}</div>`;

  const recent = log.filter((r) => Date.now() - r.e < 7 * 864e5);
  if (recent.length) {
    const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
    const minOfDay = (ts) => { const d = new Date(ts); return d.getHours() * 60 + d.getMinutes(); };
    const bed = recent.map((r) => (minOfDay(r.s) - 1080 + 1440) % 1440);      // 저녁 6시부터 센 분(자정을 넘겨도 평균이 맞게)
    const mb = avg(bed), sd = Math.sqrt(avg(bed.map((x) => (x - mb) ** 2)));
    const reg = recent.length < 3 ? '—' : sd < 30 ? t('regGood') : sd < 60 ? t('regMid') : t('regBad');
    html += `<div class="stats">
      <div><small>${t('avgSleep')}</small><b>${dur(avg(recent.map((r) => (r.e - r.s) / 60000)))}</b></div>
      <div><small>${t('avgBed')}</small><b>${clockMin(mb + 1080)}</b></div>
      <div><small>${t('avgWake')}</small><b>${clockMin(avg(recent.map((r) => minOfDay(r.e))))}</b></div>
      <div><small>${t('regularity')}</small><b>${reg}</b></div></div>`;
  }
  $('#sleepStats').innerHTML = html;
}

// ---------- 호흡 ----------
const B = { pat: store.get('breathPat', 'calm'), min: store.get('breathMin', 3), cue: store.get('breathCue', true), timer: null, tick: null, end: 0, scale: 0.45 };
function openBreath() {
  $('#breath').hidden = false;
  document.body.classList.add('in-player');
  renderMini();
  renderBreathSetup();
}
function renderBreathSetup() {
  $('#breathSetup').hidden = false; $('#breathRun').hidden = true;
  $('#breathSetup').innerHTML = Object.keys(PATTERNS).map((p) => `
    <button class="pat ${p === B.pat ? 'on' : ''}" data-bpat="${p}"><b>${t(PAT_KEY[p])}</b><small>${t(PAT_KEY[p] + 'Sub')}</small></button>`).join('') + `
    <div class="sheet-row center">${[1, 3, 5].map((m) => `<button class="chip ${m === B.min ? 'on' : ''}" data-bmin="${m}">${m} ${t('min')}</button>`).join('')}
      <button class="chip ${B.cue ? 'on' : ''}" id="cueBtn">♪ ${t('soundCue')}</button></div>
    <button class="btn-gold" id="breathGo">${t('start')}</button>`;
}
function runBreath() {
  $('#breathSetup').hidden = true; $('#breathRun').hidden = false;
  B.end = Date.now() + B.min * 60000;
  B.scale = 0.45;
  const ball = $('#breathBall');
  ball.style.transition = 'none'; ball.style.transform = 'scale(.45)';
  clearInterval(B.tick);
  const tick = () => {
    const s = Math.max(0, Math.ceil((B.end - Date.now()) / 1000));
    $('#breathLeft').textContent = t('left', { t: `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` });
  };
  tick(); B.tick = setInterval(tick, 250);
  setTimeout(() => breathStep(0), 60);
}
function breathStep(i) {
  const pat = PATTERNS[B.pat];
  if (i % pat.length === 0 && i > 0 && Date.now() >= B.end) return finishBreath();
  const [kind, sec] = pat[i % pat.length];
  $('#breathWord').textContent = t(kind);
  if (kind !== 'hold') B.scale = kind === 'inhale' ? 1 : 0.45;
  const ball = $('#breathBall');
  ball.style.transition = `transform ${sec}s ease-in-out`;
  ball.style.transform = `scale(${B.scale})`;
  if (B.cue && kind !== 'hold') Ambient.cue(kind === 'inhale' ? 1 : 0.1, sec);
  B.timer = setTimeout(() => breathStep(i + 1), sec * 1000);
}
function stopBreath() {
  clearTimeout(B.timer); clearInterval(B.tick);
  Ambient.cue(0, 0.6);
}
function finishBreath() { stopBreath(); toast(t('breathDone')); closeBreath(); }
function closeBreath() {
  stopBreath();
  $('#breath').hidden = true;
  document.body.classList.remove('in-player');
  renderMini();
}

// ---------- 받아 두기(웹에서만) ----------
async function modeCached(m) {
  if (!('caches' in window)) return false;
  const c = await caches.open(AUDIO_CACHE);
  for (const id of S.data.modes[m].tracks) if (!(await c.match(S.data.tracks[id].src))) return false;
  return true;
}
async function updateDlBtn() {
  if (NATIVE || !S.mode) return;
  const done = await modeCached(S.mode);
  $('#dlBtn').classList.toggle('done', done);
}
async function removeDownload() {
  if (!confirm(t('dlRemove'))) return;
  const c = await caches.open(AUDIO_CACHE);
  for (const id of S.data.modes[S.mode].tracks) await c.delete(S.data.tracks[id].src);
  await loadDL();
  updateDlBtn();
  toast(t('dlRemoved'));
}
async function download() {
  if (!('caches' in window)) return;
  const btn = $('#dlBtn');
  if (btn.classList.contains('busy')) return;
  if (btn.classList.contains('done')) return removeDownload();
  btn.classList.add('busy');
  const c = await caches.open(AUDIO_CACHE);
  const ids = S.data.modes[S.mode].tracks;
  try {
    let n = 0;
    for (const id of ids) {
      const src = S.data.tracks[id].src;
      if (!(await c.match(src))) {
        const r = await fetch(src);
        if (!r.ok) throw new Error(r.status);
        await c.put(src, r);
      }
      if (S.data.tracks[id].img) fetch(S.data.tracks[id].img).catch(() => {});   // 그림도 sw 가 담아 둔다
      toast(`${t('downloading')} ${++n}/${ids.length}`, true);
    }
    toast(t('downloaded'));
  } catch (e) { toast(t('dlFail')); }
  btn.classList.remove('busy');
  await loadDL();
  updateDlBtn();
}
// 받아 둔 곡 목록(인터넷 없을 때는 이 곡들만 틀고, 기기 안 파일로 바로 튼다) [1222]
const DL = new Set();
async function loadDL() {
  if (NATIVE || !('caches' in window)) return;
  try {
    const c = await caches.open(AUDIO_CACHE), have = new Set((await c.keys()).map((r) => r.url));
    DL.clear();
    Object.values(S.data.tracks).forEach((tr) => { if (!tr.wk && have.has(new URL(tr.src, location.href).href)) DL.add(tr.id); });
  } catch {}
}

// ---------- 알림 ----------
let toastTimer;
function toast(msg, stay) {
  const el = $('#toast');
  el.textContent = msg; el.hidden = false;
  document.body.classList.add('toasting');   // :has 대신 — iOS 15 사파리가 다시 안 그릴 수 있음
  clearTimeout(toastTimer);
  if (!stay) toastTimer = setTimeout(() => { el.hidden = true; document.body.classList.remove('toasting'); }, 3500);
}

// ---------- 이벤트 ----------
document.addEventListener('click', (e) => {
  const el = e.target;
  if (el.classList.contains('sheet')) { el.hidden = true; pv.pause(); return; }
  if (el.closest('.sheet-x')) { el.closest('.sheet').hidden = true; pv.pause(); return; }
  let x;
  if ((x = el.closest('[data-fav]'))) return toggleFav(x.dataset.fav);
  if ((x = el.closest('[data-delmix]'))) { S.mixes.splice(+x.dataset.delmix, 1); store.set('mixes', S.mixes); renderHome(); return renderMixes(); }
  if ((x = el.closest('[data-pv]'))) return preview(x.dataset.pv);
  if ((x = el.closest('[data-asnd]'))) { S.alarm.src = x.dataset.asnd; pv.pause(); $('#alarmSoundSheet').hidden = true; return saveAlarm(); }
  if ((x = el.closest('[data-play]'))) return playFrom(x.dataset.play, x.dataset.list);
  if ((x = el.closest('[data-mix]'))) {
    const k = x.dataset.mix, m = k[0] === 'p' ? PRESETS[+k.slice(1)].layers : S.mixes[+k.slice(1)].layers;
    S.soundCat = 'all'; return applyMix(m);
  }
  const b = el.closest('button');
  if (!b) return;
  const d = b.dataset;
  if (d.mode) return d.mode === 'sleep' ? showTab('sleep') : openMode(d.mode);   // 수면은 고른 뒤 단추로만 [KIL 1227]
  if (d.sel) return openSel(d.sel);
  if (d.opt !== undefined) { $('#pickSheet').hidden = true; return pickDone && pickDone(d.opt); }
  if (d.what) { S.sleepWhat = d.what; S.sleepTouched = true; return renderSleepNow(); }
  if (d.tab) return showTab(d.tab);
  if (d.min !== undefined) return applyTimer(+d.min);
  if (d.scustom !== undefined) return openTimer(true);
  if (d.snd) return toggleSound(d.snd);
  if (d.stimer !== undefined) return pickSleepTimer(+d.stimer);
  if (d.fade) { S.alarm.fade = +d.fade; return saveAlarm(); }
  if (d.bpat) { B.pat = d.bpat; store.set('breathPat', B.pat); return renderBreathSetup(); }
  if (d.bmin) { B.min = +d.bmin; store.set('breathMin', B.min); return renderBreathSetup(); }
  if (d.go === 'breath') return openBreath();
  if (d.go === 'player') return openPlayer();
  if (d.go === 'sounds') return showTab('sounds');
  if (d.go === 'alarm') { showTab('sleep'); return $('#alarmCard').scrollIntoView({ behavior: 'smooth' }); }
  if (d.go === 'mixes') { S.soundCat = 'mixes'; return showTab('sounds'); }
  switch (b.id) {
    case 'backBtn': closePlayer(); break;
    case 'playBtn': case 'miniPlay': togglePlay(); break;
    case 'miniClose': closeMini(); break;
    case 'miniOpen': if (S.mode && !(S.ambOnly && !S.playing)) openPlayer(); else showTab('sounds'); break;
    case 'prevBtn': prevTrack(); break;
    case 'nextBtn': if (S.playing) playTrack(nextTrack(), false); else { S.cur = null; start(); } break;
    case 'timerBtn': openTimer(false); break;
    case 'cusGo': { const m = cusValue(); if (m) { store.set('customTimer', m); applyTimer(m); } break; }
    case 'dlBtn': download(); break;
    case 'favBtn': if (S.cur) toggleFav(S.cur.id); break;
    case 'pickSounds': closePlayer(); S.soundCat = 'all'; showTab('sounds'); break;
    case 'clearSounds': case 'bgOff': applyMix({}); break;
    case 'saveMixBtn': $('#mixNameInput').value = `${t('myMix')} ${S.mixes.length + 1}`; $('#mixSheet').hidden = false; break;
    case 'mixCancel': $('#mixSheet').hidden = true; break;
    case 'mixSave': {
      const layers = {};
      activeNames().forEach((n) => (layers[n] = S.layers[n]));
      S.mixes.unshift({ name: $('#mixNameInput').value.trim() || t('myMix'), layers });
      store.set('mixes', S.mixes);
      $('#mixSheet').hidden = true; toast(t('mixSaved')); renderHome();
      break;
    }
    case 'startSleepBtn': startSleep(); followBed(); break;
    case 'stopSleepBtn': stopSleep(); break;
    case 'againBtn': againSleep(); break;
    case 'plusBtn': if (S.timerEnd) { setTimer(Math.max(0, S.timerEnd - Date.now()) / 60000 + 15); tickSleep(); } break;
    case 'timerBtn2': S.timerMin = S.sleepTimer; openTimer(false); break;
    case 'bedAllowBtn': NATIVE.openNotifSettings(); break;
    case 'bedNo': store.set('bedAsked', true); renderMorning(); break;
    case 'bedYes':
      store.set('bedAsked', true);
      if (NATIVE) { S.bed.on = true; saveBed(); NATIVE.askNotifications && NATIVE.askNotifications(); }
      renderMorning(); showTab('sleep'); $('#bedCard').scrollIntoView({ behavior: 'smooth', block: 'center' }); break;
    case 'wokeBtn': case 'askYes': closeSleep(Date.now()); break;
    case 'askNo': S.sleep.open = null; saveSleep(); renderMorning(); break;
    case 'alarmSoundBtn': renderAlarmSounds(); $('#alarmSoundSheet').hidden = false; break;
    case 'exactBtn': if (NATIVE) NATIVE.openAlarmPermission(); break;
    case 'fullBtn': if (NATIVE && NATIVE.openFullScreenPermission) NATIVE.openFullScreenPermission(); break;
    case 'breathClose': closeBreath(); break;
    case 'howClose': $('#howSheet').hidden = true; break;
    case 'breathGo': runBreath(); break;
    case 'breathStop': stopBreath(); renderBreathSetup(); break;
    case 'cueBtn': B.cue = !B.cue; store.set('breathCue', B.cue); renderBreathSetup(); break;
  }
});
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.layer) {
    S.layers[el.dataset.layer] = +el.value; store.set('layers', S.layers);
    if (isActive()) { Ambient.resume(); Ambient.set(el.dataset.layer, el.value / 100); }
    // 같은 소리의 다른 막대도 맞춘다(재생 화면 ↔ 소리 탭)
    $$(`[data-layer="${el.dataset.layer}"]`).forEach((o) => o !== el && (o.value = el.value));
  } else if (el.id === 'musicVol') {
    S.musicVol = +el.value; store.set('musicVol', S.musicVol);
    if (S.playing && !fades.has(decks[active])) decks[active].volume = targetVol();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'cusH' || e.target.id === 'cusM') { $('#cusGo').disabled = !cusValue(); return; }   // 0분은 고를 수 없다
  const el = e.target;
  if (el.dataset.layer) { if (+el.value === 0) layersChanged(); }   // 0 으로 내리면 켜진 소리 목록에서 뺀다
  else if (el.id === 'bedOn') { S.bed.on = el.checked; store.set('bedAsked', true); saveBed(); if (S.bed.on && NATIVE.askNotifications) NATIVE.askNotifications(); renderBed(); }
  else if (el.id === 'bedTime' && el.value && !NATIVE) {
    // 웹: 아이폰 시간 바퀴는 돌릴 때마다 change 가 와서 칸을 다시 그리지 않고 달력 링크만 바꾼다
    const [h, m] = el.value.split(':').map(Number); setBedAt(snap5(h * 60 + m)); delete S.bed.skip; saveBed(); $('#bedCal').href = bedCalUrl();
  }
  else if (el.id === 'bedTime' && el.value) {
    delete S.bed.skip;
    const was = S.bed.on; [S.bed.h, S.bed.m] = el.value.split(':').map(Number); S.bed.on = true; store.set('bedAsked', true); saveBed();
    if (!was && NATIVE.askNotifications) NATIVE.askNotifications(); renderBed();
  }
  else if (el.id === 'alarmOn' || el.id === 'alarmOnTop') { S.alarm.on = el.checked; saveAlarm(); }
  else if (el.id === 'snoozeOn') { S.alarm.snooze = el.checked; saveAlarm(); }
  else if (el.id === 'alarmTime' && el.value) {
    const [h, m] = el.value.split(':').map(Number);
    S.alarm.h = h; S.alarm.m = m; S.alarm.on = true; saveAlarm();
  }
});
document.addEventListener('focusout', (e) => { if (e.target.id === 'bedTime' && !NATIVE) e.target.value = bedTime(); });
document.addEventListener('visibilitychange', () => { document.body.classList.toggle('still', document.hidden); if (!document.hidden) { CineApp.resume(); playVid(); } else $('#screenVid').pause(); });

// ---------- 안드로이드 앱이 부르는 것(알림창 버튼·뒤로 가기·다시 열기) ----------
// 안드로이드 앱은 폰의 글자 크기 설정만큼 글자가 커진다 → 배율을 재서 폭이 정해진 글자(시각·앱 이름)만 맞춘다 [1224]
function textZoom() {
  const e = document.createElement('i');
  e.style.cssText = 'position:absolute;visibility:hidden;font-size:100px';
  document.body.append(e);
  document.documentElement.style.setProperty('--tz', Math.max(1, parseFloat(getComputedStyle(e).fontSize) / 100 || 1));
  e.remove();
}
textZoom();
window.CineApp = {
  play() { if (!isActive()) start(); },
  pause() { if (isActive()) stopAll(); },
  prev() { prevTrack(); },
  next() { if (S.mode) { if (S.playing) playTrack(nextTrack(), false); else { S.cur = null; start(); } } },
  back() {
    const k = window.DuriupKit; if (k && k.sysBack && k.hist()) return k.sysBack();   // 1225 kit 1.4.19: 뒤로 = 바로 전 화면, 홈에서는 "한 번 더 누르면 나가요" [KIL 1225]. 아래는 kit 가 없을 때만
    for (const id of ['#howSheet', '#pickSheet', '#timerSheet', '#alarmSoundSheet', '#mixSheet'])
      if (!$(id).hidden) { $(id).hidden = true; pv.pause(); return true; }
    const dk = document.querySelector('.dk-ov');            // kit 창(의견·앱 더 보기·설치 안내)
    if (dk) { const x = dk.querySelector('[data-dk-close]'); if (x) x.click(); else dk.remove(); return true; }
    if (!$('#breath').hidden) { closeBreath(); return true; }
    if (!$('#player').hidden) { closePlayer(); return true; }
    if (S.tab !== 'home') { showTab('home'); return true; }
    return false;
  },
  resume() {
    textZoom();
    if (!S.data) return;
    checkWake(); checkBed();
    $('#greet').textContent = t(partOfDay());
    renderMorning();
    if (S.tab === 'sleep') renderSleep();
  }
};

// ---------- 매주 새 곡 [KIL 1219] ----------
// 앱 안 56곡은 그대로 두고, Hostinger 시간표(weekly.json)대로 모드마다 매주 몇 곡을 더한다.
// 그 주에 앱 안 곡도 같은 수만큼 돌아가며 쉰다(모드 곡 수는 그대로). 새 곡은 들을 때 기기에 받아 두고
// 이번 주·지난주·좋아요한 곡이 아니면 지운다(최대 WK_MAX곡). 인터넷이 없으면 받아 둔 곡만 나온다.
const WEEKLY = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !NATIVE ? 'weekly/' : 'https://duriup.com.br/media/cine/weekly/';   // 로컬 미리보기는 serve.py 가 media-weekly 를 보여 줌
const WK_CACHE = 'cine-weekly-v1';
const WK_MAX = 50;
const WK = { j: null, idx: -1, left: 0, ids: [], keep: new Set(), ready: new Set(), blob: [null, null] };
const isoToday = () => { const q = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).get('wkdate'); if (q) return q;   // 로컬 시험: ?wkdate=2027-01-05
  const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function wkTrack(id, m) {
  const s = WK.j.tracks[id];
  if (!s) return null;
  const tr = { id, title: s.title, album: s.album, yt: s.yt, wk: true,
    src: WEEKLY + s.src, img: s.img ? WEEKLY + s.img : null, video: s.video ? WEEKLY + s.video : null };
  S.data.tracks[id] = tr;
  if (m && !S.trackMode[id]) S.trackMode[id] = m;
  return tr;
}
function applyWeekly(j) {
  if (!j || !Array.isArray(j.weeks) || !j.tracks) return false;
  if (!S.base) S.base = Object.fromEntries(MODES.map((m) => [m, ((S.data.modes[m] || {}).tracks || []).slice()]));
  // 앞서 더한 주간 곡을 걷어 내고 다시
  Object.keys(S.data.tracks).forEach((id) => { if (S.data.tracks[id].wk) { delete S.data.tracks[id]; delete S.trackMode[id]; } });
  MODES.forEach((m) => { if (S.data.modes[m]) S.data.modes[m].tracks = S.base[m].slice(); });
  WK.j = j;
  const today = isoToday();
  let i = -1;
  j.weeks.forEach((w, k) => { if (w.from <= today) i = k; });
  WK.idx = i; WK.left = i < 0 ? 0 : j.weeks.length - i; WK.ids = [];
  WK.keep = new Set();
  if (i >= 0) {
    const w = j.weeks[i], pw = j.weeks[i - 1];
    MODES.forEach((m) => {
      const ids = ((w.modes || {})[m] || []).filter((id) => wkTrack(id, m));
      const base = S.base[m] || [];
      if (!ids.length || !S.data.modes[m]) return;
      const n = Math.min(ids.length, Math.max(0, base.length - 8));
      const st = (i * n) % Math.max(1, base.length);
      const rest = new Set(Array.from({ length: n }, (_, k) => base[(st + k) % base.length]));
      S.data.modes[m].tracks = ids.concat(base.filter((id) => !rest.has(id)));
      WK.ids.push(...ids);
    });
    WK.ids.forEach((id) => WK.keep.add(id));
    if (pw) MODES.forEach((m) => ((pw.modes || {})[m] || []).forEach((id) => WK.keep.add(id)));
  }
  // 좋아요한 주간 곡은 시간표에서 빠져도 남긴다(좋아요 목록에서 계속 들음)
  S.favs.forEach((id) => {
    if (S.data.tracks[id] || !j.tracks[id]) return;
    const m = MODES.find((mm) => j.weeks.some((w) => ((w.modes || {})[mm] || []).includes(id)));
    if (wkTrack(id, m)) WK.keep.add(id);
  });
  return true;
}
const wkBadge = () => WK.ids.length > 0 && WK.left >= 2 && !(WK.j && WK.j.badge === false);
async function wkCleanup() {
  if (!('caches' in window)) return;
  try {
    const c = await caches.open(WK_CACHE);
    const keys = await c.keys();
    const favs = new Set(S.favs);
    let kept = 0;
    WK.ready = new Set();
    // 최근 것(뒤쪽)부터 세어 WK_MAX 를 넘으면 지운다
    for (const req of keys.reverse()) {
      const id = (req.url.match(/\/audio\/([^/]+)\.m4a$/) || [])[1];
      const ok = id && WK.keep.has(id) && (kept < WK_MAX || favs.has(id));
      if (ok) { kept++; WK.ready.add(id); } else await c.delete(req);
    }
  } catch {}
}
// 한 번 들은 주간 곡을 기기에 받아 둔다(다음엔 인터넷 없이)
async function wkSave(tr) {
  if (!('caches' in window) || WK.ready.has(tr.id) || !navigator.onLine) return;
  try {
    const c = await caches.open(WK_CACHE);
    if (await c.match(tr.src)) { WK.ready.add(tr.id); return; }
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 120000);
    const r = await fetch(tr.src, { signal: ctl.signal });
    if (r.ok) { await c.put(tr.src, r); WK.ready.add(tr.id); }
  } catch {}
}
// 받아 둔 주간 곡은 기기 안 파일로 튼다(안드로이드 앱에는 sw 가 없어 직접)
async function wkLocal(tr, deck) {
  try {
    const c = await caches.open(tr.wk ? WK_CACHE : AUDIO_CACHE);
    const hit = await c.match(tr.src);
    if (!hit) return null;
    if (WK.blob[deck]) URL.revokeObjectURL(WK.blob[deck]);
    return (WK.blob[deck] = URL.createObjectURL(await hit.blob()));
  } catch { return null; }
}
const wkPlayable = (id) => { const tr = S.data.tracks[id]; return !!tr && (!!NATIVE && !tr.wk || navigator.onLine || WK.ready.has(id) || DL.has(id)); };
async function loadWeekly() {
  const old = store.get('weekly', null);
  if (old) applyWeekly(old);
  try {
    const ctl = new AbortController(); setTimeout(() => ctl.abort(), 8000);
    const j = await (await fetch(WEEKLY + 'weekly.json', { cache: 'no-cache', signal: ctl.signal })).json();
    if (JSON.stringify(j) !== JSON.stringify(old)) { if (applyWeekly(j)) store.set('weekly', j); }
  } catch {}
  await wkCleanup();
}
function renderWeekly() {
  const on = wkBadge();
  $('#wkSec').hidden = !on;
  if (!on) return;
  $('#wkPicks').innerHTML = WK.ids.map((id) => {
    const tr = S.data.tracks[id];
    return `<div class="pick" data-play="${id}" data-list="week">
      <span class="pick-img" style="${tr.img ? `background-image:url('${tr.img}')` : ''}"><em class="nv">${t('novo')}</em></span>
      <b>${esc(tr.title)}</b><small>${t(S.trackMode[id])}</small></div>`;
  }).join('');
}

// ---------- 시작 ----------
(async function init() {
  if (window.DuriupKit && DuriupKit.hold) DuriupKit.hold();   // 1225 kit 1.4.19: 아래에서 파일을 받는 동안 누른 뒤로도 붙잡음(느린 인터넷에서 바로 나가 버리던 까닭)
  $('#musicVol').value = S.musicVol;
  try { S.data = await (await fetch('data/tracks.json')).json(); } catch { S.data = { modes: {}, tracks: {} }; }
  // 공개 웹판: 곡·영상은 Hostinger 에서 읽는다(공개 저장소에 곡을 올리지 않음 [KIL 1028·1127]).
  // 안드로이드 앱은 앱 안 파일, 로컬 미리보기는 web/ 파일 그대로.
  if (!NATIVE && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname))
    Object.values(S.data.tracks).forEach((tr) => {
      if (tr.src) tr.src = MEDIA + tr.src;
      if (tr.video) tr.video = MEDIA + tr.video;
    });
  MODES.forEach((m) => (S.data.modes[m] ? S.data.modes[m].tracks : []).forEach((id) => (S.trackMode[id] = m)));
  if (store.get('weekly', null)) applyWeekly(store.get('weekly', null));   // 지난번 받은 시간표로 바로(새 것은 아래에서)
  S.favs = S.favs.filter((id) => S.data.tracks[id]);
  if (NATIVE) document.body.classList.add('native');
  if (IOS) document.body.classList.add('ios');
  loadDL();
  applyTheme(curTheme());
  applyLang();
  showTab('home');
  loadWeekly().then(() => { if (S.tab === 'home') renderHome(); if (S.tab === 'music') renderMusic(); });
  // 공용 kit 1.4: 서로 광고 띠·의견 보내기·설치 띠(아이폰 안내 포함)·Mais 줄 목록. WhatsApp 번호는 kit 기본값(앱에 넣지 않음)
  if (window.DuriupKit) {
    let fallback = null;
    try { fallback = (await (await fetch('data/house-ads.json')).json()).ads; } catch {}
    DuriupKit.init({
      app: 'cine', appName: 'Cinema Ballad', lang: () => S.lang,
      houseUrl: 'https://sortemax.duriup.com.br/house-ads.json', houseFallback: fallback,
      email: CONTACT, storePrefix: 'cs_dk_', setLang,
      // 이 브라우저에 적어 둔 것(좋아요·믹스·수면·알람)이 있으면 '크롬으로 안 따라가요'를 함께 보임 [kit 1.7.4]
      temDados: () => ['favs', 'mixes', 'sleep', 'alarm', 'bed'].some((k) => localStorage.getItem('cs.' + k) !== null),
      // kit 1.5 [KIL 1227]: 아래 탭 56px·홍보 띠·‹ › 는 kit 가 자리를 정함. 재생 화면·호흡에서는 띠를 숨기고 업데이트 창도 미룸
      tabs: '#nav', dockHide: () => document.body.classList.contains('in-player'),
      updates: NATIVE ? null : { notes: 'novidades.json', busy: () => document.body.classList.contains('in-player') },
      // 설치 띠·줄(1208 기획부): 안드로이드 앱 안은 끔. appStart = manifest start_url 의 표시(아이콘으로 열면 "앱 있음")
      installMount: '#dkInstall', icon: 'icons/icon-192.png', appStart: 'source=pwa', install: !NATIVE,
      // 방문 통계(GA, kit 기본 측정 ID)·꼬리표 ?src= — 공개 웹판에서만. 안드로이드 앱·로컬 미리보기는 끔 [1130 공동지시, 처리방침 웹판 단락]
      stats: !NATIVE && location.hostname === 'cine.duriup.com.br',
      // 뒤로 가기 = 바로 전 단계(kit nav, 웹앱 공통 주의): 열린 창·재생 화면·호흡을 닫고, 없으면 바로 전 탭, 홈에서만 나감 [실측 1210 개인폰: 재생 화면에서 뒤로 = 앱 나감]
      nav: { home: 'home', direct: true, tab: S.tab, overlays: ['#howSheet', '#pickSheet', '#timerSheet', '#alarmSoundSheet', '#mixSheet', '#breath', '#player'], showTab: (id) => showTab(id) }
    });
    // kit 가 뒤로 가기로 창을 닫을 때는 hidden 만 바꾼다 → 단추로 닫을 때와 같은 정리를 여기서
    const onHide = (sel, fn) => new MutationObserver(() => { if ($(sel).hidden) fn(); }).observe($(sel), { attributes: true, attributeFilter: ['hidden'] });
    onHide('#player', () => { if (document.body.classList.contains('in-player') && $('#breath').hidden) closePlayer(); });
    onHide('#breath', () => { if (B.tick || document.body.classList.contains('in-player')) closeBreath(); });
    onHide('#alarmSoundSheet', () => pv.pause());
    DuriupKit.mountMais({
      mount: '#dkMais', shareUrl: SHARE_URL, shareQr: 'icons/qr-cine.svg', shareTitle: 'Cinema Ballad',
      shareText: (l) => (SHARE_TEXT[l] || SHARE_TEXT.en) + ' ' + SHARE_URL,
      // kit 1.4.9: 언어 창(언어만, 고르면 바로 닫힘)·테마 스위치는 kit 가 그림 [KIL 1213]
      lang: { set: setLang }, theme: { get: curTheme, set: applyTheme }, settings: MAIS_SETTINGS,
      guide: openHow,   // 사용법은 도움말 > 사용법 다시 보기 창 [KIL 1211]
      aboutUrl: ABOUT_URL, privacyUrl: 'privacidade/', card: $('#maisCard'),   /* 요소로 넘김: 선택자 글이면 언어 바꿔 다시 그릴 때 kit 가 카드를 지움 [1213] */
      version: APP_VERSION, toast: (m, long) => toast(m, false)
    });
    DuriupKit.mountHead({ mount: '#dkHead', help: openHow });   // 머리줄 (?) = 사용법 창 · 테마 · 언어 [KIL 1213]
    moveHead(S.tab);
  }
  addEventListener('scroll', () => document.body.classList.toggle('scrolled', window.scrollY > 8), { passive: true });
  checkWake();
  if (S.bed.on) saveBed();
  if (!checkBed() && new URLSearchParams(location.search).get('go') === 'sono') showTab('sleep');
  if (S.alarm.on) saveAlarm();          // 앱을 새로 깔았어도 알람을 다시 맞춘다
  // 새 판 알림·업데이트 창은 kit 가 맡는다(updates + kit/dk-sw.js): [업데이트]를 누를 때만 바뀐다(듣던 음악이 저절로 끊기지 않게).
  // 여기서는 등록하고, 열어 둔 채로 오래 두어도 새 판을 찾게 30분마다 확인만 한다
  if (!NATIVE && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
    }).catch(() => {});
  }
})();
