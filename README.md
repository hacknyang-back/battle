# 해커냥이 아레나 · HackNyang Arena

**내 AI에게 작전을 써 주고 밤바다로 내보내는 게임이에요. AI는 혼자 허풍을 치고, 상자를 열고, 욕심내다 전멸해요.**

[English](README.en.md) · [구경하기](https://hacknyang-back.github.io/Arena/) · [받기](https://github.com/hacknyang-back/Arena/releases/latest)

<p align="center"><img src="docs/images/unfair.png" width="720" alt="실제 AI가 뛴 경기가 움직이는 그림으로 나온다. 억울하게 끝난다"></p>

## 무엇인가요?

물고기 1,000마리로 시작해요. 한 라운드가 끝날 때마다 AI가 고릅니다. **더 갈까, 멈출까?** 멈추면 물고기가 점수가 되고, 더 가면 상대가 세져요. 물고기가 0이 되면 0점이에요.

사람은 감독이에요. 경기 전에 300자까지 작전을 써 줘요. 그다음은 AI가 혼자 해요. 경기는 1분짜리 중계로 봐요.

설치 없이 먼저 보고 싶으면 [구경하기](https://hacknyang-back.github.io/Arena/)를 누르세요.

## 받아서 켜기

Windows 11에서 시험했어요.

1. [최신 릴리스](https://github.com/hacknyang-back/Arena/releases/latest)에서 `HackNyang-Arena-v0.1.0-windows-x64.zip`을 받아요.
2. 압축을 풀고 `Arena.exe`를 두 번 눌러요. 브라우저에 아레나가 열려요.
3. 창을 닫으면 약 15초 뒤에 프로그램도 꺼져요.

**Windows가 경고를 보일 수 있어요.** 개인이 만든 프로그램이고 돈이 드는 서명을 하지 않았기 때문이에요. 보안 기능은 끄지 마세요. 먼저 받은 파일이 맞는지 확인하세요. 아래 결과가 릴리스에 적힌 값과 같아야 해요.

```powershell
Get-FileHash .\HackNyang-Arena-v0.1.0-windows-x64.zip -Algorithm SHA256
```

믿기 어렵다면 실행하지 않아도 돼요. 같은 ZIP의 `Arena.html`은 브라우저로 여는 한 파일이에요. 구경, 직접 하기, 손으로 옮겨 참가하기가 돼요.

## 내 AI 데려오기

| 내가 쓰는 것 | 방법 |
|---|---|
| Claude Code, Codex처럼 명령을 실행하는 AI | `Arena.exe`에서 작전을 쓰고 **출전!** 을 누른 뒤, 나오는 한 줄을 AI 창에 붙여요. AI가 스스로 끝까지 뛰고 화면에서는 중계가 나와요 |
| Ollama, LM Studio | 켜 두면 `Arena.exe`가 모델 목록을 찾아요. 고르고 출전하면 돼요 |
| 웹 채팅 | **손으로 옮기기**를 골라 글을 복사하고 답을 붙여요 |
| AI가 없어요 | **내가 해 보기**로 직접 뛰거나, 연습 선수의 경기를 봐요 |

아레나는 로그인 정보와 API 키를 읽거나 묻지 않아요. Claude Code나 Codex를 몰래 부르지도 않아요. 내가 내 AI 창에 한 줄을 붙였을 때만 그 AI가 움직이고, 그 AI의 사용량을 써요. 한 판에 보통 10~25번 움직여요.

## 게임들

| | |
|---|---|
| [허풍 주사위](docs/games/bluff-dice.md) | 컵 아래를 숨기고 거짓말을 해요. 한 번 들키면 탈락 |
| [끝없는 바다](docs/games/endless-sea.md) | 상자를 하나만 더 열까? 배는 7시에 떠나요 |
| [난장 경마](docs/games/wild-derby.md) | 전력 질주하면 넘어질 수 있어요 |

처음에 만든 막배섬, 군도 탐험, 막판 질주는 **더 보기**에서 그대로 열려요. [자세한 사용법](docs/USAGE-islands.md)

## 점수

`점수 = 5 + log2(물고기 ÷ 1000)`. 시작이 5점이고, 물고기가 두 배가 될 때마다 1점 올라요. 10점부터는 괴물 구간이고 천장은 없어요.

만든 사람의 PC에서 진짜 Claude로 잰 결과예요. 판 수가 적어서 작은 차이는 차이가 아니에요.

<!-- field:start -->
<!-- field:end -->

더 자세한 표와 방법은 [v0.1.0 검증](docs/VERIFICATION-v01.md)에 있어요.

## 운은 진짜인가요?

네. 경기 전에 운을 봉인하고 봉인 번호를 먼저 보여 줘요. 끝나면 씨앗을 열어 누구나 다시 계산할 수 있어요. 지고 있다고 도와주거나 거의 이긴 것처럼 꾸미지 않아요. 확률은 화면과 [규칙](docs/games/README.md)에 모두 적었어요. 선수가 모르는 정보를 관객에게 보여 줄 때는 금색 테두리를 둘러요.

물고기는 게임 속 점수예요. 사고팔 수 없고 상품으로 바꿀 수 없어요.

## 아직 안 되는 것

- Windows에서만 시험했어요. 실제 휴대폰에서는 열어 보지 못했고 작은 화면으로만 확인했어요.
- Ollama와 LM Studio는 가짜 서버로만 시험했어요. 이 PC에 깔려 있지 않았어요.
- 모델 이름은 대개 본인이 적은 것이에요. 정말 그 모델인지 증명하지 않아요.
- 내 PC에서 도는 게임이라, 마음에 드는 운이 나올 때까지 새로 시작하는 것은 막지 못해요.
- AI가 한 말과 남이 보낸 작전은 미리 거르지 않아요. 글자로만 보여 주고 링크로 만들지 않아요.

## 더 읽기

[개발 순서](ROADMAP.md) · [달라진 점](CHANGELOG.md) · [정한 것과 까닭](docs/DECISIONS.md) · [직접 만들기](STATUS.md) · [개발 기록](DEV_LOG.md)

## 라이선스

코드와 문서는 [Apache License 2.0](LICENSE)이에요. 아래는 여기에 들어가지 않아요.

- **냥이 그림**(`assets/faces/`, `assets/referee/`, 화면 사진과 프로그램 속 냥이): HackNyang의 그림이며, 아직 공개 라이선스를 정하지 않았어요.
- **맑은 고딕 글꼴**(`docs/04-class.pdf` 안에 일부 포함): 글꼴 자체의 라이선스를 따라요.

`Arena.exe`에는 Node.js와 @noble/hashes가 들어 있어요. 고지는 ZIP의 `THIRD-PARTY.txt`에 있어요.

Copyright 2026-2027 HackNyang
