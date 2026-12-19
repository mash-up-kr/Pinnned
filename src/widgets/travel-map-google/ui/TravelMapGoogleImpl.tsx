/**
 * Google Maps 이식 스파이크 (#76) — MapLibre 구현(widgets/travel-map)의 전체 기능 포팅.
 *
 * 확정 아님, PoC 검증용. 알려진 gap (자세한 내용은 루트 GOOGLE_MAPS_SPEC.md):
 * - flyTo/fitBounds 애니메이션: Google panTo/fitBounds는 duration 옵션이 없어 즉시 이동
 * - 배경 타일: MapTiler 파스텔 스타일 재현 불가, Google 기본 스타일 그대로 사용
 * - AdvancedMarker는 mapId(Cloud Console 발급 또는 DEMO_MAP_ID)가 필요
 */
import * as React from "react"
import { useRouter } from "@tanstack/react-router"
import {
  APIProvider,
  AdvancedMarker,
  AdvancedMarkerAnchorPoint,
  CollisionBehavior,
  Map as GoogleMap,
  RenderingType,
  useMap,
} from "@vis.gl/react-google-maps"
import { ArrowRight, UserRound } from "lucide-react"
import { filterBlockedMapOverview } from "../lib/filterBlockedMapOverview"
import { withOverseasCells } from "../lib/overseasCells"

import {
  buildCollaborationTrips,
  findLatestCompletedTrip,
  findLatestMissingMineTrip,
  latestTripByRegion,
  mostPickedKeyword,
  resolveRegionAction,
  visibleStickerTrips,
} from "../lib/collaboration"
import { canShowAvailableRegionMarker } from "../lib/availableRegionMarkers"
import { expandBox, isInsideBox, isSameBox } from "../lib/viewportBounds"
import {
  canShowCompletionTip,
  markCompletionTipSeen,
  markCompletionTipShown,
} from "../lib/completionTips"
import {
  buildDisplayFills,
  buildMapFills,
  buildPartyMapFills,
} from "../lib/mapFills"
import {
  createRegionDataLayer,
  isCanonicalRegionCode,
} from "../lib/regionDataLayer"
import { getRecordCameraPadding } from "../lib/cameraPadding"
import { createImageFillOverlay } from "../lib/ImageFillOverlay"
import { regionZoomStage } from "../lib/zoomStage"
import { clusterPins } from "../lib/clusterPins"
import { RegionRecordsBottomSheet } from "./RegionRecordsBottomSheet"
import type { ClusterPoint, PinCluster } from "../lib/clusterPins"
import type { LatLngBox } from "../lib/viewportBounds"
import type { ZoomStage } from "../lib/zoomStage"
import type { CollaborationTrip } from "../lib/collaboration"
import type { RegionDataLayer } from "../lib/regionDataLayer"
import type { ImageFillOverlay } from "../lib/ImageFillOverlay"

import type { RegionFill } from "@/entities/region"
import type { DecoratePreview } from "@/features/travel-record"
import type { TravelKeyword, TravelKeywordId } from "@/entities/photo"
import { useLocale, useTranslation } from "@/shared/lib/locale-context"
import {
  findKeyword,
  useAllPhotos,
  useBlockedAuthors,
  usePhotos,
} from "@/entities/photo"
import {
  formatProvinceBadgeName,
  provinceNameByCode,
  useRegionColorStore,
  useRegionName,
} from "@/entities/region"
import {
  selectCurrentPotMembers,
  usePartyMapOverview,
  usePotStore,
} from "@/entities/travel-pot"
import { useSessionStore } from "@/entities/user"
import {
  closeMapTipsOverlay,
  hasSeenMapTips,
  openMapTipsOverlay,
} from "@/features/onboarding"
import { TravelRecordFlow, useRecordStore } from "@/features/travel-record"
import iconAddSrc from "@/shared/assets/icon-add.svg"
import {
  computeCentroid,
  computeFeatureBBox,
  computeMainlandBBox,
} from "@/shared/lib/geo"
import { loadKoreaGeoJson } from "@/shared/lib/loadKoreaGeoJson"
import { loadWorldGeoJson } from "@/shared/lib/loadWorldGeoJson"
import { isOverseasRegion } from "@/shared/api/country-codes"
import { trackEvent } from "@/shared/api/analytics"
import { REGION_NAME_BY_CODE } from "@/shared/api/region-codes"
import { cn } from "@/shared/lib/utils"
import { openBottomSheet } from "@/shared/ui/bottom-sheet"

const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string
// mapId 미발급 시 Google이 제공하는 프로토타이핑용 데모 ID로 대체 (AdvancedMarker는 mapId 필수)
const GOOGLE_MAP_ID =
  (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined) ||
  "DEMO_MAP_ID"

// 국가 단일 핀 화면에서 시작하고, 한 번 줌인하면 도 단위 집계로 넘어간다
const KOREA_VIEW = { lat: 36.55, lng: 127.2, zoom: 4.8 }

// 기록 시작 기본 위치 — 서울. (원래 시안 Figma 1836-15911 #2는 강원도였다)
// zoom은 [+ 지역] 버튼이 보이는 3단계(DETAIL_ENTER_ZOOM=9)로 바로 진입해 지역을 고를 수 있게 한다.
// ponytail: 초기값 고정, 실제 방문 데이터가 쌓이면 최다 방문 권역으로 교체
const SEOUL_VIEW = { lat: 37.5665, lng: 126.978, zoom: 9.5 }

// 여행 팁 안내가 떠 있는 동안 블러 뒤로 비치는 배경 전용 뷰 — 초기 국가 뷰(4.8)는
// 한국이 너무 작아서, 본토가 화면을 채우는 줌으로 당겨 배경답게 보이게 한다
const TIPS_BACKDROP_VIEW = { lat: 36.3, lng: 127.9, zoom: 7 }

// 서비스 탐색 범위 — 해외 국가 단위 확장(D-014)으로 전 세계. 극지방만 막는다
const WORLD_MAP_BOUNDS = {
  north: 85,
  south: -85,
  west: -180,
  east: 180,
}

// 팟 생성 등 다른 라우트로 이동했다가 돌아올 때 지도가 KOREA_VIEW로 리셋되지 않도록,
// 모듈 스코프에 마지막 카메라 위치를 캐싱해 다음 마운트의 초기값으로 재사용한다.
type CameraSnapshot = {
  lat: number
  lng: number
  zoom: number
}
let lastCameraSnapshot: CameraSnapshot | null = null
const ACCENT = "#6cbcf9" // brand blue (--color-blue-500)
const DASH_DARK = "#232936"
const BOUNDARY_ZOOM = 7.5
// 국가 핀 단계는 유지하되 세계 단위까지 과도하게 축소되지 않도록 제한한다.
// 세계 전체가 한 화면에 들어오는 줌 — 0단계(국가)가 세계 뷰를 겸한다
// 1.5 이하에서는 구글이 대륙 이름을 직접 그려 CONTINENT_LABELS와 겹친다 — 그보다 조금 위에서 멈춘다
const MIN_MAP_ZOOM = 1.6
const PARTY_ZOOM = 9.5
// 시 레벨에서 조금 더 줌인하면 + 버튼·단순 스티커 상세 단계로 전환한다.
// maxZoom(9.5)까지 기다리면 등록 진입점이 너무 늦게 보인다.
const DETAIL_ENTER_ZOOM = 9
// 2.5단계(인기지역 [+]·지역명 선노출) 진입 줌 — 2단계(7.5)와 3단계(9) 사이 중간값.
// 3단계까지 줌인해야만 등록 진입점이 보이는 불편을 줄인다
const POPULAR_ENTER_ZOOM = 8.25
// 전국(1단계) 뷰 하한 줌 — KOREA_VIEW(4.8)는 국가(0단계)에서 시작한다.
// 6 → 5: 도 단위 집계(1단계) 화면을 더 오래 유지하기 위해 한 단계 낮췄다
const NATION_MIN_ZOOM = 5
// 0단계(국가 뷰) 대표 스티커 위치 — 남한 내륙 중앙부 부근 고정
const KOREA_STICKER_ANCHOR = { lat: 36.4, lng: 127.9 }
const COLLABORATION_TOAST_MS = 4000
const INCOMPLETE_REGION_FILL = "#9eb8ac"
const RECORD_CAMERA_DURATION_MS = 420
// AdvancedMarkerElement는 clickable이면 마커 자체가 포커스 대상이 되고, 그 안의
// 포커스 가능한 자식(button/a/input)은 "not supported"로 경고하며 탭 순서·포커스 링
// 관리가 깨진다. 그래서 마커 콘텐츠는 전부 div/span으로 두고, 클릭과 접근성 이름은
// 마커의 onClick·title이 담당한다.
const MARKER_CONTENT =
  "flex flex-col items-center gap-1 transition-transform hover:scale-110 active:scale-95"
// 하단 툴팁 기준선 — 내비 바닥 오프셋 max(safe-area,33px) + 지구본 상단까지 112px(바 안 16px + 지구본 96px) + 여백 8px.
// dvh 비례로 두면 화면 높이에 따라 지구본에 가려진다 (QA) — 지구본 기준 고정 오프셋으로 계산
const BOTTOM_TOOLTIP_POSITION =
  "bottom-[calc(max(env(safe-area-inset-bottom),33px)_+_120px)]"
// Figma 2466-8293: 상세 줌에서는 [+] 버튼·협업 액션·스티커가 가까이 있어도 동시에 보여야 한다.
const DETAIL_MARKER_COLLISION = CollisionBehavior.REQUIRED
const DETAIL_STICKER_Z_INDEX = 30
const DETAIL_ACTION_Z_INDEX = 40
const DETAIL_TOOLTIP_Z_INDEX = 50
// 핀 SVG의 꼭지는 콘텐츠 하단보다 약 2px 위에 있어 실제 꼭지를 좌표에 맞춘다.
const PIN_TIP_ANCHOR: [string, string] = ["50%", "calc(100% - 2px)"]
const CATEGORY_PIN_BADGE =
  "inline-flex h-[22px] w-max min-w-[22px] items-center justify-center whitespace-nowrap rounded-full px-1.5 py-0.5 text-h8-1 text-fg-neutral-inverse shadow-[0_0_10px_rgba(142,150,169,0.12)]"
const CATEGORY_PIN_COUNT_BADGE =
  "absolute top-[-8px] -right-1 z-20 flex h-[22px] min-w-5 items-center justify-center rounded-full px-1.5 text-h9 text-fg-neutral-inverse shadow-[0_0_10px_rgba(142,150,169,0.12)]"
const STICKER_OFFSETS = [
  // 지역명은 centroid에 유지하고, 스티커는 주변으로 살짝 분리한다.
  // 64px 스티커가 중심점까지 침범하지 않도록 한 단계 더 벌리되,
  // 작은 지역에서 중심점과 너무 멀어지지 않도록 제한한다.
  { x: -42, y: -28, rotate: -17 },
  { x: 42, y: 28, rotate: 9 },
]
// STICKER_OFFSETS(px)를 PARTY_ZOOM 화면 기준 위경도로 환산하는 계수.
// CSS translate(px)는 줌아웃해도 화면상 크기가 고정이라 지역이 작아지면 스티커가
// 지역 밖으로 벗어난다 — 좌표 자체에 반영하면 지도와 함께 스케일된다
const STICKER_DEG_PER_PX = 360 / (256 * 2 ** PARTY_ZOOM)

type Centroid = {
  name: string
  lng: number
  lat: number
  /** 소속 도(광역시 포함) — geojson province 속성. 없으면 도 단위 집계에서 제외 */
  province?: string
}

/** 1단계(전국 뷰) 도 단위 집계 — Figma 줌인 기준(1959-6730) */
type ProvinceAggregate = {
  province: string
  displayName?: string
  keyword: TravelKeyword
  /** 도 소속 전체 지역명 — 1단계에서 도 전체를 색칠할 때 사용 */
  regions: Array<string>
  /** 도 안에서 다녀온 서로 다른 시·군·구 수 — 정책상 +N 배지 */
  regionCount: number
  lat: number
  lng: number
}

type CollaborationProgressMarker = Centroid & { trip: CollaborationTrip }
type TripPinMarker = {
  trip: CollaborationTrip
  keyword: TravelKeyword
  baseLat: number
  baseLng: number
  pinLat: number
  pinLng: number
  rotate: number
  visitCount: number
  /** 해외 스티커는 centroid에 꽂고 화면 px로 띄운다 — 위경도 오프셋(PARTY_ZOOM 기준)은
   * 국가 줌(5 안팎)에서 수십 배 작아져 [+]·진행 마커와 겹친다 */
  pixelOffset?: { x: number; y: number }
}
type FeatureBBox = [[number, number], [number, number]]
type CameraPadding = {
  top: number
  bottom: number
  left: number
  right: number
}

function MapStickerGraphic({
  keyword,
  alt,
  className,
}: {
  keyword: TravelKeyword
  alt: string
  className: string
}) {
  if (keyword.mapStickerFit === "food") {
    return (
      <span className={cn("relative block overflow-hidden", className)}>
        <img
          src={keyword.mapStickerSrc}
          alt={alt}
          className="pointer-events-none absolute top-[3.06%] left-[-19.13%] h-[100.94%] w-[134.59%] max-w-none"
        />
      </span>
    )
  }

  return (
    <img
      src={keyword.mapStickerSrc}
      alt={alt}
      className={cn(
        "pointer-events-none max-w-none",
        keyword.mapStickerFit === "bottom" ? "object-bottom" : "object-cover",
        className
      )}
    />
  )
}

function CategoryMapPin({
  keyword,
  imageAlt,
  bottomBadge,
  topBadge,
}: {
  keyword: TravelKeyword
  imageAlt: string
  bottomBadge?: string
  topBadge?: string
}) {
  const t = useTranslation()
  const badgeStyle = { backgroundColor: keyword.mapColor }

  return (
    // 마커 좌표는 핀 꼭지에 맞춘다. 배지는 absolute로 분리해 배지 유무가
    // 핀의 기준점 위치를 바꾸지 않도록 한다.
    <div className="relative h-[51px] w-[46px]">
      {topBadge ? (
        <span
          aria-label={t(`여행 ${topBadge}회`, `${topBadge} trips`)}
          className={cn(CATEGORY_PIN_COUNT_BADGE, "absolute")}
          style={badgeStyle}
        >
          {topBadge}
        </span>
      ) : null}
      <span className="relative block h-[46px] w-[46px]">
        <img
          src={keyword.mapPinSrc}
          alt=""
          className="pointer-events-none absolute top-[-2.5px] left-[0.5px] h-[51px] w-[45px] max-w-none"
        />
        <MapStickerGraphic
          keyword={keyword}
          alt={imageAlt}
          className="absolute top-1/2 left-1/2 size-8 -translate-x-1/2 -translate-y-1/2"
        />
      </span>
      {bottomBadge ? (
        <span
          className={cn(
            CATEGORY_PIN_BADGE,
            "absolute top-[51px] left-1/2 -translate-x-1/2"
          )}
          style={badgeStyle}
        >
          {bottomBadge}
        </span>
      ) : null}
    </div>
  )
}

function MapPillTooltip({
  children,
  className,
  onClick,
  withCaret,
}: {
  children: React.ReactNode
  className?: string
  onClick?: () => void
  /**
   * 클릭은 부모(AdvancedMarker)가 받고 모양만 "누를 수 있는 툴팁"으로 두는 경우.
   * 마커 안에서는 버튼을 쓸 수 없다 — MARKER_CONTENT 참고.
   */
  withCaret?: boolean
}) {
  const interactive = Boolean(onClick) || withCaret
  const content = (
    <>
      <span className="min-w-0 truncate text-b6 text-fg-neutral-inverse">
        {children}
      </span>
      {interactive ? (
        <span className="absolute top-full left-1/2 h-0 w-0 -translate-x-1/2 border-x-[8px] border-t-[8px] border-x-transparent border-t-bg-neutral-inverse" />
      ) : null}
    </>
  )
  const baseClassName = cn(
    "relative flex h-8 max-w-[343px] items-center justify-center rounded-full bg-bg-neutral-inverse px-4 py-1 shadow-[0px_0px_10px_rgba(142,150,169,0.12)]",
    interactive && "transition-transform active:scale-95",
    className
  )

  if (!onClick) {
    return <div className={baseClassName}>{content}</div>
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={baseClassName}
    >
      {content}
    </button>
  )
}

const RegionAddMarkers = React.memo(function RegionAddMarkerLayer({
  markers,
  onStartDecorate,
}: {
  markers: Array<Centroid>
  onStartDecorate: (name: string) => void
}) {
  const t = useTranslation()
  const regionName = useRegionName()
  return (
    <>
      {markers.map(({ name, lng, lat }) => (
        <AdvancedMarker
          key={`centroid-${name}`}
          position={{ lat, lng }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          collisionBehavior={DETAIL_MARKER_COLLISION}
          zIndex={DETAIL_ACTION_Z_INDEX}
          // 클릭·접근성은 마커 자체가 처리한다 (MARKER_CONTENT 참고).
          // clickable이 없으면 콘텐츠에 pointer-events:none이 걸려 클릭도 안 먹는다
          clickable
          title={t(`${name} 꾸미기`, `Customize ${regionName(name)}`)}
          onClick={() => onStartDecorate(name)}
        >
          <div className={MARKER_CONTENT}>
            <span className="flex size-7 items-center justify-center rounded-full border-[2.5px] border-stroke-neutral-bold bg-white/70">
              <img src={iconAddSrc} alt="" className="size-5" />
            </span>
            <span className="text-h8-1 text-fg-neutral-bold [text-shadow:0_0_8px_white]">
              {regionName(name)}
            </span>
          </div>
        </AdvancedMarker>
      ))}
    </>
  )
})

const CollaborationProgressMarkers = React.memo(
  function CollaborationProgressMarkerLayer({
    markers,
    onRegionClick,
  }: {
    markers: Array<CollaborationProgressMarker>
    onRegionClick: (name: string) => void
  }) {
    const t = useTranslation()
    const regionName = useRegionName()
    return (
      <>
        {markers.map(({ name, lng, lat, trip }) => (
          <AdvancedMarker
            key={`collaboration-${trip.key}`}
            position={{ lat, lng }}
            anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
            collisionBehavior={DETAIL_MARKER_COLLISION}
            zIndex={DETAIL_ACTION_Z_INDEX}
            clickable
            title={t(
              `${regionName(name)} 여행 기록`,
              `${regionName(name)} travel records`
            )}
            onClick={() => onRegionClick(name)}
          >
            <div className={MARKER_CONTENT}>
              <span className="text-h8-1 text-fg-neutral-bold [text-shadow:0_0_8px_white]">
                {regionName(name)}
              </span>
              {/* 등록한 인원 / 전체 팟원 수 — 완료 여부와 관계없이 진행 상황을 표시한다 */}
              {trip.hasMine && !trip.isComplete ? (
                <span className="flex items-center gap-0.5 text-h9 [text-shadow:0_0_8px_white]">
                  <UserRound className="size-3.5 text-fg-neutral-solid" />
                  <span className="text-fg-neutral-bold">
                    {trip.uploadedCount}
                  </span>
                  <span className="text-fg-neutral-solid">
                    /{trip.totalMembers}
                  </span>
                </span>
              ) : null}
            </div>
          </AdvancedMarker>
        ))}
      </>
    )
  }
)

// 0단계(세계) 핀 — 대한민국 전국 핀과 해외 국가 핀을 같은 목록으로 묶어 클러스터링한다
type WorldPin = ClusterPoint & {
  key: string
  keyword: TravelKeyword
  label: string
}
type WorldCluster = PinCluster<WorldPin>
const KOREA_WORLD_PIN_KEY = "대한민국"
// 핀(46px)과 아래 이름 배지가 겹치기 시작하는 거리 — 긴 국가명 배지까지 고려해 넉넉히
const WORLD_CLUSTER_RADIUS_PX = 72
// 해외 [+] 버튼(34px)끼리 겹쳐 옆 나라를 잘못 누르게 되는 거리
const OVERSEAS_ADD_MARKER_GAP_PX = 36
// 묶음을 누르면 소속 나라가 다 보이게 맞추되 헤더·하단 내비 자리를 비운다
const WORLD_CLUSTER_CAMERA_PADDING: CameraPadding = {
  top: 140,
  bottom: 200,
  left: 60,
  right: 60,
}

/** 겹친 나라 묶음 — 대표(먼저 들어온) 나라의 키워드 핀에 "대표 외 N" 배지 */
const WorldClusterMarkers = React.memo(function WorldClusterMarkerLayer({
  clusters,
  onClusterClick,
}: {
  clusters: Array<WorldCluster>
  onClusterClick: (members: Array<WorldPin>) => void
}) {
  const t = useTranslation()
  return (
    <>
      {clusters.map(({ lead, members }) => {
        const others = members.length - 1
        return (
          <AdvancedMarker
            key={`world-cluster-${lead.key}`}
            position={{ lat: lead.lat, lng: lead.lng }}
            anchorPoint={PIN_TIP_ANCHOR}
            clickable
            title={t(
              `${lead.label} 외 ${others}개 나라 크게 보기`,
              `Zoom in to ${lead.label} and ${others} more`
            )}
            onClick={() => onClusterClick(members)}
          >
            <div className="transition-transform hover:scale-110 active:scale-95">
              <CategoryMapPin
                keyword={lead.keyword}
                imageAlt=""
                bottomBadge={t(
                  `${lead.label} 외 ${others}`,
                  `${lead.label} +${others}`
                )}
              />
            </div>
          </AdvancedMarker>
        )
      })}
    </>
  )
})

// 세계 화면에서 어디쯤인지 알려 주는 배경 글자. 구글 대륙 이름은 줌 1.5 이하에서만 나와 직접 그린다
const CONTINENT_LABELS = [
  { ko: "아시아", en: "Asia", lat: 46, lng: 88 },
  { ko: "유럽", en: "Europe", lat: 52, lng: 20 },
  { ko: "아프리카", en: "Africa", lat: 10, lng: 19 },
  { ko: "북아메리카", en: "North America", lat: 48, lng: -102 },
  { ko: "남아메리카", en: "South America", lat: -12, lng: -57 },
  { ko: "오세아니아", en: "Oceania", lat: -25, lng: 134 },
]

type ContinentLabel = (typeof CONTINENT_LABELS)[number]
// 핀이 글자를 가리기 시작하는 거리
const CONTINENT_LABEL_GAP_PX = 56

/** 누를 수 없는 배경 글자 */
const ContinentLabels = React.memo(function ContinentLabelLayer({
  labels,
}: {
  labels: Array<ContinentLabel>
}) {
  const t = useTranslation()
  return (
    <>
      {labels.map(({ ko, en, lat, lng }) => (
        <AdvancedMarker
          key={en}
          position={{ lat, lng }}
          anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          zIndex={-1}
        >
          <span className="text-h8-1 whitespace-nowrap text-neutral-500 [text-shadow:0_0_6px_white]">
            {t(ko, en)}
          </span>
        </AdvancedMarker>
      ))}
    </>
  )
})

const ProvinceAggregateMarkers = React.memo(
  function ProvinceAggregateMarkerLayer({
    aggregates,
  }: {
    aggregates: Array<ProvinceAggregate>
  }) {
    const t = useTranslation()
    const locale = useLocale()
    return (
      <>
        {aggregates.map((agg) => (
          <AdvancedMarker
            key={`province-${agg.province}`}
            position={{ lat: agg.lat, lng: agg.lng }}
            anchorPoint={PIN_TIP_ANCHOR}
          >
            <CategoryMapPin
              keyword={agg.keyword}
              imageAlt={t(
                `${agg.displayName ?? formatProvinceBadgeName(agg.province, locale)} 대표 키워드 ${
                  agg.keyword.label
                }`,
                `${agg.displayName ?? formatProvinceBadgeName(agg.province, locale)}: ${agg.keyword.englishLabel}`
              )}
              // 해외는 국가 하나가 지역 하나라 +N(등록 지역 수)이 항상 1 — 이름만 보인다
              bottomBadge={`${agg.displayName ?? formatProvinceBadgeName(agg.province, locale)}${
                isOverseasRegion(agg.province) ? "" : `+${agg.regionCount}`
              }`}
            />
          </AdvancedMarker>
        ))}
      </>
    )
  }
)

const TripStickerMarkers = React.memo(function TripStickerMarkerLayer({
  pins,
  stickerOnly,
  onTripClick,
}: {
  pins: Array<TripPinMarker>
  stickerOnly: boolean
  onTripClick: (trip: CollaborationTrip) => void
}) {
  const t = useTranslation()
  const regionName = useRegionName()
  return (
    <>
      {pins.map((p) => (
        <AdvancedMarker
          key={`trip-${p.trip.key}`}
          position={{ lat: p.pinLat, lng: p.pinLng }}
          anchorPoint={
            stickerOnly ? AdvancedMarkerAnchorPoint.CENTER : PIN_TIP_ANCHOR
          }
          collisionBehavior={DETAIL_MARKER_COLLISION}
          zIndex={DETAIL_STICKER_Z_INDEX}
          clickable
          title={t(
            `${regionName(p.trip.region)} 여행 기록하기`,
            `Record a trip to ${regionName(p.trip.region)}`
          )}
          onClick={() => onTripClick(p.trip)}
        >
          {stickerOnly ? (
            <div
              className="transition-transform hover:scale-110 active:scale-95"
              style={{
                transform: `${
                  p.pixelOffset
                    ? `translate(${p.pixelOffset.x}px, ${p.pixelOffset.y}px) `
                    : ""
                }rotate(${p.rotate}deg)`,
              }}
            >
              <MapStickerGraphic
                keyword={p.keyword}
                alt=""
                className="size-16 drop-shadow-[0_4px_10px_rgba(35,41,54,0.18)]"
              />
            </div>
          ) : (
            <div className="transition-transform hover:scale-110 active:scale-95">
              <CategoryMapPin
                keyword={p.keyword}
                imageAlt={t(
                  `${regionName(p.trip.region)} ${p.keyword.label}`,
                  `${regionName(p.trip.region)} ${p.keyword.englishLabel}`
                )}
                topBadge={p.visitCount > 1 ? String(p.visitCount) : undefined}
              />
            </div>
          )}
        </AdvancedMarker>
      ))}
    </>
  )
})

// Figma 줌인 기준(2466-8921): 0 국가 / 1 도 / 2 시(핀 유지) /
// 2.5 인기지역 [+]·지역명 선노출 / 3 상세(전 지역 +지역명·추가 버튼·64px 스티커)
function getZoomStage(zoom: number): ZoomStage {
  if (zoom >= DETAIL_ENTER_ZOOM) return 3
  if (zoom >= POPULAR_ENTER_ZOOM) return 2.5
  if (zoom >= BOUNDARY_ZOOM) return 2
  if (zoom >= NATION_MIN_ZOOM) return 1
  return 0
}

// [+] 버튼이 아직 없는 지역을 누르면 다음 단계 줌으로 이동한다.
const NEXT_STAGE_ZOOM: Record<ZoomStage, number | null> = {
  0: BOUNDARY_ZOOM,
  1: BOUNDARY_ZOOM,
  2: POPULAR_ENTER_ZOOM,
  2.5: DETAIL_ENTER_ZOOM,
  3: null,
}

// ease-out은 초반에 확 움직여 짧은 duration에선 튀는 느낌 — 완만하게 출발·도착
function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2
}

// panTo/setZoom은 duration이 없어 즉시 이동한다(MapLibre flyTo 대비 gap) — moveCamera를
// rAF로 매 프레임 호출해 수동으로 보간하면 유사한 부드러운 이동을 만들 수 있다
function animateCamera(
  map: google.maps.Map,
  target: { lat: number; lng: number; zoom: number },
  duration: number,
  rafRef: React.MutableRefObject<number | null>,
  onComplete?: () => void
) {
  if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
  const startCenter = map.getCenter()
  const startLat = startCenter?.lat() ?? target.lat
  const startLng = startCenter?.lng() ?? target.lng
  // 날짜변경선 너머가 더 가까우면 그쪽으로 — 피지→사모아가 지구를 한 바퀴 돌지 않게 한다
  const lngDelta = target.lng - startLng
  const shortLngDelta = lngDelta - 360 * Math.round(lngDelta / 360)
  const startZoom = map.getZoom() ?? target.zoom
  const startTime = performance.now()

  const step = (now: number) => {
    const t = Math.min(1, (now - startTime) / duration)
    const e = easeInOutCubic(t)
    map.moveCamera({
      center: {
        lat: startLat + (target.lat - startLat) * e,
        lng: startLng + shortLngDelta * e,
      },
      zoom: startZoom + (target.zoom - startZoom) * e,
    })
    if (t < 1) {
      rafRef.current = requestAnimationFrame(step)
      return
    }
    rafRef.current = null
    onComplete?.()
  }
  rafRef.current = requestAnimationFrame(step)
}

const MERCATOR_MAX_LAT = 85.05112878

function lngToWorldX(lng: number): number {
  return (lng + 180) / 360
}

function latToWorldY(lat: number): number {
  const clamped = Math.max(-MERCATOR_MAX_LAT, Math.min(MERCATOR_MAX_LAT, lat))
  const sin = Math.sin((clamped * Math.PI) / 180)
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)
}

function worldXToLng(x: number): number {
  return x * 360 - 180
}

function worldYToLat(y: number): number {
  const n = Math.PI - 2 * Math.PI * y
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)))
}

function cameraTargetForBounds(
  map: google.maps.Map,
  bbox: FeatureBBox,
  padding: CameraPadding
): { lat: number; lng: number; zoom: number } | null {
  const width = map.getDiv().clientWidth
  const height = map.getDiv().clientHeight
  const availableWidth = width - padding.left - padding.right
  const availableHeight = height - padding.top - padding.bottom
  if (availableWidth <= 0 || availableHeight <= 0) return null

  const [[west, south], [east, north]] = bbox
  const westX = lngToWorldX(west)
  const eastX = lngToWorldX(east)
  const northY = latToWorldY(north)
  const southY = latToWorldY(south)
  const spanX = Math.max(eastX - westX, Number.EPSILON)
  const spanY = Math.max(southY - northY, Number.EPSILON)
  const zoom = Math.min(
    PARTY_ZOOM,
    Math.log2(availableWidth / (spanX * 256)),
    Math.log2(availableHeight / (spanY * 256))
  )
  const scale = 256 * 2 ** zoom
  const paddedCenterX = padding.left + availableWidth / 2
  const paddedCenterY = padding.top + availableHeight / 2
  const viewportCenterX = width / 2
  const viewportCenterY = height / 2
  const centerX =
    (westX + eastX) / 2 - (paddedCenterX - viewportCenterX) / scale
  const centerY =
    (northY + southY) / 2 - (paddedCenterY - viewportCenterY) / scale

  return {
    lat: worldYToLat(centerY),
    lng: worldXToLng(centerX),
    zoom,
  }
}

/** 뷰포트를 사방 25% 넓혀 마커를 미리 만들어둔다 — 가장자리에서 튀어나오듯 나타나는 것 방지 */
const VIEWPORT_BUFFER_RATIO = 0.25

/** 화면(+버퍼) 범위와 그때의 줌 — 세계 핀 클러스터가 화면 px 거리를 계산할 때 쓴다 */
type ViewportBox = LatLngBox & { zoom: number }

function viewportBoxOf(map: google.maps.Map): ViewportBox | null {
  const bounds = map.getBounds()
  if (!bounds) return null
  const ne = bounds.getNorthEast()
  const sw = bounds.getSouthWest()
  return {
    ...expandBox(
      { south: sw.lat(), west: sw.lng(), north: ne.lat(), east: ne.lng() },
      VIEWPORT_BUFFER_RATIO
    ),
    zoom: map.getZoom() ?? KOREA_VIEW.zoom,
  }
}

function isSameCentroidList(a: Array<Centroid>, b: Array<Centroid>): boolean {
  return a.length === b.length && a.every((centroid, i) => centroid === b[i])
}

/**
 * 뷰포트(+버퍼) 상태 갱신 — 마커 렌더 대상을 화면 근처로 좁히는 단일 진입점.
 * 값이 그대로면 이전 참조를 유지해 불필요한 마커 리렌더를 막는다.
 */
function syncViewportState(
  map: google.maps.Map,
  centroids: Array<Centroid>,
  setViewportBox: React.Dispatch<React.SetStateAction<ViewportBox | null>>,
  setViewportCentroids: React.Dispatch<React.SetStateAction<Array<Centroid>>>
) {
  const box = viewportBoxOf(map)
  setViewportBox((prev) =>
    isSameBox(prev, box) && prev?.zoom === box?.zoom ? prev : box
  )
  const next = box
    ? centroids.filter((centroid) => isInsideBox(box, centroid))
    : EMPTY_CENTROIDS
  setViewportCentroids((prev) => (isSameCentroidList(prev, next) ? prev : next))
}

export type TravelMapImplProps = {
  /** 지역 레이어와 Google 기본 타일이 모두 준비된 상태 변경 */
  onMapReady?: (ready: boolean) => void
  onRegionDetailChange?: (region: string | null) => void
  onAlbumAvailabilityChange?: (available: boolean) => void
  onZoomStageChange?: (stage: ZoomStage) => void
  /** 첫 지도 안내의 시작하기 클릭 직후 호출 — 상세 줌 전환용 */
  onMapTipsStart?: () => void
  /** 재진입 줌인 가이드에서 하단 기록 진입 팁을 세션 동안 숨긴다 */
  recordTipDismissedForSession?: boolean
  /** 값이 증가할 때마다 현재 중심을 유지한 채 3단계(상세) 줌으로 카메라 이동 — 줌인 가이드 클릭용 */
  zoomToDetailSignal?: number
  /** 값이 증가할 때마다 한국 전체 뷰(KOREA_VIEW)로 카메라 이동 — 하단 내비 지구본 클릭용 */
  recenterKoreaSignal?: number
  /** 값이 증가할 때마다 현재 중심을 유지한 채 2단계(시 단위) 줌으로 줌아웃 — 2.5단계 이상 상단 뒤로가기 클릭용 */
  zoomOutToCitySignal?: number
  /** Google 기본 지도 타일이 현재 카메라 영역까지 준비된 시점 */
  onTilesLoaded?: () => void
  /** 지역 폴리곤까지 다 그려진 시점 — 래퍼가 로딩 스켈레톤을 내리는 신호 */
  onReady?: () => void
}

export function TravelMapGoogleImpl(props: TravelMapImplProps) {
  const locale = useLocale()
  const t = useTranslation()
  const { onReady } = props
  const missingKey = !GOOGLE_MAPS_KEY
  // 키가 없으면 지도가 뜰 일이 없다 — 준비 완료로 알려야 래퍼 스켈레톤이 내려가고
  // 아래 안내 문구가 보인다
  React.useEffect(() => {
    if (missingKey) onReady?.()
  }, [missingKey, onReady])

  if (missingKey) {
    return (
      <div className="flex size-full items-center justify-center bg-muted p-6 text-center text-b6 text-muted-foreground">
        {t(
          "VITE_GOOGLE_MAPS_API_KEY가 설정되지 않았습니다. .env에 Google Maps JavaScript API 키를 추가해 주세요.",
          "The map is unavailable because the Google Maps API key is missing."
        )}
      </div>
    )
  }
  return (
    <APIProvider
      apiKey={GOOGLE_MAPS_KEY}
      language={locale}
      libraries={["marker"]}
    >
      <TravelMapGoogleInner {...props} />
    </APIProvider>
  )
}

/**
 * MapController — 지도 인스턴스 생명주기 + Data 레이어 + 리스너 관리.
 * `<GoogleMap>` 자식으로 렌더돼야 `useMap()`으로 인스턴스를 얻을 수 있음(비주얼 없음).
 */
function MapController({
  mapRef,
  cameraRafRef,
  geojsonRef,
  dataLayerRef,
  overlayRef,
  fills,
  fillsRef,
  photoRegionSet,
  incompleteRegionSet,
  decorating,
  decoratePreview,
  syncVisualsForStage,
  stageSyncedFillsRef,
  setZoomStage,
  setCentroids,
  setViewportCentroids,
  setViewportBox,
  centroidsRef,
  onFeatureClick,
  onReady,
}: {
  mapRef: React.MutableRefObject<google.maps.Map | null>
  cameraRafRef: React.MutableRefObject<number | null>
  geojsonRef: React.MutableRefObject<GeoJSON.FeatureCollection | null>
  dataLayerRef: React.MutableRefObject<RegionDataLayer | null>
  overlayRef: React.MutableRefObject<ImageFillOverlay | null>
  fills: Record<string, RegionFill>
  /** 오버레이 draw()가 항상 최신 fills를 읽도록 ref 경유 (클로저 고정 방지) */
  fillsRef: React.MutableRefObject<Record<string, RegionFill>>
  photoRegionSet: Set<string>
  incompleteRegionSet: Set<string>
  decorating: string | null
  decoratePreview: DecoratePreview | null
  /** 줌 스테이지가 바뀌는 즉시 같은 stage 기준의 fill을 Data layer에 반영 */
  syncVisualsForStage: (stage: ZoomStage) => void
  stageSyncedFillsRef: React.MutableRefObject<Record<string, RegionFill> | null>
  setZoomStage: (stage: ZoomStage) => void
  setCentroids: (c: Array<Centroid>) => void
  setViewportCentroids: React.Dispatch<React.SetStateAction<Array<Centroid>>>
  setViewportBox: React.Dispatch<React.SetStateAction<ViewportBox | null>>
  centroidsRef: React.MutableRefObject<Array<Centroid>>
  onFeatureClick: (name: string) => void
  onReady?: () => void
}) {
  const map = useMap()
  const decoratingRef = React.useRef<string | null>(decorating)
  decoratingRef.current = decorating
  const photoRegionSetRef = React.useRef(photoRegionSet)
  photoRegionSetRef.current = photoRegionSet
  const incompleteRegionSetRef = React.useRef(incompleteRegionSet)
  incompleteRegionSetRef.current = incompleteRegionSet
  // 초기화 effect가 map만 보고 도니, 콜백은 ref 경유로 최신값을 읽는다
  const onReadyRef = React.useRef(onReady)
  onReadyRef.current = onReady
  const onFeatureClickRef = React.useRef(onFeatureClick)
  onFeatureClickRef.current = onFeatureClick

  // 지도 인스턴스별 초기화 — StrictMode 이중 마운트나 리마운트로 vis.gl이 지도를
  // 재생성하면 새 인스턴스에 레이어/리스너를 다시 붙여야 하므로 "1회 가드" 대신
  // map 기준 초기화 + cleanup 으로 관리한다
  React.useEffect(() => {
    if (!map) return
    mapRef.current = map

    // 벡터 지도 소수점 줌 보장 — 없으면 정수 스냅되어 PARTY_ZOOM(9.5) 경계가 동작하지 않음.
    // restriction: 서비스 탐색 범위 밖으로 크게 이탈하지 않게 제한한다.
    // strictBounds는 제한 영역 밖이 보이지 않도록 줌아웃 하한까지 올릴 수 있어
    // 대한민국 국가 단계(최대 줌아웃)를 건너뛸 수 있으므로 끈다.
    map.setOptions({
      isFractionalZoomEnabled: true,
      restriction: {
        latLngBounds: WORLD_MAP_BOUNDS,
        strictBounds: false,
      },
    })

    let cancelled = false
    const listeners: Array<google.maps.MapsEventListener> = []
    let dataLayer: RegionDataLayer | null = null
    let overlay: ImageFillOverlay | null = null

    Promise.all([loadKoreaGeoJson(), loadWorldGeoJson()])
      .then(([geo, world]) => {
        if (cancelled) return
        // 해외 국가는 시군구와 같은 "지역" feature로 얹는다 — 색칠·[+]·바텀시트가 이름 하나로
        // 그대로 동작한다. 리캡과 모듈 캐시를 공유하므로 원본 컬렉션은 건드리지 않는다
        const geojson: GeoJSON.FeatureCollection = {
          type: "FeatureCollection",
          features: [...geo.municipalities.features, ...world.features],
        }
        geojsonRef.current = geojson

        dataLayer = createRegionDataLayer(map, geojson, {
          accent: ACCENT,
          initialZoom: map.getZoom() ?? KOREA_VIEW.zoom,
          onFeatureClick: (name) => {
            if (decoratingRef.current) return
            onFeatureClickRef.current(name)
          },
        })
        dataLayerRef.current = dataLayer

        overlay = createImageFillOverlay(
          () => fillsRef.current,
          () => geojsonRef.current
        )
        overlay.setMap(map)
        overlayRef.current = overlay

        // 동명 지역(강원·경남 고성군)은 정본(코드 일치) centroid만 남긴다 — 이름 키로
        // 도 그룹핑·색칠하는 소비자들이 비정본 지역을 잘못 칠하는 것을 막는다.
        // 판정은 이름이 실제 중복일 때만 — 병합시(포항시 등)는 code가 매핑값과 다르다
        const nameCounts = new Map<string, number>()
        for (const f of geojson.features) {
          const name = f.properties?.name as string | undefined
          if (name) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
        }

        const computed: Array<Centroid> = []
        for (const f of geojson.features) {
          const name = f.properties?.name as string | undefined
          if (!name) continue
          if (
            (nameCounts.get(name) ?? 0) > 1 &&
            !isCanonicalRegionCode(name, f.properties?.code)
          )
            continue
          const center =
            (f.properties?.center as [number, number] | undefined) ??
            computeCentroid(f)
          if (center) {
            computed.push({
              name,
              lng: center[0],
              lat: center[1],
              province: f.properties?.province as string | undefined,
            })
          }
        }
        centroidsRef.current = computed
        setCentroids(computed)

        dataLayer.sync({
          fills: fillsRef.current,
          hasPhotoRegions: photoRegionSetRef.current,
          incompleteRegions: incompleteRegionSetRef.current,
        })

        const syncViewport = () =>
          syncViewportState(
            map,
            centroidsRef.current,
            setViewportBox,
            setViewportCentroids
          )
        let syncedVisualStage = getZoomStage(map.getZoom() ?? KOREA_VIEW.zoom)
        const syncStage = (stage: ZoomStage) => {
          if (stage !== syncedVisualStage) {
            syncVisualsForStage(stage)
            syncedVisualStage = stage
          }
          setZoomStage(stage)
        }

        listeners.push(
          map.addListener("zoom_changed", () => {
            const zoom = map.getZoom() ?? KOREA_VIEW.zoom
            // 경계선 minzoom 게이팅은 경계 통과 시에만 전체 재계산한다.
            dataLayer?.syncZoom(zoom)
            const stage = getZoomStage(zoom)
            if (stage !== syncedVisualStage) {
              // 마커/색칠 전환은 idle까지 기다리면 [+] 버튼이 늦게 뜨는 체감이 커서,
              // 줌 단계 경계를 통과한 순간 한 번만 반영한다.
              syncStage(stage)
              syncViewport()
            }
          })
        )
        listeners.push(
          map.addListener("idle", () => {
            const zoom = map.getZoom() ?? KOREA_VIEW.zoom
            const stage = getZoomStage(zoom)
            syncStage(stage)
            syncViewport()
            overlay?.scheduleDraw()
          })
        )
        // 초기 줌 스테이지·뷰포트 반영
        syncStage(getZoomStage(map.getZoom() ?? KOREA_VIEW.zoom))
        syncViewport()

        // 여기서부터 지역 폴리곤이 그려진 상태 — 래퍼가 스켈레톤을 내려도 된다
        onReadyRef.current?.()
      })
      .catch(console.error)

    return () => {
      cancelled = true
      for (const l of listeners) l.remove()
      dataLayer?.destroy()
      overlay?.setMap(null)
      if (dataLayerRef.current === dataLayer) dataLayerRef.current = null
      if (overlayRef.current === overlay) overlayRef.current = null

      // 언마운트 시점 카메라 위치 스냅샷 저장 (다른 라우트 갔다 돌아왔을 때 복원용)
      const center = map.getCenter()
      if (center) {
        lastCameraSnapshot = {
          lat: center.lat(),
          lng: center.lng(),
          zoom: map.getZoom() ?? KOREA_VIEW.zoom,
        }
      }

      if (mapRef.current === map) mapRef.current = null
    }
  }, [
    map,
    mapRef,
    geojsonRef,
    dataLayerRef,
    overlayRef,
    centroidsRef,
    fillsRef,
    setCentroids,
    setViewportCentroids,
    setViewportBox,
    setZoomStage,
    syncVisualsForStage,
  ])

  // fills/hasPhoto 변경 반영 + 이미지 fill 다시 로드
  React.useEffect(() => {
    const dataLayer = dataLayerRef.current
    const overlay = overlayRef.current
    if (!dataLayer) return

    // 줌 단계 경계에서 이미 같은 fills를 즉시 반영했다면 중복 스타일링을 건너뛴다.
    // 기록/미리보기 변경으로 fills가 달라진 경우에는 이 effect가 정상 반영한다.
    if (stageSyncedFillsRef.current === fills) {
      stageSyncedFillsRef.current = null
      overlay?.loadPendingImages()
      overlay?.scheduleDraw()
      return
    }

    dataLayer.sync({
      fills,
      hasPhotoRegions: photoRegionSet,
      incompleteRegions: incompleteRegionSet,
    })
    overlay?.loadPendingImages()
    overlay?.scheduleDraw()
  }, [
    fills,
    photoRegionSet,
    incompleteRegionSet,
    dataLayerRef,
    overlayRef,
    stageSyncedFillsRef,
  ])

  // 강조선·색상 미리보기 — 스와치 탭마다 fitBounds가 재실행되지 않도록 진입/이탈과 분리
  React.useEffect(() => {
    if (!decorating) return
    dataLayerRef.current?.sync({
      decorateRegion: decorating,
      decorateColor: decoratePreview?.stroke ?? DASH_DARK,
      decoratePreviewColor: decoratePreview?.fill,
    })
  }, [decorating, decoratePreview, dataLayerRef])

  // 등록 플로우 진입/이탈 — 제스처 잠금 + 부드러운 bounds 이동
  React.useEffect(() => {
    if (!map) return
    if (decorating) {
      map.setOptions({ gestureHandling: "none" })
      const feature = geojsonRef.current?.features.find(
        (f) => f.properties?.name === decorating
      )
      // 해외는 본토만 맞춘다 — 해외 영토·날짜변경선 때문에 전체 bbox가 세계 전체인 나라가 있다
      const bbox = !feature
        ? null
        : isOverseasRegion(decorating)
          ? computeMainlandBBox(feature)
          : computeFeatureBBox(feature)
      if (bbox) {
        const target = cameraTargetForBounds(
          map,
          bbox,
          getRecordCameraPadding(
            map.getDiv().clientWidth,
            map.getDiv().clientHeight
          )
        )
        if (target) {
          animateCamera(
            map,
            target,
            RECORD_CAMERA_DURATION_MS,
            cameraRafRef,
            () => {
              const stage = getZoomStage(target.zoom)
              syncVisualsForStage(stage)
              setZoomStage(stage)
              syncViewportState(
                map,
                centroidsRef.current,
                setViewportBox,
                setViewportCentroids
              )
            }
          )
        }
      }
    } else {
      map.setOptions({ gestureHandling: "greedy" })
      dataLayerRef.current?.sync({ decorateRegion: null })
    }
  }, [
    decorating,
    map,
    dataLayerRef,
    geojsonRef,
    centroidsRef,
    cameraRafRef,
    syncVisualsForStage,
  ])

  return null
}

// 아직 꾸미기 이력이 없는 팟의 안정 참조 — 셀렉터가 매번 새 객체를 만들지 않도록
const EMPTY_FILLS: Record<string, RegionFill> = {}
const EMPTY_CENTROIDS: Array<Centroid> = []
const EMPTY_COLLABORATION_PROGRESS_MARKERS: Array<CollaborationProgressMarker> =
  []
const EMPTY_PROVINCE_AGGREGATES: Array<ProvinceAggregate> = []
const EMPTY_WORLD_CLUSTERS: Array<WorldCluster> = []
const EMPTY_TRIP_PIN_MARKERS: Array<TripPinMarker> = []

function cityStagePins(pins: Array<TripPinMarker>): Array<TripPinMarker> {
  const byRegion = new Map<string, TripPinMarker>()
  for (const pin of pins) {
    const prev = byRegion.get(pin.trip.region)
    if (prev && prev.visitCount >= pin.visitCount) continue
    byRegion.set(pin.trip.region, {
      ...pin,
      pinLat: pin.baseLat,
      pinLng: pin.baseLng,
      rotate: 0,
    })
  }
  return [...byRegion.values()]
}

function TravelMapGoogleInner({
  onAlbumAvailabilityChange,
  onRegionDetailChange,
  onZoomStageChange,
  onMapTipsStart,
  zoomToDetailSignal,
  recenterKoreaSignal,
  zoomOutToCitySignal,
  recordTipDismissedForSession: recordTipDismissedByGuide,
  onTilesLoaded,
  onReady,
}: TravelMapImplProps) {
  const locale = useLocale()
  const t = useTranslation()
  const regionName = useRegionName()
  const router = useRouter()
  const currentPotId = usePotStore((s) => s.currentPotId)
  const currentPotName = usePotStore(
    (s) =>
      s.pots.find((pot) => pot.id === s.currentPotId)?.name ??
      t("우리 팟", "Our travel group")
  )
  const currentUser = useSessionStore((s) => s.currentUser)
  const currentUserId = currentUser?.id ?? null
  const blocked = useBlockedAuthors(currentUserId)
  const photos = useAllPhotos(currentPotId, currentUserId)
  const mapOverviewQuery = usePartyMapOverview(currentPotId)
  const { data: allPhotos } = usePhotos(currentPotId)
  const mapOverview = React.useMemo(
    () =>
      withOverseasCells(
        filterBlockedMapOverview({
          overview: mapOverviewQuery.data,
          photos: allPhotos,
          blockedAuthorIds: blocked.map((author) => author.id),
          potId: currentPotId,
        }),
        photos
      ),
    [mapOverviewQuery.data, allPhotos, blocked, currentPotId, photos]
  )
  const fills = useRegionColorStore(
    (s) => s.fillsByPot[currentPotId] ?? EMPTY_FILLS
  )
  const partyMembers = usePotStore(selectCurrentPotMembers)

  const mapRef = React.useRef<google.maps.Map | null>(null)
  const geojsonRef = React.useRef<GeoJSON.FeatureCollection | null>(null)
  const dataLayerRef = React.useRef<RegionDataLayer | null>(null)
  const overlayRef = React.useRef<ImageFillOverlay | null>(null)
  const centroidsRef = React.useRef<Array<Centroid>>([])
  const cameraRafRef = React.useRef<number | null>(null)
  React.useEffect(() => {
    return () => {
      if (cameraRafRef.current !== null)
        cancelAnimationFrame(cameraRafRef.current)
    }
  }, [])
  const [zoomStage, setZoomStage] = React.useState<ZoomStage>(() =>
    getZoomStage(lastCameraSnapshot?.zoom ?? KOREA_VIEW.zoom)
  )
  const zoomStageRef = React.useRef(zoomStage)
  React.useEffect(() => {
    zoomStageRef.current = zoomStage
  }, [zoomStage])
  React.useEffect(() => {
    onZoomStageChange?.(zoomStage)
  }, [onZoomStageChange, zoomStage])
  const [centroids, setCentroids] = React.useState<Array<Centroid>>([])
  const [viewportCentroids, setViewportCentroids] = React.useState<
    Array<Centroid>
  >([])
  // 화면(+버퍼) 범위 — 여행 마커를 이 안쪽만 렌더한다
  const [viewportBox, setViewportBox] = React.useState<ViewportBox | null>(null)
  const [mapReady, setMapReady] = React.useState(false)
  // 팁 안내의 시작하기 콜백이 렌더 시점과 무관하게 준비 여부를 읽기 위한 ref
  const mapReadyRef = React.useRef(false)
  const handleMapReady = React.useCallback(() => {
    mapReadyRef.current = true
    setMapReady(true)
    onReady?.()
  }, [onReady])

  const decorating = useRecordStore((s) => s.region)
  const decoratePreview = useRecordStore((s) => s.preview)
  const startDecorate = useRecordStore((s) => s.start)

  const collaborationTrips = React.useMemo(
    () =>
      buildCollaborationTrips({
        photos,
        members: partyMembers,
        currentUserId,
      }),
    [photos, partyMembers, currentUserId]
  )
  const visualTrips = React.useMemo(
    () => collaborationTrips.filter((trip) => trip.hasMine),
    [collaborationTrips]
  )
  const latestMissingMineTrip = React.useMemo(
    () => findLatestMissingMineTrip(collaborationTrips),
    [collaborationTrips]
  )
  const latestIncompleteTrip = React.useMemo(
    () => collaborationTrips.find((trip) => !trip.isComplete) ?? null,
    [collaborationTrips]
  )
  const latestCompletedTrip = React.useMemo(
    () => findLatestCompletedTrip(collaborationTrips),
    [collaborationTrips]
  )
  const latestTripsByRegion = React.useMemo(
    () => latestTripByRegion(collaborationTrips),
    [collaborationTrips]
  )
  const incompleteRegionSet = React.useMemo(
    () =>
      new Set(
        collaborationTrips
          .filter((trip) => !trip.isComplete && trip.hasMine)
          .map((trip) => trip.region)
      ),
    [collaborationTrips]
  )
  const mapFills = React.useMemo(() => {
    if (mapOverview) {
      return buildPartyMapFills({ baseFills: fills, overview: mapOverview })
    }

    return buildMapFills({
      baseFills: fills,
      trips: latestTripsByRegion.values(),
      incompleteRegionFill: INCOMPLETE_REGION_FILL,
    })
  }, [fills, latestTripsByRegion, mapOverview])

  // 1단계(전국 뷰) 도 단위 집계 — 도 안에 기록이 하나라도 있으면 대표 키워드(최다 선택,
  // 동수면 가나다순 첫 키워드)와 여행 횟수를 모아 도 전체 색칠 + 하단 뱃지에 쓴다
  const provinceAggregates = React.useMemo<Array<ProvinceAggregate>>(() => {
    const regionsByProvince = new Map<string, Array<Centroid>>()
    const provinceOf = new Map<string, string>()
    for (const c of centroids) {
      if (!c.province) continue
      provinceOf.set(c.name, c.province)
      const list = regionsByProvince.get(c.province) ?? []
      list.push(c)
      regionsByProvince.set(c.province, list)
    }

    if (mapOverview) {
      return mapOverview.provinces.flatMap((cell) => {
        const province = provinceNameByCode(cell.regionCode)
        const keyword = findKeyword(cell.keyword)
        const members = province ? (regionsByProvince.get(province) ?? []) : []
        if (!province || !keyword || members.length === 0) return []

        return [
          {
            province,
            displayName:
              cell.regionName === cell.regionCode ? undefined : cell.regionName,
            keyword,
            regions: members.map((member) => member.name),
            regionCount: cell.regionCount,
            lat:
              members.reduce((sum, member) => sum + member.lat, 0) /
              members.length,
            lng:
              members.reduce((sum, member) => sum + member.lng, 0) /
              members.length,
          },
        ]
      })
    }

    const tripsByProvince = new Map<string, Array<CollaborationTrip>>()
    for (const trip of visualTrips) {
      const province = provinceOf.get(trip.region)
      if (!province) continue
      const list = tripsByProvince.get(province) ?? []
      list.push(trip)
      tripsByProvince.set(province, list)
    }

    const aggregates: Array<ProvinceAggregate> = []
    for (const [province, trips] of tripsByProvince) {
      const keyword = findKeyword(mostPickedKeyword(trips))
      const members = regionsByProvince.get(province) ?? []
      if (!keyword || members.length === 0) continue
      aggregates.push({
        province,
        keyword,
        regions: members.map((c) => c.name),
        regionCount: new Set(trips.map((trip) => trip.region)).size,
        // 도 대표 위치 — 소속 지역 centroid 평균 (별도 도 지오메트리 없이 근사)
        lat: members.reduce((sum, c) => sum + c.lat, 0) / members.length,
        lng: members.reduce((sum, c) => sum + c.lng, 0) / members.length,
      })
    }
    return aggregates
  }, [centroids, mapOverview, visualTrips])

  // 0단계(국가 뷰) 대한민국 대표 핀 — 내가 기록한 국내 여행 중 제일 많이 뽑힌 키워드 1개.
  // 해외 국가는 도 단위 집계(provinceAggregates)가 국가마다 따로 핀을 만든다
  const koreaTrips = React.useMemo(
    () => visualTrips.filter((trip) => !isOverseasRegion(trip.region)),
    [visualTrips]
  )
  const countryKeyword = React.useMemo(
    () =>
      findKeyword(mapOverview?.country?.keyword) ??
      findKeyword(mostPickedKeyword(koreaTrips)),
    [mapOverview, koreaTrips]
  )

  const countryRegionCount =
    mapOverview?.country?.regionCount ??
    new Set(koreaTrips.map((trip) => trip.region)).size

  // 1단계 이하(국가·전국 뷰)에선 기록이 있는 도 전체를 대표 키워드 색으로 칠한다
  // (강릉 하나만 등록해도 강원도 전체 색칠 — Figma 줌인 기준 1단계)
  const displayFills = React.useMemo(
    () =>
      buildDisplayFills({
        zoomStage,
        mapFills,
        provinceAggregates,
        countryKeyword,
        centroids,
      }),
    [zoomStage, mapFills, provinceAggregates, countryKeyword, centroids]
  )

  // 오버레이 draw()가 항상 최신 fills를 보도록 동기화 (MapLibre 구현의 fillsRef와 동일)
  const fillsRef = React.useRef(displayFills)
  fillsRef.current = displayFills
  const displayFillInputsRef = React.useRef({
    mapFills,
    provinceAggregates,
    countryKeyword,
    centroids,
  })
  displayFillInputsRef.current = {
    mapFills,
    provinceAggregates,
    countryKeyword,
    centroids,
  }

  // 현재 팟에서 지도 안내를 이미 봤는지 — localStorage 접근이라 마운트 후에만 판정 (SSR 안전)
  const [seenTips, setSeenTips] = React.useState(false)
  React.useEffect(
    () => setSeenTips(hasSeenMapTips(currentPotId)),
    [currentPotId]
  )

  const centroidMap = React.useMemo(
    () => new Map(centroids.map((c) => [c.name, c])),
    [centroids]
  )
  const municipalityKeywordByRegion = React.useMemo(() => {
    const keywords = new Map<string, TravelKeywordId>()
    for (const cell of mapOverview?.municipalities ?? []) {
      const region = REGION_NAME_BY_CODE[cell.regionCode]
      if (region) keywords.set(region, cell.keyword)
    }
    return keywords
  }, [mapOverview])
  const decoratingCentroid = decorating
    ? centroidMap.get(decorating)
    : undefined

  const visualPhotoRegionSet = React.useMemo(
    () => new Set(visualTrips.map((trip) => trip.region)),
    [visualTrips]
  )
  const photoRegionSetRefForVisuals = React.useRef(visualPhotoRegionSet)
  photoRegionSetRefForVisuals.current = visualPhotoRegionSet
  const incompleteRegionSetRefForVisuals = React.useRef(incompleteRegionSet)
  incompleteRegionSetRefForVisuals.current = incompleteRegionSet
  const stageSyncedFillsRef = React.useRef<Record<string, RegionFill> | null>(
    null
  )
  const syncVisualsForStage = React.useCallback((stage: ZoomStage) => {
    const nextFills = buildDisplayFills({
      zoomStage: stage,
      ...displayFillInputsRef.current,
    })
    fillsRef.current = nextFills
    stageSyncedFillsRef.current = nextFills
    dataLayerRef.current?.sync({
      fills: nextFills,
      hasPhotoRegions: photoRegionSetRefForVisuals.current,
      incompleteRegions: incompleteRegionSetRefForVisuals.current,
    })
    overlayRef.current?.loadPendingImages()
    overlayRef.current?.scheduleDraw()
  }, [])

  React.useEffect(() => {
    onAlbumAvailabilityChange?.(photos.length > 0)
  }, [onAlbumAvailabilityChange, photos.length])

  // 안내 세션에서만 닫힘 상태를 유지한다. 지도를 나갔다 돌아오면 재진입 툴팁을 다시 보여준다.
  const [recordTipDismissedForSession, setRecordTipDismissedForSession] =
    React.useState(false)
  // 안내는 봤지만 아직 기록이 하나도 없는 상태에서, 전국 뷰 이하(0·1단계)일 때만 진입점을 노출
  const showRecordTip =
    seenTips &&
    !recordTipDismissedForSession &&
    !recordTipDismissedByGuide &&
    photos.length === 0 &&
    !decorating &&
    zoomStage <= 1
  const [dismissedRecordTipKey, setDismissedRecordTipKey] = React.useState<
    string | null
  >(null)
  const [encouragementKey, setEncouragementKey] = React.useState<string | null>(
    null
  )
  const [completionTipKey, setCompletionTipKey] = React.useState<string | null>(
    null
  )
  const countedCompletionTipKeyRef = React.useRef<string | null>(null)
  const encouragementTrip = latestMissingMineTrip ?? latestIncompleteTrip
  const encouragementTripKey = encouragementTrip?.key ?? null
  const latestMissingMineTripKey = latestMissingMineTrip?.key ?? null
  const latestCompletedTripKey = latestCompletedTrip?.key ?? null

  const showEncouragementTip =
    encouragementKey === encouragementTripKey && !decorating

  const showCompletionTip =
    !!latestCompletedTrip &&
    completionTipKey === `${currentPotId}|${latestCompletedTripKey}` &&
    !decorating &&
    zoomStage <= 1
  const encouragementRecorderName = encouragementTrip
    ? (partyMembers.find(
        (member) =>
          member.id === encouragementTrip.representativePhoto.uploaderId
      )?.nickname ?? t("팟원", "Member"))
    : t("팟원", "Member")
  const encouragementMessage = encouragementTrip
    ? encouragementTrip.representativePhoto.uploaderId === currentUserId
      ? t(
          `${regionName(encouragementTrip.region)} 여행 기록이 진행 중이에요!`,
          `A trip to ${regionName(encouragementTrip.region)} is being recorded!`
        )
      : t(
          `‘${encouragementRecorderName}’ 님이 ${regionName(encouragementTrip.region)} 여행 기록을 시작했어요!`,
          `${encouragementRecorderName} started recording a trip to ${regionName(encouragementTrip.region)}!`
        )
    : ""
  const visibleRecordTip =
    latestMissingMineTrip &&
    dismissedRecordTipKey !== latestMissingMineTrip.key &&
    !decorating
      ? {
          trip: latestMissingMineTrip,
          center: centroidMap.get(latestMissingMineTrip.region),
        }
      : null
  const visibleEncouragementTrip = showEncouragementTip
    ? encouragementTrip
    : null
  const visibleCompletionTrip = showCompletionTip ? latestCompletedTrip : null

  React.useEffect(() => {
    setDismissedRecordTipKey(null)
  }, [latestMissingMineTripKey])

  React.useEffect(() => {
    if (!encouragementTripKey || decorating) {
      setEncouragementKey(null)
      return
    }

    setEncouragementKey(encouragementTripKey)
    const timer = window.setTimeout(
      () => setEncouragementKey(null),
      COLLABORATION_TOAST_MS
    )
    return () => window.clearTimeout(timer)
  }, [decorating, encouragementTripKey])

  React.useEffect(() => {
    if (!latestCompletedTripKey || decorating) {
      setCompletionTipKey(null)
      return
    }

    const key = `${currentPotId}|${latestCompletedTripKey}`
    if (zoomStage > 1 || !canShowCompletionTip(key)) {
      setCompletionTipKey(null)
      return
    }

    setCompletionTipKey(key)
    if (countedCompletionTipKeyRef.current !== key) {
      markCompletionTipShown(key)
      countedCompletionTipKeyRef.current = key
    }
  }, [currentPotId, decorating, latestCompletedTripKey, zoomStage])

  React.useEffect(() => {
    onRegionDetailChange?.(null)
  }, [onRegionDetailChange])

  // Google panTo/setZoom에는 duration이 없어 moveCamera를 rAF로 보간한다.
  const runCameraMove = React.useCallback(
    (target: { lat: number; lng: number; zoom: number }, duration: number) => {
      const map = mapRef.current
      if (!map) return
      animateCamera(map, target, duration, cameraRafRef, () => {
        const stage = getZoomStage(target.zoom)
        syncVisualsForStage(stage)
        setZoomStage(stage)
        syncViewportState(
          map,
          centroidsRef.current,
          setViewportBox,
          setViewportCentroids
        )
        const center = map.getCenter()
        if (center) {
          lastCameraSnapshot = {
            lat: center.lat(),
            lng: center.lng(),
            zoom: map.getZoom() ?? target.zoom,
          }
        }
      })
    },
    [syncVisualsForStage]
  )

  // 줌인 가이드 클릭 — 현재 중심을 유지한 채 3단계(상세) 줌으로 이동
  React.useEffect(() => {
    if (!zoomToDetailSignal || !mapReady) return
    // A detail request supersedes any onboarding backdrop queued before readiness.
    pendingTipsBackdropRef.current = false
    const map = mapRef.current
    if (!map) return
    const center = map.getCenter()
    if (!center) return
    runCameraMove(
      { lat: center.lat(), lng: center.lng(), zoom: DETAIL_ENTER_ZOOM },
      600
    )
  }, [mapReady, runCameraMove, zoomToDetailSignal])

  // 지구본 내비 클릭 — 지도를 다른 곳(외국 포함)으로 옮겨놨어도 한국 전체 뷰로 복귀
  React.useEffect(() => {
    if (!recenterKoreaSignal) return
    runCameraMove(KOREA_VIEW, 600)
  }, [recenterKoreaSignal, runCameraMove])

  // 3단계 상단 뒤로가기 클릭 — 현재 중심을 유지한 채 2단계(시 단위) 줌으로 복귀
  React.useEffect(() => {
    if (!zoomOutToCitySignal) return
    const map = mapRef.current
    if (!map) return
    const center = map.getCenter()
    if (!center) return
    runCameraMove(
      { lat: center.lat(), lng: center.lng(), zoom: BOUNDARY_ZOOM },
      600
    )
  }, [runCameraMove, zoomOutToCitySignal])

  // 팟 단위 1회 노출 — 온보딩 직후 첫 진입은 물론, 지도가 떠 있는 채로 새 팟에
  // 참여(currentPotId 변경)했을 때도 안내가 다시 뜬다. ref는 StrictMode 중복 실행 가드.
  // 지도 준비(mapReady)를 기다리지 않는다 — 로딩 화면이 먼저 보였다가 갑자기
  // 안내가 덮이면 어색해서, 진입 즉시 안내를 띄우고 지도는 블러 뒤에서 로드한다.
  const mapTipsOpenedPotRef = React.useRef<string | null>(null)
  // 지도 준비 전에 시작하기를 누른 경우 — 준비되는 시점에 서울 이동을 이어서 실행
  const pendingTipsCameraRef = React.useRef(false)
  // 팁이 떠 있는 동안 블러 뒤 지도를 확대 뷰로 — 지도가 늦게 준비되면 그때 당긴다
  const pendingTipsBackdropRef = React.useRef(false)
  React.useEffect(() => {
    if (!currentPotId) return
    if (mapTipsOpenedPotRef.current === currentPotId) return
    if (hasSeenMapTips(currentPotId)) return
    mapTipsOpenedPotRef.current = currentPotId
    const opened = openMapTipsOverlay({
      potId: currentPotId,
      onStart: () => {
        pendingTipsBackdropRef.current = false
        setRecordTipDismissedForSession(true)
        if (mapReadyRef.current) runCameraMove(SEOUL_VIEW, 600)
        else pendingTipsCameraRef.current = true
        onMapTipsStart?.()
      },
    })
    if (opened) {
      setSeenTips(true)
      if (mapReady) runCameraMove(TIPS_BACKDROP_VIEW, 400)
      else pendingTipsBackdropRef.current = true
    }
  }, [currentPotId, mapReady, onMapTipsStart, runCameraMove])

  // 안내는 전역 오버레이라 지도를 떠나도 남는다 — 지도가 언마운트될 때 닫는다
  React.useEffect(() => {
    return () => closeMapTipsOverlay()
  }, [])

  React.useEffect(() => {
    if (!mapReady) return
    if (pendingTipsCameraRef.current) {
      pendingTipsCameraRef.current = false
      pendingTipsBackdropRef.current = false
      runCameraMove(SEOUL_VIEW, 600)
      return
    }
    if (pendingTipsBackdropRef.current) {
      pendingTipsBackdropRef.current = false
      runCameraMove(TIPS_BACKDROP_VIEW, 400)
    }
  }, [mapReady, runCameraMove])

  const latestTripsByRegionRef = React.useRef(latestTripsByRegion)
  React.useEffect(() => {
    latestTripsByRegionRef.current = latestTripsByRegion
  }, [latestTripsByRegion])

  const startDecorateRef = React.useRef(startDecorate)
  React.useEffect(() => {
    startDecorateRef.current = startDecorate
  }, [startDecorate])

  // 폴리곤·키워드 스티커·협업 마커가 모두 이 한 곳을 탄다 — 경로마다 다른 결론이 나오면
  // "팟원 전원 완료 전엔 다음 여행 금지"(Figma 1836-15937 #6) 규칙이 뚫린다
  const handleRegionAction = React.useCallback(
    (name: string, applyZoomGate: boolean) => {
      const latestTrip = latestTripsByRegionRef.current.get(name)
      const stage = regionZoomStage(name, zoomStageRef.current)
      // [+]가 아직 없으면 해당 지역 중심으로 다음 단계까지 줌인한다.
      if (
        applyZoomGate &&
        !canShowAvailableRegionMarker({
          zoomStage: stage,
          hasTrip: Boolean(latestTrip),
          hasMine: latestTrip?.hasMine,
          isComplete: latestTrip?.isComplete,
          region: name,
        })
      ) {
        // 해외는 세계(0단계)에서 국가가 보이는 줌(1단계)까지만 당기면 [+]가 뜬다
        const nextZoom =
          isOverseasRegion(name) && stage < 3
            ? NATION_MIN_ZOOM
            : NEXT_STAGE_ZOOM[stage]
        const centroid = centroidsRef.current.find((c) => c.name === name)
        if (nextZoom === null || !centroid) return
        runCameraMove(
          { lat: centroid.lat, lng: centroid.lng, zoom: nextZoom },
          600
        )
        return
      }
      const action = resolveRegionAction({
        latestTrip,
        zoomStage: stage,
        applyZoomGate,
      })

      if (action === "ignore") return
      if (action === "view-records") {
        trackEvent("map_viewed", { metadata: { region: name } })
        openBottomSheet(
          ({ close }) => (
            <RegionRecordsBottomSheet
              region={name}
              members={partyMembers}
              photos={latestTrip?.photos ?? []}
              onClose={close}
              onAddPhoto={() => {
                // 시안 3065-14482 #4-1 — 파일 피커가 아니라 기록 플로우로 진입한다.
                // 서버가 기록마다 키워드를 필수로 받아 키워드 단계를 반드시 거쳐야 한다
                close()
                startDecorateRef.current(name)
              }}
            />
          ),
          {
            showCloseButton: false,
            // 시트 본체가 배경·라운드를 그린다 — 래퍼가 칠하면 닫힘 애니메이션에 흰 잔상이 남는다.
            // 래퍼는 시트 최대 높이만큼 커졌으므로 pointer-events를 시트 본체에만 남겨,
            // 낮은 단계에서 시트 위 빈 영역이 지도 탭을 가로채지 않게 한다.
            // Radix DismissableLayer가 인라인 pointer-events:auto를 박으므로 !가 필요하다.
            className:
              "pointer-events-none! overflow-hidden bg-transparent p-0 data-open:duration-[420ms] data-closed:duration-[240ms]",
            showOverlay: false,
          }
        )
        return
      }

      startDecorateRef.current(name)
    },
    [partyMembers, runCameraMove]
  )

  const handleFeatureClick = React.useCallback(
    (name: string) => handleRegionAction(name, true),
    [handleRegionAction]
  )

  // 협업 마커는 3단계에서만 렌더되는 명시적 클릭 대상이라 폴리곤용 [+] 게이트를 타지 않는다
  const handleCollaborationMarkerClick = React.useCallback(
    (name: string) => handleRegionAction(name, false),
    [handleRegionAction]
  )

  const availableRegionMarkers = React.useMemo<Array<Centroid>>(() => {
    if (decorating) return EMPTY_CENTROIDS
    const markers = viewportCentroids.filter(({ name }) => {
      const latestTrip = latestTripsByRegion.get(name)
      return canShowAvailableRegionMarker({
        zoomStage,
        hasTrip: Boolean(latestTrip),
        hasMine: latestTrip?.hasMine,
        isComplete: latestTrip?.isComplete,
        region: name,
      })
    })
    const overseas = markers.filter(({ name }) => isOverseasRegion(name))
    if (!viewportBox || overseas.length < 2) return markers
    // [+]가 겹치는 나라는 큰 나라만 남긴다(지도 데이터가 면적 순). 작은 나라는 더 확대하면 나오고,
    // 땅을 직접 눌러도 기록할 수 있다 — 이탈리아를 누르려다 산마리노가 눌리지 않게
    const shown = new Set(
      clusterPins(overseas, viewportBox.zoom, OVERSEAS_ADD_MARKER_GAP_PX).map(
        ({ lead }) => lead
      )
    )
    return markers.filter(
      (marker) => !isOverseasRegion(marker.name) || shown.has(marker)
    )
  }, [
    decorating,
    latestTripsByRegion,
    viewportBox,
    viewportCentroids,
    zoomStage,
  ])

  const handleStartRegionMarkerClick = React.useCallback(
    (name: string) => startDecorateRef.current(name),
    []
  )

  // 0단계(세계)는 해외 국가 핀, 1단계는 국내 도 핀. 해외는 1단계부터 상세(스티커·진행 마커)라
  // 국가 핀을 함께 두면 같은 자리에 겹친다
  const visibleProvinceAggregates = React.useMemo<Array<ProvinceAggregate>>(
    () =>
      decorating || zoomStage > 1
        ? EMPTY_PROVINCE_AGGREGATES
        : provinceAggregates.filter(
            (agg) => isOverseasRegion(agg.province) === (zoomStage === 0)
          ),
    [decorating, provinceAggregates, zoomStage]
  )

  // 0단계(세계)에서 화면상 겹치는 나라 핀을 묶는다. 대한민국을 맨 앞에 넣어 늘 묶음 대표가 된다
  const worldClusters = React.useMemo<Array<WorldCluster>>(() => {
    if (zoomStage !== 0 || decorating || !viewportBox) {
      return EMPTY_WORLD_CLUSTERS
    }
    const pins: Array<WorldPin> = visibleProvinceAggregates.map((agg) => ({
      key: agg.province,
      lat: agg.lat,
      lng: agg.lng,
      keyword: agg.keyword,
      label: agg.displayName ?? formatProvinceBadgeName(agg.province, locale),
    }))
    if (countryKeyword) {
      pins.unshift({
        key: KOREA_WORLD_PIN_KEY,
        ...KOREA_STICKER_ANCHOR,
        keyword: countryKeyword,
        label: locale === "en" ? "South Korea" : "대한민국",
      })
    }
    return clusterPins(pins, viewportBox.zoom, WORLD_CLUSTER_RADIUS_PX)
  }, [
    countryKeyword,
    decorating,
    locale,
    viewportBox,
    visibleProvinceAggregates,
    zoomStage,
  ])
  // 핀에 가려질 대륙 이름은 뺀다 — 핀을 먼저 넣어 묶으면 남는 이름만 스스로 대표가 된다
  const continentLabels = React.useMemo<Array<ContinentLabel>>(() => {
    if (zoomStage !== 0 || decorating || !viewportBox) return []
    const leads = new Set(
      clusterPins<ClusterPoint>(
        [...worldClusters.map(({ lead }) => lead), ...CONTINENT_LABELS],
        viewportBox.zoom,
        CONTINENT_LABEL_GAP_PX
      ).map(({ lead }) => lead)
    )
    return CONTINENT_LABELS.filter((label) => leads.has(label))
  }, [decorating, viewportBox, worldClusters, zoomStage])
  const groupedWorldClusters = React.useMemo(
    () => worldClusters.filter((cluster) => cluster.members.length > 1),
    [worldClusters]
  )
  const clusteredWorldPinKeys = React.useMemo(
    () =>
      new Set(
        groupedWorldClusters.flatMap((cluster) =>
          cluster.members.map((member) => member.key)
        )
      ),
    [groupedWorldClusters]
  )
  const singleProvinceAggregates = React.useMemo(
    () =>
      clusteredWorldPinKeys.size === 0
        ? visibleProvinceAggregates
        : visibleProvinceAggregates.filter(
            (agg) => !clusteredWorldPinKeys.has(agg.province)
          ),
    [clusteredWorldPinKeys, visibleProvinceAggregates]
  )

  const handleWorldClusterClick = React.useCallback(
    (members: Array<WorldPin>) => {
      const map = mapRef.current
      if (!map) return
      const lats = members.map((member) => member.lat)
      const lngs = members.map((member) => member.lng)
      const fit = cameraTargetForBounds(
        map,
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        WORLD_CLUSTER_CAMERA_PADDING
      )
      if (!fit) return
      // 한 번 누르면 최소 한 단계는 들어가야 묶음이 풀린다
      const zoom = map.getZoom() ?? KOREA_VIEW.zoom
      runCameraMove(
        { ...fit, zoom: Math.min(Math.max(fit.zoom, zoom + 1), PARTY_ZOOM) },
        600
      )
    },
    [runCameraMove]
  )

  const visiblePins = React.useMemo<Array<TripPinMarker>>(() => {
    const trips = visibleStickerTrips(collaborationTrips)
    const tripsByRegion = new Map<string, Array<CollaborationTrip>>()
    for (const trip of collaborationTrips) {
      const regionTrips = tripsByRegion.get(trip.region) ?? []
      regionTrips.push(trip)
      tripsByRegion.set(trip.region, regionTrips)
    }
    const visitCountsByTripKey = new Map<string, number>()
    const regionVisitCounts = new Map<string, number>()
    for (const trip of [...collaborationTrips].reverse()) {
      const nextCount = (regionVisitCounts.get(trip.region) ?? 0) + 1
      regionVisitCounts.set(trip.region, nextCount)
      visitCountsByTripKey.set(trip.key, nextCount)
    }

    const regionCounts = new Map<string, number>()
    // 서버가 visitCount를 없앴다 — 핀이 지역당 하나라 regionCount와 항상 같은 값이었다
    const visitCountsByRegion = new Map(
      mapOverview?.municipalities.map((cell) => [
        REGION_NAME_BY_CODE[cell.regionCode],
        cell.regionCount,
      ])
    )
    return trips.flatMap((trip) => {
      const keyword = findKeyword(
        municipalityKeywordByRegion.get(trip.region) ??
          mostPickedKeyword(tripsByRegion.get(trip.region) ?? [])
      )
      if (!keyword) return []
      const representative = trip.representativePhoto
      const c = centroidMap.get(trip.region)
      const offsetIndex = regionCounts.get(trip.region) ?? 0
      regionCounts.set(trip.region, offsetIndex + 1)
      const offset = STICKER_OFFSETS[offsetIndex] ?? { x: 0, y: 0, rotate: 0 }
      const baseLat = c?.lat ?? representative.lat
      const baseLng = c?.lng ?? representative.lng
      if (isOverseasRegion(trip.region)) {
        return [
          {
            trip,
            keyword,
            baseLat,
            baseLng,
            pinLat: baseLat,
            pinLng: baseLng,
            rotate: offset.rotate,
            visitCount: 1,
            pixelOffset: { x: offset.x, y: offset.y },
          },
        ]
      }
      return [
        {
          trip,
          keyword,
          baseLat,
          baseLng,
          // 화면 y축은 아래로 갈수록 위도 감소, 위도 px 밀도는 메르카토르 보정(cos)
          pinLat:
            baseLat -
            offset.y * STICKER_DEG_PER_PX * Math.cos((baseLat * Math.PI) / 180),
          pinLng: baseLng + offset.x * STICKER_DEG_PER_PX,
          rotate: offset.rotate,
          visitCount:
            visitCountsByRegion.get(trip.region) ??
            visitCountsByTripKey.get(trip.key) ??
            1,
        },
      ]
    })
  }, [
    collaborationTrips,
    centroidMap,
    mapOverview,
    municipalityKeywordByRegion,
  ])

  // 스티커는 지역당 1개라 "과거 완료 여행" 스티커는 지도에 남지 않는다 — 그 스티커를 눌렀어도
  // 판정은 지역의 최신 여행 기준. 명시적으로 누른 경로라 줌 게이트는 적용하지 않는다
  const handleTripMarkerClick = React.useCallback(
    (trip: CollaborationTrip) => {
      if (regionZoomStage(trip.region, zoomStageRef.current) < 3) {
        const centroid = centroidsRef.current.find(
          (item) => item.name === trip.region
        )
        if (!centroid) return
        runCameraMove(
          { lat: centroid.lat, lng: centroid.lng, zoom: DETAIL_ENTER_ZOOM },
          600
        )
        return
      }
      handleRegionAction(trip.region, false)
    },
    [handleRegionAction, runCameraMove]
  )

  const visibleTripPins = React.useMemo<Array<TripPinMarker>>(() => {
    if (zoomStage < 2 || decorating) return EMPTY_TRIP_PIN_MARKERS
    const koreaPins = visiblePins.filter((pin) => !pin.pixelOffset)
    // 2.5단계도 3단계처럼 오프셋 스티커로 — 핀을 centroid에 두면 [+] 마커와 겹친다 (QA)
    const staged = zoomStage >= 2.5 ? koreaPins : cityStagePins(koreaPins)
    // 화면(+버퍼) 밖 여행은 AdvancedMarker DOM 자체를 만들지 않는다.
    // 좌표는 지역 centroid, 없으면 대표 사진 좌표(baseLat/baseLng) 기준
    if (!viewportBox) return EMPTY_TRIP_PIN_MARKERS
    return staged.filter((pin) =>
      isInsideBox(viewportBox, { lat: pin.baseLat, lng: pin.baseLng })
    )
  }, [decorating, viewportBox, visiblePins, zoomStage])
  const showStickerOnlyPins = zoomStage >= 2.5

  // 해외는 1단계부터 상세 — 한국 3단계처럼 스티커만 보인다
  const visibleOverseasTripPins = React.useMemo<Array<TripPinMarker>>(() => {
    if (zoomStage < 1 || decorating || !viewportBox) {
      return EMPTY_TRIP_PIN_MARKERS
    }
    return visiblePins.filter(
      (pin) =>
        pin.pixelOffset &&
        isInsideBox(viewportBox, { lat: pin.baseLat, lng: pin.baseLng })
    )
  }, [decorating, viewportBox, visiblePins, zoomStage])

  const collaborationMarkers = React.useMemo<
    Array<CollaborationProgressMarker>
  >(() => {
    if (decorating) return EMPTY_COLLABORATION_PROGRESS_MARKERS
    return viewportCentroids
      .filter(({ name }) => regionZoomStage(name, zoomStage) >= 3)
      .map((centroid) => {
        const trip = latestTripsByRegion.get(centroid.name)
        // 내 기록이 없는 진행 중 여행은 [+] 마커만 표시해 지역명이 겹치지 않게 한다.
        return trip?.hasMine ? { ...centroid, trip } : null
      })
      .filter((item): item is Centroid & { trip: CollaborationTrip } =>
        Boolean(item)
      )
  }, [decorating, latestTripsByRegion, viewportCentroids, zoomStage])

  return (
    <div className="relative size-full">
      <GoogleMap
        mapId={GOOGLE_MAP_ID}
        // 래스터 고정 — 벡터(WebGL)는 모바일 PWA(iOS·Android)에서 핀치 줌·백그라운드 복귀 중
        // 컨텍스트를 잃으면 회색으로 굳고 Google이 복구하지 않는다(QA: 앱 재시작만 해결).
        // Google도 모바일 웹 벡터를 실험적으로 분류하고 래스터를 권장한다. 클라우드
        // 스타일·AdvancedMarker·Data 레이어는 래스터에서도 그대로 동작한다
        renderingType={RenderingType.RASTER}
        defaultCenter={{
          lat: lastCameraSnapshot?.lat ?? KOREA_VIEW.lat,
          lng: lastCameraSnapshot?.lng ?? KOREA_VIEW.lng,
        }}
        defaultZoom={lastCameraSnapshot?.zoom ?? KOREA_VIEW.zoom}
        // 국가 뷰(4.8)와 단계 경계(5) 사이를 유지하려면 지도 생성 시점부터
        // 소수점 줌을 활성화해야 한다. 생성 후 setOptions만으로는 초기 줌이 이미
        // 5로 보정되어 국가 단계가 건너뛰어질 수 있다.
        isFractionalZoomEnabled
        minZoom={MIN_MAP_ZOOM}
        maxZoom={PARTY_ZOOM}
        gestureHandling="greedy"
        disableDefaultUI
        clickableIcons={false}
        style={{ width: "100%", height: "100%" }}
        onTilesLoaded={onTilesLoaded}
      >
        <MapController
          mapRef={mapRef}
          cameraRafRef={cameraRafRef}
          geojsonRef={geojsonRef}
          dataLayerRef={dataLayerRef}
          overlayRef={overlayRef}
          fills={displayFills}
          fillsRef={fillsRef}
          photoRegionSet={visualPhotoRegionSet}
          incompleteRegionSet={incompleteRegionSet}
          decorating={decorating}
          decoratePreview={decoratePreview}
          syncVisualsForStage={syncVisualsForStage}
          stageSyncedFillsRef={stageSyncedFillsRef}
          setZoomStage={setZoomStage}
          setCentroids={setCentroids}
          setViewportCentroids={setViewportCentroids}
          setViewportBox={setViewportBox}
          centroidsRef={centroidsRef}
          onFeatureClick={handleFeatureClick}
          onReady={handleMapReady}
        />

        {/* 진행 중인 여행이 없는 지역의 [+] 버튼 — 2.5단계는 인기지역만, 3단계부터 전 지역 (Figma 2466-8293) */}
        <RegionAddMarkers
          markers={availableRegionMarkers}
          onStartDecorate={handleStartRegionMarkerClick}
        />

        <CollaborationProgressMarkers
          markers={collaborationMarkers}
          onRegionClick={handleCollaborationMarkerClick}
        />

        {/* 0단계(세계) — 핀이 없는 곳의 대륙 이름 */}
        <ContinentLabels labels={continentLabels} />

        {/* 0단계(국가) — 전국 대표 키워드 핀 + 여행 횟수 뱃지 */}
        {zoomStage === 0 &&
        !decorating &&
        countryKeyword &&
        !clusteredWorldPinKeys.has(KOREA_WORLD_PIN_KEY) ? (
          <AdvancedMarker
            position={KOREA_STICKER_ANCHOR}
            anchorPoint={PIN_TIP_ANCHOR}
          >
            <CategoryMapPin
              keyword={countryKeyword}
              imageAlt={t(
                `대한민국 대표 키워드 ${locale === "en" ? countryKeyword.englishLabel : countryKeyword.label}`,
                `Top keyword in South Korea: ${countryKeyword.englishLabel}`
              )}
              bottomBadge={t(
                `대한민국+${countryRegionCount}`,
                `South Korea +${countryRegionCount}`
              )}
            />
          </AdvancedMarker>
        ) : null}

        {/* 1단계(전국) — 기록이 있는 도마다 대표 키워드 핀 + 여행 횟수 뱃지 */}
        <ProvinceAggregateMarkers aggregates={singleProvinceAggregates} />

        {/* 0단계(세계) — 화면에서 겹친 나라 핀 묶음 */}
        <WorldClusterMarkers
          clusters={groupedWorldClusters}
          onClusterClick={handleWorldClusterClick}
        />

        {/* 내가 아직 기록하지 않은 지역은 모든 상세 줌에서 지역명 기록 툴팁으로 안내한다 */}
        {visibleRecordTip?.center &&
        regionZoomStage(visibleRecordTip.trip.region, zoomStage) >= 2 ? (
          <AdvancedMarker
            position={{
              lat: visibleRecordTip.center.lat,
              lng: visibleRecordTip.center.lng,
            }}
            anchorPoint={AdvancedMarkerAnchorPoint.BOTTOM}
            collisionBehavior={DETAIL_MARKER_COLLISION}
            zIndex={DETAIL_TOOLTIP_Z_INDEX}
            clickable
            title={t(
              `‘${regionName(visibleRecordTip.trip.region)}’ 기록하기`,
              `Record a trip to ${regionName(visibleRecordTip.trip.region)}`
            )}
            onClick={() => {
              setDismissedRecordTipKey(visibleRecordTip.trip.key)
              handleRegionAction(visibleRecordTip.trip.region, false)
            }}
          >
            <div className="-translate-y-8">
              <MapPillTooltip className="gap-1" withCaret>
                <span className="flex items-center gap-1">
                  {t(
                    `‘${regionName(visibleRecordTip.trip.region)}’ 기록하기`,
                    `Record a trip to ${regionName(visibleRecordTip.trip.region)}`
                  )}
                  <span className="flex size-4 items-center justify-center rounded-full bg-bg-neutral-weak text-fg-neutral-bold">
                    <ArrowRight className="size-3" />
                  </span>
                </span>
              </MapPillTooltip>
            </div>
          </AdvancedMarker>
        ) : null}

        {decorating && decoratingCentroid ? (
          <AdvancedMarker
            position={{
              lat: decoratingCentroid.lat,
              lng: decoratingCentroid.lng,
            }}
            anchorPoint={AdvancedMarkerAnchorPoint.CENTER}
          >
            {/* 시안대로 배경 없는 텍스트만 — 지도 지명 라벨과 겹칠 때 대비용 은은한 글로우 */}
            <span className="text-h2 text-fg-neutral-bold [text-shadow:0_0_8px_white]">
              {regionName(decorating)}
            </span>
          </AdvancedMarker>
        ) : null}

        {/* 시/군별 기록 마커는 2단계부터 핀 유지, 2.5단계부터 64px 스티커로 전환 */}
        <TripStickerMarkers
          pins={visibleTripPins}
          stickerOnly={showStickerOnlyPins}
          onTripClick={handleTripMarkerClick}
        />
        <TripStickerMarkers
          pins={visibleOverseasTripPins}
          stickerOnly
          onTripClick={handleTripMarkerClick}
        />
      </GoogleMap>

      {/* 독려·완료 툴팁은 노출 조건이 독립이라 동시에 뜰 수 있다 (Figma 1836-15926 #3).
          같은 좌표에 겹치지 않게 한 컬럼에 쌓고, 오래 남는 [보러가기]를 아래(기준선)에 둬서
          4초 뒤 독려 툴팁이 사라져도 위치가 흔들리지 않게 한다 */}
      {visibleEncouragementTrip ||
      (visibleCompletionTrip && completionTipKey) ? (
        <div
          className={cn(
            "absolute inset-x-0 z-10 flex flex-col items-center gap-2 px-4",
            BOTTOM_TOOLTIP_POSITION
          )}
        >
          {visibleEncouragementTrip ? (
            <MapPillTooltip className="pointer-events-none">
              {encouragementMessage}
            </MapPillTooltip>
          ) : null}

          {visibleCompletionTrip && completionTipKey ? (
            <MapPillTooltip
              onClick={() => {
                markCompletionTipSeen(completionTipKey)
                setCompletionTipKey(null)
                router.navigate({
                  to: "/travel-album/$region",
                  params: { region: visibleCompletionTrip.region },
                })
              }}
            >
              {t(
                `‘${currentPotName}’ ${regionName(visibleCompletionTrip.region)} 여행 기록 완료했어요!`,
                `“${currentPotName}” recorded a trip to ${regionName(visibleCompletionTrip.region)}!`
              )}{" "}
              <span className="underline underline-offset-2">
                {t("보러가기", "View record")}
              </span>
            </MapPillTooltip>
          ) : null}
        </div>
      ) : null}

      {/* 안내를 봤지만 아직 아무것도 기록하지 않은 유저에게 진입점을 다시 노출 (Figma 1836-15911 #1-1).
          하단 내비(약 75px) 위에 띄우고, 누르면 기본 위치(서울)로 줌인해 지역을 고르게 한다 */}
      {showRecordTip ? (
        <button
          type="button"
          onClick={() => {
            setRecordTipDismissedForSession(true)
            runCameraMove(SEOUL_VIEW, 600)
          }}
          className={cn(
            "absolute left-1/2 z-10 flex -translate-x-1/2 items-center gap-2 rounded-full bg-bg-neutral-inverse px-4 py-2 whitespace-nowrap shadow-[0px_0px_20px_0px_rgba(142,150,169,0.12)]",
            BOTTOM_TOOLTIP_POSITION
          )}
        >
          <span className="text-b6 text-fg-neutral-inverse">
            {t("최근 여행을 기록해볼까요?", "Want to record a recent trip?")}
          </span>
          <span className="text-h8 text-fg-neutral-inverse underline">
            {t("기록하기", "Record a trip")}
          </span>
        </button>
      ) : null}

      {decorating && decoratingCentroid ? (
        <TravelRecordFlow
          key={decorating}
          region={decorating}
          center={{
            lat: decoratingCentroid.lat,
            lng: decoratingCentroid.lng,
          }}
        />
      ) : null}
    </div>
  )
}
