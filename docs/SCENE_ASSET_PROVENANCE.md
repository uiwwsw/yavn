# 장면 연출에 추가한 에셋

## 인물과 장면 원화

《무원》 2.3, 《수선》 1.3, 《삼도천 3번 창구》 0.3의 `assets/char/*.webp`와 `assets/bg/*.webp`는 각 작품 대본과 인물 설정에 맞춰 OpenAI 이미지 생성 도구로 제작한 그림입니다. 서연의 추가 표정은 같은 인물의 첫 그림을 참조했습니다. 그림을 컷 단위로 나누고 투명 배경을 유지해 WebP로 변환했습니다. 인물과 표정 57개, 표지와 배경 및 조사 그림 31개입니다.

## 기존 벡터 소품과 음원

아래 SVG는 각 작품의 기존 원화를 바탕으로 만든 파생 컷입니다. 같은 작품 패키지에 포함하며 기존 원화의 이용 조건을 따릅니다. 효과음은 외부 샘플이나 녹음을 사용하지 않았으며 해당 작품 패키지와 함께 제공됩니다.

| 작품 | 추가 파일 | 제작 근거 |
| --- | --- | --- |
| 무원 | `assets/items/neck_traces.svg` | 기존 `assets/bg/sihyeongdo.svg`의 목 주변을 잘라 검안 표시를 추가했습니다. |
| 무원 | `assets/items/accusation.svg`, `assets/items/eonhae.svg`, `assets/items/eonhae_filled.svg` | 기존 `sijang.svg`의 한지 색면·먹선·인장과 `order_slip_broken_seal.svg`의 글자 방식을 따랐습니다. 고발장에는 판관 이름 옆에 두 이름이 더해지고, 언해는 빈칸인 판과 글씨가 적힌 판을 따로 둡니다. |
| 무원 | `assets/items/ledger_page.svg`, `assets/items/eonhae_note.svg`, `assets/items/yungil_sijang.svg` (2.0) | 각각 기존 `ledger_burnt.svg`, `eonhae_filled.svg`, `sijang.svg`에서 그을림·글줄·검안 표시만 바꿨습니다. 장부 한 장에는 영수 쪽지와 오른쪽 아래가 깨진 붉은 도장을 붙였고, 언해는 시반 장 옆에 한 줄과 '막쇠'만 남겼습니다. |
| 무원 | `assets/items/pouch_plain.svg`, `assets/items/socks.svg`, `assets/items/name_slip.svg`, `assets/items/eonhae_margin.svg` (2.0) | `fake_pill.svg`의 주머니 윤곽과 끈 색, `sijang.svg`의 한지색과 먹선, 바이블 팔레트로 새 벡터를 그렸습니다. 글씨는 시스템 명조 글꼴로 표시하며 글꼴 파일을 넣지 않았습니다. `order_slip_broken_seal.svg`와 `register_page_broken_seal.svg`의 도장은 오른쪽 아래 모서리가 깨지게 다시 그렸습니다. |
| 무원 | `assets/bg/room_night.svg` | 기존 `hyeminseo.svg`를 바탕으로 밤의 작은 방으로 바꿈(2.0) |
