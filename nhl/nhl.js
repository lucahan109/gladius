// NHL 스타일 화면. index.html의 본 스크립트 다음에 불러와 선수·통계 화면을 그리는 함수만 갈아 끼운다.
// 기록 계산은 모두 원래 함수(statsOf, badgeStates, lvOf …)를 그대로 쓴다.
(function(){
const PREVIEW=document.documentElement.hasAttribute('data-nhl-preview');
document.documentElement.classList.add('nhl');

// ── 미리보기에서는 저장을 막는다 (회원 데이터가 바뀌지 않도록) ──
function toast(t){let e=document.getElementById('nh-toast');if(!e){e=document.createElement('div');e.id='nh-toast';e.setAttribute('role','status');document.body.appendChild(e);}e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200);}
if(PREVIEW){
  let blockedAt=0;const stop=()=>{blockedAt=Date.now();toast('미리보기라서 저장되지 않아요');return Promise.reject(new Error('preview'));};
  ['_addDoc','_updateDoc','_deleteDoc','_runTx','_authCreate'].forEach(k=>Object.defineProperty(window,k,{configurable:false,get:()=>stop,set(){}}));
  const al=window.alert.bind(window);window.alert=m=>{if(Date.now()-blockedAt>1500)al(m);};
  window.addEventListener('unhandledrejection',e=>{if(e.reason&&e.reason.message==='preview')e.preventDefault();});
  visitMark=()=>{};
  const b=document.createElement('div');b.id='nh-pv';b.textContent='새 디자인 미리보기 · 여기서는 저장되지 않아요';document.body.prepend(b);
}

// ── 공통 ──
const P={F:'F',D:'D',G:'G'},ROLE={Captain:'주장','Vice Captain':'부주장',Coach:'코치',Manager:'매니저'};
const pl=id=>players.find(p=>p.id===id);
const lvl=pid=>curSeasonId?lvOf(xpOf(pid,games).total):{lv:0,star:0,into:0,step:0,left:0,tier:'rookie'};
function dark(hex){ // 흰 글씨가 잘 보이도록 팀 색을 어둡게
  const m=/^#?([0-9a-f]{6})$/i.exec(hex||'');if(!m)return'#59636D';
  let c=[0,2,4].map(i=>parseInt(m[1].substr(i,2),16));
  const lum=a=>{const[r,g,b]=a.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4;});return .2126*r+.7152*g+.0722*b;};
  for(let i=0;i<30&&1.05/(lum(c)+.05)<6;i++)c=c.map(v=>v*.95);
  return`rgb(${c.map(Math.round).join(',')})`;
}
const tcol=pid=>{const t=getPlayerTeam(pid);return dark(t&&t.color);};
const raw=pid=>{const t=getPlayerTeam(pid);return t?t.color:'#8A939B';};
const metaOf=(p,sep=' • ')=>[ROLE[p.role],P[p.pos]||p.pos,p.ptype].filter(Boolean).join(sep);
const earned=pid=>curSeasonId?badgeStates(pid,games).filter(s=>s.earned):[];
const best=sts=>[...sts].sort((a,b)=>(b.b.cat==='title')-(a.b.cat==='title')||b.tier-a.tier||(b.b.cat==='shot')-(a.b.cat==='shot'));
const lite=(st,size)=>badgeDraw(st,{size}).replace(' filter="url(#bd-sticker)"',''); // 작은 배지는 그림자 효과를 빼 스크롤을 가볍게
const LOGO='<img class="nh-hero-logo" src="logo.svg" alt=""/>';
const FRAME={gold:'#E0A92B',silver:'#B9C2CA',bronze:'#C9712E',plain:'#2A3038'};

function heroHtml(pid,o={}){
  const p=pl(pid);if(!p)return'';
  const L=lvl(pid),sts=earned(pid),top=best(sts).slice(0,3),its=cardItemsOf(pid),t=getPlayerTeam(pid),n=String(p.name).length,ttl=titleOf(pid);
  const pct=L.step?Math.round(L.into/L.step*100):100;
  return`<div class="nh-hero${its.length?' items':''}" style="--tc:${tcol(pid)};--fr:${FRAME[cardTier(cardBadgeCount(sts))]}">${LOGO}
    ${curSeasonId?`<div class="nh-av">${avM(pid,L.lv,`onclick="this.classList.add('jump')" onanimationend="if(event.animationName==='avjump')this.classList.remove('jump')"`)}</div>`:''}
    <div class="nh-l">${ttl?`<div class="nh-title">${esc(ttl)}</div>`:''}
      <div class="nh-no">${esc(p.number)}</div>
      <div class="nh-name${n>12?' s':n>8?' m':''}">${esc(p.name)}</div>
      <div class="nh-meta">${esc(metaOf(p))}</div><div class="nh-meta" style="margin-top:2px">${esc(t?t.name:'팀 미배정')}</div>
      <div class="nh-top3">${top.length?top.map(s=>`<button type="button" onclick="openBadge('${s.b.id}','${pid}')" aria-label="${esc(s.b.name)} 배지">${badgeDraw(s,{size:55})}</button>`).join(''):'<span class="nh-nobd">첫 배지 도전 중</span>'}</div>
      ${its.length?`<div class="nh-its">${its.map(k=>itemImg(k)).join('')}</div>`:''}
      ${curSeasonId?`<div class="nh-lv"><div><b>Lv.${L.lv}${L.star?` ★${L.star}`:''}</b><span>${L.left} XP 남음</span></div><div class="nh-bar"><i style="width:${pct}%"></i></div></div>`:''}
    </div></div>`;
}

// ── 기록 순위 ── 같은 기록은 공동 순위
function rankIn(vals,v,low){const n=vals.filter(x=>low?x<v:x>v).length+1,tie=vals.filter(x=>x===v).length>1;return{n,tie,txt:(tie?'공동 ':'')+n};}
function statRows(){return players.map(p=>{const s=statsOf(p.id,games);return{p,...s};});}
// 네 칸 기록: [이름, 값, 순위 글자, 1위인지] — 화면과 저장용 그림이 같이 쓴다
function statCells(pid){
  const all=statRows(),me=all.find(x=>x.p.id===pid),gk=me.gaGames>0,played=playedGames().length;
  const rk=(k,low)=>{const vs=all.filter(x=>low?x.gaGames>0:x[k]>0).map(x=>low?x.ga/x.gaGames:x[k]),v=low?me.ga/me.gaGames:me[k];if(!low&&!v)return['',false];const r=rankIn(vs,v,low);return[r.txt+'위',r.n===1];};
  const gp=['경기',me.gp,me.gp&&me.gp>=played?'개근':'',false];
  return{me,gk,cells:gk?[gp,['실점',me.ga,'',false],['평균',(me.ga/me.gaGames).toFixed(1),...rk('ga',true)],['무실점',me.so,'',false]]
    :[gp,['골',me.total,...rk('total')],['어시',me.a,...rk('a')],['포인트',me.pts,...rk('pts')]]};
}
function statsCard(pid){
  const{me,gk,cells}=statCells(pid);
  const ex=[gk&&me.pts?`골 ${me.total} · 어시 ${me.a}`:'',me.pkg?`PK 골 ${me.pkg}`:'',me.pim?`반칙 ${me.pim}`:'',(n=>n>=2?`${n}경기 연속 출석`:'')(streakOf(pid,games).cur)].filter(Boolean).join(' · ');
  return`<section class="nh-card"><div class="nh-season">${esc(seasons.find(s=>s.id===curSeasonId)?.name||'이번 시즌')}</div><div class="nh-st">${cells.map(([k,v,c,f])=>`<div><span>${k}</span><b>${v}</b>${c?`<em class="${f?'first':''}">${c}</em>`:''}</div>`).join('')}</div>${ex?`<div class="nh-extra">${ex}</div>`:''}</section>`;
}
// 저장 · 공유용 카드 그림 1080×1440 (화면의 선수 카드와 같은 모양)
drawPlayerCard=async function(pid,noSvg){
  await cvFonts();
  const p=pl(pid);if(!p)return null;
  const t=getPlayerTeam(pid),sts=earned(pid),L=lvl(pid),W=1080,H=1440,F=24,[c,ctx]=cvNew(W,H),tier=cardTier(cardBadgeCount(sts)),m=tier==='plain'?['#2A3038','#4A535D']:CV_METAL[tier];
  const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,m[0]);g.addColorStop(.5,m[1]);g.addColorStop(1,m[0]);ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
  ctx.save();ctx.beginPath();ctx.rect(F,F,W-F*2,H-F*2);ctx.clip();
  ctx.fillStyle=tcol(pid);ctx.fillRect(0,0,W,H);cvLogo(ctx,330,-10,960,'#fff',.1);
  if(curSeasonId)try{const av=await cvImg(avSrc(pid,L.lv));ctx.drawImage(av,462,96,596,834);}catch(e){}
  const X=70;let y=92;
  const ttl=titleOf(pid);
  if(ttl){ctx.font=`800 36px ${F_TXT}`;const w=ctx.measureText(ttl).width+44;cvRR(ctx,X,64,w,62,10);ctx.fillStyle='#fff';ctx.fill();cvText(ctx,ttl,X+w/2,107,{font:`800 36px ${F_TXT}`,align:'center',fill:CV.ink});y=138;}
  cvText(ctx,String(p.number),X-6,y+206,{font:`italic 800 280px ${F_DISP}`,fill:'#fff'});
  const ns=cvFit(ctx,p.name,470,88,`800 $px ${F_TXT}`);
  cvText(ctx,p.name,X,y+312,{font:`800 ${ns}px ${F_TXT}`,fill:'#fff'});
  cvText(ctx,metaOf(p),X,y+376,{font:`700 40px ${F_TXT}`,fill:'#fff'});
  cvText(ctx,t?t.name:'팀 미배정',X,y+430,{font:`700 40px ${F_TXT}`,fill:'#fff'});
  const top=best(sts).slice(0,3);
  for(let i=0;i<top.length;i++)await cvBadge(ctx,top[i],X-8+i*150,y+462,146,noSvg);
  if(!top.length)cvText(ctx,'첫 배지 도전 중',X,y+540,{font:`700 40px ${F_TXT}`,fill:'#fff'});
  if(curSeasonId){
    cvText(ctx,`Lv.${L.lv}${L.star?` ★${L.star}`:''}`,X,868,{font:`700 78px ${F_DISP}`,fill:'#fff'});
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(X,890,410,16);ctx.fillStyle='#fff';ctx.fillRect(X,890,410*(L.step?L.into/L.step:1),16);
  }
  // 기록 네 칸
  ctx.fillStyle='#fff';ctx.fillRect(0,936,W,290);
  const cw=(W-F*2)/4;
  statCells(pid).cells.forEach(([k,v,r,first],i)=>{
    const cx=F+cw*(i+.5);
    cvText(ctx,k,cx,994,{font:`700 36px ${F_TXT}`,align:'center',fill:'#565F68'});
    cvText(ctx,String(v),cx,1124,{font:`700 146px ${F_DISP}`,align:'center',fill:CV.ink});
    if(r){ctx.font=`800 34px ${F_TXT}`;const w=ctx.measureText(r).width+30;cvRR(ctx,cx-w/2,1148,w,52,8);if(first){ctx.fillStyle='#B5121B';ctx.fill();}else{ctx.lineWidth=3;ctx.strokeStyle='#9AA3AB';ctx.stroke();}cvText(ctx,r,cx,1187,{font:`800 34px ${F_TXT}`,align:'center',fill:first?'#fff':CV.ink});}
  });
  // 아래 띠
  ctx.fillStyle='#000';ctx.fillRect(0,1226,W,H);
  cvLogo(ctx,X,1262,108,'#E60012',1);
  cvText(ctx,'GLADIUS',X+128,1334,{font:`italic 800 88px ${F_DISP}`,fill:'#fff'});
  cvText(ctx,'ICE HOCKEY CLUB · SINCE 2005',X+130,1374,{font:`600 30px ${F_DISP}`,fill:'#C9CED3'});
  const its=cardItemsOf(pid);
  for(let i=0;i<its.length;i++)try{const im=await cvImg(`items/${its[i]}.png`);ctx.drawImage(im,W-X-104*(its.length-i),1244,96,96);}catch(e){}
  if(!its.length)cvText(ctx,`배지 ${sts.length}`,W-X,1322,{font:`800 46px ${F_TXT}`,align:'right',fill:'#fff'});
  const sn=seasons.find(x=>x.id===curSeasonId)?.name||'';
  if(sn)cvText(ctx,(its.length?`배지 ${sts.length} · `:'')+sn,W-X,1376,{font:`700 32px ${F_TXT}`,align:'right',fill:'#C9CED3'});
  ctx.restore();
  return c;
};
function gearCard(pid){
  const L=lvl(pid),gk=isGoalie(pid),k=gk?'G':'S',base=GEAR[k],lv=L.lv;
  let list=base,on=Math.min(lv,10),cls='',name='장비',max=10;
  if(lv>10){list=TIER_GEAR[k];cls=lv<=17?'silver':'gold';on=Math.min(lv<=17?lv-10:lv-17,7);name=lv<=17?'실버 장비':'골드 장비';max=7;}
  return`<section class="nh-card"><div class="nh-ch"><h3>${name} ${on}/${max}</h3>${lv<24?`<span>다음 <b>${gearName(pid,lv+1)}</b></span>`:'<span>모두 모았어요</span>'}</div>
    <div class="nh-gear${gk?' gk':''}">${list.map((g,i)=>`<div class="nh-g ${i<on?'on '+cls:i===on?'next':''}" style="--x:${(base.indexOf(g)/9*100).toFixed(2)}%"><i></i><span>${g}</span></div>`).join('')}</div></section>`;
}
function badgeCard(pid){
  const sts=best(earned(pid)),nb=nextBadgesHtml(pid);
  return`<section class="nh-card"><div class="nh-ch"><h3>배지 ${sts.length}</h3><button type="button" onclick="bdWho='${pid}';switchTab('badges')">전체 보기 ›</button></div>
    ${sts.length?`<div class="nh-bds">${sts.map(s=>`<button type="button" onclick="openBadge('${s.b.id}','${pid}')">${lite(s,62)}<span>${esc(s.b.name)}</span></button>`).join('')}</div>`:'<div class="empty" style="padding:8px">아직 딴 배지가 없어요</div>'}</section>${nb?`<section class="nh-card">${nb}</section>`:''}`;
}
function itemCard(pid){
  const own=itemsOf(pid),x=xpOf(pid,games),prog={watch:[x.nRsvp,8],orb:[x.nBest,3],tactics:[x.nMis,5]};
  const show=[...ITEM_RANK.filter(k=>own.includes(k)),...['watch','orb','tactics','patch','ring'].filter(k=>!own.includes(k))].slice(0,Math.max(3,Math.ceil(own.length/3)*3));
  return`<section class="nh-card"><div class="nh-ch"><h3>특별 아이템 ${own.length}/${ITEMS.length}</h3></div><div class="nh-it">${show.map(k=>{const it=ITEMS.find(i=>i.k===k),has=own.includes(k),pr=prog[k];return`<div class="${has?'':'off'}">${itemImg(k)}<b>${it.n}</b><span>${it.how}${!has&&pr?`<br>지금 ${Math.min(pr[0],pr[1])}/${pr[1]}`:''}</span></div>`;}).join('')}</div></section>`;
}
let logAll=false;
function logCard(pid){
  const t=getPlayerTeam(pid),gk=statsOf(pid,games).gaGames>0;
  const gs=games.filter(g=>!g.sched&&attended(g,pid)).sort((a,b)=>gStart(b)-gStart(a));if(!gs.length)return'';
  const list=logAll?gs:gs.slice(0,5);let w=0,d=0,l=0,A=0,B=0,C=0,gaN=0;
  const rows=list.map(g=>{
    const r=(g.records||[]).find(x=>x.playerId===pid)||{},go=(r.goals||0)+(r.pkgoals||0),as=r.assists||0;
    const mine=t&&(g.teamAId===t.id?[g.scoreA,g.scoreB]:g.teamBId===t.id?[g.scoreB,g.scoreA]:null);let res='';
    if(mine){if(mine[0]>mine[1]){res='<b class="win">승</b> ';w++;}else if(mine[0]<mine[1]){res='<b>패</b> ';l++;}else{res='<b>무</b> ';d++;}}
    A+=go;B+=as;if(r.ga!=null){C+=r.ga;gaN++;}
    const[,m,day]=g.date.split('-'),dow='일월화수목금토'[new Date(g.date+'T00:00:00').getDay()];
    return`<tr><th scope="row">${+m}.${+day} ${dow}</th><td>${res}${mine?mine.join(':'):`${g.scoreA}:${g.scoreB}`}</td>${gk?`<td>${r.ga!=null?r.ga:'-'}</td>`:''}<td>${go}</td><td>${as}</td><td>${go+as}</td></tr>`;
  }).join('');
  return`<section class="nh-card" style="padding-bottom:4px"><div class="nh-ch" style="margin-bottom:6px"><h3>${logAll?`전체 ${gs.length}경기`:`최근 ${list.length}경기`}</h3></div><table class="nh-t"><thead><tr><th scope="col" style="width:25%">날짜</th><th scope="col" style="width:27%">결과</th>${gk?'<th scope="col">실점</th>':''}<th scope="col">골</th><th scope="col">어시</th><th scope="col">P</th></tr></thead><tbody>${rows}</tbody><tfoot><tr><th scope="row">합계</th><td>${t?`${w}승 ${d}무 ${l}패`:''}</td>${gk?`<td>${gaN?C:'-'}</td>`:''}<td>${A}</td><td>${B}</td><td>${A+B}</td></tr></tfoot></table>${gs.length>5?`<button type="button" class="nh-more" onclick="nhLogAll()">${logAll?'최근 5경기만 보기':`전체 ${gs.length}경기 보기`}</button>`:''}</section>`;
}

// ── 선수 페이지 ──
let cur=null;
const page=document.createElement('div');page.id='nh-page';page.setAttribute('role','dialog');page.setAttribute('aria-label','선수 페이지');document.body.appendChild(page);
function drawPage(){
  if(!cur)return;if(!pl(cur)){close();return;}
  const y=page.scrollTop,rel=relationsHtml(cur);
  page.innerHTML=`<div class="nh-in"><div class="nh-head"><button type="button" onclick="nhBack()" aria-label="뒤로"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><div><img src="logo.svg" alt=""/>GLADIUS</div><button type="button" onclick="sharePlayerCard('${cur}')" aria-label="카드 저장 · 공유"><svg viewBox="0 0 24 24"><path d="M12 15V3M7.5 7.5L12 3l4.5 4.5M5 13v7h14v-7"/></svg></button></div>
    ${heroHtml(cur)}<div class="nh-body">${statsCard(cur)}${curSeasonId?gearCard(cur)+badgeCard(cur)+itemCard(cur):''}${logCard(cur)}${rel?`<section class="nh-card">${rel}</section>`:''}
    <div class="p-actions"><button class="btn admin-only" onclick="openEditPlayerModal('${cur}')">정보 수정</button><button class="btn btn-danger admin-only" onclick="removePlayer('${cur}')">선수 삭제</button></div></div></div>`;
  page.scrollTop=y;
}
function open(pid){
  if(!pl(pid))return;const was=cur;cur=pid;logAll=false;page.classList.add('open');document.body.style.overflow='hidden';drawPage();page.scrollTop=0;
  if(!was)history.pushState({nh:1},'');
}
function close(){cur=null;page.classList.remove('open');page.innerHTML='';document.body.style.overflow='';}
window.addEventListener('popstate',()=>{if(cur)close();});
window.nhOpen=open;
window.nhBack=()=>{if(history.state&&history.state.nh)history.back();else close();};
window.nhLogAll=()=>{logAll=!logAll;drawPage();};

// ── 선수 명단 ──
togglePlayerExpand=open;meJump=open;
pcardFill=(pid,elId)=>{const el=document.getElementById(elId||'pcard-'+pid);if(!el)return;const k=pcardKey(pid)+lvl(pid).into;if(el.dataset.k===k&&el.querySelector('.nh-hero'))return;el.dataset.k=k;el.classList.add('nh');el.innerHTML=heroHtml(pid);};
renderPlayers=function(){
  renderMeBox();renderPwStat();renderPFilter();
  const el=document.getElementById('player-list');if(!el)return;
  const q=(document.getElementById('search-p')?.value||'').toLowerCase(),f=q?'all':(pFilter||pFilterDefault());
  const list=players.filter(p=>{if(!p.name.toLowerCase().includes(q))return false;if(f==='all')return true;const t=getPlayerTeam(p.id);return f==='free'?!t:!!t&&t.id===f;})
    .sort((a,b)=>(ROLE_ORDER[a.role||'Player']??4)-(ROLE_ORDER[b.role||'Player']??4)||(parseInt(a.number)||999)-(parseInt(b.number)||999));
  el.innerHTML=!list.length?'<div class="empty">등록된 선수가 없습니다</div>':list.map(p=>{
    const lv=lvl(p.id).lv,sts=earned(p.id);
    return`<button type="button" class="nh-p" id="prow-${p.id}" style="--tc:${tcol(p.id)}" onclick="nhOpen('${p.id}')"><img src="${avSrc(p.id,lv)}" alt="" loading="lazy" decoding="async"/><span class="m"><span class="a"><span class="n">${esc(p.number)}</span><span class="w">${esc(p.name)}</span></span><span class="s2"><span class="s">Lv.${lv} • ${esc(metaOf(p))}</span><span class="b">${sts.length?best(sts).slice(0,3).map(s=>lite(s,34)).join('')+`<em>${sts.length}</em>`:'첫 배지 도전 중'}</span></span></span></button>`;
  }).join('');
  drawPage();
};

// ── 통계 순위 ──
const CAT={g:['골','득점'],a:['어시','어시스트'],p:['포인트','포인트'],mvp:['MVP','시즌 MVP'],pw:['파워','파워 랭킹'],gp:['출석','출석'],gk:['골리','골리'],pim:['반칙','반칙']};
let cat='g',full=false;
window.nhCat=c=>{cat=c;full=false;drawLead();};
window.nhFull=()=>{full=!full;drawLead();};
function leaders(){
  const S=statRows().map(x=>({...x,mvp:games.filter(g=>{const v=Object.values(g.mvpVotes||{}),n=(g.mvpVotes||{})[x.p.id]||0;return n>0&&n===Math.max(...v);}).length})),num=p=>parseInt(p.number)||999;
  if(cat==='pw')return powerRanking().map(r=>({p:r.p,v:r.score,n:r.rank,move:r.move})).map((r,i,a)=>({...r,tie:a.filter(x=>x.n===r.n).length>1}));
  const key={g:'total',a:'a',p:'pts',mvp:'mvp',gp:'gp',pim:'pim'}[cat],low=cat==='gk';
  const rs=S.filter(x=>low?x.gaGames>0:x[key]>0).map(x=>({...x,v:low?x.ga/x.gaGames:x[key]}));
  const vs=rs.map(x=>x.v);
  // 같은 순위 안에서는 포인트가 많고 경기 수가 적은 선수가 먼저
  return rs.map(x=>({...x,...rankIn(vs,x.v,low)})).sort((a,b)=>a.n-b.n||b.pts-a.pts||a.gp-b.gp||num(a.p)-num(b.p));
}
function drawLead(){
  const box=document.getElementById('nh-lead');if(!box)return;
  const rs=leaders(),[h,...rest]=rs,unit={g:'골',a:'어시',p:'포인트',mvp:'회',pw:'점',gp:'경기',gk:'평균 실점',pim:'반칙'}[cat];
  const val=r=>cat==='gk'?r.v.toFixed(1):r.v;
  const sub=r=>cat==='g'&&r.pkg?`<small>PK ${r.pkg}</small>`:cat==='gk'?`<small>${r.gaGames}경기 ${r.ga}실점</small>`:cat==='pw'?(r.move===null?'<small>NEW</small>':r.move>0?`<small class="up">▲${r.move}</small>`:r.move<0?`<small class="down">▼${-r.move}</small>`:''):'';
  const N=8,list=full?rest:rest.slice(0,N-1),tab=box.querySelector('.nh-tabs')?.scrollLeft||0;
  box.innerHTML=`<h2>순위</h2><div class="nh-tabs">${Object.entries(CAT).map(([k,c])=>`<button type="button" class="${k===cat?'on':''}" aria-pressed="${k===cat}" onclick="nhCat('${k}')">${c[0]}</button>`).join('')}</div>
    ${cat==='pw'?`<div class="nh-rule">${POWER_RULE}</div>`:''}
    ${!h?`<div class="empty">${cat==='gk'?'골리가 내 기록 입력에서 실점을 넣으면 여기에 나와요':'아직 기록이 없어요'}</div>`:`<button type="button" class="nh-first" style="--tc:${tcol(h.p.id)}" onclick="nhOpen('${h.p.id}')">${LOGO}<img class="ava" src="${avSrc(h.p.id,lvl(h.p.id).lv)}" alt="${esc(h.p.name)} 캐릭터" width="400" height="560"/>
      <span class="in"><span class="tag">${CAT[cat][1]} ${h.tie?'공동 ':''}1위</span><span class="who${(n=>n>11?' xs':n>8?' s':'')(String(h.p.name).length)}"><i>#${esc(h.p.number)}</i>${esc(h.p.name)}</span><span class="meta">${esc([P[h.p.pos]||h.p.pos,getPlayerTeam(h.p.id)?.name].filter(Boolean).join(' • '))}</span><span class="b3">${best(earned(h.p.id)).slice(0,3).map(s=>badgeDraw(s,{size:52})).join('')}</span><span class="val"><b>${val(h)}</b>${unit}</span></span></button>
    <ol class="nh-rows">${list.map(r=>`<li><button type="button" onclick="nhOpen('${r.p.id}')"><span class="rk">${r.tie?'공동 ':''}${r.n}</span><span class="bar" style="background:${raw(r.p.id)}"></span><span class="no">#${esc(r.p.number)}</span><span class="nm">${esc(r.p.name)}${sub(r)}</span><span class="v">${val(r)}</span></button></li>`).join('')}</ol>
    <div class="nh-foot"><div>${teams.map(t=>`<span><i style="background:${esc(t.color)}"></i>${esc(t.name)}</span>`).join('')}</div>${rest.length>N-1?`<button type="button" onclick="nhFull()">${full?'접기':`전체 ${rs.length}명 ›`}</button>`:''}</div>`}`;
  box.querySelector('.nh-tabs').scrollLeft=tab;
}
{const c=document.getElementById('stats-content'),b=document.createElement('div');b.id='nh-lead';c.prepend(b);}
// 월간 시상은 통계 맨 위, 순위는 그 아래
{const aw=document.getElementById('dash-month').closest('.dash-card');aw.classList.add('nh-aw');document.getElementById('nh-lead').before(aw);}
const _stats=renderStats;renderStats=function(){_stats();drawLead();};
const _tab=switchTab;switchTab=function(n){if(cur){close();if(history.state&&history.state.nh)history.replaceState(null,'');}_tab(n);};
})();
