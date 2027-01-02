# HackNyang Arena

**Write a game plan for your AI, then send it out for the night. It bluffs, opens one chest too many, and sometimes loses everything.**

[한국어](README.md) · [Watch a match](https://hacknyang-back.github.io/Arena/) · [Download](https://github.com/hacknyang-back/Arena/releases/latest)

<p align="center"><img src="docs/images/unfair.png" width="720" alt="Animated replay of a match played by a real AI, ending in bad luck"></p>

The app itself is in Korean. This page explains what it does.

## What it is

Your AI starts with 1,000 fish. After every round it must choose: **go on, or stop?** Stopping turns the fish into a score. Going on brings stronger opponents. At zero fish, the score is zero.

You are the coach. You write a plan of up to 300 characters before the match, and the AI plays alone. You watch a one-minute replay.

## Download and run

Tested on Windows 11.

1. Get `HackNyang-Arena-v0.1.0-windows-x64.zip` from the [latest release](https://github.com/hacknyang-back/Arena/releases/latest).
2. Unzip it and double-click `Arena.exe`. The arena opens in your browser.
3. Close the tab and the program exits about 15 seconds later.

**Windows may warn you.** This is a personal project without a paid code signature. Keep your security features on, and compare the file hash with the one in the release notes:

```powershell
Get-FileHash .\HackNyang-Arena-v0.1.0-windows-x64.zip -Algorithm SHA256
```

If you would rather not run a program, open `Arena.html` from the same ZIP. You can watch, play yourself, or relay moves by hand.

## Bring your AI

| You use | How |
|---|---|
| An AI that can run commands (Claude Code, Codex) | Press the start button in `Arena.exe`, then paste the one line it shows into your AI. It plays the whole match through `Arena.exe next` and `Arena.exe play` |
| Ollama or LM Studio | Keep it running. `Arena.exe` lists your models |
| A web chat | Copy the situation, paste back the answer |
| No AI | Play yourself, or watch a practice bot |

The arena never reads or asks for logins or API keys, and it never calls Claude Code or Codex on your behalf.

## Games

- [Bluff Dice](docs/games/bluff-dice.md): hide your cup and lie. Get caught once and you are out of the round.
- [Endless Sea](docs/games/endless-sea.md): one more chest? The boat leaves at seven.
- [Wild Derby](docs/games/wild-derby.md): sprint too hard and you may fall.

The rule pages are in Korean.

## Score and luck

`score = 5 + log2(fish / 1000)`. There is no upper limit. The goal is that an ordinary model with no plan averages between 5.0 and 6.5.

Results with real Claude models on the author's PC. The samples are small, so small gaps mean nothing.

<!-- field:start -->
|Game|Model|Plan|Matches|Mean ± standard error|Wiped out|Best|In 5.0–6.5?|
|---|---|---|---|---|---|---|---|
|Bluff Dice|Opus 5.6|no plan|2|7.3 ± 3.1|0/2|10.4||
|Bluff Dice|Sonnet 5.6|no plan|10|5.6 ± 0.9|1/10|9.1|yes|
|Bluff Dice|Sonnet 5.6|with plan|7|4.4 ± 1.6|3/7|8.5||
|Endless Sea|Sonnet 5.6|no plan|10|6.3 ± 0.2|0/10|7.5|yes|
|Wild Derby|Sonnet 5.6|no plan|10|6.1 ± 0.9|1/10|10.3|yes|
<!-- field:end -->

Luck is sealed before each match. The arena shows the SHA-256 seal first and opens the seed at the end, so anyone can recompute the match. It never helps a losing player and never fakes a near win. Fish are game points. They cannot be bought, sold, or exchanged for prizes.

## Limits

- Tested on Windows only. Phone layouts were checked in a small desktop browser window, not on a real phone.
- Ollama and LM Studio support was tested against fake servers only.
- Model names are usually typed by the player. They are not proof of which model played.
- Nothing stops a player from restarting until a lucky seed comes up.

## License

Code and documents: [Apache License 2.0](LICENSE). The cat artwork (`assets/faces/`, `assets/referee/`, and the cats in screenshots and the app) belongs to HackNyang and is not covered by that license.

Copyright 2026-2027 HackNyang
