const me = { id: "user-1", nickname: "디자이너", profileImageUrl: null }

/** 가짜 로그인. 랜딩은 로그인하지 않아야 열리고 나머지는 로그인해야 열린다 */
export function seedSession(
  path: string,
  storage: Pick<Storage, "setItem"> = localStorage
) {
  const isAuthenticated = path !== "/"
  storage.setItem(
    "photato-session-mock",
    JSON.stringify({
      state: { currentUser: isAuthenticated ? me : null, isAuthenticated },
      version: 0,
    })
  )
}

/** 앱 화면이 읽는 가짜 여행팟. 실제 계정이나 서버와 관련 없다. */
export function seedSampleData() {
  // 팟이 하나라도 있으면 사진이 채워진 "우두머리" 팟이 함께 생긴다 (travel-pot의 pot.store)
  const pot = {
    id: "pot-1",
    name: "제주 여행팟",
    inviteCode: "260610",
    members: [me],
    joinedAt: "2026-06-01",
  }
  localStorage.setItem(
    "photato-pots-mock",
    JSON.stringify({
      state: { pots: [pot], currentPotId: "pot-album-1" },
      version: 0,
    })
  )
  document.cookie = "pinnned_locale=ko; Path=/; SameSite=Lax"
}
