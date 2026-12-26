// 고칠 때마다 SHELL 이름의 숫자를 하나 올린다(안 올리면 설치한 사람에게 새 버전이 안 보임)
const SHELL = 'cine-shell-v40';
const AUDIO = 'cine-audio-v1';
const SND = 'cine-snd-v1';   // 한 번 들은 배경 소리 파일 [1223]
const IMG = 'cine-img-v1';   // 본 그림은 남겨 두어 인터넷 없이도 빈 칸이 안 나오게 [1222]
const FILES = ['./', 'index.html', 'style.css', 'i18n.js', 'ambient.js', 'app.js', 'manifest.json', 'data/tracks.json', 'icons/icon-192.png', 'kit/duriup-kit.js', 'icons/qr-cine.svg', 'data/house-ads.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(
    ks.filter((k) => k.startsWith('cine-shell-') && k !== SHELL).map((k) => caches.delete(k))
  )).then(() => self.clients.claim()));
});

// 받아 둔 곡은 부분 요청(Range)도 캐시에서 잘라 준다 — 오디오 재생·되감기에 필요
async function fromAudioCache(req) {
  const c = await caches.open(AUDIO);
  const url = new URL(req.url);
  const hit = await c.match(url.pathname.replace(/^.*?\/audio\//, 'audio/')) || await c.match(req.url);
  if (!hit) return fetch(req);
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer();
  const m = /bytes=(\d*)-(\d*)/.exec(range);
  const start = m && m[1] ? +m[1] : 0;
  const end = m && m[2] ? Math.min(+m[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type': hit.headers.get('Content-Type') || 'audio/mp4',
      'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url), path = url.pathname;
  // 곡은 공개 웹판에서는 다른 주소(duriup.com.br/media/cine/audio/)에 있다 — 받아 둔 곡은 거기서도 캐시로
  if (path.includes('/audio/')) return e.respondWith(fromAudioCache(req));
  if (path.includes('/snd/')) return e.respondWith(caches.open(SND).then(async (c) => {
    const hit = await c.match(req.url);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) c.put(req.url, r.clone());
    return r;
  }));
  if (url.origin !== location.origin) return;
  // 화면 파일·그림: 네트워크 먼저, 끊기면 캐시. index.html 로 대신하는 것은 화면을 여는 요청만(그림·스크립트 자리에 화면 글이 들어가지 않게)
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(path.includes('/img/') ? IMG : SHELL).then((c) => c.put(req, cp)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true })
    .then((r) => r || (req.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
