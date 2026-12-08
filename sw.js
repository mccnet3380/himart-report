/* 사이트 전체 서비스워커 — 범위 /himart-report/
   v2: 예전 마인드맵(ideamap) 등 모든 옛 캐시를 제거하고 네트워크 우선으로 동작 */
var CACHE='sfhub-v20';
self.addEventListener('install', function(e){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil(
    caches.keys().then(function(ks){
      // 현재 캐시만 남기고 전부 삭제(ideamap-*, sfhub-v1 등 잔존 캐시 정리)
      return Promise.all(ks.map(function(k){ if(k!==CACHE) return caches.delete(k); }));
    }).then(function(){ return self.clients.claim(); })
  );
});
self.addEventListener('fetch', function(e){
  if(e.request.method!=='GET'){ return; }
  if(e.request.url.indexOf('supabase.co')>-1){ return; } // 데이터는 항상 네트워크
  e.respondWith(
    fetch(e.request).then(function(r){
      try{ if(r && r.status===200 && e.request.url.indexOf('http')===0){ var cp=r.clone(); caches.open(CACHE).then(function(c){ c.put(e.request, cp).catch(function(){}); }); } }catch(_){}
      return r;
    }).catch(function(){
      // 오프라인: 같은 URL의 캐시만 반환(없으면 그대로 실패 — 다른 페이지를 대신 보여주지 않음)
      return caches.match(e.request);
    })
  );
});
