const CACHE_NAME = "pinnned-shell-v4"
const APP_SHELL = [
  "/",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png",
  "/favicon.svg",
  "/splash.mp4",
]

// 사파리는 영상(/splash.mp4)을 Range 요청으로만 받고, 캐시의 전체(200) 응답을 주면 재생하지 않는다
// (스플래시가 첫 프레임인 하늘에서 멈춰 로고가 안 보임). 캐시본을 잘라 206으로 돌려준다
async function rangeResponse(request, cached) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "")
  const body = await cached.arrayBuffer()
  const size = body.byteLength
  let start = match && match[1] !== "" ? Number(match[1]) : NaN
  let end = match && match[2] !== "" ? Number(match[2]) : size - 1
  // bytes=-N: 끝에서 N바이트
  if (match && match[1] === "" && match[2] !== "") {
    start = Math.max(0, size - Number(match[2]))
    end = size - 1
  }
  end = Math.min(end, size - 1)
  if (!match || Number.isNaN(start) || start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${size}` },
    })
  }
  return new Response(body.slice(start, end + 1), {
    status: 206,
    headers: {
      "Content-Type": cached.headers.get("Content-Type") ?? "video/mp4",
      "Content-Range": `bytes ${start}-${end}/${size}`,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
    },
  })
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  )
  self.skipWaiting()
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
  )
  self.clients.claim()
})

self.addEventListener("fetch", (event) => {
  const request = event.request
  const url = new URL(request.url)

  if (request.method !== "GET" || url.origin !== self.location.origin) return
  if (url.pathname.startsWith("/graphql") || url.pathname.startsWith("/api/")) {
    return
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (!response.ok) return response
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
          return response
        })
        .catch(() => caches.match("/"))
    )
    return
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) {
        return request.headers.has("range")
          ? rangeResponse(request, cached)
          : cached
      }
      return fetch(request).then((response) => {
        // 206(부분 응답)은 cache.put이 거부한다 — 전체 응답만 캐시
        if (response.status === 200) {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy))
        }
        return response
      })
    })
  )
})
