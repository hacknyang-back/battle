# HackNyang Arena · 어디까지 만들었나요?

**2026-12-31 KST · ARENA 01 승인 · 02 PASS · 03 PASS · 여기서 정지**

지금은 냥이를 골라 보물섬 경기를 볼 수 있어요. 내 손으로 경로를 바꾸는 기능은 아직 없어요. 사용자 관찰은 **WAITING**이에요. 처음 보는 사람이 설명 없이 이해하는지는 아직 확인하지 못했어요.

## 바로 관전하기

1. 이 PC에서 `dist` 폴더의 `Arena.html`을 두 번 클릭하세요. 사진까지 담긴 파일 하나라 인터넷 없이도 열려요. 다른 PC로 이 파일만 복사해도 돼요.
2. **냥이 변경**을 누르세요. 작은 화면에서는 냥이 얼굴을 누르면 돼요. 이름이나 제품 코드를 검색하고 냥이를 선택하세요. 선택 창에서 제품 소개와 공식 링크도 볼 수 있어요.
3. 경기를 고른 뒤 **재생**을 누르세요. 양쪽 화살표로 한 수씩 이동하고 **0.5×**로 천천히 볼 수 있어요. 다른 탭으로 가면 멈춰요. 돌아와서 재생을 누르세요.

| 살펴볼 장면 | 관전 포인트 |
|---|---|
| F01의 6수와 7수 | [왕관 앞](evidence/03/desktop-crown.png)에서 한 수 더 가면 [가방은 19,000점](evidence/03/desktop-danger.png)이 돼요. 배까지 갈 시간이 모자라요. |
| F04의 2수와 12수 | 진주를 건너뛴 한 수 덕분에 [마지막에 16,000점](evidence/03/mobile-F04.png)을 얻어요. |
| F05의 7수와 9수 | 왕관을 두고 와서 [10,000점으로 귀환](evidence/03/mobile-F05.png)해요. F01과 비교하는 별도 예시예요. |

## 다른 PC에서 개발하기

Git에는 소스와 원본 그림, 시험 결과가 들어 있어요. `dist`와 `node_modules`는 다시 만들 수 있어서 제외했어요. Node.js와 Chrome이 설치된 Windows PC의 저장소 루트에서 아래 순서로 실행하세요. 처음 개발 도구를 받을 때는 네트워크가 필요해요.

```powershell
git status --short --branch
git log -3 --oneline
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run build
npm.cmd test
```

`npm.cmd test`는 01·02 검산, 03 화면과 탭 시험을 차례로 실행하고 사진을 다시 저장해요. 탭 시험에는 기본 위치에 설치한 Chrome과 별도 임시 프로필을 실행할 권한이 필요해요. 심판만 확인하려면 추가 설치 없이 `node tests/engine.mjs`를 실행하세요.

## 확인한 내용과 남은 일

| 단계 | 실제로 확인한 내용 |
|---|---|
| [01 설계](docs/01-design.md) | `last-boat/1` · `pier-01`은 매번 같은 공개 연습 섬이에요. [독립 검산](evidence/01/verification.md)으로 경로를 모두 셌어요. |
| [02 심판](evidence/02/verification.md) | 1,193상태와 2,730전이가 일치해요. 110,060경로 중 승선 1,041개, 최고점 16,000점 한 개예요. F01~F05를 각각 100번 복원했어요. |
| [03 관전](evidence/03/verification.md) | 공식 19냥이, 예시와 가상 분기 5개, 규칙 봇 2종, 77장면을 확인했어요. 외부 요청은 0건이었어요. |

- 시험 환경은 Windows x64, PowerShell 5.1, Node.js 26.15.1, Chrome 159예요. 작은 화면과 터치는 PC에서 흉내 냈어요. 실제 휴대폰과 다른 PC, 사람 관찰 시험은 하지 않았어요.
- 02 변경은 `src/island.mjs`, `src/replay.mjs`, `tests/engine.mjs`, `tools/verify-island.mjs`예요. 03은 `src`의 관전 화면과 봇, `assets`의 그림과 소개, `tools/build.mjs`, `tests/viewer.mjs`와 `tests/visibility.mjs`, npm 설정과 증거예요.
- G01만 열려 있어요. G02 경마는 04 PASS 뒤에 설계·검산, 05와 종목 설계 모두 PASS 뒤에 제작할 수 있어요. G03~G10은 시작하지 않았어요.
- [개발 순서](ROADMAP.md)와 [개발 기록](DEV_LOG.md)을 확인하세요. 다음 개발 전에 별도 보관한 `HackNyang_Arena_Master_Prompt_v2.0_KO.txt`도 UTF-8로 끝까지 읽으세요. 원문과 비밀정보는 Git에 넣지 않아요. Push는 사용자가 직접 해요.

**다음 시작 문구**는 “마스터 프롬프트와 STATUS.md, 이전 증거를 확인하고 ARENA 04 시작. 04만 진행하고 정지해.”입니다. 지금은 시작하지 않습니다.
