// 고칠 때마다 아래 v 를 올린다(app.js 의 APP_VERSION · novidades.json 맨 앞 판과 같게). 안 올리면 설치한 사람에게 새 판이 안 감.
// 화면 파일은 kit 공용 워커(dk-sw)가 "꽂힌 판"에서 꺼낸다 — 새 판은 [업데이트]를 누를 때 들어간다 [KIL 1227]
importScripts('/kit/dk-sw.js?v=1507');
const AUDIO = 'cine-audio-v1';
const SND = 'cine-snd-v1';   // 한 번 들은 배경 소리 파일 [1223]
const IMG = 'cine-img-v1';   // 본 그림은 남겨 두어 인터넷 없이도 빈 칸이 안 나오게 [1222]
// 곡·배경 소리·그림·영상은 판과 따로(아래 listener 가 맡음)
const MEDIA_PATH = /\/(audio|snd|img|video|weekly)\//;
dkSW({
  app: 'cine', v: '1.0.13',
  // 페이지가 실제로 부르는 주소 그대로(?v 포함). js·css 는 빠짐없이
  shell: ['/', '/index.html', '/style.css', '/kit/duriup-kit.js?v=1507', '/i18n.js', '/ambient.js', '/app.js',
    '/manifest.json', '/data/tracks.json', '/data/house-ads.json', '/icons/icon-192.png', '/icons/qr-cine.svg'],
  old: (k) => /^cine-shell-/.test(k),   // 옛 셸 캐시만 지움(곡·소리·그림 캐시는 남김)
  live: (u) => MEDIA_PATH.test(u.pathname)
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
  // 여기서는 dk-sw 가 건드리지 않는 것만 답한다(둘이 같이 답하면 오류)
  if (!MEDIA_PATH.test(path)) return;
  // 곡은 공개 웹판에서는 다른 주소(duriup.com.br/media/cine/audio/)에 있다 — 받아 둔 곡은 거기서도 캐시로
  if (path.includes('/audio/')) return e.respondWith(fromAudioCache(req));
  if (path.includes('/snd/')) return e.respondWith(caches.open(SND).then(async (c) => {
    const hit = await c.match(req.url);
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) c.put(req.url, r.clone());
    return r;
  }));
  // 그림: 네트워크 먼저, 끊기면 캐시
  if (url.origin !== location.origin || !path.includes('/img/')) return;
  e.respondWith(fetch(req).then((r) => {
    if (r.ok) { const cp = r.clone(); caches.open(IMG).then((c) => c.put(req, cp)); }
    return r;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || Response.error())));
});
