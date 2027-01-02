# 지금 상태

v0.1.0부터 첫 화면은 [README](README.md)에 설명한 새 아레나예요.

처음 만든 세 게임의 자세한 사용법은 [docs/USAGE-islands.md](docs/USAGE-islands.md)로 옮겼어요. 내용은 그대로예요.

## 집에서 이어서 개발하기

Git, Node.js 26, Chrome이 필요해요. PowerShell에서 실행하세요.

```powershell
git clone https://github.com/hacknyang-back/Arena.git
Set-Location .\Arena
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run build:exe
npm.cmd run test:night
npm.cmd test
```

`build:exe`는 `dist\Arena.html`과 `dist\app\Arena.exe`를 만들어요. `test:night`는 새 게임, `test`는 처음 세 게임의 시험이에요.
