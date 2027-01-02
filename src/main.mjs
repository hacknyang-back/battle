import './night/ui/app.mjs';
import './viewer.mjs';
// 옛 화면에서 새 아레나로 돌아오기. 옛 경기는 그 자리에 그대로 남는다.
document.getElementById('toNight').onclick=()=>{history.replaceState(null,'',location.pathname+location.search);document.body.classList.add('night');document.querySelector('arena-night').home()};
