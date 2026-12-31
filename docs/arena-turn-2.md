# arena-turn/2 · 안개 속 한 행동

[요청 원본](../evidence/G01-archipelago/turn.json)과 [그 요청에 맞는 답](../evidence/G01-archipelago/reply.json)은 25곳 연습판의 첫 결정이다. 막배섬은 계속 [arena-turn/1](arena-turn-1.md)을 쓴다. 개인 복구 파일은 세계 조건을 포함하므로 참가자에게 보내지 않는다.

1. **군도 탐험 → 섬 선택 → 내 AI**에서 모델과 강도를 기록한다. 채팅에 관찰을 복사한다. 외부 도구 없이 legal 중 ID 하나만 요청한다.
2. **답 확인**에서 효과와 시간을 보고 **확정**한다. 단순 ID는 현재 화면에 묶이므로 다른 판에서 가져왔는지 확인할 수 없다. **참가용 JSON 교환**을 쓰면 결정도 확인한다.
3. 잘못된 답을 받으면 같은 결정에서 수정 요청을 한 번 복사할 수 있다. 두 번 실패하면 중단하거나 직접 한 수를 고른다. 한 번이라도 사람이 선택하면 판 전체에 개입 표시가 붙는다. 사용자 신고와 행동 재현 확인은 별개다.
4. **일지 · 복구**는 같은 브라우저의 개인용 기록이다. 미완료 우선 최대 20판이다. 복구 파일은 UTF-8 단일 정규 JSON 64 KiB까지, 키 순서와 공백을 포함해 앱이 출력한 형태로 읽는다. 버전과 매 결정의 시각, 상태 및 점수를 재검산한다. 자동 동기화나 신원 인증은 없다.

## 요청과 응답

UTF-8 한 줄에 JSON 한 개. 한 번에 한 경기, 승인 대기 결정 하나. 요청은 16,384바이트, 응답은 2,048바이트 이내다. 줄 구분자는 내용에 포함하지 않는다. 공통 입력은 다음과 같다.

|필드|의미|
|---|---|
|protocol, game, profile, observation_version|arena-turn/2, archipelago/1 또는 fork-test/1, 25·50 또는 8, fog/1|
|run_id, decision_id|UUID v4와 d01부터 순차 증가하는 결정 번호. 승인 뒤에만 변경|
|objective, rules|목표, 시간 한도, 구역 수, 종류별 이름·무게·가치, 승선과 날씨 규칙|
|t, left, at, capacity, bag, weight, unbanked|현재 시간, 남은 시간, 지점, 한도, 소지 ID, 총무게, 미확정 가방 점수|
|ports|항구별 at·zone·name·due. 완료 시각이 due 이하면 승선|
|known_nodes, known_edges|별칭, 구역, 보물 확인과 정찰 여부. 양 끝 a·b, 원래 비용 base, 현재 cost, 무게 cap, 안전 safe, 폐쇄 closed|
|known_items|id, at, name, weight, value, status. here는 지점에 남음, bag은 소지, lost는 영구 소실|
|observed_events, forecasts|공개 방송과 유효 예보. mid는 이동 중 발생, road는 미발견 시 null. outcome은 확인 전 null|
|actions_so_far, legal|승인 이력, 현재 선택 가능한 id·cost·cap. 한 번에 하나만 사용|

MOVE_Nxx, TAKE_Ixx, DROP_Ixx, WAIT, SCOUT, BOARD를 쓴다. 갈라진 물길은 글자 지점, 원위치 보물, BOARD_P 또는 BOARD_Q를 사용한다. 행동 목록은 매번 새로 받는다. 응답은 protocol, run_id, decision_id, action의 ASCII 문자열 네 필드를 한 번씩만 적는다. 중복, 추가 키, 이스케이프, 제어 문자, 중첩, 다른 결정과 불법 행동은 거부한다. ID는 인증 수단이 아니다. 앱의 현재 연결에서만 승인하고 같은 응답 재전송은 기존 영수증으로 확인한다.

**독립 프로그램**은 node examples/sea-participant.mjs로 실행한다. 정규 군도 두 크기에서 안전 길을 따라가며 보이는 보물을 줍는다. --wait는 배를 놓치는 시험용이다. 표준 출력은 응답 전용이다. node tests/sea-relay.mjs로 한 행동씩 주고받는 전체 시험을 한다. 예제는 실제 모델을 호출하지 않는다. 제삼자 서비스의 보관·요금 정책은 사용자가 확인해야 한다.
