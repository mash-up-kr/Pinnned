import * as React from "react"
import { useRouter } from "@tanstack/react-router"

import { RegionAlbumCard, RegionAlbumCardSkeleton } from "./RegionAlbumCard"
import type { Photo } from "@/entities/photo"
import { useTranslation } from "@/shared/lib/locale-context"
import { cn } from "@/shared/lib/utils"
import { AppHeader } from "@/widgets/app-header"
import { PotSelector } from "@/widgets/pot-dropdown"
import { MobileLayout } from "@/shared/ui/mobile-layout"
import { QueryFeedback } from "@/shared/ui/query-feedback"
import { RequireAuth } from "@/features/auth"
import { useAllPhotos, usePhotos } from "@/entities/photo"
import { selectCurrentPotMembers, usePotStore } from "@/entities/travel-pot"
import { useSessionStore } from "@/entities/user"
import { useRegionName } from "@/entities/region"
import { trackEvent } from "@/shared/api/analytics"
import { isOverseasRegion } from "@/shared/api/country-codes"

function TravelAlbumPageContent() {
  const regionName = useRegionName()
  const t = useTranslation()
  const router = useRouter()
  const currentPotId = usePotStore((s) => s.currentPotId)
  // 자리 순서는 팟 가입 순 — 스토어가 그 순서로 내려준다
  const members = usePotStore(selectCurrentPotMembers)
  // 앨범 목 시드는 fetchPhotos(목)에서 병합 — 지도와 동일한 목록을 본다
  const myId = useSessionStore((s) => s.currentUser?.id ?? null)
  const photos = useAllPhotos(currentPotId, myId)
  // 같은 쿼리 키라 요청은 중복되지 않는다 — 첫 로딩 스켈레톤 판단용
  const {
    isPending: isPhotosPending,
    isError,
    isFetching,
    refetch,
  } = usePhotos(currentPotId)

  React.useEffect(() => {
    trackEvent("travel_album_viewed")
  }, [])

  // 지역별 카드 데이터 — 멤버 자리(가입 순 고정)·미기록 Alert (시안 3065-14470).
  // 자리는 팟 멤버 수만큼 항상 만들고, 안 올린 멤버 자리는 thumbnailUrl이 null이다.
  const regions = React.useMemo(() => {
    const byRegion = new Map<string, Array<Photo>>()
    for (const p of photos) {
      byRegion.set(p.region, [...(byRegion.get(p.region) ?? []), p])
    }
    return (
      [...byRegion.entries()]
        .map(([region, list]) => {
          const latestByMember = new Map<string, Photo>()
          for (const photo of list) {
            const previous = latestByMember.get(photo.uploaderId)
            if (!previous || previous.date <= photo.date) {
              latestByMember.set(photo.uploaderId, photo)
            }
          }
          return {
            region,
            slots: members.map((member) => ({
              memberId: member.id,
              thumbnailUrl: latestByMember.get(member.id)?.thumbnailUrl ?? null,
            })),
            showAlert: myId !== null && !latestByMember.has(myId),
            // 핀에 기간이 없어져 등록일이 유일한 시간축이다 — 최근 등록 지역이 위로
            latestDate: list.reduce(
              (latest, photo) => (photo.date > latest ? photo.date : latest),
              ""
            ),
          }
        })
        // 날짜가 같으면 서버 정렬(최신순)을 유지한다
        .sort((a, b) => b.latestDate.localeCompare(a.latestDate))
    )
  }, [photos, members, myId])

  // 해외 기록이 있을 때만 대한민국·해외로 나눈다 — 한국 기록만 있으면 제목 없이 그대로
  const overseas = regions.filter((r) => isOverseasRegion(r.region))
  const domestic = regions.filter((r) => !isOverseasRegion(r.region))
  const sections = [
    {
      title: overseas.length > 0 ? t("대한민국", "South Korea") : null,
      regions: domestic,
    },
    { title: t("해외", "Overseas"), regions: overseas },
  ].filter((section) => section.regions.length > 0)

  return (
    <MobileLayout className="flex min-h-[var(--app-vh)] flex-col bg-bg-neutral-subtle">
      <div className="pt-[var(--safe-top)]">
        <AppHeader potSelector={<PotSelector />} />
      </div>

      {/* 지역 카드 리스트 — 하단 내비(지구본 포함)와 겹치지 않게 바닥 여백 확보 */}
      <main className="mt-2 flex flex-1 flex-col gap-3 px-4 pb-[190px]">
        {isError ? (
          <QueryFeedback
            message={
              regions.length > 0
                ? t(
                    "새 사진을 불러오지 못했어요. 이전 기록을 표시하고 있어요.",
                    "Couldn't load new photos. Showing previous records."
                  )
                : t(
                    "사진을 불러오지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.",
                    "Couldn't load photos. Check your connection and try again."
                  )
            }
            onAction={() => void refetch()}
            pending={isFetching}
          />
        ) : !isPhotosPending && regions.length === 0 ? (
          <QueryFeedback
            message={t(
              "아직 여행 기록이 없어요. 지도에 첫 기록을 남겨 보세요.",
              "No travel records yet. Add your first one to the map."
            )}
            actionLabel={t("지도에 기록하기", "Add to the map")}
            onAction={() => void router.navigate({ to: "/map-google" })}
          />
        ) : null}
        {/* 첫 로딩(캐시·세션 업로드도 없을 때)만 스켈레톤 — 데이터가 있으면 바로 카드 */}
        {isPhotosPending && regions.length === 0
          ? [0, 1, 2].map((i) => <RegionAlbumCardSkeleton key={i} />)
          : null}
        {sections.map((section, i) => (
          <section
            key={section.title ?? "all"}
            className={cn("flex flex-col gap-3", i > 0 && "mt-5")}
          >
            {section.title ? (
              <h2 className="px-2 text-h6 text-fg-neutral-bold">
                {section.title}
              </h2>
            ) : null}
            {section.regions.map((r) => (
              <RegionAlbumCard
                key={r.region}
                name={regionName(r.region)}
                slots={r.slots}
                showAlert={r.showAlert}
                onClick={() =>
                  router.navigate({
                    to: "/travel-album/$region",
                    params: { region: r.region },
                    state: (previousState) => ({
                      ...previousState,
                      fromTravelAlbum: true,
                    }),
                  })
                }
              />
            ))}
          </section>
        ))}
      </main>
    </MobileLayout>
  )
}

export function TravelAlbumPage() {
  return (
    <RequireAuth>
      <TravelAlbumPageContent />
    </RequireAuth>
  )
}
