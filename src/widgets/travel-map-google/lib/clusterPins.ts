// 세계(0단계) 국가 핀 클러스터링 — 화면 px 거리로 겹치는 핀을 한 묶음으로 만든다.
// ponytail: 탐욕(greedy) 그리드 없는 O(n²) — 국가 수(≈230)에선 충분, 핀이 수천 개면 그리드 인덱스로

export type ClusterPoint = { lat: number; lng: number }

export type PinCluster<T extends ClusterPoint> = {
  /** 묶음 대표(먼저 들어온 핀) — 위치와 키를 이 핀 기준으로 고정해 줌할 때 묶음이 덜 튄다 */
  lead: T
  members: Array<T>
}

const MERCATOR_MAX_LAT = 85.05112878

function toPixel(point: ClusterPoint, zoom: number): [number, number] {
  const scale = 256 * 2 ** zoom
  const lat = Math.max(-MERCATOR_MAX_LAT, Math.min(MERCATOR_MAX_LAT, point.lat))
  const sin = Math.sin((lat * Math.PI) / 180)
  return [
    ((point.lng + 180) / 360) * scale,
    (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  ]
}

/**
 * 앞에 오는 핀이 묶음 대표가 된다 — 호출부가 우선순위(대한민국 먼저 등)로 정렬해 넘긴다.
 * 대표 핀에서 radius(px) 안에 꼭지가 있는 핀은 그 묶음에 들어간다.
 */
export function clusterPins<T extends ClusterPoint>(
  points: Array<T>,
  zoom: number,
  radius: number
): Array<PinCluster<T>> {
  const clusters: Array<PinCluster<T> & { x: number; y: number }> = []
  for (const point of points) {
    const [x, y] = toPixel(point, zoom)
    const near = clusters.find((c) => Math.hypot(c.x - x, c.y - y) < radius)
    if (near) near.members.push(point)
    else clusters.push({ lead: point, members: [point], x, y })
  }
  return clusters.map(({ lead, members }) => ({ lead, members }))
}
