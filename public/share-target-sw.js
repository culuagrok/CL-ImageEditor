// Được nạp vào service worker qua workbox.importScripts.
// Android gửi ảnh bằng POST; cất tạm vào Cache rồi mở app để app tự lấy ra.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/share-target') return
  event.respondWith(
    (async () => {
      const form = await event.request.formData()
      const cache = await caches.open('shared-images')
      const files = form.getAll('images').filter((f) => typeof f !== 'string')
      await Promise.all(
        files.map((f, i) =>
          cache.put(
            '/shared/' + Date.now() + '-' + String(i).padStart(4, '0'),
            new Response(f, { headers: { 'content-type': f.type, 'x-name': encodeURIComponent(f.name) } }),
          ),
        ),
      )
      return Response.redirect('/?shared=1', 303)
    })(),
  )
})
