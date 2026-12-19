// 지도 뷰포트 박스 계산 — 화면 밖 마커의 AdvancedMarker DOM 생성을 막기 위한 순수 함수들.
// 날짜변경선에 걸친 화면(뉴질랜드·피지)은 east를 180 너머로 이어 west <= east를 유지한다.

export type LatLngBox = {
  south: number
  west: number
  north: number
  east: number
}

/**
 * 뷰포트를 가로·세로 각각 `ratio`만큼 넓힌 박스. 날짜변경선에 걸치면(west > east) east를 이어 붙인다.
 * 화면 경계에서 마커가 툭 사라지거나 나타나는 걸 막는 버퍼다.
 */
export function expandBox(box: LatLngBox, ratio: number): LatLngBox {
  const latPad = (box.north - box.south) * ratio
  const east = box.east < box.west ? box.east + 360 : box.east
  const lngPad = (east - box.west) * ratio
  return {
    south: box.south - latPad,
    west: box.west - lngPad,
    north: box.north + latPad,
    east: east + lngPad,
  }
}

export function isInsideBox(
  box: LatLngBox,
  point: { lat: number; lng: number }
): boolean {
  return (
    point.lat >= box.south &&
    point.lat <= box.north &&
    [-360, 0, 360].some(
      (turn) => point.lng + turn >= box.west && point.lng + turn <= box.east
    )
  )
}

/** 같은 박스면 이전 참조를 유지해 idle마다 마커가 리렌더되는 것을 막는다 */
export function isSameBox(a: LatLngBox | null, b: LatLngBox | null): boolean {
  if (a === b) return true
  if (!a || !b) return false
  return (
    a.south === b.south &&
    a.west === b.west &&
    a.north === b.north &&
    a.east === b.east
  )
}
