/* Duriup 공용 서비스 워커 1.5 [KIL 1227] — 새 판은 [업데이트]를 누를 때 들어간다.
 * 앱의 sw.js:  importScripts('/kit/dk-sw.js?v=1500');  dkSW({app:'cine', v:'23', shell:['/', '/app.js', …], live:function(url){return /\/data\//.test(url.pathname);}});
 *  · 설치 때 이 판의 파일을 통째로 받아 `dk-{app}-{v}` 에 담는다. 화면은 늘 "꽂힌 판"(pin)에서 꺼낸다.
 *  · 새 워커가 와도 pin 은 그대로 → 앱을 닫았다 열어도 앞 판. 화면이 DK_APPLY 를 보내면 그때 pin 을 새 판으로 옮긴다.
 *  · live(url) 이 참인 것(당첨 결과·환율 같은 자료)과 다른 사이트·GET 아닌 요청은 건드리지 않는다(앱의 원래 처리). */
self.dkSW = function (o) {
  var NEW = 'dk-' + o.app + '-' + o.v, META = 'dk-' + o.app + '-meta', PIN = new Request('/__dk_pin');
  function getPin() { return caches.open(META).then(function (c) { return c.match(PIN); }).then(function (r) { return r ? r.text() : null; }); }
  function setPin(n) { return caches.open(META).then(function (c) { return c.put(PIN, new Response(n)); }); }
  function sweep(keep) { return caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== META && keep.indexOf(k) < 0 && (k.indexOf('dk-' + o.app + '-') === 0 || !!(o.old && o.old(k))); }).map(function (k) { return caches.delete(k); })); }); }
  self.addEventListener('install', function (e) {
    e.waitUntil(caches.open(NEW).then(function (c) {
      return Promise.all(o.shell.map(function (u) { return fetch(new Request(u, { cache: 'reload' })).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.redirected ? r.blob().then(function (b) { return c.put(u, new Response(b, { status: 200, headers: r.headers })); }) : c.put(u, r); }); }));
    }).then(function () { return self.skipWaiting(); })); // 새 워커가 바로 맡아도 화면은 꽂힌 판
  });
  self.addEventListener('activate', function (e) {
    e.waitUntil(getPin().then(function (p) { return (p ? caches.has(p) : Promise.resolve(false)).then(function (ok) { var use = ok ? p : NEW; return setPin(use).then(function () { return sweep([use, NEW]); }); }); }).then(function () { return self.clients.claim(); }));
  });
  self.addEventListener('message', function (e) {
    var m = e.data || {}, port = e.ports && e.ports[0];
    if (!port || (m.type !== 'DK_STATE' && m.type !== 'DK_APPLY')) return;
    e.waitUntil(getPin().then(function (p) {
      if (m.type === 'DK_STATE') return port.postMessage({ v: p ? p.slice(('dk-' + o.app + '-').length) : String(o.v), latest: String(o.v) });
      return caches.has(NEW).then(function (ok) { if (!ok) return port.postMessage({ ok: false }); return setPin(NEW).then(function () { return sweep([NEW]); }).then(function () { port.postMessage({ ok: true, v: String(o.v) }); }); });
    }));
  });
  self.addEventListener('fetch', function (e) {
    var q = e.request; if (q.method !== 'GET') return;
    var u = new URL(q.url); if (u.origin !== location.origin || (o.live && o.live(u)) || /\/(novidades\.json|sw\.js)$|\/kit\/dk-sw\.js$/.test(u.pathname)) return;
    e.respondWith(getPin().then(function (p) {
      return caches.open(p || NEW).then(function (c) {
        var nav = q.mode === 'navigate';
        return c.match(q, { ignoreVary: true }).then(function (hit) { return hit || (nav ? c.match(u.pathname, { ignoreVary: true }) : null); }).then(function (hit) {
          if (hit) return hit;
          return fetch(q).then(function (r) { if (r.ok && r.type === 'basic' && !nav) c.put(q, r.clone()); return r; })
            .catch(function (err) { return (nav ? c.match(o.home || '/', { ignoreVary: true }) : c.match(q, { ignoreSearch: true })).then(function (h) { if (h) return h; throw err; }); });
        });
      });
    }));
  });
};
