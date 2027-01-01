# 디자이너 안내

Claude나 ChatGPT 앱에서 Pinnned 화면의 글자, 여백, 테두리, 색상을 직접 고치는 방법입니다. 코드를 몰라도 됩니다.

## 처음 한 번만 (FE와 같이 하는 걸 권해요)

### 1. 준비물

- **앱 하나**
  - Claude: [Claude 데스크톱](https://claude.com/download)의 **Code** 탭. Pro 이상 요금제가 필요합니다.
  - GPT: [ChatGPT 데스크톱](https://chatgpt.com/download)의 **Codex**. Plus 이상을 권합니다.
- **GitHub 계정**: FE에게 아이디를 알려 주고 레포 초대를 받아 수락합니다.

### 2. 프로그램 설치

| 프로그램   | 받는 곳                       |
| ---------- | ----------------------------- |
| Git        | https://git-scm.com/downloads |
| Node.js 22 | https://nodejs.org            |
| GitHub CLI | https://cli.github.com        |

설치가 끝나면 앱을 완전히 껐다 켭니다.

### 3. 터미널에서 한 줄씩 실행

Windows는 PowerShell, Mac은 터미널을 엽니다.

```
gh auth login
```

```
gh repo clone mash-up-kr/Pinnned
```

`gh auth login`은 GitHub.com → HTTPS → 브라우저로 로그인 순서로 고릅니다.

### 4. 앱에서 폴더 열기

방금 받은 `Pinnned` 폴더를 앱에서 열고 이렇게 보냅니다.

> 나는 디자이너야. .claude/skills/design-fix/SETUP.md 보고 남은 설치를 끝내줘.

## 평소에 쓰는 법

1. 앱에서 `Pinnned` 폴더를 열고 새 대화를 시작합니다.
2. `/design-fix`를 입력하거나 "나는 디자이너야"로 시작해 고칠 내용을 말합니다.
3. 수정 전/후 이미지를 보고 "좋아요" 또는 "2px만 더"라고 답합니다.
4. "올려줘"라고 하면 FE에게 전달됩니다.

**잘 되는 요청**

- 마이페이지 메뉴 사이 간격을 4px 줄여줘
- 여행 앨범 제목을 한 단계 크게 해줘
- 이 카드 모서리를 16px로 바꿔줘 (화면 캡처를 붙이면 더 정확해요)

**여기서 안 되는 요청**: 버튼을 눌렀을 때의 동작, 새 화면이나 기능, 보이는 데이터 바꾸기. 말하면 FE에게 넘길 이슈로 정리해 줍니다.

## 자주 묻는 것

- **잘못 건드리면 서비스가 망가지나요?** 아니요. FE가 확인하기 전에는 서비스에 반영되지 않습니다.
- **화면에 모르는 이름과 사진이 나와요.** 연습용 가짜 데이터입니다.
- **되돌리고 싶어요.** "되돌려줘"라고 하면 됩니다.
- **Figma도 고쳐야 하나요?** 네. 다르면 나중에 옛 시안으로 되돌아갈 수 있습니다.

---

## AI가 이어서 할 설치 (디자이너는 읽지 않아도 됩니다)

1. `git --version`, `node -v`(22 이상), `gh auth status`를 확인한다. 없으면 위 표의 링크를 안내한다.
2. `corepack enable` 후 `pnpm -v`. 권한 오류면 `npm install -g pnpm@10`.
3. `pnpm install`, `pnpm exec playwright install chromium`.
4. `gh api repos/mash-up-kr/Pinnned --jq .permissions.push`가 `true`인지 본다. 아니면 FE에게 쓰기 권한을 요청하게 한다.
5. `git config user.name`·`user.email`이 비어 있으면 이 레포에만 설정한다. 이메일은 GitHub의 noreply 주소를 권한다(공개 레포라 커밋에 남는다).
6. `pnpm ui:shot my-page --viewports base`로 이미지가 나오면 끝이다. 이미지를 보여주고 첫 수정을 제안한다.
