<div align="center">

# YAVN (야븐)

Type your story. Play your novel.

[![Node](https://img.shields.io/badge/node-22.x-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Vite](https://img.shields.io/badge/vite-6-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![React](https://img.shields.io/badge/react-18-61DAFB?logo=react&logoColor=111)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/typescript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

`YAVN`은 YAML 기반 비주얼노벨 엔진입니다.
현재 DSL은 **YAML V3**이며, 전역/공통/챕터 선언을 분리합니다.

[기여 가이드](CONTRIBUTING.md) · [게임 목록에 작품 추가하기](docs/ADDING_A_GAME.ko.md) · [English contribution guide](CONTRIBUTING.en.md)

## 장면마다 다른 조작

《막차》는 노선에서 다음 목적지를 고르고, 《무원》은 검안 기록을 펼쳐 증좌를 낸다. 《수선》은 옷걸이에서 배달할 옷을 고르고, 《삼도천 3번 창구》는 명부와 진술을 대조해 도장을 찍는다. 《막차》 마지막 밤에는 이동 뒤 남는 시간과 놓치는 방문도 표시된다. 선택을 확정하기 전에는 다른 항목을 살펴볼 수 있다.

일반 선택에 다음 한 줄을 넣으면 검토 화면을 쓸 수 있다.

```yaml
desk: { kind: verdict, title: "현장 기록", notes: ["출입문은 안에서 잠겨 있었다."] }
```

## 이야기 지도

- 플레이 중 HUD의 **이야기 지도** 또는 사망·엔딩 화면의 **이야기 지도 펼치기**로 진입합니다.
- 챕터 YAML 전체의 장면·선택·합류·반복·결말을 읽어 실제 배경과 인물 에셋이 붙은 분기 지도로 보여 줍니다. 누적 방문 기록이 있는 장·장면만 표시하고 실제로 지나온 연결선은 금색으로 표시합니다. 미방문 장면과 미선택 경로는 표시하지 않습니다.
- 열 때마다 생존·사망 여부와 관계없이 현재 장면을 화면 중앙에 맞춥니다. 선택지별 번호와 방향 화살표로 합류와 되돌아가는 길을 구분하며, 발견한 경로의 도착 지점을 상세 패널에서 확인할 수 있습니다. 같은 장면으로 합류해도 관계·소지품 결과까지 같다는 뜻은 아닙니다.
- 드래그/스크롤, 확대·축소, 현재 위치 찾기, 챕터 이동을 지원합니다. 사망하지 않아도 **이 시점으로 돌아가기**로 이전 지점을 당시 소지품·관계·기록 상태에서 다시 플레이할 수 있습니다. 이전 버전 저장도 선택 기록을 바탕으로 과거 복원점을 복구합니다.
- 탐색 기록은 게임별로 분리되며 새 회차와 되돌리기 이후에도 남습니다. 저장 공간이 부족하면 세션 안에서 유지합니다. 작품 버전이 바뀌어도 지도는 지우지 않고 이전 버전 기록으로 표시합니다.
- 챕터의 선택 필드 `chapterTitle`, 장면의 선택 필드 `title`로 지도 제목을 지정합니다. 기존 YAML은 그대로 실행됩니다.

```yaml
chapterTitle: 모란이 피기 전에
script: [{scene: opening}]
scenes:
  opening:
    title: 먼저 쓰인 사망 기록
    actions:
      - say: {text: 종이에서 내 이름을 찾았다.}
```

## 대본 모드

`story.txt` 하나만 있는 폴더나 ZIP도 게임으로 엽니다. `이름: 대사`, `[장소]`, `? 선택지`처럼 대사집 형식으로 쓰면 엔진이 인물 등록, 무대 배치, 장면 연결, 상태 변수를 채우고 없는 그림은 임시 그림으로 그립니다. 문법은 [docs/SCREENPLAY.ko.md](docs/SCREENPLAY.ko.md), 예시는 [examples/screenplay/story.txt](examples/screenplay/story.txt)입니다.

## Quick Start

```bash
pnpm install
pnpm test
pnpm dev
```

- Node: `22.13+` (배포·CI 권장: `22.x`)
- 기본 주소: [http://localhost:5173](http://localhost:5173)

### AI에게 게임 맡기기

시놉시스만 있으면 다른 AI에게 기획부터 YAML까지 맡길 수 있습니다. 복사해서 쓰는 프롬프트(기획 → 제작 → 다듬기 3단계)는 [`docs/AI_GAME_WRITING_PROMPT.ko.md`](docs/AI_GAME_WRITING_PROMPT.ko.md)에 있습니다. AI 같은 내레이션, 밋밋한 인물, 튀는 장면 전환을 처음부터 막는 규칙이 들어 있습니다.
## 이야기 서재

책장 모티프의 로고와 아이보리·딥그린 디자인으로 작품을 둘러보고 바로 플레이할 수 있습니다. 대표작 쇼케이스, 검색·태그 필터, PC·태블릿·휴대폰에 맞춘 작품 목록, ZIP 실행과 제작 안내를 제공합니다.

## 플레이 편의

- **플레이어 이름**: 정답 없이 쓰는 `input`(자유 입력)으로 이름을 받아 `{{player_name}}`처럼 대사·선택지·이름표에 넣을 수 있습니다. `{{player_name|은}}`은 받침에 맞춰 은/는, 이/가, 을/를 등을 고릅니다. 무원은 시작할 때 주인공 이름을 받습니다.
- **수동 저장 칸 3개**: 저장·설정에서 세 칸에 따로 저장하고 불러옵니다.
- **서재 진행 표시**: 작품 카드에 이어서 읽을 저장과 발견한 결말 수가 보입니다.
- **읽은 대사 건너뛰기**: 대화창의 `건너뛰기`를 켜면 이 게임에서 이미 읽은 대사를 빠르게 넘깁니다. 처음 보는 대사, 선택지, 입력, 영상, 게임오버, 엔딩에서 자동으로 멈춥니다. 읽은 기록은 게임별로 브라우저에 남아 새 회차와 되돌리기 이후에도 유지됩니다.
- **빠른 첫 장면**: 챕터를 열 때 시작 장면과 그 장면에서 두 단계 안에 이어지는 장면의 그림만 기다리고, 나머지 그림은 장면이 시작된 뒤 계속 받습니다.
- **조사 장면 안내**: 배경 위 조사 지점이 있는 선택에서는 `화면에서 살펴볼 곳을 누르세요`를 표시하고, 목록형 선택지 번호는 실제로 보이는 순서대로 매깁니다.
- **잠긴 채 보이는 선택지**: `choice.options[].requires`가 맞지 않으면 옵션이 숨지 않고 잠긴 채 보이며, 누르면 `lockedText`로 무엇이 모자란지 알려 줍니다. 목록형과 화면 탐색 모두 지원합니다.
- **읽기 쉬운 글자**: 게임 화면·시작 화면·이야기 지도의 글자는 12px 이상으로 표시하고, 설정 화면 소제목은 한국어로 보여 줍니다.
- **이용 통계 선택**: 동의 창은 시작 화면 위에 표시하고, 게임 중에는 떠 있는 `이용 통계` 버튼이 대화창을 가리지 않도록 숨깁니다. 선택은 `저장 · 설정 → 권리·출처 → 이용 통계 설정`에서 바꿀 수 있습니다.

## 설치·오프라인

야븐은 설치형 웹앱(PWA)입니다. Chrome·Edge에서는 주소창의 설치 버튼으로, iPhone·iPad Safari에서는 `공유 → 홈 화면에 추가`로 앱처럼 띄울 수 있습니다.

- **오프라인 저장**: 서재 대표작 카드의 `오프라인 저장 · 4.9MB`를 누르면 그 게임의 YAML·그림·소리를 기기에 받아 둡니다. `저장 중 n%` → `오프라인 가능`으로 바뀌며 `지우기`로 비울 수 있습니다. 배포된 파일이 바뀌면 `업데이트 있음`과 함께 바뀐 파일만 다시 받는 버튼이 나옵니다. 47MB인 Live2D 테스트처럼 20MB를 넘는 게임은 저장을 제공하지 않습니다.
- **연결이 끊겼을 때**: 서재 위에 `오프라인 · 저장한 게임만 열 수 있어요`가 뜨고, 저장하지 않은 게임은 흐리게 바뀌어 열리지 않습니다. 저장한 게임은 배경·음악까지 그대로 플레이되고, 진행 저장은 원래대로 브라우저(localStorage)에 남습니다. 온라인으로 한 번 플레이한 게임도 본 장면의 파일은 기기에 쌓입니다.
- **새 버전**: 새 배포는 안내 없이 들어갑니다. 앱을 막 열어 아직 아무것도 누르지 않았을 때, 또는 앱을 뒤로 보냈을 때 자동 저장을 마치고 같은 장면으로 이어지는 새 버전으로 바뀝니다. 작품 내용 자체가 바뀌었을 때만 `처음부터 새 버전으로` / `이어서 하기` 중에서 고르게 합니다.
- 작동 방식(서비스 워커, 캐시 규칙)은 [개발 가이드](docs/DEVELOPMENT_GUIDE.ko.md)의 2026-11-13 PWA 변경 기록에 있습니다.

## 장면 연출

- **자동 인물 배치와 상반신 구도**: 기본 `scene.layout: auto`는 보이는 1·2·3명에 맞춰 재정렬하고, 빈자리를 유지할 장면만 `fixed`로 지정합니다. `char.position`은 생략하거나 `auto`로 지정할 수 있습니다. `framings.cropBottom`으로 전신 원화의 얼굴을 크게 보여 주면서 같은 이미지·DOM을 유지합니다.
- **대화·전환 렌더링 최적화**: 전신↔상반신 확대는 이미지 높이 대신 `transform`으로 보간합니다. 대사 타이핑의 레이아웃 계산은 크기가 정해진 대화창 내부로 제한하고, 마지막 글자 효과에는 재사용하는 글자 분리기로 필요한 글자만 찾습니다. 기존 YAML에 자동 적용됩니다.

- **끊기지 않는 무대 객체**: 같은 아이템·캐릭터의 DOM을 유지하고 그림·표정·좌표만 갱신합니다. 족보 같은 증거물은 대사마다 숨기지 않으며, 두 캐릭터가 자리를 바꿔도 이동과 표정 전환이 이어집니다. 기존 YAML과 저장에 자동 적용됩니다.

- **주인공 시점 플레이**: `thought/action`으로 속마음과 감각을 구분하고, `continueLabel` 행동 버튼 앞에서 AUTO가 기다립니다. `choice.presentation: explore`와 `options[].at`로 장면 속 물건을 살펴본 뒤 조건부 추론으로 이어갑니다. 조사한 내용은 기존 저장에 보존됩니다.
- **이미지 리소스 재사용**: 프리로드와 화면 표시가 같은 디코딩 이미지 요소를 공유합니다. 반복 등장·표정·배경의 재준비를 줄이고, 다음 챕터는 이미지 바이트만 미리 받아 현재 장면의 디코딩과 경쟁하지 않습니다.
- **인게임 플레이어 UI**: 잘리지 않는 안쪽 포커스 테두리, 테마별 대화·선택·입력, 기록·소지품·저장/설정과 결과 화면 통일. 메뉴 키보드 탐색·초점 복귀·이야기 시간 일시 정지 지원.
- **비주얼노벨 인물 연출**: 디코드 후 등장, 표정 크로스디졸브, 제자리 퇴장·교체, 안정적인 대화 구도와 카메라 유지. 화자는 색을 바꾸지 않고 살짝 앞으로 확대.
- **타이틀 장면 엔진**: 카메라·다층 이미지·마우스 시차·비/불티/눈/반딧불·안개/조명·영상과 시작 전환을 YAML로 구성. 로딩 중 이야기 시간을 보존. 모바일 세로 메뉴는 제목·버튼·고지를 실제 높이대로 쌓고 안전영역 안에서 스크롤.
- **운영 배포**: `main`의 코드를 Vercel에서 직접 설치·빌드하고 `dist/`를 제공합니다. 다른 브랜치의 자동 배포는 꺼 둡니다. 게임 주소를 유지하므로 브라우저 진행 저장을 그대로 사용할 수 있습니다. 배포 이력의 저장 공간은 Vercel의 Deployment Retention Policy로 관리합니다. Docker Compose는 별도 로컬 실행용이며 운영 주소의 원본으로 사용하지 않습니다.
- **휴대폰 메신저**: `say.channel: message`로 채팅방(`thread`), 보낸·받은 말풍선(`side`), 사진·영상(`media`)을 보여 줍니다. `unread: true`는 말풍선 옆에 노란 `1`을, 숫자(`unread: 27`)는 단톡방의 안 읽은 인원을 띄우며 저장·불러오기 뒤에도 같은 말풍선에 남습니다. 예시는 [개발 가이드](docs/DEVELOPMENT_GUIDE.ko.md#9-4-3-자막-카드와-휴대폰-메시지-채널)에 있습니다.
- **장소 전환**: 디졸브·암전·좌우 와이프·컷, 장면별 길이와 디코드/전환 완료 대기. 배경이 바뀌면 장소·이야기 시각 라벨을 자동 표시하며 `bg.label`로 전체 또는 항목별 숨김·문구 수정을 지정합니다.
- **공격 연출**: 공격자·대상·방향을 지정하면 접근→타격→반응에 맞춰 인물, 화면 효과, 효과음이 함께 움직입니다. `attack.image`로 무기·표정이 보이는 전용 장면 컷도 지정할 수 있습니다.
- **게임오버·엔딩**: 마지막 장면에서 결말을 읽은 뒤 선택 복구나 크레딧으로 이동합니다. 개별 엔딩의 배경·음악·후일담·분위기를 지정할 수 있습니다.
- **플레이 감각**: 모션 감소 설정, SFX 음소거, 연속 클릭 보호, 복구 시 남은 연출 정리. 기존 YAML 축약형도 유지합니다.

```yaml
# chapter.yaml — courtyard, guard, heroine은 base.yaml 에셋 ID
- bg: { id: courtyard, transition: fade, duration: 900 }
- say: { channel: narration, text: "발소리가 멎었다. 칼집이 짧게 울렸다." }
- attack:
    attacker: guard
    target: heroine
    from: right
    style: slash
    strength: heavy
    anticipation: 650
    impact: 160
    recovery: 750
    caption: "대답보다 칼이 먼저 움직였다."
- say: { char: heroine, delivery: nervous, text: "아직… 끝나지 않았어." }
```

```yaml
# config.yaml
endings:
  dawn:
    title: "새벽까지 살아남다"
    message: "두 사람은 함께 성문을 빠져나왔습니다."
    epilogue: "다음 날에도 그 문은 열려 있었습니다."
    background: courtyard
    tone: hopeful
```

공격의 실제 결과는 `set`/`branch`/`gameOver`로 작성합니다. 세부 옵션과 저장·접근성 동작은 [개발 가이드](docs/DEVELOPMENT_GUIDE.ko.md#9-0-장면-전환과-공격-연출)를 참고하세요.

## 품질과 구조

- `src/parser.ts`: YAML V3 파싱, 계층 병합, 상태/에셋/분기 참조 및 scene 종료 안전성 검증
- `src/engine.ts`: 챕터 전환, v2 저장 슬롯/백업 마이그레이션, 플레이어 AUTO, 새로고침에도 유지되는 선택 복구점, 게임오버·다중 엔딩 재탐색, 장면 단위 무대 카메라, 캐릭터 원본 정렬, 연출 실행, 입력 게이트, 디코드 동기화 배경 전환, 오디오 BGM 크로스페이드
- `src/runtimeSettings.ts`: 게임별 플레이 감각 설정의 버전·기본값·안전한 정규화
- `src/typing.ts`: 감정별 타이핑 리듬, 문장부호 호흡, 유니코드 글자 분할
- `src/store.ts`: 렌더링 상태와 플레이 기록
- `src/history.ts`: 챕터별 선택 복원과 최대 300개 스토리 로그
- `pnpm test`: 파서 기본값, 저장 호환, 챕터 기록 격리 회귀 테스트
- GitHub Actions: Node 22 + pnpm 11에서 테스트와 프로덕션 빌드 자동 검증
- Vercel: `package.json`의 Node 22.13+·pnpm 11.21 고정을 따르도록 설치와 빌드를 `corepack pnpm`으로 실행
- pnpm 11의 의존성 빌드 허용 목록은 `pnpm-workspace.yaml`의 `allowBuilds`에서 관리하며, 현재 네이티브 설치 스크립트가 필요한 `esbuild`만 허용합니다.
- 보안 하한은 Vite `6.4.3+`, js-yaml `4.3.1+`로 고정하며 잠금 파일 갱신 뒤 `pnpm audit`에서 알려진 취약점이 없어야 합니다.
- Live2D 렌더러는 실제 Live2D 캐릭터가 등장할 때 동적 로딩되어 기본 런처/2D 게임의 초기 번들에서 분리됩니다.
- 대사 타이핑은 `requestAnimationFrame` 기준으로 진행하며 한 프레임보다 늦어진 글자는 한 번의 상태 갱신으로 합칩니다. 고빈도 글자 상태는 독립 `DialogueText` 구독에서만 렌더링되어 카메라·캐릭터·스티커·런처 트리를 글자마다 다시 계산하지 않습니다.
- 카메라·등장 인물 변경 중에도 기존 스티커를 계속 표시하며, 경계가 안정되면 필요한 이동만 보간합니다. 재측정 때문에 숨기거나 입장을 반복하지 않습니다. 캐릭터 입장은 `char.enter`로 지정하고, 기본 `auto` 구도는 노출 인원에 맞춰 재정렬합니다. `scene.layout: fixed`는 의도한 빈자리를 유지합니다.
- 정적 캐릭터 이미지는 실제 DOM 디코드 전에는 숨기고, 표정·소스 교체 중에는 직전 디코딩 이미지를 유지합니다. 3→2처럼 인원이 줄 때는 퇴장 배우의 마지막 좌표를 고정한 채 페이드와 생존 배우 재배치를 동시에 시작해 두 단계로 멈칫하지 않습니다.
- Live2D는 최초 모델 준비까지 렌더 루프를 유지한 뒤 화면 밖 캐릭터와 백그라운드 탭의 ticker를 멈춥니다. 캔버스 DPR은 최대 `2`로 제한하고 연속 크기 변경은 80ms 안정화 뒤 한 번만 반영해 모바일 카메라/프롬프트 전환 중 GPU 재할당을 줄입니다.
- 다음 챕터 데이터·에셋 예열은 첫 장면 직후가 아니라 브라우저 유휴 시간(`requestIdleCallback`, 미지원 시 1.2초 fallback)에 시작합니다. 설정창을 연 동안에는 Live2D ticker와 CSS 캐릭터·스티커 모션을 일시 정지하고 AUTO 타이머도 멈춰, 시스템 UI 뒤에서 불필요한 렌더와 진행이 이어지지 않습니다.
- 런처 캐러셀은 Embla Carousel React 안정판을 사용합니다. 헤더를 제외한 실제 화면 높이에 쇼케이스와 컨트롤을 고정하고, 이동 중에는 게임 선택·SEO·고지 상태를 갱신하지 않으며 이동이 완전히 끝난 뒤 한 번만 반영합니다.
- 게임별 `legalNotices`를 선언하면 작품이나 캐릭터 ID 분기 없이 런처·시작 화면·시스템 설정·엔딩 크레딧에 권리/출처 고지를 공통 노출합니다.
- `JSZip`도 ZIP 프리뷰/실행을 선택할 때만 동적 로딩합니다.
- YAML 파서(`js-yaml`·`zod` 스키마 포함)는 게임을 열 때 YAML 요청과 동시에 동적 로딩하고, 이야기 지도 화면과 스타일은 지도를 열 때 로딩합니다. 런처는 파서 없이 시작합니다. 메인 번들은 프로덕션 기준 `440.60 kB`(`142.57 kB` gzip)이며 파서 `130.89 kB`(`35.63 kB` gzip), 이야기 지도 `10.76 kB`, ZIP 전용 `97.58 kB` 청크와 분리됩니다.
- 상세 진단과 다음 우선순위: [`docs/IMPROVEMENT_ROADMAP.ko.md`](docs/IMPROVEMENT_ROADMAP.ko.md)

라우팅:
- `/`: YAVN 엔진 소개와 제작 가이드, 대표 게임 쇼케이스, 검색/태그 게임 라이브러리, ZIP 실행
- `/game-list/:gameId`: `public/game-list/<gameId>/` 게임 즉시 실행

## 데이터 처리 구조

게임 실행 코드는 특정 작품이나 캐릭터를 알지 않습니다.

1. URL 게임의 `config.yaml`, `base.yaml`, 챕터 YAML 또는 업로드한 ZIP의 YAML을 `src/parser.ts`가 읽습니다.
2. YAML은 JavaScript 객체로 변환된 뒤 Zod 스키마와 참조 검증을 통과합니다.
3. `src/engine.ts`가 검증된 공통 액션을 실행하고 `src/store.ts` 상태를 갱신합니다.
4. `src/App.tsx`는 게임 ID가 아니라 배경, 캐릭터, 대사, 선택지, 스티커 같은 공통 상태만 렌더링합니다.

루트 게임 목록만 빌드 시 생성된 JSON manifest를 사용합니다. 런타임 소스에 번들 샘플 ID나 샘플 전용 태그 분기가 들어오면 `src/gameIndependence.test.ts`가 실패합니다.

## 런처 메타데이터 (Manifest V5)

런처 게임 목록은 `predev`/`prebuild`에서 `scripts/generate-game-list-manifest.mjs`로 생성되며, 같은 단계에서 `public/sitemap.xml`도 게임 목록 기준으로 자동 재생성됩니다. 이후 `scripts/check-public-allowlist.mjs`로 `public` 허용 목록 검사를 수행합니다.

`public/game-list/index.json` 구조:

```json
{
  "schemaVersion": 5,
  "generatedAt": "2026-02-27T02:15:30.805Z",
  "games": [
    {
      "id": "my-story",
      "name": "비 오는 료칸의 찻잔",
      "path": "/game-list/my-story/",
      "author": "uiwwsw",
      "version": "1.0.0",
      "summary": "폭우에 고립된 료칸에서 사라진 1분을 추적하는 분기형 추리 에피소드",
      "thumbnail": "/game-list/my-story/assets/bg/title.webp",
      "tags": ["detective", "sample"],
      "showcase": {
        "label": "FEATURED DEMO",
        "image": {
          "positionX": 50,
          "positionY": 42,
          "scale": 1.05
        }
      },
      "legalNotices": [
        {
          "id": "sample-asset-credit",
          "title": "에셋 출처",
          "text": "배경 음악은 작가가 직접 합성한 음원입니다.",
          "copyright": "© 작가"
        }
      ],
      "chapterCount": 10,
      "seo": {
        "title": "비 오는 료칸의 찻잔",
        "description": "폭우에 고립된 료칸에서 벌어지는 분기형 추리 비주얼노벨",
        "keywords": ["추리 게임", "비주얼노벨"],
        "image": "/game-list/my-story/assets/bg/case_board.avif",
        "imageAlt": "다실 사건 단서 보드"
      }
    }
  ],
  "seo": {
    "title": "야븐엔진 (YAVN) 게임 목록",
    "description": "야븐엔진(YAVN)에서 플레이 가능한 게임 목록",
    "keywords": ["비 오는 료칸의 찻잔", "detective", "sample"],
    "gameTitles": ["비 오는 료칸의 찻잔"],
    "gameCount": 1
  }
}
```

- 하위 호환: 런처는 V1(`id/name/path`) manifest도 읽을 수 있습니다.
- `name`은 `config.yaml.title` 우선, 없으면 레거시 챕터 `meta.title`, 그다음 폴더명 기반 titleize를 사용합니다.
- `chapterCount`는 하위 폴더를 포함한 챕터 YAML 수(`config/base/launcher 제외`)를 기록합니다.
- `games[].seo`는 `config.yaml.seo`(+ `launcher.yaml.summary/tags` fallback)에서 생성되며, 런처/게임 페이지 메타 태그와 JSON-LD에 사용됩니다.
- `games[].legalNotices`는 `config.yaml.legalNotices`에서 생성되며, 런처가 게임별 권리 고지를 선택한 작품에만 데이터 기반으로 표시합니다.
- `pnpm build`는 manifest의 모든 게임에 대해 `dist/game-list/<gameId>/index.html`을 생성합니다. 따라서 `/game-list/<gameId>/`를 직접 연 검색 봇·공유 봇도 JavaScript 실행 전부터 게임 제목, 설명, canonical, Open Graph, Twitter Card, `VideoGame` JSON-LD를 받습니다.
- 공유 대표 이미지는 크롤러 호환성을 위해 16:9 JPEG 또는 PNG를 권장합니다. 게임 화면용 AVIF/WebP와 `seo.image`를 분리해도 됩니다.
- 루트 `seo`는 게임 제목 목록을 집계해 런처(루트 `/`) SEO 설명/키워드에 반영됩니다.
- `sitemap.xml`의 `/game-list/<gameId>/` URL 목록도 같은 prebuild 단계에서 `games[].path` 기반으로 자동 생성됩니다.

게임별 선택 메타(`public/game-list/<gameId>/launcher.yaml`, 선택):

```yaml
summary: "게임 카드와 대표 쇼케이스에 표시할 설명"
thumbnail: "assets/bg/cover.png"
tags:
  - detective
  - live2d
tagLabels: # 선택: 한국어 화면의 태그 이름
  detective: 추리
showcase:
  label: "FEATURED DEMO"
  backgroundColor: "#171b24"
  image:
    positionX: 50
    positionY: 42
    scale: 1.05
    offsetX: 0
    offsetY: 0
```

- 이 파일은 런처 전용이며 엔진 DSL(`config/base/chapter`) 파서와 분리됩니다.
- `thumbnail`은 상대 경로일 때 `/game-list/<gameId>/...`로 정규화됩니다.
- `launcher.yaml.thumbnail`이 없고 `config.yaml.startScreen.image`가 있으면, manifest 생성 시 해당 이미지를 쇼케이스/게임 카드 기본 썸네일로 사용합니다.
- `showcase`는 게임 ID나 태그에 의존하지 않고 캐러셀 문구와 썸네일 구도를 선언합니다. 위치는 `0..100`, 배율은 `0.5..2`, 오프셋은 `-50..50` 범위로 정규화됩니다.

## 게임별 법적 고지

`config.yaml`의 선택 필드 `legalNotices`는 제3자 소프트웨어, 캐릭터, 샘플 모델, 글꼴 등 게임별 출처와 이용 조건을 플레이어에게 공개합니다. 엔진은 게임 ID나 태그를 검사하지 않고 같은 렌더러를 사용하므로 URL 게임과 ZIP 게임 모두 동일하게 동작합니다.

```yaml
legalNotices:
  - id: third-party-character
    title: "제3자 캐릭터 고지"
    copyright: "© Example Rights Holder"
    text: "이 게임에서 사용하는 제3자 캐릭터의 출처와 이용 조건을 설명합니다."
    links:
      - label: "공식 이용 조건"
        href: "https://example.com/license"
```

- `id`, `title`, `text`는 필수이고 `copyright`, `links`는 선택입니다. `id`는 게임 안에서 고유해야 합니다.
- 링크는 안전한 `http` 또는 `https` URL만 허용합니다. 게임당 고지는 최대 12개, 고지당 링크는 최대 8개입니다.
- 고지는 런처 대표 슬라이드와 카드 배지, 시작 게이트, 게임 시스템 탭, 엔딩 크레딧에 표시됩니다.
- 고지 문구는 이용 허락을 새로 만들지 않습니다. 실제 라이선스/권리 조건을 확인하고 필요한 계약·허락을 별도로 받아야 합니다.
- 저장소 전체 고지는 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), Live2D 관련 원문 사본은 `assets/licenses/live2d/`, SUITE OFL 전문은 `assets/licenses/fonts/LICENSE`에 있습니다.

## Public 최소화 정책

- URL 실행 호환을 위해 `public/game-list/**`는 배포 공개 경로로 유지합니다.
- `public` 루트 허용 파일은 `favicon.svg`, `robots.txt`, `sitemap.xml`입니다.
- 위 경로를 제외한 파일이 `public`에 추가되면 `pnpm run check:public`에서 빌드를 실패시킵니다.
- `manifest.webmanifest`, `sw.js`, `icons/*.png`, `game-list/<id>/offline.json`은 빌드할 때 `scripts/pwa.mjs`가 `dist`에 직접 만듭니다. `public`에 두지 않습니다.
- 게임 외 원본/문서/라이선스/아카이브 파일은 저장소 루트 `assets/`로 관리합니다.

## YAML V3 구조 (필수)

### 1) 루트 `config.yaml` (필수)

```yaml
title: "게임 제목"
author:
  name: "작성자"
  contacts:
    - "Email: writer@example.com"
version: "1.0"
seo:
  description: "검색/공유용 게임 설명"
  keywords:
    - 추리
    - 비주얼노벨
  image: assets/bg/cover.png
  imageAlt: "대표 이미지 설명"
textSpeed: 38 # 초당 글자 수(CPS), 숫자가 클수록 빠름
clickToInstant: true
ui:
  template: cinematic-noir # cinematic-noir | neon-grid | paper-stage
startScreen:
  enabled: true
  image: assets/bg/title.png
  imagePosition: "50% 50%"
  mobileImagePosition: "72% 50%"
  music: assets/music/intro.mp3
  showTitle: true
  titleColor: "#ffe0a3"
  startButtonText: 시작하기
  buttonPosition: auto
  eyebrow: "비가 멎기 전에, 진실을 찾아라"
  subtitle: "모든 증언에는 빈틈이 있다. 당신은 무엇을 믿을 것인가."
  scene:
    layout: split # split | centered
    motion: drift # none | drift | push
    duration: 24000 # 카메라 편도 이동 시간(ms), 왕복 반복
    parallax: 12 # 마우스에 반응하는 깊이 이동(px)
    particles: rain # none | dust | embers | rain | snow | fireflies
    intensity: 0.65
    fog: true
    light: lightning # none | breathe | lightning
    accent: "#a4c6e8"
    # video: assets/video/title.webm # 무음 반복, image는 미재생/실패 시 대체 배경
    layers:
      - image: assets/char/detective.webp
        x: 74
        y: 65
        width: 60
        height: 110
        depth: 1.5
        motion: sway # none | float | sway
        mobile: { x: 72, y: 86, width: 140, height: 95 }
    transition: { type: curtain, duration: 1200 } # fade | iris | curtain
endingScreen:
  image: assets/bg/ending.png
endings:
  true_end:
    title: "TRUE END"
  bad_end:
    title: "BAD END"
endingRules:
  - when:
      var: score
      op: gte
      value: 3
    ending: true_end
defaultEnding: bad_end
```

### 2) 폴더 `base.yaml` (선택, 계층 병합)

```yaml
assets:
  backgrounds:
    hall: assets/bg/hall.png
  characters:
    detective:
      base: assets/char/detective/base.webp
      placement: prompt-top # 반신형 원화를 프롬프트 상단에 정렬
      calibration: { scale: 1.04, y: -1 }
      emotions:
        serious: assets/char/detective/serious.webp
  music:
    mystery: assets/music/mystery.wav
  sfx:
    door: assets/sfx/door.wav
state:
  score: 0
  suspect: ""
inventory:
  clue_note:
    name: "현장 메모"
    description: "탐문 중 확인한 단서를 정리한 메모다."
    image: assets/bg/case_board.avif
    category: "수사자료"
    order: 10
```

`assets.characters.<id>.placement`는 게임 전체 설정이 아니라 **각 인물 에셋의 기준선**입니다. 생략하거나 `stage-bottom`이면 전신형 인물을 무대 하단에 맞추고, `prompt-top`은 반신형 인물을 대사/선택 프롬프트 상단 기준선에 맞춥니다. Character placement is declared per character asset, not as a game-wide setting.

### 3) 챕터 YAML (`1.yaml`, `routes/a/1.yaml` 등)

```yaml
assets: # 선택
  characters:
    guest:
      base: assets/char/guest/base.png

script:
  - scene: intro

scenes:
  intro:
    actions:
      - bg: hall
      - camera: wide
      - char:
          id: detective
          position: center
      - say:
          char: detective
          camera: medium
          text: "시작"
```

## V3 계약 요약

- `config.yaml`은 게임 루트에 **필수**입니다.
- `config.yaml` 전용 필드:
  - `title`, `author`, `version`, `seo`
  - `textSpeed`, `clickToInstant` (`autoSave`는 선택이며 무시됨)
  - `ui` (`template`: `cinematic-noir` | `neon-grid` | `paper-stage`)
  - `startScreen` (`enabled`, `image`, `imagePosition`, `mobileImagePosition`, `music`, `showTitle`, `titleColor`, `eyebrow`, `subtitle`, `scene`, `startButtonText`, `buttonPosition`)
  - `endingScreen` (`image`)
  - `endings`, `endingRules`, `defaultEnding`
- `seo` 하위 필드:
  - `description` (string)
  - `keywords` (string[])
  - `image` (string, 상대 경로/절대 URL)
  - `imageAlt` (string)
- `base.yaml` 허용 필드: `assets`, `state`, `inventory`
- 챕터 YAML 허용 필드:
  - 필수: `script`, `scenes`
  - 선택: `assets`, `state`, `inventory`
- `meta/settings` 레거시 포맷은 지원하지 않습니다.

## 병합 규칙

레이어 순서:
- `config.yaml`
- 루트 `base.yaml`
- 하위 폴더 `base.yaml` (상위 -> 하위)
- 챕터 YAML

우선순위:
- 자식 우선
- `assets`는 카테고리 키 단위 병합
- `state`는 키 단위 병합, 동일 키 타입 충돌 시 에러
- `inventory`는 아이템 키 단위 병합(자식 레이어가 같은 키를 덮어씀)
- 작성 DSL은 `state` 평면 맵을 사용하며, 런타임 내부에서는 `state.defaults`로 정규화됩니다.
- 작성 DSL은 `inventory` 평면 맵을 사용하며, 런타임 내부에서는 `inventory.defaults`로 정규화됩니다.
- `script/scenes`는 챕터 YAML만 사용
- `endings/endingRules/defaultEnding`은 `config.yaml`만 사용
- `ui.template`은 `config.yaml`만 사용하며, 미지정 시 `cinematic-noir`가 기본값으로 적용됩니다.
- `startScreen`은 객체를 선언하면 기본적으로 활성화되며(`enabled` 기본 `true`), 필드를 생략하면 `showTitle=true`, `startButtonText=시작하기`, `buttonPosition=auto`가 적용됩니다.
- 타이틀 이미지 자체에 게임명이 포함되어 있으면 `showTitle: false`로 엔진 제목 오버레이를 숨길 수 있습니다. SEO 제목과 접근 가능한 문서 제목은 그대로 유지됩니다.
- `startScreen.titleColor`에는 `#ffe0a3`, `rgb(...)`, `oklch(...)` 같은 CSS 색상을 지정할 수 있습니다. 미지정 시 선택한 `ui.template`의 기본 제목색을 사용합니다.
- `startScreen.imagePosition`은 시작 이미지의 데스크톱 `object-position`, `mobileImagePosition`은 768px 이하 화면의 초점입니다. 모바일 값을 생략하면 데스크톱 값을 그대로 사용합니다.
- `startScreen.music`은 시작 게이트에서만 반복 재생되며, 게임 시작/이어하기 전환 동안 페이드아웃합니다.
- 서로 다른 로컬 오디오 `music` 액션은 약 420ms 동안 크로스페이드됩니다. 같은 곡을 다시 지정하면 재시작하지 않으며, BGM 끄기와 초기화면 이동은 즉시 정지합니다.
- 대사나 동작이 나올 때 효과음을 함께 재생하려면 `say.sound`에 `assets.sfx`의 ID를 씁니다. 조건을 충족해 실제로 표시된 줄에서 한 번만 재생합니다.
- `endingScreen.image`를 지정하면 엔딩 크레딧 오버레이의 배경 이미지를 교체합니다.

## UI 템플릿 (`config.yaml.ui.template`)

- 게임 플레이 UI(챕터 로딩, 다이얼로그, HOLD TO SKIP, `choice/input`, 엔딩 크레딧)와 시작 게이트 타이틀/버튼은 전역 템플릿 1개로 스타일링됩니다.
- 허용 값:
  - `cinematic-noir`: 저채도 다크 + 골드 포인트
  - `neon-grid`: 네온 HUD 톤 + 고대비 포커스
  - `paper-stage`: 따뜻한 페이퍼/잉크 톤
- `ui`를 생략하면 기본 템플릿 `cinematic-noir`를 사용합니다.
- 시작 게이트에서는 `시작하기` 버튼과 URL 게임의 `이어하기` 버튼이 동일 템플릿 토큰으로 함께 스타일링됩니다.

## 경로 규칙

- `/...`: 게임 루트 기준
- `root:/...`: 같은 배포의 `public` 루트 기준. 여러 게임이 공유하는 에셋에 사용
- `./...`, `../...`: 선언 YAML 파일 위치 기준
- `assets/...` 같은 bare 경로: 선언 YAML 파일 위치 기준
- 내부적으로 asset/video 경로는 게임 루트 기준 canonical key로 정규화됩니다.

## 지원 액션

- `bg`
- `sticker`
- `clearSticker`
- `music`
- `sound`
- `char`
- `say`
  - 이름을 알기 전의 대사는 `speakerName: "낯선 여자"`처럼 이름표를 지정합니다. 자기소개 다음 대사부터 생략하면 캐릭터 이름을 표시합니다.
- `wait`
- `effect`
- `goto`
- `video`
- `input`
- `set`
- `add`
- `get`
- `use`
- `choice`
- `branch`
- `ending`
- `gameOver`

## 저장과 불러오기

- 진행 데이터는 URL 게임 ID 또는 ZIP 파일명/크기로 분리한 `localStorage`에 저장합니다. 자동 저장은 항상 켜져 있으며 장면을 넘길 때마다 갱신됩니다. `config.yaml`의 `autoSave`와 예전 플레이어 토글 값은 읽기만 하고 무시합니다.
- `이어하기`는 자동·수동 1–3·챕터 저장 가운데 가장 최근 것을 엽니다. 시작 화면과 게임 목록의 `이어서` 표시도 같은 규칙을 따릅니다. 게임오버가 나면 자동 저장이 원인 선택 직전을 가리키므로 `이어하기`로 죽은 자리에 다시 떨어지지 않습니다.
- 선택을 확정할 때는 일반 자동저장과 별도로 선택 키별 `:choice-recovery-trail`을 기록합니다. 여러 장면·챕터가 지난 뒤에도 `gameOver.recoverToChoice`로 죽음의 원인이 된 선택을 찾아가며, 불러오기나 지도 이동 뒤에도 복원 지점 이전 기록은 남습니다.
- 시스템 탭은 자동 저장 불러오기, 수동 저장 3칸(장 제목·마지막 대사·상대 시각 표시, 덮어쓰기·지우기 전 확인), 챕터 처음으로 돌아가기, JSON 백업 내보내기/가져오기(넣을 칸 선택)를 제공합니다.
- 작품 `version`이 다른 저장은 버리지 않고 `이전 버전(v1.0.0)에서 저장한 기록이에요.`라고 알린 뒤 `처음부터`/`그래도 이어하기`를 고르게 합니다. 저장 위치가 사라졌으면 상태를 유지한 채 그 장의 처음에서 이어 갑니다.
- 백업 파일에는 진행 상태만 포함되며 게임 YAML과 에셋은 포함되지 않습니다. 브라우저 다운로드 위치는 브라우저/운영체제 설정을 따릅니다.
- 진행 저장과 백업 envelope는 `schemaVersion: 2`를 기록합니다. 기존 `vn-engine-autosave`, 게임별 autosave, 무버전/v1 백업은 읽는 순간 v2 기본 필드를 채워 같은 슬롯에 안전하게 마이그레이션합니다. 현재 엔진보다 미래 버전인 데이터는 덮어쓰지 않고 불러오기를 거부합니다.
- 새 메타가 없는 저장도 하위 호환으로 복원하되, 현재 챕터에 선언된 상태의 타입이 달라진 값은 최신 기본값으로 안전하게 정규화합니다. 다른 챕터에서 다시 쓸 상태/아이템은 현재 챕터에 잠시 선언되지 않아도 보존합니다.

## `gameOver` 액션

`gameOver`는 엔딩 수집과 별개의 실패 상태입니다. 액션으로 직접 실행하거나 선택지 옵션에 선언할 수 있습니다.

```yaml
- choice:
    key: cut_the_wire
    prompt: "어느 전선을 자를까?"
    options:
      - text: "파란 전선"
        goto: escaped
      - text: "붉은 전선"
        gameOver:
          title: "GAME OVER"
          message: "경보가 울렸다. 저장한 시점에서 다시 시도하자."
          recoverToChoice: cut_the_wire
```

게임오버 화면은 복구 메타에 실제 선택 문구가 있으면 `결과를 만든 선택` 카드로 먼저 보여 주고, 별도 선택 복구점을 우선 쓰는 `죽음의 원인 선택으로`, `수동 저장으로`, `챕터 처음으로`, 백업 파일 불러오기를 제공합니다. `recoverToChoice`에는 되돌아갈 `choice.key`를 적습니다. 지정한 키의 체크포인트가 없으면 최근 선택으로 안전하게 대체합니다. 복귀 뒤 실패를 만든 항목은 저채도 회색 카드와 `원인 선택 · GAME OVER` 배지로 표시하며, 비활성화하지 않아 다시 고를 수 있습니다. 가능한 경우 키보드 포커스는 아직 고르지 않은 다른 항목에서 시작합니다. 같은 옵션에 `goto`와 `gameOver`를 동시에 선언할 수 없습니다.

선택지가 `goto`로 별도 후일담 scene에 들어간 뒤 독립 `gameOver` 액션에 도달해도, 선택 복구점은 실패 scene이 아니라 그 분기를 시작한 선택지를 유지합니다. 이 복구점은 일반 자동저장과 분리되어 긴 실패 장면 중 페이지를 새로고침해도 덮어쓰이지 않습니다.

## 화면 이펙트

문자열 `effect` 액션은 기존과 같이 이름에 대응하는 짧은 전체 화면 연출을 실행하고 바로 다음 액션으로 진행합니다.

```yaml
- effect: impact
```

| 이름 | 지속시간 | 화면 반응 | 권장 용도 |
| --- | ---: | --- | --- |
| `shake` | 280ms | 화면 흔들림 | 충돌, 비명, 강한 반박 |
| `flash` | 350ms | 흰색 섬광 | 번개, 컷 전환, 순간 충격 |
| `zoom` | 420ms | 짧은 확대 | 단서 발견, 시선 집중 |
| `blur` | 420ms | 배경·인물·대사 흐림 | 혼란, 기억 전환 |
| `darken` | 500ms | 검은 오버레이 | 불안, 장면의 온도 전환 |
| `pulse` | 500ms | 밝기 맥동 | 결심, 장면 마침표 |
| `tilt` | 320ms | 화면 기울기 | 오답, 불안정한 판단 |
| `impact` | 460ms | 확대 충격 + 중심 버스트 | 트레일러 타격점 |
| `glitch` | 520ms | RGB/스캔라인 흔들림 | 신호 오류, 디지털 교란 |
| `speedlines` | 680ms | 중심 방사형 속도선 | 추격, 급가속 |
| `alarm` | 760ms | 적색 경보 맥동 | 제한시간, 위험 경고 |
| `focus` | 620ms | 중심을 남기는 비네트 | 추리 대상, 단서 조준 |
| `moonveil` | 900ms | 차가운 달빛 비네트 | 야간 궁중, 고요한 결단 |
| `embers` | 1100ms | 위로 흩어지는 불씨 | 화재, 연회 등불, 무너지는 기록 |
| `crown` | 1200ms | 금빛 방사광과 비네트 | 즉위, 맹세, 최종 결단 |
| `eclipse` | 1400ms | 해가 잠기며 화면 광량 감소 | 일식, 예언, 시대 전환 |
| `starfall` | 1200ms | 대각선으로 스치는 유성광 | 유성, 불화살, 급변하는 밤 |
| `inkstamp` | 720ms | 붉은 인주 원형이 찍히는 충격 | 왕명, 판결, 기록 확정 |

- 알 수 없는 CSS-safe 이름(`영문자로 시작, 영문/숫자/_/-`)은 상태 클래스만 약 `350ms` 적용되므로 게임별 CSS 확장도 가능합니다.
- `effect`는 대기 액션이 아니며 연속 선언하면 뒤 이펙트가 앞 이펙트를 교체합니다. 순서대로 보여 주려면 사이에 짧은 `wait`를 둡니다.
- 연출 자체가 끝나기 전에 다음 대사나 선택을 열고 싶지 않다면 옵션형 `effect`의 `wait: true`를 사용합니다. 이때 해당 프리셋의 실제 지속시간 동안 진행 입력을 잠그고, 같은 효과를 연속 선언해도 각 재생 사이에 한 렌더 프레임을 보장합니다.
- 전체 화면 변형은 문서 루트가 아니라 `.app` 내부의 클리핑된 `.effect-viewport`에만 적용됩니다. `shake/zoom/tilt/impact`가 뷰포트 밖의 스크롤 영역을 만들지 않으며, CASE FILE·긴 선택지·대사창의 내부 스크롤은 영향을 받지 않습니다.
- `prefers-reduced-motion` 환경에서는 비필수 움직임을 제거합니다.
- 시스템 탭의 `화면 효과`는 `풍부하게/부드럽게/최소화`를 제공합니다. 기본 모드는 기존 프리셋 위에 짧은 중심 광량·비네트 envelope를 더하고, 부드러운 모드는 흔들림·흐림과 오버레이 광량을 낮추며, 최소화는 공간 변형을 밝기 cue로 대체합니다. `effect.wait`의 작성 시간은 플레이어 설정과 무관하게 유지되어 게임 흐름은 달라지지 않습니다.

```yaml
- effect: flash
- wait: 140
- effect: darken
- wait: 180
- effect: shake
```

```yaml
- effect:
    name: impact
    wait: true
- say:
    text: "충격이 가라앉은 뒤에만 이 대사가 열린다."
```

## `sticker.inputLockMs` (입력 잠금)

`sticker` 액션에 `inputLockMs`를 주면, 스티커를 띄운 뒤 지정한 시간(ms) 동안 입력/선택 제출이 잠깁니다.

```yaml
- sticker:
    id: item_popup
    image: item_tea_residue_report
    width: 22
    y: 30
    inputLockMs: 500
```

동작:
- `inputLockMs` 동안 `input` 제출과 `choice` 선택이 비활성화됩니다.
- 잠금 시간이 끝나면 다음 액션으로 자동 진행됩니다.

참고:
- `sticker.enter.duration`, `clearSticker.leave.duration` 사용자 지정은 제거되었습니다.
- 스티커 이펙트 시간은 엔진 기본값(enter `280ms`, leave `220ms`)을 사용하며, `effect/easing/delay`만 지정할 수 있습니다.

## `inventory` + `get/use` 아이템 흐름

`state`와 분리된 아이템 가방 상태를 `inventory`로 선언하고, 액션으로 획득/사용할 수 있습니다.

```yaml
inventory:
  clue_note:
    name: "현장 메모"
    description: "탐문 중 확인한 단서를 정리한 메모다."
    image: assets/bg/case_board.avif

scenes:
  intro:
    actions:
      - branch:
          cases:
            - when:
                var: clue_note
                op: eq
                value: true
              goto: already_has_note
          default: get_note
  get_note:
    actions:
      - get: clue_note
      - say:
          text: "현장 메모를 챙겼다."
      - goto: next_scene
  already_has_note:
    actions:
      - say:
          text: "현장 메모는 이미 확보했다."
      - goto: next_scene
  next_scene:
    actions:
      - use: clue_note
```

동작:
- `get: <itemId>`: 해당 아이템을 가방에 추가(`true`)
- `use: <itemId>`: 해당 아이템을 사용 처리(`false`)
- `when.var`는 `state` 변수뿐 아니라 `inventory` 아이템 키도 직접 참조할 수 있습니다.
- 인벤토리 기본 소지값은 항상 `false`(미획득)이며, `get/use`로만 변경됩니다.
- `inventory.<item>.category`(선택): 인벤토리 카테고리 필터 기준값입니다. 미지정 시 UI에서 `기타`로 처리합니다.
- `inventory.<item>.order`(선택): 정렬 기준 우선순위(낮을수록 먼저)입니다. 미지정 시 `9999`로 처리합니다.

## 장면 카메라와 캐릭터 원본 정렬

`calibration`은 원본 에셋의 크기와 여백 차이만 정리합니다. 전신·상반신·클로즈업은 캐릭터마다 확대하지 않고, 현재 보이는 인물이 들어 있는 하나의 무대 카메라로 연출합니다.

```yaml
assets:
  characters:
    heroine:
      base: assets/char/heroine.webp
      placement: stage-bottom # 생략 시 기본값
      facing: left # 원본이 바라보는 방향: left | right | front
      calibration: { scale: 1.06, x: 0, y: -2, spacing: 0.98 }
    king:
      base: assets/char/king.webp
      placement: prompt-top # 반신형 원화의 프롬프트 상단 기준선
      facing: right
      calibration: { scale: 1 }

scenes:
  audience:
    actions:
      - camera: wide
      - char: { id: heroine, position: left, enter: popIn }
      - char:
          id: king
          position: right
          enter:
            effect: slideLeft
            layout: push
            duration: 520
            easing: cubic-bezier(0.2, 0.72, 0.24, 1)
            delay: 80
      - say:
          char: heroine
          camera: medium
          text: "전하께 드릴 말씀이 있습니다."
      - camera:
          shot: reaction
          target: king
          transition: pan
          duration: 460
      - choice:
          char: heroine
          camera: close
          prompt: "왕이 잔을 든다. 지금 막을까?"
          options:
            - { text: "대신 마신다", goto: drink }
            - { text: "상을 엎는다", goto: stop }
```

- `camera`는 독립 액션과 `say/choice/input.camera`에서 모두 사용할 수 있습니다. `wide | medium | close | reaction` 문자열 축약과 객체형을 지원합니다.
- `wide`는 전신 그룹 숏, `medium`은 보이는 인물을 함께 확대하는 상반신 그룹 숏, 축약형 `camera: close`는 현재 `with` 구성을 유지한 그룹 클로즈업, `reaction`은 지정한 듣는 인물의 반응 숏입니다.
자동 배치는 장면 설정이며 `char.enter.layout`의 입장 전환 설정과 별개입니다. 생략한 `char.position`은 같은 인물의 기존 슬롯 또는 첫 빈 슬롯을 사용합니다. 세 슬롯이 모두 등록된 상태에서 새 인물을 추가할 때는 교체할 위치를 명시합니다.

```yaml
scenes:
  conversation: # layout: auto가 기본
    actions:
      - char: { id: heroine }
      - char: { id: king, position: auto }
      - say: { char: heroine, with: [king], text: "둘이 이야기하지요." }
      - say: { char: heroine, with: [], text: "생각할 시간이 필요해." } # 중앙으로 이동
  doorway:
    layout: fixed
    actions:
      - char: { id: heroine, position: left }
      - say: { char: heroine, with: [], text: "문을 비워 두어라." } # 왼쪽 유지
```

- 객체형 `target`은 `group | speaker | 캐릭터ID`, `transition`은 `cut | push | pan`, `duration`은 `0..3000ms`입니다. 생략 시 숏에 맞는 대상과 `0/520/380ms` 기본 전환을 사용합니다. 명시적 대상이 있는 `close`는 기본 `pan`, 축약형 `close`는 수평 구도를 유지한 `push`를 사용합니다.
- `close` 자체는 주변 인물을 숨기거나 다시 등장시키지 않습니다. 캐릭터 퇴장은 실제로 다음 장면의 `with` 목록에서 제외됐을 때만 발생합니다.
- 엔진의 최초 구도는 `medium`입니다. 명시한 카메라 쇼트와 대상은 다음 카메라 지시까지 유지되며, 화자 변경이나 화자 없는 내레이션만으로 확대가 풀리거나 다른 인물에게 팬하지 않습니다. 대상이 실제로 숨거나 퇴장하면 수평 팬만 그룹 중앙으로 돌아오고 쇼트 배율은 유지합니다. 대화 구도로 돌아가려는 지점에 `camera: medium`을 명시합니다.
- 배경이 바뀌는 지점에는 `camera: wide`, 본론 대화에는 `camera: medium`, 감정의 결정적 순간에만 `camera: close`를 권장합니다. 같은 카메라를 반복 선언해도 화면이 다시 마운트되지 않습니다.
- `char.enter`는 새 인물이 처음 보이거나 `with`에서 빠졌다 다시 보일 때의 등장 연출입니다. 문자열 단축형 또는 `{ effect, layout, duration, easing, delay }` 객체를 사용합니다.
- `effect`는 `none | fadeIn | wipeLeft | scaleIn | popIn | slideUp | slideDown | slideLeft | slideRight | wipeCenterX | wipeCenterY | blurIn | rotateIn`입니다. 생략 시 `fadeIn(360ms)`입니다.
- `layout: push`는 계속 보이는 기존 인물이 새 앙상블 자리까지 함께 이동하게 하고, `layout: cut`은 기존 인물의 새 자리를 즉시 확정합니다. `none` 단축형은 기본적으로 `cut`, 나머지 효과는 하위 호환을 위해 `push`가 기본입니다.
- `duration`은 `0..3000ms`, `delay`는 `0..5000ms`, `easing`은 CSS easing 문자열입니다. `layout: push`에서는 세 값이 새 인물 효과와 기존 배우의 자리 이동에 함께 적용됩니다. 등장 지시는 다음 감정 교체에도 보존되며, 같은 ID의 표정만 바뀔 때는 다시 실행되지 않습니다. OS 모션 감소 설정에서는 효과와 자리 이동을 생략합니다.
- 같은 캐릭터 슬롯·화자 순서·`with` 노출 집합·카메라 상태를 연속 대사가 다시 선언하면 스토어는 동일 상태를 그대로 재사용합니다. 표정·구도·대상이 실제로 바뀌지 않은 대사 때문에 캐릭터 진입이나 카메라 전환이 재시작되지 않습니다.
- 배경·카메라·캐릭터 합성 레이어는 실제 값이 바뀌는 전환 시간에만 `will-change`로 승격되고 종료 직후 해제됩니다. 정지 화면에서 전체 무대 레이어를 계속 GPU 메모리에 붙잡지 않으면서도 전환 시작 프레임은 합성 경로로 준비합니다.
- 타이핑이나 화자·표정 변경만으로 배우의 좌우 배치를 다시 잡지 않습니다. 실제 노출 인원이 달라지면 `auto` 구도를 갱신하고, `fixed` 장면은 작성 슬롯을 유지합니다. 같은 배우는 DOM을 유지하며 좌표만 보간합니다.
- `calibration.scale`은 `0.5..2`, `x/y`는 `-30..30`이며, 쇼트 확대와 별도로 원본의 발·눈높이 차이만 보정합니다. 보정 확대는 원본 캔버스의 위가 아니라 무대 바닥을 원점으로 삼으므로 체형과 캔버스 비율이 달라도 발이 뜨거나 아래로 밀리지 않습니다. `spacing`(`0.75..1.25`)은 PC·모바일 자동 구도에서 해당 에셋의 실루엣 폭에 맞춰 중앙 간격을 조절하며, 카메라 팬에도 같은 값을 적용합니다. 기본값은 모두 `1`입니다.
- `facing`은 원본 이미지가 바라보는 방향(`left`, `right`, `front`)입니다. 좌우 대화 구도에서는 화면 안쪽을 보도록 자동 반전하고, 혼자 중앙에 나온 컷은 원본 시선을 유지합니다. 생략하거나 `front`이면 반전하지 않습니다.
- `defaultFraming/framings`는 원화의 보여 줄 범위를 정하고 `camera`는 무대 쇼트를 정합니다. 정적 원화의 `framings.<name>.cropBottom`(`0..0.65`)은 아래쪽을 잘라 얼굴을 크게 보여 주며, `char/say/choice/input.framing`으로 전신·상반신 프리셋을 전환할 수 있습니다. 원본 이미지와 배우 DOM은 재사용합니다.

## 대사 속도 체계

- `config.yaml.textSpeed`와 `<speed=...>` 값의 단위는 초당 출력 글자 수(CPS)입니다. `32`는 감정·문장부호 보정 전 기준으로 한글 음절 약 32개를 1초에 출력한다는 뜻입니다.
- 숫자가 클수록 빠르고 작을수록 느립니다. 일반 대사는 `22~38`, 짧은 외침은 `40~60`, 망설임은 `16~22` 정도를 출발점으로 권장합니다.
- 엔진은 UTF-16 코드 단위가 아니라 grapheme 단위로 출력하므로 한글 음절, 결합 문자, 이모지가 중간에서 쪼개지지 않습니다.
- 실제 글자 지연은 대략 `1000 / (CPS × delivery 배율 × 감정 흔들림)`이며 16~900ms로 제한됩니다. 공백은 일반 글자의 62% 시간만 사용합니다.
- 글자 공개 시점은 화면 페인트 프레임에 맞춥니다. 긴 메인 스레드 작업 뒤 여러 글자의 예정 시각이 지났다면 최신 단계까지 한 번에 따라잡아, 카메라 전환 도중 타이머 콜백과 전체 앱 렌더가 연속으로 끼어드는 일을 줄입니다.
- 쉼표·마침표·말줄임표·줄바꿈 뒤에는 `delivery`별 추가 호흡이 붙습니다. 따라서 같은 CPS라도 감정 프로필과 문장부호에 따라 실제 완성 시간은 달라집니다.
- `<speed>` 구간은 전역 `textSpeed`를 덮어쓰지만 `delivery` 배율·호흡은 그대로 적용됩니다.

## `say.delivery` 감정형 타이핑

`say.delivery`는 대사의 타이핑 리듬과 마지막 입력 글자의 시각 반응을 지정합니다.

```yaml
- say:
    char: 레이코.nervous
    delivery: whisper
    text: "그걸... 어디서 확인했죠?"
```

| 값 | 속도 배율 | 쉼표 | 문장 끝 | 말줄임표 | 성격 |
| --- | ---: | ---: | ---: | ---: | --- |
| `neutral` | 1.00× | 80ms | 150ms | 280ms | 기본 호흡 |
| `calm` | 0.90× | 110ms | 190ms | 330ms | 여유 있고 정돈됨 |
| `nervous` | 1.02× | 115ms | 210ms | 480ms | 글자 간격이 크게 흔들림 |
| `angry` | 1.20× | 55ms | 105ms | 210ms | 빠르고 강함 |
| `whisper` | 0.76× | 125ms | 220ms | 420ms | 낮고 조심스러움 |
| `shout` | 1.34× | 40ms | 80ms | 170ms | 가장 빠르고 강한 반응 |
| `sad` | 0.70× | 145ms | 260ms | 560ms | 가장 느리고 긴 여운 |
| `deduction` | 0.94× | 105ms | 205ms | 360ms | 흔들림 없는 추리 호흡 |

동작:
- `assets.characters.<id>.defaultDelivery`로 인물의 평상시 말하기 리듬을 선언할 수 있습니다.
- `delivery`를 생략하면 `say.char`의 표정 또는 현재 화면에 표시된 화자의 표정에서 먼저 자동 추론하고, 표정 연결이 없으면 화자의 `defaultDelivery`를 사용합니다.
- 자동 연결 예: `serious/think -> deduction`, `angry -> angry`, `nervous/worried/scared -> nervous`, `surprised -> shout`.
- 우선순위는 `say.delivery` -> 표정 자동 추론 -> 캐릭터 `defaultDelivery` -> `neutral`입니다. 명시한 `delivery`는 인물 없는 내레이션에도 사용할 수 있습니다.
- 감정별 기본 속도, 속도 흔들림, 쉼표·마침표·말줄임표 뒤의 정지가 함께 적용됩니다.
- 마지막 입력 글자의 색·잔광은 UI 템플릿을 따릅니다. `paper-stage`의 `angry/shout/sad/deduction`은 붉은 인주·먹 번짐·금갈색 잉크를 사용하고, 기본 시네마틱은 호박색·불꽃색, `neon-grid`는 청록·자홍 계열 발광을 사용합니다.
- `<speed=...>`와 함께 사용하면 인라인 속도를 기준으로 감정 프로필을 추가 적용합니다.
- `prefers-reduced-motion` 환경에서는 글자 애니메이션을 제거하되 타이핑 호흡은 유지합니다.

## `say.channel` 대사 표시 채널

`say.channel`은 같은 문장을 인물 대사, 서술, 기록, 시스템 안내 중 어떤 화면 언어로 보여 줄지 지정합니다.

```yaml
- say:
    channel: record
    text: "왕실 기록에는 그날의 결정이 한 줄로 남았다."
- say:
    channel: system
    text: "새로운 증언을 확보했습니다."
```

| 값 | 용도 | 기본 표시 |
| --- | --- | --- |
| `dialogue` | 인물 대사 | 화자명과 일반 대화창 |
| `narration` | 시간·장소·관찰 서술 | 라벨 없는 전용 서술창 |
| `record` | 문서·역사·판결 기록 | 인주색 기록 표식과 기록창 |
| `system` | 선택 결과·게임 안내 | 시스템 표식과 강조선 |
| `thought` | 짧은 속마음·의문 | 고대비 어두운 표면, 속마음 표식, 발화 강조 없음 |
| `action` | 주인공의 감각·행동 | 고대비 어두운 표면, 발화 강조 없음 |

- `channel`을 생략하면 `char`가 있는 대사는 `dialogue`, 인물 없는 문장은 `narration`으로 처리합니다.
- 채널은 대사의 의미와 화면 스타일만 나누며 `delivery`, `<speed>`, `wait`, `unskippable`, `autoAdvance`와 함께 사용할 수 있습니다.
- 스토리 기록에도 채널이 보존되어 화자가 없는 문장을 `서술/기록/시스템`으로 구분합니다.
- `narration`은 대화창 위의 중복 `서술` 라벨을 표시하지 않습니다. `narration/record/system` 비대화 채널은 장면 밝기를 추정해 글자색을 바꾸는 대신 템플릿별 고대비 전용 배경을 사용하며, `paper-stage`에서는 모두 불투명한 종이색 바탕으로 렌더링합니다.

## 주인공 시점과 화면 조사

주인공이 직접 움직여야 하는 순간에는 행동 버튼을 지정합니다. 일반 클릭은 글을 완성하고, 완료된 버튼을 누르면 다음 액션으로 진행합니다. AUTO도 기다리며 작성자 `autoAdvance`와의 혼용은 허용하지 않습니다.

```yaml
- say:
    channel: thought
    with: []
    camera: wide
    text: "아까와 다른 발소리다. 누구지?"
    continueLabel: "문틈에 귀를 댄다"
- choice:
    presentation: explore
    prompt: "소리가 멎었다. 어디를 볼까?"
    with: []
    options:
      - text: "문고리"
        at: { x: 27, y: 55 }
        goto: inspect_door
      - text: "창 아래"
        at: { x: 73, y: 55 }
        goto: inspect_window
```

좌표는 HUD·대화창을 제외한 조사 영역의 0~100%이며, `at` 없는 옵션은 하단 행동으로 표시합니다. 관찰 뒤 `set`과 `when`으로 다음 추론을 열 수 있습니다. [제작·마이그레이션 규칙](docs/DEVELOPMENT_GUIDE.ko.md#주인공-시점과-직접-행동-2026-09-10)과 [샘플](sample.yaml)의 `immersive_entry`를 참고하세요.

- `choice.investigation: { width: 1600, height: 900 }`을 쓰면 `at`은 배경 원본을 기준으로 한 비율 좌표가 됩니다. 그림의 번호를 눌러 조사하고 대화창에서 번호별 이름을 읽을 수 있습니다. 확인한 곳은 완료 상태로 남습니다.
- `choice.evidence: clue_note`는 플레이어가 가진 단서의 설명을 선택지 위에서 펼쳐 봅니다. `music: null`은 재생 중인 배경 음악을 멈춥니다.

## `say.when` 조건부 대사

`say.when`을 선언하면 현재 상태나 인벤토리가 조건을 만족할 때만 해당 대사를 재생합니다. 앞서 확보한 단서, 관계, 정책에 따라 같은 장면의 회상과 반응을 다르게 만들 때 사용합니다.

```yaml
- say:
    when: { var: clue_note, op: eq, value: true }
    char: 탐정.think
    text: "아까 찾은 메모와 이 시간이 맞아."
```

- 조건 문법은 `branch.cases[].when`, `choice.options[].when`과 동일하며 `eq/ne/gt/gte/lt/lte/in`, `all/any/not`과 상태·인벤토리 조회를 지원합니다.
- 조건이 거짓이면 대사창을 열거나 입력을 기다리지 않고 다음 액션으로 넘어갑니다. 해당 문장은 스토리 기록에 남지 않으며 화자·카메라·표정 같은 화면 상태도 바꾸지 않습니다.
- 저장 위치의 화면 상태를 복원할 때도 같은 조건을 다시 평가하므로, 실제로 보지 않은 조건부 대사가 복원 화면에 섞이지 않습니다.
- 선언되지 않은 상태나 인벤토리 ID를 참조하면 실행 전에 파싱 오류로 중단합니다.

## `say` 인라인 속도 태그 (`<speed=...>`)

`say.text` 안에서 여러 속도 구간을 섞어 한 문장 내부 템포를 조절할 수 있습니다.

```yaml
- say:
    char: 탐정.serious
    text: "<speed=26>어이...</speed> <speed=54>그건 함정이야.</speed> <speed=90>지금 당장 멈춰!</speed>"
```

동작:
- `<speed=숫자>...</speed>` 구간만 해당 속도로 타이핑됩니다.
- 같은 `say`에 여러 구간이 있으면 순서대로 각기 다른 속도가 적용됩니다.
- 태그 밖 텍스트는 `config.yaml.textSpeed` 기본값을 사용합니다.

## `say.wait` (대사 스킵 잠금)

`say` 액션에 `wait`(ms)를 지정하면, 해당 대사가 시작된 시점부터 지정 시간 동안 진행/스킵 입력이 잠깁니다.

```yaml
- say:
    char: 탐정.serious
    text: "멈춰. 지금은 섣불리 움직이면 안 돼."
    wait: 900
```

동작:
- `wait` 시간 동안 클릭/`Enter`/`Space` 진행 입력이 무시됩니다.
- 잠금이 끝나면 기존 `say` 동작처럼 다음 입력을 받을 수 있습니다.

## `say.unskippable` (타이핑 완료 전 진행 금지)

끝까지 읽혀야 하는 문장은 `unskippable: true`로 선언할 수 있습니다.

```yaml
- say:
    char: 탐정.serious
    text: "이 말만은 끝까지 들어 줘."
    unskippable: true
```

동작:
- 글자가 타이핑되는 동안 클릭/`Enter`/`Space` 입력으로 즉시 완성하거나 다음 액션으로 진행할 수 없습니다.
- 타이핑이 끝나면 잠금이 자동 해제되고, 평소처럼 다음 입력으로 진행할 수 있습니다.
- `wait`를 함께 쓰면 타이핑 완료와 지정 시간 경과 조건을 모두 만족해야 합니다.
- `autoAdvance` 시간이 먼저 끝나도 문장을 자르지 않고, 타이핑 완료 직후 자동 진행합니다.

## `say.autoAdvance` (대사 자동 진행)

`say` 액션에 `autoAdvance`(ms)를 지정하면 입력이 없어도 해당 시간이 지난 뒤 다음 액션으로 진행합니다.

```yaml
- say:
    char: 탐정.serious
    text: "남은 시간 7초."
    autoAdvance: 2000
```

동작:
- 타이핑 중이어도 설정 시간이 끝나면 문장을 완료하고 다음 액션을 실행합니다.
- `wait`와 함께 쓰면 둘 중 더 긴 시간이 지난 뒤 진행합니다.
- 플레이어가 먼저 수동 진행하면 예약된 자동 진행은 취소됩니다.

## 선택지 문구

- `choice.options[].text`는 플레이어가 고를 행동을 한눈에 알아볼 수 있게 씁니다. 행동은 ‘대문을 잠근다’, ‘봉투를 받는다’처럼 짧은 현재형으로 씁니다. 조사 대상이나 답 후보는 ‘문고리’, ‘영수증’처럼 짧은 이름으로 충분합니다.
- 같은 보기끼리 구분하는 데 필요한 대상과 조건을 남깁니다. 선택에 앞서 알아야 할 상황은 `choice.prompt`나 직전 장면에 둡니다.
- 플레이어가 조종하는 인물의 이름은 `pov`에 적습니다. `config.yaml`에서 작품 기본값을 정하고 챕터 YAML이나 `scenes.<id>.pov`에서 시점이 바뀌는 곳을 지정합니다. 정체를 숨기는 동안은 `pov: "???"`를 사용합니다. 이름은 보기 위에 표시되고, 화자를 생략한 `channel: thought`에서도 사용됩니다.
- 캐릭터의 말투, 감탄, 망설임, 속마음과 선택의 결과는 고른 뒤 이어지는 장면의 `say`나 연출로 보여 줍니다. 예를 들어 버튼에는 ‘대문을 잠근다’를 쓰고, 인물이 쌀값을 더 기다리려는 속내는 대문을 잠그는 장면에서 드러냅니다. 장면의 서술 시제는 작품에 맞춥니다.
- 배포한 작품의 보기 문구를 바꿀 때는 처음 저장에 쓰인 `text`를 같은 옵션의 `saveText`에 그대로 넣습니다. 이미 `saveText`가 있다면 그 값을 유지합니다. 같은 선택 안에서는 표시 문구와 저장값이 각각 유일해야 합니다. 문구만 바꿀 때는 장면·액션과 선택지 순서, 키, 분기, 작품 버전을 유지합니다.

```yaml
- choice:
    prompt: "대문 밖에 사람들이 모여 있다."
    options:
      - text: "곳간을 열고 쌀을 나눈다"
        goto: share_rice
      - text: "대문을 잠근다"
        saveText: "문을 닫아건다. 값은 더 오른다."
        goto: lock_gate
```

## `choice` 1회 유예(옵션별 지정)

`choice`에서 잘못 누른 선택지를 1회 유예하는 동작을 옵션별로 지정할 수 있습니다.

- `choice.forgiveOnceDefault`: 해당 choice의 옵션 기본값
- `choice.forgiveMessage`: 기본 유예 안내 문구
- `choice.options[].forgiveOnce`: 개별 옵션 override
- `choice.options[].forgiveMessage`: 개별 옵션 유예 안내 문구

```yaml
- choice:
    key: suspect_pick
    prompt: "용의자를 고르자."
    forgiveOnceDefault: true
    forgiveMessage: "이번 한 번은 넘어갈게. 다시 골라."
    options:
      - text: "아직 더 조사한다"
        forgiveOnce: false
        goto: route_select
      - text: "지금 결론으로 간다"
        goto: bad_branch
```

동작:
- 유예가 활성화된 옵션은 첫 클릭에서 `goto/set/add`를 실행하지 않고 문구만 표시합니다.
- 같은 옵션을 다시 선택하면 원래 분기(`goto/set/add`)가 실행됩니다.

## `choice` 제한시간

`choice.timeoutMs`로 선택 가능 시간을 지정하고, 만료 시 실행할 옵션을 `timeoutOptionIndex`로 고를 수 있습니다.

```yaml
- choice:
    prompt: "어느 신호를 끊을까?"
    timeoutMs: 7000
    timeoutOptionIndex: 0
    options:
      - text: "가짜 정지 신호"
        goto: control_room
      - text: "기관실 주 전원"
        goto: wrong_turn
```

동작:
- 제한시간 UI는 초 단위 값과 남은 시간을 나타내는 진행 바로 표시됩니다.
- `timeoutOptionIndex` 기본값은 첫 옵션(`0`)이며, 선언한 옵션 범위를 벗어나면 파싱 단계에서 오류로 중단합니다. 대상 옵션이 `when` 조건 때문에 숨겨졌다면 현재 보이는 첫 옵션을 안전한 대체값으로 사용합니다.
- 시간 만료 선택은 흐름 정지를 피하기 위해 `forgiveOnce` 유예를 건너뛰고 즉시 실행합니다.

## `choice.options[].when` 조건부 선택지

선택지 옵션에 `when`을 선언하면 현재 상태나 인벤토리가 조건을 만족할 때만 버튼을 표시합니다.

```yaml
- choice:
    prompt: "천문 기록을 어떻게 다룰까?"
    options:
      - text: "일식 계산표를 공개한다"
        when: { var: clue_eclipse_chart, op: eq, value: true }
        goto: reveal_chart
      - text: "기록을 더 확인한다"
        goto: inspect_archive
```

- 조건 문법은 `branch.cases[].when`과 동일하게 `eq/ne/gt/gte/lt/lte/in`, `all/any/not`을 지원합니다.
- 조건이 거짓인 옵션은 비활성화 표시가 아니라 완전히 숨깁니다.
- 한 선택지의 모든 옵션이 숨겨지면 런타임은 빈 선택창을 열지 않고 장면과 액션 위치를 포함한 오류를 표시합니다.

## `choice`/`input`에서 캐릭터 노출

`say` 없이도 `choice`/`input` 단계에서 캐릭터를 직접 노출할 수 있습니다.

- `choice.char`, `choice.with`
- `choice.camera`
- `choice.framing`
- `input.char`, `input.with`
- `input.camera`
- `input.framing`

```yaml
- choice:
    prompt: "무엇을 물어볼까요?"
    char: 안내자.idle
    camera: medium
    options:
      - text: "다음 방으로 간다"
        goto: next_room
```

동작:
- `char`를 지정하면 해당 캐릭터를 기준으로 노출/표정이 동기화됩니다.
- `with`를 생략하면 현재 `char` 액션으로 무대에 배치된 인물을 모두 유지합니다. 대화 상대가 화자마다 사라지지 않으며, 화자가 없는 내레이션도 먼저 세운 인물들을 함께 보여 줍니다.
- `with`를 명시하면 화자와 목록에 적은 보조 캐릭터만 노출합니다. `with: []`는 화자 단독 컷이며, 화자 없는 내레이션의 `with: []`는 빈 무대를 뜻합니다.
- `char`로 배치됐다는 사실은 같은 카메라에 보여도 된다는 뜻이 아닙니다. 숨은 인물, 문 반대편 인물, 멀리 떨어진 인물이 있는 장면은 대사마다 `with`를 명시해 시점별 화면을 분리하고, 실제로 마주친 뒤에만 앙상블로 합칩니다.
- `camera`는 해당 단계에서 무대 전체 쇼트와 대상을 함께 바꿉니다.
- `framing`은 `char`로 지정한 주 캐릭터의 등록된 구도 프리셋을 적용합니다.
- `char`를 생략하면 대사 화자는 없지만 현재 무대의 앙상블은 유지합니다.

## `script` 실행 의미

- `script`는 챕터의 기본 scene 진행 순서입니다.
- 같은 scene을 `script`에 두 번 선언할 수 없습니다. 런타임이 `indexOf` 기반 다음 순서를 잘못 계산하는 구성을 파서가 차단합니다.
- 엔진은 `script[0]`에서 시작하고, 현재 scene의 action을 모두 소비하면 `script`의 다음 scene으로 이동합니다.
- `goto: scene_id`는 scene 점프입니다. 점프한 scene이 끝나면 그 scene의 `script` 위치 다음 scene으로 이어집니다.
- `goto: ./...` 또는 `goto: /...`는 챕터 점프입니다.
- `script` 밖의 분기 전용 scene은 마지막 action이 모든 경로에서 `goto`, `ending`, `gameOver` 중 하나로 끝나야 합니다. 그렇지 않으면 첫 scene으로 되감길 수 있으므로 파서가 실행 전에 거부합니다.

## 챕터 로딩 규칙

- `0.yaml`이 있으면 `0,1,2...` 순서
- 없고 `1.yaml`이 있으면 `1,2,3...` 순서
- `goto: ./routes/a/1.yaml`처럼 경로 점프 가능
- 점프 대상이 현재 준비된 번호 챕터 시퀀스 안에 있으면 원래 전체 순서와 챕터 진행도를 유지한 채 해당 인덱스로 이동
- 현재 시퀀스 밖의 경로로 점프할 때만 대상 폴더의 번호 챕터를 새 시퀀스로 구성해 순차 진행
- 저장 재개도 먼저 원래 준비된 시퀀스에서 `chapterPath`를 찾아, 중간 챕터 저장이 `1/N`으로 다시 시작하거나 다음 챕터 예열 범위가 줄어들지 않게 합니다.
- `../`를 포함한 챕터 `goto`는 허용하지 않습니다.
- 챕터 로딩 오버레이는 첫 화면에 노출되는 Live2D 캐릭터가 실제로 `ready/error` 상태를 보고할 때까지 유지됩니다. Live2D 챕터에서는 모델 의존성과 함께 렌더러·Cubism Core를 선제적으로 준비하고, 시작 전환 화면이 실제 캐릭터 마운트를 막지 않도록 해 첫 실행 경합을 줄입니다.
- 챕터 로딩 중(`chapterLoading=true`)과 게임 데이터 미로딩 상태에서는 다이얼로그 박스를 `opacity: 0`으로 숨기고, 해제 시 페이드 인으로 표시합니다.
- 인게임 다이얼로그 박스 우측 상단(박스 외부 컨트롤 레이어) `숨기기` 버튼을 누르면 다이얼로그를 수동으로 접을 수 있습니다. 버튼은 본문 텍스트 영역과 겹치지 않도록 고정됩니다.
- 수동 숨김 상태에서는 화면 클릭/`Enter`/`Space`로 스크립트를 진행하지 않으며, 우측 하단 `대화창 열기` 버튼으로 복원해야 진행이 재개됩니다.
- 시스템 숨김 상태(챕터 로딩/게임 미로딩/컷신)에서는 마지막 하단 안전 여백(`stickerSafeInset`)을 유지합니다. 따라서 `prompt-top` 캐릭터와 다음 스티커가 오버레이 해제 순간 튀지 않으며, 기본 `stage-bottom` 캐릭터는 계속 플레이 프레임 바닥을 사용합니다.
- 다이얼로그 숨김/복원과 높이 변화는 `prompt-top` 기준선과 스티커 안전 프레임에 반영됩니다. 이미 보이는 스티커는 DOM·이미지를 유지하고, 기존 위치가 새 프레임에서 잘리거나 인물과 겹칠 때만 부드럽게 보정합니다. `stage-bottom` 캐릭터 좌표는 유지합니다.
- 배경과 전체 화면 시스템 오버레이는 항상 뷰포트를 채웁니다. 캐릭터·스티커·HUD·대사창·선택/입력·컷신·CASE FILE은 중앙의 `stage-content-frame`을 공유합니다. PC 프레임은 화면 안에서 최대한 크게 확장하되 가로세로 비율을 `4:3 ~ 16:9` 사이로 제한하므로, 세로 모니터에서는 4:3 중앙 무대가 되고 울트라와이드에서는 16:9를 넘지 않습니다. 프레임 밖은 검은 띠 대신 같은 풀블리드 배경이 이어집니다. 768px 이하 세로 화면은 입력 장치 종류와 무관하게 뷰포트 전체 높이를 사용하며 대화창은 하단 안전영역에 맞춥니다.
- 캐릭터의 기준 좌표와 배율은 계속 중앙 플레이 프레임의 `cqw/cqh`를 사용하지만, 이미지·Live2D 실루엣은 프레임 좌우 경계에서 잘리지 않고 바깥 풀블리드 영역까지 렌더링됩니다. 문서 스크롤을 만들지 않도록 실제 화면 뷰포트 끝에서는 `.effect-viewport`가 최종 클리핑합니다.
- 스티커는 최초 등장에만 이미지와 안전 배치를 기다립니다. 대사·화자·카메라·프레임 변경의 재측정 중에는 기존 그림을 계속 표시하고 필요할 때만 기본 280ms로 이동·크기를 보정합니다. 같은 `sticker.id`는 DOM과 입장 완료 상태를 유지하며, 이미지 교체는 새 디코딩이 끝난 뒤 180ms로 겹쳐 전환합니다. 지연·실패 중에는 직전 그림을 유지합니다. 생략한 좌표·크기·앵커·회전·투명도·합성 순서는 현재 값을 이어받으며, 완전히 같은 재선언은 입력 잠금도 반복하지 않습니다. `clearSticker`로 실제 제거한 뒤 다시 표시할 때 새 입장이 시작됩니다. 모션 감소 설정은 보간을 생략합니다.
- 모바일 다이얼로그는 중앙 플레이 프레임 좌우·하단에 최소 10px 외곽 여백을 두고, 노치·홈 인디케이터 safe-area 값이 더 크면 이를 우선합니다. 선택 화면은 최대 `64cqh`의 바텀 패널로 확장되어 긴 선택도 화면 안에서 읽을 수 있습니다.
- 선택지는 데스크톱에서 개수에 맞춰 배치됩니다. 1개는 한 줄 전체, 2개는 2열, 3개는 2열 뒤 마지막 항목 전체 폭, 기본적인 4개는 2×2 그리드를 사용합니다. 768px 이하 모바일에서는 1열로 바뀌며, 번호·진입 표시·최소 58px 터치 영역·눌림 피드백을 가진 앱형 선택 카드로 표시합니다. 패널을 넘는 긴 묶음만 대화 영역 안에서 스크롤합니다.
- 화자 강조는 정적 이미지·Live2D 공통으로 하단 중심에서 `98.2% → 100%`를 340ms 동안 전환하고, 말하는 인물을 앞에 합성합니다. 밝기·채도 감쇠와 캐릭터 외곽 그림자는 사용하지 않습니다. 최대 크기는 이미 화면에 맞춘 100%이므로 머리 여백을 침범하지 않습니다. 같은 화자의 대사 사이 빈 로딩 구간에서는 강조를 유지하고 실제 내레이션에서 중립으로 돌아갑니다. `prefers-reduced-motion`에서는 크기 전환을 생략하며 이름표와 합성 순서로 구분합니다. 등장·표정·좌우 반전·카메라는 각자의 레이어를 유지합니다.
- `with`를 생략한 대사·선택·입력·내레이션은 현재 무대에 배치된 인물을 기본 앙상블로 유지합니다. 1인은 원래 `position`과 무관하게 50% 중앙, 2인은 25%/75%, 3인은 25%/50%/75%의 고정 구성 앵커를 사용합니다. PC도 같은 비율을 출발점으로 삼되 중앙 간격을 `260px × 현재 앙상블의 평균 calibration.spacing`에서 제한합니다. 좌우 배우가 서로 다른 보정값을 가져도 한쪽만 더 멀어지지 않고 넓은 화면에서도 같은 대화권을 유지합니다.
- `medium`은 모바일·PC의 기본 드라마 구도입니다. 기본 `stage-bottom` 정적 이미지는 인원수와 관계없이 원본 높이 `52cqh`를 사용하고, PC는 `wide/medium/close/reaction = 1.18/1.62/1.86/1.78`, 모바일은 `1.12/1.58/1.74/1.66`의 단일 최종 배율을 적용합니다. 따라서 PC 렌더 높이는 약 `61%/84%/97%/93%`로 유지되어 `close`에서도 머리 위 여백이 남고, 모바일은 더 완만한 확대를 사용합니다. 세로 원점은 PC `86%`, 모바일 `82%`이며 1·2·3인 변화는 가로 앵커만 바꿉니다.
- `prompt-top` 이미지·Live2D는 대화창 기준선과 HUD 여백을 제외한 실제 무대 높이에 맞춰 원본 크기를 제한합니다. 가장 큰 카메라 배율로 안전 높이를 계산하므로 `wide/medium/close/reaction`의 확대 차이와 대사→선택 전환의 인물 기준선이 유지됩니다. 별도 YAML 수정 없이 기존 반신형 에셋에도 적용됩니다.
- 축약형 `camera: close`는 현재 그룹의 수평 구도를 유지한 채 단일 확대만 적용합니다. 특정 캐릭터를 따라가려면 객체형 `close`에 `target`을 명시하면 기본 `pan`이 적용되고, 명시적 `transition: push`는 수평 이동 없이 확대만 수행합니다. `reaction` 기본값도 `pan`이며, `transform-origin` 변경이나 구성 배율 중첩은 사용하지 않습니다.
- 같은 캐릭터 ID를 다른 `position`에 다시 배치하면 이전 슬롯을 자동으로 비우고 DOM/Live2D 인스턴스를 유지한 채 새 위치로 부드럽게 이동합니다. 장면 사이에 남은 슬롯 때문에 한 인물이 두 번 렌더링되지 않습니다.
- 동일 인물의 표정은 실제 DOM 이미지 디코드가 완료된 뒤 180ms 크로스디졸브로 바뀝니다. 이전·다음 표정을 함께 합성하고 알파 합을 유지하므로 중간에 배경이 비치며 어두워지지 않습니다. 빠른 연속 요청은 진행 중인 디졸브를 마친 뒤 최신 표정으로 연결하며, 이전 비동기 완료는 무시합니다. 첫 이미지의 비율로 외부 배치 박스를 고정하고 각각의 원화는 같은 높이·하단 중앙에 그려 표정/의상 크기가 달라도 가로 앵커가 튀지 않습니다. 이미지 로딩 실패 시 준비된 이전 표정을 유지합니다.
- `say/choice/input.with`는 실제 노출 인원을 정합니다. 기본 `scene.layout: auto`에서는 3→2→1로 줄어들면 남은 배우가 두 사람의 좌우 구도→한 사람의 중앙 구도로 부드럽게 이동합니다. 퇴장 배우는 마지막 자리·시선에서 페이드를 마치고 DOM·Live2D 인스턴스는 유지합니다. `scene.layout: fixed`에서는 생존 배우도 작성한 좌·중·우 기준을 유지합니다. 화자·표정만 바뀌고 노출 집합이 같으면 재배치하지 않습니다.
- DOM 수명과 자동 구도 계산은 분리됩니다. 숨은 배우가 슬롯에 남아 있어도 `auto` 구도 인원에는 포함하지 않습니다. 전원 퇴장 때만 마지막 구도와 카메라 배율을 유지해 사라지는 중에 축소되지 않으며, 다음 노출 집합이 생기면 새 구도로 배치합니다. `fixed`는 장면 단위 설정이고 다음 장면에서 생략하면 다시 `auto`입니다.
- 카메라 상태는 저장 복원 때 현재 커서까지 다시 재생되어 동일 쇼트와 대상을 복원합니다. 기존 `framing`을 사용하는 게임도 원본 이미지와 DOM을 그대로 재사용합니다.
- 새로 등장하거나 다시 노출되는 인물은 과거 슬롯에서 날아오지 않고 다음 앙상블의 최종 자리를 기준으로 나타납니다. 기본 `fadeIn`과 `popIn`은 그 자리에서 재생되고, 명시한 `slide*`만 최종 자리 가까운 오프셋에서 들어옵니다. 이미 계속 보이던 동일 인물은 `layout: push`일 때만 합성 전용 `translate/scale`로 자리를 내주며, `cut`은 즉시 재배치합니다. 좌우 반전은 중간에 납작해지는 모양을 막기 위해 즉시 바뀝니다. 카메라는 단일 절대 배율을 사용하며 `push`의 확대와 `pan`의 수평 이동을 분리해 `left/width/filter/transform-origin` 재계산을 피합니다. 캐릭터 표정은 세션 프리로드와 실제 DOM 디코드를 모두 확인한 뒤 표시하며, 모든 모션은 `prefers-reduced-motion`에서 비활성화됩니다.
- 플레이어가 클릭/`Enter`/`Space`를 620ms 안에 연속 입력하면 수동 스킵용 `catch-up` 템포가 700ms 동안 유지됩니다. 이때 새로 시작하는 배경·카메라·캐릭터·스티커 전환은 지연을 없애고 대체로 140ms 이하의 빠른 ease-out으로 이어지며, 캐릭터 퇴장 페이드는 최대 90ms로 줄어듭니다. 전환 자체를 강제로 잘라 순간이동시키지는 않고, 이미 시작한 배경·카메라·배치·입퇴장 모션은 중간 시간 변경으로 튀지 않도록 각 모션 키가 시작될 때의 템포를 끝까지 유지합니다. 짧은 연출 잠금 중의 의도적인 연타는 마지막 요청 하나만 최대 1.6초 보류해 잠금 해제 뒤 실행하며 선택지·텍스트 입력은 대신 소비하지 않습니다. 오래전에 놓은 입력은 뒤늦게 재생하지 않습니다. 한 번씩 천천히 진행하거나 AUTO를 사용할 때는 작성된 전환 시간을 그대로 유지합니다.

- 캐릭터 등장은 이미지 디코드 또는 Live2D 모델 준비가 끝난 뒤 시작합니다. 기본은 최종 자리에서 `fadeIn + push + 360ms`, `none`은 즉시 표시입니다. 월드 배치·시선, 입퇴장, 표정 합성을 각각 분리하여 서로의 변형을 덮지 않습니다. 슬라이드는 최종 자리 근처의 짧은 이동, 팝/스케일은 과장된 반동 없이 98%에서 100%로 연결합니다. 이미 보이는 같은 ID의 표정/위치 변경에는 등장 효과를 다시 실행하지 않습니다. 첫 캐스팅은 최종 카메라 배율에서 등장해 빈 무대에서 확대되는 동작을 없앴습니다.

## 시작 화면 (Start Gate)

- `config.yaml`에 `startScreen`이 없으면 기존처럼 즉시 실행합니다. (기본 OFF)
- `startScreen`이 있고 `enabled: true`면 시작 화면을 표시합니다.
- `startScreen.showTitle`은 기본 `true`이며, `false`이면 이미지 위 게임명 오버레이만 숨깁니다.
- `startScreen.titleColor`를 지정하면 시작 화면 게임 제목에 테마 기본색보다 우선 적용합니다.
- `showTitle: false`인 타이틀 아트는 모바일 세로 화면에서 어두운 `cover` 배경과 별도의 전경 이미지로 렌더링해, 이미지 안에 포함된 제목이 좌우로 잘리지 않게 합니다. 데스크톱과 모바일 가로 화면은 기존 `cover` 구성을 유지합니다.
- 시작 버튼은 항상 표시되며, 텍스트 기본값은 `시작하기`입니다.
- `startScreen.music`을 지정하면 시작 화면에서만 BGM을 반복 재생합니다.
- URL 게임(`/game-list/:gameId`)은 현재 게임 제목과 작성 버전이 일치하는 자동/수동/챕터 저장 중 하나가 있을 때만 `이어하기` 버튼을 표시합니다. 자동·수동 저장 중 더 최근 데이터를 열고, 둘 다 없으면 챕터 시작점을 엽니다. 저장과 현재 `config.yaml.version`이 모두 있는데 값이 다르면 장면·선택 구조가 바뀐 구버전 진행으로 보고 재개하지 않습니다.
- 새 저장에는 현재 배경의 에셋 ID도 함께 기록합니다. `이어하기`는 기존처럼 커서까지 연출을 재생하되 저장된 배경을 마지막에 다시 적용하므로, 복잡한 분기의 재생 경로가 불완전해도 검은 무대 대신 저장 당시 배경을 복원합니다. 배경 필드가 없는 구버전 저장은 저장된 스토리 로그와 현재 scene에서 마지막 `bg`를 먼저 유추하고, 정보가 없을 때만 기존 커서 재생 결과를 사용합니다.
- 레거시 저장 키(`vn-engine-autosave`)가 남아 있으면 URL 게임 로드시 fallback으로 읽고, 실제 resume 성공 시 게임별 키로 마이그레이션합니다.
- URL 게임의 `config.yaml`, `base.yaml`, 챕터 YAML은 브라우저 HTTP 캐시를 우회해 가져오고 한 실행 안에서는 메모리 캐시를 사용합니다. 배포 뒤 새 분기 파일과 이전 파일이 섞이지 않으며 이미지·음원 같은 대용량 에셋 캐시는 그대로 유지합니다.
- 같은 탭 세션에서 시작/로드에 성공하면(`sessionStorage` 플래그) 새로고침 시 시작 화면을 다시 띄우지 않습니다.
- 시스템 탭의 `초기화면 가기` 버튼은 해당 `sessionStorage` 플래그를 초기화하고, 현재 인게임 BGM을 즉시 정지한 뒤 Start Gate(시작 화면)를 같은 탭에서 다시 엽니다.
- ZIP 실행은 시작 화면을 지원하지만 `이어하기` 버튼은 노출하지 않습니다.
- 시작 화면 타이틀/버튼(`시작하기`, `이어하기`)의 시각 스타일은 `config.yaml.ui.template` 전역 설정을 그대로 따릅니다.
- 시작 화면은 `startScreen.scene`으로 배경 카메라, 투명 이미지 레이어, 깊이별 마우스 시차, 입자, 안개, 조명을 합성하는 타이틀 장면입니다. `scene`을 생략한 기존 게임에도 느린 카메라 이동과 먼지·안개·호흡 조명을 기본 적용합니다. 제목과 버튼은 고정된 위치에서 짧게 등장하며 별도 레이어로 움직이는 배경 위에 유지됩니다. 높이 700px 이하의 작은 세로 화면은 타이틀/메뉴 영역만 스크롤하고 상단 제어와 하단 권리 고지는 유지합니다.
- 시작/이어하기는 선택한 `fade/iris/curtain`으로 화면을 덮으면서 실제 게임 무대를 뒤에서 마운트·디코드합니다. 준비가 끝나면 덮개를 페이드로 열며, 전환 중 중복 입력과 본편 포커스를 차단합니다. 실패하면 같은 시작 화면에서 오류를 표시하고 재시도할 수 있습니다. URL 세션의 시작 완료 플래그는 성공 후에만 기록합니다.
- 시작 화면·챕터 전환 덮개·숨겨진 브라우저 탭에서는 대사 타이핑, `wait`, `say.wait/autoAdvance`, 선택 제한시간, 화면 효과와 공격 단계 타이머를 일시 정지하고 남은 시간부터 이어갑니다. 첫 효과음·화면 효과·공격과 컷신 영상도 덮개가 열린 뒤 진행하므로 준비 중에 첫 장면이 소모되지 않습니다. 에셋 로딩·디코드 감시 타이머는 계속 동작합니다. 챕터 준비 완료 뒤에는 440ms의 공개 페이드가 끝날 때까지 입력과 이야기 시간을 유지합니다.
- 시작 화면은 별도의 움직임 켜기/끄기 버튼 없이 배경 연출을 자동 재생합니다. 음악 버튼은 BGM을 전환하며 시작 음악은 덮개가 닫히는 동안 페이드아웃합니다. 본편 효과 `minimal` 설정도 타이틀의 자동 재생을 끄지 않습니다. OS 모션 감소 설정은 존중하고, 숨겨진 탭에서는 캔버스·시차 루프·영상을 일시 정지합니다. 모바일 입자 수를 줄이고 DPR은 최대 1.5로 제한합니다.
- `/game-list/:gameId` 직접 진입 시 설정 프리뷰와 본편을 준비하는 동안에는 비대화형 부트 화면을 유지해 런처나 빈 게임 HUD가 먼저 노출되지 않습니다. 시작·이어하기 버튼은 뷰포트 측정이나 화면 밖 장거리 이동 없이 최종 위치에서 opacity만 전환하므로 PC·모바일의 첫 페인트에서 튀거나 사라지지 않습니다.

### 타이틀 장면 작성 (`startScreen.scene`)

`image`는 기본 배경이고 `layers`는 뒤에서 앞으로 쌓는 이미지 목록입니다. 투명 PNG/WebP 인물을 따로 넣으면 배경과 다른 깊이로 움직입니다. 경로는 `config.yaml` 기준이며 URL·ZIP에서 같은 규칙을 사용합니다. `root:/` 공유 에셋도 지원합니다. ZIP 프리뷰의 레이어·영상 Blob URL은 시작 화면을 닫을 때 함께 해제합니다. 영상은 브라우저가 재생 가능한 WebM/MP4를 사용하고, 재생 거부/오류 시 기본 이미지를 유지합니다.

| 필드 | 값 / 기본값 |
| --- | --- |
| `layout` | `split`(좌측 제목), `centered`; 기본 `split`, 작은 세로 화면에서는 좌측 정렬 |
| `motion`, `duration` | `none/drift/push`, 편도 `8000..90000ms`; 기본 `drift`, `24000` |
| `parallax` | `0..30px`, 기본 `12`; 마우스만 반응하며 터치에서는 자동 카메라만 사용 |
| `particles`, `intensity` | `none/dust/embers/rain/snow/fireflies`, `0..1`; 기본 `dust`, `0.55` |
| `fog`, `light`, `accent` | 기본 `true`, `breathe`; 조명 `none/breathe/lightning`, 색상 `#RGB/#RRGGBB` |
| `video` | 선택적 무음 반복 배경 영상; `image`를 함께 지정해 대체 배경 제공 |
| `layers` | 최대 6개; 필수 `image`, 화면 중심 좌표 `x/y` 기본 `50`(`-50..150%`) |
| 레이어 크기 | `width/height` 기본 `100`(`1..250%`), 기본 `fit: contain`; `cover` 가능 |
| 레이어 표현 | `depth: 0..3` 기본 `1`, `opacity: 0..1` 기본 `1`, `blend: normal/screen/multiply`, `motion: none/float/sway` |
| `layers[].mobile` | 768px 이하의 `x/y/width/height/opacity`만 덮어쓰기; 미지정 항목은 데스크톱 값 |
| `transition` | `type: fade/iris/curtain`, `duration: 200..2400ms`, 기본 `fade/1000`; 닫기/열기에 절반씩 사용하며 실제 로딩 대기는 별도 |

`startScreen.eyebrow`(최대 120자), `subtitle`(최대 300자)로 제목 위아래 문구를 지정합니다. `startScreen.tagline`(최대 60자)은 어떤 이야기인지 알리는 한 줄로, 제목 바로 아래에 크게 나옵니다. `startScreen.lead`는 플레이어가 누구인지 알립니다: `label`(최대 60자, 필수)과 `image`(선택, 인물 그림을 얼굴 위주로 잘라 보여 줌). 각본 형식에서는 머리말의 `한 줄:`이 `tagline`이 되고, `시점:`이 `lead.label`이 됩니다. `showTitle: false`는 문구 블록 전체를 숨깁니다. `buttonPosition`과 `titleColor`는 계속 사용할 수 있습니다. 모든 자동 배경 움직임을 끄려면 `scene: { motion: none, parallax: 0, particles: none, fog: false, light: none }`을 사용하고 영상과 레이어 모션도 생략합니다.

## 무원 — 한성 검안록

- `/game-list/muwon/`은 1792년 한성을 배경으로 한 5장 검시 추리극입니다. 혜민서 의녀 서연이 한글로 풀어 쓴 검시 지침서로 세 죽음을 하나로 잇고, 고문으로 받아 낸 자백을 증거로 뒤집습니다. 등장인물과 사건은 모두 창작이며 시대 배경과 『무원록』의 검시 방법만 빌려 왔습니다.
- 사건마다 `조사 → 실험 → 추리 → 대면` 리듬을 따릅니다. 시신 그림표(시형도)와 현장을 `choice.presentation: explore`로 직접 살피고, 술지게미로 숨은 멍 드러내기·콧속 그을음·닭에게 밥 먹여 독 확인·상처 폭 대조 같은 옛 검시법을 장면 안에서 해 봅니다.
- 3장 대질과 5장 재판에서는 증언에 맞는 증거를 소지품에서 골라 제시합니다. 틀린 증거를 내면 상대가 되받고 같은 물음으로 돌아옵니다. 깎이는 점수는 없습니다.
- 거래를 받아들이면 3장에서 「침묵의 값」으로 끝납니다. 재판까지 가면 결말은 세 가지 선택으로 갈립니다. 불 속에서 장부와 막쇠 중 무엇을 꺼냈는지, 여금에게 실을 먼저 보였는지, 하인을 곤장에 넘겼는지에 따라 「무원」, 「늦은 무원」, 「반쪽 판결」, 「덮인 장부」가 됩니다.
- 배경 11장, 인물 8명(표정 포함 19장), 증거물 12종은 모두 이 저장소에서 직접 그린 SVG입니다. 배경음 4곡은 외부 샘플 없이 `scripts/generate-muwon-score.py`로 합성합니다.
- 기획·인물·장 구성·결말 조건·미술 규격은 [`docs/MUWON_GAME_BIBLE.ko.md`](docs/MUWON_GAME_BIBLE.ko.md)에 있고, 결말 연결·실패 복귀·에셋 존재는 `src/muwonGame.test.ts`가 검사합니다.



## 막차

- `/game-list/makcha/`(5장)는 시간 반복 추리극입니다. 커피를 거절한 손님 곁에 종이컵이 굴러옵니다. 승무원 한지오가 되어 컵의 숫자나 차창에 비친 손을 살펴보세요. 55분 전인 원주 출발 시점으로 돌아가 12석과 13석을 확인하면 검표를 마칠 수 있습니다.
- 사람들은 매번 잊고 지오의 수첩만 남습니다. 수첩 항목은 소지품(`get`)으로 쌓이고, 다음 회차에서 `requires`·`lockedText`로 잠긴 질문과 지름길을 엽니다. 회차가 시작될 때마다, 그리고 틀린 사람을 지목할 때마다 4호차 형광등이 하나씩 꺼지고 다 꺼지면 「끝나지 않는 막차」에서 끝납니다.
- 마지막 회차는 00시 10분까지 18분을 누구에게 쓸지 고르는 계획 퍼즐입니다. 다 할 수는 없어서, 지난 회차에서 얻은 지름길이 있어야 커피·일지·영수증·영상·출입증을 모아 카페칸에서 강태우의 주장을 반박할 수 있습니다. 네 가지 주장마다 증거를 한 번씩만 낼 수 있습니다. 결말은 「종착」, 「살린 사람」, 「내린 사람」, 「끝나지 않는 막차」 넷입니다.
- 배경 10장, 인물 6명(표정 포함 15장), 소품 11종은 `scripts/generate-makcha-art.py`로, 배경음 4곡과 효과음 4개는 `scripts/generate-game-audio.py --game makcha`로 만든 원본입니다.
- 원작 소설은 [`docs/novels/makcha.ko.md`](docs/novels/makcha.ko.md), 기획·시간표·수첩 단서·결말 조건은 [`docs/MAKCHA_GAME_BIBLE.ko.md`](docs/MAKCHA_GAME_BIBLE.ko.md)에 있습니다. 구조와 에셋은 `src/makchaGame.test.ts`, 네 결말과 실패 회차는 `src/makchaPlaythrough.test.ts`가 실제 엔진으로 끝까지 플레이해 확인합니다.

## 수선

- `/game-list/suseon/`(5장)은 사람이 죽지 않는 생활극입니다. 엄마가 세상을 떠난 뒤 십 년 만에 돌아온 자식이 금요일 오후부터 일요일 저녁 6시까지, 세탁소에 남은 옷 여섯 벌의 주인을 찾아다닙니다. 꼬리표에는 이름 대신 엄마가 붙인 별명만 있습니다. 동네·가게·학교·병원은 모두 지어낸 것입니다.
- 시작할 때 `input`으로 이름을 받습니다. 토요일은 거점 선택이고, 한 사람을 찾아야 다음 사람의 선택지가 `requires`·`lockedText`에서 풀립니다. 꼬리표의 봉투를 뜯으면 빨리 알지만, 뜯긴 봉투를 받은 사람은 일요일에 오지 않습니다.
- 건물주 아들이 보증금 500만 원에서 뺀 네 줄은 일요일 저녁에 와 준 옷 주인이 한 줄씩 지웁니다. 모은 돈은 `meters`의 숫자로 쌓이고, 결말은 「찾아간 사람」, 「외상」, 「빈 옷걸이」, 「폐기」 넷입니다.
- 배경 11장, 인물 6명(표정 포함 15장), 소품 20종은 `scripts/generate-suseon-art.py`로, 배경음 4곡과 효과음 5개는 `scripts/generate-game-audio.py --game suseon`으로 만든 원본입니다.
- 기획·규칙·정산서·결말 조건은 [`docs/SUSEON_GAME_BIBLE.ko.md`](docs/SUSEON_GAME_BIBLE.ko.md)에 있습니다. 구조와 에셋은 `src/suseonGame.test.ts`, 네 결말은 `src/suseonPlaythrough.test.ts`가 실제 엔진으로 끝까지 플레이해 확인합니다.

## 삼도천 3번 창구

- `/game-list/samdocheon/`은 서류 심사 게임입니다. 저승 입국 심사대에 첫 출근한 수습 심사관이 망자의 명부를 받아, 이름과 사망일을 본인 입으로 말하게 하고 통과나 반려 도장을 찍습니다. 지금은 1일째(여섯 명)까지 있습니다.
- 한 사람이 한 장면 묶음입니다. 명부는 `sticker`로 띄우고, 같은 `choice`로 돌아오는 질문 두 개는 `when`으로 한 번씩만 보입니다. 도장을 틀리게 찍으면 `chances`(`meters`의 “남은 오판”)가 하나 줄고, 0이 되면 그날 바로 `fired` 결말입니다.
- 배경 4장, 인물 7명(표정 포함 16장), 명부·규정·도장 10종은 `scripts/generate-samdocheon-art.py`로, 배경음 2곡과 효과음 3개는 `scripts/generate-game-audio.py --game samdocheon`으로 다시 만들 수 있습니다. 그림 도우미는 수선 스크립트의 것을 불러 씁니다.
- 여섯 명의 정답, 오판 하나의 값, 세 번 틀린 날의 결말은 `src/samdocheonPlaythrough.test.ts`가 실제 엔진으로 처음부터 끝까지 진행해 확인합니다.

## 샘플

- `public/game-list/muwon/config.yaml`
- `public/game-list/muwon/base.yaml`
- `public/game-list/muwon/launcher.yaml`
- `public/game-list/muwon/0.yaml`–`4.yaml`
- `sample.yaml`

## 개발 메모

- 런처는 책장과 선택의 갈래를 형상화한 SVG 로고·파비콘, 아이보리/딥그린 색상, 이야기 중심 타이포그래피로 구성합니다. 브랜드 소개 → 대표작 쇼케이스 → 검색 가능한 작품 서재 → 제작 안내 순서로 탐색하며, 모든 플레이 가능한 데모를 실제 썸네일과 함께 보여줍니다. 새 방문은 매니페스트 첫 게임에서 시작하고, 스와이프·마우스 드래그·좌우 화살표·키보드 `←`/`→`/`Home`/`End`·페이지 인디케이터로 순환합니다.
- 평상시 캐러셀 탐색은 주소나 탭 저장소에 마지막 선택을 남기지 않습니다. 루트로 새로 들어오면 첫 게임을 움직임 없이 표시하고, `선택 링크 복사`를 눌렀을 때만 `?demo=<gameId>` 공유 URL을 만듭니다. 공유 링크는 초기 스크롤 애니메이션 없이 해당 게임을 즉시 표시하며, 예전 `#demo=<gameId>` 링크는 같은 쿼리 형식으로 자동 이전합니다. 사용자가 공유 링크에서 다른 데모를 탐색하면 선택 쿼리를 제거해 주소와 화면이 어긋나지 않게 합니다.
- 캐러셀은 Embla의 transform 기반 스냅 이동을 사용합니다. 이동 중 `scroll`/`select` 이벤트로 React 상태를 바꾸지 않으며, `settle` 이벤트에서 최종 선택 스냅을 한 번만 확정합니다. 대표 이미지는 캐러셀 진입 전에 eager 로딩하고 슬라이드별 권리 고지·공유 상태 DOM을 유지해 이동 도중 데이터가 교체되거나 높이가 흔들리지 않습니다.
- 쇼케이스는 PC에서 작품 소개와 이미지를 좌우로 나누고, 768px 이하에서는 이미지·소개 순서로 쌓습니다. 뷰포트 높이에 고정하지 않고 가장 긴 슬라이드에 맞춘 동일 높이를 유지하므로 제목·권리 고지·플레이 버튼을 페이지 스크롤로 읽을 수 있습니다. 로딩·빈 목록·실패 화면은 정적인 안내와 재시도를 제공합니다.
- 캐러셀 인디케이터는 고정 크기의 터치 영역과 색상으로 선택을 표시하며, 버튼/키보드 탐색은 OS 모션 감소 설정에서 즉시 이동합니다. 이전·다음과 현재 번호는 슬라이드 밖에 유지합니다.
- 게임의 시스템 탭에서 `게임 시작 화면으로 가기`를 사용할 수 있습니다. URL 게임뿐 아니라 시작 화면이 포함된 ZIP 게임도 업로드 파일에서 프리뷰를 다시 구성해 돌아가며, 시작 버튼을 누른 뒤 전환 중에는 버튼 문구를 바꾸거나 `이어하기` 보조 버튼을 노출하지 않습니다.
- 선택한 데모의 `작품 소스`는 저장소 루트가 아니라 `public/game-list/<gameId>` 소스 디렉터리로 바로 연결됩니다. 아래 검색·태그 게임 목록은 상단 선택을 바꾸지 않으며 카드 전체를 누르면 해당 게임으로 바로 이동합니다.
- 작품 서재는 데스크톱 4열, 태블릿 2열, 휴대폰 1열로 배치합니다. 하단 제작 안내는 집필·연출·플레이 흐름과 제작 가이드·샘플 YAML 진입점을 제공합니다. 모바일에서도 제작 가이드와 `내 게임 열기`(ZIP)를 유지하고 ZIP 처리 중 중복 업로드를 막습니다. 스타일은 `src/launcher.css`로 분리해 인게임 템플릿과 독립적으로 관리합니다.
- 검색어는 `Escape` 또는 지우기 버튼으로 제거하고, 결과가 없으면 한 번에 검색·태그 조건을 초기화할 수 있습니다. 태그는 사용 빈도순 상위 8개를 먼저 보여주며 필요할 때 전체 목록을 펼칩니다.
- 각 캐러셀 슬라이드는 독립된 페인트 경계 안에서 이미지와 콘텐츠를 자르며, 긴 제목·설명·태그는 화면 폭을 밀어내지 않습니다. 좁은 화면의 태그는 슬라이드 안에서만 가로 스크롤됩니다.
- 이전/다음·도트·현재 번호는 슬라이드와 분리된 탐색 레일에 배치되어 긴 제목이나 모바일 본문을 가리지 않습니다.
- 게임 목록 manifest는 `schemaVersion: 5`를 사용하며 `author/version/summary/thumbnail/tags/showcase/legalNotices/chapterCount` + `seo` 메타를 포함합니다.
- 런처 썸네일은 `launcher.yaml.thumbnail` 우선이며, 누락 시 `config.yaml.startScreen.image`를 기본값으로 사용합니다.
- 캐러셀 라벨·배경색·썸네일 초점/배율/오프셋은 `launcher.yaml.showcase` 데이터만 사용하며 게임 ID나 `tags`를 조건으로 특별 처리하지 않습니다.
- 런처는 V1(`id/name/path`) manifest도 fallback으로 지원합니다.
- 게임별 `launcher.yaml`은 선택사항이며, 없으면 런처가 기본 요약/메타로 안전하게 렌더링합니다.
- 런처/게임 페이지 SEO는 `config.yaml.seo`와 manifest 집계 `seo.gameTitles`를 사용해 `description/keywords/og/twitter/json-ld`를 동적으로 갱신합니다.
- Start Gate(시작 화면) 상태에서도 `config.yaml.seo`를 즉시 반영해, 게임 본 로딩 전에도 `/game-list/<gameId>/` SEO 메타가 적용됩니다.
- `startScreen`이 설정된 게임은 시작 게이트를 표시하며, URL 게임은 현재 게임 제목·작성 버전과 호환되는 자동/수동/챕터 슬롯 중 하나라도 있을 때만 `이어하기` 버튼을 노출합니다.
- 레거시 autosave 키(`vn-engine-autosave`)는 URL 게임 로드시 fallback으로 읽고, 실제 이어하기 성공 시 게임별 키로 마이그레이션합니다.
- 인게임 HUD 우측은 로그, 가방, 저장 버튼을 제공하며 가방 버튼에는 인벤토리 진행 배지(`획득수/전체수`)를 표시합니다.
- 인벤토리 모달은 `가방(획득)`/`도감(전체)` 2탭과 수집 진행 막대를 제공합니다. 현재 탭에 탐색할 단서가 있을 때만 검색·카테고리·정렬을 표시합니다.
- 인게임 UI는 `gameInterface.css`의 공통 색상·간격·타이포그래피를 사용하고 세 가지 `ui.template`의 분위기를 유지합니다. HUD는 기록·소지품·메뉴의 SVG 아이콘과 PC용 짧은 이름을 표시합니다. 대화창은 폭을 제한한 읽기 영역, 선택지는 번호·진입 아이콘을 갖춘 버튼으로 구성합니다. 게임 메뉴는 PC 왼쪽 탐색 메뉴와 모바일 상단 탭을 사용하며 기록은 시간순 목록, 소지품은 이미지 카드와 상세 보기, 저장·설정은 작업별 카드로 구성합니다. 게임오버·엔딩·로딩·컷신 제어도 같은 버튼과 글자 규칙을 따릅니다.
- 메뉴 탭은 방향키와 `Home/End`로 이동합니다. 메뉴/소지품 상세의 `Tab` 초점은 열린 창 안에서 순환하고, `Esc`는 상세→메뉴→플레이 순서로 닫으며 열었던 버튼에 초점을 돌려줍니다. 메뉴가 열린 동안 타이핑·선택 제한시간·대기·공격/효과의 이야기 시계와 CSS 타이머를 함께 멈추고 닫으면 남은 시간부터 이어갑니다. 저장·검색·필터·음량 조절은 그대로 사용할 수 있습니다.
- 빈 가방에서는 단서 보관 방식을 설명하고 `도감 살펴보기`를 제공하며, 검색 결과가 비면 `검색 조건 초기화`로 즉시 복구할 수 있습니다.
- `도감` 탭의 미획득 아이템은 비활성 잠금 카드(`미발견 단서`)로 표시해 스포일러와 의미 없는 상세창 진입을 막습니다.
- 소지품 그리드는 PC 가용 너비에 맞춘 자동 열 수, 모바일 2열을 사용합니다. 360px 이하에서는 수집 헤더를 세로로 쌓아 보기 탭과 필터를 자르지 않습니다.
- 인벤토리 스크롤은 슬롯 그리드 영역에만 적용합니다. 획득한 슬롯을 누르면 별도 중간 선택 단계 없이 이미지·카테고리·설명을 정리한 상세 팝업이 열립니다.
- `획득` 배지는 소지 여부 비교가 필요한 도감의 획득 카드에만 표시합니다.
- 플레이 화면의 대화창 위 `AUTO`는 일반 대사를 타이핑 완료 뒤 자동 진행합니다. 선택지·텍스트 입력·작성자가 `say.autoAdvance`를 지정한 대사에서는 플레이어 AUTO가 개입하지 않으며, 대화창 숨김이나 시스템 설정창을 열면 일시 정지합니다. AUTO 진행은 수동 연타로 보지 않으므로 장면에 작성된 원래 전환 시간을 그대로 사용합니다.
- 시스템 탭의 `플레이 감각`은 텍스트 속도 `0.75×/1×/1.5×/2×`, AUTO 간격 `0.8/1.4/2.2초`, 화면 효과 `풍부하게/부드럽게/최소화`, BGM/SFX 음량을 제공합니다. 배경음악 토글과 함께 게임별 키(`vn-engine-settings:<autosave-key>`)에 저장됩니다.
- 인벤토리의 `보기 탭/정렬/카테고리` 마지막 선택도 같은 게임별 설정 키에 저장되어 다음 실행 시 복원됩니다.
- 설정 payload는 `schemaVersion: 2`이며 기존 무버전 설정의 BGM·자동저장·인벤토리 값을 보존하면서 새 플레이 설정 기본값을 채웁니다. 미래 버전 payload는 현재 엔진이 이해하는 값만 세션에서 사용하고 원본 저장소를 덮어쓰지 않습니다.
- PC와 모바일 모두 저장·플레이 감각·법적 고지 카드 영역만 스크롤하며 `게임 시작 화면으로 가기`와 상태 문구는 하단 고정 행에 유지합니다.
- 저장·설정 화면은 데스크톱에서 역할 카드 2열, 모바일에서 1열로 전환하며, 주요 `현재 진행 저장` 작업만 테마 강조색을 사용해 불러오기·복귀·기기 이동 작업과 시각적으로 구분합니다.
- 모바일 세로 화면의 케이스 파일은 플레이 화면과 같은 전체 뷰포트 높이에서 안전영역을 확보하고 헤더와 탭을 고정합니다. 시스템 탭은 각 카드가 컨트롤까지 온전히 보이는 내용 높이를 유지한 채 카드 목록만 스크롤하고, 플레이 감각 컨트롤은 단일 열로 전환합니다. 초기화면 복귀와 상태 문구는 하단에 항상 표시합니다. 인벤토리 목록은 상단 수집/필터 영역을 제외한 남은 높이를 채웁니다.
- `gameOver`는 엔딩/크레딧/엔딩 수집률을 발생시키지 않으며 별도 선택 복구점, 수동·챕터 저장 또는 가져온 백업에서 복구합니다.
- HUD의 `기록`은 대사, 확정한 선택, 정답 입력을 최대 300개까지 자동저장합니다. 선택 복원 키에 챕터 경로를 함께 기록해 서로 다른 챕터의 동일한 scene/action 좌표가 충돌하지 않습니다.
- URL 게임에서는 시스템 탭의 `초기화면 가기` 버튼으로 Start Gate를 다시 열 수 있으며, ZIP 실행 게임에서는 버튼이 비활성화됩니다.
- `config.yaml.ui.template`으로 시작 게이트(타이틀/버튼) + 챕터 로딩/다이얼로그/스킵 UI/입력·선택 게이트/엔딩 크레딧의 전역 템플릿(`cinematic-noir`, `neon-grid`, `paper-stage`)을 선택할 수 있습니다.
- 엔딩 배경 이미지는 `config.yaml.endingScreen.image`로 지정할 수 있으며, 템플릿 색상/디코레이션 레이어 위에 적용됩니다.
- 게임 플레이 HUD는 좌측 게임 제목 + 우측 로그/가방/저장 버튼만 표시합니다. 기능 없는 상시 엔진 문구는 제거하고, ZIP 처리 중에만 `ZIP 불러오는 중` 상태를 표시합니다. 긴 대사·기록·인벤토리·시스템·엔딩과 런처 태그 목록의 스크롤 영역에는 테마에 맞는 스크롤 표시를 제공합니다.
- 수집형 엔딩이 2개 이상이고 선택 복구점이 있으면 엔딩 화면 하단에 `마지막 선택으로`를 함께 표시해 크레딧 뒤 곧바로 다른 결말을 탐색할 수 있습니다. 엔딩을 선언하지 않은 레거시 게임은 의미 없는 `0/0` 수집 카드를 숨깁니다.
- `처음부터 다시하기`는 모든 엔딩 화면에 계속 표시됩니다.
- URL 게임에서 `처음부터 다시하기`를 누르면 인벤토리 모달의 `초기화면 가기`와 동일하게 Start Gate 세션 플래그를 초기화하고 Start Gate(시작 화면)로 복귀합니다.
- ZIP 실행 게임에서는 Start Gate 재진입을 지원하지 않으므로 `처음부터 다시하기`가 기존처럼 첫 챕터 재시작(`restartFromBeginning`)으로 동작합니다.
- 위 재시작 흐름에서도 저장된 엔딩 수집(`vn-ending-progress:<gameId>`)은 유지됩니다.
- 엔딩은 제목·결과·후일담을 읽는 장면을 먼저 보여 줍니다. `엔딩 기록과 크레딧`을 눌러 수집 현황·제작진을 자유롭게 스크롤하고, `결말 다시 보기`로 돌아올 수 있습니다. 게임오버도 마지막 장면에서 `선택을 되돌아보기`를 눌러 복구 메뉴를 엽니다.
- 모바일 브라우저에서는 핀치/제스처 확대를 막고, Start Gate와 게임 실행 중 `html/body`를 `100dvh` 고정 앱 셸로 전환합니다. iOS의 화면 당겨 새로고침·바운스와 Android의 문서 스크롤은 차단하되 대사·로그·인벤토리·엔딩처럼 실제로 넘치는 내부 영역은 관성 세로 스크롤을 유지합니다. 런처 페이지에서는 일반 문서 스크롤을 그대로 사용할 수 있습니다.
- 배경은 기기 화면 전체를 `cover`로 유지하고, 모바일 세로 게임 UI도 뷰포트 전체 높이를 사용합니다. HUD는 상단 안전영역, 대화창은 하단 안전영역에 맞춰 긴 휴대폰 화면에서도 아래쪽 빈 공간이나 위로 몰린 배치를 방지합니다.
- 캐릭터 레이어는 중앙 플레이 프레임을 사용합니다. 기본 `stage-bottom` 이미지는 프레임 바닥에 고정되어 대화창 높이와 무관하고, 에셋에 `placement: prompt-top`을 지정한 반신형 이미지만 실제 대사/선택 프롬프트 상단 기준선을 따라 정렬됩니다.
- 노출 캐릭터는 이미지와 Live2D 모두 1인 중앙, 2인 25%/75%, 3인 25%/50%/75%의 고정 구성 역할을 받습니다. PC에서는 간격을 최대 260px로 제한하고 현재 보이는 에셋들의 `calibration.spacing` 평균을 좌우에 동일하게 적용합니다. 한 명만 남으면 이전 옆자리를 상속하지 않고 중앙으로 돌아옵니다.
- 화자 강조는 정적 이미지·Live2D 공통으로 하단 중심에서 `98.2% → 100%`를 340ms 동안 전환하고, 말하는 인물을 앞에 합성합니다. 밝기·채도 감쇠와 캐릭터 외곽 그림자는 사용하지 않습니다. 최대 크기는 이미 화면에 맞춘 100%이므로 머리 여백을 침범하지 않습니다. 같은 화자의 대사 사이 빈 로딩 구간에서는 강조를 유지하고 실제 내레이션에서 중립으로 돌아갑니다. `prefers-reduced-motion`에서는 크기 전환을 생략하며 이름표와 합성 순서로 구분합니다. 등장·표정·좌우 반전·카메라는 각자의 레이어를 유지합니다.
- 챕터 로딩은 현재 챕터가 실제로 참조하는 시각 에셋만 첫 장면 순서대로 제한 병렬 프리로드하고, 전송뿐 아니라 이미지 디코딩 완료까지 확인합니다. 첫 장면을 DOM에 반영한 뒤에도 실제 배경·정적 캐릭터와 Live2D가 준비됐는지 다시 확인한 다음 로딩을 닫으므로, 로딩 직후 캐릭터가 뒤늦게 나타나지 않습니다. 플레이 중 `bg`가 바뀌면 새 이미지를 숨김 레이어에서 먼저 로드·디코드하고 기존 배경을 유지한 채 기본 620ms 동안 겹쳐 전환합니다. 객체형 `bg`는 암전·방향 와이프·컷과 전환 완료 대기를 지원합니다. 빠르게 연속된 이전 요청의 완료는 무시하고, 새 에셋이 실패하면 직전 배경을 보존합니다. 프리로드·타이틀·캐릭터·배경·스티커·공격 컷인·엔딩은 공통 이미지 풀의 디코딩된 `<img>`를 빌려 재사용합니다. 같은 출처의 URL은 바이트도 공유하며, 동시에 여러 위치에 그릴 때만 별도 요소를 사용합니다. 디코딩 이미지 96MiB(픽셀 추정치), 원본 바이트 64MiB, 80개 리소스를 정리 기준으로 삼고 사용 중인 요소를 보호하면서 오래된 미사용 데이터부터 해제합니다. 디코딩 이미지만 해제했다면 다음 표시 때 보관한 바이트로 준비하며, 바이트까지 해제한 리소스는 다시 요청할 수 있습니다. 오디오/비디오는 브라우저 스트리밍을 유지합니다. 데이터 절약/2G에서는 동시성을 낮추고 다음 챕터 예열을 생략하며, 일반 환경도 첫 장면 상호작용과 경쟁하지 않도록 브라우저 유휴 시간에 다음 챕터의 같은 출처 이미지 바이트만 예열하고, 실제 챕터 진입 때 디코딩합니다.
- 챕터 로딩 중에는 다이얼로그 박스를 `opacity: 0`으로 숨기고, 실제 단계/진행률을 표시한 뒤 로딩 해제 시 페이드 인으로 전환합니다.
- 대사 기본 높이는 `170px`, 입력 기본 높이는 `220px`입니다. 선택지는 PC에서 2~4개일 때 2열, 그 외와 모바일에서는 1열의 행 수에 따라 높이를 계산하고 제한시간 표시 공간을 더합니다. 최대 4행까지 계산하며 화면의 안전 높이를 넘는 내용만 내부 스크롤합니다. 게임의 `ui.promptHeight`와 액션별 `promptHeight`는 자동 높이보다 우선합니다. 타이핑 도중에는 바깥 높이를 바꾸지 않습니다. 자동 확장한 선택지·입력 패널은 `prompt-top` 인물을 위로 밀지 않고 기존 읽기 기준선을 유지하며, 명시한 작성자 높이는 캐릭터 기준선에도 반영합니다.
- 다이얼로그 박스 우측 상단(박스 외부 컨트롤 레이어)에는 `숨기기` 버튼이 표시되며, 수동으로 접으면 우측 하단에 작은 `대화창 열기` 버튼이 표시됩니다.
- 다이얼로그를 수동으로 숨긴 상태에서는 클릭/`Enter`/`Space` 진행 입력을 잠가 실수로 대사가 넘어가지 않게 합니다.
- 시스템 숨김(챕터 로딩/게임 미로딩/컷신) 중에는 캐릭터/스티커 레이어 하단 inset 기준을 유지해, 첫 다이얼로그 표시 때 레이어 높이 점프를 방지합니다.
- 다이얼로그 수동 숨김은 하단 안전 inset을 `0`으로 갱신하고 `prompt-top` 기준선을 화면 바닥으로 내립니다. 다시 열면 실측 상단으로 복원하며, 기존 스티커는 숨기지 않고 필요한 잘림·충돌 보정만 수행합니다.
- 수동 숨김 중에도 `prompt-top`의 크기 제한에는 마지막 읽기 inset을 사용하므로 인물 크기는 유지되고 기준선만 이동합니다.
- 선택지(`choice`)가 열리면 첫 옵션에 자동 포커스되며, Enter/Space 키로 옵션을 선택할 수 있습니다.
- 입력 게이트(`input`)는 값이 비어 있으면 제출 버튼 라벨을 `모르겠다`로 표시합니다. (입력 후에는 `확인`) 정답 없이 받는 자유 입력(이름 등)은 빈 채로 내면 `defaultValue`가 들어가므로, 버튼이 `‘한솔’로 하기`처럼 기본값을 그대로 보여 줍니다.
- 입력 게이트(`input`)에서 마지막 오답 메시지(정답 안내 단계)에 도달하면 입력창에 정답 값이 자동으로 채워집니다.
- 모바일 환경(터치/coarse pointer)에서는 `input` 게이트 진입 시 입력창 자동 포커스를 건너뛰어 가상 키보드가 즉시 열리지 않도록 합니다.
- `sticker.inputLockMs`는 새 아이템이나 변경된 스티커 표시 직후 지정 시간(ms) 동안 `input/choice` 제출을 잠급니다. 완전히 같은 ID·그림·배치·연출의 재선언은 잠금을 반복하지 않습니다.
- 스티커 `enter/leave` 이펙트의 `duration` 사용자 지정은 제거되어, 엔진 기본 시간(enter `280ms`, leave `220ms`)으로 고정됩니다.
- `say.text`의 다중 `<speed=...>...</speed>` 구간을 순차 해석해, 한 문장 안에서도 구간별 타이핑 속도를 다르게 적용합니다.
- `say.delivery`는 8종 감정 프로필과 표정/캐릭터 `defaultDelivery` 기반 자동 추론으로 대사 속도·문장부호 호흡·입력 글자 반응을 조절합니다.
- `say.channel`로 인물 대사·서술·기록·시스템 안내를 서로 다른 대화창과 스토리 기록으로 구분합니다.
- `say.when`으로 현재 상태·인벤토리에 맞는 대사만 재생해 이전 선택과 단서를 뒤 장면에서 회수할 수 있습니다.
- `say.wait`(ms)를 지정하면 해당 대사 시작 시점부터 지정 시간 동안 진행/스킵 입력을 잠급니다.
- `say.unskippable: true`를 지정하면 해당 문장의 타이핑이 끝날 때까지 즉시 완성/진행 입력을 잠급니다.
- `say.autoAdvance`(ms)를 지정하면 트레일러/키오스크형 대사를 입력 없이 자동 진행합니다.
- `choice.timeoutMs`와 `timeoutOptionIndex`로 제한시간 선택 및 만료 분기를 구성할 수 있습니다.
- `choice.options[].when`으로 현재 상태·인벤토리에 따라 선택지를 숨기거나 공개할 수 있습니다.
- Live2D 캐릭터 로딩은 `easy-cl2d` + 번들 자산(`src/assets/third-party/live2d/live2dcubismcore.min.js`) 조합으로 동작합니다.
- 현재 Live2D 실행은 Cubism 5 모델(`moc3 v6`, `model3.json`)을 포함해 Cubism Core 호환 범위를 기준으로 렌더링합니다.
- 코어 스크립트는 Vite 번들 URL(`?url`)로 로드해 정적 공개 경로 의존 없이 캐시 버스팅을 적용합니다.
- Cubism Core v53에서 `renderOrders` 구조가 달라진 케이스를 위해 런타임 호환 패치를 적용해 `easy-cl2d` 렌더러 크래시(`undefined[0]`)를 방지합니다.
- Live2D 캐릭터의 중앙 배치는 CSS `transform` 기반 오프셋을 제거해 포인터 추적 좌표(클릭/드래그 시 시선 반응) 불일치를 줄였습니다.
- Live2D 포인터 좌표는 캔버스의 `getBoundingClientRect()` 기준 로컬 좌표로 보정하고, 드래그 시작 지점이 캔버스 내부일 때만 추적하도록 조정해 `left/center/right` 위치 간 시선 추적 오차를 줄였습니다.
- Live2D 캔버스 리사이즈는 `devicePixelRatio`를 반영한 실제 드로잉 버퍼 크기를 사용해 고해상도 화면에서 입력 좌표와 렌더 좌표 불일치를 완화합니다.
- Live2D 로더는 URL 게임에서 모델 디렉터리 기준 상대 참조를 우선 사용하고, ZIP(blob) 로딩에서는 blob 참조를 상대 키로 재작성해 텍스처/모션 경로를 안정화합니다.
- 챕터 프리로드는 `model3.json` 내부 참조(`Moc/Physics/Pose/UserData/DisplayInfo/Textures/Expressions/Motions`)까지 확장해 Live2D 본 로딩 지연을 줄입니다.
- Live2D 로딩 전에 `moc3`/첫 텍스처를 선검사하고, 장시간 로딩 정체 시 상태 코드(`state`)와 텍스처 카운트 진단 메시지를 표시합니다.
- `src/assets/third-party/live2d/*`에는 Live2D 별도 라이선스가 적용됩니다. 가져온 모델의 고지 문구는 게임의 `config.yaml.legalNotices`에 설정할 수 있습니다.
- YAVN은 ZIP으로 임의 Live2D 모델을 받을 수 있으므로 배포 형태에 따라 Live2D의 “확장 가능한 애플리케이션” 심사·계약 대상일 수 있습니다. 공개 전에 공식 SDK 라이선스 조건을 확인해야 합니다.
- 전체 라이선스/배포 고지는 [`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), Live2D 원문/재배포 참고 파일은 `assets/licenses/live2d/`, SUITE OFL 전문은 `assets/licenses/fonts/LICENSE`에 보관합니다.
- 비디오 컷신 재생 중 탭 전환/브라우저 포커스 이탈 후 복귀하면 자동으로 재생 복구를 시도합니다. (`visibilitychange`, `focus`, `pageshow`)
- `HOLD TO SKIP` 게이지는 누름 해제 후 재시작 시 0%부터 즉시 동기화되어 숫자 표시와 동일하게 진행됩니다.
- 시네마틱 느와르 HUD에 인물 초상이 데스크톱 36px, 모바일 32px로 표시되며, 막차의 승무원실 노크 소리(knock.wav)가 추가됐다.

이야기 지도는 현재 장면을 화면 가운데에서 보여주며, 지도 가장자리 밖에도 한 화면 이상의 여백을 두어 위·아래·좌우로 자유롭게 움직일 수 있습니다.

## 한·영 화면과 게임 지원 언어

[한국어 데모](https://yavn.vercel.app/) · [English demo](https://yavn.vercel.app/en/) · [English creator guide](docs/DEVELOPMENT_GUIDE.en.md)

야븐은 비주얼노벨·선택형 스토리 RPG 웹게임 만들기를 위한 엔진입니다. 목록과 엔진 조작 UI의 한·영 전환, 데모별 실제 지원 언어 표시, 언어명/코드 검색 및 언어 필터를 제공합니다. `launcher.yaml`에 `languages: [ko]`처럼 선언하세요. 작품의 대사·선택지는 창작자가 제공한 언어를 유지합니다. 한·영 제작 안내·초기 HTML·게임별 구조화 데이터·canonical/hreflang·사이트맵을 함께 빌드합니다. [SEO 기록](docs/SEO.md).

게임별 검색 페이지의 HTML/OG/구조화 데이터 언어도 실제 `languages` 선언에서 생성되며 플레이 시작 후에도 유지됩니다.

영어 작품은 검색 설명·대표 이미지 설명을 생략해도 영어 기본 문구로 생성합니다. 작품이 선언한 실제 언어를 기준으로 하며 화면 언어와 구분합니다.

## First-screen presentation

Public launcher/game HTML keeps its useful search/no-JavaScript content, but includes critical startup styling so it is never shown as a raw text dump before the engine mounts. The launcher preloads its existing local SUITE font; the static creator guide uses the same font. Story/game state and controls are unchanged.

## 기여와 게임 목록 등록

개발 환경·협업·검증·PR 절차는 [기여 가이드](CONTRIBUTING.md)를 따릅니다. 새 작품은 [게임 등록 가이드](docs/ADDING_A_GAME.ko.md)의 실행 가능한 최소 템플릿에서 시작할 수 있습니다. ZIP 업로드는 로컬 플레이이며 공개 목록 등록에는 PR 검토·병합·배포가 필요합니다.

서재에서 제목·태그·작가·언어를 함께 검색할 수 있습니다. 공백으로 나눈 검색어를 모두 포함하는 작품을 찾으며 전각 문자도 지원합니다.


### Night train dialogue

The `cinematic-noir` template keeps a dark dialogue surface as the speaker changes. In 막차, a reversed musical phrase signals a rewind. Use the labelled action to continue from the surviving clues.

### 선택지에서 단서 대조

`choice.evidence`는 문자열 ID 1개나 비어 있지 않은 문자열 배열을 받습니다. `inventory`에 선언한 단서 중 획득하고 설명이 있는 것만 표시되며, 여럿이면 선택 전에 단서 대조 화면으로 펼쳐 볼 수 있습니다.
