# YAVN (야븐) 개발 가이드

## 기여와 게임 목록 등록

[기여 가이드](../CONTRIBUTING.md)에서 개발 환경과 협업·PR 절차를, [게임 등록 가이드](ADDING_A_GAME.ko.md)에서 최소 패키지 복사부터 메타데이터·검수·출처 기록·공개 목록 제출까지 확인할 수 있습니다. 실행 가능한 독립 시작점은 `examples/game-template/`입니다.

이 문서는 YAML V3 기준의 제작/유지보수 가이드입니다.

작품 대사를 편집할 때는 [인물·관계·장면 상태 자료](NARRATIVE_CONTEXT.ko.md)를 먼저 읽습니다. `node scripts/narrative-context.mjs --check`로 모든 화자와 관계 참조를 확인하고, `--game`·`--scene`으로 해당 장면의 실제 대사와 조건부 사실을 함께 조회할 수 있습니다.

## 2026-12-28 변경 기록 — 배경 구도와 대사 음성

세로 화면에서 인물의 얼굴이나 단서가 잘리면 `base.yaml`의 `assets.backgroundFocusX`에 배경 ID와 가로 위치를 적습니다. 값은 CSS의 `object-position`과 같이 0이 왼쪽, 50이 중앙, 100이 오른쪽입니다. 값이 없는 배경은 중앙을 유지합니다. 배경이 교차하는 동안에도 각 그림의 구도를 따로 유지합니다.

```yaml
assets:
  backgrounds: {wall: art/wall.webp}
  backgroundFocusX: {wall: 90}
  sfx: {wallAsk: audio/wallAsk.wav}
```

장면의 대사에 `say: {speakerName: 진, text: "자냐?", voice: wallAsk}`를 쓰면 플레이어의 AUTO는 낭독이 끝날 때까지 기다립니다. 직접 다음 대사로 넘어가면 음성이 멈춥니다. 재생 오류가 발생하거나 재생 위치가 6초 동안 그대로면 자동으로 진행합니다. 작가가 직접 지정한 `autoAdvance` 시간은 유지합니다.

## 2026-12-28 변경 기록 — 획득 연출과 기본 효과음

`get`으로 소지 여부가 바뀔 때 물건의 이름과 그림을 잠시 보여 주고 `pickup`을 재생합니다. 이미 가진 물건이나 저장을 불러올 때 복원한 물건은 다시 알리지 않습니다. `use`로 사용한 뒤 다시 얻으면 새로 알립니다.

`sceneLabels: intro`에서는 첫 장면 이후 장소 이름이 달라지면 `move`, 시간 표기가 ‘다음 날’, ‘이튿날’, ‘next day’로 바뀌면 `nextDay`가 납니다. 둘이 겹치면 날짜 전환만 울립니다. 장소 이름이 같은 카메라 전환은 조용합니다. 시각을 직접 관리하는 대본에서는 원하는 시점에 `sound: nextDay`를 씁니다.

기본음은 `pickup`(획득), `move`(발걸음), `nextDay`(종이와 종), `inspect`(셔터), `confirm`(스위치), `knock`(노크 두 번)입니다. `sound: knock` 또는 `say: {text: "문이 잠겼다.", sound: confirm}`처럼 사용합니다. `assets.sfx`에 같은 이름으로 파일을 등록하면 그 소리를 우선합니다. 음량은 설정의 효과음 항목에서 조절합니다. [열차 데모](../public/game-list/signal/0.yaml)에서 실제 사용 예를 볼 수 있습니다.

## 2026-12-21 변경 기록 — 조사 그림 전체 보기

선택지에 `investigation: { width: 760, height: 504, image: shop_inside }`를 쓰면 대화창 위에 조사 그림 전체가 보입니다. `image`는 `assets.backgrounds`의 키입니다. 각 지점의 `at`는 해당 그림에서 가로와 세로를 각각 100으로 본 좌표입니다. 예시는 [수선 첫 장](../public/game-list/suseon/0.yaml)의 `c1_look`입니다. `image`를 생략하면 기존처럼 무대 배경에 번호가 표시됩니다.

## 2026-12-21 변경 기록 — 첫 대사 전 안내와 어절 단위 진행

- `sceneLabels: intro`는 대화, 선택, 입력을 시작하기 직전에 시각과 장소를 두 줄로 보여 줍니다. 공개 데모와 대본 모드가 이 방식을 씁니다. 기존 YAML의 기본값은 상단 자막입니다.
- 《삼도천 3번 창구》는 심사 선택지에 `promptHeight: 430`을 지정해 명부 위에 민원인의 얼굴을 남깁니다. 화면 폭 900px 이상에서는 진술과 도장 버튼을 나란히 놓습니다.
- 공개 데모는 어절 단위로 진행합니다. 《무원》의 검안, 《삼도천 3번 창구》의 도장, 《수선》의 배달처럼 직접 고르는 곳에서는 대사 넘기기가 멈춥니다.
- `textUnit: word`는 띄어쓰기 기준으로 한 어절씩 표시합니다. 첫 어절은 즉시 보입니다. 클릭이나 Enter, 스페이스를 누르면 다음 어절을 표시하고 남은 어절 간격을 최대 48ms로 줄입니다. 줄 끝에서 다시 누르면 다음 줄로 넘어갑니다. 표시 중에는 이 동작이 `clickToInstant`보다 우선합니다. 기본값 `grapheme`은 기존 글자 단위 진행입니다. `wait`와 `unskippable`은 두 방식 모두에 적용합니다.

## 2026-12-17 변경 기록 — 순찰 시간과 진행 상황

`rail`의 `desk.clock`에는 남은 분을 담은 변수 이름을 쓴다. 해당 변수의 단일 `gte` 조건값을 이동 비용으로 표시하므로 도착 장면에서 같은 분량을 빼야 한다. 미리보기는 변수를 바꾸지 않는다. 검표와 배달은 `slots`에서 사라진 항목 수를 표시한다. 취소 버튼이나 Esc로 후보 선택을 해제한다.

## 2026-12-17 변경 기록 — 선택 전에 자료 검토하기

시간제한이 없는 일반 선택에 `choice.desk`를 지정한다. `title`은 제목, `notes`는 한 줄 이상의 기록이다. `kind`에 따라 노선(`rail`), 증거 검토(`verdict`), 세탁소(`laundry`), 입국 심사(`registry`)를 쓴다. 장면 안에서 다른 후보를 눌러도 확정 전까지는 경로와 소지품이 바뀌지 않는다. 저장을 불러오면 확정 전 선택부터 다시 검토한다.

검표와 배달에서는 `desk.slots`에 처음부터 공개할 이름을 순서대로 적으면 해당 선택지가 사라진 자리에 검표 완료 또는 빈 옷걸이가 남는다. 선택지의 `deskLabel`은 지도와 꼬리표의 짧은 이름이고 `deskDetail`은 선택 후 확정 전에 보이는 설명이다. 증거 검토에서는 기록의 제목과 본문을 `｜`로 구분하면 접어 둘 수 있다. 선택지 본문이 보유한 소지품 이름과 같으면 해당 그림과 설명도 확인할 수 있다.

심사에서는 기록 네 개를 명부 이름, 명부 날짜, 본인의 이름 진술, 날짜 진술 순으로 둔다. 마지막 두 선택지는 통과와 반려다. 두 도장은 항상 보이게 하고 그 앞에 다시 묻는 질문을 둔다. 질문은 바로 실행된다. 판정은 기존 대본의 분기가 맡는다.

## 2026-12-02 변경 기록 — 인물 음성, 갤러리 음악, 등장 위치

- `say.voice`에 `assets.sfx`의 키를 적으면 그 대사와 함께 목소리가 나옵니다. 효과음(`say.sound`)과 달리 한 번에 하나만 나오고, 다음 줄로 넘기거나 건너뛰기 중이면 끊깁니다. 음량은 효과음 음량을 따릅니다.
- 갤러리에 「음악」 칸이 생겼습니다. `assets.music`의 곡 가운데 이야기에서 한 번 나온 곡만 열리고, 누르면 이야기 음악을 잠시 멈추고 그 곡을 들려 줍니다. 곡 제목은 `assets.musicLabels`(`{ 음악 id: 제목 }`)에 적습니다. 없으면 "음악 1"처럼 번호로 보입니다.
- 새로 무대에 서는 인물은 등장 연출 길이와 상관없이 항상 자기 자리에서 나타납니다. 등장 효과가 `none`이거나 '동작 줄이기' 설정일 때 숨어 있던 자리에서 미끄러져 오던 문제를 고쳤습니다.
- 무대에 남아 있는 인물이 한 줄 동안만 `with`에서 빠지면(해설 한 줄 등) 나머지 인물은 자리를 지킵니다. 두 줄 넘게 빠져 있으면 그때 가운데로 다시 섭니다. 예전에는 남은 인물이 가운데로 갔다가 다음 줄에 바로 돌아왔습니다.

## 2026-12-01 변경 기록 — 관계 지표

- `config.yaml`의 `meters`에 숫자 상태 변수를 적으면 플레이어에게 보이는 지표가 됩니다. 값이 바뀌는 순간 무대 위에 "이름 ●●○ +1" 알림이 잠깐 뜨고, 메뉴의 「관계」 탭에 인물 초상과 함께 현재 값이 보입니다. 범위가 10 이하면 점으로, 넘으면 막대로 그립니다.
- `meters`의 키는 `state`에 숫자로 선언한 변수 이름이어야 하고, `char`는 등록된 인물이어야 합니다. 지표를 선언하지 않은 게임에는 탭이 생기지 않습니다.

```yaml
# config.yaml
meters:
  trust_dowon:
    name: "판관 도원의 믿음"
    char: 도원        # 초상을 보여 줄 인물 (선택)
    max: 3            # min은 생략하면 0
    note: "검안을 틀림없이 해낼 때마다 쌓인다."
```

- 「무원」에는 도원·여금의 믿음을, 「막차」에는 남은 통화 수를 선언했습니다. 대본 모드에서는 머리말에 `관계 믿음: 도원, 최대 3`처럼 씁니다.

## 2026-12-01 변경 기록 — 갤러리와 빠른 저장

- 메뉴에 「갤러리」 탭을 추가했습니다. 결말은 찾은 것만 제목과 문장이 보이고, 그림은 `assets.backgrounds`에 선언한 배경·소품 가운데 플레이어가 실제로 본 것만 열립니다. 작가가 따로 설정할 것은 없습니다. 본 그림 기록은 저장과 별개로 브라우저에 게임별로 남아 새로 시작해도 유지됩니다.
- 대화창에 「빠른 저장」·「불러오기」 버튼을 추가했습니다. 단축키는 `Q`(저장)와 `L`(불러오기)입니다. 빠른 저장은 수동 저장 세 칸과 별개의 한 칸이고, 시작 화면의 「이어하기」가 고르는 가장 최근 저장에도 포함됩니다.
- 엔진 API: `quickSave()`, `loadSaveSlot('quick')`, `getSeenPictureIds()`.

## 2026-12-01 변경 기록 — 대본 모드

- `config.yaml` 없이 `story.txt` 하나만 있는 폴더나 ZIP을 엽니다. 대사집 형식의 글을 엔진이 YAML V3 문서로 바꿔 실행하고, 없는 그림은 임시 그림으로 채웁니다. 문법은 [대본 모드](SCREENPLAY.ko.md)에 있습니다.
- `public/game-list/<폴더>/story.txt`만 있는 게임도 서재 카드·검색 페이지·사이트맵·오프라인 저장에 들어갑니다. 빌드 스크립트는 `scripts/screenplay-node.mjs`로 앱과 같은 변환기를 씁니다.
- 변환기는 `src/screenplay.ts`의 `compileScreenplay`이고 부작용이 없습니다. 예시는 `examples/screenplay/story.txt`, 확인은 `src/screenplay.test.ts`입니다.

## 2026-11-26 변경 기록 — 장소가 바뀌면 인물도 함께 나간다

- 배경이 다른 그림으로 바뀌면 보이던 인물이 옛 장소와 함께 사라집니다. 전에는 새 배경이 녹아드는 동안 옛 인물이 그 위에 서 있다가, `with` 없는 다음 줄에서 다시 나타나곤 했습니다.
- 같은 방에서 각도·조명만 바꿀 때는 `bg`에 `keepCast: true`를 씁니다. 자세한 규칙은 [9-0) 장면 전환과 공격 연출](#9-0-장면-전환과-공격-연출)에 있습니다.
- `move: exit`로 걸어 나간 인물은 다음 줄에 없어도 화면 끝까지 걸어간 뒤 사라집니다. 전에는 몇 걸음 만에 꺼졌습니다.

## 2026-11-25 변경 기록 — 잠긴 채 보이는 선택지

- 선택지 옵션에 `requires`·`lockedText`를 추가했습니다. 조건이 맞지 않으면 옵션이 숨지 않고 잠긴 채 보이며, 누르면 무엇이 모자란지 `lockedText`로 알려 줍니다. 목록형과 화면 탐색(`explore`) 모두 지원합니다. 자세한 규칙은 [잠긴 채 보이는 선택지](#잠긴-채-보이는-선택지-requires--lockedtext)에 있습니다.
- 화면 탐색에 목록형 출구가 함께 있으면 출구를 한 줄에 나란히 놓고(좁으면 줄바꿈), 잠긴 이유 줄이 잘리지 않도록 대화창을 236px까지 늘립니다. 그래도 넘치면 선택 영역만 스크롤됩니다.
- ERASE 2장 「그날 밤」을 이 문법으로 만든 탐색 장면으로 바꿨습니다. 봉투를 읽어야 베란다 수납장이 열리고, 퇴원 확인서를 얻어야 정림의원을 찾아볼 수 있습니다.

## 2026-11-25 변경 기록 — 휴대폰 메시지 '안 읽음' 숫자

- `channel: message` 줄의 `say.unread`로 한국 메신저처럼 말풍선 옆에 작은 노란 숫자를 띄웁니다. `unread: true`는 `1`, 숫자(`unread: 32`)는 그 숫자(단톡방의 안 읽은 인원)를 표시합니다. 생략하거나 `false`·`0`이면 표시하지 않습니다. 0 이상 999 이하의 정수만 받으며, `message`가 아닌 채널에 쓰면 검증 오류입니다.
- 숫자는 말풍선 바깥 아래 모서리 옆에 붙습니다. 보낸 말풍선(`side: me`)은 왼쪽, 받은 말풍선(`side: them`)은 오른쪽입니다. 캡션 없이 사진·영상만 보낸 메시지에도 붙습니다. 화면 낭독기는 `읽지 않음`(여러 명이면 `32명 읽지 않음`)으로 읽습니다.
- 숫자는 대사 기록(`StoryLogEntry.unread`)에 함께 저장되어 저장·불러오기, 이야기 지도 복원 뒤에도 같은 말풍선에 남습니다. 답장이 와도 저절로 줄거나 사라지지 않습니다. 기존 저장과 YAML은 그대로 동작합니다.
- 예시는 [9-4-3) 자막 카드와 휴대폰 메시지 채널](#9-4-3-자막-카드와-휴대폰-메시지-채널)과 `sample.yaml`의 `phone_unread` 장면에 있습니다.

## 2026-11-13 변경 기록 — 설치형 웹앱(PWA)과 오프라인 플레이

- **설치:** 빌드할 때 `scripts/pwa.mjs`(Vite 플러그인, 의존성 없음)가 `manifest.webmanifest`(`야븐 YAVN`/`야븐`, standalone, 테마 `#183e36`, 배경 `#f7f5ee`)와 favicon 표식으로 그린 PNG 아이콘(192·512·maskable 512·apple-touch 180)을 `dist`에 씁니다. `index.html`의 `<!-- yavn:pwa -->` 블록에 manifest·apple 태그가 있어 게임별 SEO 페이지에도 그대로 들어갑니다.
- **서비스 워커:** `src/pwa/sw.ts`를 같은 플러그인이 `dist/sw.js` 한 파일로 묶습니다. 캐시 버전은 빌드 커밋(`0.2.0-abc1234`)이고, 앱 셸(`/`, Live2D를 뺀 해시 청크·폰트·효과음, 아이콘)을 미리 받습니다. 요청별 규칙은 `src/pwa/swStrategy.ts`에 모여 있습니다. 페이지 요청은 네트워크 우선(3.5초)·실패 시 그 게임 페이지나 셸, `/version.json`은 항상 네트워크(오프라인이면 그냥 실패해 업데이트 확인을 건너뜀), `/game-list/index.json`과 게임 `*.yaml`·`*.json`은 네트워크 우선·캐시 대체, 게임 그림·소리는 게임별 캐시(`yavn-game-<id>`)에서 먼저 주고 뒤에서 갱신합니다. 캐시에서 주는 음원은 Range 요청에 206으로 답합니다.
- **새 버전 반영:** 새 워커는 스스로 활성화하지 않습니다. `/version.json`이 새 빌드를 알리거나 새 워커가 설치를 마치면 기존 `UpdateBanner` 하나만 뜹니다. `지금 반영`은 자동 저장을 마친 뒤 대기 중인 워커에 `SKIP_WAITING`을 보내고, 제어권이 넘어오면(`controllerchange`, 최대 4초) 새로고침합니다. 이전 빌드의 셸·런타임 캐시는 새 워커가 활성화될 때 지웁니다. 개발 서버에서는 워커를 등록하지 않고 남아 있던 워커를 해제합니다.
- **오프라인 저장:** 빌드가 게임마다 `game-list/<id>/offline.json`(파일 경로·크기·해시, 전체 해시)을 만듭니다. 서재의 `오프라인 저장`은 이 목록을 4개씩 받아 게임 캐시에 넣고 마지막에 저장 표식을 남깁니다. 전체 해시가 바뀌면 `업데이트 있음`이 뜨고 바뀐 파일만 다시 받습니다. 저장 공간이 모자라면 안내 문구를 보여 줍니다. 20MB를 넘는 게임은 저장을 제공하지 않습니다.
- **작품 `version`을 꼭 올려 주세요:** 게임 내용을 바꾸면 `config.yaml`의 `version`도 올립니다. 오프라인 캐시는 파일 해시로 바뀐 걸 알아채지만, 플레이 중인 사람에게 `이 작품 내용이 바뀌었어요` 안내와 저장 버전 비교는 `version`을 기준으로 합니다. 버전이 그대로면 오프라인으로 저장한 사람은 바뀐 줄 모르고 예전 내용을 계속 플레이할 수 있습니다.
- `vercel.json`: `sw.js`·`manifest.webmanifest`·`offline.json`에 `Cache-Control: no-cache`, `sw.js`에 `Service-Worker-Allowed: /`, manifest에 `application/manifest+json`을 붙였습니다.

## 2026-11-13 변경 기록 — 버전 표시, 새 배포 알림, 저장 개편, 죽음 뒤 복귀

- **버전 표시:** 빌드할 때 `package.json` 버전(현재 0.2.0), 짧은 커밋(`VERCEL_GIT_COMMIT_SHA` → `git rev-parse --short HEAD` → `dev`), 빌드 시각을 `__YAVN_BUILD__`로 번들에 넣고 같은 값을 `dist/version.json`(`{ build, commit, builtAt }`)으로 내보냅니다(`scripts/build-identity.mjs`). 개발 서버도 `/version.json`을 응답합니다. 시작 화면과 시스템 탭에 `앱 v… · 커밋 · 작품 v…`를, HUD에 작은 버전 표식을 둡니다.
- **새 배포 알림:** 플레이 중 5분마다, 그리고 탭이 다시 보일 때 `/version.json`과 `/game-list/index.json`을 `no-store`로 확인합니다. 앱이 바뀌면 `지금 반영`/`나중에`를, 작품 `version`이 바뀌면 `처음부터 새 버전으로`/`이어서 하기`/`나중에`를 띄웁니다. 대사가 타이핑되는 중에는 띄우지 않고 다음 선택지나 대사 대기 때 보여 줍니다. 자동 새로고침은 하지 않습니다.
- **자동 저장은 항상 켜짐:** 플레이어 토글과 `config.yaml.autoSave`는 더 이상 동작에 영향을 주지 않습니다. 기존 설정·config에 남은 값은 그대로 읽히며 무시됩니다. 커서가 `gameOver` 액션으로 갈 때는 자동 저장하지 않고, 게임오버가 나면 자동 저장을 원인 선택 직전 상태로 바꿔 둡니다. 그래서 `이어하기`가 죽은 자리로 열리지 않습니다.
- **이어하기 규칙 하나로 통일:** 시작 화면, 런처의 `이어서` 배지, 로더 모두 자동·수동 1–3·챕터 저장 가운데 `savedAt`이 가장 최근인 것을 엽니다.
- **수동 저장 3칸:** 장 제목, 마지막 대사와 화자, 상대 시각(방금·12분 전·어제)을 보여 줍니다. 덮어쓰기와 지우기는 한 번 더 확인합니다. 자동 저장도 시스템 탭에서 바로 불러올 수 있습니다. 백업 가져오기는 넣을 칸을 고르게 하며, 백업 내보내기는 더 이상 1번 칸을 덮어쓰지 않습니다.
- **이전 버전 저장:** 저장의 `gameVersion`이 현재 작품 버전과 달라도 버리지 않습니다. 시작 화면(또는 시작 화면이 없을 때 로딩 전 화면)에서 `이전 버전(v1.0.0)에서 저장한 기록이에요. 이야기가 바뀌어 위치가 다를 수 있어요.`를 보여 주고 `처음부터`/`그래도 이어하기`를 고르게 합니다. 저장한 scene·action이 없어졌으면 변수·소지품·기록은 유지한 채 그 장의 처음에서 이어갑니다. 이야기 지도도 지우지 않고 이전 버전 기록이 섞여 있다고 표시하며, 현재 YAML에 같은 위치가 남은 지점만 다시 갈 수 있습니다. 제목이 다른 게임의 저장은 계속 거부합니다.
- **죽음 뒤 복귀:** 게임오버 화면의 첫 버튼은 `마지막 선택으로 돌아가기`이며 지도를 거치지 않고 원인 선택(`recoverToChoice`가 있으면 그 선택, 없으면 마지막 선택)으로 선택 직전 상태 그대로 돌아갑니다. 지도에서 죽음·게임오버 노드는 다시 갈 수 없고, 죽은 상태로 지도를 열면 원인 선택 노드를 미리 고르고 `죽음의 원인` 표시를 붙입니다. 선택지 직결 죽음과 `goto` 뒤 `gameOver` 액션 모두 같습니다. 불러오기·지도 이동은 선택 복구 기록을 지우지 않고 복원한 지점 뒤의 기록만 잘라 냅니다.
- 저장 `schemaVersion`은 2 그대로이며 `chapterTitle`만 선택 필드로 추가했습니다.

## 2026-10-27 변경 기록 — 방문 기록만 표시

- 이야기 지도에는 누적 방문 기록이 있는 장면과 장만 표시합니다. 미방문 장면의 빈 카드나 미방문 장의 탭도 표시하지 않습니다.
- 연결선과 상세 경로는 실제 이동 기록이 있는 것만 표시합니다. 양 끝 장면을 방문했더라도 지나지 않은 연결선이나 같은 목적지의 미선택 옵션은 표시하지 않습니다.
- 되돌리기·새 회차에서도 이전에 방문한 장면의 누적 기록은 유지합니다. DSL 문법 변경은 없습니다.

## 2026-10-13 변경 기록 — 현재 위치와 분기 방향, 덕만 문체

- 지도는 로딩 완료 후 실제 뷰포트를 측정해 현재 노드를 즉시 중앙에 놓습니다. 끝 노드도 중앙에 놓일 수 있게 반 화면 여백을 확보합니다. 확대·축소, 모바일 크기 변경, 다른 장에서 현재 위치로 복귀할 때도 같은 좌표식을 사용합니다.
- 지도 현재 위치는 누적 아카이브의 마지막 지점보다 살아 있는 엔진 커서를 우선합니다. 선택지에 직접 연결된 사망만 같은 커서의 별도 사망 노드를 사용합니다.
- 순환의 복귀선을 제외한 전진 경로 순서로 열을 배치해 합류점이 선행 장면보다 뒤에 오게 합니다. 모든 연결선에 진행 화살표를 붙이고, 같은 목적지로 가는 선택도 원문 옵션 순서의 번호와 별도 선을 가집니다. 복귀선과 긴 연결선은 카드 바깥으로 지나갑니다.
- 상세 패널은 발견한 경로의 다음 지점, 앞선 갈림길 복귀, 사망·결말을 구분합니다. 아직 선택하지 않은 길의 문구와 미발견 도착지 내용은 계속 가립니다. 같은 장면 합류가 동일한 수치 결과를 보장하지 않음을 안내합니다.
- 덕만 12장 전체에서 대사·서술·질문·사망 후 문구 723곳을 편집했습니다. 모든 인물 발화 324개를 다시 쓰고, 공식 석상과 사적인 대화의 높임말을 구분했습니다. 기록을 제외한 서술은 소설의 장면 호흡으로, 감각과 속말은 덕만 시점으로 유지합니다. 장면·액션 순서와 선택지 문자열, 조건·수치·아이템·저장 버전은 바꾸지 않았습니다.
- DSL 문법 변경은 없습니다. 기존 조사 재시도와 11개 엔딩 분기 검증을 유지합니다.

## 2026-10-08 변경 기록 — 챕터 이야기 지도

사망/엔딩의 첫 후속 행동을 **이야기 지도 펼치기**로 통일했습니다. 기존 저장·복구와 크레딧은 지도의 보조 메뉴에서 열 수 있습니다. 플레이 중에는 HUD로 접근합니다.

- `chapterTitle?: string`(1–100자)은 챕터 YAML 최상위, `scenes.<id>.title?: string`(1–120자)은 장면 제목입니다. 생략하면 챕터 번호와 장면의 첫 대사/선택문을 사용합니다. 선덕여왕 12장은 게임 바이블의 장 제목을 사용합니다.
- 그래프는 장면 진입점과 선택/입력/사망/엔딩을 노드로 만들고 `goto`, `branch`, 선택·입력의 이동, script 순서, 다음 장 이동을 연결합니다. 챕터 경로 분기는 대상 시퀀스의 YAML까지 읽으며 순환 참조는 중복 로딩하지 않습니다.
- 지도 로딩은 게임 액션을 실행하지 않습니다. 전체 챕터 구조를 읽되 그림은 해금한 노드에만 지연 로딩합니다. 미방문 장과 장면, 실제로 지나지 않은 연결선은 표시하지 않습니다.
- `:story-map` 저장은 기존 자동/수동 슬롯과 분리됩니다. 누적 방문·선택·연결선과 노드 진입 당시의 복원 스냅샷을 저장하며 게임 제목/버전을 검증합니다. 반복된 이야기/선택 기록은 참조 풀로 중복 제거합니다. 되돌리기와 새 회차는 누적 발견을 지우지 않습니다.
- 재방문 스냅샷은 그 지점에 가장 최근 도착한 당시의 상태입니다. 복원 시 현재 소지품/관계값을 섞지 않습니다. 지도에서 다른 지점을 이어가면 현재 플레이 위치가 그 지점으로 바뀝니다. 기존 수동 저장 슬롯은 유지합니다.
- **생존 중 되돌리기 수정:** 사망·엔딩 여부와 관계없이 지도에서 이전 장면으로 돌아갑니다. 이전 버전 저장에 장면별 스냅샷이 없으면 실제 선택·입력 기록을 시간순으로 따라가 상태를 재구성합니다. 반복 선택, 챕터 이동, 조건 분기, 소지품 증감까지 계산하며 최종 상태가 실제 저장과 일치할 때만 복원점을 추가합니다. 이 계산은 화면·소리·현재 플레이 상태를 변경하지 않습니다. 기존 챕터 저장과 전체 선택 복구 기록도 이관합니다. 기록이 손상되거나 누락되어 경로를 확인할 수 없는 경우에는 임의의 상태를 만들지 않습니다.
- 자동 저장 해제/브라우저 저장 실패 시 세션의 지도와 복원은 계속 동작하며 지도에서 보관 제한을 알립니다. 기존 JSON 백업은 현재 진행용이며 전체 누적 지도 아카이브를 포함하지 않습니다.
- 지도는 장면 타이머·선택 제한시간·자동 진행·영상 재생을 일시정지하고 뒤의 게임 화면을 `inert`로 처리합니다. Escape/닫기, 포커스 순환, 마우스 드래그, 터치 스크롤, 배율 조정, 모바일 세로·가로 레이아웃을 제공합니다.

예시 (`sample.yaml`에도 `chapterTitle`을 추가):

```yaml
chapterTitle: 첫 번째 밤
script: [{scene: opening}]
scenes:
  opening:
    title: 닫힌 문
    actions:
      - say: {text: 문밖에서 발소리가 들린다.}
```

## 1) 빠른 시작

```bash
pnpm install
pnpm dev
```

- 권장 런타임: Node.js `22.13+` (배포·CI는 `22.x`, pnpm `11.x`)
- Vercel 빌드도 `corepack pnpm`을 사용해 `package.json`에 고정된 pnpm `11.21.0`을 실행합니다.
- pnpm 11은 `package.json.pnpm` 설정을 읽지 않으므로 의존성 설치 스크립트 허용 목록을 `pnpm-workspace.yaml`의 `allowBuilds`에 둡니다. 현재는 `esbuild: true`만 허용합니다.
- `/`: YAVN 플레이그라운드 (대표 게임 쇼케이스/게임 라이브러리/ZIP 실행)
- `/game-list/:gameId`: `public/game-list/<gameId>/` 실행

## 1-1) 런처 게임 목록 메타 (Manifest V5)

- `predev`/`prebuild`에서 `scripts/generate-game-list-manifest.mjs`를 실행해 `public/game-list/index.json` + `public/sitemap.xml`을 생성하고, 이어서 `scripts/check-public-allowlist.mjs`로 `public` 허용 목록을 검증합니다.
- 최신 스키마는 `schemaVersion: 5`입니다.
- `games[]` 필드:
  - 기본: `id`, `name`, `path`
  - 확장: `author`, `version`, `summary`, `thumbnail`, `tags`, `showcase`, `legalNotices`, `chapterCount`, `seo`
- `seo` 루트 필드:
  - `title`, `description`, `keywords`, `gameTitles`, `gameCount`
- `chapterCount`는 게임 폴더 하위 전체 YAML 중 `config/base/launcher`를 제외한 챕터 파일 수를 기록합니다.
- 런처는 V1(`id/name/path`) manifest도 파싱하도록 하위 호환을 유지합니다.
- `games[].seo`는 `config.yaml.seo`를 우선 사용하고, 누락 값은 `launcher.yaml.summary/tags` 및 썸네일 fallback으로 보완됩니다.
- `games[].legalNotices`는 `config.yaml.legalNotices`에서 생성됩니다. 런처는 이 데이터만 읽으며 샘플 게임 ID별 표현 분기를 만들지 않습니다.
- sitemap의 `/game-list/<gameId>/` 항목은 manifest `games[].path`를 기준으로 자동 생성됩니다.
- `pnpm build`의 마지막 단계는 `scripts/generate-game-seo-pages.mjs`를 실행해 각 manifest 게임의 `dist/game-list/<gameId>/index.html`을 생성합니다.
- Vercel은 `/game-list/:gameId/` 요청을 해당 정적 HTML로 연결합니다. 검색/공유 크롤러는 클라이언트 JavaScript를 실행하지 않아도 게임별 `title`, `description`, canonical, Open Graph, Twitter Card, `VideoGame` JSON-LD를 받습니다.
- `seo.image`는 화면 에셋과 분리할 수 있으며, 소셜 미리보기 호환성을 위해 16:9 JPEG 또는 PNG를 권장합니다.

선택 메타 파일:
- `public/game-list/<gameId>/launcher.yaml` (선택)
- 허용 키: `summary`, `thumbnail`, `tags`, `languages`, `translations.en.summary`, `translations.en.tagline`, `showcase`
- 목록 카드의 한 줄 소개는 `config.yaml.startScreen.tagline`을 그대로 쓰고, 영어 문구만 `launcher.yaml.translations.en.tagline`에 적습니다.
- 이 파일은 런처 전용이며 엔진 DSL 스키마(`config/base/chapter`)와 분리됩니다.
- `launcher.yaml.thumbnail`이 없고 `config.yaml.startScreen.image`가 있으면 manifest 생성 시 해당 이미지를 기본 썸네일로 사용합니다.
- `showcase.label`은 캐러셀 상단 라벨, `backgroundColor`는 3/4/6/8자리 hex 배경색입니다.
- `showcase.image`는 `positionX/positionY(0..100)`, `scale(0.5..2)`, `offsetX/offsetY(-50..50)`를 지원하며 범위를 벗어난 숫자는 manifest 생성과 런타임 파싱에서 안전하게 보정됩니다.

예시:

```yaml
summary: "런처에 표시할 게임 설명"
thumbnail: "assets/ui/launcher-preview.jpg"
tags:
  - interaction
tagLabels:
  interaction: 상호작용
showcase:
  label: "INTERACTION DEMO"
  backgroundColor: "#171b24"
  image:
    positionX: 38
    positionY: 35
    scale: 1.08
    offsetX: 18
```

## 1-2) 게임 독립성 원칙

- URL 실행은 YAML을 `js-yaml`로 객체화한 뒤 `src/parser.ts`의 Zod 스키마/참조 검증, `src/engine.ts`의 공통 액션 실행, `src/store.ts`의 상태 갱신 순서로 처리합니다.
- ZIP 실행도 파일 공급 방식만 다르고 같은 파서와 엔진을 사용합니다.
- `src/App.tsx`는 게임 ID, 제목, 캐릭터명을 조건으로 렌더링하지 않습니다. 런처 구도는 `showcase`, 권리 고지는 `legalNotices`처럼 YAML에서 manifest로 전달된 공통 데이터만 읽습니다.
- `src/gameIndependence.test.ts`는 번들 샘플 ID와 과거 샘플 전용 태그/CSS 분기가 런타임에 다시 들어오는 것을 차단합니다.

## 1-3) Public 허용 목록 정책

- URL 게임 실행 호환을 위해 `public/game-list/**` 전체는 공개 경로로 유지합니다.
- `public` 루트 허용 파일은 `favicon.svg`, `robots.txt`, `sitemap.xml`입니다.
- 위 경로 외 파일은 `pnpm run check:public`에서 실패 처리됩니다.
- PWA 파일(`manifest.webmanifest`, `sw.js`, `icons/*.png`, `game-list/<id>/offline.json`)은 빌드 결과물에만 생성되므로 `public`에 추가하지 않습니다.
- 게임 런타임 비필수 파일(문서/라이선스/아카이브)은 저장소 루트 `assets/`로 이동해 관리합니다.

## 2) YAML V3 핵심 구조

YAML V3는 파일 역할을 분리합니다.

1. `config.yaml` (루트, 필수): 전역 유니크 값
2. `base.yaml` (폴더별, 선택): 공통 `assets`, `state`, `inventory`
3. 챕터 YAML (`0.yaml`, `1.yaml`, `routes/*/1.yaml` 등): `script`, `scenes`

레거시 `meta/settings` 포맷은 지원하지 않습니다.

## 3) `config.yaml`

허용 키:
- `title`
- `author` (`string` 또는 `{ name?, contacts? }`)
- `version`
- `seo`
- `legalNotices`
- `textSpeed`
- `autoSave` (선택, 더 이상 쓰이지 않음 — 자동 저장은 항상 켜짐)
- `clickToInstant`
- `ui`
- `startScreen`
- `endingScreen`
- `endings`
- `endingRules`
- `defaultEnding`

예시:

```yaml
title: "비 오는 료칸의 찻잔"
author:
  name: "uiwwsw"
version: "4.1"
seo:
  description: "검색/공유용 게임 설명"
  keywords:
    - 추리
    - 비주얼노벨
  image: assets/bg/title.png
  imageAlt: "대표 이미지 설명"
legalNotices:
  - id: third-party-character
    title: "제3자 캐릭터 고지"
    copyright: "© Example Rights Holder"
    text: "이 게임에서 사용하는 제3자 캐릭터의 출처와 이용 조건을 설명합니다."
    links:
      - label: "공식 이용 조건"
        href: "https://example.com/license"
textSpeed: 38
autoSave: true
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
      var: truth_point
      op: gte
      value: 4
    ending: true_end
defaultEnding: bad_end
```

노트:
- `endings/endingRules/defaultEnding`은 `config.yaml`에만 선언합니다.
- `ui.template` 허용값은 `cinematic-noir`, `neon-grid`, `paper-stage`입니다.
- `legalNotices`는 게임당 최대 12개입니다. 각 항목의 `id/title/text`는 필수이고 `copyright/links`는 선택이며, 중복 `id`는 파싱 오류입니다.
- 고지 링크는 `http` 또는 `https`만 허용하고 항목당 최대 8개까지 선언할 수 있습니다.
- URL과 ZIP 로더는 같은 고지 파이프라인을 사용합니다. 런처 대표 슬라이드/카드 배지, Start Gate, 시스템 탭, 엔딩 크레딧에서 공통 컴포넌트가 렌더링합니다.
- 고지는 라이선스나 이용 허락을 새로 부여하지 않습니다. 배포자는 원문 조건과 필요한 계약/허락을 별도로 확인해야 합니다.
- `ui`를 생략하면 기본 템플릿 `cinematic-noir`가 적용됩니다.
- `startScreen` 객체를 선언하면 기본 활성화(`enabled: true`)됩니다.
- `startScreen.showTitle`은 기본 `true`입니다. 타이틀 이미지에 게임명이 이미 포함된 경우 `false`로 설정하면 시각적 제목 오버레이만 숨기며 SEO 메타 제목은 유지합니다.
- `startScreen.titleColor`는 시작 화면 게임 제목의 CSS 색상입니다. `#ffe0a3`, `rgb(...)`, `oklch(...)` 등을 사용할 수 있고, 생략하면 `ui.template`의 제목색을 유지합니다.
- `startScreen.imagePosition`은 데스크톱 시작 이미지의 CSS `object-position`을 지정합니다. `mobileImagePosition`은 폭 768px 이하에서만 우선하며, 가로형 타이틀 원화의 인물이나 핵심 피사체가 세로 화면 크롭 밖으로 사라질 때 사용합니다. 예: `mobileImagePosition: "72% 50%"`. 모바일 값을 생략하면 `imagePosition`, 둘 다 생략하면 `center`입니다.
- `startButtonText` 기본값은 `시작하기`, `buttonPosition` 기본값은 `auto`입니다.
- `startScreen.music`을 지정하면 시작 화면에서만 BGM을 반복 재생하고, 시작/이어하기 시점에 정지합니다.
- `endingScreen.image`를 지정하면 엔딩 크레딧 오버레이 배경을 교체합니다.
- `seo`는 런처 및 `/game-list/:gameId` 페이지의 `description/keywords/og/twitter/json-ld` 생성에 사용됩니다.
- `seo.image`는 상대 경로(`assets/...`)와 절대 URL(`https://...`)을 모두 허용하며, 상대 경로는 게임 루트 기준으로 정규화됩니다.

## 4) `base.yaml`

허용 키:
- `assets`
- `state`
- `inventory`

금지:
- `script`, `scenes`
- `title`, `seo`, `textSpeed`, `ui`, `startScreen`, `endingScreen`, `endings` 계열
- `meta`, `settings`

예시:

```yaml
assets:
  backgrounds:
    tea_room: assets/bg/tea_room.avif
  characters:
    detective:
      base: assets/char/detective/base.webp
      placement: prompt-top # 반신형 원화를 프롬프트 상단에 정렬
      facing: left
      calibration: { scale: 1.04, y: -1 }
      emotions:
        serious: assets/char/detective/serious.webp
  music:
    mystery: assets/music/mystery.wav
  sfx:
    thunder: assets/sfx/thunder.wav
state:
  trust: 0
  suspect: ""
inventory:
  clue_note:
    name: "현장 메모"
    description: "탐문 중 확인한 단서를 정리한 메모다."
    image: assets/bg/case_board.avif
```

## 5) 챕터 YAML

필수 키:
- `script`
- `scenes`

선택 키:
- `assets`
- `state`
- `inventory`

금지:
- `title`, `seo`, `textSpeed`, `ui`, `startScreen`, `endingScreen`, `endings` 계열
- `meta`, `settings`

예시:

```yaml
script:
  - scene: intro

scenes:
  intro:
    actions:
      - bg: tea_room
      - say:
          text: "시작"
```

## 6) 병합 규칙

레이어 순서:
1. `config.yaml`
2. 루트 `base.yaml`
3. 하위 폴더 `base.yaml` (상위 -> 하위)
4. 챕터 YAML

우선순위:
- 자식 우선
- `assets`는 `backgrounds/characters/music/sfx` 키 단위 병합
- `state`는 키 단위 병합
- `inventory`는 아이템 키 단위 병합(자식 레이어가 같은 키를 덮어씀)
- 동일 state 키 타입 충돌 시 에러
- 작성 DSL은 `state` 평면 맵을 사용하고, 런타임 내부 표현은 `state.defaults`로 정규화됩니다.
- 작성 DSL은 `inventory` 평면 맵을 사용하고, 런타임 내부 표현은 `inventory.defaults`로 정규화됩니다.
- `script/scenes`는 챕터 YAML만 사용

`assets.characters.<id>.placement`는 레이어 병합 시 다른 캐릭터 속성과 함께 보존되는 **인물별 에셋 선언**입니다. 게임 전역이나 장면 액션에 한 번 지정하는 설정이 아닙니다. 허용값은 `stage-bottom | prompt-top`이며, 생략 시 `stage-bottom`으로 해석합니다. 전신형 원화는 `stage-bottom`, 대사/선택 프롬프트 위에 놓을 반신형 원화는 `prompt-top`을 사용합니다.

## 7) 경로 규칙

- `/...`: 게임 루트 기준
- `root:/...`: 같은 배포의 `public` 루트 기준. 게임 간 공유 에셋에 사용
- `./...`, `../...`: 선언한 YAML 파일 위치 기준
- `assets/...` 같은 bare 경로: 선언한 YAML 파일 위치 기준

내부에서는 asset/video 경로를 루트 기준 canonical key로 정규화해 병합/캐시/프리로드에 사용합니다.

## 8) 챕터 로딩 규칙

- `0.yaml` 존재 시 `0,1,2...`
- 아니면 `1.yaml`부터 `1,2,3...`
- `goto: ./routes/seiji/1.yaml` 형태의 챕터 점프 지원
- 점프 대상이 현재 준비된 번호 챕터 시퀀스에 있으면 원래 시퀀스와 `chapterIndex/chapterTotal`을 유지하고 기존 인덱스로 이동
- 현재 시퀀스 밖의 경로로 점프할 때만 대상부터 같은 폴더의 번호 파일을 새 시퀀스로 구성해 순차 진행
- URL/ZIP 저장 재개도 먼저 최초 준비 시퀀스에서 `chapterPath`를 찾습니다. 루트 12개 중 `7.yaml` 저장을 열었을 때 `1/5`로 재구성하지 않고 원래 `8/12` 진행도와 다음 챕터 프리로드 범위를 유지합니다.
- `../`를 포함한 챕터 `goto`는 지원하지 않음
- 번호가 연속된 직선 챕터는 마지막에 `goto`를 다시 선언하지 않아도 엔진이 다음 번호로 자동 진행합니다. 추리 샘플의 `0 -> 1 -> 2` 구간은 이 규칙을 사용해 진행도와 프리로드 시퀀스를 유지합니다.
- 챕터 프리로드는 전체 `assets` 선언이 아니라 현재 챕터 action에서 참조하는 배경, 캐릭터/표정, 스티커, 획득 아이템 이미지와 Live2D 의존성만 수집합니다. 오디오/비디오는 재생 시점의 브라우저 스트리밍 정책을 유지합니다.
- 프리로드 순서는 `script`의 첫 scene부터 유지하며 일반 네트워크는 최대 4개, 데이터 절약/2G는 최대 2개까지 병렬 처리합니다.
- 이미지 준비와 실제 렌더링은 `imageResources.ts`의 공통 리소스 풀을 사용합니다. `ResourceImage`는 `display: contents` 호스트에 준비된 실제 `<img>`를 빌려 붙이고, 화면에서 제거되면 풀에 돌려줍니다. 타이틀·캐릭터 표정·배경·스티커·공격 컷인·엔딩에 적용합니다. 동일 요소/소스의 `decode()`와 로딩 화면의 준비 확인은 하나의 결과를 공유하므로, 준비된 이미지가 다시 등장할 때 요소 생성·디코딩을 반복하지 않습니다. 동시에 여러 위치에 표시할 때는 요소를 분리하되 원본 바이트를 공유합니다.
- 상대·절대 URL을 절대 URL로 통합하고 같은 출처의 HTTP 이미지는 한 번 받은 바이트를 공유 Blob URL로 표시합니다. 외부 출처 이미지는 CORS가 없는 서버도 지원하도록 원래 `<img>` 로딩을 유지합니다. ZIP의 Blob URL과 data URL은 그대로 사용하며, ZIP URL 해제 시 해당 캐시를 무효화합니다. 실패·시간 초과한 준비 결과는 재시도 가능하도록 캐시에서 제거합니다. HTTP 캐시가 허용되지 않아도 보유한 같은 출처 이미지 바이트로 표시할 수 있습니다.
- 리소스 정리 기준은 디코딩 이미지 96MiB(너비×높이×4 추정치), 원본 바이트 64MiB, 최대 80개 리소스입니다. 사용 중인 요소는 보호하고 오래된 미사용 요소부터 해제합니다. 디코딩 요소가 해제되어도 원본 바이트가 남으면 네트워크 없이 다시 준비합니다. 원본 바이트까지 정리된 경우에는 다시 요청할 수 있습니다. 이 상한은 브라우저/GPU 전체 메모리의 하드 제한이 아니며, 표시 중인 이미지가 기준을 넘으면 반환 후 정리합니다. 같은 페이지의 이야기 재시작에서도 보유한 HTTP 이미지를 재사용합니다.
- 첫 장면을 DOM에 반영한 뒤 현재 배경·정적 캐릭터·Live2D의 준비 상태를 확인한 후 로딩을 닫습니다. 이미지 준비가 늦으면 직전 표정/배경을 유지하며 최신 요청과 일치하는 성공만 표시합니다. `bg`는 준비된 pending 요소를 current로 승격하고 직전 배경과 기본 620ms 디졸브합니다. 캐릭터 표정도 풀에서 빌린 요소를 크로스디졸브하므로 기존 구도·입퇴장·빠른 입력의 최신 요청 우선 동작은 유지합니다.
- 다음 챕터 예열은 `requestIdleCallback(timeout: 3000)` 또는 미지원 브라우저의 1.2초 fallback에서 시작합니다. 다음 챕터의 같은 출처 이미지는 바이트만 받아 두고 디코딩과 요소 생성은 챕터 진입 시 수행해, 현재 장면과 CPU/디코딩 메모리를 다투지 않습니다. 외부 출처 이미지는 실제 준비 시 원래 URL로 로딩합니다. 챕터가 바뀌면 대기 중인 idle 작업을 취소하며 데이터 절약/2G·백그라운드 탭에서는 예열하지 않습니다.
- 로딩 연출의 최소 노출 시간은 첫 챕터 240ms, 이후 챕터 100ms이며 완료 hold는 80ms입니다.
- 로딩 오버레이는 첫 화면의 배경·이미지 캐릭터가 전송과 디코딩을 끝내고, 노출 Live2D 캐릭터가 실제 `ready/error`를 보고할 때까지 유지되며 이후에만 `loaded`로 전환됩니다. 시작 전환 화면은 게임 데이터가 준비되면 닫혀 배경·캐릭터 DOM이 실제로 마운트되며, 이 준비 신호를 기다리는 동안 전환 화면이 DOM 생성을 막는 교착을 피합니다. Live2D 챕터는 자산 프리로드와 렌더러·Cubism Core 준비를 병렬로 시작하고, 렌더러 내부 실패 대기보다 긴 20초의 엔진 안전 timeout을 둡니다. 정적 이미지 준비 대기는 실패나 12초 timeout을 로깅한 뒤 진행해 영구 정지를 막습니다.
- 챕터 로딩 중(`chapterLoading=true`)과 `setGame` 완료 전 상태에서는 다이얼로그 박스(`.dialog-box`)를 `opacity: 0`으로 숨기고, 해제 시 페이드 인합니다.
- 인게임 다이얼로그 우측 상단(박스 외부 컨트롤 레이어) `숨기기` 버튼으로 수동 숨김을 토글할 수 있으며, 버튼은 본문 텍스트와 겹치지 않습니다. 숨김 상태에서는 우측 하단 `대화창 열기` 버튼만 노출됩니다.
- 수동 숨김 상태에서는 클릭/`Enter`/`Space` 진행 입력을 차단해 의도치 않은 스크립트 진행을 방지합니다.
- 시스템 숨김 상태(챕터 로딩/게임 미로딩/컷신)에서는 캐릭터/스티커 레이어 하단 안전 여백(`stickerSafeInset`) 기준을 유지해, 최초 다이얼로그 표시 시 레이어 높이 점프를 방지합니다.
- 수동 숨김/복원 상태 변화는 캐릭터/스티커 레이어 하단 안전 여백(`stickerSafeInset`) 계산에도 즉시 반영됩니다.
- 스티커·증거물은 HUD·다이얼로그·기기 safe-area를 제외한 `.sticker-safe-frame`을 좌표 기준으로 사용합니다. 최초 등장에만 이미지 디코딩과 캐릭터·카메라 경계 안정화를 기다린 뒤, 작성 위치와 가장 가까운 빈 공간에서 입장 이펙트를 시작합니다. 공간이 부족하면 종횡비를 유지해 축소합니다. 한 번 노출한 뒤에는 대사·화자·카메라·대화창 높이가 바뀌어도 같은 DOM과 마지막 안전 배치를 계속 표시합니다. 재측정 중 숨기거나 입장 페이드를 반복하지 않습니다. 기존 위치가 새 프레임 안에 있고 인물과 겹치지 않으면 유지하며, 잘림·충돌이 생기거나 작성 좌표가 바뀌면 보이는 상태에서 좌표·크기·배율을 기본 280ms로 보간합니다. 배치 측정은 이미지 없는 임시 요소에서 수행해 표시 중인 DOM의 좌표나 진행 중 전환을 건드리지 않습니다. 기기 회전이나 큰 PC 프레임 변경도 기존 그림을 유지한 채 다시 맞추며 모바일 주소창의 작은 높이 변화는 무시합니다. 모션 감소 환경에서는 보간을 생략합니다.

### 같은 아이템과 인물의 연속성

- `sticker.id`는 화면에 살아 있는 물건의 식별자입니다. 같은 ID를 다시 선언하면 기존 DOM과 입장 완료 상태를 유지하며, `image`가 바뀌면 새 이미지를 디코딩한 뒤 180ms로 겹쳐 전환합니다. 준비 지연·실패 중에는 직전 그림을 유지하고 빠른 연속 요청은 최신 이미지로 연결합니다.
- 같은 ID에서 생략한 `x/y/width/height/anchorX/anchorY/rotate/opacity/zIndex`는 현재 값을 이어받습니다. 전부 같은 선언은 상태를 갱신하지 않고 `inputLockMs`도 다시 걸지 않습니다. 새 아이템이나 실제 변경에는 작성된 잠금을 적용합니다. `width/height: auto`로 크기 지정을 해제할 수 있습니다.
- `clearSticker`가 실제로 제거한 뒤 다시 표시하면 새 물건 수명으로 입장합니다. 퇴장 중 같은 ID를 다시 지정하면 제거 예약을 취소하고 기존 인스턴스를 사용합니다. 퇴장 효과 중에도 마지막 안전 배치를 유지합니다.
- 같은 `char.id`의 표정과 좌우 위치 변경은 기존 배우 DOM을 유지합니다. 렌더 배열도 위치 순으로 다시 정렬하지 않아, 두 배우가 자리를 바꿀 때 DOM 이동으로 CSS 전환이 끊기지 않습니다. 표정은 디코딩 후 겹쳐 전환하고 월드 좌표는 별도로 보간합니다. 명시적 `enter.layout: cut`과 모션 감소 설정은 즉시 배치 동작을 유지합니다.
- 기존 YAML·저장 형식은 그대로 사용합니다. 여러 대사에 걸쳐 같은 아이템을 보여 주는 장면은 데이터 수정 없이 개선을 적용받습니다.

```yaml
# assets.backgrounds에 closed_register / open_register를 선언한 장면
- sticker: { id: register, image: closed_register, x: 30, y: 25, width: "220px" }
- say: { channel: thought, text: "이 이름이… 내 이름인가?" }
- sticker: { id: register, image: open_register, x: 70 } # y·폭 유지, 그림과 위치 전환
- say: { channel: action, text: "접힌 장을 펼쳐 빛에 비춘다." }
- clearSticker: { id: register, leave: fadeOut }
```

## 8-0) 에피소드형 탐문 라운지 패턴

- `0.yaml`에서 평온한 콜드 오픈을 제시하고 `1.yaml`로 연결합니다.
- `1.yaml`은 4인 갈등 -> 사건 발생(하루오 사망 + 다잉 메시지)까지 담당하고, `2.yaml`은 초동 정리와 재구성으로 역할을 분리합니다.
- 루트 `0.yaml`, `1.yaml`, `2.yaml`은 연속 번호 자동 진행을 사용하며 각 파일 끝에 중복 챕터 `goto`를 두지 않습니다.
- `2.yaml` 종료 후 `goto: /routes/hub/1.yaml`로 이동해 자유 조사 라운드에 진입합니다.
- V10.8은 `investigation_count`의 방문 완료와 핵심 증거 완성을 별도로 판정합니다. 네 명을 모두 만나도 필요한 증거가 빠졌다면 `route_select`로 돌아가며, 조건부 힌트와 라인별 후속 대면으로 놓친 증거를 회수한 뒤 결론으로 이동합니다.
- 라운지 챕터 권장 흐름:
- `all_done_check` -> 방문 완료 여부 분기
- `route_select` -> 인물 루트 선택 또는 조기 정리 회의 선택
- `early_exit_confirm`/`early_exit_penalty_branch` -> 조기 이동 패널티 적용
- 조사 라인은 `routes/<line>/1.yaml`로 분리하고, 완료 후 라운지로 복귀합니다.
- 라인 공통 패턴:
- `entry_guard -> intro -> first_probe -> retry_notice -> second_probe -> outro`
- 재도전은 상태 bool 없이 scene 분리(1차 시도/재시도)로 1회 제한 UX를 구성할 수 있습니다.
- 플레이어 노출 문구는 `탐문`, `대면`, `단서 정리실/조사 라운지` 톤을 유지합니다.

## 8-1) `script`/`goto` 실행 모델

- `script`는 챕터의 기본 scene 진행 순서입니다.
- `script` 안의 scene ID는 중복될 수 없습니다. 같은 ID를 두 번 두면 다음 scene 계산이 모호해지므로 파싱 오류입니다.
- 실행 시작 scene은 항상 `script`의 첫 항목입니다.
- 현재 scene의 action이 끝나고 명시적 `goto`가 없으면, `script`의 다음 scene으로 자동 진행합니다.
- `goto: <sceneId>`는 scene 점프입니다. 점프 대상 scene 종료 후에는 그 scene의 `script` 다음 scene으로 진행합니다.
- `goto: ./...` 또는 `goto: /...`는 챕터 점프입니다. 대상이 현재 준비된 시퀀스에 있으면 전체 시퀀스를 보존한 채 해당 인덱스로 이동하고, 시퀀스 밖이면 대상 파일부터 같은 폴더의 번호 챕터를 새로 구성합니다.
- `script`에 넣지 않은 분기 전용 scene도 사용할 수 있지만, 마지막 action은 모든 경로에서 `goto`, `ending`, `gameOver` 중 하나로 제어를 넘겨야 합니다. 종료 없이 action을 소진하면 첫 scene으로 잘못 돌아갈 수 있으므로 파서가 거부합니다.
- 제어를 항상 넘기는 action 뒤에 남은 도달 불가능 action도 파싱 오류입니다.

## 8-1-1) 플레이어 편의 동작

- 읽은 대사 기록: 대사(`say`)를 표시할 때 `챕터 경로#sceneId#actionIndex`를 게임별 `localStorage` 키(`<자동저장 키>:read-lines`)에 기록합니다. 최대 20,000줄을 보관하며 저장할 수 없으면 세션 안에서만 유지합니다.
- `건너뛰기`는 읽은 대사를 약 70ms 간격으로 넘기고, 처음 보는 대사·선택지·입력·영상·게임오버·엔딩에 닿으면 꺼집니다. 연출 대기(`busy`)나 `unskippable` 타이핑 중에는 기다렸다가 이어 갑니다.
- 챕터 로딩은 시작(또는 이어하기) 장면의 남은 action과, 그 장면에서 `goto`·선택지·입력·분기로 두 단계 안에 이어지는 장면의 에셋만 기다립니다. 나머지 챕터 에셋은 장면 시작 후 같은 큐에서 계속 받으며, 백그라운드 에셋을 받지 못해도 진행을 막지 않습니다. 다음 챕터 예열은 기존처럼 전체 에셋을 받습니다.
- 목록형 선택지 번호는 화면에 보이는 순서로 매깁니다. `presentation: explore`에서 배경 위 조사 지점이 있으면 대화창에 조사 안내를 표시합니다.

## 8-2) Resolver/캐시 동작

- URL 로딩과 ZIP 로딩은 동일한 resolver 흐름(`config -> base layers -> chapter merge`)을 사용합니다.
- 캐시는 다음 단위로 분리됩니다.
- 원문 YAML 텍스트 캐시
- YAML 존재 여부 캐시
- 파싱 결과 캐시(`config/base/chapter`)
- 최종 챕터 병합 결과 캐시
- URL 원문과 존재 확인은 새 게임 실행을 시작할 때 `cache: no-store` 요청으로 다시 확인합니다. 동일 실행 안에서 챕터를 재진입할 때만 위 메모리 캐시를 재사용해 재fetch/재parse를 막습니다.
- ZIP 파서 `JSZip`은 ZIP 프리뷰 또는 실행을 실제 요청할 때만 동적 import합니다. URL 게임/런처의 초기 번들에는 포함하지 않습니다.
- YAML 파서 모듈(`src/parser.ts`, `js-yaml`, `zod` 스키마)도 엔진의 `loadParser()`가 처음 YAML을 해석할 때 동적 import합니다. 각 로더는 YAML fetch를 기다리기 전에 import를 시작해 파서 청크와 게임 파일을 병렬로 받습니다. 청크 로딩이 실패하면 캐시를 비워 다음 시도에서 다시 받습니다.
- 엔진을 가짜 타이머로 검증하는 테스트는 첫 게임 로드가 실제 모듈 변환을 기다리지 않도록 `import './parser';`로 파서를 미리 불러 둡니다.

## 8-3) 엔딩 재탐색/재시작 버튼 동작

- 수집형 엔딩이 2개 이상이고 선택 복구점이 있으면 `마지막 선택으로`와 `처음부터 다시하기`를 함께 노출합니다. 전자는 크레딧 직전의 마지막 선택 게이트로 복원합니다.
- 엔딩 정의가 없는 레거시 게임은 의미 없는 `0/0` 엔딩 진행 카드를 숨기고 `처음부터 다시하기`만 제공합니다.
- 엔딩은 마지막 장면 위에서 제목·결과·후일담을 먼저 보여 줍니다. 플레이어가 `엔딩 기록과 크레딧`을 눌러야 수집 현황과 제작진으로 이동하며 처음부터 자유롭게 스크롤할 수 있습니다. `결말 다시 보기`로 되돌아갈 수 있습니다.
- 게임오버도 마지막 무대와 인물을 보존한 결과 장면을 먼저 보여 줍니다. 첫 버튼 `마지막 선택으로 돌아가기`는 원인 선택으로 바로 돌아가고, `이야기 지도`와 `다른 저장에서 이어하기`(자동·수동·챕터·백업 복구 UI)는 그 아래에 둡니다. 강제 자동 진행은 없으며 키보드 초점은 결과 모달 안에서 순환합니다.
- 로컬 BGM은 게임오버에서 900ms 동안 사라지고, 엔진 자체 제작 효과음이 결과를 알립니다. 엔딩은 마지막 BGM을 이어 쓰거나 `endings.<id>.music`으로 크로스페이드합니다. YouTube BGM은 게임오버에서 즉시 정지합니다.
- URL 게임에서는 인벤토리 모달의 `초기화면 가기`와 동일한 흐름으로 Start Gate 세션 플래그를 초기화하고, 인게임 BGM 정지 후 Start Gate(시작 화면)로 복귀합니다.
- ZIP 실행 게임(또는 게임 ID를 판별할 수 없는 경로)에서는 `restartFromBeginning()`으로 첫 챕터 재시작을 수행합니다.
- `restartFromBeginning()` 경로에서는 현재 게임의 자동저장을 지우고 첫 챕터 시작점을 새로 기록합니다. 사용자가 직접 만든 수동 저장은 유지합니다.
- `vn-ending-progress:<gameId>`는 유지되므로 획득한 엔딩 기록은 지워지지 않습니다.

## 8-4) 모바일 확대(Zoom) 방지 동작

- `index.html` viewport는 `maximum-scale=1.0`, `user-scalable=no`를 사용합니다.
- 런타임은 iOS 제스처 이벤트(`gesturestart/change/end`)와 멀티터치 `touchmove`를 차단해 확대를 방지합니다.
- Start Gate 또는 게임 런타임이 활성화되면 `html/body/#root`에 `.game-shell-locked`를 적용하고 `body`를 `position: fixed`, `100dvh`, `overscroll-behavior: none`인 앱 셸로 전환합니다. 이 상태에서 배경 드래그와 스크롤 컨테이너의 상·하단 경계를 넘는 단일 터치를 `passive: false` 핸들러가 차단하므로 iOS Safari의 당겨 새로고침·고무줄 바운스와 Android 문서 스크롤이 본편을 움직이지 않습니다.
- `.dialog-content-scroll`, 로그, 인벤토리, 저장 카드, 법적 고지, 게임오버, 엔딩 크레딧처럼 실제로 넘치는 요소는 `touch-action: pan-y`, `overscroll-behavior: contain`, iOS 관성 스크롤을 유지합니다. 내부에서 이동할 여지가 있을 때는 터치 기본 동작을 막지 않습니다. 런처는 `.game-shell-locked` 대상이 아니므로 기존 페이지 스크롤을 유지합니다.

시점 인물의 일반 대사·속말과 선택지는 공통 흰 배경·검은 글씨, 다른 인물의 대사는 짙은 배경·흰 글씨를 사용합니다. 이름 위치와 서체는 유지하며, 대화창과 시점 인물 표시는 이름만 보여 줍니다. 장면별 `pov`를 따르고 `???`인 정체는 표시로 유추하지 않으며, 문자·기록·시스템·장면 카드는 각각의 표시 방식을 유지합니다. 작품별 YAML을 바꾸지 않아도 공통 스타일이 적용됩니다.

## 8-5) 캐릭터 레이어/정렬 동작

기본 배치는 `auto`입니다. 작성자는 인원을 세어 좌우 빈칸을 정리할 필요가 없습니다. `char.position`을 생략하거나 `auto`로 지정하면 같은 ID는 기존 슬롯을 유지하고 새 ID는 `left → center → right`의 첫 빈 슬롯에 등록합니다. 화면의 실제 구도는 현재 보이는 1·2·3명에 맞춰 계산합니다. 기존 명시 슬롯도 기본 자동 구도에서는 상대적인 순서를 정하는 용도로 호환됩니다.

```yaml
scenes:
  conversation:
    # layout: auto # 기본값
    actions:
      - char: { id: heroine } # position: auto와 동일
      - char: { id: king, position: auto }
      - char: { id: yushin, position: auto }
      - say: { char: heroine, text: "모두 모였군요." }
      - say: { char: heroine, with: [king], text: "둘이 이야기하지요." } # 두 명을 좌우로
      - say: { char: heroine, with: [], text: "생각할 시간이 필요해." } # 한 명을 중앙으로
  doorway:
    layout: fixed # 이 장면에서만 카메라 이전의 좌·중·우 기준을 고정
    actions:
      - char: { id: heroine, position: left }
      - say: { char: heroine, with: [], text: "오른쪽 문을 비워 두어라." }
```

슬롯은 최대 세 개이며 숨은 배우도 등록을 유지합니다. 모두 차 있을 때 새 ID를 `auto`로 추가하면 기존 배우를 임의로 지우지 않고 작성 오류를 표시합니다. 그 경우 교체할 `position`을 명시합니다. `scene.layout`의 `auto/fixed`는 **구도 정책**, 아래 `char.enter.layout`의 `push/cut`은 **입장 시 자리 이동 방식**입니다. 저장 복원도 같은 자동 슬롯 배정과 현재 장면의 정책을 사용합니다.

정적 전신 원화는 `defaultFraming`과 하단 크롭으로 대화용 상반신 구도를 만들 수 있습니다. `cropBottom: 0.4`는 원화 아래 40%를 제외하고 위 60%를 안전 높이에 맞추므로 얼굴이 약 1.67배 커집니다. 머리 기준선과 화면 상단 여백은 유지하며 대화창 아래쪽에서만 자릅니다. 이 옵션은 정적 이미지용이며 Live2D는 기존 모델 프레이밍을 사용합니다.

```yaml
assets:
  characters:
    heroine:
      base: assets/char/heroine.webp
      placement: prompt-top
      defaultFraming: portrait
      framings:
        portrait: { scale: 1, cropBottom: 0.4 }
        full: { scale: 1 }
      calibration: { spacing: 0.8 }
# 대화에는 기본 portrait, 전신을 볼 지점에는 say: { char: heroine, framing: full, ... }
```

크롭을 바꿔도 바깥 배치 박스와 이미지 요소는 유지하고 내부 그림의 `transform` 확대율만 360ms로 전환합니다. 그림 높이를 매 프레임 변경하지 않아 반복 레이아웃·래스터 작업을 줄이며, 위쪽 중앙 기준 확대와 하단 클립으로 기존 크기·머리 여백을 유지합니다. 표정 디졸브와 입장 효과를 다시 시작하지 않습니다. `cropBottom` 범위는 `0..0.65`, 생략 시 0이며 모션 감소 환경에서는 보간을 생략합니다.

대화창은 엔진이 정한 너비·높이를 사용하는 독립 레이아웃 영역(`contain: layout size`)입니다. 타이핑에 따른 줄바꿈·스크롤 계산이 무대 전체로 전파되지 않습니다. `paint` containment는 사용하지 않으므로 대화창 바깥 컨트롤과 포커스 테두리를 자르지 않습니다. `promptHeight`, 선택지/입력에 따른 높이 변경, 화면 회전은 계속 반영됩니다. 타이핑 마지막 글자의 연출은 `Intl.Segmenter`를 재사용하고 마지막 위치의 grapheme만 조회합니다. 매 글자마다 표시된 문장 전체의 배열을 만들지 않으며, 한글 자모·결합문자·이모지의 경계를 보존합니다. 구형 Segmenter 및 미지원 환경의 기존 대체 경로도 유지합니다.

2026-09-11 성능 확인: production 빌드의 Chromium, 390×844 및 1440×900 뷰포트, CPU 4배 제한에서 덕만·진평왕·유신을 배치하고 덕만의 `full`↔`portrait`를 6회 전환했습니다. 두 크기 모두 해당 구간의 레이아웃 횟수가 138→36으로 줄었고, 후속 대사 타이핑의 레이아웃 루트 85회는 모두 문서 전체에서 대화창 내부로 바뀌었습니다. 이미지 DOM과 기존 로드·디코딩 캐시를 유지합니다. 이는 제어된 장면의 브라우저 작업량 비교이며 실제 기기의 FPS 개선율을 뜻하지 않습니다. DSL·개별 게임·저장 데이터 마이그레이션은 필요 없습니다.

캐릭터를 무대에 배치할 때 `char.enter`로 다음 등장 연출을 지정할 수 있습니다.

```yaml
- char: { id: detective, position: center, enter: popIn }
- char:
    id: ran
    position: right
    enter:
      effect: slideLeft
      layout: push
      duration: 520
      easing: cubic-bezier(0.2, 0.72, 0.24, 1)
      delay: 80
```

- 문자열 단축형과 `{ effect, layout, duration, easing, delay }` 객체형을 지원합니다.
- `effect`: `none | fadeIn | wipeLeft | scaleIn | popIn | slideUp | slideDown | slideLeft | slideRight | wipeCenterX | wipeCenterY | blurIn | rotateIn`.
- `layout`: `push`면 계속 보이는 배우도 새 앙상블 자리까지 같은 시간에 이동하고, `cut`이면 기존 배우의 새 자리를 즉시 확정합니다. `none`의 기본은 `cut`, 다른 효과의 기본은 기존 동작을 보존하는 `push`입니다.
- `duration`: `0..3000ms`, 기본 `360ms`. `delay`: `0..5000ms`, 기본 `0`. `easing`: 최대 64자의 CSS easing 문자열이며 기본 `cubic-bezier(0.22, 0.61, 0.36, 1)`입니다. `layout: push`에서는 이 세 값을 새 인물 효과와 계속 보이는 배우의 자리 이동에 함께 적용합니다.
- `enter`를 생략하면 `fadeIn + push + 360ms`를 사용합니다. 동일 인물의 표정·프레이밍만 바뀌면 등장 효과를 다시 실행하지 않으며 `say.char` 감정 교체 뒤에도 마지막 등장 설정을 보존합니다.
- OS `prefers-reduced-motion` 환경에서는 등장 애니메이션과 앙상블 자리 이동을 모두 생략합니다.

- 배경(`.bg`)과 시스템 로딩/엔딩 오버레이는 전체 뷰포트를 유지합니다.
- 실제 플레이 UI는 `.stage-content-frame` 안에서 렌더링합니다. PC에서는 `width: min(100cqw, 100cqh × 16 / 9)`와 `height: min(100cqh, 100cqw × 3 / 4)`를 함께 사용해 화면 안에서 가장 큰 `4:3 ~ 16:9` 프레임을 만들고 가로·세로 중앙에 놓습니다. 세로 모니터는 4:3, 중간 비율은 전체 화면, 울트라와이드는 16:9에서 멈춥니다. 768px 이하 세로 화면은 포인터 종류와 무관하게 `width: 100cqw; height: 100cqh`로 전체 뷰포트를 채웁니다. HUD는 상단 안전영역, 대화창은 하단 안전영역에 맞추므로 긴 화면에서 하단 여백이 남거나 UI가 위로 몰리지 않습니다.
- `.effect-viewport`와 `.stage-content-frame`은 각각 크기 컨테이너입니다. 배경은 바깥 뷰포트를 기준으로 풀블리드 렌더링하고, 정적 이미지·Live2D 캐릭터의 폭과 카메라/배치 좌표는 안쪽 프레임의 `cqw/cqh`를 사용하므로 프레임 밖 배경 크기에 끌려가지 않습니다.
- 프레임에는 캐릭터·스티커·HUD·다이얼로그·선택/입력·컷신·CASE FILE이 함께 들어가므로 서로 다른 좌표계를 사용해 벌어지지 않습니다.
- 캐릭터 레이어(`.char-layer`)는 중앙 플레이 프레임 전체에 `inset: 0`으로 고정됩니다. 대화 타이핑으로 박스 높이가 달라져도 캐릭터 무대의 경계나 위치는 다시 계산하지 않습니다.
- 캐릭터 좌표와 배율 계산은 중앙 프레임의 `cqw/cqh`를 그대로 사용하되, `.stage-content-frame`과 `.char-layer`·`.char-composition-world`·`.char-camera-world`는 좌우 `overflow: visible`과 비페인트 레이아웃 containment를 사용합니다. 따라서 `close` 확대나 팬으로 실루엣이 중앙 프레임을 넘더라도 풀블리드 배경 위에 계속 그려지며, 바깥 `.effect-viewport`의 paint/overflow 경계가 실제 브라우저 뷰포트 밖 페인트와 문서 스크롤만 차단합니다. 스티커 안전 프레임과 컷신 등 자체 클리핑 레이어는 기존 경계를 유지합니다.
- 스티커 안전 프레임은 실제 다이얼로그 상단을 `ResizeObserver`로 측정해 `stickerSafeInset`을 반영합니다. 최초 배치가 끝난 스티커는 대사 전환·카메라 이동·회전 중에도 계속 표시합니다. 새 경계가 안정되면 기존 위치의 잘림과 충돌만 검사하고, 안전하면 유지하며 필요할 때만 부드럽게 보정합니다. 재측정 대기와 표시 여부를 분리했으므로 매 대사마다 숨김/재등장하지 않습니다.
- 이미지 캐릭터(`.char-image`)는 `object-position: center bottom`으로 하단 정렬되고, 원본 보정 `scale`도 무대 바닥을 변형 원점으로 사용합니다. 기본 `stage-bottom` 정적 원본 높이는 인원수와 관계없이 `52cqh`이며 기기별 단일 카메라 배율과 원점을 적용합니다. 따라서 1인 중앙 컷에서 2·3인 컷으로 전환되어도 원본 박스의 발 기준선이 달라지지 않고, 기본 `medium`에서 배우의 렌더 높이는 PC 약 84%, 모바일 약 82%를 확보합니다. `close`도 PC 약 97%, 모바일 약 90%로 제한해 머리 위 여백을 남기고 하단 크롭은 대화창 뒤에서만 일어나게 합니다.
- 화자 강조는 정적 이미지·Live2D 공통으로 하단 중심에서 `98.2% → 100%`를 340ms 동안 전환하고, 말하는 인물을 앞에 합성합니다. 밝기·채도 감쇠와 캐릭터 외곽 그림자는 사용하지 않습니다. 최대 크기는 이미 화면에 맞춘 100%이므로 머리 여백을 침범하지 않습니다. 같은 화자의 대사 사이 빈 로딩 구간에서는 강조를 유지하고 실제 내레이션에서 중립으로 돌아갑니다. `prefers-reduced-motion`에서는 크기 전환을 생략하며 이름표와 합성 순서로 구분합니다. 등장·표정·좌우 반전·카메라는 각자의 레이어를 유지합니다.
- 기본 `scene.layout: auto`에서는 현재 보이는 캐릭터가 한 명이면 중앙, 두 명이면 좌우, 세 명이면 좌·중·우로 배치합니다. 기존 `left/center/right`는 자동 구도에서 상대적인 순서를 정하며, 생략하거나 `auto`로 지정하면 같은 ID의 슬롯을 유지하고 새 인물은 첫 빈 슬롯부터 배정합니다. `fixed` 장면에서는 한두 명이어도 명시한 슬롯을 옮기지 않습니다.
- `auto`의 좌우 간격은 PC에서 `min(25cqw, 260px) × 평균 calibration.spacing`, 모바일에서 `25cqw × 평균 calibration.spacing`입니다. 카메라 팬도 같은 간격으로 계산해 클로즈업 대상이 중앙에 맞습니다. 기본 spacing 1은 기존 25%/75% 구도이며, 덕만은 큰 상반신 원화가 가장자리로 밀리지 않도록 간격을 줄였습니다. `fixed`는 간격 보정보다 작성한 슬롯의 기준 좌표를 우선합니다.
- 모든 캐릭터는 단일 절대 배율을 담당하는 `.char-composition-world`와 대상의 수평 좌표를 담당하는 `.char-camera-world` 안에 유지됩니다. `transform-origin`을 대상마다 순간 변경하거나 구성 배율과 쇼트 배율을 중첩하지 않습니다. 축약형 `camera: close`의 기본 `push`는 현재 그룹의 수평 구도를 유지하고 `.char-composition-world`의 배율만 보간합니다. `close`에 `target`을 명시하면 기본 `pan`으로 대상을 따라가며, 명시적 `push`는 대상이 있어도 수평 이동 없이 확대만 수행합니다.
- 1·2·3인은 기기별로 하나의 최종 배율을 공유합니다. PC `wide/medium/close/reaction`은 `1.18/1.62/1.86/1.78`, 모바일은 `1.12/1.58/1.74/1.66`입니다. 세로 원점은 PC `86%`, 모바일 `82%`로 분리해 대화창 위에서 얼굴과 상반신 비중을 확보합니다. `framing.scale`도 보이는 인원수에 따라 감쇠하지 않아 같은 프리셋이 같은 화면 비율을 뜻하고, 타이핑 레이아웃 변화로 카메라를 다시 계산하지 않습니다.
- 엔진의 최초 구도는 `medium`입니다. 명시한 카메라 쇼트와 대상은 다음 카메라 지시까지 유지되며, 화자 변경이나 화자 없는 내레이션만으로 확대가 풀리거나 다른 인물에게 팬하지 않습니다. 대상이 실제로 숨거나 퇴장하면 수평 팬만 그룹 중앙으로 돌아오고 쇼트 배율은 유지합니다. 대화 구도로 돌아가려는 지점에 `camera: medium`을 명시합니다.
- `assets.characters.<id>.calibration(scale/x/y/spacing)`은 쇼트와 독립적으로 원본 캔버스의 인물 크기·여백을 정규화합니다. `spacing`은 PC·모바일 자동 구도에서 현재 보이는 배우들의 평균값으로 계산해 좌우에 대칭 적용합니다. 표정 에셋은 같은 보정값을 공유하므로 감정 교체 때 눈높이가 뛰지 않습니다. 이미 같은 높이의 캔버스로 정규화한 원화에는 중복 `scale/y` 보정을 넣지 않습니다.
- `assets.characters.<id>.placement`는 캐릭터마다 원화 기준선을 선택합니다. 기본 `stage-bottom`은 무대 바닥, `prompt-top`은 현재 대사/선택 프롬프트 상단을 기준으로 하며, 한 게임 안에서도 전신형과 반신형 인물이 서로 다른 값을 가질 수 있습니다. 두 기준선은 좌우 1·2·3인 구도와 카메라 팬을 함께 계산하므로 혼합 장면에서도 중앙에 겹치지 않고, 현재 화자가 속한 레이어가 다른 기준선의 청자보다 앞에 합성됩니다. 이 값은 게임 전역 레이아웃 옵션이 아닙니다.
- `prompt-top`은 `무대 높이 − 읽기 기준선의 하단 inset − HUD 여백`을 실제 표시 가능 높이로 사용합니다. 이 높이를 기기별 최대 카메라 배율과 1 이상의 인물 보정 배율로 나눈 값으로 원본 `52cqh`를 제한하고, 이미지와 Live2D 정사각 캔버스에 함께 적용합니다. 카메라 쇼트·인원수만 바뀔 때는 원본 크기가 유지되어 확대 연출을 보존합니다. 자동 선택/입력 확장은 기존 읽기 기준선을 사용하므로 인물이 축소되거나 위로 밀리지 않습니다. HUD 여백은 PC 100px, 모바일 세로 88px, 높이 520px 이하 가로 화면 70px를 기본으로 노치 안전영역도 반영합니다. 명시한 `x/y` 보정은 유지하며, 작성자가 의도한 화면 밖 이동은 이 크기 제한과 별개입니다. DSL·게임 YAML 마이그레이션은 필요하지 않습니다.
- 같은 캐릭터 ID를 새 `position`에 배치하면 엔진은 해당 ID가 있던 이전 슬롯을 먼저 제거하고, 캐릭터 ID 기반 렌더 키와 위치 독립 Live2D 로드 키로 기존 인스턴스를 유지합니다. 장면 전환에서 `center -> left`처럼 위치를 바꿔도 동일 인물이 두 슬롯에 남거나 `char.enter`를 반복하지 않습니다.
- 동일 인물의 표정은 실제 DOM 이미지 디코드가 완료된 뒤 180ms 크로스디졸브로 바뀝니다. 이전·다음 표정을 함께 합성하고 알파 합을 유지하므로 중간에 배경이 비치며 어두워지지 않습니다. 빠른 연속 요청은 진행 중인 디졸브를 마친 뒤 최신 표정으로 연결하며, 이전 비동기 완료는 무시합니다. 첫 이미지의 비율로 외부 배치 박스를 고정하고 각각의 원화는 같은 높이·하단 중앙에 그려 표정/의상 크기가 달라도 가로 앵커가 튀지 않습니다. 이미지 로딩 실패 시 준비된 이전 표정을 유지합니다.
- `say/choice/input.with`는 실제 노출 인원을 정합니다. 기본 `scene.layout: auto`에서는 3→2→1로 줄어들면 남은 배우가 두 사람의 좌우 구도→한 사람의 중앙 구도로 부드럽게 이동합니다. 퇴장 배우는 마지막 자리·시선에서 페이드를 마치고 DOM·Live2D 인스턴스는 유지합니다. `scene.layout: fixed`에서는 생존 배우도 작성한 좌·중·우 기준을 유지합니다. 화자·표정만 바뀌고 노출 집합이 같으면 재배치하지 않습니다.
- DOM 수명과 자동 구도 계산은 분리됩니다. 숨은 배우가 슬롯에 남아 있어도 `auto` 구도 인원에는 포함하지 않습니다. 전원 퇴장 때만 마지막 구도와 카메라 배율을 유지해 사라지는 중에 축소되지 않으며, 다음 노출 집합이 생기면 새 구도로 배치합니다. `fixed`는 장면 단위 설정이고 다음 장면에서 생략하면 다시 `auto`입니다.
- 같은 캐릭터의 `framing`만 바꾸면 이미지/Live2D 슬롯과 원본 소스를 재사용한 채 등록된 `scale/x/y`를 적용합니다. 감정 이미지 교체와 저장 복원에서도 현재 구도 이름을 유지합니다.
- 캐릭터 원본에 `facing: left|right|front`를 선언하면 좌우 슬롯과 2인 자동 분할의 실제 화면 절반을 기준으로 서로를 바라보게 수평 반전합니다. 단독 중앙 컷은 원본 시선을 유지하고, `front` 또는 미지정 원본은 반전하지 않습니다.
- 명시적인 슬롯 이동과 원본 보정/레거시 프레이밍 변화는 `translate` 380ms, 독립 `scale` 360ms로 전환합니다. `layout: push`로 새 배우가 합류하면 작성한 `char.enter.duration/easing/delay`에 맞춥니다. 입장 효과는 내부 레이어에서 재생하므로 시선 반전이나 월드 이동과 충돌하지 않습니다. 카메라 DSL의 `push` 기본 520ms, `pan` 기본 380ms, `cut` 즉시 전환은 별도로 유지합니다.
- `.bg`·`.char-composition-world`·`.char-camera-world`·개별 캐릭터의 합성 힌트는 상시 유지하지 않습니다. 디코드된 배경이 실제로 겹치는 동안에만 `data-background-transitioning`을, 배율·팬·배치·노출 키가 바뀐 레이아웃 커밋에서만 `data-camera-moving`/`data-character-moving`을 켭니다. 캐릭터 전환은 가장 긴 시간에 64ms 여유를 더한 뒤 힌트를 해제하고 배경은 이전 레이어를 제거할 때 함께 해제해, 정지 장면의 GPU 레이어 메모리를 회수합니다. 단순 화자 변경은 캐릭터 모션 키를 갱신하지 않습니다.
- 캐릭터 등장은 이미지 디코드 또는 Live2D 모델 준비가 끝난 뒤 시작합니다. 기본은 최종 자리에서 `fadeIn + push + 360ms`, `none`은 즉시 표시입니다. 월드 배치·시선, 입퇴장, 표정 합성을 각각 분리하여 서로의 변형을 덮지 않습니다. 슬라이드는 최종 자리 근처의 짧은 이동, 팝/스케일은 과장된 반동 없이 98%에서 100%로 연결합니다. 이미 보이는 같은 ID의 표정/위치 변경에는 등장 효과를 다시 실행하지 않습니다. 첫 캐스팅은 최종 카메라 배율에서 등장해 빈 무대에서 확대되는 동작을 없앴습니다.
- 시선 반전은 독립 `transform: scaleX(...)`에 두고 `transition` 목록에서 제외합니다. 따라서 위치는 부드럽게 이동해도 좌우 플립은 중간에 폭이 0이 되는 왜곡 없이 즉시 바뀝니다. `prefers-reduced-motion` 환경에서는 캐릭터 애니메이션과 이동 전환을 모두 끕니다.
- 수동 진행 입력(클릭/`Enter`/`Space`)이 직전 입력 뒤 620ms 안에 반복되면 런타임은 700ms짜리 `catch-up` 템포를 활성화합니다. 새 상태로 시작하는 배경 크로스페이드·카메라 이동·캐릭터 위치/크기 및 입장·스티커 입퇴장/안전 재배치는 작성된 효과를 유지하면서 지연을 `0ms`, 주요 모션을 최대 140ms의 빠른 ease-out으로 제한합니다. 캐릭터 퇴장 페이드는 최대 90ms, 충돌 회피 안정화 대기는 최대 190ms입니다. 실행 중인 CSS transition/키프레임의 지속 시간을 도중에 다시 쓰면 진행률이 튈 수 있으므로 배경 소스, 카메라 목표, 캐릭터 노출·배치, 스티커 렌더·회피 키별로 시작 당시 템포를 종료까지 고정하고 다음 상태 변화부터 단축값을 적용합니다. AUTO 엔진 호출은 이 템포를 활성화하지 않으며 단발 수동 진행과 AUTO는 YAML에 작성된 원래 시간을 보존합니다. DSL 문법 변경은 없습니다.
- 화자 구분은 크기 1.8%와 앞뒤 합성 순서만 사용합니다. 청자를 어둡게 만들거나 불투명도를 낮추지 않으며 이미지/Live2D는 같은 규칙을 사용합니다.
- 다이얼로그가 수동 숨김 상태면 하단 대화창 inset을 `0`으로 바꿉니다. 이 숨김/복원만으로는 이미 노출된 스티커의 잠긴 좌표와 `stage-bottom` 캐릭터를 그대로 두고, `prompt-top` 캐릭터 레이어만 화면 바닥 기준선으로 부드럽게 이동합니다. 복원 시에는 실측 프롬프트 상단으로 돌아갑니다.
- `prompt-top`의 크기 제한에는 마지막으로 측정한 읽기 inset을 별도로 보존합니다. 따라서 대화창을 수동으로 숨겨도 인물 원본이 갑자기 커지지 않고 기준선만 이동합니다.

## 8-6) 선택/입력 게이트 키보드 동작

- `choice` 게이트가 열리면 첫 번째 옵션 버튼에 자동 포커스됩니다.
- `choice` 게이트는 일반 대사의 높이 예약을 해제하고 최대 높이를 플레이 프레임의 데스크톱 `46cqh`, 모바일 `64cqh`까지 확장합니다. 선택지 수는 렌더러의 `data-choice-count`로 전달되며 데스크톱에서는 1개 전체 폭, 2개 2열, 3개 `2+1`, 4개 `2×2`로 배치됩니다. 768px 이하에서는 모든 기본 선택을 1열로 전환하고 각 옵션에 두 자리 순번·진입 표시·최소 58px 터치 영역·`:active` 눌림 피드백을 제공합니다. 패널을 넘는 긴 묶음만 내부 스크롤합니다.
- 포커스된 옵션은 `Enter`/`Space` 키로 즉시 선택할 수 있습니다.
- `input` 게이트는 입력값이 비어 있을 때 제출 버튼 라벨을 `모르겠다`로 표시하고, 값이 있으면 `확인`으로 표시합니다. 정답 없이 받는 자유 입력(이름 등)은 빈 채로 내면 `defaultValue`가 들어가므로, 버튼이 `‘한솔’로 하기`처럼 기본값을 그대로 보여 줍니다.
- `input` 게이트는 마지막 오답 단계(`attemptCount >= errors.length`)에 도달하면 입력창에 `correct` 값을 자동으로 채웁니다.
- 모바일 환경(터치/coarse pointer)에서는 `input` 게이트 진입 시 입력창 자동 포커스를 생략해 가상 키보드가 즉시 열리지 않도록 합니다.
- `sticker.inputLockMs`가 설정된 스티커 액션이 실행되는 동안에는 `input` 제출/`choice` 선택이 잠기며, 지정 시간이 끝난 뒤 다음 액션으로 자동 진행됩니다. 잠금 중 단발 진행 입력은 기존처럼 무시하지만 620ms 안의 반복 입력은 사용자가 빠르게 넘기려는 의도로 보고 마지막 요청 하나만 최대 1.6초 보류합니다. 잠금이 끝난 뒤 대사가 진행 가능한 상태일 때만 실행하며, 새 `choice`/`input`/컷신/게임오버에 도달하거나 마지막 연타가 오래됐으면 보류 요청을 폐기합니다.
- `say.wait`가 설정된 대사는 시작 시점부터 지정 시간 동안 즉시 진행/스킵되지 않습니다. 잠금 중 빠른 반복 입력도 대기 시간을 줄이지 않고 마지막 요청 하나만 최대 1.6초 보류하며, 시간이 모두 지난 뒤 일반 진행 규칙(`unskippable`, 선택/입력 게이트 포함)을 다시 검사합니다. 다만 읽은 줄 건너뛰기(`skipReadActive`) 중에는 `say.wait`과 액션 `wait`을 건너뜁니다. 작가가 둔 멈춤은 처음 읽는 사람을 위한 것이고, 이미 읽은 데를 다시 지나갈 때까지 붙잡으면 건너뛰기가 건너뛰기가 아닙니다. `emote.wait`이 전부터 같은 규칙을 쓰고 있었습니다.

## 8-7) Live2D 런타임 로딩 동작

- 캐릭터 자산 경로가 `*.json`(`model3.json` 포함)이면 Live2D 렌더러를 사용합니다.
- 런타임은 `easy-cl2d`와 공식 `live2dcubismcore.min.js`를 사용합니다.
- Cubism Core는 번들 자산 경로 `src/assets/third-party/live2d/live2dcubismcore.min.js`에서 로드합니다.
- 코어 스크립트는 Vite `?url` 번들 URL을 사용해 정적 공개 경로 의존을 제거하고 캐시 버스팅을 적용합니다.
- Cubism Core v53에서 `drawables.renderOrders`가 비어 있고 `model.getRenderOrders()`만 존재하는 경우를 런타임 호환 패치로 보정합니다.
- Live2D 중앙 배치에서 CSS `transform` 기반 오프셋을 제거해 포인터 좌표(클릭/드래그 시 시선 반응) 불일치를 완화합니다.
- `easy-cl2d` 입력 좌표는 캔버스 `offsetLeft/offsetTop` 대신 `getBoundingClientRect()` 기준 로컬 좌표로 보정하고, 캔버스 내부에서 시작한 포인터만 드래그 추적해 슬롯 위치(`left/center/right`)별 시선 반응 편차를 줄입니다.
- 캔버스 리사이즈는 `devicePixelRatio`를 반영하되 최대 DPR `2`의 드로잉 버퍼 크기(`clientWidth/Height * min(DPR, 2)`)를 사용해 고해상도 화면의 입력/렌더 좌표를 유지하면서 과도한 픽셀 처리량을 제한합니다. `ResizeObserver`가 프롬프트 기준선 전환 중 연속 호출되어도 80ms quiet window 뒤 최종 크기만 반영해 WebGL 버퍼를 매 프레임 재할당하지 않습니다.
- Live2D ticker는 모델 준비 과정에서는 화면 밖 캐릭터도 계속 실행해 로딩 교착을 피합니다. 모델이 준비된 뒤에는 `.is-camera-hidden`, 준비되지 않은 `prompt-top`, 백그라운드 탭의 ticker를 정지하고 다시 보일 때 같은 인스턴스를 재개합니다. 다인 `close`의 화면 내 주변 인물은 ticker도 활성 상태를 유지합니다.
- URL 기반 게임은 `model directory + relative file references` 방식으로 로드해 텍스처/모션 경로를 안정적으로 해석합니다.
- ZIP(blob URL) 로딩은 `model3.json`의 blob 절대 참조를 모델 디렉터리 기준 상대 키로 재작성해 동일 런타임 경로 규칙을 유지합니다.
- 챕터 프리로드 단계에서 `model3.json`을 파싱해 `Moc/Physics/Pose/UserData/DisplayInfo/Textures/Expressions/Motions` 참조 자산을 재귀 큐로 선로딩합니다.
- Live2D 모델을 참조하는 챕터는 자산 프리로드와 동시에 렌더러 모듈과 Cubism Core를 예열합니다. 첫 scene pause 시점에 노출된 Live2D 슬롯(`left/center/right`)의 ready/error 신호를 수집해 로딩 오버레이 해제 시점을 동기화합니다.
- 로딩 전에 `Moc`와 첫 `Textures[]` 항목을 선검사하고, 실패 시 즉시 오류 문구를 표시합니다.
- 로딩이 장시간 완료되지 않으면 내부 `state`/텍스처 카운트를 기반으로 정체(stalled) 진단 메시지를 표시합니다.
- Cubism Core 또는 모델 리소스 로드 실패 시 캐릭터 레이어에 오류 문구를 표시합니다.
- Live2D 코어/샘플 모델 자산은 별도 라이선스가 적용되므로, 재배포/상업 이용 시 원본 라이선스 문구와 조건을 반드시 확인합니다.
- `easy-cl2d`가 포함하는 수정 Cubism Framework의 NOTICE와 Live2D 라이선스 안내 사본은 `assets/licenses/live2d/easy-cl2d-*`에 보존합니다.
- Live2D 모델의 고지 문구와 이용 조건 링크는 게임의 `config.yaml.legalNotices`에 선언할 수 있습니다.
- YAVN은 ZIP/외부 데이터로 미지정 Live2D 모델을 추가할 수 있어 “확장 가능한 애플리케이션”에 해당할 가능성이 있습니다. 공개 서비스 운영자는 사업자 규모와 무관한 사전 심사·계약 필요 여부를 Live2D에 확인해야 합니다.
- 종합 고지는 저장소 루트 `THIRD_PARTY_NOTICES.md`, Live2D 참고 파일은 `assets/licenses/live2d/`, SUITE OFL 전문은 `assets/licenses/fonts/LICENSE`에 보관합니다.

## 8-8) 비디오 컷신 재생 복구/스킵 게이지 동작

- 컷신(`video`) 재생 중 브라우저 포커스 이탈 또는 탭 비가시 상태가 발생해도, 복귀 시 자동 재생 복구를 시도합니다.
- 복구 트리거는 `visibilitychange(visible)`, `focus`, `pageshow` 이벤트입니다.
- 네이티브 `<video>`가 가시 상태에서 일시정지되면 즉시 `play()`를 재시도합니다.
- YouTube 컷신은 Player API 명령(`playVideo`)으로 복귀 재생을 재요청합니다.
- `HOLD TO SKIP` 진행바는 포인터 해제 후 재누름 시 0%부터 즉시 갱신되어 퍼센트 텍스트와 시각 상태가 어긋나지 않습니다.

## 8-9) 시작 화면(Start Gate) + 저장 키 동작

- `config.yaml.startScreen`이 없으면 시작 화면은 비활성화됩니다. (기존 즉시 실행과 동일)
- `startScreen` 객체를 선언하고 `enabled: true`면 시작 화면을 노출합니다.
- `startScreen.titleColor`가 있으면 Start Gate 제목의 `--start-gate-title-color` 토큰을 게임별 값으로 덮어씁니다. URL·ZIP 프리뷰와 초기화면 복귀에 동일하게 적용됩니다.
- `showTitle: true` 제목 블록은 어두운 배경 그라데이션과 다중 그림자, `word-break: keep-all`과 안전한 강제 줄바꿈을 사용합니다. 768px 이하에서는 safe-area를 제외한 폭과 더 작은 반응형 글자 크기를 적용하므로 밝은 키아트·사용자 지정 제목색·긴 한글 제목이 화면 밖으로 밀리거나 배경에 묻히지 않습니다.
- `showTitle: false`인 내장 타이틀 이미지는 모바일 세로 화면에서 어두운 `cover` 배경 위에 별도 전경 이미지로 표시합니다. 이때 원본 비율을 유지해 이미지 안의 제목이 좌우로 잘리지 않으며, 데스크톱과 모바일 가로 화면은 기존 `cover` 구성을 유지합니다.
- 버튼 기본값:
  - 시작 버튼 텍스트 `startButtonText`: `시작하기`
  - 버튼 위치 `buttonPosition`: `auto`
- `startScreen.music`을 지정하면 시작 화면에서만 루프 재생됩니다.
- 챕터의 `music` 액션으로 로컬 오디오 트랙이 바뀌면 이전 곡과 새 곡이 약 420ms 동안 크로스페이드됩니다. 같은 에셋 키를 연속 지정하면 재생 위치를 유지합니다.
- 배경음악 끄기, 초기화면 이동, 명시적 BGM 정지는 크로스페이드 대기 없이 즉시 반영됩니다. YouTube BGM 전환은 기존 Player API 동작을 유지합니다.
- URL 게임(`/game-list/:gameId`)의 자동저장 키는 `vn-engine-autosave:game:<gameId>`를 사용합니다. 수동 저장과 챕터 시작점은 같은 키에 각각 `:manual`, `:chapter` 접미사를 붙입니다.
- 선택 확정 직전 상태는 같은 게임 키의 `:choice-recovery`와 `:choice-recovery-trail`에 일반 자동저장과 분리해 기록합니다. 긴 실패 후일담 중 새로고침해도 이 복구점은 덮어쓰이지 않습니다. 저장 불러오기·지도 이동 때는 복원한 지점 이후의 기록만 잘라 냅니다.
- ZIP 게임은 파일명과 크기를 조합한 `vn-engine-autosave:zip:<fingerprint>` 키를 사용해 서로 다른 ZIP의 저장 충돌을 막습니다. 같은 ZIP을 다시 올리면 해당 저장을 복원할 수 있습니다.
- 자동저장은 항상 켜져 있으며 진행 커서가 바뀔 때 갱신합니다(`gameOver` 액션 위로는 저장하지 않음). `config.yaml.autoSave`와 예전 플레이어 토글 값은 읽기만 하고 무시합니다. 챕터 시작점은 챕터 진입 시 항상 기록합니다.
- 자동·수동 저장과 JSON 백업은 현재 배경의 `assets.backgrounds` 에셋 ID를 선택 메타·상태·인벤토리와 함께 기록합니다. 불러오기는 먼저 저장 커서까지 연출을 재생한 뒤 유효한 저장 배경 ID를 최종 적용합니다. 따라서 분기 재생이 저장 scene에 닿지 못하는 경우에도 저장 당시 배경을 복원합니다. 이 필드가 없는 구버전 저장은 같은 챕터의 스토리 로그와 현재 scene에서 각 커서 직전의 마지막 `bg`를 순서대로 유추하고, 유추할 수 없을 때만 기존 커서 재생 결과를 사용합니다.
- 저장의 `gameTitle`은 현재 게임 제목과 일치해야 합니다. `version`이 다른 저장은 이전 버전 기록으로 표시하고, 플레이어가 확인한 뒤에만 이어 갑니다. 저장 위치가 사라졌으면 그 장의 처음에서 상태를 유지한 채 이어 갑니다.
- 시스템 탭은 자동 저장(불러오기 가능), 수동 3칸(저장·덮어쓰기 확인·불러오기·지우기 확인), 챕터 시작점, JSON 백업(가져올 때 칸 선택)을 제공합니다. 각 칸은 장 제목·마지막 대사와 화자·상대 시각을 보여 줍니다.
- `이어하기`는 자동·수동 1–3·챕터 가운데 가장 최근 저장을 엽니다. 게임오버의 `마지막 선택으로 돌아가기`와 다중 엔딩의 `마지막 선택으로`는 별도 선택 복구점을 우선 사용합니다. 백업은 현재 게임 제목이 다른 파일을 거부합니다.
- 새 진행 payload와 `.yavn-save.json` 백업 envelope는 각각 `schemaVersion: 2`를 기록합니다. 무버전/v1 진행은 최초 슬롯 조회 또는 백업 가져오기 때 누락된 route/inventory/history/log와 최신 메타를 채워 v2로 다시 저장합니다. 현재 엔진보다 큰 저장/백업 버전은 해석하거나 낮은 버전으로 덮어쓰지 않으며, 백업은 업데이트 안내 오류를 반환합니다.
- 구버전 저장을 읽을 때 현재 챕터에 선언된 상태의 타입이 바뀌었다면 최신 기본값으로 되돌립니다. 다른 챕터에서 다시 사용할 수 있는 미선언 상태/아이템은 그대로 운반해 기존 다중 챕터 게임과의 호환성을 유지합니다. 손상된 음수·소수 action 커서와 현재 scene 길이를 벗어난 커서는 재개하지 않고 안전한 챕터 시작 흐름으로 폴백합니다.
- 브라우저 보안상 엔진이 임의의 특정 폴더에 자동 기록하지 않습니다. 기본 저장은 `localStorage`, 장치 이동은 사용자가 다운로드 위치를 선택하는 백업 파일을 사용합니다.
- 레거시 키(`vn-engine-autosave`)는 URL 로드시 fallback으로 읽고, 실제 resume 성공 시 게임별 키로 마이그레이션합니다.
- URL 모드의 `config.yaml`, `base.yaml`, 챕터 YAML과 존재 확인 `HEAD` 요청은 `cache: no-store`로 최신 원문을 가져옵니다. 한 실행 안에서는 파싱/원문 메모리 캐시를 유지하고 이미지·음원·Live2D 같은 에셋은 기존 장기 캐시를 사용합니다.
- 시작 화면의 `이어하기` 버튼은 URL 게임에서만 노출하며, ZIP 실행에서는 노출하지 않습니다.
- 같은 탭 세션에서 시작/이어하기에 성공하면 `sessionStorage` 플래그로 새로고침 시 시작 화면을 건너뜁니다.
- 인벤토리 모달의 `초기화면 가기` 버튼은 URL 게임에서만 활성화되며, 해당 `sessionStorage` 플래그를 지우고 현재 인게임 BGM을 즉시 정지한 뒤 Start Gate를 다시 표시합니다.
- 런처 쇼케이스/게임 카드 썸네일 우선순위는 `launcher.yaml.thumbnail` -> `config.yaml.startScreen.image` 순서입니다.
- 루트 런처는 아이보리/딥그린의 서재형 디자인으로 브랜드 소개 → 대표작 쇼케이스 → 작품 목록 → 제작 안내를 배치합니다. `src/YavnLogo.tsx`의 책장/선택 갈래 심볼과 벡터 워드마크를 헤더·푸터에 사용하고 `public/favicon.svg`도 같은 심볼을 사용합니다. 스타일은 `src/launcher.css`에 독립되어 있습니다. manifest의 모든 게임을 대표작 캐러셀로 렌더링합니다. 최초 선택 우선순위는 유효한 `?demo=<gameId>` 공유 쿼리, manifest 첫 게임 순서이며 이전 방문의 선택을 `sessionStorage`에서 복원하지 않습니다. 루트 진입은 첫 게임을 정지 상태로 표시하고, 공유 링크의 초기 위치도 스크롤 애니메이션 없이 즉시 맞춥니다. 예전 `#demo=<gameId>` 링크는 유효성을 확인한 뒤 쿼리 형식으로 자동 이전합니다.
- 캐러셀의 라벨, 배경색, 썸네일 위치/배율/오프셋은 `launcher.yaml.showcase`에서 생성된 manifest 데이터로만 결정되며 게임 ID와 태그는 표현 분기에 사용하지 않습니다.
- 스와이프·마우스 드래그·좌우 화살표·키보드 `←`/`→`/`Home`/`End`·인디케이터 선택은 같은 캐러셀 상태를 갱신하지만 평상시 주소는 변경하지 않습니다. `선택 링크 복사`에서만 `?demo=<gameId>` URL을 생성하고, 공유 링크에서 다른 데모를 탐색하면 쿼리를 제거합니다. 검색·태그 필터는 아래 직접 실행 목록에만 적용되며 상단 캐러셀 선택에는 영향을 주지 않습니다.
- 캐러셀은 `embla-carousel-react`의 transform 기반 스냅 엔진을 사용합니다. 뷰포트에 `position: relative`를 지정해 좌우 페이지 여백이 스냅 좌표에 더해지지 않도록 합니다. 드래그·관성 이동 중 `scroll` 콜백을 사용하지 않고 `settle` 이벤트에서 선택 스냅을 한 번만 확정하므로 SEO 메타, 권리 고지, 이미지 로딩 속성이 프레임마다 바뀌지 않습니다. 모든 대표 이미지와 권리 고지 DOM은 이동 전에 안정된 구조로 준비합니다.
- 쇼케이스는 PC에서 소개/이미지 2열, 768px 이하에서 이미지/소개 세로 배치입니다. 모든 슬라이드를 가장 긴 콘텐츠 높이에 맞추고 페이지 전체로 스크롤하므로 작은 뷰포트에서도 실행 버튼과 권리 고지를 자르지 않습니다. 대기·빈 목록·실패 상태는 정적인 안내를 사용하며 실패 시 다시 불러올 수 있습니다. OS 모션 감소에서는 버튼/키보드 캐러셀 이동과 태그 행 위치 복귀를 즉시 처리하고 카드 확대를 생략합니다.
- 대표 슬라이드의 `작품 소스` URL은 모든 게임에 공통으로 `<repositoryUrl>/tree/main/public/game-list/<encodedGameId>`에서 계산합니다. 데모 ID별 URL 분기를 추가하지 않습니다.
- 작품 목록은 데스크톱 4열, 태블릿 2열, 휴대폰 1열로 배치하며 카드 전체가 게임 실행 링크입니다. 하단 제작 소개는 집필·연출·플레이 흐름과 제작 가이드·샘플 YAML 링크를 제공합니다. 헤더의 `내 게임 열기`는 ZIP 업로드이며 처리 중 입력을 비활성화합니다. 엔진 스키마·빌드 ID·매니페스트 시각은 방문자용 헤더와 푸터에 표시하지 않습니다. 공통 입력 처리기는 텍스트 노드의 부모 요소를 확인하고 문서 대상 이벤트는 건너뛰므로 런처 텍스트 선택 중 `closest` 오류를 내지 않습니다. 검색은 명시적 지우기와 빈 결과 초기화를 지원하며, 태그는 사용 빈도순 상위 8개를 우선 표시합니다. 모바일에서도 제작 가이드와 키보드 접근 가능한 ZIP 입력을 유지하고 런처에서는 링크·버튼·텍스트 선택 같은 브라우저 기본 상호작용을 차단하지 않습니다.
- 이전/다음 버튼, 선택 도트, 현재 게임명/번호는 슬라이드 바깥의 전용 탐색 레일에 배치해 긴 제목·요약·실행 버튼과 겹치지 않도록 합니다.
- 각 캐러셀 슬라이드는 `layout/paint` 경계를 별도로 갖고 이미지·텍스트를 슬라이드 내부에서 클리핑합니다. 제목·요약·태그·게임 카드의 긴 문자열은 컨테이너 폭 안에서 줄바꿈되며, 좁은 화면의 태그 행만 내부 가로 스크롤을 허용합니다.
- 시작 화면 타이틀/버튼(`시작하기`, `이어하기`)은 `config.yaml.ui.template` 전역 템플릿(`cinematic-noir` | `neon-grid` | `paper-stage`)을 그대로 적용합니다.
- 시작 화면은 `startScreen.scene`으로 배경 카메라, 투명 이미지 레이어, 깊이별 마우스 시차, 입자, 안개, 조명을 합성하는 타이틀 장면입니다. `scene`을 생략한 기존 게임에도 느린 카메라 이동과 먼지·안개·호흡 조명을 기본 적용합니다. 제목과 버튼은 고정된 위치에서 짧게 등장하며 별도 레이어로 움직이는 배경 위에 유지됩니다. 높이 700px 이하의 작은 세로 화면은 타이틀/메뉴 영역만 스크롤하고 상단 제어와 하단 권리 고지는 유지합니다.
- 시작/이어하기는 선택한 `fade/iris/curtain`으로 화면을 덮으면서 실제 게임 무대를 뒤에서 마운트·디코드합니다. 준비가 끝나면 덮개를 페이드로 열며, 전환 중 중복 입력과 본편 포커스를 차단합니다. 실패하면 같은 시작 화면에서 오류를 표시하고 재시도할 수 있습니다. URL 세션의 시작 완료 플래그는 성공 후에만 기록합니다.
- 시작 화면·챕터 전환 덮개·숨겨진 브라우저 탭에서는 대사 타이핑, `wait`, `say.wait/autoAdvance`, 선택 제한시간, 화면 효과와 공격 단계 타이머를 일시 정지하고 남은 시간부터 이어갑니다. 첫 효과음·화면 효과·공격과 컷신 영상도 덮개가 열린 뒤 진행하므로 준비 중에 첫 장면이 소모되지 않습니다. 에셋 로딩·디코드 감시 타이머는 계속 동작합니다. 챕터 준비 완료 뒤에는 440ms의 공개 페이드가 끝날 때까지 입력과 이야기 시간을 유지합니다.
- 시작 화면은 별도의 움직임 켜기/끄기 버튼 없이 배경 연출을 자동 재생합니다. 음악 버튼은 BGM을 전환하며 시작 음악은 덮개가 닫히는 동안 페이드아웃합니다. 본편 효과 `minimal` 설정도 타이틀의 자동 재생을 끄지 않습니다. OS 모션 감소 설정은 존중하고, 숨겨진 탭에서는 캔버스·시차 루프·영상을 일시 정지합니다. 모바일 입자 수를 줄이고 DPR은 최대 1.5로 제한합니다.
- `/game-list/:gameId` 직접 진입과 Start Gate 실행 직후에는 게임 설정·본편 로딩이 끝날 때까지 비대화형 부트 화면을 유지해 초기 런처·빈 HUD 렌더를 차단합니다. 시작·이어하기 버튼은 뷰포트 측정이나 화면 밖 장거리 이동 없이 최종 위치에서 opacity만 전환하므로 PC·모바일의 첫 페인트에서 튀거나 사라지지 않습니다.
- 시작 화면이 표시되는 동안에도 `config.yaml.seo`를 읽어 `description/keywords/og/twitter/json-ld`를 즉시 갱신합니다.
- 배포 빌드에서는 같은 `config.yaml.seo`가 게임별 정적 HTML에도 반영됩니다. 런타임 갱신은 SPA 내부 상태 전환을 담당하고, 최초 HTTP 응답의 메타는 빌드 산출물이 담당합니다.
- `config.yaml.endingScreen.image`를 지정하면 엔딩 크레딧 오버레이의 배경 이미지를 커스텀할 수 있습니다.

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

## 8-10) UI 템플릿 동작

- `config.yaml.ui.template`으로 시작 화면(Start Gate) + 게임 플레이 화면의 전역 UI 템플릿을 선택합니다.
- 허용값: `cinematic-noir`, `neon-grid`, `paper-stage`
- 적용 범위:
  - 시작 화면 타이틀/버튼(`start-gate`)
  - 챕터 로딩 오버레이(`chapter-loading`)
  - 다이얼로그 박스(`dialog-box`)
  - 비디오 `HOLD TO SKIP` 가이드
  - 선택/입력 게이트(`choice`/`input`)
  - 엔딩 크레딧/진행 카드/재시작 버튼
  - 게임오버 복구 화면
- `ui` 미선언 시 기본값은 `cinematic-noir`입니다.
- 템플릿 값은 활성 챕터 게임 해석 직후 스토어에 반영되어, `setGame` 이전 프리로드 로딩 구간에도 동일한 스타일이 유지됩니다.

## 8-11) 게임 HUD 상태 표시

- 인게임 HUD는 좌측에 현재 게임 제목(`game.meta.title`)을 표시합니다.
- 기능 없는 우측 상시 안내 문구는 표시하지 않습니다.
- ZIP 업로드 로딩 중(`uploading=true`)에만 우측에 `ZIP 불러오는 중`을 표시합니다.
- 긴 대사·기록·인벤토리·시스템·오류·게임오버·엔딩의 내부 스크롤과 런처 태그 가로 스크롤에는 현재 UI 테마와 구분되는 트랙/손잡이를 표시합니다.

## 8-12) 다이얼로그 수동 숨김/복원 동작

- 다이얼로그 박스 우측 상단(박스 외부 컨트롤 레이어)에 `AUTO`와 `숨기기` 버튼을 표시합니다.
- `AUTO`는 플레이어 설정이며 일반 `say`의 타이핑이 끝난 뒤 설정 간격만큼 기다려 다음 대사로 진행합니다. `choice`/`input` 게이트에서는 절대 옵션을 대신 선택하거나 입력하지 않고 정지합니다. 작성자가 `say.autoAdvance`를 선언한 대사는 DSL 타이머가 우선하며 플레이어 AUTO 타이머를 중복 예약하지 않습니다.
- CASE FILE/시스템 설정창 또는 수동 숨김 상태에서는 AUTO 타이머를 취소합니다. 다시 닫거나 대화창을 열었을 때 현재 대사가 이미 완성되어 있으면 설정 간격을 새로 시작합니다.
- 버튼 클릭 시 `dialogUiHidden=true`로 전환하고 다이얼로그 박스를 페이드 아웃합니다.
- 수동 숨김 상태에서는 우측 하단에 작은 `대화창 열기` 버튼을 표시합니다.
- `대화창 열기` 클릭 전까지는 전역 진행 입력(화면 클릭, `Enter`, `Space`)이 엔진 `handleAdvance()`로 전달되지 않습니다.
- 대사 기본 높이는 `170px`, 입력 기본 높이는 `220px`입니다. 선택지는 PC에서 2~4개일 때 2열, 그 외와 모바일에서는 1열의 행 수에 따라 높이를 계산하고 제한시간 표시 공간을 더합니다. 최대 4행까지 계산하며 화면의 안전 높이를 넘는 내용만 내부 스크롤합니다. 게임의 `ui.promptHeight`와 액션별 `promptHeight`는 자동 높이보다 우선합니다. 타이핑 도중에는 바깥 높이를 바꾸지 않습니다. 자동 확장한 선택지·입력 패널은 `prompt-top` 인물을 위로 밀지 않고 기존 읽기 기준선을 유지하며, 명시한 작성자 높이는 캐릭터 기준선에도 반영합니다.
- `다음`·`완료`·`입력 대기`·`선택 대기`를 표시하던 하단 상태 전용 행과 10px 간격은 렌더링하지 않습니다. PC와 모바일 모두 해당 26px을 본문·입력·선택 영역에 돌려주며, 진행 입력은 기존 화면 클릭/`Enter`/`Space`와 각 게이트 컨트롤을 그대로 사용합니다.
- 모바일 다이얼로그는 화면 좌우·하단에 최소 10px 외곽 여백을 두며, 노치·홈 인디케이터의 safe-area inset이 더 크면 해당 값을 우선합니다. 입력 컨트롤은 최소 48px, 선택 카드는 최소 56px 높이를 사용합니다.

## 8-13) 인벤토리 모달 동작

- 인게임 HUD 우측에는 `설정` 텍스트 버튼 대신 가방 기호(원형 아이콘) 버튼을 표시하고, 버튼 하단에 진행 배지(`획득수/전체수`)를 표시합니다.
- 버튼 클릭 시 `가방(획득)`/`도감(전체)` 2탭 인벤토리 모달이 열립니다.
- 모달 상단은 수집 진행 막대를 항상 표시하고, 현재 탭에 탐색할 단서가 있을 때만 검색(이름), 카테고리, 정렬(`order` 우선/이름순)을 제공합니다.
- 빈 가방은 단서 보관 방식을 설명하고 `도감 살펴보기` 버튼을 제공합니다. 검색/카테고리 결과가 비면 `검색 조건 초기화` 버튼으로 두 조건을 함께 해제합니다.
- `도감` 탭의 미획득 아이템은 비활성 잠금 카드(`미발견 단서`)로 표시하며 상세 팝업을 열지 않습니다.
- 모달 본문 그리드는 반응형 고정 열 수를 사용합니다(데스크톱 5열, 태블릿 4열, 모바일 3열, 340px 이하 2열).
- 슬롯 그리드 영역만 스크롤하며, 획득한 슬롯을 누르면 즉시 상세 팝업에 이미지, 카테고리, 설명(`description`)을 표시합니다.
- `획득` 배지는 도감 탭의 획득 카드에만 표시하고, 가방과 미획득 카드에서는 중복 상태 문구를 숨깁니다.
- `Esc` 키로 인벤토리 모달을 닫을 수 있고, 닫힌 뒤 포커스는 HUD 가방 버튼으로 복귀합니다.
- 플레이 감각과 `초기화면 가기`는 인벤토리 탐색에서 분리해 시스템 탭에 배치합니다. ZIP 실행 게임에서는 초기화면 버튼을 비활성화합니다.
- 인게임 UI는 `gameInterface.css`의 공통 색상·간격·타이포그래피를 사용하고 세 가지 `ui.template`의 분위기를 유지합니다. HUD는 기록·소지품·메뉴의 SVG 아이콘과 PC용 짧은 이름을 표시합니다. 대화창은 폭을 제한한 읽기 영역, 선택지는 번호·진입 아이콘을 갖춘 버튼으로 구성합니다. 게임 메뉴는 PC 왼쪽 탐색 메뉴와 모바일 상단 탭을 사용하며 기록은 시간순 목록, 소지품은 이미지 카드와 상세 보기, 저장·설정은 작업별 카드로 구성합니다. 게임오버·엔딩·로딩·컷신 제어도 같은 버튼과 글자 규칙을 따릅니다.
- 메뉴 탭은 방향키와 `Home/End`로 이동합니다. 메뉴/소지품 상세의 `Tab` 초점은 열린 창 안에서 순환하고, `Esc`는 상세→메뉴→플레이 순서로 닫으며 열었던 버튼에 초점을 돌려줍니다. 메뉴가 열린 동안 타이핑·선택 제한시간·대기·공격/효과의 이야기 시계와 CSS 타이머를 함께 멈추고 닫으면 남은 시간부터 이어갑니다. 저장·검색·필터·음량 조절은 그대로 사용할 수 있습니다.
- 시스템 탭은 자동 저장의 작동 상태와 최근 복구 시각을 상단 보호 카드에 표시하고, 수동 저장·챕터 시작점·JSON 백업·플레이 감각·법적 고지를 독립 역할 카드로 분리합니다. 플레이 감각은 텍스트 출력 배속(`0.75/1/1.5/2×`), 플레이어 AUTO와 완료 후 간격(`800/1400/2200ms`), 화면 효과 강도(`full/reduced/minimal`), BGM 활성/음량, SFX 음량을 제공합니다. 데스크톱은 저장 카드 2열과 플레이 감각 2열 컨트롤, 모바일은 모두 1열이며 현재 진행 저장만 주요 작업 색상을 사용합니다.
- 플레이어 텍스트 배속은 `config.settings.textSpeed`의 기본 CPS와 대사 내부 `<speed=...>` 구간 CPS에 같은 비율로 적용합니다. YAML에 작성된 상대적인 빠르기 차이는 유지하면서 전체 읽기 속도만 바뀝니다.
- 모바일 세로 화면의 케이스 파일은 플레이 화면과 같은 전체 게임 뷰포트에서 안전영역을 확보하고 헤더/탭을 고정합니다. 시스템 카드에는 `grid-auto-rows: max-content`를 적용해 각 카드가 컨트롤까지 포함한 내용 높이를 유지하고 카드 목록만 스크롤합니다. `게임 시작 화면으로 가기`와 상태 문구는 하단 고정 행에 유지합니다. 인벤토리 그리드는 수집 헤더와 필터 다음의 `minmax(0, 1fr)` 행을 사용해 남은 공간을 모두 채우며, 상세 이미지는 설명 위에 단일 열로 배치합니다. 짧은 가로 화면은 왼쪽 탐색과 스크롤 가능한 본문을 사용합니다.
- 플레이어 설정은 게임별 키(`vn-engine-settings:<autosave-key>`)에 `schemaVersion: 2`로 저장됩니다. 기존 무버전 payload의 `bgmEnabled/autoSaveEnabled/inventory*` 값은 보존하고 새 속성은 안전한 기본값을 채운 뒤 v2로 다시 기록합니다. 현재 엔진보다 큰 schema는 이해 가능한 값만 메모리에서 사용하고 원본 payload를 덮어쓰지 않습니다.
- 인벤토리 `보기 탭/정렬/카테고리` 마지막 선택도 같은 게임별 키로 저장되어 다음 실행 시 복원됩니다.
- 끄기 상태에서는 현재 BGM을 즉시 정지하고, 켜면 현재 트랙 재생을 재시도합니다.
- BGM 크로스페이드는 32ms interval 대신 `requestAnimationFrame`으로 볼륨을 보간합니다. 설정창이 열린 동안 Live2D `active`를 끄고 캐릭터·스티커·타이핑 CSS 애니메이션을 pause해 모달 뒤 GPU/합성 작업을 줄입니다.
- 모바일 소지품은 2열 카드와 설명 위에 이미지를 둔 상세 시트를 사용합니다. 좁은 가로 화면에서는 메뉴 탐색을 왼쪽에 유지하고 설정 본문을 스크롤해 모든 컨트롤에 접근할 수 있습니다.

## 9) 액션 목록

- `bg` (문자열 또는 전환 객체)
- `attack` (접근·타격·반응 시퀀스)
- `sticker`
- `clearSticker`
- `music`
- `sound`
- `char`
- `say`
- `wait`
- `move` (인물 동선, 9-4-4)
- `emote` (인물 몸짓 프리셋, 9-4-5)
- `place` (시간·장소 표시, 9-4-4)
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

전체 화면 `effect` 프리셋:
- 기본: `shake(280ms)`, `flash(350ms)`, `zoom(420ms)`, `blur(420ms)`, `darken(500ms)`, `pulse(500ms)`, `tilt(320ms)`
- 트레일러: `impact(460ms)`, `glitch(520ms)`, `speedlines(680ms)`, `alarm(760ms)`, `focus(620ms)`
- 역사/서사: `moonveil(900ms)`, `embers(1100ms)`, `crown(1200ms)`, `eclipse(1400ms)`, `starfall(1200ms)`, `inkstamp(720ms)`
- 미등록 CSS-safe 이름(영문자로 시작하고 영문/숫자/`_`/`-`만 사용)은 약 `350ms` 동안 CSS 상태 클래스로 적용되어 게임별 스타일 확장이 가능합니다.
- 문자열 `effect`는 하위 호환을 위해 즉시 다음 액션으로 진행합니다. 연속 선언은 뒤 이펙트가 앞 이펙트를 교체하므로 기존처럼 사이에 `wait`를 둘 수 있습니다.
- 옵션형 `effect: { name, wait: true }`는 프리셋의 실제 지속시간 동안 `busy` 상태로 진행 입력을 잠근 뒤 다음 action을 실행합니다. 같은 효과를 연속 재생할 때도 클래스 제거 프레임을 보장합니다.
- 화면 변형 클래스는 문서 크기를 가진 `.app`이 아니라 그 안의 절대 배치 `.effect-viewport`에 적용됩니다. 바깥 `.app`은 paint/overflow 경계로 동작하므로 `shake/zoom/tilt/impact` 중에도 문서 스크롤 영역이 늘어나지 않습니다. 모달, 선택지, 대사 로그처럼 명시적으로 `overflow: auto`인 내부 영역은 계속 스크롤할 수 있습니다.
- 모든 프리셋은 기본 `full` 모드에서 짧은 중심 bloom과 가장자리 비네트를 공통 envelope로 합성해 타격점의 광량 변화를 분명하게 만듭니다. 플레이어가 `reduced`를 선택하면 흔들림·확대·흐림 진폭과 overlay 광량을 낮추고, `minimal`은 공간 변형/글리치/blur를 짧은 밝기 cue로 대체하며 overlay 광량을 30% 수준으로 낮춥니다. `effect.wait`의 엔진 시간은 설정과 무관하게 기존 프리셋 값을 유지하므로 플레이어 취향이 작성된 게임 흐름을 바꾸지 않습니다. YAML 프리셋 이름과 문법은 바뀌지 않습니다.
- `prefers-reduced-motion` 환경에서는 비필수 모션을 비활성화합니다.

### 장면 연결과 첫 등장

- 같은 사건에서 쇼트가 바뀌면 직전의 소품, 소리, 시선이나 동작을 다음 화면에서 받습니다. 손동작을 가까이 보여 준 뒤 인물이 말을 걸면, 먼저 `camera: wide`로 몸과 위치를 보여 줄 수 있습니다.
- 시간·장소·시점이 바뀌면 앞 장면이 끝날 호흡을 주고, `place`나 `say.channel: card`에 작품에서 확인할 수 있는 시간과 장소를 표시합니다. 시점만 바뀌면 같은 순간의 행동을 상대 쪽에서 처음 한 번 받습니다.
- 날짜, 시각, 정확한 경과 기간과 화면에 표시된 수치는 숫자로 씁니다. 같은 값을 다른 장면에서 다시 보여 줄 때도 표기를 맞춥니다. 예를 들어 자막은 ‘2019년 4월 11일’, 그날을 떠올리는 대사는 ‘12년 전’, 장부에 적힌 정가는 ‘32,000원’으로 씁니다. 일상 대사의 ‘한 번’, ‘두 사람’이나 인물이 입으로 세는 ‘열여덟, 열아홉, 스무 자루’는 장면의 말투에 맞춥니다.
- 현재 시점의 인물이 이름을 알기 전에는 `say.speakerName`으로 “낯선 여자”, “오작인”, “???” 같은 이름표를 씁니다. 이름을 말하는 대사까지 그 이름표를 유지하고, 다음 대사부터 생략하면 캐릭터 이름으로 돌아갑니다. 대사, 휴대폰 메시지, 기록에도 같은 이름표가 적용됩니다.

### `mood` — 화면에 남는 감정

`effect`는 한 번 번쩍이고 사라집니다. `mood`는 **다음 `mood`가 올 때까지 화면에 남습니다.**
장면이 무언가에 가까워지는 동안 단계를 한 칸씩 올리는 데 씁니다.

```yaml
- mood: { tone: ember, level: 1 }
- say: { channel: narration, text: "그쪽이 노랗다." }
- mood: { tone: ember, level: 2, tremor: true }
- say: { channel: narration, text: "노란 것 아래에 흰 것이 쌓여 있다." }
- mood: { tone: ember, level: 3, tremor: true }
- mood: off
```

- `tone`: CSS-safe 이름. `.mood-<tone>` 클래스로 색을 정합니다. 기본 제공은 `ember`(붉은색),
  `cold`(푸른색), `pale`(흰색), `void`(검은색), `warm`(금빛), `dread`(남보라색),
  `grief`(회청색)입니다. 작품이 자기 색을 추가할 수 있습니다.
- `level`: `1`~`3`. 올라갈수록 색이 짙어지고 가장자리가 좁혀 옵니다. 기본 `1`.
- `tremor`: 배경과 캐릭터만 천천히 흔듭니다. HUD와 대사창은 흔들지 않습니다
  (`.stage-content-frame`에 `transform`을 걸면 그 안의 고정 위치 요소가 기준을 잃습니다).
- `mood: off`로 끕니다. 장면·챕터가 바뀌면 함께 풀립니다.
- 색 레이어는 배경 위, 대사창과 조작 버튼을 담은 무대 아래에 깔립니다.
- 플레이어가 연출 세기를 `reduced`로 두면 색만 옅게 남기고 떨림을 끕니다. `minimal`이면 색도
  끕니다. `prefers-reduced-motion`에서는 떨림과 전환을 모두 끕니다.

### `presentation: approach` — 다가가는 선택지

`approach`의 화면 표식은 같은 번호를 연속으로 누르면 선택을 확정합니다.

```yaml
- choice:
    key: light
    presentation: approach
    clicks: 3
    prompt: "멀리 작은 빛이 보인다."
    options:
      - text: "창가의 불빛"
        at: { x: 45, y: 40 }
        mood: ember
        reveal:
          - "창턱에 불이 켜져 있다."
          - "커튼 뒤로 누군가 지나간다."
        goto: window
      - text: "돌아선다"
        goto: leave
```

- `clicks`는 좌표가 있는 선택지에 필요한 연속 입력 횟수입니다. 2~7을 지정할 수 있습니다. 다른 표식을 누르면 그곳에서 첫 걸음부터 시작하고, 빈 장면을 누르면 진행이 초기화됩니다.
- `reveal`은 선택 사항이며, 확정 직전까지 누를 때마다 한 줄씩 표시합니다. 기존 대본에서 `clicks`를 생략하면 `reveal` 줄 수에 한 번을 더한 값이 적용됩니다.
- 진행 중에는 대화창에 횟수가 표시되고 표식이 밝아집니다. `mood`로 단계별 분위기를 주거나 선택지마다 지정할 수 있습니다. 이동 후 분위기를 지우려면 다음 장면에서 `mood: off`를 씁니다.
- 선택 효과와 저장은 마지막 입력에서 적용됩니다. 저장을 다시 열면 표식에서 첫 걸음부터 시작합니다. 명시적 `clicks`는 타이머나 해당 표식의 `forgiveOnce`와 함께 사용할 수 없습니다.

```yaml
- effect:
    name: impact
    wait: true
- say:
    text: "충격 연출이 끝난 뒤 이 대사가 열린다."
```

### 9-0) 장면 전환과 공격 연출

```yaml
- bg: courtyard # 기존 축약형: 다음 액션 즉시 실행, 기본 620ms 디졸브
- bg:
    id: corridor
    transition: fade
    duration: 900
    wait: true
- say:
    channel: narration
    text: "발소리가 멎었다. 문 아래 그림자만 천천히 길어졌다."
- attack:
    attacker: guard
    target: heroine
    from: right
    style: slash
    strength: heavy
    anticipation: 650
    impact: 160
    recovery: 750
    caption: "칼집에서 쇠가 긁히는 소리."
- say:
    char: heroine
    delivery: nervous
    text: "손이… 말을 안 들어."
```

`bg` 옵션:

| 필드 | 값 / 기본값 | 동작 |
| --- | --- | --- |
| `id` | 배경 에셋 ID, 필수 | `assets.backgrounds` 참조 |
| `transition` | `dissolve` / `fade` / `wipeLeft` / `wipeRight` / `cut` | 기본 `dissolve`. `fade`는 암전을 거치고, 와이프는 지정 방향으로 새 배경을 드러냄 |
| `duration` | 0..5000ms, 기본 620 | `cut`은 항상 0ms. 수동 연타의 기존 적응형 모션 정책 적용 |
| `wait` | 객체형 기본 `true` | 새 이미지의 디코드와 화면 전환 완료 뒤 다음 액션 실행. `false`와 문자열 축약형은 즉시 진행 |
| `label` | 생략 시 자동 표시 | `false`로 전체 숨김, `{ name, time }`으로 문구 수정·항목 숨김. 9-4-4 참조 |
| `keepCast` | 기본 `false` | `true`면 배경이 바뀌어도 보이던 인물을 그대로 둠. 같은 방에서 각도나 조명만 바꿀 때 씀 |

배경이 다른 그림으로 바뀌면 보이던 인물은 옛 장소와 함께 퇴장 페이드로 사라집니다. 새 장소에서는 다음 대사의 화자와 `with`에 있는 인물만 다시 등장하고, `with` 없는 대사(내레이션 포함)도 옛 장소의 인물을 다시 부르지 않습니다. 배경 바로 앞에 `char`로 세운 인물은 새 장소로 들어오는 사람으로 보고 남깁니다. 같은 방에서 각도만 바꿀 때처럼 인물을 그대로 두려면 `keepCast: true`를 씁니다.

이미 표시 중인 동일 URL은 다시 전환하지 않습니다. 오래된 완료 알림은 최신 장면에 적용하지 않습니다. 실패한 이미지는 직전 배경을 지우지 않으며, 대기형 요청은 오류를 표시하고 다음 대사를 실행하지 않습니다. 렌더러가 응답하지 않는 경우에도 `12초 + duration + 1초` 상한에서 입력 잠금을 해제하고 오류를 표시합니다. 저장 복원은 배경을 복원하되 이전 전환 대기를 다시 재생하지 않습니다.

`attack` 옵션:

| 필드 | 값 / 기본값 |
| --- | --- |
| `attacker` | `assets.characters`의 인물 ID, 필수 |
| `image` | 선택 사항: `assets.backgrounds`의 공격 전용 장면 컷 ID |
| `target` | 다른 인물 ID 또는 `player`; 기본 `player`는 1인칭 피격 |
| `from` | `left` / `center` / `right`, 기본 `right` |
| `style` | `slash`(베기) / `strike`(충돌) / `shot`(발사), 기본 `slash` |
| `strength` | `light` / `heavy`, 기본 `heavy` |
| `anticipation` | 100..3000ms, 기본 520 |
| `impact` | 80..500ms, 기본 160 |
| `recovery` | 100..3000ms, 기본 620 |
| `approachSound`, `sound` | 접근/타격 시점의 `assets.sfx` ID. 생략 시 엔진 자체 제작 효과음 |
| `caption` | 최대 160자의 짧은 현장 묘사 |

`image`가 있으면 디코드를 확인한 뒤 시퀀스를 시작하고, 이미지 실패 시 기존 배우 연출로 이어집니다. 전용 컷은 접근·타격 후 반응 구간에 사라집니다. 모바일 세로 화면에서는 전체 구도를 contain으로 보존합니다.

공격자와 대상은 2인 `medium` 구도로 묶이고, 화면에 없는 인물은 빈 슬롯을 우선 사용해 자동 배치합니다. 이미 배치한 인물의 표정·원본 보정은 유지합니다. `from`은 접근·타격 방향이며 영구 슬롯 위치를 강제로 바꾸지 않습니다. 접근→타격→반응 순서 동안 클릭·AUTO·수동 저장은 잠기고 완료 후 다음 액션으로 이어집니다. 이전의 단발 화면 효과는 공격 시작 시 정리합니다. 연속된 같은 공격도 독립 시퀀스로 재생하며 챕터 변경·저장 복구 시 타이머와 효과음을 정리합니다. 저장 커서 이전의 공격은 배치만 복원하고 효과음·피격을 다시 실행하지 않습니다.

체력이나 피해량을 자동으로 변경하는 액션은 아닙니다. 실제 결과는 뒤의 `say`, `set`, `branch`, `gameOver`로 작성합니다. ‘누가 어디서 접근하는지 → 피할 공간이 왜 없는지 → 충격 뒤 무엇이 달라졌는지’를 앞뒤 대사에 넣으면 동일한 효과도 장면의 원인과 결과를 갖게 됩니다.

SFX 음량 설정은 기본·사용자 효과음 모두에 적용됩니다. 재생 중 음량을 0으로 바꾸거나 장면을 복구하면 기존 효과음도 정지합니다. `reduced`/`minimal` 및 OS 모션 감소 설정은 공격의 흔들림·돌진·섬광선을 제거하고 순서·캡션·입력 잠금 길이는 유지합니다. `minimal`은 배경 애니메이션도 제거합니다.

### 9-0-1) 결말별 연출 메타데이터

```yaml
# config.yaml — 경로 대신 에셋 ID를 참조
endings:
  dawn:
    title: "새벽까지 살아남다"
    message: "두 사람은 함께 성문을 빠져나왔습니다."
    epilogue: "다음 날에도 그 문은 열려 있었습니다."
    background: morning_gate
    music: aftermath
    tone: hopeful
```

`epilogue`, `background`, `music`, `tone`은 선택 사항입니다. `tone`은 `hopeful`/`tragic`/`mystery`로 결말의 강조색을 정합니다. 배경 우선순위는 개별 엔딩의 `background` → 공통 `endingScreen.image` → 마지막 플레이 장면입니다. 엔딩 배경은 챕터 시각 에셋 프리로드에 포함되며 배경·음악 참조 오류는 게임 해석 단계에서 검사합니다. 기존 `title`/`message`만 있는 엔딩과 엔딩 정의가 없는 게임도 새 결과 화면을 사용합니다.

### 9-1) `sticker.inputLockMs` 입력 잠금

`sticker` 액션에 `inputLockMs`(ms)를 지정하면, 해당 스티커를 표시한 직후 지정 시간 동안 입력 제출을 잠글 수 있습니다.

```yaml
- sticker:
    id: item_popup
    image: item_tea_residue_report
    width: 22
    y: 30
    inputLockMs: 500
```

실행 규칙:
- 잠금 시간 동안 `input` 제출과 `choice` 선택 버튼이 비활성화됩니다.
- 잠금 시간이 끝나면 현재 액션이 완료되고 다음 액션으로 자동 진행됩니다.

추가 규칙:
- `sticker.enter.duration`, `clearSticker.leave.duration` 사용자 지정은 제거되었습니다.
- 스티커 이펙트 시간은 엔진 기본값(enter `280ms`, leave `220ms`) 고정이며 `effect/easing/delay`만 지정합니다.

### 9-2) `choice` 옵션별 1회 유예

`choice` 액션은 잘못 누른 선택지를 "한 번만 봐주기" 동작으로 처리할 수 있습니다.

- `choice.forgiveOnceDefault` (optional): 해당 choice의 옵션 기본 유예값
- `choice.forgiveMessage` (optional): 기본 유예 문구
- `choice.options[].forgiveOnce` (optional): 개별 옵션 유예값(기본값 override)
- `choice.options[].forgiveMessage` (optional): 개별 옵션 유예 문구

실행 규칙:
- 유예가 활성화된 옵션은 첫 클릭에서 `goto/set/add`를 실행하지 않습니다.
- 같은 옵션을 다시 클릭하면 원래 분기가 실행됩니다.
- 유예 문구 우선순위: `options[].forgiveMessage` -> `choice.forgiveMessage` -> 엔진 기본 문구

### 9-3) `choice`/`input`에서 캐릭터 노출

`say` 액션 없이도 `choice`/`input` 단계에서 캐릭터를 직접 노출할 수 있습니다.

- `choice.char` (optional): 주 캐릭터 참조 (`캐릭터ID` 또는 `캐릭터ID.표정`)
- `choice.with` (optional): 함께 노출할 보조 캐릭터 참조 배열
- `choice.camera` (optional): 해당 선택 장면의 무대 카메라 쇼트/대상
- `choice.framing` (optional): 주 캐릭터의 등록된 구도 프리셋 이름
- `input.char` (optional): 주 캐릭터 참조 (`캐릭터ID` 또는 `캐릭터ID.표정`)
- `input.with` (optional): 함께 노출할 보조 캐릭터 참조 배열
- `input.camera` (optional): 해당 입력 장면의 무대 카메라 쇼트/대상
- `input.framing` (optional): 주 캐릭터의 등록된 구도 프리셋 이름

실행 규칙:
- `char`가 있으면 해당 단계에서 캐릭터 노출/표정 동기화를 즉시 적용합니다.
- `with`를 생략하면 현재 `char` 액션으로 무대에 배치된 인물을 모두 노출합니다. 이 기본 앙상블은 `say` 화자가 바뀌거나 화자 없는 내레이션이 나와도 유지됩니다.
- `with`를 명시하면 화자와 목록에 적은 인물로 화면을 좁힙니다. `with: []`는 화자 단독 컷이고, 화자가 없으면 빈 무대입니다.
- `char` 배치는 해당 scene에서 사용할 수 있는 배우를 올리는 동작이지, 모든 대사에서 물리적으로 같은 장소에 있다는 선언이 아닙니다. 숨기·엿듣기·문 안팎·원거리 장면은 `with`를 생략하지 말고 각 숏에 실제로 보이는 인물만 명시합니다.
- 권장 공간 연출은 `숨은 인물 단독 → 대화 상대 2인 → 숨은 인물 반응 → 발각 뒤 전원`, `문밖 인물 단독 ↔ 문 안 인물 단독`, `원거리 양쪽 단독 → 접근 뒤 2인` 순서입니다. 내레이션도 `with`를 사용할 수 있으므로 보이지 않는 목소리와 빈 환경 컷을 분리할 수 있습니다.
- `camera`가 있으면 캐릭터 노출을 바꾸지 않고 무대 전체의 쇼트와 대상만 변경합니다.
- `framing`이 있으면 `char`의 현재 구도도 함께 변경합니다. `framing`만 단독 선언할 수는 없습니다.
- `char`를 생략하면 대사 화자만 없고 현재 무대 앙상블은 유지합니다.

### 9-3-1) 장면 단위 무대 카메라

원화의 전신·상반신 범위는 `framings`로, 장면 전체의 쇼트와 대상은 `camera`로 설정합니다. `camera`는 독립 액션과 `say/choice/input` 내부에 모두 선언할 수 있습니다.

```yaml
assets:
  characters:
    heroine:
      base: assets/char/heroine.webp
      facing: left
      calibration: { scale: 1.06, x: 0, y: -2, spacing: 0.98 }
    king:
      base: assets/char/king.webp
      facing: right
      calibration: { scale: 1 }

scenes:
  audience:
    actions:
      - bg: throne_hall
      - camera: wide
      - char: { id: heroine, position: left }
      - char: { id: king, position: right }
      - say:
          char: heroine
          with: [king]
          camera: medium
          text: "전하께 드릴 말씀이 있습니다."
      - camera:
          shot: reaction
          target: king
          transition: pan
          duration: 460
      - say:
          char: king
          with: [heroine]
          camera: close
          text: "계속 말해 보아라."
```

필드와 범위:
- 문자열 축약: `camera: wide | medium | close | reaction`
- 객체형 `shot` (required): `wide | medium | close | reaction`
- 객체형 `target` (optional): `group | speaker | 캐릭터ID`. 명시 ID는 등록 캐릭터 참조 검증을 받음
- 객체형 `transition` (optional): `cut | push | pan`
- 객체형 `duration` (optional): `0..3000ms`. `cut`은 항상 0ms
- `assets.characters.<id>.calibration.scale` (optional): `0.5..2`, 기본 `1`
- `assets.characters.<id>.calibration.x/y` (optional): `-30..30`, 기본 `0`
- `assets.characters.<id>.calibration.spacing` (optional): `0.75..1.25`, 기본 `1`. PC 2·3인 구도에서 보이는 에셋들의 평균으로 계산하는 대칭 최대 간격 배율

기본 동작:
- `wide`: `target: group`, `transition: cut`, `duration: 0`
- `medium`: `target: group`, `transition: push`, `duration: 520`
- `close`: 현재 액션 화자, `transition: push`, `duration: 520`
- `reaction`: 현재 액션 화자 또는 명시 대상, `transition: pan`, `duration: 380`
- 카메라 상태는 다음 지시까지 유지되며 저장 복원 시 현재 커서까지 액션을 재생해 동일 상태로 돌아옵니다.
- 엔진의 최초 구도는 `medium`입니다. 명시한 카메라 쇼트와 대상은 다음 카메라 지시까지 유지되며, 화자 변경이나 화자 없는 내레이션만으로 확대가 풀리거나 다른 인물에게 팬하지 않습니다. 대상이 실제로 숨거나 퇴장하면 수평 팬만 그룹 중앙으로 돌아오고 쇼트 배율은 유지합니다. 대화 구도로 돌아가려는 지점에 `camera: medium`을 명시합니다.
- 대사 문자열과 대화창 높이는 카메라 상태에 영향을 주지 않습니다. 같은 인물·같은 `camera`가 이어지면 고정된 쇼트를 유지하고, 좌우 위치 이동은 새 `char.position`, 배율 전환은 다른 `camera` 지시가 있을 때만 수행합니다.
- 연속 액션이 같은 캐릭터 슬롯, 화자 우선순위, `with` 노출 집합, 카메라 상태를 다시 계산해도 스토어는 기존 참조를 유지합니다. 실제 표정·배치·대상·쇼트가 바뀌지 않은 대사는 캐릭터 진입이나 카메라 전환을 재시작하지 않습니다.
- `medium`은 1·2·3인 고정 구성에 동일한 기기별 최종 배율을 적용합니다. 축약형 `camera: close`는 현재 그룹의 수평 구도를 유지한 채 단일 절대 배율만 적용합니다. 객체형 `close`에 `target`을 명시하면 기본 `pan`으로 대상 앵커를 중앙에 맞추며, 명시적 `push`는 수평 이동 없이 확대만 보간합니다. `reaction` 기본값도 `pan`이고, `transform-origin`은 대상마다 바꾸지 않습니다.
- PC 앙상블은 모바일과 같은 2인 25%/75%, 3인 25%/50%/75% 구성을 출발점으로 삼되 유동 간격에 260px 상한을 사용하며, 보이는 배우들의 평균 `calibration.spacing`으로 넓거나 좁은 실루엣을 대칭 보정합니다.
- `prefers-reduced-motion`에서는 카메라와 캐릭터 위치 전환을 즉시 적용합니다.

### 9-3-2) 레거시 캐릭터 구도 프리셋

기존 게임 호환을 위해 `assets.characters.<id>.framings`와 액션별 `framing`도 계속 지원합니다. 새 작품의 쇼트 연출에는 위 장면 카메라를 권장합니다.

```yaml
assets:
  characters:
    heroine:
      base: assets/char/heroine.webp
      facing: left
      defaultFraming: full
      framings:
        full: { scale: 1 }
        bust: { scale: 2 }
        closeup: { scale: 2.5, x: 1, y: 1 }

scenes:
  audience:
    actions:
      - char: { id: heroine, position: center, framing: full }
      - say:
          char: heroine
          framing: bust
          text: "전하께 드릴 말씀이 있습니다."
      - choice:
          char: heroine
          framing: closeup
          prompt: "왕이 잔을 든다. 지금 막을까?"
          options:
            - { text: "대신 마신다", goto: drink }
            - { text: "상을 엎는다", goto: stop }
```

필드와 범위:
- `defaultFraming` (optional): `char.framing` 생략 시 사용할 프리셋 이름
- `facing` (optional): 원본의 고유 시선 `left | right | front`. 좌우 대화 구도에서 화면 안쪽을 보도록 자동 반전하며, 미지정이면 기존 방향을 유지
- `framings.<name>.scale` (required): `0.5..3` 배율
- `framings.<name>.x/y` (optional): `-100..100` 범위의 이미지 기준 퍼센트 이동값, 기본 `0`
- `char.framing`: 무대 배치 시 적용하는 지속 구도
- `say.framing`, `choice.framing`, `input.framing`: 해당 액션의 주 캐릭터 구도

실행 규칙:
- 구도 이름은 해당 캐릭터의 `framings`에 존재해야 합니다. `defaultFraming`도 같은 검증을 받습니다.
- `say/choice/input.framing`은 반드시 같은 액션의 `char`와 함께 선언합니다. `캐릭터ID.표정` 참조도 기본 캐릭터 ID로 검증합니다.
- 액션에서 `framing`을 생략하면 화면의 직전 구도를 유지합니다. 새 `char` 배치에서 생략하면 `defaultFraming`, 그것도 없으면 하위 호환 기본값 `full`/`scale: 1`을 사용합니다.
- 감정 표정으로 소스가 교체되어도 같은 구도 프리셋 이름을 보존합니다.
- 기본·감정 원화는 같은 고유 시선을 사용해야 합니다. `left/right`는 좌우 슬롯에서는 상대를 향하고, 단독 `center`에서는 원화 방향을 유지합니다.

### 9-4) `say.delivery` 감정형 타이핑

`say.delivery`는 대사의 전달 감정을 타이핑 리듬과 입력 글자 반응에 연결합니다.

```yaml
- say:
    char: 레이코.nervous
    delivery: whisper
    text: "그걸... 어디서 확인했죠?"
```

허용값:
- `neutral`: 기본 리듬
- `calm`: 안정적이고 여유 있는 리듬
- `nervous`: 불규칙한 속도와 긴 말줄임표 호흡
- `angry`: 빠르고 짧은 호흡과 강한 입력 반응
- `whisper`: 느리고 옅은 입력 반응
- `shout`: 가장 빠른 리듬과 강한 잔광
- `sad`: 느린 속도와 긴 문장 여운
- `deduction`: 흔들림 없이 단호한 추리 리듬

실행 규칙:
- `config.yaml.textSpeed`와 `<speed=...>`는 초당 grapheme 수(CPS)이며 숫자가 클수록 빠릅니다.
- 실제 지연은 대략 `1000 / (CPS × delivery 배율 × 감정 흔들림)`이고 글자당 16~900ms로 제한되며, 공백은 일반 글자의 62% 시간을 사용합니다.
- 속도 배율은 `neutral 1.00`, `calm 0.90`, `nervous 1.02`, `angry 1.20`, `whisper 0.76`, `shout 1.34`, `sad 0.70`, `deduction 0.94`입니다.
- 말줄임표 추가 호흡은 같은 순서로 `280/330/480/210/420/170/560/360ms`이며 쉼표와 문장 끝에도 프로필별 호흡이 붙습니다.
- 캐릭터 선언의 `defaultDelivery`는 해당 인물의 평상시 리듬입니다. 예: `assets.characters.서연.defaultDelivery: calm`.
- 우선순위는 `say.delivery` 명시값 -> `say.char`의 표정 -> 현재 표시 중인 화자의 표정 -> 캐릭터 `defaultDelivery` -> `neutral`입니다.
- 기본 자동 연결은 `serious/think -> deduction`, `angry -> angry`, `nervous/worried/scared -> nervous`, `surprised -> shout`, `proud/calm -> calm`입니다.
- 쉼표, 마침표, 물음표, 느낌표, 말줄임표, 줄바꿈 뒤에 감정별 정지가 자동 추가됩니다.
- `angry/shout/sad/deduction`의 마지막 입력 글자 색과 잔광은 활성 UI 템플릿 변수를 사용합니다. `paper-stage`는 붉은 인주·먹색·금갈색, 기본 시네마틱은 따뜻한 호박색·불꽃색, `neon-grid`는 청록·자홍 계열이며 밝은 종이 대화창에는 추리 대사 전체의 발광을 깔지 않습니다.
- `<speed=...>` 구간과 함께 사용하면 해당 CPS에 감정별 속도 배율과 호흡을 추가 적용합니다.
- 타이핑은 `Intl.Segmenter` 기반 grapheme 단위로 진행해 이모지와 결합 문자를 중간에서 자르지 않습니다.
- 타이핑 스케줄러는 `requestAnimationFrame`으로 페인트와 동기화합니다. 프레임이 늦어 여러 grapheme의 예정 시각이 지난 경우 최신 단계까지 루프에서 계산하되 스토어에는 한 번만 기록합니다. `DialogueText`만 고빈도 타이핑 필드를 구독하고 앱 본체는 화자·채널·카메라처럼 문장 단위로 바뀌는 필드만 얕게 구독하므로 캐릭터/스티커 계산이 글자마다 반복되지 않습니다.
- 클릭 즉시 완성(`clickToInstant`)과 `say.autoAdvance` 동작은 기존과 동일합니다.
- `prefers-reduced-motion`에서는 마지막 입력 글자 애니메이션을 제거하고 타이핑 시간 규칙만 유지합니다.

### 9-4-1) `say.channel` 대사 표시 채널

`say.channel`은 인물 대사와 화자 없는 문장을 화면 의미에 따라 분리합니다.

```yaml
- say:
    channel: record
    text: "왕실 기록에는 그날의 결정이 한 줄로 남았다."
- say:
    channel: system
    text: "새로운 증언을 확보했습니다."
```

허용값:
- `dialogue`: 인물 대사. 화자명이 있는 일반 대화창
- `narration`: 시간·장소·관찰 서술
- `record`: 문서·역사·판결처럼 작품 안에 남는 기록
- `system`: 선택 결과와 엔진 안내
- `thought`: 주인공의 짧은 속마음. 어두운 고대비 표면과 속마음 표식
- `action`: 주인공이 느끼거나 직접 하는 행동. 화자 없는 어두운 고대비 표면

실행 규칙:
- 생략 시 `char`가 있으면 `dialogue`, 없으면 `narration`입니다.
- 채널은 `delivery`, `<speed>`, `wait`, `unskippable`, `autoAdvance`와 독립적으로 함께 사용할 수 있습니다.
- 현재 채널은 다이얼로그 상태와 스토리 로그에 함께 저장합니다. 구형 저장 데이터에 채널이 없으면 기존 화자/서술 표시로 복구합니다.
- `record/system`은 채널 라벨과 전용 테두리·배경을 사용하며, 모션 감소 설정과 무관하게 의미 구분을 유지합니다.
- `narration`은 대화창 위의 중복 `서술` 라벨을 표시하지 않습니다. `narration/record/system` 비대화 채널은 배경 이미지의 밝기를 런타임에 추정하지 않고 템플릿별 고대비 전용 배경을 사용합니다. `paper-stage`는 세 채널 모두 완전 불투명한 종이색 바탕을 적용하며, 스토리 로그의 채널 구분은 그대로 보존합니다.

### 주인공 시점과 직접 행동 (2026-09-10)

`thought/action`은 타이핑·기록·저장 기능을 그대로 사용합니다. `char`를 지정하면 이름과 카메라 대상은 유지하지만, 실제 발화자 `speakerId`를 비워 말하는 캐릭터의 확대 강조를 적용하지 않습니다. 주인공의 눈으로 주변을 보는 장면은 `char`를 생략하고 `with: []`, `camera: wide`를 지정합니다. 화자 없는 `choice/input`에서도 명시한 `with: []`가 적용됩니다.

```yaml
- say:
    channel: thought
    with: []
    camera: wide
    text: "문밖의 발소리가 멎었다. 나를 기다리는 건가?"
    continueLabel: "문틈에 귀를 댄다"
- say:
    channel: action
    with: []
    text: "뺨에 나무의 찬 기운이 닿는다. 바깥에서 고리가 걸린다."
```

`continueLabel`은 1~60자의 행동 버튼입니다. 타이핑이 끝나고 입력 잠금이 풀린 뒤 버튼 클릭 또는 버튼에 초점을 둔 Enter/Space로 진행합니다. 배경 클릭은 타이핑을 완성할 수 있지만 행동을 대신 실행하지 않습니다. 플레이어 AUTO는 이 지점에서 기다리고 다음 일반 대사부터 다시 진행합니다. 작성자 `autoAdvance`와 함께 지정하면 파싱 오류입니다. 메뉴·가려진 화면·로딩 중에는 행동도 진행되지 않습니다. 자동 높이는 210px이며 명시적 `promptHeight`가 우선합니다.

장소를 옮길 때는 이동 이유를 먼저 보여 주고 행동 버튼 다음에 `bg/goto`를 둡니다. 매 문장에 버튼을 붙이지 말고 문을 열기, 위험한 곳으로 들어가기, 다음 장의 목적지를 결정하기처럼 의도가 필요한 순간에 사용합니다. `action`에는 감각과 관찰, `thought`에는 아직 모르는 것과 망설임을 두며 조사 전에 정답을 설명하지 않습니다.

### 화면에서 직접 살펴보기: `choice.presentation: explore`

```yaml
# base.yaml의 state에 read_letter: false, read_seal: false 선언
- choice:
    key: inspect_desk
    presentation: explore
    prompt: "종이와 인장. 어느 쪽부터 볼까?"
    with: []
    camera: wide
    options:
      - text: "접힌 편지"
        at: { x: 27, y: 65 }
        goto: inspect_letter
      - text: "붉은 인장"
        at: { x: 73, y: 65 }
        goto: inspect_seal
      - text: "살펴본 흔적을 대조한다"
        when:
          all:
            - { var: read_letter, op: eq, value: true }
            - { var: read_seal, op: eq, value: true }
        goto: deduction
```

- `at.x/y`는 0~100이며 HUD와 대화창을 제외한 **장면 영역**의 비율입니다. `at`이 있는 선택에는 번호 표식이 붙고, 좌표가 없는 선택은 대화창에 표시됩니다. 번호는 대본 순서로 정해져 조사 도중 선택지가 줄어도 유지됩니다.
- `at`은 `presentation: explore`와 `approach`에서 사용합니다. 조건을 붙일 때는 항상 볼 수 있는 표식이나 다음 행동을 남겨 두세요.
- 표식은 최소 44px의 터치 영역을 갖습니다. 화면 가장자리나 겹치는 위치에서는 엔진이 가능한 한 가까운 빈 곳으로 옮깁니다. PC와 모바일 세로·가로에서 물건과 표식의 위치를 확인하세요.
- 관찰 장면은 `say`로 물리적 사실을 보여 준 뒤 `set`으로 확인 플래그를 기록하고 같은 조사 선택으로 돌아옵니다. 조사 상태는 기존 저장과 선택 이력에 남습니다.

`investigation: { width: 1600, height: 900 }`을 추가하고 배경의 원본 크기를 적으면 `at.x/y`가 그림을 기준으로 한 0~100% 좌표가 됩니다. `explore`에서는 조건 때문에 선택할 수 없게 된 조사 지점이 확인 완료로 표시되므로 지점별 `when`은 확인 플래그에 연결하세요. [무원 첫 장](../public/game-list/muwon/0.yaml)의 `c1_examine`에서 실행할 수 있습니다.

갈림길 없이 장면 속 물건 하나를 누르게 할 때는 기존 `say`에 좌표를 추가합니다. 입력을 마치면 바로 다음 액션으로 진행하며 별도의 선택 기록을 만들지 않습니다.

```yaml
- say:
    channel: action
    text: "탁자 위에 봉투가 놓여 있다."
    continueLabel: "봉투를 펼친다"
    at: { x: 54, y: 62 }
```

`choice.evidence`는 문자열 ID 1개나 비어 있지 않은 문자열 배열을 받습니다. `inventory`에 선언하고 플레이 중 획득한 단서 가운데 설명이 있는 것만 표시되며, 여럿이면 선택 전에 단서 대조 화면으로 펼쳐 볼 수 있습니다. 같은 무원 챕터의 `c1_reasoning`에 예가 있습니다.

`music: null`은 재생 중인 배경 음악을 멈춥니다. 다음 `music` 액션에서 지정한 트랙부터 재생하며, 정지 상태가 저장·복원에도 반영됩니다.

### 9-4-2) `say.when` 조건부 대사

이전에 확보한 단서, 관계, 정책에 따라 같은 scene 안에서 다른 반응을 재생하려면 `say.when`을 사용합니다.

```yaml
- say:
    when: { var: clue_note, op: eq, value: true }
    char: 탐정.think
    text: "아까 찾은 메모와 이 시간이 맞아."
```

실행 규칙:
- 조건 문법과 검증은 `branch.cases[].when`, `choice.options[].when`과 동일합니다. `eq/ne/gt/gte/lt/lte/in`, `all/any/not`을 조합하고 상태값과 인벤토리 ID를 조회할 수 있습니다.
- 조건을 만족하지 않으면 해당 action은 대사창·입력 대기·스토리 기록 없이 즉시 건너뜁니다. 화자, 표정, `with`, 카메라도 적용하지 않습니다.
- 저장 커서를 복원할 때도 복원된 상태·인벤토리로 조건을 다시 평가해, 실제로 재생되지 않은 조건부 대사가 화면 상태에 영향을 주지 않게 합니다.
- 선언되지 않은 상태 키나 인벤토리 ID는 `say.when`의 위치가 포함된 파싱 오류입니다.

### 9-5) `say` 다중 인라인 속도 태그

`say.text`에서 `<speed=숫자>...</speed>`를 여러 번 사용하면, 한 문장 내 구간별 타이핑 속도를 다르게 줄 수 있습니다.

```yaml
- say:
    char: 탐정.serious
    text: "<speed=26>어이...</speed> <speed=54>그건 함정이야.</speed> <speed=90>지금 당장 멈춰!</speed>"
```

실행 규칙:
- 태그 구간은 지정 속도로 타이핑됩니다.
- 같은 문장에 여러 태그가 있으면 앞에서부터 순서대로 적용됩니다.
- 태그 밖 텍스트는 `config.yaml.textSpeed` 기본 속도를 사용합니다.
- 태그는 렌더 텍스트에서 제거되고 내용만 출력됩니다.

### 9-6) `say.wait` 대사 진행 잠금

`say` 액션에 `wait`(ms)를 지정하면, 해당 대사가 시작된 시점부터 지정 시간 동안 진행/스킵 입력을 잠글 수 있습니다.

```yaml
- say:
    char: 탐정.serious
    text: "멈춰. 지금은 섣불리 움직이면 안 돼."
    wait: 900
```

실행 규칙:
- 잠금 시간 동안 클릭/`Enter`/`Space` 진행 입력이 무시됩니다.
- 잠금이 끝나면 기존 `say`와 동일하게 다음 입력을 받을 수 있습니다.

### 9-7) `say.unskippable` 타이핑 완료 전 진행 금지

반드시 끝까지 출력해야 하는 문장은 `unskippable: true`로 선언합니다.

```yaml
- say:
    char: 탐정.serious
    text: "이 말만은 끝까지 들어 줘."
    unskippable: true
```

실행 규칙:
- 타이핑 중 클릭/`Enter`/`Space` 입력을 무시하며 `clickToInstant`의 즉시 완성도 허용하지 않습니다.
- 타이핑이 끝나면 잠금은 자동 해제됩니다. 따라서 문장 완료 후의 일반 진행 입력까지 막는 영구 잠금은 아닙니다.
- `wait`와 함께 선언하면 타이핑 완료와 지정 시간 경과 조건을 모두 만족해야 수동 진행할 수 있습니다.
- `autoAdvance` 시간이 타이핑보다 먼저 끝나면, 남은 글자를 생략하지 않고 타이핑 완료 직후 다음 액션을 실행합니다.
- 생략하면 `false`로 동작하므로 기존 게임의 대사 진행 방식은 바뀌지 않습니다.

### 9-8) `say.autoAdvance` 대사 자동 진행

`say` 액션에 `autoAdvance`(ms)를 지정하면 입력이 없어도 시간이 지난 뒤 다음 액션으로 진행합니다.

```yaml
- say:
    char: 탐정.serious
    text: "남은 시간 7초."
    autoAdvance: 2000
```

실행 규칙:
- 자동 진행 시 타이핑/입력 대기 상태를 정리하고 다음 액션을 실행합니다.
- `wait`와 함께 선언하면 둘 중 더 긴 시간을 사용합니다.
- 수동 진행이 먼저 발생하면 예약 타이머를 취소합니다.

### 9-9) `choice` 제한시간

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

실행 규칙:
- `timeoutMs`는 `1000..60000` 범위이며, UI에 초 값과 진행 바로 표시합니다.
- 시간이 끝나면 `timeoutOptionIndex`의 옵션을 선택합니다. 생략 시 첫 옵션을 사용하며, 옵션 범위를 벗어난 인덱스는 실행 중 보정하지 않고 파싱 오류로 보고합니다. 지정한 옵션이 `when` 조건 때문에 숨겨졌다면 현재 보이는 첫 옵션으로 안전하게 대체합니다.
- 만료 선택은 자동 흐름이 멈추지 않도록 `forgiveOnce`를 건너뜁니다.
- 플레이어가 먼저 선택하면 예약 타이머를 취소합니다.

### 9-9-1) `choice.options[].when` 조건부 선택지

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

실행 규칙:
- 조건 문법과 검증은 `branch.cases[].when`과 동일하며 상태값과 인벤토리 ID를 모두 조회할 수 있습니다.
- 조건을 만족하지 않은 옵션은 비활성 버튼으로 노출하지 않고 선택 목록에서 제외합니다.
- 보이는 옵션은 YAML 작성 순서를 유지합니다. 선택 기록은 옵션 텍스트로 저장되므로 선택 복구와 저장 재생도 기존 방식으로 동작합니다.
- 모든 옵션이 숨겨지면 빈 선택 게이트를 열지 않고 `sceneId:actionIndex`가 포함된 런타임 오류를 표시합니다.

### 잠긴 채 보이는 선택지: `requires` · `lockedText`

`when`이 맞지 않는 옵션은 숨습니다. `requires`가 맞지 않는 옵션은 **보이지만 고를 수 없습니다.** 플레이어에게 "저기는 아직 못 간다, 무엇이 필요하다"를 보여 줄 때 씁니다.

```yaml
- choice:
    key: home_night
    presentation: explore
    prompt: "거실 불만 켜져 있다."
    options:
      - text: "식탁 위 봉투"
        at: { x: 52, y: 62 }
        when: { var: read_envelope, op: eq, value: false }
        goto: envelope
      - text: "베란다 수납장"
        at: { x: 14, y: 46 }
        requires: { var: read_envelope, op: eq, value: true }
        lockedText: "장례 뒤로 한 번도 열지 않은 칸이다."
        goto: mom_box
      - text: "정림의원을 찾아본다"
        requires: { var: discharge_paper, op: eq, value: true }   # 소지품 ID도 된다
        lockedText: "어디부터 찾아야 할지 모른다."
        goto: clinic
```

- `requires`는 `when`과 같은 조건 문법을 씁니다(상태 변수, 소지품 ID, `all`/`any`/`not`). `lockedText`(60자 이내)와 함께 써야 하며 둘 중 하나만 쓰면 오류입니다.
- `when`이 먼저입니다. `when`이 거짓이면 숨고, 참이면서 `requires`가 거짓일 때 잠깁니다.
- 목록형: 흐린 버튼에 자물쇠 표시가 붙고, `lockedText`가 버튼 둘째 줄에 보입니다. 마우스·키보드 숫자로 고를 수 없습니다.
- 화면 탐색(`explore`): 번호 대신 자물쇠가 점선 테두리로 그려집니다. 누르면 고르지 않고 `lockedText`를 탐색 안내 자리에 보여 줍니다.
- 시간 제한 선택에서 `timeoutOptionIndex`가 잠긴 옵션이면 보이는 옵션 중 첫 번째 열린 옵션이 골라집니다. 보이는 옵션이 전부 잠기면 저작 오류입니다.
- 잠금은 선택지가 다시 그려질 때마다 다시 계산됩니다. 살펴보기 장면에서 `set`이나 `get`으로 조건을 채우고 같은 선택으로 돌아오면 열립니다. [무원 4장](../public/game-list/muwon/4.yaml)의 `margin_desk`에서 실행할 수 있습니다. 언해 첫 장을 읽어야 맨 뒷장이 열립니다.


### 9-9) `gameOver` 실패 상태와 복구

`gameOver`는 `ending`과 별도 상태이며 엔딩 수집률과 크레딧을 발생시키지 않습니다. 독립 액션과 `choice.options[]`에서 사용할 수 있습니다.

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

- `gameOver.title`, `gameOver.message`는 선택이며 생략하면 엔진 기본 문구를 사용합니다.
- `gameOver.recoverToChoice`에는 죽음의 실제 원인이 된 앞선 `choice.key`를 적습니다. 엔진은 선택 키별 체크포인트 이력을 챕터 전환 뒤에도 유지하고 해당 선택 직전의 상태·인벤토리·기록을 복원합니다. 키가 없거나 체크포인트를 찾지 못하면 가장 최근 선택을 사용합니다.
- 한 선택지에 `goto`와 `gameOver`를 동시에 선언할 수 없습니다.
- 선택지의 `set/add`는 게임오버 전에 반영되지만 게임오버 시점에는 자동저장을 덮어쓰지 않습니다.
- 모든 확정 선택은 `set/add`와 선택 기록을 반영하기 전에 최신 `:choice-recovery`와 키별 `:choice-recovery-trail` 복구점을 만듭니다.
- 선택지에서 `goto`로 실패 후일담 scene을 재생한 뒤 독립 `gameOver` 액션에 도달하는 구성도, 선택 복구점은 실패 scene이 아니라 해당 선택 직전 상태를 유지합니다. 자동저장이 켜져 있으면 페이지 새로고침 뒤에도 복구됩니다.
- 게임오버 패널은 복구 메타에 실제 선택 문구가 있으면 제목·결과 설명 아래의 `결과를 만든 선택` 카드에 그 문구를 표시합니다. 이어서 선택 복구점을 우선 쓰는 `죽음의 원인 선택으로`, `수동 저장으로`, 자동으로 남긴 `챕터 처음으로`, 백업 파일 불러오기를 제공합니다.
- 선택 복구점은 선택 키·문구·인덱스도 별도 기록하고 실제 `gameOver`가 발생했을 때만 실패 이력으로 확정합니다. 복귀해 같은 선택 게이트에 도달하면 해당 항목을 저채도 회색 카드와 `원인 선택 · GAME OVER` 배지로 표시하되 비활성화하지 않습니다. 현재 키보드 포커스는 밝은 테두리로 구분하고 가능한 경우 다른 선택지에서 시작합니다. 직접 `gameOver` 옵션과 `goto` 뒤 독립 게임오버 모두 같은 규칙을 사용합니다.

### 9-10) `inventory` + `get/use` 아이템 상태

아이템 상태는 `state`와 분리된 `inventory`로 선언합니다.

```yaml
inventory:
  clue_note:
    name: "현장 메모"
    description: "탐문 중 확인한 단서를 정리한 메모다."
    image: assets/bg/case_board.avif
    category: "수사자료"
    order: 10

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

실행 규칙:
- `get: <itemId>`는 해당 아이템을 가방에 추가(`true`)합니다.
- `use: <itemId>`는 해당 아이템을 사용 처리(`false`)합니다.
- `when.var`는 `state` 변수뿐 아니라 `inventory` 아이템 키도 직접 참조할 수 있습니다.
- 인벤토리 기본 소지값은 항상 `false`(미획득)이며 `get/use`로만 변경됩니다.
- `inventory.<item>.category`(선택)는 인벤토리 카테고리 필터 기준값입니다. 미지정 시 UI에서 `기타`로 처리됩니다.
- `inventory.<item>.order`(선택)는 정렬 우선순위입니다. 값이 낮을수록 먼저 보이며, 미지정 시 `9999`로 처리됩니다.

### 9-4-3) 자막 카드와 휴대폰 메시지 채널

```yaml
- say: { channel: card, with: [], text: "과거\n유하린 · 18" }      # 전체 화면 자막 카드
- say: { channel: message, side: them, char: 준성, with: [], text: "번호 저장했어요." }
- say: { channel: message, side: me, char: 도윤, with: [], erase: true, text: "아무거나요" }
- say: { channel: message, side: them, char: 준성, with: [], media: assets/items/cctv.svg, text: "이거 봤어?" }
- say: { channel: message, side: them, char: 준성, with: [], media: { src: assets/clip/door.mp4, alt: "현관 CCTV" } }
- say: { channel: message, side: me, char: 도윤, with: [], text: "😳" }
- say: { channel: message, thread: 하린, side: me, speakerName: 아진, unread: true, text: "하린아" }   # 옆에 노란 1
- say: { channel: message, thread: 3반, side: me, speakerName: 아진, unread: 27, text: "다들 봤어?" } # 단톡방 안 읽은 인원
```

- `card`는 화면 전체를 덮는 검은 카드에 큰 글씨로 보여 줍니다. 시점 전환, 타이틀 드롭, 암전에 씁니다. 줄바꿈(`\n`)을 지키며 다른 대사처럼 클릭으로 넘기고, 건너뛰기·이야기 기록도 그대로 동작합니다.
- `message`는 휴대폰 메신저 화면입니다. `side: me`는 오른쪽, `them`(기본)은 왼쪽입니다. 여러 채팅방을 오가는 장면에서는 양쪽 말풍선에 같은 `thread` 제목을 붙입니다. 예를 들어 `thread: 민석`으로 돌아오면 그 방에서 주고받은 메시지가 이어집니다.
- 발신자는 `char`로 지정하고, 캐릭터 이미지가 없는 판매자·기관 등은 `speakerName`으로 지정합니다. `text`에는 메시지 본문만 씁니다. `판매자: 안녕하세요`나 `[영업2팀] 송과장: 안녕하세요` 대신 `thread: 판매자, speakerName: 판매자, text: "안녕하세요"`처럼 이름과 방 제목을 분리합니다. 발신 메시지에도 같은 `thread`를 붙여 첫 화면부터 상대를 표시합니다.
- 상단에는 `thread` 제목이 있으면 그 제목을, 없으면 상대 이름을 표시합니다. 제목 없는 단체방은 상대 한 명의 이름과 나머지 인원 수를 표시합니다. 이름은 단체방에서 상대가 연달아 보낸 메시지의 첫 말풍선에만 붙고, 프로필은 마지막 말풍선 옆에 붙습니다. 말풍선끼리 맞닿는 모서리는 좁아집니다.
- 상단과 말풍선은 같은 상대 프로필을 사용합니다. 인물의 `avatar`를 우선하고, 없으면 정지 이미지인 `base`를 사용합니다. 표시할 이미지가 없으면 이름의 첫 글자가 나옵니다. `thread`에 상대 인물의 ID를 쓰면 첫 말풍선이 발신이어도 상대 프로필이 나옵니다.
- `thread`가 인물 ID이면 상단에는 인물의 `name`을 표시합니다. 예를 들어 `thread: 동식_연락처`는 내부 ID 대신 `아버지`로 보입니다. 검색어·검색 결과처럼 대화가 아닌 내용은 `system` 또는 `record` 채널을 사용합니다.
- `media`는 보낸 사진이나 영상입니다. 경로만 적으면 확장자로 사진인지 영상인지 판단하고, `{ src, kind, alt }` 형태로 적으면 직접 지정할 수 있습니다. 사진·영상은 말풍선 없이 그대로 보이고, 영상은 소리 없이 반복 재생되며 길이가 오른쪽 아래에 표시됩니다. 모션 감소 설정에서는 재생하지 않고 재생 막대를 보여 줍니다.
- `media`가 있으면 `text`는 생략할 수 있습니다. 사진만 보내는 메시지가 됩니다. 반대로 `text`만 있고 `media`가 없는 것은 평소대로입니다.
- `unread`는 아직 읽지 않은 메시지 표시입니다. `unread: true`는 말풍선 옆에 노란 `1`을, 숫자는 그 숫자를 띄웁니다(단톡방의 안 읽은 인원, 최대 999). 생략하거나 `false`·`0`이면 아무것도 없습니다. 숫자는 말풍선 바깥 아래 모서리 옆에 붙으며, 보낸 말풍선은 왼쪽, 받은 말풍선은 오른쪽입니다. 사진만 보낸 메시지에도 붙습니다. 숫자는 그 말풍선에 고정되어 저장·불러오기와 기록 복원 뒤에도 남고, 상대가 답장해도 저절로 사라지지 않습니다. 끝내 읽히지 않는 메시지나 읽기 전까지의 대화에 씁니다. `message`가 아닌 채널에는 쓸 수 없습니다.
- 이모지만 보낸 메시지(최대 3개)는 말풍선 없이 크게 보입니다. 네 개부터는 문장으로 보고 보통 말풍선에 담습니다.
- `say.erase: true`는 문장이 다 나온 뒤 줄을 긋고 오른쪽부터 사각형 단위로 지웁니다. 모든 채널에 쓸 수 있고, 모션 감소 설정에서는 흐리게만 처리합니다. 선택지·입력 화면으로 넘어가면 `side`와 `erase`는 초기화됩니다.

### 9-4-4) 인물 동선(`move`)과 시간·장소 표시(`place`)

대화 전에 안내하려면 `config.yaml`에 `sceneLabels: intro`를 넣습니다. 장면의 `time`과 배경의 `backgroundLabels`를 조합하거나, 아래처럼 `place`에 시각과 장소를 적습니다.

```yaml
- bg: shift
- place: "2024년 11월 14일 23:52 · 원주발 막차 승무원실"
- say: { channel: dialogue, speakerName: 승무원 한지오, text: "승무원 한지오입니다." }
```

안내는 1.55초 뒤 사라지며 누르면 바로 첫 줄을 엽니다. 같은 시각과 장소에서는 선택지나 장이 바뀌어도 반복하지 않습니다. 같은 배경에서 날짜만 바뀌면 새 장면에 `time`을 쓰세요. 영상이나 인물의 근접 촬영은 배경 라벨을 `false`로 두면 직전 장소를 이어 씁니다. 시각을 직접 바꾸면 같은 날이라도 새 장면으로 표시하므로 대화 중 흐른 시간은 대사에 담습니다.

배경 URL이 바뀌면 엔진은 기본으로 약 2.6초 동안 화면 위쪽에 시간·장소 라벨을 띄웁니다. 대사 진행을 막지 않으며 같은 배경을 다시 지정하면 반복 표시하지 않습니다. 객체형 `bg`는 이미지 디코드와 전환 완료 뒤 라벨을 표시합니다. 문자열 축약형과 `wait: false`는 기존처럼 즉시 진행합니다.

장소명은 `base.yaml`의 `assets.backgroundLabels`에 배경별로 한 번 등록합니다. scene에 진입할 때 `time`으로 이야기 시각을 설정하고, 이후 배경에서는 그 시각을 이어받습니다. 알려진 이야기 시각이 없을 때만 배경 메타데이터의 `time`을 기본값으로 사용합니다. 시각은 다음 챕터와 저장·불러오기에도 이어집니다. 컴퓨터의 현재 시각을 사용하지 않습니다. 등록하지 않은 장소명은 배경 ID의 `_`/`-`를 공백으로 바꿔 표시하며, 알 수 없는 시각은 `시간 미상`으로 표시합니다.

```yaml
# base.yaml
assets:
  backgrounds:
    cafe: assets/bg/cafe.svg
    blackout: assets/bg/blackout.svg
  backgroundLabels:
    cafe: "월계병원 1층 카페"
    blackout: false # 암전이나 삽화처럼 기본 라벨이 필요 없는 배경
```

```yaml
# 0.yaml의 scene
scenes:
  cafe_visit:
    time: "오후 3시 20분"
    actions:
      - bg: cafe # 자동: 오후 3시 20분 · 월계병원 1층 카페
      - say: { text: "커피를 주문했다." }
      - bg: { id: blackout, label: false } # 라벨 전체 숨김
      - bg: { id: cafe, label: { time: false } } # 장소명만 표시
      - bg: { id: blackout, label: false }
      - bg: { id: cafe, label: { name: false, time: "밤 11시" } } # 시간만 표시
      - say: { text: "불이 꺼졌다." }
```

`bg.label`은 `false`(전체 숨김), `true`(기본 숨김을 이 전환에서 해제), `{ name, time }`을 받습니다. 객체의 문자열 값은 표시 내용을 바꾸고 `false`는 해당 항목만 숨깁니다. 둘 다 `false`면 라벨이 나오지 않습니다. 숨긴 시간도 이야기의 시각으로 유지되므로 다음 장소에서 다시 표시할 수 있습니다. `config.yaml`의 `sceneLabels: false`는 기본 라벨을 작품 전체에서 끕니다. 배경 메타데이터는 base/챕터에서 배경 ID 단위로 덮어쓸 수 있으며 존재하지 않는 ID는 오류입니다.

기존 대본의 `bg.place`나 바로 뒤 `place`는 자동 라벨의 문구로 재사용하여 중복 표시하지 않습니다. 사이에 음악·인물·카메라 같은 준비 액션이 있어도 재사용하되 대사·선택·분기·대기는 건너뛰지 않습니다. 기존 `place` 문구의 시간 표현으로 이야기 시각을 갱신하고, 명시한 `bg.label.time`이 있으면 그것을 사용합니다. 기존 중앙 `place`/`bg.place`는 약 1.5초 대기 연출을 유지하며 `bg.label` 객체를 지정하면 자동 라벨 방식으로 바뀝니다. `label: false`는 연결된 기존 `place`도 숨깁니다. 배경 전환과 떨어진 수동 `place`는 그대로 사용할 수 있습니다. 예전 저장에 시각 필드가 없으면 지나온 대본에서 복원하며, 불러올 때 라벨 애니메이션을 다시 재생하지 않습니다.


인물끼리 다가서거나 덤비거나 물러나는 동선은 `move`로, "토요일 오전 · 집" 같은 시간·장소는 내레이션 대신 `place`로 씁니다.

자동 라벨 외에 별도의 표시가 필요하면 수동 `place`를 사용할 수 있습니다. 이동을 생략하고 집이나 회사 같은 새 장소에서 장면을 열 때는 중앙 자막을 씁니다. 새 배경을 먼저 보여 주고 자막이 나온 뒤 대사나 문자 화면을 엽니다. 시간축이나 시점이 크게 바뀌는 경우에는 전체 화면 `card`에 시간과 장소를 함께 넣을 수 있습니다.

중앙 자막은 `place: { text: "그날 밤 · 도윤과 지수의 집", presentation: center }`로 지정합니다. 배경과 같은 액션에서 지정하려면 `bg: { id: couple_home, transition: fade, place: "그날 밤 · 도윤과 지수의 집" }`를 씁니다. 두 형식 모두 약 1.5초 뒤 다음 이야기로 자동 진행합니다.

```yaml
- place: "토요일 오전 · 도윤과 지수의 집"   # HUD 아래 작게 떴다 4초 뒤 사라짐. 클릭을 기다리지 않음
- char: { id: 지수, position: left }
- char: { id: 도윤, position: right }
- move: { id: 지수, toward: 도윤, style: approach }         # 천천히 다가섬
- say: { char: 지수, with: [도윤], text: "폰 줘 봐." }
- move: { id: 도윤, toward: 지수, style: retreat }           # 한 발 물러섬
- move: { id: 지수, toward: 도윤, style: lunge, wait: true } # 확 덤빔. 도착한 뒤 다음 액션
- move: { id: 도윤, toward: 지수, style: flinch }            # 움찔했다 제자리
- move: { id: 지수, style: reset }                          # 원래 자리로
- move: { id: 도윤, toward: 지수, style: exit }              # 지수에게서 등을 돌려 화면 밖으로 퇴장
- move: { id: 도윤, toward: camera, style: approach }       # 화면 쪽으로 다가옴(확대)
```

| 필드 | 값 | 동작 |
| --- | --- | --- |
| `id` | 무대에 있는 인물 ID | 움직일 인물 |
| `style` | `approach`(기본) · `lunge` · `retreat` · `flinch` · `exit` · `reset` | 다가섬 720ms · 덤빔 260ms(살짝 넘쳤다 멈춤) · 물러섬 620ms · 움찔(제자리 복귀) · 퇴장(가까운 화면 밖으로 760ms) · 원위치 |
| `toward` | 다른 인물 ID 또는 `camera` | 방향 기준. 생략하면 무대 가운데 쪽. `camera`는 좌우 이동 없이 커지거나(다가옴) 작아짐(물러섬) |
| `wait` | `true` / 기본 `false` | `true`면 동작이 끝난 뒤 다음 액션 실행 |

- 방향은 두 인물의 현재 자리(left/center/right)로 자동 계산합니다. 대사의 `with`에서 빠진 인물은 원래대로 화면에서 사라지므로, `exit`은 걸어 나가는 동작이 필요할 때만 씁니다. 위치는 `reset`이나 다음 장 전까지 유지됩니다.
- `prefers-reduced-motion`에서는 이동이 즉시 끝납니다. 저장 복원 때는 동선을 다시 재생하지 않습니다.
- `place`는 60자 이하, `{{변수}}` 치환을 지원합니다. 장면이 바뀌는 첫머리에 한 줄이면 충분하고, 같은 정보를 내레이션으로 반복하지 않습니다.

### 9-4-5) 인물 몸짓(`emote`·`motion`) — 감정을 움직임으로

끄덕임, 한숨, 떨림처럼 감정이 몸에 드러나는 짧은 움직임을 프리셋 이름 하나로 붙입니다. 자리를 옮기는 `move`와 달리 몸짓은 제자리에서 끝납니다. 두 가지는 함께 써도 서로 덮어쓰지 않습니다.

```yaml
# 1) 단독 액션: 무대에 있는 인물이 바로 움직임
- emote: { id: 지수, motion: sigh }                  # 한숨. 다음 액션은 바로 실행
- emote: { id: 지수, motion: laugh, repeat: 2 }      # 두 번 반복(1–3)
- emote: { id: 도윤, motion: startle, wait: true }   # 끝날 때까지 기다렸다가 다음 액션

# 2) 대사에 붙이기: 대사가 시작될 때 말하는 인물(char)이 움직임
- say: { char: 지수.sad, motion: sigh, text: "됐어. 그만하자." }
- choice: { char: 도윤, motion: headtilt, prompt: "뭐라고 할까?", options: [...] }
- input: { char: 하린, motion: lean_in, prompt: "비밀번호는?", correct: "0412" }
```

| 필드 | 값 | 동작 |
| --- | --- | --- |
| `id` | 무대에 있는 인물 ID | 움직일 인물. 무대에 없으면 아무 일도 하지 않음 |
| `motion` | 아래 표의 프리셋 ID | 재생할 몸짓 |
| `repeat` | `1`–`3`, 기본 `1` | 반복 횟수. `slump`·`droop`은 반복하지 않음 |
| `wait` | `true` / 기본 `false` | `true`면 몸짓이 끝난 뒤 다음 액션 실행(길이 × `repeat`) |

`say`·`choice`·`input`의 `motion`은 그 액션의 `char`(화자)에게만 적용되며 `char` 없이 쓰면 검증 오류입니다. 같은 몸짓을 연달아 요청해도 매번 처음부터 다시 재생합니다.

| ID | 한국어 이름 | 언제 쓰나 | 길이 |
| --- | --- | --- | --- |
| `nod` | 끄덕임 | 동의, 수긍, "응" | 560ms |
| `shake` | 도리도리 | 부정, 거절, "아니야" | 720ms |
| `tremble` | 떨림 | 공포, 분노를 참음, 추위 | 960ms |
| `shiver` | 오싹 | 소름, 불길한 예감 | 620ms |
| `sigh` | 한숨 | 체념, 피로, 안도(들이쉬었다 내려앉음) | 1500ms |
| `slump` | 축 처짐 | 낙담, 기운이 빠짐. **끝 자세 유지** | 900ms |
| `perk` | 번쩍 | 관심, 깨달음, 이름이 불림 | 460ms |
| `hop` | 폴짝 | 기쁨, 신남 | 560ms |
| `bounce` | 들뜸 | 설렘, 신나서 통통 두 번 | 880ms |
| `laugh` | 웃음 | 소리 내 웃음(어깨 들썩) | 900ms |
| `sob` | 흐느낌 | 울음을 삼킴 | 1400ms |
| `gasp` | 헉 | 숨을 들이켜고 굳음, 놀람 직후 | 760ms |
| `startle` | 깜짝 | 갑작스러운 소리·말에 몸이 튐 | 560ms |
| `recoil` | 몸 젖힘 | 거부감, 뒤로 물러서는 반응 | 760ms |
| `lean_in` | 몸 기울임 | 다가가 속삭임, 추궁, 관심 | 1200ms |
| `bow` | 꾸벅 | 인사, 사과 | 1100ms |
| `sway` | 휘청 | 어지러움, 충격, 취함 | 1400ms |
| `stomp` | 쿵 | 발 구르기, 짜증, 결심 | 560ms |
| `puff` | 씩씩 | 화나서 숨을 몰아쉼 | 1000ms |
| `freeze` | 얼어붙음 | 움찔한 뒤 그대로 굳음 | 900ms |
| `headtilt` | 갸웃 | 의아함, 모르겠다는 표정 | 1200ms |
| `droop` | 고개 떨굼 | 수치, 죄책감, 슬픔. **끝 자세 유지** | 820ms |

- **끝 자세 유지:** `slump`와 `droop`은 끝난 자세 그대로 머뭅니다. 다음 몸짓이 오거나 `move: { id, style: reset }`을 만나면 풀립니다. `reset`으로 풀면 천천히 펴지고, 다른 몸짓으로 바로 이으면 원래 자세에서 새 몸짓이 시작합니다. 다음 장에서는 항상 풀린 상태로 시작합니다.
- **방향:** `recoil`·`lean_in`·`bow`·`startle`처럼 앞뒤가 있는 몸짓은 원화의 `facing`을 기준으로 앞쪽을 정합니다. 무대에서 좌우 반전된 인물도 상대 쪽으로 기울입니다. `facing`이 없거나 `front`면 앞뒤 대신 크기 변화로만 표현합니다.
- **반신·전신:** 움직임은 보이는 인물 상자 크기에 비례합니다. `cropBottom`으로 잘린 반신은 아래 경계가 고정된 채 위아래로 움직이고, 잘리지 않은 원화(전신이나 아래 끝이 보이는 반신)는 위로 뜨는 대신 살짝 늘어나 발밑·몸 아래에 빈틈이 생기지 않습니다.
- **함께 쓰기:** 몸짓은 인물 안쪽 레이어만 움직이므로 `move` 위치, 크기·구도(`framing`), 좌우 반전, 등장 연출, `attack` 연출과 겹쳐도 됩니다.
- **모션 감소:** `prefers-reduced-motion`에서는 움직이지 않고 투명도만 한 번 짧게 깜빡입니다. 유지 자세도 적용하지 않습니다.
- **저장·건너뛰기:** 저장을 불러올 때는 그 이전 몸짓과 불러온 줄의 `motion`을 다시 재생하지 않습니다(유지 자세도 복원하지 않습니다). 읽은 대사 건너뛰기 중에는 `wait: true`도 기다리지 않습니다. 로딩 화면이 덮이는 등 이야기 시간이 멈춘 동안에는 몸짓과 `wait` 시간이 함께 멈춥니다.

#### 감정에 몸짓 묶기(`emotionMotions`, 선택)

`base.yaml`의 인물에 `emotionMotions`를 적으면, 대사가 그 인물을 해당 표정으로 **바꿀 때** 몸짓이 자동으로 나옵니다. 선언하지 않으면 아무 몸짓도 붙지 않습니다.

```yaml
characters:
  도윤:
    base: assets/char/doyun.svg
    emotions:
      panic: assets/char/doyun-panic.svg
      smile: assets/char/doyun-smile.svg
    emotionMotions:
      panic: tremble
      smile: nod
```

- `say`·`choice`·`input`의 `char`와 `with`에 적힌 표정 모두에 적용됩니다. 이미 그 표정인 인물이 같은 표정으로 다시 나오면 반복하지 않습니다.
- 그 줄에 `motion`이 있으면 화자에게는 `motion`이 우선합니다.
- 키는 `emotions`에 선언한 표정 이름이어야 합니다.

검증 오류 예: `unknown motion 'dance' (use one of: nod, shake, …)`, `scene 's' emote uses missing character 'ghost'`, `scene 's' say.motion 'nod' needs say.char`, `character '도윤' emotionMotions uses missing emotion 'angry'`.

### 9-11) 자유 입력과 `{{변수}}` 치환 (플레이어 이름)

```yaml
# base.yaml
assets:
  characters:
    서연:
      name: "{{player_name}}"   # 이름표에 표시할 이름. 생략하면 인물 ID
      base: assets/char/seoyeon.svg
state:
  player_name: "서연"
# 챕터
- input:
    prompt: "당신의 이름은?"
    saveAs: player_name     # correct를 생략하면 자유 입력이며 saveAs가 필수
    defaultValue: "서연"    # 빈칸으로 제출하면 사용
    maxLength: 6            # 1~40, 기본 12
- say:
    text: "{{player_name|은}} 문을 열었다."
```

- `input.correct`를 생략하면 아무 값이나 받는 자유 입력입니다. 앞뒤 공백을 지우고 연속 공백을 하나로 줄인 뒤 `maxLength`(기본 12자)로 자릅니다. 빈칸이면 `defaultValue`를 쓰고, 기본값도 없으면 오류 문구를 보여 줍니다. 입력값은 `saveAs`의 문자열 상태에 저장되며 저장·이야기 기록에도 남습니다.
- `{{변수}}`는 대사, 선택지 질문과 문구, 입력 질문과 기본값, 인물 `name`, 게임오버 제목·문구, 엔딩 제목·문구·후일담에서 현재 상태값으로 바뀝니다. 선언하지 않은 변수를 쓰면 게임을 불러올 때 오류입니다.
- `{{변수|조사}}`는 값의 마지막 글자 받침에 맞춰 조사를 고릅니다. 지원: 은/는, 이/가, 을/를, 과/와, 아/야, 이여/여, 이랑/랑, 이나/나, 이란/란, 으로/로(ㄹ 받침은 '로'), 이라/라, 이에요/예요. 한쪽만 적어도 됩니다. 마지막 글자가 한글·숫자가 아니면 `은(는)`처럼 두 형태를 함께 씁니다.
- 치환은 화면에 보이는 문장에만 적용합니다. 선택 기록과 저장 복구는 작성한 원문을 기준으로 합니다.

### 9-12) 수동 저장 칸

- 저장·설정 화면에 수동 저장 칸 3개를 제공합니다. 1번 칸은 기존 수동 저장 키(`:manual`)를 그대로 쓰고 2·3번 칸은 `:manual-2`, `:manual-3`입니다. 게임오버의 `수동 저장으로`는 세 칸 중 가장 최근 저장을 불러옵니다.
- 서재의 작품 카드는 이 브라우저에 이어서 읽을 저장이 있으면 `이어서 읽을 수 있음`, 게임에 결말이 선언돼 있으면 `결말 n/m 발견`을 표시합니다. 결말 수는 목록 생성 스크립트가 `config.yaml`의 `endings`에서 `endingCount`로 기록합니다.

## 10) 검증 규칙

런타임 파서가 아래를 검증합니다.

- `script`에 등장한 scene이 `scenes`에 존재하는지
- `script` scene ID가 중복되지 않는지
- 각 action 항목이 정확히 하나의 action key만 선언하는지
- 항상 제어를 넘기는 action 뒤에 도달 불가능 action이 남지 않는지
- `script` 밖 scene이 모든 경로에서 명시적 `goto/ending/gameOver`로 종료되는지
- `goto` 대상(scene)이 존재하는지
- `bg/sticker/music/sound/char`가 `assets`에 선언되어 있는지
- 명시 `camera.target` 캐릭터가 `assets.characters`에 존재하는지와 카메라/보정값 범위가 유효한지
- `defaultFraming`과 `char/say/choice/input.framing`이 해당 캐릭터의 `framings`에 선언되어 있는지, 화자 없이 구도만 선언하지 않았는지
- `set/add/input.saveAs` 변수가 `state`에 선언되어 있는지
- `branch/endingRules`의 `when.var`가 `state` 변수 또는 `inventory` 아이템 키인지
- `get/use` 아이템이 `inventory`에 선언되어 있는지
- `defaultEnding`, `ending`, `endingRules[].ending`의 참조 정합성
- `choice.timeoutOptionIndex`가 실제 옵션 범위 안인지
- 같은 choice의 옵션 문구와 같은 input의 route 답이 중복되지 않는지

YAML 파싱 에러는 line/column 정보와 함께 표시됩니다.

## 11) 샘플 구조

```text
public/game-list/my-story/
  config.yaml
  base.yaml
  0.yaml
  1.yaml
  2.yaml
  3.yaml
  routes/
    base.yaml
    hub/
      1.yaml
    seiji/
      1.yaml
    reiko/
      1.yaml
    kenji/
      1.yaml
    haruo/
      1.yaml
  conclusion/
    1.yaml
  assets/
    bg/
    char/
    music/
    sfx/
```

추리극의 채널·조건부 대사/선택·누적 상태·증거 제시·다중 실패/엔딩 샘플은 `public/game-list/muwon/`을 참고합니다. 5개 챕터에서 `dialogue/narration/record/thought/action`, `say.when`, `choice.options[].when`, 외부 챕터 `goto`, 누적 상태 `branch`, 장면형 `gameOver`, 다중 `ending`을 함께 사용합니다.

## 12) 제작 흐름 권장

1. `config.yaml` 먼저 작성 (전역 설정/엔딩)
2. 루트 `base.yaml`에 공통 `assets`, `state` 선언
3. 하위 폴더의 추가 공통값은 `routes/base.yaml`처럼 분리
4. 챕터 YAML은 `script/scenes` 중심으로 작성
5. `goto` 경로와 분기 상태(`set/add/branch`)를 검증
6. 실제 플레이로 템포/연출 점검

## 13) 관련 문서

- `README.md`
- `docs/YAML_STORY_TO_DSL_PROMPT.ko.md`
- `docs/AI_GAME_WRITING_PROMPT.ko.md` (시놉시스 → 기획 → 제작 → 다듬기, AI에게 게임을 맡길 때)
- `docs/MUWON_GAME_BIBLE.ko.md`
- 추리극 분기 샘플: `public/game-list/muwon/*.yaml`
- DSL 축약 샘플: `sample.yaml`

### 비주얼노벨 연출 마이그레이션 (2026-09-08)

`CharacterPresence`는 디코드/모델 준비와 입퇴장, `StageImageCharacter`와 `portraitTransition`은 표정 합성, `retainedCast`는 교체 배우의 퇴장 수명을 담당합니다. `characterPresentation.css`는 월드 transform과 독립된 로컬 모션만 정의합니다. 기존 `char.enter`와 `camera` 문법은 그대로 호환됩니다.

모바일 버튼 포커스는 `outline-offset: -4px`로 컨트롤 안에 그립니다. 타이틀 버튼은 `-5px`이며 키보드 초점 표시를 없애지 않습니다. 모바일 세로 타이틀은 제목·시작/이어하기·고지 순서의 흐름 배치를 사용하고, 남는 높이를 버튼 위에 배분합니다. `safe-area-inset-*`와 스크롤 안쪽 여백을 확보하며 고지 유무에 따른 고정 `bottom` 값은 적용하지 않습니다.

기존 작품의 대사마다 반복된 `camera: close/reaction`은 대화 시작의 `medium`으로 정리하고, 중요한 순간에만 명시 대상 컷을 남깁니다. `with`로 노출 인원이 바뀌면 기본 자동 구도가 적용됩니다. 예전처럼 빈자리를 유지할 장면에만 `layout: fixed`를 추가하고, 나레이션에서 확대를 풀려면 `camera: medium`을 지정합니다. 예전 전신 구도가 필요한 게임은 첫 장면에 `camera: wide`를 명시합니다. 덕만의 2026-09-09 콘텐츠 개편은 기존 scene/action 주소를 보존하고 새 조사 장면을 추가합니다. 인물 기본 배치는 `base.yaml`의 `placement: prompt-top`으로 맞춥니다. 이전 저장도 열리며, 이미 지나간 새 수집 구간은 해당 장을 다시 시작해 볼 수 있습니다. Live2D는 공통 화자·모바일 UI 개선을 자동 적용받습니다.

## 14) 문서 변경 로그

- 2026-12-11: 시작 화면에 `startScreen.tagline`(어떤 이야기인지 한 줄)과 `startScreen.lead`(플레이어가 누구인지, 인물 그림 선택)를 추가하고 소개 문구 글자를 키웠습니다. 세로가 짧은 휴대폰에서는 시작 버튼이 가려지지 않게 장식과 소개 문구 순으로 접습니다. 수선·막차·무원에 적용했습니다. 장면·저장 형식 변경은 없습니다.

- 2026-11-24: 무대 엔진 두 가지를 고쳤습니다. 두 명 이상이 서 있고 카메라가 한 인물로 옮겨 가지 않을 때 확대 배율을 1.3(`GROUP_SHOT_SCALE_LIMIT`)으로 묶어, 좁은 데스크톱 화면에서 바깥 인물이 화면 밖으로 밀리던 문제를 없앴습니다. `--prompt-top-fit-inset`을 `@property`로 등록해 대화창 전환 뒤 인물 크기가 한 번에 튀지 않고 따라가게 했습니다. 또 `move: exit`로 퇴장한 인물을 `char`로 다시 세우면 퇴장 자세가 남아 화면 밖에 서 있던 버그를 고쳤습니다.
- 2026-11-24: 「오버플로」와 「튜토리얼」을 지웠습니다. 작품 폴더, 바이블, 서사 자료, 원작 소설, 음악 생성 스크립트, 사이트맵 항목과 작품별 테스트를 함께 정리했습니다. 엔진 DSL은 바뀌지 않습니다.
- 2026-11-18: 작가용 서사 자료(`docs/narrative/<작품>.yaml`)에 작품 전체의 뼈대 `arc`(전제, 끝까지 묻는 질문, 기·승·전·결)와 챕터별 계획 `chapters`(`title`·`beat`·`tells`·`turn`·`carries`)를 추가했습니다. `node scripts/narrative-context.mjs --check`가 두 항목을 검사하고, 장면 조회 결과에 `arc`와 해당 챕터 계획이 함께 나옵니다. 읽는 법은 `docs/NARRATIVE_CONTEXT.ko.md`에 있습니다. 엔진 DSL과 저장 형식은 바뀌지 않습니다.

- 2026-11-14: 5장 작품 「오버플로」(`public/game-list/overflow/`)를 추가했습니다. `narration` 채널 없이 대사·`record`·`system`·`message`로만 설명을 내보내는 조사극의 예시입니다. 1장은 `choice.presentation: explore`로 다섯 곳을 직접 뒤지고, 결말 4종과 복구 가능한 실패 2종이 있습니다. 음악은 `scripts/generate-overflow-score.py`로 합성한 24초 루프 5곡이며 `scripts/compress-music.mjs`로 FLAC으로 내보냅니다. 엔진 DSL은 바뀌지 않습니다.

- 2026-11-14: 5장 작품 「360」(`public/game-list/360/`)을 추가했습니다. 주인공을 그리지 않는 무대, 이전 장의 선택이 다음 장의 선택 하나를 막는 구조(`branch`로 가르는 `*_try` 장면), 게임 오버 없는 결말 4종의 예시입니다. 그림은 `scripts/generate-360-art.py`, 음악은 `scripts/generate-360-score.py`가 만듭니다. 엔진 DSL은 바뀌지 않습니다.
- 2026-11-13: 인물 몸짓 프리셋 22종(`emote` 액션, `say`·`choice`·`input`의 `motion`, 인물별 `emotionMotions`)을 추가했습니다(9-4-5). 기존 YAML·저장은 그대로 동작합니다.
- 2026-11-13: 내린 작품의 주소를 살려 두도록 `vercel.json`에 301 리다이렉트를 넣고, 그 밖의 없는 주소를 위한 `404.html`(`scripts/generate-not-found.mjs`)을 빌드에 추가했습니다. 작품을 내릴 때는 `/game-list/<id>`와 `/game-list/<id>/:path*` 두 줄을 리다이렉트에 추가하고, 대체작이 있으면 그 작품으로, 없으면 `/`로 보냅니다. 검색 결과에 남은 주소가 빈 404로 끝나지 않게 하려는 것입니다.
- 2026-11-13: 인물 동선 `move`(approach·lunge·retreat·flinch·reset)와 시간·장소 표시 `place`를 추가했습니다.
- 2026-11-13: `say.channel`에 `card`(전체 화면 자막 카드)와 `message`(휴대폰 말풍선, `say.side`)를 추가하고 `say.erase` 지우기 연출을 넣었습니다. 사용자 원작 「ERASE」, 「8비트 심장」, 「튜토리얼」을 추가했습니다.
- 2026-11-13: 정답 없는 자유 입력(`input` without `correct`), `{{변수}}`·`{{변수|조사}}` 치환과 인물 `name`, 수동 저장 칸 3개, 서재 카드의 이어 읽기·결말 발견 표시를 추가했습니다. 무원은 시작할 때 주인공 이름을 받습니다. 기존 YAML·저장은 그대로 동작합니다.
- 2026-11-13: 대표 게임을 덕만에서 5장 검시 추리극 「무원 — 한성 검안록」(`public/game-list/muwon/`)으로 교체했습니다. 덕만 12장과 영어 도입부, 영어 번역 생성 스크립트(`generate-english-prologues.mjs`)와 대응표를 제거했습니다. 무원의 그림은 직접 그린 SVG, 음악은 `scripts/generate-muwon-score.py` 합성음입니다. 엔진 DSL은 바뀌지 않습니다.
- 2026-11-13: 몰입 개선. 플레이 중 4초 동안 입력이 없으면 상단 HUD와 AUTO·건너뛰기·숨기기 버튼이 흐려지고, 마우스·터치·키 입력에 바로 돌아옵니다(모션 감소 설정에서는 전환 없이 바뀜). URL 게임의 번호 챕터는 8개씩 묶어 동시에 확인해 12장 게임의 시작 전 순차 요청이 13번에서 2번으로 줄었습니다. `launcher.yaml.tagLabels`(선택)로 한국어 화면의 태그 이름을 정하고, 이름이 없으면 태그 ID를 단어로 풀어 표시합니다. 게임 에셋(`/game-list/*/assets/*`)은 하루 동안 브라우저 캐시를 사용합니다. 덕만 1장 첫 장면은 대사에 맞게 잠긴 방 배경으로 시작하고, 아버지의 처소로 옮길 때 모란 정원으로 전환합니다. 저장 형식은 바뀌지 않습니다.
- 2026-11-13: 읽은 대사 `건너뛰기`를 추가하고, 챕터 로딩이 시작 장면 주변 에셋만 기다리도록 바꿨습니다(덕만 1장 23→5개). 조사 장면 안내와 보이는 순서대로의 선택지 번호, 게임 화면 12px 최소 글자 크기, 설정 화면 한국어 소제목, 이용 통계 동의 창 위치를 정리했습니다. DSL·게임 데이터·저장 형식은 바뀌지 않습니다.
- 2026-11-12: YAML 파서(`parser.ts`·`js-yaml`·`zod`)와 이야기 지도 화면을 메인 번들에서 분리했습니다. 파서는 게임을 열 때 YAML 요청과 함께 동적 로딩하고, 이야기 지도는 처음 열 때 JS·CSS를 받습니다. 메인 JS가 `583.67 kB`(`182.07 kB` gzip)에서 `440.60 kB`(`142.57 kB` gzip)로 줄었고 런처는 파서를 받지 않습니다. DSL·게임 데이터·저장 형식은 바뀌지 않습니다.
- 2026-09-11: 상반신 크롭 확대를 높이 애니메이션에서 transform 보간으로 바꿔 반복 레이아웃·래스터 작업을 줄였습니다. 타이핑 레이아웃은 크기가 지정된 대화창 내부에 격리하고, 마지막 글자 추출은 Segmenter 재사용과 위치 조회로 변경했습니다. 자동 인물 배치·그림 DOM·표정 디졸브·모션 감소 동작을 유지하며 기존 게임에 문법 변경 없이 적용합니다.

- 2026-09-11: `scene.layout: auto|fixed`를 추가하고 기본을 실제 노출 인원에 맞춘 자동 재정렬로 바꿨습니다. `char.position` 생략/`auto`는 같은 인물의 슬롯을 유지하고 빈 슬롯을 배정하며 저장 복원에도 동일하게 적용합니다. 빈자리 유지가 필요한 장면만 `fixed`를 지정합니다. 모바일 CSS의 중복된 고정 앵커를 제거해 배치·간격·카메라가 동일한 좌표 계산을 사용합니다. 정적 `framings.cropBottom`과 이미지 재사용을 통한 전신↔상반신 전환을 추가했습니다. 덕만 10명은 대화용 portrait(성인 하단 40%, 어린 덕만 32% 크롭)와 full 프리셋을 갖추고 PC·모바일 간격을 조정했습니다. 원화·스토리·장면 액션 주소·저장 형식은 유지합니다.

- 2026-09-11: 대화창 높이·카메라·등장 인물 변경 때 기존 스티커를 숨겼다가 재노출하던 동작을 제거했습니다. 실제 스티커를 임시로 옮기던 크기 측정도 별도 요소로 분리해 위치 보간이 끊기지 않게 했습니다. 같은 ID의 재선언·그림 교체는 DOM 수명을 유지하고, 디코딩 후 크로스디졸브와 부분 배치 상속을 적용합니다. 완전히 같은 재선언의 입력 잠금도 반복하지 않습니다. 캐릭터 슬롯 교환 시 렌더 배열의 DOM 순서를 고정해 이동·표정 전환이 끊기지 않게 했고, prompt-top의 마지막 교체 배우도 퇴장을 마치도록 유지합니다. 덕만 족보 조사 구간의 212프레임 재현에서 숨김 프레임이 55→0으로 줄었습니다. DSL 필드·게임 데이터·저장 형식 변경 없이 기존 게임에 적용됩니다.

- 2026-09-10: `say.channel: thought/action`, 플레이어 확인이 필요한 `say.continueLabel`, `choice.presentation: explore`와 `options[].at`를 추가했습니다. 실제 발화와 속마음의 화자 강조를 분리하고 화자 없는 choice/input의 `with: []` 적용을 수정했습니다. 행동 시 AUTO 대기, 화면 조사와 기존 조건·저장·기록을 연결했습니다. 덕만 12장의 주관적 감각·이동·판단과 첫 방/네 증거 조사를 개편하고 추리 샘플 초반 3장의 관찰을 주인공 시점으로 바꿨습니다. 기존 저장 주소와 엔딩 분기를 유지하며 샘플 YAML에 작성 예를 추가했습니다.

- 2026-09-09: 화자의 밝기/외곽 그림자를 제거하고 340ms의 작은 확대와 앞쪽 합성으로 바꿨습니다. 빈 액션 구간에서 같은 화자의 강조가 풀리지 않으며, 모션 감소 환경에서는 크기를 고정합니다. 인게임 버튼·입력·탭의 포커스는 안쪽 2px 테두리로 표시해 스크롤 경계에서 잘리지 않고, 시작 화면의 모바일 세로 메뉴는 모든 높이에서 흐름 배치와 안전영역을 사용합니다. 고지문은 실제 공간을 차지하며 짧은 화면은 메뉴를 스크롤합니다. 덕만은 32개 즉사 분기를 통치/조사의 후속 결과로 개편하고 증거 비교 4곳·아이템 2종을 추가했습니다. 11개 결말의 도달 경로를 검사합니다. 기존 장면의 액션 개수·선택 키·저장 식별자를 유지했고 DSL/저장 형식 변경은 없습니다. 새 조사 장면과 플래그는 기존 `sticker`, `choice`, `set`, `branch`로 작성했습니다.

- 2026-09-08: 추리 샘플·덕만을 먼저 작품 단위로 보강했습니다. 추리 샘플은 장소 전환·대상 지정 증언/자백 컷·선택의 중간 구도·차분한 탐정 원화·엔딩 세 가지의 배경/음악/후일담을 적용했습니다. 덕만은 외부 샘플 없는 24초 루프 세 곡을 타이틀·12장·11개 결말에 배치하고 3장 칠숙의 협공을 공격 시퀀스로 바꿨습니다. 이어 추리 데모의 화면 밖 화자를 복귀시키고 `prompt-top`으로 정렬했으며, 렌 데모에 표정/시선/카메라 체험과 작별을 추가했습니다. 기존 장면의 액션 개수·선택 키·분기 결과·작성 버전을 유지하므로 본편 저장을 초기화하지 않습니다. 새 DSL 문법이나 엔진의 게임별 예외는 없습니다. 음원 재생성: `python3 scripts/generate-deokman-score.py`.

- 2026-09-08: PC와 짧은 가로 화면에서 `prompt-top` 인물의 머리가 상단으로 벗어나던 문제를 수정했습니다. 대화창·HUD를 제외한 높이와 최대 카메라 배율로 이미지/Live2D 크기를 제한하며 쇼트 간 확대와 자동 선택지 기준선을 유지합니다. 모바일 세로 프레임을 전체 뷰포트 높이로 바꿔 대화창 아래 빈 공간을 없애고 HUD 안전영역을 반영했습니다. DSL·개별 게임·저장 형식 변경은 없습니다.

- 2026-09-08: 프리로드와 렌더링의 이미지 리소스를 통합했습니다. 디코딩된 DOM 이미지 재사용, 동일 출처 바이트 공유, 동시 요청 병합, 예산에 따른 미사용 리소스 정리, 실패 재시도·ZIP 무효화를 적용했습니다. 다음 챕터는 바이트만 예열합니다. 빠른 장면 준비 중 첫 rAF 타임스탬프가 BGM 페이드 시작보다 앞설 때 음량이 음수가 되던 예외도 보정했습니다. 4개 이미지의 반복 전환 재현에서 디코딩 호출 22→4회, 이미지 요소 21→4개를 확인했습니다. DSL·게임 데이터·저장 형식 변경은 없습니다.

- 2026-09-08: 인게임 HUD·대화/선택/입력·기록·소지품 상세·저장/설정·게임오버/엔딩을 공통 인터페이스로 개편했습니다. PC 탐색 메뉴와 모바일 탭, SVG 아이콘, 키보드 탐색/초점 가두기·복귀를 적용했습니다. 메뉴를 열면 이야기 시계도 정지하며 선택/입력은 자동 높이를 사용하되 작성자 `promptHeight`와 캐릭터의 읽기 기준선을 보존합니다. 기존 작품과 세이브는 그대로 적용하며 DSL 문법 변경은 없습니다.

- 2026-09-08: 캐릭터 배치·입퇴장·표정 레이어를 분리했습니다. 디코드 후 360ms 등장, 180ms 표정 크로스디졸브와 최신 요청 병합, 260ms 제자리 퇴장 및 슬롯 교체 보존을 적용했습니다. 화자 호흡 확대를 밝기 전환으로 교체하고 `with`의 불필요한 재배치·시선 반전, 내레이션에서의 자동 줌 해제를 제거했습니다. 초기 카메라는 `medium`, 확대 컷은 완만한 배율을 사용합니다. 타이틀 움직임 버튼을 제거하고 자동 재생으로 고정했습니다. 덕만 전 12개 챕터의 반복 확대/반응 컷 243곳과 등장 4곳을 마이그레이션했으며 이야기·분기·장면 액션 인덱스와 저장 형식은 보존했습니다. DSL 문법 변경은 없습니다.

- 2026-09-08: `startScreen.scene` 타이틀 장면 엔진과 `eyebrow/subtitle`을 추가했습니다. 다층 이미지·영상·카메라·시차·입자·안개·조명·모바일 구도와 시작 전환을 YAML로 설정하고 덕만/추리 샘플/Live2D 샘플에 적용했습니다. 본편 무대를 시작 화면 뒤에서 준비한 뒤 공개하며 실패 재시도와 성공 시점의 세션 기록을 지원합니다. 챕터 공개 페이드와 이야기 시계 일시 정지를 추가해 로딩/숨겨진 탭에서 대사·선택 제한시간·공격·컷신이 먼저 소모되지 않도록 개선했습니다. 저장 구조·장면 액션 인덱스는 변경하지 않았습니다.

- 2026-09-07: 메인 페이지와 로고·파비콘을 아이보리/딥그린의 이야기 서재로 전면 개편했습니다. 브랜드 소개, 이미지/소개 분리 쇼케이스, 4/2/1열 작품 목록, 제작 안내와 푸터를 재구성하고 스타일을 독립 파일로 분리했습니다. 검색·태그·공유·소스·ZIP·권리 고지를 유지하면서 스냅 기준 좌표, 모션 감소 탐색, 업로드 중복 방지를 정리했습니다. DSL 문법 변경은 없습니다.

- 2026-09-07: 배경 객체형 전환(`dissolve/fade/wipeLeft/wipeRight/cut`, 디코드·완료 대기)과 `attack`의 접근·타격·반응 시퀀스, 인물 모션·방향성 효과·자체 제작 효과음을 추가했습니다. 게임오버와 엔딩은 플레이어가 읽고 넘기는 결과 장면을 먼저 보여 주고 크레딧의 강제 자동 스크롤을 제거했습니다. 엔딩별 배경·음악·후일담·분위기, 모션 감소·SFX 음소거, 연출 중 저장 제한과 복구 시 타이머/오디오 정리도 적용했습니다. 덕만 V10.4는 12장 배경 전환과 네 곳의 칠숙 공격(검·활 전용 장면 컷 포함), 11개 엔딩 후일담을 사용합니다. 액션 커서 변경으로 작성 버전을 올려 이전 버전 저장과 구분하며 엔딩 수집 기록은 유지합니다.

- 2026-08-31: 정적 캐릭터의 새 소스를 같은 `<img>`에 즉시 적용해 디코딩 중 빈 프레임이 생기던 경합을 수정했습니다. 첫 DOM 이미지는 디코드 전까지 숨기고, 표정·소스 교체는 직전 디코딩 이미지를 유지한 채 최신 요청만 다음 페인트에 커밋합니다. 3→2·2→1 퇴장에서는 사라지는 배우의 마지막 앵커·시선을 스냅샷하고 생존 배우 재배치를 같은 페인트에 시작해 `퇴장 대기 → 뒤늦은 이동`의 두 단계 멈춤을 제거했습니다. DSL 문법 변경은 없습니다.
- 2026-08-31: `close` 확대에서 캐릭터 실루엣이 중앙 `stage-content-frame`과 캐릭터 합성 레이어의 중첩된 paint/overflow 경계에 잘리던 문제를 수정했습니다. 캐릭터의 기기별 배율과 프레임 기준 좌표는 유지하면서 중앙 프레임 바깥 풀블리드 영역까지 렌더링하고, 실제 화면 끝의 `.effect-viewport`만 최종 클리핑합니다. DSL 문법 변경은 없습니다.
- 2026-08-31: 다인 `camera: close`에서 화자가 바뀔 때 주변 인물이 매번 퇴장·재등장하던 동작을 제거했습니다. 축약형 `close`는 기존 `with` 그룹을 유지한 채 수평 이동 없이 확대하고, 명시적 대상이 있는 `close`는 기본 `pan`을 사용합니다. 단순 화자 변경을 캐릭터 모션·스티커 회피 재계산 키에서 제외하고 화면 안의 Live2D 주변 인물 렌더러를 계속 활성화했습니다. 캐릭터 퇴장은 실제 `with` 제외에서만 발생하며 DSL 문법 변경은 없습니다.
- 2026-08-25: 자동재생의 작성 전환은 유지하면서 수동 연타에만 적응형 `catch-up` 템포를 적용했습니다. 620ms 안의 연속 클릭/키 입력은 700ms 동안 새 배경·카메라·캐릭터·스티커 전환의 지연을 제거하고 주요 모션을 최대 140ms, 캐릭터 퇴장 페이드를 최대 90ms로 단축합니다. 이미 진행 중인 전환은 배경·카메라·캐릭터·스티커별 모션 키가 시작될 때의 템포를 고정해 속도 변경 순간의 위치 점프를 막고, 짧은 연출 잠금 중 연타는 하나만 최대 1.6초 보류해 해제 뒤 안전한 대사 상태에서 실행합니다. 선택·입력·컷신·게임오버와 오래된 입력은 보류 요청을 소비하지 않습니다. DSL 문법 변경은 없습니다.
- 2026-08-24: 캐릭터 배치 액션에 `char.enter`를 추가했습니다. `none/fadeIn/wipeLeft/scaleIn/popIn/slideUp/slideDown/slideLeft/slideRight/wipeCenterX/wipeCenterY/blurIn/rotateIn` 효과와 `layout: cut|push`, `duration/easing/delay`를 장면별로 지정할 수 있습니다. 기본 `fadeIn + push + 240ms`는 기존 작품을 유지하고, `cut`은 팟 등장처럼 기존 배우 자리도 즉시 확정하며, `push`는 기존 배우가 새 인물에게 자연스럽게 자리를 내줍니다. 덕만 V10.2는 320개 인물 발화와 36개 선택 프롬프트를 전수 교정해 설명 낭독을 짧은 질문·반응·명령으로 바꾸고, 인물별 보이스 가이드와 발화 길이·답안형 문구 회귀 검사를 추가했습니다. `README.md`, `sample.yaml`, 덕만 게임 바이블을 함께 갱신했습니다.
- 2026-08-24: 덕만 V10.1에서 앞 선택은 살아남았지만 뒤 위기의 생존 옵션이 모두 조건으로 닫히던 막다른 분기를 제거했습니다. 36개 선택마다 생존 정답을 정확히 하나로 고정하고 기존 복수 생존 8개를 선택 원인에 맞는 장면형 죽음으로 완결해 112개 보기 중 76개가 실패 장면으로 이어집니다. 구버전 진행이 바뀐 장면 커서로 재개되지 않도록 게임 제목과 작성 버전이 맞는 저장만 `이어하기`에 사용하며, URL YAML 요청은 HTTP 캐시를 우회합니다. DSL 문법 변경은 없습니다.
- 2026-08-24: 덕만 첫 모란 선택의 `medium -> close` 전환 중 이미 노출된 스티커와 어린 덕만이 약 0.5초 겹친 뒤 분리되던 경합을 수정했습니다. 카메라·등장 인물 변경이 시작되면 이전 안전 배치를 같은 페인트에서 미확정 처리해 숨기고, 안정된 캐릭터 경계에서 충돌 없는 좌표를 확정한 뒤 160ms 페이드로 다시 노출합니다. 퇴장 중인 스티커는 마지막 배치와 렌더 인스턴스를 그대로 유지하며 DSL 문법 변경은 없습니다.
- 2026-08-24: 덕만 완결판을 V10.0으로 개편했습니다. 핵심 생존 경로의 대사를 짧은 질문·망설임·반박·감정 반응 중심으로 다시 쓰고, 플레이어가 대화 속 단서를 읽어 덕만을 선덕왕으로 만들어야 하는 구조로 복원했습니다. 36개 선택·112개 보기 중 68개가 최소 네 번의 대사·서술·기록을 거치는 장면형 죽음으로 이어지며, 독살·모함과 처형·매복·화재·압사·반란 등 각 오답의 정치적 인과를 별도 장면으로 회수합니다. 관찰·증언·조건부 표결 같은 조사·관계 선택은 복수 생존을 허용하고 모든 선택에는 최소 한 개의 생존 경로를 보장합니다. DSL 문법 변경은 없습니다.
- 2026-08-24: 비주얼노벨 플레이 흐름을 기준으로 플레이어 AUTO·텍스트 배속·AUTO 간격·화면 효과 강도·BGM/SFX 음량을 시스템 탭과 대화창 퀵 컨트롤에 추가했습니다. AUTO는 타이핑 완료 뒤에만 진행하고 선택/입력·작성자 자동대사·설정창·대화창 숨김에서 정지합니다. 대화창 바깥 컨트롤이 부모 clipping에 가려져 선택지 화면에서 보이지 않던 기존 문제도 함께 수정했습니다. 화면 효과에는 공통 bloom/비네트 envelope와 `full/reduced/minimal` 완급을 적용하고 호흡 글로우를 보강했습니다. 다음 챕터 예열을 idle 작업으로 옮기고 BGM fade를 rAF로 전환했으며, 설정창 뒤 Live2D/CSS 모션을 멈춥니다. 진행/백업과 게임별 설정을 `schemaVersion: 2`로 올려 무버전/v1 데이터를 자동 마이그레이션하고 미래 버전은 덮어쓰지 않습니다. DSL 문법 변경은 없습니다.
- 2026-08-24: 캐릭터 충돌 회피로 이미 노출된 스티커의 안전 위치가 바뀔 때 좌표·크기·배율을 280ms로 보간하도록 개선했습니다. 캐릭터 노출 집합과 앙상블 레이아웃은 등장 전에 같은 페인트에 확정하고 등장·재등장·퇴장 중 위치 전환을 끄며, 다인 `close`는 비대상 인물의 제자리 페이드를 마친 뒤 카메라를 이동합니다. 기본 `push`는 확대만 보간하고 명시적 `pan`만 횡이동하도록 분리해 좌우 화자가 화면 밖에서 날아오거나 멀리 사라져 보이던 문제를 수정했습니다. DSL 문법 변경은 없습니다.
- 2026-08-24: 화자 호흡 모션의 변형 기준을 하단 중앙(`50% 100%`)으로 명시하고 좌우 반전 `transform`과 호흡용 `translate/scale`을 분리했습니다. 화자 변경 시 직전 화자는 진행 중인 호흡을 중립 프레임까지 마친 뒤 정지해 이미지가 중간 변형값에서 꺾이듯 튀지 않으며, 호흡 정점에는 최대 `3%` 밝기와 옅은 웜 글로우를 추가했습니다. DSL 문법 변경은 없습니다.
- 2026-08-24: `이어하기`가 현재 배경을 커서 재생에만 의존해 복잡한 분기·레거시 진행에서 빈 무대로 복원될 수 있던 경로를 보강했습니다. 새 자동·수동 저장과 백업에 현재 배경의 안정적인 에셋 ID를 함께 기록하고, 커서 연출 재생 후 해당 배경을 최종 적용합니다. 배경 필드가 없는 기존 저장도 같은 챕터의 스토리 로그와 현재 scene에서 마지막 `bg`를 유추해 복구합니다. DSL 문법 변경은 없습니다.
- 2026-08-21: 노출된 스티커가 처음 계산한 좌표를 무조건 고정해, 덕만 첫 선택지의 중앙 클로즈업에서 모란 그림이 어린 덕만 얼굴을 가리던 문제를 수정했습니다. 카메라·등장 인물 변경 후 경계가 안정되면 기존 좌표의 충돌 여부를 다시 확인하고, 안전하면 유지하며 새 충돌이 있을 때만 가장 가까운 빈 공간으로 보정합니다. DSL 문법 변경은 없습니다.
- 2026-08-21: 실제 대사 화자의 기본 호흡 주기를 `3.2s`에서 `2.2s`로 단축해 미세 모션을 더 쉽게 인지하도록 조정했습니다. 프롬프트 하단의 `다음`·`완료`·`입력 대기`·`선택 대기` 상태 전용 행과 10px 간격도 제거해 PC·모바일에서 26px을 본문·입력·선택 영역으로 환원했습니다. DSL 문법 변경은 없습니다.
- 2026-08-20: 다인 대화에서 `speakerOrder` 순위에 따라 비화자 불투명도를 낮추던 화자 강조를 제거하고, 실제 대사 화자에게만 `3.2s` 미세 상하·스케일 호흡 모션을 기본 적용했습니다. 카메라 포커스와 발화 상태를 분리해 `reaction` 대상과 화자가 달라도 올바른 인물이 움직이며, `prefers-reduced-motion`에서는 모션을 끕니다. 다인 `close`와 `with`의 퇴장 페이드는 쇼트 전환 동작으로 유지합니다. DSL 문법 변경은 없습니다.
- 2026-08-20: 새 배경의 디코드 동기화 크로스페이드와 스티커 DOM 유지 동작을 보존하면서, 배경·카메라·캐릭터 합성 레이어의 상시 `will-change`를 실제 전환 중에만 유지하도록 통합했습니다. 대사 타이핑은 `requestAnimationFrame` 기반 프레임당 1회 갱신으로 합치고 고빈도 본문 구독을 앱 본체에서 분리해 타이핑 중 무대 재계산을 제거했습니다. Live2D는 준비 완료 후 화면 밖·백그라운드 renderer를 정지하고, DPR 2 상한과 80ms 리사이즈 안정화를 적용해 모바일 전환 중 WebGL 픽셀 처리·버퍼 재할당을 줄였습니다. DSL 문법 변경은 없습니다.
- 2026-08-20: 플레이 중 `bg` 교체가 같은 `<img>`의 `src`만 즉시 바꿔 디코드가 늦으면 이전 프레임이 사라지던 문제를 수정했습니다. 새 배경은 숨김 레이어에서 로드·디코드한 뒤 직전 배경 위로 360ms 크로스페이드하며, 빠른 연속 요청의 오래된 완료와 실패 에셋은 현재 화면을 덮지 않습니다. `clearSticker.leave`도 렌더 키를 새로 발급해 안전 배치를 잃던 동작을 제거하고 같은 스티커 DOM·확정 좌표에서 퇴장 이펙트를 끝내도록 변경했습니다. DSL 문법 변경은 없습니다.
- 2026-08-20: `assets.characters.<id>.placement`를 추가했습니다. 각 캐릭터 원화는 게임 전역 설정과 무관하게 기본 무대 하단 기준선(`stage-bottom`, 생략 시 기본값) 또는 대사/선택 프롬프트 상단 기준선(`prompt-top`)을 선택하며, 계층 YAML 병합과 상대 경로 정규화 뒤에도 선언값을 보존합니다. `sample.yaml`에 반신형 인물 선언 예시를 추가했습니다.
- 2026-08-20: `say.when`을 추가해 상태·인벤토리 조건을 만족하는 대사만 재생하도록 했습니다. 거짓인 대사는 대화창·로그·화자·카메라 상태를 남기지 않고 건너뛰며 저장 화면 복원도 같은 조건을 평가합니다. 현재 준비된 번호 챕터 안의 `goto`와 URL/ZIP 저장 재개는 기존 시퀀스·진행도·다음 챕터 프리로드를 보존합니다. 게임오버 패널은 복구 메타가 있을 때 실패를 만든 실제 선택 문구를 `결과를 만든 선택` 카드로 먼저 보여 줍니다. `sample.yaml`에 조건부 대사 예시를 추가했습니다.
- 2026-08-20: 덕만 V9.6은 V9.5의 과반 사망형 선택 구조를 전략형 위기로 다시 설계했습니다. 11개 위기마다 최소 두 생존 전략과 하나의 극화된 실패를 두고, 일반 정치 선택도 여러 실행 가능한 대가를 남깁니다. 36개 선택·장면형 게임오버 13개·누적 엔딩 11개를 유지하며, `say.when`과 조건부 선택으로 앞 장의 관찰·관계·정책을 뒤 장의 대사와 선택에 회수합니다.
- 2026-08-20: 추리 샘플 V10.8은 인물 방문 수와 증거 완성도를 분리해 네 탐문 뒤에도 놓친 단서를 라인별 후속 대면으로 회수할 수 있게 했습니다. 실제로 찾은 증거만 조건부로 회상하며, TRUE END는 두 번 난 뚜껑 소리의 미끼와 켄지가 들은 거래 거절까지 요구합니다. 장면 중 처음 말하는 인물을 명시적으로 무대에 배치하고, 찾기 전 단서를 확정적으로 말하던 문장도 제거했습니다.
- 2026-08-19: 덕만 V9.5에서 선택지 내부의 즉시 게임오버 16개를 모두 별도 실패 후일담 장면으로 전환했습니다. 선택 행동, 덕만의 독백 또는 상대 반응, 사망을 확정하는 기록을 최소 네 단계로 보여 준 뒤 게임오버를 표시하며, 콘텐츠 회귀 테스트가 즉시 `gameOver` 옵션의 재도입과 설명 없는 실패 장면을 차단합니다. DSL 문법 변경은 없습니다.
- 2026-08-19: 진행 중 캐릭터 슬롯 이동이 끝나기 전에 스티커 충돌 회피 좌표가 잠겨 PC에서 아이템이 얼굴을 가리지만 같은 화면 새로고침 후에는 정상화되던 경합을 수정했습니다. 스티커는 정적 캐릭터 이미지 준비와 캐릭터 이동 최대 시간을 기다린 뒤, 48ms 간격의 연속 경계가 안정됐을 때만 최종 배치·노출합니다. DSL 문법 변경은 없습니다.
- 2026-08-19: 덕만 V9.4의 생존 위기와 일반 판단 게이트를 `생존 정답 1개 + 나머지 게임오버` 원칙으로 재조정해 총 28개 실패 판정을 구성했습니다. 복수 생존은 정책·관계 클루, 최종 엔딩, 1장 북문처럼 다음 장의 지연 사망 원인이 되는 명시적 예외에만 허용하며, 원인 선택 복구와 11번째 히든 엔딩은 유지합니다. DSL 문법 변경은 없습니다.
- 2026-08-19: `gameOver.recoverToChoice` DSL과 선택 키별 복구 이력을 추가했습니다. 죽음이 여러 선택·장면·챕터 뒤에 발생해도 마지막 선택이 아닌 실제 원인 선택 직전으로 돌아가며, 대상 키가 없으면 최근 선택으로 대체합니다. 게임오버 버튼과 실패 배지는 `죽음의 원인 선택` 의미로 정리했고 `sample.yaml`에 사용 예시를 추가했습니다. 덕만 V9.3은 위기별 생존·사망 비율을 균형화하고 1장 탈출 선택의 지연 결과 복구와 11번째 히든 엔딩을 적용했습니다.
- 2026-08-19: 모바일 Start Gate와 게임 실행 화면을 `100dvh` 고정 앱 셸로 전환하고, iOS 당겨 새로고침·바운스 및 Android 문서 스크롤을 차단했습니다. 실제 내부 스크롤은 경계 안에서 유지합니다. 모바일 선택지는 1열·58px 터치 카드·순번·눌림 피드백으로 바꾸고 선택 패널을 `64cqh`까지 확장했습니다. Start Gate 제목에는 테마 공통 고대비 표면과 긴 한글 줄바꿈을 적용해 덕만의 금색 제목을 포함한 밝은 키아트 위 글자 가독성을 보강했습니다. DSL 문법 변경은 없습니다.
- 2026-08-19: 덕만 V9.2에서 1~11장 고위험 선택의 과반 옵션을 실제 사망 분기로 바꾸고, 서로 다른 위험 행동이 같은 실패 장면으로 합류하도록 선택 그래프를 재설계했습니다. 조사·정치 선택과 12장 복수 엔딩은 비치명 장기 분기로 유지합니다. DSL 문법 변경은 없습니다.
- 2026-08-19: 덕만 완결판을 V9.1로 갱신했습니다. 어린 덕만 이후 하나의 성인 원화만 사용하던 구성을 `국경 유랑자 3표정 → 신분을 되찾은 공주 3표정 → 선덕왕 3표정`으로 분리하고, 3장의 시녀 잠입용 무장식 원화를 추가했습니다. 10개 신규 원화는 같은 얼굴 계보와 전신 체급을 유지한 RGBA PNG이며 2장 국경 장터, 3장 귀환 분기, 9장 즉위, 10~12장 통치 장면에서 시점에 맞게 전환됩니다. DSL 문법 변경은 없습니다.
- 2026-08-19: Start Gate DSL에 데스크톱 `startScreen.imagePosition`과 768px 이하 전용 `startScreen.mobileImagePosition`을 추가했습니다. 두 값은 CSS `object-position`으로 적용되며 모바일 값이 없으면 데스크톱 값, 둘 다 없으면 `center`로 폴백합니다. 덕만 완결판은 **선덕여왕: 죽은 공주의 왕관** V9.0으로 제목을 개편하고 모바일 초점을 `72% 50%`로 설정했으며, 12개 챕터의 대사·내레이션·선택·장면 종결을 설명형 역사 문답에서 행동과 갈등 중심의 시대극 흐름으로 전면 개작했습니다.
- 2026-08-18: 덕만 완결판을 V8.1로 갱신했습니다. 어린 덕만 기본·공포·결의 스프라이트를 동일 인물·복식·전신 구도의 `886×1775` RGBA PNG로 다시 제작하고 크로마키 소프트 매트와 디스필을 적용해 기존 V7 WebP의 흐림·가로 띠·사각 잔상·흰 누끼 외곽을 제거했습니다. 0장부터 11장까지는 사망 기록, 국경 인장, 곡식 장부, 당의 천문표, 빈 옥새, 위조 자백, 계승 표결, 공개 관측표, 비담의 반란, 마지막 재판이 앞 장의 증거와 선택 대가로 이어지도록 진입·종결 장면을 전수 보강했습니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 덕만 1장 수직 슬라이스를 `public/game-list/deokman/` 정식 패키지로 승격하고, 2장부터 12장까지 순차 챕터·36개 선택·11개 장면형 게임오버·10개 누적 결말을 구현했습니다. 프리뷰 폴더명과 문서명을 제거하고 런처·SEO·시작/엔딩 화면·회귀 테스트·게임 목록 경로를 완결판 기준으로 통일했습니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 스티커 충돌 회피를 다중 체크포인트 추적 방식에서 `숨김 상태 안정화 -> 최종 배치 1회 -> 픽셀 좌표 고정` 방식으로 변경했습니다. 위치 확정 전에는 입장 이펙트를 일시 정지하고, 노출 후 대사창·캐릭터·카메라 변화를 따라 재배치하지 않습니다. 모바일 주소창의 높이 변화는 무시하며 기기 회전과 큰 PC 무대 리사이즈만 디바운스 후 다시 계산합니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 정적 캐릭터의 원본 높이를 `58cqh`에서 `52cqh`로 낮춰 새 카메라 쇼트 비율을 유지하면서도 PC·모바일 `close`에서 머리가 상단을 넘지 않도록 조정했습니다. 스티커는 첫 페인트 전에 보이는 캐릭터 경계를 측정해 겹칠 때만 가장 가까운 빈 공간으로 이동하고, 카메라 전환·캐릭터 교체·프레임 리사이즈에도 자동 재배치합니다. 덕만 V8 아이템은 반응형 최대 폭으로 제한했으며, 어린 덕만 세 표정은 원본 인물 픽셀을 유지한 채 알파 외곽의 흰 매트만 걷어 낸 V7 투명 WebP로 교체했습니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 캐릭터 카메라를 중첩 배율·대상별 `transform-origin` 방식에서 단일 절대 배율과 명시적 수평 팬으로 변경하고, PC `1.18/1.62/2.08/1.90`·모바일 `1.12/1.58/1.84/1.72` 쇼트 프로필로 배우 비중을 높였습니다. 다인 close의 퇴장 페이드와 카메라 이동은 72ms 뒤부터 겹치며, 슬롯 이동은 380ms, 첫 등장은 이동 없는 240ms 페이드로 정리했습니다. Start Gate는 화면 밖 버튼 비행·반복 질감 모션 대신 짧은 opacity 등장과 220ms 검정 크로스페이드를 사용합니다. PC·모바일 시스템 탭은 저장 카드만 스크롤하고 시작 화면 복귀 컨트롤을 하단에 고정하며, 내레이션의 중복 `서술` 라벨을 제거했습니다. 덕만 V8은 공간 제시 `wide` 뒤 첫 인물 서술에서 `medium`으로 복귀합니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 구버전 8장 덕만 게임과 전용 문서·회귀 테스트를 제거하고, 당시 1장 수직 슬라이스에 필요한 배경·인물·아이템을 독립 패키지로 이관했습니다. 이후 완결판 승격으로 해당 자산은 `public/game-list/deokman/assets/`에서 이어 사용합니다.
- 2026-08-18: `narration/record/system` 채널이 그라디언트 토큰을 `color-mix()` 색상 인자로 사용해 전용 배경 선언이 무효가 되던 문제를 수정했습니다. 템플릿별 불투명 고대비 표면을 분리하고 `paper-stage`의 세 비대화 채널에 종이색 바탕을 적용해 밝고 어두운 장면 모두에서 본문 대비를 유지합니다. DSL 문법 변경은 없습니다.
- 2026-08-18: 선택 게이트가 4개 보기를 한 열로 쌓아 대화창 내부 스크롤을 만들던 레이아웃을 선택지 수 기반 반응형 그리드로 변경했습니다. 1개는 전체 폭, 2개는 2열, 3개는 `2+1`, 4개는 `2×2`로 표시하고 긴 문구의 줄바꿈과 동일 행 카드 높이를 안정화했습니다. 5개 이상은 기존 한 열 스크롤 동작을 유지하며 DSL 문법 변경은 없습니다.
- 2026-08-14: 게임오버 뒤 선택 또는 챕터 복구 시 실패를 만든 직전 선택을 확인할 수 있도록 선택 복구점에 선택 키·문구·인덱스와 실제 게임오버 도달 여부를 기록합니다. 같은 게이트에 돌아오면 해당 항목을 회색 저채도 카드와 `직전 선택 · GAME OVER` 배지로 표시하고 다른 항목에 기본 포커스를 두며, 과거 선택도 비활성화하지 않아 의도적으로 다시 선택할 수 있습니다. 직접 실패 옵션과 `goto` 후일담 뒤 독립 게임오버를 함께 지원하며 DSL 문법 변경은 없습니다.
- 2026-08-14: `with`에서 제외된 캐릭터만 `.is-camera-hidden`의 `transition: none`으로 즉시 사라지고 다인 `close` 주변 인물은 별도 페이드를 사용하던 퇴장 불일치를 수정했습니다. 이미지와 Live2D 모두 공통 180ms opacity 페이드 뒤 `visibility: hidden`이 되며, 퇴장 동안 마지막 PC·모바일 앵커와 시선 방향을 보존해 인원수 재배치 위치로 미끄러지거나 뒤집히는 현상을 막습니다. 빠른 진행의 80ms 노출 안정화로 건너뛴 중간 배우의 플래시를 제거하고, `wide/medium`의 2→1·3→2에서는 퇴장 완료 뒤 생존 배우를 재정렬하도록 전환 단계를 분리했습니다. 로딩 최초 노출과 `prefers-reduced-motion`은 지연하지 않으며, 최초 등장 도중 제외되는 한 프레임 노출과 재등장 시 `characterEnter` 반복도 함께 방지했습니다. DSL 문법 변경은 없습니다.
- 2026-08-13: 덕만 v6.1.0에 사건 사이의 관계 호흡과 선택 뒤 실행 장면을 보강했습니다. 가족의 늦은 저녁, 자매가 혼인 끈을 푸는 장면, 유신·비담의 역할 신경전, 기록관 무진의 이름, 덕만·진운의 식은 저녁상, 진평왕 사후 자매 애도, 즉위 뒤 첫 공개 재판을 추가했으며 마지막 네 전략은 법 문서·성벽 연설·항복 규칙·비담의 편지 장면을 거친 뒤 판정됩니다. 동일 캐릭터 슬롯·화자 우선순위·노출 집합·카메라 상태의 반복 스토어 갱신을 생략해 실제 구도 변화가 없는 연속 대사에서 등장·카메라 전환이 재시작될 여지를 제거했습니다. DSL 문법 변경은 없습니다.
- 2026-08-13: 덕만 v5.8.0의 전 8장 대사를 다시 감수하고 장면 인과를 확장했습니다. 덕만이 자기 방석을 요구하던 도입은 없는 왕자를 기다리며 오늘의 국사를 미루는 질서를 공격하는 장면으로 바꿨고, 진평왕은 공개석상마다 사실 확인 뒤 창고 개방·왕명 보호·혼인 거부·국경 지휘·후보 심문·판결을 직접 명령하도록 재구성했습니다. 4장에는 부러진 수레에서 의장품 대신 곡식과 약을 지키는 이동 장면을, 5장에는 왕이 직접 후보들의 말을 확인하는 장면을, 최종장에는 645년 승만 후계 공표와 646년 선덕왕의 직접 협상을 추가했습니다. 즉위한 선덕왕의 공식 말투는 `한다/하라`로 통일하고 사적인 자매 대화만 편한 말투를 유지했으며, 핵심 통치 선언 15곳에는 느린 타이핑·대기·스킵 방지를 선별 적용했습니다. DSL 문법 변경은 없습니다.
- 2026-08-13: 다인 `medium -> close`에서 비대상 인물의 180ms 페이드와 520ms 카메라 확대가 동시에 시작되어, 특히 모바일에서 사라지는 인물이 화면 가장자리로 밀리며 반만 보이는 문제를 수정했습니다. 비즉시 다인 `close`는 전체 전환 시간의 절반 이하·최대 160ms 안에 비대상 인물의 페이드와 `visibility: hidden`을 먼저 완료하고 남은 시간에 확대하며, `with` 제외 인물도 `opacity: 0`을 함께 적용해 합성기 한 프레임 노출을 방지합니다. 1인 `close`, `cut`, 전체 전환 시간은 그대로이고 DSL 문법 변경은 없습니다.
- 2026-08-18: `say.channel(dialogue/narration/record/system)`을 추가해 대사창과 스토리 로그에서 서술·기록·시스템 안내를 구분했습니다. `choice.options[].when`으로 상태·인벤토리 기반 조건부 선택지를 지원하고, 조건으로 타임아웃 대상이 숨겨진 경우 보이는 첫 옵션으로 안전하게 대체합니다. 역사 서사용 `eclipse/starfall/inkstamp` 화면 이펙트와 모션 감소 처리를 추가했습니다.
- 2026-08-13: pnpm 보안 감사에서 확인된 Vite 개발 서버 파일 읽기, js-yaml 비정상 입력 CPU 소모 및 연쇄 PostCSS/picomatch/nanoid 취약점을 해소했습니다. 직접 의존성 하한을 Vite `6.4.3`, js-yaml `4.3.1`로 올리고 호환 범위의 잠금 파일을 갱신했으며 `pnpm audit --audit-level low`에서 알려진 취약점 0건을 확인했습니다.
- 2026-08-13: 덕만 v5.7.0의 전 8장을 인과관계와 비주얼노벨 호흡 기준으로 다시 감수했습니다. 진평왕의 열병 후유증과 귀족 사병·창고 때문에 생긴 정치적 한계, 천명의 공포가 생긴 경험, 작은 서재 관리와 인질 단서, 진운의 빌린 글, 비담의 반복된 궂은일과 646년 다음 왕 조건 협상을 결과보다 먼저 배치했습니다. 최종 반란은 비담이 구호가 거짓임을 알면서도 군사를 택한 책임으로, 진엔딩은 덕만이 자기 과오를 인정하면서 상처와 죄를 분리해 판단하는 장면으로 보강했습니다. 화자 없는 내레이션·24개 선택 프롬프트·35개 실패 문구·10개 엔딩 문구·3개 증거 설명은 `-습니다/-습니까`의 시스템 존댓말로 통일했으며 DSL 문법 변경은 없습니다.
- 2026-08-13: `camera: close/reaction`의 의도적인 확대는 유지하되 PC 배율을 모바일 세로 화면에 그대로 적용해 `medium ↔ close` 반복 시 캐릭터 이미지가 약 28%씩 펌핑되던 문제를 수정했습니다. PC 최종 배율 `2.02/1.83`은 유지하고 모바일을 `1.84/1.72`로 완화했으며, pnpm을 `11.21.0`으로 올리고 삭제된 `package.json.pnpm.onlyBuiltDependencies`를 `pnpm-workspace.yaml`의 `allowBuilds`로 이전했습니다. DSL 문법 변경은 없습니다.
- 2026-08-13: 반드시 끝까지 출력해야 하는 대사를 위한 `say.unskippable` 불리언을 추가했습니다. 활성화된 문장은 타이핑 중 클릭/`Enter`/`Space`와 `clickToInstant`를 무시하고, `autoAdvance` 시간이 먼저 만료되어도 남은 글자를 생략하지 않은 채 타이핑 완료 직후 진행합니다. `wait`와 함께 쓰면 두 잠금 조건을 모두 적용하며, 기존 게임 콘텐츠에는 값을 자동 적용하지 않습니다.
- 2026-08-13: 인원수마다 정적 원본 높이·구성 배율·세로 원점을 다르게 조합해 최종 높이만 비슷하고 실제 머리 위치와 하체 크롭은 달랐던 문제를 수정했습니다. 덕만 v5.4.2와 엔진은 1·2·3인 모두 `58cqh × 1.58`, 원점 80%의 동일한 `medium` 구도를 사용하고, `wide/close/reaction` 및 `framing.scale`도 인원수 독립 배율로 통일합니다. 390×844와 1440×900에서 1·2·3인 이미지 박스의 y·높이·하단 좌표가 동일함을 실측했으며 DSL 문법 변경은 없습니다.
- 2026-08-13: 높이 기준 정규화 이전의 캐릭터 `scale/y` 값이 새 구성 배율과 중복 적용되던 문제를 수정했습니다. 덕만 v5.4.1은 10명 모두 `scale: 1`, `y: 0`으로 통일해 원화 자체의 체격만 남기고, PC 다인 배치는 보이는 배우들의 `spacing` 평균을 좌우에 대칭 적용하며 최대 간격을 260px로 조정했습니다. 기본·표정 원화 30종과 390×844·1440×900의 1·2·3인 구도를 검증했으며 DSL 문법 변경은 없습니다.
- 2026-08-13: 캐릭터의 고정 구성과 쇼트 확대를 `.char-composition-world`/`.char-camera-world`로 분리하고 대상 중앙 이동용 수평 팬을 제거했습니다. 1인은 중앙, 2인은 25%/75%, 3인은 25%/50%/75% 앵커를 유지한 채 `wide/medium/close/reaction`이 배율만 바꾸며, 정적 인물 높이와 PC 최대 간격을 플레이 프레임에 맞춰 정규화했습니다. 덕만 v5.4.0의 전 8장 기본 컷은 화면을 채우는 `medium`으로 이전하고 빈 무대·공간 설명만 `wide`로 남겼습니다. 390×844와 1440×900에서 2·3인 구성 및 쇼트 전환을 검증했으며 DSL 문법 변경은 없습니다.
- 2026-08-12: 캐릭터 원본 보정의 변형 원점을 캔버스 상단에서 무대 바닥으로 옮기고, 정적 이미지 폭을 플레이 프레임의 `cqw/cqh`에 함께 반응하도록 변경했습니다. 좌우 기본 슬롯과 카메라 이동을 동일한 25%/75% 중심 좌표로 통일하고, 단독 배우의 `medium/close/reaction`을 자동 중앙 정렬합니다. 표적 없는 `close/reaction` 완화는 실제 쇼트·포커스·비대상 배우 노출을 모두 `medium`으로 맞춥니다. 덕만 v5.3.1의 표정 원본 30개와 375×667, 390×844, 768×1024, 900×1600, 1440×900 구도를 검증했으며 DSL 문법 변경은 없습니다.
- 2026-08-12: 데스크톱과 모바일의 카메라 확대 배율을 분리하고 모바일 `medium/close/reaction`을 현재 보이는 1·2·3인에 맞춰 조정했습니다. 현재 대사 단위 카메라 표적을 별도 추적해 화자 없는 내레이션이 직전 `close/reaction` 화자를 계속 확대하는 문제를 막고, 표적이 없을 때는 현재 인원의 `medium` 그룹 구도로 안전하게 완화합니다. 덕만 v5.2.4의 기둥 은신·엿듣기·발각 장면을 375×667, 390×844, 1440×900에서 검증했으며 DSL 문법 변경은 없습니다.
- 2026-08-12: 세로 모바일의 `medium/close/reaction`이 전신 캐릭터를 화면 상단 쪽 원점에서 확대해 얼굴이 대사창까지 내려가던 문제를 수정했습니다. 모바일 카메라 원점을 현재 보이는 인원에 따라 1인 55%, 2인 80%, 3인 92%로 분리하고, 768px 이하 세로 프레임 판별을 포인터 종류와 무관한 반응형 조건으로 통일했습니다. 덕만 v5.2.3의 칠숙·진평왕 대화와 덕만 클로즈업을 390×844에서 검증했으며 DSL 문법 변경은 없습니다.
- 2026-08-12: 화면 밖 캐릭터의 DOM을 보존하면서 앙상블 레이아웃까지 전체 배치 인원으로 계산해 모바일 2인 컷이 3인용 15%/85% 슬롯으로 밀리던 회귀를 수정했습니다. 렌더 인스턴스는 계속 보존하되 무대 레이아웃·프레이밍·카메라 인원수는 현재 `with`에 보이는 배우만 사용합니다. 덕만 v5.2.2에 적용했으며 DSL 문법 변경은 없습니다.
- 2026-08-12: `with`에서 잠시 제외된 캐릭터를 React 트리에서 제거했다가 다음 대사에 다시 마운트해 `characterEnter`가 반복되던 문제를 수정했습니다. 배치된 배우는 무대에 유지하고 현재 카메라 밖에서는 `.is-camera-hidden`으로만 숨기며, 무대 레이아웃도 보이는 대사 상대가 아니라 실제 배치 상태를 기준으로 고정합니다. 덕만 v5.2.1은 프롤로그에서 진평왕의 반복 등장 모션을 제거하고 젖은 관리의 도착을 문·질문·청원서의 행동으로 보강했습니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 대화 타이핑 중 높이가 바뀌는 다이얼로그를 따라 `.char-layer`의 `bottom`을 매번 갱신하던 결합을 제거했습니다. 캐릭터 무대는 중앙 플레이 프레임에 고정하고, `ResizeObserver`로 측정한 안전 여백은 스티커 레이어에만 적용합니다. 덕만 v5.2.0은 대관식의 불필요한 위치 이동을 고정 카메라 컷으로 바꾸고, 첫 등장 역할 카드·게임 설명 내레이션·추상적인 결론형 문장을 행동과 상호 대사로 교체했습니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 런처의 수동 `overflow`/`scroll` 캐러셀을 Embla Carousel React 8.6.0으로 교체했습니다. 이동 프레임마다 전체 슬라이드 위치를 순회하고 선택 데이터·SEO·고지·이미지 로딩 속성을 다시 렌더링하던 경로를 제거하고, 선택 스냅 변경 시 상태를 한 번만 확정합니다. 대표 이미지 eager 로딩, 고지 DOM 안정화, 정적 manifest 대기 높이를 적용하고 시머·런처 진입 애니메이션을 제거했습니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 엔진 홈 진입 시 이전 탭 선택을 복원하면서 캐러셀이 자동 이동해 첫 게임을 건너뛰던 동작을 제거했습니다. 일반 루트 진입은 항상 manifest 첫 게임을 정지 상태로 표시하고, 명시적 `?demo=` 공유 링크만 해당 슬라이드에 초기 애니메이션 없이 배치합니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 런처 캐러셀을 헤더를 제외한 `100svh` 안에 고정해 PC·모바일 첫 화면에서 쇼케이스와 조작부가 함께 보이도록 했습니다. 매니페스트 로딩 상태도 같은 높이를 예약하며 긴 슬라이드는 외곽 레이아웃 대신 내부에서만 스크롤합니다. 활성 선택은 Embla `select`가 아니라 이동 완료 `settle`에서 확정하고, 페이지 점과 라벨 레일의 폭을 고정해 클릭·스와이프 중 데이터 교체와 컨트롤 레이아웃 시프트를 제거했습니다. 시스템 탭의 `게임 시작 화면으로 가기`를 명확히 복구하고 URL·ZIP 게임 모두 지원하며, 시작 직후 기본 버튼 문구가 바뀌거나 `이어하기`가 전환 중 노출되지 않도록 했습니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 엔진 홈의 평상시 캐러셀 탐색에서 URL 해시 갱신을 제거하고, 명시적인 `선택 링크 복사`에서만 `?demo=<gameId>` 공유 주소를 생성하도록 변경했습니다. 기존 `#demo=` 링크는 자동 이전하며 다른 데모 탐색 시 오래된 선택 쿼리를 제거합니다. 데모별 `GitHub 폴더`를 `public/game-list/<gameId>`로 직접 연결하고, 엔진 제작 개요·가이드·샘플 YAML 진입점, 태그 축약/검색 복구, 접근 가능한 ZIP 입력, 모바일 가이드 노출과 런처 기본 브라우저 상호작용을 보강했습니다. DSL 문법 변경은 없습니다.
- 2026-08-12: 게임 ID에 의존하지 않는 `config.yaml.legalNotices` DSL과 Manifest V5 `games[].legalNotices`를 추가했습니다. URL/ZIP 게임의 고지를 런처 대표 슬라이드·카드 배지, Start Gate, 시스템 탭, 엔딩 크레딧에 공통 노출하며 중복 ID와 비 HTTP(S) 링크를 거부합니다. 렌 포스터의 Live2D 필수 표시, Core/Framework 원문 링크, 확장 가능한 애플리케이션 계약 주의사항을 `THIRD_PARTY_NOTICES.md`와 코드에 기록했습니다. 추리 두 샘플에는 비공식·비상업적·무수익 팬 데모와 비제휴 상태를 명시하되, 이 문구가 권리자 허락을 대신하지 않는다는 배포 제한을 함께 표시했습니다. Live2D 챕터의 자산 프리로드와 렌더러·Cubism Core 예열을 병렬화하고 엔진 준비 timeout을 20초로 분리했으며, 게임 데이터 준비 후에도 전환 화면이 실제 자산 DOM을 가리던 교착을 제거해 초기 Live2D 준비 신호가 timeout으로만 해소되던 문제를 수정했습니다.
- 2026-08-12: 선택 직전 상태를 일반 자동저장과 분리한 게임별 `:choice-recovery` 복구점으로 저장해, 긴 실패 후일담 중 새로고침해도 `gameOver`에서 실제 선택 게이트로 돌아가도록 보강했습니다. 다중 엔딩 크레딧에는 `마지막 선택으로`를 추가하고 엔딩 미선언 게임의 `0/0` 카드를 숨겼습니다. 옵션형 `effect: { name, wait: true }`를 추가해 프리셋 종료까지 입력/진행을 잠글 수 있으며 기존 문자열 `effect`는 즉시 진행 동작을 유지합니다. 구형 저장 상태/아이템 타입 정규화, action 단일 키, 타임아웃 인덱스, 중복 script, 도달 불가능 action, script 밖 scene 종료 검증도 추가했습니다. ZIP 전용 `JSZip`은 동적 청크로 분리해 Node 22 기준 메인 번들을 `500.48 kB`에서 `401.51 kB`로 줄였습니다.
- 2026-08-12: 세로 PC에서 전체 뷰포트 높이를 카메라 무대로 사용해 `close` 쇼트의 인물이 하단으로 밀리던 문제를 수정했습니다. 배경은 풀블리드를 유지하고 플레이 UI만 중앙 `4:3 ~ 16:9` 안전 프레임에 배치했으며, 캐릭터 폭·카메라·스티커·HUD·대사 좌표를 프레임 컨테이너 단위로 통일했습니다. 터치 세로 모바일은 최대 9:16 구도를 유지하며 DSL 문법 변경은 없습니다.
- 2026-08-11: Start Gate CTA를 10px 이동에서 실제 화면 아래 바깥 출발로 바꾸고, 최종 위치·뷰포트 높이로 버튼별 이동 거리를 계산해 Y축 이동과 opacity만으로 부드럽게 올라오도록 정리했습니다. CSS 가시 fallback과 Web Animation fail-safe는 유지하며 DSL 문법 변경은 없습니다.
- 2026-08-11: `angry/shout/sad/deduction` 타이핑 효과의 고정 색을 UI 템플릿별 변수로 분리했습니다. `paper-stage`는 상시 청색 그림자를 제거하고 붉은 인주·먹색·금갈색 잉크 반응을 사용하며, 기본 시네마틱과 `neon-grid`는 각자의 호박색·불꽃색 및 청록·자홍 분위기를 유지합니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 직접 게임 URL의 첫 렌더와 Start Gate 실행 직후를 비대화형 부트 화면으로 보호했습니다. CSS에서 버튼을 숨기던 620ms 지연 및 모바일 잔여 animation-name은 제거하고, 첫 페인트 전 실행되는 개별 Web Animation으로 CTA 페이드·상승 연출을 복원했습니다. CSS는 항상 보이는 fallback을 유지하고 미지원·오류·정지 시 fail-safe 취소로 복구하므로 iOS에서도 버튼이 사라진 채 남지 않습니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 모바일 1인 `medium/close/reaction`을 상단 `0%` 확대 원점과 `4cqh` 안전 헤드룸으로 분리했습니다. 세로를 가득 채우는 전신 에셋도 머리와 장신구를 화면 안에 유지하며, 모바일 2·3인 `23%` 원점과 PC `0%` 원점은 그대로 유지합니다. 덕만 v3.2.2에 적용했습니다.
- 2026-08-11: `calibration.spacing`과 PC 앙상블 최대 간격을 추가했습니다. 카메라 확대/대상 이동을 고정 원점의 두 합성 레이어로 분리하고, 캐릭터 이동의 `left/width/filter` 전환과 표정 이미지 동기 디코딩을 제거해 전환 프레임 드롭을 줄였습니다. 모바일 2·3분할은 유지합니다. 덕만 v3.2.1은 10명 에셋별 spacing을 적용합니다.
- 2026-08-11: 장면 단위 `camera` DSL(`wide/medium/close/reaction`, `target`, `cut/push/pan`, `duration`)과 캐릭터 원본 정렬용 `calibration(scale/x/y)`을 추가했습니다. 보이는 인물 전체를 하나의 `.char-camera-world`에서 확대·이동하고 PC/모바일 눈높이 원점과 3인 medium 앵커를 분리합니다. 덕만 v3.2.0은 10명 원본 보정, 679개 화자 대사·24개 선택의 카메라 쇼트, 66개 배경 전환 wide 설정으로 전환했으며 기존 `framing`은 하위 호환으로 유지합니다.
- 2026-08-11: PC·모바일 캐릭터 조합을 1인/2인/3인으로 분리했습니다. 3인 전용 앵커·군중 프레이밍 보정·화자 안쪽 이동·청자 2단계 밝기를 추가하고, 동일 ID의 위치 변경은 DOM/Live2D를 유지한 채 부드럽게 이동하도록 개선했습니다. 좌우 플립은 왜곡을 피하려 즉시 전환하며 DSL 문법 변경은 없습니다.
- 2026-08-11: 높이가 짧은 세로 모바일에서 시스템 저장 카드의 그리드 행이 남은 공간에 압축되어 내부 버튼이 잘리던 문제를 수정했습니다. 카드 행은 내용 높이를 유지하고 카드 목록만 스크롤되며, DSL 문법 변경은 없습니다.
- 2026-08-11: 세로 모바일에서 기록 보관소가 열리면 `9:16` 플레이 프레임 제한을 일시 해제해 전체 게임 뷰포트로 확장하고, 시스템 탭의 저장 카드만 스크롤하도록 분리했습니다. 배경음악·초기화면 설정과 상태 문구는 하단 고정 행으로 유지해 긴 저장 목록에서도 가려지지 않습니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 덕만 v3.1.0의 전 8장 대사를 쉬운 한국어로 다시 감수하고, 열 인물 모두 말보다 시선·손·말끝·소품으로 속마음이 먼저 새도록 연기 규칙을 통일했습니다. 사건을 해결하지 않는 안부·입맛·잠·옷매무새·농담의 생활 대사 24줄을 긴장 사이에 배치했으며, 평상시 27 CPS와 고백·협박·상실·결단 구간의 17~22 CPS를 대비했습니다. DSL 문법과 런타임 동작은 변경하지 않았습니다.
- 2026-08-11: 기록 보관소 모바일 레이아웃을 보정했습니다. 인벤토리 상단을 묶은 뒤 남아 있던 빈 그리드 행을 제거해 목록이 남은 높이를 채우도록 수정하고, 저장 보호 카드를 한 줄로 압축했으며 단서 상세를 단일 열로 전환했습니다. 좁은 화면의 탭 밀도와 짧은 가로 화면의 전체 높이 바텀시트도 함께 조정했습니다.
- 2026-08-11: 인벤토리와 저장·설정 화면을 현재 `ui.template`에 맞는 기록 보관소 UI로 전면 개편했습니다. 수집 진행 헤더·번호형 단서 카드·확장 상세 시트와 자동 보호 상태·3종 저장 역할 카드를 도입하고, 데스크톱 3열/모바일 1열 저장 레이아웃 및 주요 저장 작업의 시각 위계를 보강했습니다. 저장/인벤토리 동작과 DSL 문법은 변경하지 않았습니다.
- 2026-08-11: `config.yaml.startScreen.titleColor`를 추가해 게임별 시작 화면 제목색이 전역 `ui.template` 기본색보다 우선하도록 확장했습니다. 덕만 야간 타이틀에는 밝은 금색을 적용하고 `paper-stage` 제목 그림자를 보강했으며 URL·ZIP 프리뷰와 초기화면 복귀 경로를 모두 지원합니다.
- 2026-08-11: Start Gate에 느린 배경 카메라 인, 비네트·테마 프레임·미세 질감, 타이틀/CTA 순차 등장과 실행 전환 상태를 추가했습니다. 3종 `ui.template` 색상 토큰을 유지하고 모바일 safe-area 및 `prefers-reduced-motion` 접근성 처리를 함께 보강했으며 DSL 문법 변경은 없습니다.
- 2026-08-11: 캐릭터 원본의 고유 시선을 `assets.characters.<id>.facing(left|right|front)`으로 선언하고, 좌우 슬롯과 2인 자동 분할의 실제 화면 절반을 기준으로 대화 상대를 향하게 자동 반전하는 기능을 추가했습니다. 단독 중앙 컷과 `front`/미지정 원화는 기존 방향을 유지합니다. 덕만 v3.0.0은 인물 10명의 기본·감정 30종을 서로 다른 얼굴형·체형·자세·소품과 풍부한 표정 연기로 교체하고, 추상적인 장 끝 요약과 한 문장짜리 비정규 엔딩을 행동·상호 대화 중심으로 개편했습니다.
- 2026-08-11: 덕만 v2.6.0에서 날짜 변경·장거리 이동·수사 생략을 무화자 `say` 나레이션으로 잇고, 같은 공간의 연속 위기는 비·종·피·횃불·인주 변화로 시간 경과를 보여 주도록 8개 장의 시간축을 재구성했습니다. 2장의 별점 준비 기한과 당일 혼담 답변, 4장의 밤샘 전투와 적장 회담 사이 모순도 바로잡았습니다. 32개 시간 앵커와 금지된 시간 모순 회귀 검증을 추가했으며 DSL 문법 변경은 없습니다.
- 2026-08-11: 덕만 v2.5.0에서 설정 요약으로 관계를 소개하던 8개 장 시작과 주요 선택 전 장면을 행동형 에피소드로 재구성했습니다. 밤 수라의 누룽지·혼서·비녀·말 두 필·짚신·빈 그릇·체포령·인장·이름천·칼을 반복 소품으로 사용해 부녀·자매·동료·경쟁자·적대자의 관계와 선택 대가를 화면에서 먼저 보여 줍니다. 8개 장별 드라마투르기 계획과 금지 요약문 회귀 검증을 추가했으며 DSL 문법 변경은 없습니다.
- 2026-08-11: 인게임 HUD의 기능 없는 `YAVN ENGINE` 상시 문구를 제거하고 ZIP 처리 상태만 한국어로 표시하도록 정리했습니다. 케이스 파일·선택 제한·진행 상태 문구도 한국어로 통일했으며, 긴 대사·기록·인벤토리·시스템·오류·게임오버·엔딩과 런처 태그 목록에 테마형 스크롤 트랙/손잡이를 추가했습니다. 인벤토리는 밝은 테마 검색 대비, 빈 가방/검색 결과 복구 행동, 모바일 3열 밀도, 미발견 카드의 불필요한 상세 진입, 획득 상세 정보 위계를 함께 개선했습니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 덕만 v2.4.0에서 24개 선택의 도입부를 전수 보강했습니다. 프롤로그에서 진평왕·덕만·천명과 계승 위기의 관계를 먼저 밝히고, 선택지에 이름이 나오기 전에 칠숙·아진·유신·소원·비담·진운·월명의 지위와 덕만을 돕거나 적대하는 이유를 소개합니다. 각 장의 첫 장면에는 이전 장 결과가 현재 위기가 된 원인을, 중간·마지막 선택에는 도움을 청하는 이유와 선택으로 위험해질 사람·가치를 대화로 추가했습니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 이미지 프리로드가 `load` 이벤트만으로 디코딩 완료를 앞질러 판정하던 경합을 수정했습니다. 프리로드와 실제 첫 장면 DOM의 배경·정적 캐릭터 `decode()`를 확인하고, 화면 에셋에 eager/high 우선순위를 적용해 챕터 로딩 직후 캐릭터가 늦게 나타나는 현상을 방지합니다. DSL 문법 변경은 없습니다.
- 2026-08-11: 덕만 v2.3.0에서 `char`로 배치된 모든 인물을 무조건 같은 화면에 묶지 않고 실제 공간 관계에 따라 `with`로 숏을 분리했습니다. 프롤로그의 기둥 뒤 엿듣기, 잠긴 방 안팎, 천명의 가마 밑 잠입, 강·비탈·궁문을 사이에 둔 대치와 매복 장면을 소리·시야·거리 중심으로 다시 쓰고, 발각이나 접근 전에는 상대 인물이 같은 화면에 나타나지 않도록 회귀 검증을 추가했습니다. 천명의 가마 선택이 잘못된 `sowon_trust` 대신 `cheonmyeong_trust`를 올리도록 바로잡았습니다. DSL 필드 문법은 바뀌지 않았습니다.
- 2026-08-11: 대사·선택·입력·내레이션에서 `with`를 생략하면 현재 무대의 인물을 기본 앙상블로 유지하도록 노출 동작을 개선했습니다. `with`를 명시하면 기존처럼 노출 대상을 좁히고, `with: []`는 화자 단독 또는 빈 무대를 만드는 의도적 컷으로 사용합니다. 덕만 v2.2.0은 35개 실패를 즉시 `gameOver`로 끝내지 않고 전신 상황 제시, 상반신 대화, 단독 클로즈업의 발각·죽음까지 재생하는 미니 장면으로 확장했습니다. DSL 필드 문법은 바뀌지 않았습니다.
- 2026-08-11: 덕만 v2.1.0의 전 8장을 암살 생존부터 화백회의까지 앞 장의 결과가 다음 장의 위기가 되는 기승전결로 재구성했습니다. 인물 대사를 147줄에서 371줄로 확장하고 각 장마다 최소 8개의 3턴 이상 상호 대화 장면을 배치해 설명형 독백과 경구 교환을 질문·반응·오해·수정이 있는 대화로 교체했습니다. 88개 인물 등장 지시와 모든 도달 가능 분기의 화자 배치 회귀 검증도 추가했습니다. DSL 문법 변경은 없습니다.
- 2026-08-10: 덕만 v2.0.0의 타이틀·배경 10종과 인물 10명의 기본·표정 20종, 총 30개 투명 WebP를 631년 신라 시각 기준으로 전면 교체했습니다. 중국 황실·조선 후기 도상을 배제하고 인물의 얼굴·복식·광원·자세가 표정 간 유지되도록 했으며, 20개 감정 표정을 모두 실제 대사에 연결했습니다. 8개 챕터 대사도 인물별 욕망·어휘·행동·서브텍스트 기준으로 다시 감수했습니다. DSL 문법 변경은 없습니다.
- 2026-08-10: 캐릭터별 `defaultFraming`과 재사용 가능한 `framings.<name>.scale/x/y`, 액션별 `char/say/choice/input.framing`을 추가했습니다. 한 장의 원본 이미지로 전신·상체·클로즈업을 전환하며 감정 교체·저장 복원에서도 구도를 유지합니다. 덕만 v1.3.0은 10명 전원과 147개 화자 대사·24개 선택 장면에 구도를 지정하고, 24개 선택지를 30자 이하 위기 프롬프트와 16자 이하 즉시 행동으로 압축했으며 8개 챕터 대사를 인물별 연기 호흡에 맞게 다시 다듬었습니다. 선택 게이트 최대 높이도 데스크톱 `46cqh`·모바일 `48cqh`로 조정해 짧은 4개 보기가 상태줄에 가리지 않게 했습니다.
- 2026-08-10: 덕만 v1.2.1의 시작 타이틀·런처 썸네일·본편 배경·엔딩 아트를 AVIF에서 WebP로 교체했습니다. AVIF 파일의 크기는 읽지만 픽셀을 표시하지 못하는 일부 브라우저 엔진에서도 모든 장면 이미지를 정상 렌더링하며, DSL 문법 변경은 없습니다.
- 2026-08-10: 캐릭터 자산에 `defaultDelivery`를 추가해 평상시 말하기 리듬을 선언할 수 있게 했습니다. 명시 `say.delivery`와 표정 추론이 우선하며 캐릭터 기본값은 그 다음 fallback으로 동작합니다. 역사 서사용 `moonveil/embers/crown` 화면 이펙트와 모션 감소 처리를 추가하고, 덕만 v1.1에 배경 7종·투명 WebP 인물 10종·인물별 대사 템포를 적용했습니다.
- 2026-08-10: 덕만 v1.2의 8개 챕터 대사를 인물별 욕망·어휘·문장 리듬 기준으로 전수 재작성했습니다. 전역 속도를 27 CPS로 조정하고 왕의 임종·자매의 위기·즉위 장면에 감정 스프라이트 5종, `say.delivery`, `<speed>`, `say.wait`를 함께 사용해 반응과 침묵이 남는 드라마 호흡을 적용했습니다. DSL 문법 변경은 없습니다.
- 2026-08-10: 메인 런처 캐러셀의 임의 첫 선택을 제거하고 직접 링크/첫 게임 우선 규칙으로 일관화했습니다. 탐색 버튼·도트·현재 번호를 독립 레일로 분리해 데스크톱과 모바일에서 긴 콘텐츠와 겹치지 않게 하고 `Home`/`End` 키 탐색 및 선택 슬라이드 접근성 상태를 추가했습니다.
- 2026-08-10: 덕만 샘플의 역사 혼동을 줄이기 위해 후계자 이름을 역사상 실존했던 `사륜`에서 명시적 창작 인물 `진운`으로 변경하고 첫 장면에 역사 픽션 안내를 추가했습니다. 천명 선택이 소원 신뢰를 올리던 상태 연결을 바로잡았으며, 최종 선택 전에 누적 기반을 네 가지 서술로 피드백합니다. 배경 3종은 AVIF, 공유 이미지는 JPEG로 분리해 원본 PNG 대비 전송 크기를 크게 줄였습니다.
- 2026-08-10: 선택지가 `goto`로 별도 실패 후일담 scene에 진입한 뒤 독립 `gameOver`에 도달하면 자동 저장이 실패 scene으로 덮이던 문제를 수정했습니다. 이제 분기 시작 시점의 상태를 별도 복구점으로 보존해 `직전 선택으로`가 실제 선택 게이트로 돌아갑니다.
- 2026-08-10: 완결형 역사 정치 생존 샘플 `public/game-list/deokman`을 추가했습니다. 프롤로그+7개 장, 24개 4지선다, 35개 고유 `gameOver`, 10개 수집형 엔딩, 누적 정통성·세력·통찰·관계 분기와 전용 게임 바이블/플레이 검수표를 포함합니다.
- 2026-08-10: 저장 UX를 역할 중심으로 재구성했습니다. 자동 저장은 일반 시스템 화면에서 직접 불러오기를 제거하고 선택 직전 내부 복구점으로 표시하며, 게임오버에서만 `직전 선택으로` 동작에 연결합니다. 수동 저장·챕터 복귀·백업을 별도 작업으로 분리하고 배경음악/초기화면 설정을 인벤토리에서 시스템 탭으로 이동했습니다. 인벤토리는 수집 진행도, 공통 검색/카테고리/정렬, 슬롯 1회 클릭 상세, 모바일 하단 시트를 적용했습니다.
- 2026-08-10: 추리 샘플 v10.7에서 도달 불가능한 재지목 장면을 제거하고 최종 오답 3개를 즉시 게임오버로 연결했습니다. 4개 인물 조사와 초동 감식·현장 재구성에서는 첫 오답과 안전한 후퇴를 유지하되, 반증을 무시한 반복 오판 6개를 추가 실패 상태로 전환했습니다.
- 2026-08-10: 게임별 저장을 자동/수동/챕터 시작점의 3개 슬롯으로 확장하고 플레이어 자동저장 토글, 저장 백업 JSON 내보내기/가져오기를 추가했습니다. URL뿐 아니라 ZIP 실행도 파일별 저장 키로 분리했습니다. `gameOver` 액션과 선택지 옵션을 DSL에 추가했으며, 엔딩과 분리된 복구 화면에서 전체 불러오기·최근 저장·챕터 시작 복귀를 지원합니다. 추리 샘플 v10.6의 최종 오답 확정 구간에 이 흐름을 적용했습니다.
- 2026-08-08: 추리 샘플 v10.5.1의 관계별 말투를 바로잡았습니다. 주인공 남매는 서로 반말하고, 누나는 아빠에게 해요체 존댓말을 쓰며, 추리 샘플은 탐정 아저씨를 `아저씨`라고 부르면서 사건 관계자와 동일하게 또렷한 존댓말을 사용합니다. 이 세 관계를 콘텐츠 회귀 검사로 고정했습니다.
- 2026-08-07: 전체 화면 이펙트의 transform 대상을 `.app`에서 내부 `.effect-viewport`로 분리하고 paint/overflow containment를 적용했습니다. 화면 흔들림·확대·기울기·충격 연출이 문서 스크롤 크기를 키우지 않으며 CASE FILE·선택지·대사창 내부 스크롤은 유지됩니다.
- 2026-07-31: `/game-list/:gameId/` 직접 요청이 공통 YAVN HTML을 반환하던 문제를 수정했습니다. Manifest 기반으로 게임별 정적 HTML을 빌드해 게임 제목·설명·canonical·Open Graph·Twitter Card·`VideoGame` JSON-LD를 최초 응답에 포함하며, Vercel 라우팅과 Twitter 이미지 대체 텍스트도 함께 보강했습니다.
- 2026-07-31: 선택지가 열린 뒤에도 일반 대사용 최소 높이 84px가 남아 720px 화면에서 마지막 옵션이 하단 상태줄 아래로 가려지던 문제를 수정했습니다. `has-choice-gate` 상태에서는 대사 높이 예약을 해제하고 긴 선택지 묶음만 기존 내부 스크롤로 처리하며 정적 회귀 테스트를 추가했습니다.
- 2026-07-31: 추리 샘플 v10.4의 가족 여행을 객실·기념품·탁구 삼세판·저녁·취침 장면으로 확장하고 사건 전 최단 경로 8분 이상을 81개 선택 조합으로 검사합니다. 기념품 선택은 취침 전과 TRUE END에서 회수되며, 객실/기념품 코너/탁구 휴게실/식사실 전용 AVIF 4종과 장면별 `intro`/`rain` 음악 큐를 추가했습니다. `열한 점 단판` 같은 규칙 설명투와 긴 주인공 독백은 캐릭터 농담과 48자 이하 관찰로 교체했습니다.
- 2026-07-31: `9:16`보다 긴 뷰포트에서 캐릭터와 다이얼로그가 화면 맨 아래로 처지던 문제를 수정했습니다. 배경은 전체 화면 `cover`를 유지하고 캐릭터·스티커·HUD·대사·컷신·CASE FILE을 최대 `9:16` 중앙 플레이 프레임에 배치하며, 다이얼로그 높이와 안전 inset도 프레임 기준으로 계산합니다.
- 2026-07-31: README와 개발 가이드에 `textSpeed`/`<speed>`의 CPS 단위, 8종 `say.delivery` 속도 배율·문장부호 호흡, 12개 화면 이펙트의 지속시간·용도·연속 실행 규칙을 실제 런타임 수치 기준으로 보강했습니다. 추리 샘플 v10.3은 사건 전 최단 경로를 7분 이상으로 늘리고 탁구/시음 순서/차 이름 선택과 사건 내 회수 분기를 추가했으며, 설명조 독백과 부자연스러운 문구를 회귀 검사합니다.
- 2026-07-30: 런처가 `live2d`/`engine-showcase` 태그를 보고 이미지 구도와 라벨을 특별 처리하던 분기를 제거했습니다. Manifest V4의 범용 `showcase` 메타로 라벨·배경색·이미지 초점/배율/오프셋을 선언하며, 번들 샘플 ID와 전용 태그가 런타임에 다시 들어오면 독립성 테스트가 실패합니다.
- 2026-07-30: 스티커·증거물의 좌표계를 HUD·다이얼로그·기기 safe-area를 제외한 공통 안전 프레임으로 변경했습니다. 실제 렌더 경계 기반의 균일 축소·최소 이동 보정을 추가해 짧은 가로 화면과 과대 에셋도 자르지 않으며, 모바일 다이얼로그에는 좌우·하단 최소 10px 외곽 여백을 추가했습니다.
- 2026-07-30: 엔진 홈 캐러셀에서 320px 폭의 긴 태그 행이 슬라이드 너비를 밀어내고 음수 배경 레이어가 스와이프 중 이웃 에셋을 노출할 수 있던 문제를 수정했습니다. 슬라이드별 레이아웃·페인트 격리, 미디어 클리핑, 텍스트·카드 최대 폭 보호를 추가했습니다.
- 2026-07-30: 새 이미지 캐릭터가 노출되거나 2인 구도로 전환될 때 수평 오프셋과 화자 확대가 하나의 `transform` 전환에 묶여 옆으로 슬라이드하던 문제를 수정했습니다. 수평 슬롯은 즉시 확정하고, 제자리 상승·페이드와 화자 `scale`만 독립적으로 애니메이션합니다.
- 2026-07-30: 2인 자동 분할에서 한 명이 퇴장할 때 남은 인물의 위치와 너비가 1인 규칙으로 즉시 재계산되어 순간이동하던 문제를 수정했습니다. 같은 ID와 슬롯의 생존 인물만 기존 절반 배치를 유지하며, 교체·직접 이동·무대 비움에서는 기억을 해제합니다.
- 2026-07-30: 엔진 홈을 데모 우선 전체 폭 캐러셀로 개편했습니다. 최초 무작위 선택과 `#demo=<gameId>` 딥링크, 터치 스와이프·마우스 드래그·화살표·키보드·인디케이터 순환을 지원하고, 아래 게임 목록 카드는 상단 선택 대신 게임으로 바로 이동합니다. Live2D 데모 썸네일도 모델 텍스처 원본에서 실제 실행 화면으로 교체했습니다.
- 2026-07-30: 이미지 캐릭터의 감정 소스가 바뀔 때 DOM을 다시 생성해 최초 등장 모션이 반복되고, 서로 다른 원본 종횡비 때문에 좌우 기준점이 흔들리던 문제를 수정했습니다. 동일 인물/위치의 렌더 키와 고정 반응형 폭을 유지하며, 추리 샘플(공개 중단)은 단서 카드와 폴리스 라인이 겹치지 않도록 장면 순서를 조정하고 인물 7명의 감정 자산을 보강했습니다.
- 2026-07-30: 동일 캐릭터 ID를 다른 `position`에 재배치할 때 이전 슬롯이 남아 `say.with` 노출 시 한 인물이 두 번 렌더링되던 문제를 수정했습니다. 캐릭터 슬롯은 ID당 하나만 유지되며 이미지/Live2D와 저장 복원 흐름에 동일하게 적용됩니다.
- 2026-07-30: 로컬 오디오 `music` 액션의 트랙 변경에 420ms 크로스페이드를 추가했습니다. 같은 곡은 재시작하지 않고, 음소거·초기화면 이동·명시적 정지는 즉시 반영되는 동작을 문서화했습니다. 추리 샘플(공개 중단)은 v10 `폭우의 2번 찻잔`로 개편해 보유 BGM 7종을 도입/폭우/전조/사건/추리/압박/자백 큐로 분리했습니다.
- 2026-07-30: 실제 노출 캐릭터가 정확히 두 명일 때 화면을 좌우 1/2 구도로 자동 전환하도록 캐릭터 레이아웃을 개선했습니다. 원래 슬롯 순서로 좌우를 고정해 화자 변경 시 자리 교환을 막고, 이미지/Live2D 및 모바일 폭을 각각 보정했으며 추리 샘플 도입 대화에 적용했습니다.
- 2026-07-29: `say.delivery` 감정형 타이핑 DSL을 추가했습니다. 8종 전달 톤, 캐릭터 표정 기반 자동 추론, 문장부호별 호흡, grapheme 단위 출력, 마지막 입력 글자 반응과 모션 감소 대응을 엔진에 연결하고 추리 샘플 대사와 `sample.yaml` 예시를 갱신했습니다.
- 2026-07-29: 메인 런처를 과밀한 3패널 Engine Console에서 실제 게임 이미지 중심의 YAVN 플레이그라운드로 재설계했습니다. 대표 게임 쇼케이스, 썸네일 라이브러리, 검색/태그, 카드별 바로 실행, ZIP 실행 툴바를 데스크톱·모바일 공통 흐름으로 구성했습니다.
- 2026-07-29: 자동 진행형 쇼케이스를 위해 `say.autoAdvance`, `choice.timeoutMs`/`timeoutOptionIndex`, `root:/` 공유 에셋 경로와 `impact/glitch/speedlines/alarm/focus` 화면 이펙트를 추가했습니다. 이를 사용하는 독립 게임 추리 데모를 약 60초 분량의 모바일 대응 트레일러로 추가했습니다.
- 2026-07-29: 추리 샘플(공개 중단)의 설명조·판정조 대사를 전면 재작성했습니다. 용의자별 말투를 분리하고, `2번 잔 -> 21:29의 빈 시간 -> 손수건 섬유 -> 2R -> 연구 노트`가 잠자는 탐정의 폭로로 이어지도록 사건 인과를 보강했습니다. 혼동되던 용의자 이름을 `세이지`로 변경했습니다.
- 2026-07-29: `showTitle: false`인 Start Gate 이미지를 모바일 세로 화면에서 배경과 전경으로 분리해, `cover` 크롭으로 이미지 안의 게임 제목이 잘리던 문제를 수정했습니다. 소형 세로 화면과 모바일 가로 화면에서 제목/버튼 배치 및 페이지 오버플로를 검증했습니다.
- 2026-07-28: 챕터 프리로드를 전체 선언 직렬 처리에서 현재 챕터 참조 에셋의 제한 병렬 처리로 전환하고 세션 디코드 캐시, 저속 네트워크 동시성 축소, 선형 다음 챕터 백그라운드 예열을 추가했습니다. 로딩 최소 지연도 첫 챕터 240ms/이후 100ms/완료 80ms로 단축했습니다.
- 2026-07-28: 모바일 HUD 44px 터치 영역, 캐릭터 확대, safe-area 하단 대화 시트, 48px 선택/입력 컨트롤, CASE FILE 바텀시트, 3열 단서 도감을 적용했습니다. 로딩 오버레이는 전체 화면 하단 진행 UI로 재구성했습니다.
- 2026-07-28: 추리 샘플 배경 PNG를 AVIF, 투명 캐릭터 PNG를 WebP로 교체해 대표 이미지 24개의 합계를 31.98MiB에서 2.14MiB로 축소했습니다. 투명 AVIF의 Chromium 호환 문제를 실브라우저 검증에서 발견해 캐릭터는 WebP로 분리했습니다.
- 2026-07-28: 추리 샘플의 연속 번호 챕터 `0 -> 1 -> 2`에서 중복 `goto`를 제거해 엔진 자동 진행, 챕터 진행도, 다음 챕터 예열이 동일 시퀀스를 유지하도록 정리했습니다.
- 2026-07-28: 자동저장 선택 기록에 `chapterPath`를 추가해 서로 다른 챕터에서 동일한 `sceneId/actionIndex`를 사용할 때 복원 결과가 충돌하던 문제를 수정했습니다. 레거시 저장 데이터는 챕터 경로가 없는 항목을 호환 항목으로 읽습니다.
- 2026-07-28: HUD `CASE LOG`를 추가해 대사/선택/입력을 최대 300개까지 자동저장하고, 케이스 파일 안에서 기록과 인벤토리를 전환할 수 있도록 플레이 UX를 확장했습니다.
- 2026-07-28: `config.yaml.startScreen.showTitle`을 추가했습니다. 기본값은 `true`이며, 타이틀 아트에 제목이 포함된 게임은 `false`로 중복 오버레이를 숨길 수 있습니다.
- 2026-07-28: Live2D 렌더러를 동적 import로 분리하고, Vitest 회귀 테스트와 GitHub Actions 테스트/빌드 검증을 추가했습니다.
- 2026-02-28: 다이얼로그 박스 최대 높이를 게임 화면 노출 관점에서 제한했습니다(데스크톱 `38dvh`, 모바일 `46dvh`). 긴 대사/입력/선택지로 높이가 과도하게 커지던 동작을 내부 스크롤 영역으로 전환해, 하단 상태줄은 고정 유지하면서도 연출 영역 가림을 줄이도록 UI를 조정했습니다.
- 2026-02-28: 인벤토리 UI 동작을 조정해 검색/카테고리 필터를 `도감` 탭 전용으로 제한하고, 기존 하단 고정 상세 패널을 `상세보기` 버튼 기반 팝업으로 변경했습니다. 팝업에서도 미획득 아이템의 설명/이미지는 계속 숨김 처리해 스포일러 최소화 규칙을 유지합니다.
- 2026-02-28: 화자 강조 depth 표현을 `opacity` 기반에서 `brightness` 기반으로 조정했습니다. 비화자 캐릭터는 `speakerOrder` 순위에 따라 이미지 밝기만 점진적으로 낮추고, 캐릭터 레이어 자체 `opacity`는 1로 유지해 그림 영역만 어둡게 보이도록 UI 동작을 갱신했습니다.
- 2026-02-28: 엔딩 화면 `처음부터 다시하기` 버튼을 URL 게임 기준으로 인벤토리 모달 `초기화면 가기`와 동일한 Start Gate 재진입 흐름으로 통일했습니다. 버튼 실행 시 Start Gate 세션 플래그를 초기화하고 인게임 BGM을 정지한 뒤 시작 화면으로 복귀하며, ZIP 실행 게임은 기존처럼 `restartFromBeginning()`으로 첫 챕터 재시작하도록 폴백 동작을 유지했습니다.
- 2026-02-27: 인벤토리 UX/UI V2를 적용했습니다. 모달을 `가방(획득)`/`도감(전체)` 2탭 구조로 확장하고 검색/카테고리/정렬(`order` 우선)을 추가했으며, HUD 가방 버튼 진행 배지(`획득수/전체수`)와 `Esc` 닫기 + 포커스 복귀 접근성을 반영했습니다. 동시에 `inventory` 아이템 메타에 선택 필드 `category`/`order`를 도입하고, 게임별 설정 저장(`vn-engine-settings:<autosave-key>`)에 `inventoryView`/`inventorySort`/`inventoryCategory`를 확장해 구버전(`bgmEnabled`만 저장) 데이터도 자동 정규화되도록 마이그레이션했습니다.
- 2026-02-27: 스티커 연출 옵션에서 `enter.duration`/`leave.duration` 사용자 지정을 제거하고, 이펙트 시간은 엔진 기본값(enter `280ms`, leave `220ms`)으로 고정했습니다. 동시에 `say.wait`(ms)를 추가해 대사 시작 시점부터 지정 시간 동안 진행/스킵 입력을 잠글 수 있도록 런타임·스키마·문서를 갱신했습니다.
- 2026-02-27: `inventory` 아이템 정의에서 `owned` 필드를 제거하고, 인벤토리 기본 소지값을 `false`(미획득)로 단순화했습니다. `when.var`에서 `state` 변수와 함께 아이템 키를 직접 참조할 수 있도록 조건 검증/실행 로직을 확장했으며, 추리 샘플(공개 중단)의 아이템 분기 우회 상태(`item_*_owned`)를 아이템 키 분기로 마이그레이션했습니다.
- 2026-02-27: 캐릭터 화자 강조를 데스크톱/모바일 공통 규칙으로 통일했습니다. 모바일 전용 화자 확대를 제거하고, 현재 화자는 소폭 전면(scale) + 비화자는 `speakerOrder` 기반 단계적 depth 강조를 적용하도록 UI 동작을 갱신했습니다.
- 2026-02-27: `sticker.inputLockMs`(ms)를 추가해 스티커 표시 직후 지정 시간 동안 `input` 제출/`choice` 선택을 잠그고, 잠금 종료 후 다음 액션으로 자동 진행하도록 런타임·문서를 확장했습니다. 추리 샘플(공개 중단) 아이템 획득 연출에도 적용했습니다.
- 2026-02-27: 인벤토리 그리드의 고정 최소 슬롯(빈 칸 채움) 동작을 제거하고, 4열 고정 상태에서 획득 아이템 개수에 맞춰 row가 자동으로 늘어나는 동적 레이아웃으로 변경했습니다.
- 2026-02-27: 인벤토리 목록 노출 기준을 조정해 `true`(획득 상태) 아이템만 슬롯에 표시하도록 변경했습니다. 미획득/사용 완료(`false`) 아이템 카드는 숨김 처리됩니다.
- 2026-02-27: 인벤토리 모달 `초기화면 가기` 실행 시 Start Gate만 띄우던 동작을 보완해, 기존 인게임 BGM을 먼저 정지한 뒤 시작 화면 BGM으로 전환되도록 수정했습니다.
- 2026-02-27: 인벤토리 모달 레이아웃을 조정해 스크롤을 슬롯 그리드에만 적용하고, 하단 상세 패널/설정 영역을 고정 표시하도록 개선했습니다. 슬롯 우측 상단 표시는 `획득` 배지(소지 중일 때만)로 단순화하고 미획득/사용 완료 상태의 X 표시를 제거했습니다.
- 2026-02-27: 인벤토리 모달 하단에 `초기화면 가기` 버튼을 추가했습니다. URL 게임에서 버튼 클릭 시 Start Gate 세션 플래그(`vn-start-gate-session:<gameId>`)를 초기화하고, 같은 탭에서 시작 화면을 다시 띄우도록 동작을 확장했습니다. ZIP 실행 게임에서는 버튼을 비활성화합니다.
- 2026-02-27: `inventory` 레이어(`base/chapter`)와 액션 `get/use`를 추가해 아이템 소지 상태를 `state`와 분리했습니다. 인게임 HUD의 가방 기호 버튼으로 여는 단일 인벤토리 모달(4x4 슬롯 그리드 + 하단 체크 설정)에서 아이템 소지 여부/상세(설명·이미지)를 조회할 수 있고, `배경음악 끄기` 토글을 게임별 설정(`vn-engine-settings:<autosave-key>`)으로 저장하도록 동작을 확장했습니다.
- 2026-02-27: `say.text`에서 다중 `<speed=...>...</speed>` 구간을 순차 해석해 문장 내부 구간별 타이핑 속도를 다르게 적용하도록 런타임/문서를 갱신했습니다.
- 2026-02-27: 모바일 환경(터치/coarse pointer)에서는 `input` 게이트 진입 시 입력창 자동 포커스를 생략해 가상 키보드가 즉시 열리지 않도록 동작을 조정했습니다.
- 2026-02-27: `config.yaml.startScreen.music`(시작 화면 전용 BGM)과 `config.yaml.endingScreen.image`(엔딩 오버레이 배경)를 추가했습니다. ZIP 시작 화면 프리뷰에서도 로컬 음악 경로를 blob으로 변환해 재생하도록 동작을 확장했습니다.
- 2026-02-27: `prebuild`에서 `public/sitemap.xml`을 manifest(`games[].path`) 기준으로 자동 생성하도록 확장했습니다. 동시에 Start Gate(게임 본 로딩 전) 단계에서도 `config.yaml.seo`를 즉시 적용해 `/game-list/:gameId` 진입 직후 메타가 반영되도록 동작을 갱신했습니다.
- 2026-02-27: 다이얼로그 `숨기기` 버튼을 본문 내부에서 박스 외부 우측 상단 컨트롤 레이어로 이동해, 일반 대사 텍스트와 버튼이 겹치지 않도록 UI 레이아웃을 조정했습니다.
- 2026-02-27: `config.yaml.seo`(`description/keywords/image/imageAlt`)를 추가하고, manifest를 `schemaVersion: 3`으로 확장해 `games[].seo` + 루트 `seo(gameTitles/gameCount/keywords/description)`를 생성하도록 `prebuild`를 갱신했습니다. 런처 및 `/game-list/:gameId` 페이지에서 이 메타를 읽어 `description/keywords/og/twitter/json-ld`를 동적으로 반영하도록 동작을 문서화했습니다.
- 2026-02-27: 다이얼로그 박스 숨김/복귀 전환을 하단 슬라이드(`transform`)에서 페이드(`opacity`)로 조정하고, 시스템 숨김 구간(챕터 로딩/게임 미로딩/컷신)에도 `stickerSafeInset` 기준을 유지해 최초 표시 시 캐릭터 레이어 높이 점프를 방지했습니다.
- 2026-02-27: `public` 최소화 정책을 도입해 허용 경로를 `favicon.svg/robots.txt/sitemap.xml/game-list/**`로 제한하고, `scripts/check-public-allowlist.mjs` 검증을 `predev`/`prebuild`에 연결했습니다.
- 2026-02-27: 폰트(`SUITE-Variable.woff2`)와 Live2D Core(`live2dcubismcore.min.js`)를 `public`에서 `src/assets` 번들 자산으로 이동해 정적 공개 경로 의존을 제거했습니다.
- 2026-02-27: 외부 런타임 자산 경로를 명확히 하기 위해 Live2D 코어 디렉터리를 `public/vendor/live2d`에서 `public/third-party/live2d`로 이동하고, 로더/문서 참조 경로를 함께 정리.
- 2026-02-27: 다이얼로그 수동 숨김/복원 시 캐릭터·스티커 레이어 하단 안전 여백(`stickerSafeInset`) 계산을 즉시 동기화하도록 보정하고, 레이어 `bottom` 전환 애니메이션을 추가.
- 2026-02-27: 인게임 다이얼로그에 수동 `숨기기/대화창 열기` 버튼을 추가하고, 수동 숨김 상태에서는 클릭/`Enter`/`Space` 진행 입력을 차단하도록 동작을 갱신.
- 2026-02-27: `config.yaml.ui.template`(`cinematic-noir` | `neon-grid` | `paper-stage`) 전역 템플릿 옵션을 추가하고, 챕터 로딩/다이얼로그/HOLD TO SKIP/선택·입력 게이트/엔딩 크레딧을 CSS 토큰 기반 3종 테마로 재구성했습니다. 템플릿 미지정 시 기본값 `cinematic-noir`를 사용하도록 동작을 문서화했습니다.
- 2026-02-27: 시작 화면(Start Gate)의 타이틀/시작·이어하기 버튼에도 `ui.template`를 적용해 `cinematic-noir`/`neon-grid`/`paper-stage` 3종 템플릿으로 동일하게 전환되도록 확장했습니다.
- 2026-02-27: 시작 화면 섹션(8-9)과 UI 템플릿 섹션(8-10)의 책임 범위를 정리해, 시작/이어하기 버튼이 전역 템플릿에 포함되는 점을 명시했습니다.
- 2026-02-27: 인게임 HUD 우측 안내 문구를 `Click / Enter / Space`에서 `YAVN ENGINE`으로 변경하고, ZIP 업로드 로딩 중에는 `ZIP Loading...`을 유지하도록 동작을 조정했습니다.
- 2026-02-27: `config.yaml.startScreen`(enabled/image/startButtonText/buttonPosition) 기반 시작 게이트를 추가하고, URL 게임 autosave 키를 `vn-engine-autosave:game:<gameId>`로 스코프화했습니다. 레거시 키 fallback + resume 성공 시 마이그레이션, ZIP 시작 화면(로드 버튼 비노출), 인스펙터 썸네일 fallback(`launcher.thumbnail` -> `startScreen.image`) 규칙을 문서화했습니다.
- 2026-02-27: 메인 런처를 Engine Console 3패널(실행 콘솔/워크스페이스/인스펙터) 구조로 재설계하고, 게임 목록 manifest를 `schemaVersion: 2`(`author/version/summary/thumbnail/tags/chapterCount`)로 확장. `launcher.yaml`(선택) 기반 런처 메타 병합 규칙과 V1 manifest fallback 동작을 문서화.
- 2026-02-26: 다이얼로그 박스 숨김/복귀 연출을 `opacity` 토글에서 하단 슬라이드 아웃/슬라이드 인(`transform`) 방식으로 변경.
- 2026-02-26: 챕터 로딩(`chapterLoading`) 또는 게임 데이터 미로딩 상태에서 다이얼로그 박스를 숨기도록 UI 동작을 조정.
- 2026-02-26: Live2D 포인터 입력을 캔버스 실좌표(`getBoundingClientRect`) 기준으로 보정하고, 캔버스 내부 시작 드래그만 추적하도록 조정해 `center` 슬롯에서 크게 나타나던 시선 오프셋 문제를 수정. 동시에 캔버스 리사이즈에 `devicePixelRatio`를 반영해 고해상도 좌표 불일치를 완화.
- 2026-02-26: 챕터 로딩 오버레이 해제 시점을 첫 scene의 Live2D ready/error 신호와 동기화하고, `model3.json` 내부 의존성(`Moc/Textures/Motions/Expressions` 등)까지 프리로드 큐에 포함하도록 동작을 확장.
- 2026-02-26: Live2D 캐릭터 중앙 배치에서 `transform` 오프셋을 제거해 클릭/드래그 시 시선 추적 좌표 어긋남을 수정.
- 2026-02-26: `choice`/`input` 액션에 `char`/`with` 필드를 추가해 `say` 없이도 캐릭터 노출과 표정 동기화를 지정할 수 있도록 확장.
- 2026-02-26: 엔딩 크레딧 롤은 초기 자동 스크롤 구간에서 입력을 잠그고(`pointer-events: none`), 자동 스크롤 종료 후에만 수동 스크롤을 허용하도록 동작을 조정.
- 2026-02-26: Cubism Core v53 + `easy-cl2d` 조합에서 `drawables.renderOrders` 부재로 발생하던 WebGL 렌더러 크래시(`Cannot read properties of undefined (reading '0')`)를 `getRenderOrders()` 호환 보정으로 수정.
- 2026-02-26: Live2D 코어 로드 URL에 버전 쿼리(`?v=5-r.5-beta.3.1`)를 추가해 구버전 Cubism Core 캐시로 인한 로딩 정체(`state=15`) 재발을 방지.
- 2026-02-26: Live2D 로딩 전 `moc3`/텍스처 선검사와 로딩 정체(`state`, 텍스처 카운트) 진단 메시지를 추가해 무반응(blank canvas) 상황의 원인 확인성을 개선.
- 2026-02-26: Live2D 로더를 디렉터리 기준 상대 참조 해석 방식으로 조정해 텍스처가 비어 보이는(blank canvas) 문제를 수정하고, ZIP(blob) 경로는 상대 키 재작성 방식으로 보완.
- 2026-02-26: Live2D 렌더러를 `easy-cl2d + live2dcubismcore` 기반으로 마이그레이션해 Cubism 5 모델(`moc3 v6`)을 직접 재생하도록 변경.
- 2026-02-26: `video` 컷신에 포커스/가시성 복귀 시 자동 재생 복구(`visibilitychange`, `focus`, `pageshow`)를 추가하고, `HOLD TO SKIP` 게이지 재시작 시 즉시 동기화 동작을 반영.
- 2026-02-26: Live2D 로더를 외부 PIXI 플러그인 기반에서 Core 직접 로더 기반으로 재구성하고, 모델 참조 URL 정규화를 추가.
- 2026-02-26: `input` 게이트 마지막 오답 단계에서 입력창에 정답(`correct`)을 자동 주입하도록 동작을 추가.
- 2026-02-26: `choice` 게이트 첫 옵션 자동 포커스 및 Enter/Space 선택을 추가하고, `input` 게이트 빈 입력 상태 버튼 라벨을 `모르겠다`로 변경.
- 2026-02-26: 캐릭터 레이어 하단 경계를 다이얼로그 박스 상단에 맞추고, 이미지 캐릭터를 하단 정렬(`object-position: center bottom`)로 조정.
- 2026-02-26: 엔딩 버튼을 `처음부터 다시하기`로 변경하고, 엔딩 수집 키(`vn-ending-progress`)는 유지한 채 첫 챕터 재시작하도록 동작을 갱신.
- 2026-02-26: 모바일 확대 방지를 위해 viewport 확대 제한과 멀티터치/제스처 차단 동작을 문서화.
- 2026-02-26: `choice`에 `forgiveOnceDefault`/`forgiveMessage` 및 `options[].forgiveOnce`/`options[].forgiveMessage`를 추가해 옵션별 1회 유예를 지원.
- 2026-02-26: YAML V3 도입. `config.yaml` + 계층 `base.yaml` + 챕터 병합 구조로 전면 개편.
- 2026-02-26: 레거시 `meta/settings` 챕터 포맷 제거, `config.yaml` 필수화.
- 2026-02-26: 경로 canonicalization(`/`, `./`, `../`, bare) 규칙과 자식 우선 병합 규칙 문서화.
- 2026-02-26: 추리 샘플(공개 중단)을 V3 구조(`config/base/routes-base/chapter`)로 마이그레이션.
- 2026-02-26: `script` 기본 진행/scene·chapter `goto` 전이 규칙과 resolver 캐시 동작을 명시.
- 2026-02-26: 추리 샘플(공개 중단)을 `0 -> 1 -> 2 -> routes/hub -> conclusion` 4막 에피소드형 구조로 재편.
- 2026-02-26: 상태 모델을 `investigation_count`/`visited_*`/`deduction_score` 중심으로 교체하고 엔딩 판정식을 갱신.
- 2026-02-26: 라운지 조기 이동 패널티를 `deduction_score`/`final_confidence` 기반으로 조정하고, 인물 루트를 1회 재시도 scene 패턴으로 통일.

### 2026-10-13 — 이야기 지도 바깥 여백

지도 캔버스 네 방향에 화면 크기 이상의 빈 영역(가로 최소 640px, 세로 최소 480px)을 둡니다. 초기 진입·현재 위치 이동은 노드 중앙을 기준으로 하며, 첫 행 위쪽이나 시작점 왼쪽으로도 지도를 충분히 끌어 이동할 수 있습니다.

## 2026-10-20 — 다국어·지원 언어·검색 노출

런처 `/`(한국어), `/en/`(영어) 및 엔진 메뉴·저장·단서·복구·이야기 지도 조작 UI를 한·영으로 제공합니다. 영어 목록의 게임 링크는 `?ui=en`으로 조작 언어를 유지하며 canonical에서는 쿼리를 제외합니다. 창작자가 작성한 대사·선택지·아이템·권리 고지를 자동 번역하지 않습니다.

`launcher.yaml`의 `languages: [ko]`는 실제 작품 지원 언어입니다. 목록·캐러셀에 표시하고 코드와 한·영 언어명으로 검색하거나 언어 필터를 적용할 수 있습니다. 미등록 시 지원 언어를 추정하지 않습니다. `languages: [ko, en]`은 완전한 두 언어판을 실제 제공할 때만 사용합니다. 이 항목은 런처 메타데이터이며 게임 DSL·저장 형식 변경은 없습니다.

한국어·영어 게임 제작 안내 `/create/`, `/en/create/` 및 초기 HTML의 작품 링크·게임별 언어 선언·사이트맵을 생성합니다. RPG 만들기는 대사·분기·상태·아이템 중심의 스토리 RPG 범위로 설명하며 미지원 3D/타일맵 편집을 주장하지 않습니다. [영어 가이드](DEVELOPMENT_GUIDE.en.md)와 [SEO 운영 기록](SEO.md)을 참고하세요.

영어 목록 소개는 `launcher.yaml`의 `translations.en.summary`에 번역문을 작성합니다. 원래 작품명과 이야기 내용은 유지되며 영어 소개 추가가 영어 대사판 지원을 뜻하지 않습니다.

게임 검색 문서의 언어와 런타임 JSON-LD도 작품의 `languages` 선언을 유지합니다. 영어·일본어 게임을 추가해도 한국어로 일괄 표시하지 않습니다.

영어 작품은 검색 설명·대표 이미지 설명을 생략해도 영어 기본 문구로 생성합니다. 작품이 선언한 실제 언어를 기준으로 하며 화면 언어와 구분합니다.

### 초기 화면 표시 (2026-10-20)

런처·게임별 검색 HTML에는 엔진이 준비되기 전에도 적용되는 초기 스타일을 포함합니다. 검색·JavaScript 미사용 시의 설명과 링크는 유지하며, 본문을 숨기거나 폰트를 기다리느라 빈 화면으로 두지 않습니다. 제작 가이드도 배포된 SUITE 자산을 사용합니다. DSL과 게임 진행 규칙은 바뀌지 않습니다.

## 서재 검색과 읽기

서재 검색은 공백으로 나눈 검색어가 모두 일치하는 작품을 표시합니다. 제목과 태그에 걸쳐 검색할 수 있으며, 전각 영문·숫자도 일반 영문·숫자와 동일하게 찾습니다. 게임 지원 언어와 태그 필터는 검색어와 함께 적용됩니다. 모바일 서재에서는 작품 소개를 최대 세 줄로 표시합니다.

### 변경 기록

- 서재의 복수 검색어·전각 문자 검색을 지원합니다.

### 2026-12-18 막차와 대화창

`cinematic-noir`의 일반 대화창은 화자가 바뀌어도 어두운 배경을 유지한다. 고대비 모드와 메시지, 선택지 화면은 기존 스타일을 따른다. 막차는 되감기 직전에 음악을 멈추고 역재생 효과음과 함께 남은 단서를 보여 준다. `continueLabel`이 있는 지점은 플레이어가 직접 눌러 진행한다. 실제 결말은 `ending`으로 끝난다.

### 2026-12-18 시네마틱 느와르 HUD 초상과 막차 효과음

`cinematic-noir` 템플릿의 HUD에 인물 초상(`phone-avatar`)이 데스크톱 36px, 모바일 32px로 표시된다. 막차의 승무원실 노크 소리 `knock.wav`가 `base.yaml`에 추가되고 4장의 대문 신호를 정하는 대사에 `sound: knock`으로 적용됐다.

### 2026-12-18 막차 2.0

`calls`는 남은 통화를 세고 `minutes`는 조사 시간을 셉니다. 2장 `dispatch`와 5장 `hub`에서 방문할 곳을 고르면 `add`로 소요 시간을 뺍니다. `when`으로 방문을 마친 곳을 숨기고, `requires`와 `lockedText`로 남은 시간에 갈 수 없는 곳을 설명합니다. 수첩에 모은 단서는 통화가 끝나도 남습니다. 1장의 양쪽 확인 절차는 대본 예제에도 들어 있습니다.

### 2026-12-18 선택지에서 단서 대조

선택지에 여러 단서를 연결할 수 있습니다. 《막차》의 `compare`와 `sample.yaml`의 `sample_route_select`를 참고하세요.
