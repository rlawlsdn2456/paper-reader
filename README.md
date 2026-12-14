# 논문 대조 읽기

외국어 논문(영어·러시아어·중국어·일본어)을 **원문과 한국어 번역을 나란히 놓고** 읽는 공부 도구입니다.

- **대조 읽기** — 문단 단위로 원문과 번역을 좌우(또는 위아래)로 맞춰 보여 주고, 문단마다 메모·직역/의역 다시 번역
- **요약 · 핵심 질문** — 논문 요약, 스스로 답해 볼 질문, 논문 내용에 대한 문답
- **용어 노트** — 그 언어권 학술 용어가 어떻게 쓰이는지 정리, 메모, 낱말 카드
- **서지 · 참고문헌** — 서지정보와 참고문헌 자동 정리, BibTeX/RIS 내보내기·가져오기, Google Scholar 검색 연결
- **인용 대조** — 내가 쓴 논문의 인용 문장이 인용한 논문의 어느 대목에 해당하는지 찾아 대조
- PDF(스캔본 포함) · 이미지 · 텍스트 붙여넣기 지원

## 쓰는 방법 두 가지

| | 웹판 | 프로그램판 (내려받기) |
|---|---|---|
| 여는 곳 | 이 저장소의 GitHub Pages 주소 (컴퓨터·휴대폰 브라우저) | **Releases**에서 설치 파일 내려받기 |
| 파일 불러오기 | 파일 선택 창, 끌어다 놓기 | 그에 더해 **내 컴퓨터 탭**에서 하드 드라이브·외장하드 폴더 탐색 |
| 저장 | 그 브라우저 안 | 그 컴퓨터 안 |

### 먼저 필요한 것: Anthropic API 키

번역과 분석은 Claude가 합니다. 두 판 모두 처음 열면 오른쪽 위 **API 키 설정**에 키를 넣어야 합니다.

1. [Claude Console](https://platform.claude.com/)에서 API 키를 만듭니다.
2. 앱의 **API 키 설정**에 붙여 넣고 모델을 고릅니다 (기본: Claude Opus 5.5).

알아 둘 점:

- API는 **쓴 만큼 요금이 청구**됩니다. claude.ai 구독(Pro/Max)과는 별개입니다. 긴 논문 한 편에 Claude 호출이 수십 번 일어납니다. 비용을 줄이려면 설정에서 Sonnet이나 Haiku를 고르세요.
- 키는 그 기기에만 저장되고 Anthropic API로만 전송됩니다. 공용 컴퓨터에서는 넣지 마세요.
- 논문 본문은 번역을 위해 Anthropic API로 전송됩니다. 그 밖의 서버는 거치지 않습니다.
- 논문·메모는 기기마다 따로 저장됩니다. 웹판과 프로그램판, 컴퓨터와 휴대폰 사이에 자동으로 이어지지 않습니다.

### 프로그램판 설치

**Releases**에서 운영체제에 맞는 파일을 받습니다.

- Windows: `…-win-x64-setup.exe` (설치판) 또는 `…-win-x64-portable.exe` (설치 없이 바로 실행)
- macOS: `…-mac-arm64.dmg` (Apple 칩) / `…-mac-x64.dmg` (Intel)
- Linux: `…-linux-x86_64.AppImage`

설치 파일에 코드 서명이 없어서 처음 열 때 경고가 나옵니다. Windows는 "추가 정보 → 실행", macOS는 앱을 우클릭해 "열기"를 고르거나, 막히면 터미널에서 `xattr -cr "/Applications/논문 대조 읽기.app"` 을 한 번 실행합니다.

## 저장소 관리 (처음 한 번)

- **웹판 켜기**: 저장소 Settings → Pages → Source를 **GitHub Actions**로 바꿉니다. 이후 `main`에 올라올 때마다 자동 배포됩니다.
- **프로그램판 만들기**: Actions 탭 → "프로그램판 만들기" → **Run workflow**를 누르면 세 운영체제용 설치 파일이 만들어져 Releases에 붙습니다(10분 안팎). `v1.0.0` 같은 태그를 올려도 됩니다. 새 판을 낼 때는 `package.json`의 version을 올립니다.

## 직접 실행 · 개발

```bash
npm install
npm start        # 프로그램판 실행
npm run web      # 웹판을 http://localhost:8080 에서 열기
npm run dist     # 현재 운영체제용 설치 파일 만들기 (dist/)
```

구성: `index.html`(앱 전체), `standalone.js`(Claude 밖에서 쓸 때의 API·저장 연결부), `electron/`(프로그램판 창과 파일 읽기), `pdf*.js`·`cmaps.json`(PDF.js 3.11.174).

같은 `index.html`은 claude.ai 아티팩트로도 동작합니다. 그때는 API 키 없이 Claude 계정으로 처리됩니다.

## 한계

- 번역과 인용 대조는 Claude가 만든 결과입니다. 인용·수치·고유명사는 원문에서 직접 확인하세요.
- Google Scholar는 공식 API가 없어 검색 링크와 BibTeX/RIS 가져오기로 연결합니다.
- 프로그램판의 파일 접근은 읽기 전용이며 PDF·이미지·텍스트 파일만 읽습니다.

## 라이선스

MIT. PDF.js는 Apache License 2.0 (Mozilla Foundation).
