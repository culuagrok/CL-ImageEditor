// Được nạp vào service worker qua workbox.importScripts.
// Android gửi ảnh bằng POST; cất tạm vào Cache rồi mở app để app tự lấy ra.
self.addEventListener('fetch', (event) => {
  const scope = self.registration.scope // có dấu / ở cuối
  if (event.request.method !== 'POST' || event.request.url !== scope + 'share-target') return
  event.respondWith(
    (async () => {
      const form = await event.request.formData()
      const cache = await caches.open('shared-images')
      const files = form.getAll('images').filter((f) => typeof f !== 'string')
      await Promise.all(
        files.map((f, i) =>
          cache.put(
            scope + 'shared/' + Date.now() + '-' + String(i).padStart(4, '0'),
            new Response(f, { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name) } }),
          ),
        ),
      )
      return Response.redirect(scope + '?shared=1', 303)
    })(),
  )
})
