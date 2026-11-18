// FR-003 — M16-02: service worker tối giản (T-11).
// - Chỉ cache trang offline + icon (vỏ tĩnh); KHÔNG cache trang, API, _next/data hay dữ liệu cá nhân.
// - Điều hướng (mở app / chuyển trang) luôn đi mạng; mạng lỗi → trả /offline.html (AC-006).
// - Mọi request khác: không can thiệp (trình duyệt tự xử lý).
// Đổi nội dung vỏ tĩnh → tăng VERSION để xoá cache cũ.
const VERSION = "v1"
const CACHE = `fado-shell-${VERSION}`
const OFFLINE_URL = "/offline.html"
const SHELL = [OFFLINE_URL, "/icons/icon-192.png", "/favicon.ico"]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("fado-shell-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => (await caches.match(OFFLINE_URL, { ignoreSearch: true })) ?? Response.error()),
    )
    return
  }

  // Trang offline cần icon khi mất mạng
  if (SHELL.includes(url.pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(url.pathname)) ?? Response.error()))
  }
})
