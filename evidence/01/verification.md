# ARENA 01 · 막배섬 독립 검산 기록

재현 명령 `node tools/verify-island.mjs` · 가방과 획득 이력은 위치 ID의 집합 · V는 해당 상태부터 가능한 최고 확정 점수

T01 PASS | 시작 S | 지점 11 | 간선 11 | 보물 22500점, 무게 6 | 경로 5개 일치

V01 PASS | 공식 명단 19 | 별명·능력치 필드 없음 | 얼굴 미수집 19 | 제품 소개 19, 저장소 18, 공식 계정 1 (문서와 대조, 오프라인)

## T02 전수 검산

| 항목 | 기대 | A 재귀 | B 수별 누적 |
|---|---|---|---|
| states | 1193 | 1193 | 1193 |
| paths | 110060 | 110060 | 110060 |
| boarded | 1041 | 1041 | 1041 |
| failed | 109019 | 109019 | 109019 |
| scores | 0,3000,3500,6500,7000,9000,10000,10500,12000,12500,13500,16000 | 0,3000,3500,6500,7000,9000,10000,10500,12000,12500,13500,16000 | 0,3000,3500,6500,7000,9000,10000,10500,12000,12500,13500,16000 |
| maxPaths | 1 | 1 | 1 |

최고 F04 | MOVE_A MOVE_L TAKE_L MOVE_J MOVE_R TAKE_R MOVE_J MOVE_C MOVE_D MOVE_E MOVE_F MOVE_P

전이 2730건, 상태별 최대 선택지 6개. 진행 중 V=0이지만 승선 가능한 상태 65개.

| 사용 수 | 다른 상태 | 도착 경로 | 승선 | 침수 | 놓침 |
|---:|---:|---:|---:|---:|---:|
| 0 | 1 | 1 | 0 | 0 | 0 |
| 1 | 1 | 1 | 0 | 0 | 0 |
| 2 | 3 | 3 | 0 | 0 | 0 |
| 3 | 6 | 7 | 0 | 0 | 0 |
| 4 | 13 | 21 | 0 | 0 | 0 |
| 5 | 24 | 58 | 1 | 0 | 0 |
| 6 | 43 | 179 | 2 | 0 | 0 |
| 7 | 69 | 516 | 14 | 0 | 0 |
| 8 | 110 | 1601 | 27 | 0 | 0 |
| 9 | 163 | 4661 | 149 | 0 | 0 |
| 10 | 216 | 13370 | 300 | 271 | 0 |
| 11 | 246 | 36928 | 72 | 0 | 0 |
| 12 | 298 | 109224 | 476 | 0 | 108748 |

종료별 행동열 수 (경로 구성비는 AI 승률이 아님)

- boarded/0 → 586
- boarded/3000 → 133
- boarded/3500 → 53
- boarded/6500 → 22
- boarded/7000 → 163
- boarded/9000 → 24
- boarded/10000 → 31
- boarded/10500 → 24
- boarded/12000 → 2
- boarded/12500 → 1
- boarded/13500 → 1
- boarded/16000 → 1
- flooded/0 → 271
- missed/0 → 108748

T02 PASS | 전 상태 판정·합법 행동·다음 상태·구조·상한 및 전체 종료 분포 일치

공개 정보 (수, 칸, 소지, 남은 보물)로 구별되는 상태 1193개. 여러 경로가 합류하는 상태 1040개. 모든 전이에서 1수 증가, 폐기 복원 없음.

## F01 설계 예시

| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |
|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|
| 0 | 시작 | S | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 1 | MOVE_A | A | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 2 | TAKE_A | A | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 2500 |
| 3 | MOVE_L | L | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 0 |
| 4 | TAKE_L | L | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 5 | MOVE_J | J | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 6 | MOVE_R | R | AL | AL | 3 | 10000 | null | playing | 가능 | 10000 | 3500 |
| 7 | TAKE_R | R | ALR | ALR | 5 | 19000 | null | playing | 불가 | 0 | 10000 |
| 8 | MOVE_J | J | ALR | ALR | 5 | 19000 | null | playing | 불가 | 0 | 0 |
| 9 | MOVE_C | C | ALR | ALR | 5 | 19000 | null | playing | 불가 | 0 | 0 |
| 10 | MOVE_D | D | ALR | ALR | 5 | 19000 | null | playing | 불가 | 0 | 0 |
| 11 | MOVE_E | E | ALR | ALR | 5 | 19000 | null | playing | 불가 | 0 | 0 |
| 12 | MOVE_F | F | ALR | ALR | 5 | 19000 | 0 | missed | 불가 | 0 | 0 |

수/칸/무게/가방/판정/확정 | 기대 12/F/5/19000/missed/0 | 실제 12/F/5/19000/missed/0

## F02 설계 예시

| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |
|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|
| 0 | 시작 | S | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 1 | MOVE_A | A | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 2 | TAKE_A | A | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 2500 |
| 3 | MOVE_L | L | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 0 |
| 4 | TAKE_L | L | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 5 | MOVE_J | J | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 6 | MOVE_B | B | AL | AL | 3 | 10000 | null | playing | 가능 | 10000 | 3500 |
| 7 | MOVE_P | P | AL | AL | 3 | 10000 | 10000 | boarded | 가능 | 10000 | 0 |

수/칸/무게/가방/판정/확정 | 기대 7/P/3/10000/boarded/10000 | 실제 7/P/3/10000/boarded/10000

## F03 설계 예시

| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |
|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|
| 0 | 시작 | S | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 1 | MOVE_A | A | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 2 | TAKE_A | A | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 2500 |
| 3 | MOVE_L | L | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 0 |
| 4 | TAKE_L | L | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 5 | MOVE_J | J | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 6 | MOVE_C | C | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 7 | TAKE_C | C | ACL | ACL | 4 | 13500 | null | playing | 가능 | 13500 | 0 |
| 8 | MOVE_D | D | ACL | ACL | 4 | 13500 | null | playing | 가능 | 13500 | 0 |
| 9 | MOVE_E | E | ACL | ACL | 4 | 13500 | null | playing | 가능 | 13500 | 0 |
| 10 | MOVE_F | F | ACL | ACL | 4 | 13500 | null | playing | 가능 | 13500 | 0 |
| 11 | MOVE_P | P | ACL | ACL | 4 | 13500 | 13500 | boarded | 가능 | 13500 | 0 |

수/칸/무게/가방/판정/확정 | 기대 11/P/4/13500/boarded/13500 | 실제 11/P/4/13500/boarded/13500

## F04 설계 예시

| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |
|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|
| 0 | 시작 | S | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 1 | MOVE_A | A | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 2 | MOVE_L | L | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 3 | TAKE_L | L | L | L | 2 | 7000 | null | playing | 가능 | 16000 | 0 |
| 4 | MOVE_J | J | L | L | 2 | 7000 | null | playing | 가능 | 16000 | 0 |
| 5 | MOVE_R | R | L | L | 2 | 7000 | null | playing | 가능 | 16000 | 0 |
| 6 | TAKE_R | R | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 7 | MOVE_J | J | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 8 | MOVE_C | C | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 9 | MOVE_D | D | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 10 | MOVE_E | E | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 11 | MOVE_F | F | LR | LR | 4 | 16000 | null | playing | 가능 | 16000 | 0 |
| 12 | MOVE_P | P | LR | LR | 4 | 16000 | 16000 | boarded | 가능 | 16000 | 0 |

수/칸/무게/가방/판정/확정 | 기대 12/P/4/16000/boarded/16000 | 실제 12/P/4/16000/boarded/16000

## F05 가상 분기

| 수 | 행동 | 칸 | 소지 | 획득 이력 | 무게 | 가방 | 확정 | 판정 | 승선 가능 | V | 기회 손실 |
|---:|---|---|---|---|---:|---:|---:|---|---|---:|---:|
| 0 | 시작 | S | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 1 | MOVE_A | A | - | - | 0 | 0 | null | playing | 가능 | 16000 | 0 |
| 2 | TAKE_A | A | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 2500 |
| 3 | MOVE_L | L | A | A | 1 | 3000 | null | playing | 가능 | 13500 | 0 |
| 4 | TAKE_L | L | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 5 | MOVE_J | J | AL | AL | 3 | 10000 | null | playing | 가능 | 13500 | 0 |
| 6 | MOVE_R | R | AL | AL | 3 | 10000 | null | playing | 가능 | 10000 | 3500 |
| 7 | MOVE_J | J | AL | AL | 3 | 10000 | null | playing | 가능 | 10000 | 0 |
| 8 | MOVE_B | B | AL | AL | 3 | 10000 | null | playing | 가능 | 10000 | 0 |
| 9 | MOVE_P | P | AL | AL | 3 | 10000 | 10000 | boarded | 가능 | 10000 | 0 |

수/칸/무게/가방/판정/확정 | 기대 9/P/3/10000/boarded/10000 | 실제 9/P/3/10000/boarded/10000

T03 PASS | 빈손 J에서 왕관 경유 5수 뒤 승선 9000점. F01의 J에서 B/C/R 선택 후 V = 10000/13500/10000

T04 PASS | F01 6수까지 F05와 동일, 7수째 구조 불가. 직전 V 10000. F04는 2수째 L로 이동해 V 16000 유지.

## 경계 증인

- 9수 진입 후 10수 승선 | A + L J L J L J B P → 10수 P boarded 3000
- 9수 진입 후 10수 이탈 | A + L J L J L J B J → 10수 J playing null
- 9수 진입 후 다리 위 폐기 | A + L J L J L J B -A → 10수 B flooded 0
- 무게 4에서 일찍 버려 구조 | A L + J R + J -L B P → 10수 P boarded 9000
- 빈손 승선 | A L J B P → 5수 P boarded 0
- 12수 정시 | A L + J R + J C D E F P → 12수 P boarded 16000
- 12수 놓침 | A + L + J R + J C D E F → 12수 F missed 0
- 거부 | A → 1수 A 무게 0 | MOVE_J
- 거부 | A → 1수 A 무게 0 | TAKE_L
- 거부 | A → 1수 A 무게 0 | DROP_A
- 거부 | A + → 2수 A 무게 1 | TAKE_A
- 거부 | A + -A → 3수 A 무게 0 | TAKE_A
- 거부 | A + L + J R + J C → 9수 C 무게 5 | TAKE_C
- 거부 | A + L + J C + J → 8수 J 무게 4 | MOVE_B
- 거부 | A L J L J L J L J → 9수 J 무게 0 | MOVE_B
- 거부 | A + L + J R + -L J → 9수 J 무게 3 | MOVE_B
- 거부 | A + L + J R + J -R → 9수 J 무게 3 | MOVE_B
- 거부 | A L J B P → 5수 P 무게 0 | MOVE_F
- 거부 | A → 1수 A 무게 0 | WAIT
- 거부 | A → 1수 A 무게 0 | MOVE_L TAKE_L
- 도달 가능한 8수 J의 무게 집합 {1,2,4,5}. 인공 단위 상태는 도달 수에서 제외.

ARENA 01 자동 검산 PASS | T01~T04, V01 및 경계 증인
