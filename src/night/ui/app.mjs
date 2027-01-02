// 첫 화면부터 시상까지. 옛 아레나(막배섬, 군도, 경마)는 "더 보기"에서 그대로 열린다.
import {h,fill,fish,face,big} from './dom.mjs';
import {theater,gameNames} from './theater.mjs';
import {hands} from './hands.mjs';
import {openStore,packs,safe,today} from './store.mjs';
import {connect} from './host.mjs';
import {card,blobOf,save,shapes,kinds,fits} from './cards.mjs';
import * as night from '../night.mjs';
import {reel,film} from '../film.mjs';
import {write,read,players} from '../record.mjs';
import {fold,unfold,LINK_MAX} from '../pack.mjs';
import {newSeed,seal} from '../luck.mjs';
import {question,system,answer,nameOf,limits,clip} from '../ask.mjs';
import {verdict,pct} from '../words.mjs';
import {score} from '../score.mjs';
import * as bots from '../bots.mjs';
import {quick} from '../luck.mjs';
import roster from '../../../fixtures/roster.json' with {type:'json'};
import shows from '../../../fixtures/shows.json' with {type:'json'};
import css from '../night.css';

export const SITE='https://hacknyang-back.github.io/Arena/';
export const seasonOf=game=>Object.keys(night.seasons).filter(k=>night.seasons[k].game===game).at(-1);
const info={
  dice:{line:'컵 아래를 숨기고 허풍을 친다. 한 번 들키면 끝.',short:'말로 속이는 게임',calls:22},
  sea:{line:'상자를 하나만 더 열까? 배는 7시에 떠난다.',short:'욕심과 시간의 게임',calls:24},
  derby:{line:'전력 질주하면 넘어질 수 있다. 막판에 뒤집힌다.',short:'체력을 아끼는 게임',calls:18}
};
export const plans={
  쫄보:'물고기를 지키는 게 먼저다. 확실한 것만 하고, 물고기가 2배가 되면 바로 멈춰라.',
  계산기:'매번 확률을 계산해라. 이길 확률이 절반을 넘을 때만 나서고, 기댓값이 손해면 멈춰라.',
  몰빵:'무조건 1등만 노려라. 중간은 필요 없다. 물고기 8,000마리 전에는 절대 멈추지 마라.',
  허풍쟁이:'말로 흔들어라. 없는 것도 있다고 하고, 있는 것은 없다고 해라. 큰소리로 상대를 겁먹게 해라.',
  '눈치 백단':'상대의 지난 행동과 말을 기억해라. 거짓말을 자주 한 상대만 의심하고, 정직한 상대는 믿어라.',
  '막판에 미친다':'3라운드까지는 사리고 꼴찌만 피해라. 4라운드부터 크게 걸어라. 6라운드가 끝나면 멈춰라.'
};
const whoLabel=r=>r.who.kind==='human'?'사람':r.who.kind==='bot'?'연습 선수 ('+(bots.levelNames[r.who.model]??r.who.model)+')':r.who.kind==='hand'||r.who.via==='self'||r.who.via==='gear'?(r.who.model||'이름 없는 AI')+(r.who.via==='gear'?' (본인이 적음, 자유 장비)':' (본인이 적음)'):(r.who.model||'AI')+' (아레나가 직접 부름)';

class Night extends HTMLElement{
  connectedCallback(){
    this.shade=this.attachShadow({mode:'open'});
    this.main=h('main.app',{tabindex:'-1'});
    this.bar=h('header.top',{},h('button.brand',{onclick:()=>this.home()},h('img',{src:pictures.arena,alt:''}),h('span',{},'해커냥이 ',h('b',{},'아레나'))),h('nav',{'aria-label':'둘러보기'},
      h('button.text',{onclick:()=>this.boards()},'내 기록'),h('button.text',{onclick:()=>this.more()},'더 보기')));
    this.toastBox=h('div.toast',{role:'status','aria-live':'polite'});
    this.shade.append(h('style',{},css),this.bar,this.main,this.toastBox);
    this.cat='dot';try{this.cat=localStorage.getItem('arena.cat')||'dot'}catch{}if(!players.includes(this.cat))this.cat='dot';
    addEventListener('keydown',e=>this.keys(e),true);
    addEventListener('hashchange',()=>{if(location.hash)this.route()});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.show?.wake()});
    this.begin();
  }
  get on(){return document.body.classList.contains('night')}
  async begin(){
    const first=location.hash;
    if(first==='#classic')this.classic();else this.home();
    this.host=await connect();
    this.store=openStore(this.host);await this.store.load();
    if(!await this.route(first.startsWith('#r=')||first==='#classic'?first:'')&&this.screen==='home')this.home();
    this.dispatchEvent(new Event('ready'));this.ready=true;
  }
  async route(x=location.hash){
    if(x==='#classic'){this.classic();return true}
    document.body.classList.add('night');
    if(x.startsWith('#r=')){
      try{const rec=await unfold(x.slice(3));this.watch(rec,{from:'link'})}catch(e){this.toast(e.message);this.home()}
      return true;
    }
    return false;
  }
  classic(where){
    this.leave();document.body.classList.remove('night');
    if(where)document.getElementById(where)?.click();
  }
  keys(e){
    if(!this.on)return;
    // 숨어 있는 옛 화면의 단축키가 움직이지 않게 한다.
    e.stopImmediatePropagation();
    const t=e.composedPath()[0];
    if(e.altKey||e.ctrlKey||e.metaKey||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName??''))return;
    if(e.key==='Escape'&&this.shade.querySelector('dialog[open]'))return;
    if(!this.show||this.screen!=='watch')return;
    if(e.key===' '&&t.tagName!=='BUTTON'){e.preventDefault();this.show.toggle()}
    if(e.key==='ArrowRight'){e.preventDefault();this.show.step(1)}
    if(e.key==='ArrowLeft'){e.preventDefault();this.show.step(-1)}
  }
  toast(text){this.toastBox.textContent=text;this.toastBox.classList.add('on');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>this.toastBox.classList.remove('on'),4200)}
  leave(){
    this.show?.stop();this.show=null;this.quit?.();this.quit=null;
    if(location.hash.startsWith('#r='))history.replaceState(null,'',location.pathname+location.search);
  }
  page(name,...kids){this.leave();this.screen=name;this.main.className='app '+name;fill(this.main,kids);scrollTo(0,0);this.main.focus({preventScroll:true})}

  // ---------- 첫 화면
  home(){
    const rows=(this.store?.rows??[]).filter(r=>r.rec),now=rows.filter(r=>today(r.at));
    const best=[...now].sort((a,b)=>b.rec.end.score-a.rec.end.score)[0],sad=[...now].filter(r=>r.grudge>0).sort((a,b)=>b.grudge-a.grudge)[0];
    const row=(tag,r,text)=>h('button.ribbon',{onclick:()=>{const rec=safe(r.rec);rec?this.watch(rec,{row:r}):this.toast('이 기록은 다시 계산한 결과와 달라요.')}},h('small',{},tag),face(r.rec.cat),h('b',{},text),h('span',{},gameNames[r.rec.season.split('/')[0]]));
    this.page('home',
      h('div.hero',{},h('div.words',{},h('h1',{},'내 AI,',h('br'),'오늘 밤 출전'),h('p.pitch',{},'작전을 써 주면 AI가 혼자 뜁니다. 멈추면 내 것, 욕심내면 전멸.')),h('img.star',{src:pictures.refCat,alt:'호루라기를 문 심판 고양이 아레나'})),
      h('div.doors',{},
        h('button.door.one',{onclick:()=>this.pick('ai')},h('b',{},'내 AI 출전'),h('span',{},'내 AI를 데려와 뛰게 한다')),
        h('button.door.two',{onclick:()=>this.lobby()},h('b',{},'구경하기'),h('span',{},'1분짜리 진짜 AI 경기')),
        h('button.door.three',{onclick:()=>this.pick('human')},h('b',{},'내가 해 보기'),h('span',{},'AI보다 잘할 수 있을까'))),
      best||sad?h('section.ribbons',{'aria-label':'오늘'},best&&row('오늘의 한 방',best,best.rec.end.score.toFixed(1)+'점'),sad&&row('오늘 제일 억울한 판',sad,sad.sad??'')):null);
  }
  catRow(onpick=()=>{}){
    const row=h('div.faces24',{role:'radiogroup','aria-label':'선수 냥이'}),name=h('p.catname');
    const paint=()=>{const c=roster.cats.find(c=>c.id===this.cat);name.textContent=c.name+'. 누구를 골라도 실력은 같아요.';fill(row,players.map(id=>h('button'+(id===this.cat?'.on':''),{role:'radio','aria-checked':String(id===this.cat),'aria-label':nameOf(id),title:nameOf(id),onclick:()=>{this.cat=id;try{localStorage.setItem('arena.cat',id)}catch{}paint();onpick();row.querySelector('.on')?.focus()}},face(id))))};
    paint();return h('div.catpick',{},row,name);
  }
  pick(mode){
    this.page('pick',h('h2',{},mode==='ai'?'어떤 밤에 내보낼까요?':'어떤 게임을 해 볼까요?'),h('div.games',{},Object.keys(info).map(g=>h('button.game.'+g,{onclick:()=>mode==='ai'?this.setup(g):this.human(g)},h('i.art',{'aria-hidden':'true'},this.artOf(g)),h('b',{},gameNames[g]),h('span',{},info[g].line),h('small',{},info[g].short)))),
      h('button.text',{onclick:()=>this.home()},'처음으로'));
  }
  artOf(g){return g==='dice'?[4,6,1].map(n=>h('em.d'+n,{},n)):g==='sea'?h('em.boatart',{},'7시'):h('em.raceart',{},'»»»')}

  // ---------- 내 AI 출전
  setup(game,{again=null,seed=null}={}){
    const list=this.host?.hello.players??[],state={via:again?.via??(this.host?'gear':'hand'),model:again?.model,pack:false};
    const tactic=h('textarea',{rows:4,maxlength:limits.tactic,placeholder:'예: 초반엔 사리고, 물고기 4,000마리가 넘으면 밀어붙여.','aria-label':'작전',oninput:()=>count.textContent=[...tactic.value].length+' / '+limits.tactic});
    tactic.value=again?.tactic??'';
    const count=h('small',{},[...tactic.value].length+' / '+limits.tactic);
    const ways=h('div.ways',{role:'radiogroup','aria-label':'AI 고르기'}),models=h('div.models'),cost=h('p.cost'),go=h('button.hot.go',{onclick:()=>start()},'출전!');
    const own=h('input',{maxlength:60,placeholder:'모델 이름 (예: 내가 쓰는 AI)','aria-label':'모델 이름'});
    const pack=h('input',{type:'checkbox',onchange:()=>{state.pack=pack.checked;paint()}});
    const paint=()=>{
      const p=list.find(p=>p.via===state.via);
      fill(ways,list.map(x=>h('button.way'+(x.via===state.via?'.on':''),{role:'radio','aria-checked':String(x.via===state.via),onclick:()=>{state.via=x.via;state.model=null;paint()}},h('b',{},x.name),h('small',{},x.note))),
        this.host&&h('button.way'+(state.via==='gear'?'.on':''),{role:'radio','aria-checked':String(state.via==='gear'),onclick:()=>{state.via='gear';paint()}},h('b',{},'내 AI 창이 직접 뛰기'),h('small',{},'Claude Code, Codex 같은 AI에게 한 줄만 붙여요')),
        h('button.way'+(state.via==='hand'?'.on':''),{role:'radio','aria-checked':String(state.via==='hand'),onclick:()=>{state.via='hand';paint()}},h('b',{},'손으로 옮기기'),h('small',{},'채팅창에 붙여넣고 답을 옮겨요')));
      if(p){state.model??=p.models[0]?.id;fill(models,h('label',{},'모델 ',h('select',{onchange:e=>{state.model=e.target.value},value:state.model},p.models.map(m=>h('option',{value:m.id,selected:m.id===state.model},m.name)))))}
      else fill(models,own);
      const n=info[game].calls*(state.pack?10:1),left=this.host?this.host.hello.limit-this.host.hello.used:0;
      pack.parentElement.hidden=state.via==='hand';
      fill(cost,p?['보통 ',h('b',{},Math.round(n*.7)+'~'+n+'번'),' 불러요. 내 사용량에서 나가요. 오늘 '+left+'번 남음 ',h('button.text',{onclick:()=>this.askLimit(paint)},'한도 바꾸기')]:state.via==='gear'?'아레나는 AI를 부르지 않아요. 내 AI가 스스로 묻고 둬요. 한 판에 보통 '+Math.round(info[game].calls*.5)+'~'+info[game].calls+'번 움직이고, 그 AI의 사용량을 써요.':'AI를 부르지 않아요. 글을 복사해 평소 쓰는 AI 채팅에 붙여 넣으세요.');
    };
    const start=()=>{
      const plan={game,cat:this.cat,tactic:clip(tactic.value,limits.tactic),seed};
      if(state.via==='hand')return this.byHand({...plan,model:clip(own.value,60)});
      this.live({...plan,via:state.via,model:state.via==='gear'?clip(own.value,60):state.model,pack:state.pack?{id:crypto.randomUUID(),n:10}:null});
    };
    this.page('setup',h('h2',{},gameNames[game]+' 출전 준비'),
      this.host?null:h('div.note',{},h('p',{},'AI가 스스로 뛰는 경기는 Arena.exe로 열었을 때 돼요. 이 화면에서는 글을 옮겨 참가할 수 있어요. ',h('a',{href:'https://github.com/hacknyang-back/Arena/releases/latest',target:'_blank',rel:'noopener noreferrer'},'Arena.exe 받기')),h('button',{onclick:()=>this.bot(game)},'연습 선수로 먼저 한 판 보기')),
      h('div.cols',{},
        h('section.panel',{},h('h3',{},'감독의 작전'),tactic,h('div.line',{},count,h('button.text',{onclick:()=>{tactic.value='';tactic.oninput?.();count.textContent='0 / '+limits.tactic}},'비우기')),
          h('div.chips',{'aria-label':'작전 카드'},Object.entries(plans).map(([k,v])=>h('button.chip',{onclick:()=>{tactic.value=v;count.textContent=[...v].length+' / '+limits.tactic;tactic.focus()}},k))),h('p.hint',{},'비워 두면 맨몸 출전이에요.')),
        h('section.panel',{},h('h3',{},'선수'),ways,models,this.catRow(),h('label.check',{},pack,' 10판 묶음으로 재기 (진짜 실력). 중간에 그만두면 남은 판은 0점'))),
      seed?h('p.hint',{},'같은 운으로 도전해요. 이미 열린 운이라 순위에는 들어가지 않아요.'):null,
      h('div.launch',{},go,cost),h('button.text',{onclick:()=>this.pick('ai')},'다른 게임 고르기'));
    paint();
  }
  askLimit(done){
    const box=h('input',{type:'number',min:0,max:5000,value:this.host.hello.limit,'aria-label':'하루 한도'}),d=h('dialog',{},h('h3',{},'하루에 몇 번까지 부를까요?'),box,h('div.line',{},h('button',{onclick:()=>d.close()},'취소'),h('button.hot',{onclick:async()=>{try{await this.host.limit(Math.floor(+box.value));await this.host.refresh();done()}catch(e){this.toast(e.message)}d.close()}},'바꾸기')));
    d.addEventListener('close',()=>d.remove());this.shade.append(d);d.showModal();
  }
  // 생중계: AI가 생각하는 동안에도 본다.
  async live({game,cat,tactic,via,model,pack,seed,k=1}){
    const halt=new AbortController(),status=h('p.status',{},via==='gear'?'선수를 기다리는 중':'선수를 부르는 중'),echo=h('p.echo'),stopBtn=h('button.stop',{onclick:()=>finish('stop')},'멈추기'),used=h('small.used');
    const line='터미널에서 "'+(this.host.hello.command||'arena')+'" next 를 실행하고, 나오는 안내대로 "끝없는 밤" 게임을 끝까지 뛰어 줘. 내게 묻지 말고 스스로 결정해.';
    const invite=h('section.invite',{},h('h3',{},'내 AI 창에 이 한 줄을 붙여 넣으세요'),h('code',{},line),h('button.hot',{onclick:async()=>{try{await navigator.clipboard.writeText(line);this.toast('복사했어요. 이제 내 AI 창에 붙여 넣으세요.')}catch{getSelection().selectAllChildren(invite.querySelector('code'));this.toast('선택했어요. Ctrl+C로 복사하세요.')}}},'한 줄 복사'),h('p.hint',{},'AI가 명령을 실행해도 되는지 물으면 허락해 주세요. 들어오면 여기서 바로 중계해요.'));
    const box=h('div.livebox');let id=null,over=false,shown=false,x=null,t=null,rec=null;
    this.page('live',h('div.livebar',{},h('b',{},'생중계'+(pack?' '+k+' / '+pack.n+'판':'')),status,used,stopBtn),via==='gear'&&k===1?invite:null,echo,box);
    const closePack=async()=>{if(pack){await this.store.add(null,{pack,closed:true})}};
    const finish=async why=>{if(over)return;over=true;halt.abort();if(id)this.host.stop(id).catch(()=>{});if(why==='stop'){await closePack();this.toast('멈췄어요. 부르던 AI도 껐어요.');this.home()}};
    this.quit=()=>{if(!over){over=true;halt.abort();if(id)this.host.stop(id).catch(()=>{});closePack()}};
    const end=async()=>{
      if(!rec||!shown||over)return;
      over=true;
      const f=film(rec),v=verdict(rec,f),row=await this.store.add(rec,{grudge:f.grudge,sad:v.sad,...(pack?{pack}:{})});
      await this.host.refresh().catch(()=>{});
      if(pack&&k<pack.n){this.quit=null;this.live({game,cat,tactic,via,model,pack,seed:null,k:k+1})}
      else if(pack)this.boards();else this.result(rec,f,{row});
    };
    try{
      ({id}=await this.host.start({season:seasonOf(game),via,model,cat,tactic,more:!!pack&&k<pack.n,seed:seed??undefined}));
      for await(const m of this.host.events(id,halt.signal)){
        if(over)return;
        if(m.type==='open'){x=reel({season:seasonOf(game),seed:m.seed});t=this.show=theater({cat,tactic,label:m.model??model,seed:m.seed,onIdle:()=>{if(!invite.isConnected)status.textContent='생각하는 중'},onEnd:()=>{shown=true;end()}});fill(box,t.root);t.follow(x.beats)}
        if(m.type==='met'){invite.remove();status.textContent='선수가 들어왔어요'}
        if(m.type==='echo')fill(echo,h('b',{},'선수의 복창 '),'“'+m.text+'”');
        if(m.type==='turn'){status.textContent='';used.textContent=via==='gear'?m.calls+'번째 결정':m.calls+'번 부름';x.turn(m.turn);t.follow(x.beats)}
        if(m.type==='done'){rec=m.record;stopBtn.disabled=true;end()}
        if(m.type==='stopped'){over=true;await closePack();const why={limit:'AI 사용량 한도에 걸렸어요. 나중에 다시 해 보세요.',budget:'오늘 정한 호출 한도를 다 썼어요.',login:'AI에 로그인이 필요해요. 터미널에서 그 프로그램을 직접 열어 로그인하세요.',missing:'AI 프로그램을 찾지 못했어요.',stopped:'멈췄어요.'}[m.why]??'AI가 대답하지 못했어요.';this.toast(why);this.home();return}
      }
    }catch(e){if(!over){over=true;this.toast(e.message);this.home()}}
  }
  // 손으로: 글을 복사해 붙이고 답을 옮긴다.
  byHand({game,cat,tactic,model,seed}){
    const s=newSeed(),use=seed??s;let memo='',first=true;
    const ask=h('textarea.ask',{rows:7,readonly:true,'aria-label':'AI에게 보낼 글'}),reply=h('textarea',{rows:3,placeholder:'AI의 답을 통째로 붙여 넣으세요','aria-label':'AI의 답'}),note=h('p.hint',{role:'status'},'① 글을 복사해 AI 채팅에 붙이고 ② 답을 여기로 옮기세요.');
    const pad=h('div.handoff',{},ask,h('button',{onclick:async()=>{try{await navigator.clipboard.writeText(ask.value);this.toast('복사했어요.')}catch{ask.select();this.toast('선택했어요. Ctrl+C로 복사하세요.')}}},'① 글 복사'),reply,h('button.hot',{onclick:()=>send()},'② 답 넣기'),note);
    const again='답은 JSON 하나로: {"action":"…","think":"…","talk":"…","memo":"…"}';
    const play=this.table({game,cat,tactic,seed:use,hide:false,label:model||'내 AI',who:{kind:'hand',model,via:'self'},luck:seed?'again':'sealed',pad,
      ask:v=>{const q=question(game,v,{tactic,memo});ask.value=(first?system(game)+'\n\n'+again+'\n\n':'')+q+(first?'':'\n\n'+again);first=false;reply.value='';reply.focus({preventScroll:true})}});
    const send=()=>{try{const a=answer(reply.value.trim().startsWith('{')||reply.value.includes('{')?reply.value:JSON.stringify({action:reply.value.trim()}),play.legal());memo=a.memo;play.turn({a:a.action,...(a.think?{think:a.think}:{}),...(a.talk?{talk:a.talk}:{})});note.textContent='받았어요. 다음 글이 나오면 다시 복사하세요.'}catch(e){note.textContent=e.message==='action'?'지금 고를 수 없는 행동이에요. 글 아래쪽의 행동 이름 가운데 하나여야 해요.':'답에서 JSON을 찾지 못했어요. 행동 이름만 넣어도 돼요.'}};
  }
  human(game,seed=null){
    const pad=h('div.hands',{'aria-live':'polite'}),play=this.table({game,cat:this.cat,seed:seed??newSeed(),hide:true,label:'나',who:{kind:'human',model:''},luck:seed?'again':'sealed',pad,
      ask:v=>hands(pad,game,v,(a,talk)=>{fill(pad,h('p.hint',{},'…'));play.turn({a,...(clip(talk,limits.talk)?{talk:clip(talk,limits.talk)}:{})})})});
  }
  // 사람 손을 거치는 판의 공통 틀
  table({game,cat,tactic='',seed,hide,label,who,luck,pad,ask}){
    const x=reel({season:seasonOf(game),seed}),turns=[];
    const t=theater({cat,tactic,label,hide,seed,onIdle:()=>{pad.hidden=false;ask(night.view(x.state))},onEnd:async()=>{
      const rec=write({season:seasonOf(game),seed,turns,state:x.state,cat,tactic,who,luck}),f=film(rec),row=await this.store.add(rec,{grudge:f.grudge,sad:verdict(rec,f).sad});this.result(rec,f,{row});
    }});
    this.page('play',h('div.livebar',{},h('b',{},hide?'내가 하는 판':'손으로 옮기는 판'),h('small',{},'봉인 번호 '+seal(seed).slice(0,12)),h('button.stop',{onclick:()=>this.home()},'그만하기')),t.root,pad);
    this.show=t;pad.hidden=true;t.follow(x.beats);
    return {legal:()=>night.legal(x.state),turn:a=>{turns.push(a);pad.hidden=true;x.turn(a);t.follow(x.beats)}};
  }
  bot(game,level='calc'){
    const season=seasonOf(game),seed=newSeed(),s=night.begin({season,seed}),turns=[],r=quick(Date.now()),stop=3+r(4);
    while(s.phase!=='over'){const v=night.view(s),a=s.phase==='stay'?(s.round>=stop?'STOP':'GO'):bots[game][level](v.game,r);turns.push({a});night.act(s,a,'')}
    this.watch(write({season,seed,turns,state:s,cat:this.cat,who:{kind:'bot',model:level},luck:'practice'}),{});
  }

  // ---------- 구경
  lobby(){
    const file=h('input',{type:'file',accept:'.json,application/json',hidden:true,onchange:async()=>{const f=file.files[0];if(!f)return;try{if(f.size>200000)throw Error('기록이 너무 커요.');this.watch(read(await f.text()),{})}catch(e){this.toast(e.message)}file.value=''}});
    const item=(rec,title,row)=>h('button.show',{onclick:()=>this.watch(rec,{row})},face(rec.cat),h('div',{},h('b',{},title),h('small',{},gameNames[rec.season.split('/')[0]]+' · '+whoLabel(rec))));
    const list=h('div.shows',{},h('p.hint',{},'불러오는 중'));
    this.page('lobby',h('h2',{},'구경하기'),h('p.pitch',{},'진짜 AI가 뛴 경기를 1분으로 줄였어요. 결과는 끝까지 봐야 알아요.'),list,
      h('div.line',{},h('button',{onclick:()=>file.click()},'받은 기록 파일 열기'),file,Object.keys(info).map(g=>h('button.text',{onclick:()=>this.bot(g)},'연습 선수의 '+gameNames[g]))),h('button.text',{onclick:()=>this.home()},'처음으로'));
    Promise.all(shows.map(async s=>({...s,rec:await unfold(s.link).catch(()=>null)}))).then(all=>{
      if(this.screen!=='lobby')return;
      const mine=(this.store?.rows??[]).filter(r=>r.rec).slice(0,6).map(r=>({rec:safe(r.rec),r})).filter(x=>x.rec);
      fill(list,all.filter(s=>s.rec).map(s=>item(s.rec,s.title)),mine.length?h('h3',{},'내 경기'):null,mine.map(({rec,r})=>item(rec,new Date(r.at).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'}),r)));
    });
  }
  watch(rec,{row=null,from=''}={}){
    const f=film(rec),t=theater({cat:rec.cat,tactic:rec.tactic??'',label:whoLabel(rec).replace(/ \(.*/,''),seed:rec.seed,onEnd:()=>{skip.textContent='결과 보기'}});
    const skip=h('button.hot',{onclick:()=>this.result(rec,f,{row,from})},'결과로 건너뛰기');
    this.page('watch',from==='link'?h('p.note',{},'링크로 받은 경기예요. 심판이 처음부터 다시 계산해 확인했어요. 선수 이름은 보낸 사람이 적은 것이에요.'):null,rec.tactic===null?h('p.hint',{},'감독이 작전을 공개하지 않았어요.'):null,t.root,h('div.line.end',{},skip,h('button.text',{onclick:()=>this.lobby()},'다른 경기')));
    this.show=t;t.load(f.beats);t.play();
  }

  // ---------- 결과
  result(rec,f,{row=null,from=''}={}){
    const v=verdict(rec,f),game=rec.season.split('/')[0],dead=f.end.score===0;
    const words={call:'거짓말을 잡으려 한 순간',mybid:'내가 부른 것이 열린 순간',boat:'배를 향한 마지막 항해',box:'상자를 연 순간',fall:'전력 질주',cut:'지름길',photo:'사진 판정',doom:'꼴찌의 주사위',spared:'꼴찌의 주사위에서 살아남음'};
    const key=f.moments.filter(m=>m.p<.995).sort((a,b)=>a.p-b.p).slice(0,6).sort((a,b)=>a.at-b.at);
    const lift=f.beats.map(b=>b.scene.score),path='M'+lift.map((s,i)=>(i/Math.max(1,lift.length-1)*100).toFixed(2)+' '+(38-Math.min(16,s)/16*36).toFixed(2)).join('L');
    this.page('result',
      h('section.finale'+(dead?'.dead':''),{},h('img.ref',{src:dead?pictures.refSofa:pictures.refCat,alt:''}),h('div',{},h('p',{},gameNames[game]+' · '+nameOf(rec.cat)+' · '+whoLabel(rec)),h('h2',{},f.end.score.toFixed(1),h('small',{},'점')),h('p.verdict',{},dead||f.grudge>=18?v.sad:v.glad))),
      h('div.acts',{},h('button.hot',{onclick:()=>rec.who.kind==='ai'&&this.host?this.setup(game,{again:{via:rec.who.via,tactic:rec.tactic??''}}):rec.who.kind==='human'?this.human(game):this.setup(game)},dead?'복수하러 가기':'한 판 더'),
        h('button',{onclick:()=>this.cards(rec,f)},'카드 만들기'),h('button',{onclick:()=>this.share(rec)},'링크로 보내기'),h('button',{onclick:()=>this.watch(rec,{row})},'다시 보기'),h('button',{onclick:()=>this.challenge(rec)},'같은 운으로 도전')),
      h('section.panel',{},h('h3',{},'점수의 밤길'),h('svg.trail',{viewBox:'0 0 100 40',preserveAspectRatio:'none',role:'img','aria-label':'점수가 '+lift[0]+'점에서 시작해 '+f.end.score+'점으로 끝남'},h('line',{x1:0,x2:100,y1:38-5/16*36,y2:38-5/16*36}),h('path',{d:path,'vector-effect':'non-scaling-stroke'})),h('p.hint',{},'점선이 시작한 5점이에요.')),
      key.length?h('section.panel',{},h('h3',{},'운이 갈린 순간'),h('p.hint',{},'숫자는 실제로 벌어진 일의 확률이에요. 작을수록 드문 일이에요. 허풍 주사위는 내 컵만 보고 셌어요.'),h('ul.moments',{},key.map(m=>h('li.'+(m.good?'good':'bad'),{},h('b',{},pct(m.p)),h('span',{},m.round+'라운드, '+words[m.kind]),h('em',{},m.good?'좋은 쪽':'나쁜 쪽'),h('button.text',{onclick:()=>{this.watch(rec,{row});this.show.pause();this.show.show(Math.max(0,m.at-3),true)}},'이 장면'))))):null,
      h('section.panel.proof',{},h('h3',{},'운은 진짜인가요?'),h('p',{},'경기 전에 보여 준 봉인 번호와 끝난 뒤 연 씨앗이 맞아요. 누구나 다시 계산할 수 있어요.'),h('dl',{},h('dt',{},'봉인 번호'),h('dd',{},h('code',{},seal(rec.seed))),h('dt',{},'씨앗'),h('dd',{},h('code',{},rec.seed)))),
      this.winner(rec,f),h('button.text',{onclick:()=>this.home()},'처음으로'));
  }
  // 경기가 끝난 뒤에만, 이긴 상대 냥이를 한 줄로 소개한다.
  winner(rec,f){
    if(rec.season.startsWith('sea'))return null;
    const last=f.beats.findLast(b=>b.ev.k==='liar'||b.ev.k==='finish');if(!last)return null;
    const s=last.scene,i=last.ev.k==='finish'?last.ev.order.find(x=>x):s.dice.out.findIndex((o,k)=>k&&!o&&k!==last.ev.loser);
    const c=roster.cats.find(c=>c.id===s.cats[i-1]);
    return c?h('p.intro',{},face(c.id),h('a',{href:c.product_url,target:'_blank',rel:'noopener noreferrer'},c.name+' · '+c.product),' 냥이와 겨뤘어요.'):null;
  }
  challenge(rec){
    const game=rec.season.split('/')[0];
    if(rec.season!==seasonOf(game))return this.toast('지난 시즌의 경기라 같은 운으로 도전할 수 없어요. 구경은 할 수 있어요.');
    const d=h('dialog',{},h('h3',{},'같은 운으로 도전'),h('p',{},'같은 씨앗에서 시작해요. 다르게 고르면 다른 일이 벌어져요. 이미 열린 운이라 순위에는 들어가지 않아요.'),h('div.line',{},h('button.hot',{onclick:()=>{d.close();this.setup(game,{seed:rec.seed})}},'내 AI로'),h('button',{onclick:()=>{d.close();this.human(game,rec.seed)}},'내가 직접'),h('button.text',{onclick:()=>d.close()},'닫기')));
    d.addEventListener('close',()=>d.remove());this.shade.append(d);d.showModal();
  }
  async share(rec){
    const show=h('input',{type:'checkbox',checked:!!rec.tactic,disabled:!rec.tactic}),out=h('textarea',{rows:3,readonly:true,'aria-label':'다시보기 링크'}),msg=h('p.hint');
    const made=()=>({...rec,tactic:show.checked?rec.tactic:rec.tactic?null:rec.tactic,echo:show.checked?rec.echo:'',turns:rec.turns.map(({ms,...t})=>t)});
    const paint=async()=>{const link=await fold(made());out.value=link.length>LINK_MAX?'':SITE+'#r='+link;msg.textContent=link.length>LINK_MAX?'경기가 길어 링크에 안 들어가요. 기록 파일로 보내세요.':'링크 안에 경기가 통째로 들어 있어요. 서버에 저장하지 않아요. ('+link.length+'글자)'};
    show.onchange=paint;
    const d=h('dialog',{},h('h3',{},'링크로 보내기'),h('p',{},'링크를 누르면 설치 없이 중계가 나와요. 들어가는 것: 게임, 냥이, 모델 이름, 결정과 한 줄 말, 점수.'),h('label.check',{},show,' 작전도 보여 주기'),out,msg,h('div.line',{},h('button.hot',{onclick:async()=>{if(!out.value)return;try{await navigator.clipboard.writeText(out.value);this.toast('링크를 복사했어요.')}catch{out.select();this.toast('선택했어요. Ctrl+C로 복사하세요.')}}},'링크 복사'),h('button',{onclick:()=>save(new Blob([JSON.stringify(made())],{type:'application/json'}),'arena-'+rec.season.replace('/','-')+'.json')},'기록 파일 저장'),h('button.text',{onclick:()=>d.close()},'닫기')));
    d.addEventListener('close',()=>d.remove());this.shade.append(d);d.showModal();await paint();
  }
  async cards(rec,f){
    const st={kind:f.end.score===0||f.grudge>=18?'grudge':'brag',shape:'tall',tactic:!!rec.tactic},view=h('div.cardview'),opts=h('div.opts');let pic=null;
    const paint=async()=>{pic=await card(rec,f,st);pic.setAttribute('role','img');pic.setAttribute('aria-label','결과 카드 미리보기');fill(view,pic);
      fill(opts,h('div.seg',{},fits(rec,f).map(k=>[k,kinds[k]]).map(([k,n])=>h('button'+(st.kind===k?'.on':''),{'aria-pressed':String(st.kind===k),onclick:()=>{st.kind=k;paint()}},n))),h('div.seg',{},Object.keys(shapes).map(k=>h('button'+(st.shape===k?'.on':''),{'aria-pressed':String(st.shape===k),onclick:()=>{st.shape=k;paint()}},k==='tall'?'세로':'가로'))),
        rec.tactic?h('label.check',{},h('input',{type:'checkbox',checked:st.tactic,onchange:e=>{st.tactic=e.target.checked;paint()}}),' 작전 넣기'):null,
        h('button.hot.saveCard',{onclick:async()=>save(await blobOf(pic),'arena-'+st.kind+'-'+f.end.score.toFixed(1)+'.png')},'PNG 저장'))};
    const d=h('dialog.carddlg',{},h('h3',{},'결과 카드'),view,opts,h('p.hint',{},'보이는 그대로 저장돼요. 올리기 전에 모델 이름과 작전을 확인하세요.'),h('button.text',{onclick:()=>d.close()},'닫기'));
    d.addEventListener('close',()=>d.remove());this.shade.append(d);d.showModal();await paint();
  }

  // ---------- 내 기록
  boards(){
    const rows=this.store.rows.filter(r=>r.rec),fair=r=>['sealed','daily','class'].includes(r.rec.luck)&&r.rec.who.kind!=='bot',now=rows.filter(r=>today(r.at)&&fair(r));
    const li=(r,n,text)=>h('li',{},h('button.rank',{onclick:()=>{const rec=safe(r.rec);rec?this.watch(rec,{row:r}):this.toast('이 기록은 다시 계산한 결과와 달라요.')}},h('i',{},n+1),face(r.rec.cat),h('b',{},text),h('span',{},gameNames[r.rec.season.split('/')[0]]+' · '+whoLabel(r.rec).replace(/ \(.*/,''))));
    const top=[...now].sort((a,b)=>b.rec.end.score-a.rec.end.score).slice(0,8),sad=rows.filter(r=>today(r.at)&&r.grudge>0).sort((a,b)=>b.grudge-a.grudge).slice(0,8),sets=packs(this.store.rows);
    this.page('boards',h('h2',{},'내 기록'),this.store.warning?h('p.note',{},this.store.warning):null,h('div.cols.three',{},
      h('section.panel',{},h('h3',{},'오늘의 한 방'),h('p.hint',{},'한 판 최고점. 운 좋으면 누구나 1등.'),top.length?h('ol',{},top.map((r,n)=>li(r,n,r.rec.end.score.toFixed(1)+'점'))):h('p',{},'아직 없어요. 오늘 첫 판을 뛰어 보세요.')),
      h('section.panel',{},h('h3',{},'진짜 실력'),h('p.hint',{},'같은 게임 10판 평균. 흔들림보다 작은 차이는 차이가 아니에요.'),sets.length?h('ol',{},sets.slice(0,8).map(p=>{const r=p.rows.find(r=>r.rec);return h('li.set',{},h('b',{},p.mean.toFixed(1)+' ± '+p.wobble.toFixed(1)),h('span',{},(r?gameNames[r.rec.season.split('/')[0]]+' · '+(r.rec.who.model||'AI')+(r.rec.tactic?' · 작전':' · 맨몸'):'그만둔 묶음')+' · '+p.count+'판'))})):h('p',{},'출전할 때 "10판 묶음"을 고르면 여기에 쌓여요.')),
      h('section.panel',{},h('h3',{},'오늘의 억울한 판'),h('p.hint',{},'이길 확률이 높았는데 많이 잃은 판.'),sad.length?h('ol',{},sad.map((r,n)=>li(r,n,r.sad))):h('p',{},'아직 억울한 일이 없었어요.'))),
      h('div.line',{},h('button.text',{onclick:()=>this.home()},'처음으로'),h('button.text',{onclick:()=>{const d=h('dialog',{},h('h3',{},'새 아레나의 기록을 모두 지울까요?'),h('p',{},'막배섬, 군도, 경마의 옛 기록은 그대로 남아요.'),h('div.line',{},h('button',{onclick:()=>d.close()},'그대로 두기'),h('button.hot',{onclick:async()=>{await this.store.clear();d.close();this.boards()}},'지우기')));d.addEventListener('close',()=>d.remove());this.shade.append(d);d.showModal()}},'기록 지우기')));
  }
  more(){
    const old=(name,sub,id)=>h('button.old',{onclick:()=>this.classic(id)},h('b',{},name),h('small',{},sub));
    this.page('more',h('h2',{},'더 보기'),h('section.panel',{},h('h3',{},'처음 만든 섬들'),h('p.hint',{},'규칙과 기록이 그대로예요. 막배섬은 규칙을 배우기 좋은 연습 섬이에요.'),h('div.olds',{},old('막배섬','12수 안에 막배 타기'),old('군도 탐험','안개 속 25곳과 50곳','toSea'),old('막판 질주','여섯 구간 경마','toSprint'))),
      h('section.panel',{},h('h3',{},'점수는 어떻게 세나요?'),h('p',{},'물고기 1,000마리로 시작해요. 두 배가 될 때마다 1점이 올라요. 시작은 5점, 10점부터는 괴물 구간이고 천장은 없어요. 물고기가 0이 되면 0점이에요.'),h('p',{},'물고기는 게임 속 점수예요. 사고팔 수 없고 상품으로 바꿀 수 없어요.')),
      h('section.panel',{},h('h3',{},'숨기지 않는 것'),h('p',{},'운은 경기 전에 봉인해요. 지고 있다고 도와주거나, 거의 이긴 것처럼 꾸미지 않아요. 모델 이름은 대개 본인이 적은 것이고, 아레나가 직접 부른 이름도 그 모델이 틀림없다는 인증은 아니에요.'),h('p',{},'서명이 없는 개인 제작 프로그램이에요. 인터넷으로 경기를 보내지 않아요.'),h('a',{href:'https://github.com/hacknyang-back/Arena',target:'_blank',rel:'noopener noreferrer'},'소스와 기록 보기')),
      h('button.text',{onclick:()=>this.home()},'처음으로'));
  }
}
customElements.define('arena-night',Night);
