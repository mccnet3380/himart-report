/* 사이트 전체 서비스워커 (PWA 설치 요건 충족용) — 범위 /himart-report/ */
var CACHE='sfhub-v1';
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){ e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function(e){
  // 네트워크 우선, 실패 시 캐시(있으면)
  e.respondWith(
    fetch(e.request).then(function(r){
      try{ if(e.request.method==='GET' && r && r.status===200 && e.request.url.indexOf('http')===0){ var cp=r.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, cp).catch(function(){}); }); } }catch(_){}
      return r;
    }).catch(function(){ return caches.match(e.request); })
  );
});
