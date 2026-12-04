// 앱 셸 캐시 (오프라인에서도 열림). 데이터는 항상 네트워크(Supabase)에서.
var CACHE='ideamap-v19';
var SHELL=['./','./index.html','./manifest.json','./icon-192.png','./icon-512.png'];
self.addEventListener('install',function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL).catch(function(){});}));
});
self.addEventListener('activate',function(e){
  e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.map(function(k){if(k!==CACHE)return caches.delete(k);}));}).then(function(){return self.clients.claim();}));
});
self.addEventListener('fetch',function(e){
  var u=e.request.url;
  // Supabase API 요청은 캐시하지 않고 항상 네트워크로
  if(u.indexOf('supabase.co')>-1){ return; }
  if(e.request.method!=='GET'){ return; }
  e.respondWith(
    fetch(e.request).then(function(r){
      var cp=r.clone(); caches.open(CACHE).then(function(c){c.put(e.request,cp).catch(function(){});});
      return r;
    }).catch(function(){ return caches.match(e.request).then(function(m){return m||caches.match('./index.html');}); })
  );
});
