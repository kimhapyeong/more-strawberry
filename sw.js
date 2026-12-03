/* 모어 생딸기 — 최소 서비스 워커
   설치형 앱(안드로이드 크롬 '홈 화면에 추가') 조건을 채우기 위한 파일이에요.
   캐시에 아무것도 저장하지 않고 모든 요청을 그대로 네트워크로 넘겨서
   새로 배포한 화면이 항상 최신으로 보이게 해요. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  // GET 요청만 지나가게 하고 저장은 하지 않아요(네트워크 전용).
  if (event.request.method !== 'GET') return;
  var isPage = event.request.mode === 'navigate' || event.request.destination === 'document';
  // 화면(html)은 캐시를 건너뛰고 항상 새로 받아요. 사진·스크립트는 평소처럼 브라우저 캐시를 써요.
  event.respondWith(fetch(event.request, isPage ? { cache: 'no-store' } : undefined));
});
