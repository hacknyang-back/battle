# HackNyang Arena · 지금 할 수 있는 일

**2026-12-31 · 04 기술 승인 · G02 설계 검산 PASS · ARENA 05 기술 시험 PASS · 여기서 정지**

5명 관찰은 WAITING이며 다음 개발과 별도로 진행해요. [경마 설계](docs/G02-design.md)는 `node tools/verify-sprint.mjs`로 확인하세요. 실제 경마는 구현하지 않았어요.

## 내 AI로 한 판

1. `dist\Arena.html`을 두 번 클릭하고 냥이를 고르세요. **내 AI**에서 모델 이름과 추론 강도를 쓰세요. 강도를 모르면 ‘미확인’으로 두세요.
2. **선택한 냥이로 시작 → 관찰 복사**를 누르세요. 평소 쓰는 채팅이나 로컬 모델에 붙여넣으세요. 첫 답은 `MOVE_A`예요.
3. 행동 하나를 옮겨 **답 확인 → 확정**을 누르세요. 끝날 때까지 반복해요. 틀린 답이면 안내를 보고 **수정 요청 복사**를 쓰세요. 대신 고를 때는 **사람이 선택**을 누르세요.
4. **중단 후 이어하기**로 나올 수 있어요. **내 AI**에서 중단한 판을 이어가거나 끝낸 판을 다시 보세요. 현재 브라우저에 최대 10판을 남기고 미완료 판부터 보관해요. 저장이 막히면 그 창에서만 유지돼요.

아레나 가입과 API 키는 필요 없어요. 자동 호출은 없어요. 외부 채팅에는 그 서비스의 이용 조건이 적용돼요. **AI만 참여**와 **사람 개입**은 사용자 신고예요. **행동 재현 확인**은 기록대로 다시 계산해 결과가 맞았다는 뜻이에요.

[05 검증 결과와 사진](evidence/05/verification.md)에서 왕관을 집기 전 확인 화면과 2수에 사람이 개입한 장면을 비교해 보세요. [참가 규약](docs/arena-turn-1.md)에 JSON 파일과 표준 입출력 사용법도 있어요.

- 자동시험에서 수동 입력 화면은 12수 16,000점, 별도 프로그램은 7수 10,000점으로 승선했어요. 전체 회귀시험도 통과했어요.
- 실제 GPT·Claude·Gemini·로컬 LLM 경기는 모두 **NOT RUN**이에요. 실물 휴대폰과 실제 채팅 간 복사 시험도 남았어요.

## 직접 플레이와 관전

1. 이 PC에서는 `dist\Arena.html`을 두 번 클릭하세요. 다른 PC로 HTML 한 파일만 옮겨도 인터넷 없이 열려요.
2. 냥이 얼굴을 눌러 선수를 고르고 **직접 플레이**를 누르세요. 이동, 줍기, 버리기는 각각 한 수예요. 12수 안에 막배에 타야 가방 속 보물이 점수가 돼요.
3. 행동 버튼을 클릭하거나 터치하세요. 키보드에서는 버튼에 적힌 숫자를 누르거나 Tab과 Enter를 쓰세요. 관전 중에는 방향키로 한 수씩 움직일 수 있어요.
4. 끝나면 **승부가 갈린 수 보기**를 누르세요. 금색은 가방, 초록색은 그때부터 얻을 수 있던 최고점이에요. 각 칸을 누르면 그 장면으로 돌아가요.
5. **다시 선택**으로 가상 경기를 해 보세요. 원경기는 그대로 남아요. F01을 끝까지 본 뒤에는 **F05 구조 경로 보기**로 왕관을 놓고 왔을 때의 결과도 볼 수 있어요.

**내 경기 다시 보기**에는 가장 최근에 끝낸 직접 경기 한 판이 남아요. 최고점과 시도 수는 이 브라우저에 저장해요. 직접 시작한 뒤 그만둔 판도 시도에 포함하지만 점수는 기록하지 않아요. 봇, 설계 예시, 가상 경기는 빼요. 브라우저가 저장을 막거나 파일 위치가 달라지면 이전 기록을 읽지 못할 수 있어요.

## 수업에서 확인할 일

[교사용 A4 질문지](docs/04-class.pdf)를 인쇄하세요. 다섯 명에게 같은 F01 6수 장면을 먼저 보여 주세요. 이름이나 사진을 남기지 말고 승선 조건을 이해한 인원, 권유 없이 다시 재생하거나 분기한 인원, 혼동한 지점만 집계하세요. 제안 기준은 각각 4명 이상, 3명 이상이에요.

- [04 검증 기록과 화면 사진](evidence/04/verification.md) · [개발 순서](ROADMAP.md) · [개발 기록](DEV_LOG.md)
- [01 독립 검산](evidence/01/verification.md) · [02 심판](evidence/02/verification.md) · [03 관전](evidence/03/verification.md)
- 규칙은 G01 `last-boat/1`, 지도는 `pier-01`이에요. Windows Chrome에서 시험했어요. 실제 휴대폰과 사용자 관찰은 미실시예요.
- G02 구현은 별도 지시가 필요해요. G03~G10도 시작하지 않았어요.

## 집에서 이어서 개발하기

아레나 저장소는 [hacknyang-back/battle](https://github.com/hacknyang-back/battle)이고 브랜치는 `main`이에요. 마지막 기능 커밋은 `7b37f52`예요. 그 뒤의 마감 커밋은 인계 문서만 바꿔요.

처음 받는다면 PowerShell에서 작업할 상위 폴더를 열고 실행하세요.

```powershell
git clone --branch main --single-branch https://github.com/hacknyang-back/battle.git HackNyang-Arena
Set-Location .\HackNyang-Arena
```

이미 받았다면 기존 아레나 폴더에서 아래 명령으로 확인하세요. 변경 파일이 있거나 원격 주소가 다르면 먼저 따로 보존하고 확인하세요.

```powershell
git status --short --branch
git remote get-url origin
git switch main
git pull --ff-only origin main
```

Node.js 26.15.1과 Chrome을 사용했어요. Git에 없는 빌드 파일은 저장소 루트에서 다시 만드세요. 처음 개발 도구를 받을 때만 네트워크가 필요해요.

```powershell
git status --short --branch
git log -4 --oneline
git rev-parse HEAD
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run build
npm.cmd test
Invoke-Item .\dist\Arena.html
```

탭 시험에는 기본 위치의 Chrome과 별도 임시 프로필을 만들 권한이 필요해요. 04만 재시험하려면 `node tests/play.mjs`를 실행하세요. 사진과 질문지 갱신은 `node tests/play.mjs --capture`로 구분했어요.

05에서는 `src/relay.mjs`, `src/ai-panel.mjs`, `src/ai.css`, `src/page.html`, `src/viewer.mjs`, `src/replay.mjs`, `tools/build.mjs`, `package.json`을 만들거나 고쳤어요. `examples/participant.mjs`와 `tests/relay*.mjs`로 입력과 재생을 시험해요. 경마는 `tools/verify-sprint.mjs`에서만 계산해요.

## 다음에 이어서 할 때

개발 지시가 담긴 마스터 프롬프트 v2.0은 개인적으로 옮겨 프로젝트 맨 위에 두세요. Git에는 없어요. 실행과 시험에는 이 문서가 필요 없어요. 브라우저에 저장한 개인 경기 기록도 Git으로 옮겨지지 않아요. 오늘 마감 업로드 승인은 한 번만 유효해요.

현재 범위는 05까지예요. 06과 경마 제작은 시작하지 않았어요. 다음에 공통 개발을 계속할 때 쓸 문구예요.

> 아레나 마스터 프롬프트 v2.0을 UTF-8로 끝까지 읽고 STATUS.md, ROADMAP.md, DEV_LOG.md와 05 증거를 확인해. 기존 시험을 먼저 재현한 뒤 ARENA 06만 진행해. 학생 관찰은 WAITING으로 유지하고 실제 모델을 시험하지 못하면 NOT RUN으로 적어. 경마 제작, 유료 호출, GitHub Push 없이 검증과 로컬 커밋 후 정지해.
