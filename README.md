<div align="center">

[![밤의 전초 기지에 선 잿빛 검사](./docs/design/images/night-lobby.webp)](https://seung-won-yu.github.io/ash-and-amber/)

# 잿빛의 숲 · Ash & Amber

밤이 내린 숲에서 5분을 버티는 브라우저 서바이버 게임이에요.<br>
공격은 저절로 나가고, 나는 움직이면서 언제 큰 기술을 쓸지 정해요.

<a href="https://seung-won-yu.github.io/ash-and-amber/"><img src="./docs/design/images/play.webp" alt="숲에 들어가기, 바로 플레이" width="248"></a>

설치 없이 PC와 휴대폰 브라우저에서 바로 열려요.

</div>

## 적의 공격이 내 무기예요

적의 돌진과 내려찍기에는 다른 적도 맞아요. 거인이 팔을 들면 무리 사이로 유인하고, 공격을 마친 적에게 금빛 고리가 보이면 파고드세요. 그때는 피해가 훨씬 커요.

![거인의 내려찍기에 다른 적들이 휩쓸린 장면](./docs/design/images/lure-and-openings.webp)

## 한 판은 5분이에요

1. 동료를 고르고 숲에 들어가요.
2. 적을 쓰러뜨리면 떨어지는 파란 조각을 모아요.
3. 레벨이 오르면 카드 세 장 중 하나를 골라요. 무기를 키우고 조건을 맞추면 진화해요.
4. 4분에 깨어나는 재의 군주를 쓰러뜨리면 승리, 5분까지 버티면 생존이에요.

져도 새로 찾은 전투법과 동료는 남아요. 기록은 지금 쓰는 브라우저에만 저장돼요.

![왼쪽은 몰려드는 무리와 싸우는 장면, 오른쪽은 4분에 재의 군주가 나타나는 장면](./docs/design/images/night-combat.webp)

## 밤마다 숲이 달라져요

두 번째 판부터 사냥개가 무리로 달려드는 밤, 포자가 땅에 오래 남는 밤, 거인이 줄지어 걷는 밤이 돌아가며 찾아와요. 재의 군주도 그 밤의 공격을 빌려 써요.

![같은 숲의 네 가지 밤. 달밤, 사냥개의 밤, 포자의 밤, 거인의 밤](./docs/design/images/four-nights.webp)

<div align="center"><sub>위 달밤, 사냥개의 밤 · 아래 포자의 밤, 거인의 밤</sub></div>

군주를 쓰러뜨리면 더 깊은 밤이 열려요. 적이 한꺼번에 공격하고, 피한 뒤에도 한 번 더 달려들고, 마지막 밤에는 군주가 처음부터 화나 있어요. 공격이 늘어나는 만큼 유인할 거리도 늘어나요.

![로비의 서약 화면. 달이 점점 붉어지는 다섯 밤](./docs/design/images/five-vows.webp)

## 함께할 동료

| <img src="./public/art/companion-ash-v1.webp" alt="잿빛 검사" height="220"> | <img src="./public/art/companion-ember-v1.webp" alt="불씨술사" height="220"> | <img src="./public/art/companion-grove-v1.webp" alt="룬 수호자" height="220"> |
| :---: | :---: | :---: |
| **잿빛 검사** | **불씨술사** | **룬 수호자** |
| 황동 검으로 가까운 무리를 베어요 | 빠르게 움직이며 불씨를 쏴요 | 몸을 도는 룬으로 버텨요 |
| 처음부터 함께해요 | 한 판에서 60초를 버티면 와요 | 모두 합쳐 적 200을 쓰러뜨리면 와요 |

## 조작

| 하는 일 | PC | 휴대폰 | 게임패드 |
| --- | --- | --- | --- |
| 이동 | WASD 또는 방향키 | 화면을 누른 채 밀기 | 왼쪽 스틱 |
| 돌파(짧은 돌진) | Space | 돌파 버튼 | A |
| 고유기(충전되면 발동) | E | 고유기 버튼 | X |
| 카드 고르기 | 1·2·3, 방향키와 Enter, 클릭 | 누르기 | 스틱으로 옮기고 A |
| 일시정지 | Esc | 오른쪽 위 버튼 | Start |

음악과 효과음 크기, 진동은 로비 오른쪽 위의 설정 버튼이나 일시정지 화면의 `화면·소리`에서 정해요.

## 내 컴퓨터에서 실행하기

Node.js 22만 있으면 돼요. 비밀 키나 따로 받을 파일은 없어요.

```sh
git clone https://github.com/Seung-Won-Yu/ash-and-amber.git
cd ash-and-amber
npm ci
npm run dev
```

`http://127.0.0.1:5173/`을 열면 돼요. 고친 뒤에는 이렇게 확인해요.

```sh
npx playwright install chromium   # 컴퓨터마다 처음 한 번
npm test
```

`main`에 올리면 GitHub Actions가 같은 검사를 통과한 뒤 배포해요.

Canvas 2D와 Vite로 만들었고, 실행할 때 쓰는 외부 라이브러리는 없어요.

| 폴더 | 들어 있는 것 |
| --- | --- |
| `src/rules` | 전투, 성장, 밤, 기록. 화면을 부르지 않는 순수한 규칙 |
| `src/draw` | 전투를 그리는 코드 |
| `src/screens` | 로비, 도감, 카드 선택, 결과 화면 |
| `src/input` · `src/sound` | 조작과 진동, 음악과 효과음 |
| `tests` | 규칙 검사와 브라우저 검사 |

## 더 읽을거리

- [이어서 개발하기](./docs/next.md): 지금 상태, 올리는 순서, 다음에 만들 것
- [플레이·개발 안내](./docs/guide.md): 무기, 진화, 유물, 고유기의 정확한 규칙과 코드 찾아보기
- [설계 기록 모음](./docs/design/README.md): 무엇을 왜 바꿨는지 순서대로
- [그림 출처](./docs/art/README.md) · [글꼴 출처와 라이선스](./public/fonts/README.md)
