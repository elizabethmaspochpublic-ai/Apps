/* =========================================================
   UI plumbing
   ========================================================= */
const $=s=>document.querySelector(s);
const main=$("#main");
const fmt=(n,d=0)=>(Math.round((+n||0)*10**d)/10**d).toLocaleString(undefined,{maximumFractionDigits:d});
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const short=m=>`${fmt(m.kcal)} kcal · P ${fmt(m.protein)} · C ${fmt(m.carbs)} · F ${fmt(m.fat)}`;
const plural=(n,w,pl)=>`${n} ${n===1?w:(pl||w+"s")}`;
function toast(msg){ const t=$("#toast"); t.textContent=msg; t.classList.add("show"); clearTimeout(t._h); t._h=setTimeout(()=>t.classList.remove("show"),2000); }
function openDlg(title, html){ $("#dlgTitle").innerHTML=`<span>${esc(title)}</span>`; const b=$("#dlgBody"); b.innerHTML=html; b.scrollTop=0; const d=$("#dlg"); if(!d.open) d.showModal(); return b; }
const closeDlg=()=>$("#dlg").close();
document.querySelectorAll("dialog [data-close]").forEach(b=>b.onclick=()=>b.closest("dialog").close());
let route={tab:"pet"};
const ui={feedDay:"today", pantry:"ing", q:"", addFilter:"all"};
function setHeader(title, btn, onBtn){ $("#title").textContent=title; const h=$("#hdrBtn"); h.innerHTML=btn||""; const b=h.querySelector("button"); if(b&&onBtn) b.onclick=onBtn; }
function go(r){ route=r; render(); window.scrollTo(0,0); }
const TABS=[["pet","Pet"],["feed","Feed"],["pantry","Pantry"],["family","Family"],["style","Settings"]];
function drawTabs(){ $("#tabs").innerHTML=`<div class="in">${TABS.map(([k,l])=>`<button data-tab="${k}" class="${route.tab===k?"on":""}">${pixelSvg(PIXEL_ICONS[k],{o:"currentColor"})}${l}</button>`).join("")}</div>`;
  document.querySelectorAll("#tabs button").forEach(b=>b.onclick=()=>go({tab:b.dataset.tab})); }
function render(){ drawTabs();
  ({pet:renderPet, feed:renderFeed, pantry:()=>route.id?renderPantryEdit():renderPantry(), family:renderFamily, style:renderSettings}[route.tab]||renderPet)(); }

/* =========================================================
   The creature's state right now
   ========================================================= */
function syncPet(){
  const p=db.pet; if(!p) return null;
  const L=lifeOf(p);
  let dirty=false;
  if(L.stage==="adult"&&!p.career){ p.career=L.career; p.adultOn=L.adultOn; dirty=true; }
  if(L.dead && L.dead<yesterday() && !p.dead){ p.dead=L.dead; dirty=true; }
  if(dirty) save();
  return L;
}
const hour=()=>new Date().getHours();
function petScene(L){
  const S=currentScheme(), p=db.pet, base={ink:S.ink, lcd:S.lcd, pet:p};
  if(!p) return {...base, state:"none"};
  if(!p.hatched) return {...base, state:"egg"};
  if(p.dead) return {...base, state:"dead"};
  const critical = L.dead===yesterday();
  const t=scoreDay(today()), D=db.days[today()];
  const mood = critical||L.hearts<=1 ? "sad" : (L.hearts>=4 || (!t.missed&&t.score>=75)) ? "happy" : "flat";
  return {...base, state:"alive", critical, stage:L.stage, colors:creatureColors(p,S.ink), mood, hearts:L.hearts,
    hungry: !(D&&D.entries.length) && hour()>=10, sleeping: hour()>=22||hour()<7, poops: poopsFor(today())};
}
function heartsHtml(n){ return `<span class="hearts">${Array.from({length:MAX_HEARTS},(_,i)=>pixelSvg(SMALL.heart,{r:i<n?"#e8475f":mix(currentScheme().lcd,currentScheme().ink,.18)},9)).join("")}</span>`; }
function petMessage(L, sc){
  const p=db.pet; if(!p) return "Hi! Pick an egg to get started.";
  const n=esc(p.name);
  if(!p.hatched) return `This egg hatches when you log your first food. Tap <b>Feed</b>!`;
  if(p.dead) return `${n} has passed on after ${plural(L.days.filter(d=>!d.paused).length,"day")}. You can start a new generation whenever you're ready.`;
  if(sc.critical) return `🚨 ${n} collapsed last night! If you forgot to log something yesterday, add it on the Feed tab before midnight to revive them.`;
  if(pausedNow()) return `${n} is at daycare. Paused days don't count, good or bad.`;
  const t=scoreDay(today()), g=db.goals, m=dayTotals(today());
  if(sc.sleeping) return `${n} is asleep. Zzz…`;
  if(t.missed) return hour()>=10 ? `${n} is hungry! Log what you've eaten today.` : `Good morning! ${n} is waiting for breakfast.`;
  if(m.kcal>g.kcal*1.2) return `${n} is stuffed! That's ${fmt(m.kcal-g.kcal)} kcal over today's goal.`;
  if(hour()>=15 && m.protein<g.protein*.6) return `${n} is craving protein: ${fmt(g.protein-m.protein)} g to go today.`;
  if(t.score>=75) return `${n} is thriving today ✨ Keep it up!`;
  if(L.hearts<=1) return `${n} isn't feeling well. A good day of eating will help.`;
  return `${n} is doing fine. ${fmt(Math.max(0,g.kcal-m.kcal))} kcal and ${fmt(Math.max(0,g.protein-m.protein))} g protein left today.`;
}
function meter(k, v, goal){
  const col={kcal:"var(--kcal)",protein:"var(--p)",carbs:"var(--c)",fat:"var(--f)"}[k], u=k==="kcal"?" kcal":" g";
  const fr=goal?v/goal:0, n=20, on=Math.min(n,Math.round(fr*n)), over=fr>1.05;
  const left=goal-v, txt=!goal?"no goal":left>=0?`${fmt(left)}${u} left`:`${fmt(-left)}${u} over`;
  return `<div class="meter"><div class="top"><span>${MACNAME[k]}</span><small>${fmt(v)} / ${fmt(goal)}${u} · ${txt}</small></div>
    <div class="bar" style="--col:${col}">${Array.from({length:n},(_,i)=>`<i class="${i<on?(over?"over":"on"):""}"></i>`).join("")}</div></div>`;
}
const starsFor=score=>"★".repeat(Math.round(score/20))+"☆".repeat(5-Math.round(score/20));

/* =========================================================
   Pet tab
   ========================================================= */
let renderGameBar=null;
function renderPet(){
  const p=db.pet, L=syncPet(), sc=petScene(L);
  setHeader(p?p.name:"Nutrigotchi", p&&!p.dead?`<button class="btn small ghost">✏️ Name</button>`:"", ()=>renamePet());
  const freebie=grantFreeToken();
  const stageName = !p?"":!p.hatched?"Egg":p.dead?"RIP":STAGES[L.stage].name;
  const age = p&&p.hatched ? L.days.filter(d=>!d.paused).length+(p.dead?0:1) : 0;
  const status = !p ? `<span>NUTRIGOTCHI</span><span>NO EGG</span>` : `${p.hatched&&!p.dead?heartsHtml(L.hearts):"<span></span>"}<span>${stageName}${p.hatched&&!p.dead?` · DAY ${age}`:""}${pausedNow()?" · PAUSED":""}</span>`;
  const icon=k=>pixelSvg(PIXEL_ICONS[k],{o:"#fff"});
  const alive=sc.state==="alive";
  main.innerHTML=`
  <div class="device"><div class="brand"><span>Nutrigotchi</span></div>
    <div class="bezel"><div class="status">${status}</div><canvas id="lcd" aria-label="Your creature"></canvas></div>
    <div class="dbtns" id="dbtns"></div></div>
  <div class="card"><div class="msg"><div>${petMessage(L,sc)}</div></div></div>
  <div id="petBody"></div>`;
  LCD.scene=sc; if(sc.state==="alive"&&LCD.mode==="hatch") LCD.mode="idle"; lcdMount($("#lcd"));
  $("#lcd").onclick=()=>{ if(alive&&LCD.mode==="idle") doPet(); };
  // In Snack Catch, holding the left or right half of the screen moves too
  $("#lcd").onpointerdown=e=>{ const g=LCD.game; if(!g||!GAMES[g.type].hold) return; const r=e.currentTarget.getBoundingClientRect(); GAMES[g.type].input(g, e.clientX<r.left+r.width/2?-1:1); };
  $("#lcd").onpointerup=$("#lcd").onpointerleave=()=>{ const g=LCD.game; if(g&&GAMES[g.type].hold) GAMES[g.type].input(g,0); };
  renderGameBar=()=>{ const el=$("#dbtns"); if(!el) return;
    if(LCD.game){ const G=GAMES[LCD.game.type], ic=k=>pixelSvg(SMALL[k],{o:"#fff"});
      el.innerHTML=`<div style="display:flex;flex-direction:column;align-items:center;gap:10px;width:100%"><span id="gInfo" style="font:800 12px var(--mono);color:var(--line);background:var(--shell);padding:3px 8px;border-radius:3px">${G.info(LCD.game)}</span>
        <div style="display:flex;gap:14px;justify-content:center">${G.controls.map(([k,l,v])=>`<button class="dbtn" data-g="${v}"><i>${ic(k)}</i><b>${l}</b></button>`).join("")}<button class="dbtn" id="gQuit"><i>${ic("x")}</i><b>Quit</b></button></div></div>`;
      el.querySelectorAll("[data-g]").forEach(b=>{ const v=+b.dataset.g;
        if(G.hold){ const down=e=>{ e.preventDefault(); LCD.game&&G.input(LCD.game,v); }, up=()=>{ if(LCD.game&&LCD.game.hold===v) G.input(LCD.game,0); };
          b.onpointerdown=down; b.onpointerup=up; b.onpointerleave=up; b.onpointercancel=up; b.oncontextmenu=e=>e.preventDefault(); }
        else b.onclick=()=>LCD.game&&G.input(LCD.game,v); });
      $("#gQuit").onclick=()=>{ const g=LCD.game; if(g) gameEnd(g, g.score, false); };
      return; }
    if(!p || p.dead){ el.innerHTML=`<button class="btn" id="newEgg">${p?"Start a new egg":"Choose your first egg"}</button>`; $("#newEgg").onclick=()=>chooseEgg(null); return; }
    el.innerHTML=`<button class="dbtn" id="bFeed"><i>${icon("feed")}</i><b>Feed</b></button>
      <button class="dbtn" id="bPet" ${alive?"":"disabled"}><i>${icon("hand")}</i><b>Pet</b></button>
      <button class="dbtn" id="bPlay" ${alive&&!sc.sleeping?"":"disabled"}><i>${icon("play")}</i><b>Play</b></button>
      <button class="dbtn" id="bClean" ${alive&&sc.poops>0?"":"disabled"}><i>${icon("clean")}</i><b>Clean</b></button>`;
    $("#bFeed").onclick=()=>openAddFood(today());
    $("#bPet").onclick=doPet; $("#bPlay").onclick=doPlay; $("#bClean").onclick=doClean; };
  renderGameBar();
  // body cards
  let body="";
  if(!p){ body=`<div class="card"><h3>Welcome!</h3><p>Nutrigotchi turns your daily food log into a little pixel creature's life. Eat close to your goals and it grows. Skip logging or eat way off target and it gets sick, and it can even die.</p>
      <p>Raise it to adulthood and it picks a career based on how you ate. Then it can lay eggs: pick one of three to start the next generation and set new goals.</p>
      <div class="actions"><button class="btn ghost" id="toStyle">Pick colors &amp; pattern</button><button class="btn" id="first">Choose your first egg</button></div></div>
    <div class="card"><h3>Coming from Macro Kitchen?</h3><p class="sub" style="margin:0">Bring over your ingredients, recipes, outings and goals from a Macro Kitchen backup file.</p><div class="actions"><button class="btn soft" id="imp0">Import from Macro Kitchen</button></div></div>`; }
  else if(p.hatched&&!p.dead){
    const pr=progressTo(L), car=p.career&&CAREERS[p.career];
    body+=`<div class="card"><h3><span class="grow">${esc(p.name)} the ${SPECIES[p.species].name}</span><button class="btn ghost small" id="rn2" aria-label="Rename">✏️</button><span class="tag">Gen ${p.gen}</span></h3>
      ${pr?`<div class="meter"><div class="top"><span>Growing into ${pr.next}</span><small>${pr.have} / ${pr.need}</small></div><div class="bar" style="--col:var(--accent)">${Array.from({length:pr.need},(_,i)=>`<i class="${i<pr.have?"on":""}"></i>`).join("")}</div></div>
        <p class="hint">Great days give 2 growth, good and so-so days give 1. Rough and missed days cost hearts.</p>`:""}
      ${car?`<p><b>Career: ${car.name}.</b> ${esc(p.name)} became a ${car.name} because you ${car.why}. ${car.desc}</p>
        <div class="actions"><button class="btn" id="lay">🥚 Lay eggs</button></div>`:""}
      <div class="stats"><div class="stat"><b>${age}</b><small>days old</small></div><div class="stat"><b>${L.stats.great}</b><small>great days</small></div><div class="stat"><b>${tokenSvg(16)} ${db.tokens||0}</b><small>game tokens</small></div></div></div>`;
  }
  if(p&&!p.dead){
    const t=scoreDay(today()), g=db.goals, m=dayTotals(today());
    body+=`<div class="card"><h3><span class="grow">Today</span>${t.missed?"":`<span class="tag">${t.score} pts so far</span>`}</h3>
      ${MAC.map(k=>meter(k,m[k],g[k])).join("")}
      ${(()=>{ const W=(db.days[today()]||{}).workouts||[]; return W.length?`<p class="hint">💪 ${W.map(w=>`${esc(w.kind)} ${w.min} min`).join(", ")}</p>`:""; })()}
      <div class="actions"><button class="btn ghost small" id="goals">Edit goals</button><button class="btn ghost small" id="wo2">🏃 Workout</button><button class="btn small" id="feed2">+ Log food</button></div></div>`;
  }
  if(p&&p.dead) body+=`<div class="card"><h3>Rest in peace, ${esc(p.name)}</h3><p>${esc(p.name)} lived ${plural(L.days.filter(d=>!d.paused).length,"day")} and reached ${STAGES[L.stage].name.toLowerCase()} stage. They'll be remembered in your Family album.</p>
    <div class="actions"><button class="btn" id="newEgg2">Start a new egg</button></div></div>`;
  $("#petBody").innerHTML=body;
  const on=(id,f)=>{ const e=$("#"+id); if(e) e.onclick=f; };
  on("toStyle",()=>go({tab:"style"})); on("imp0",importMK); on("first",()=>chooseEgg(null)); on("lay",()=>layEggs(L)); on("goals",()=>openGoals());
  on("feed2",()=>openAddFood(today())); on("wo2",()=>openWorkout(today())); on("rn2",renamePet); on("newEgg2",()=>chooseEgg(null));
  // events: hatching, then the daily report
  if(p&&p.justHatched){ p.justHatched=false; save(); LCD.scene={...sc,state:"egg"}; lcdPlay("hatch",2.2,()=>{ LCD.scene=petScene(syncPet()); toast(`${p.name} hatched! 🎉`); }); }
  else maybeReport(L);
  if(freebie && !$("#dlg").open) toast("Here's your free game token for today 🪙");
}
function renamePet(){ const p=db.pet; const b=openDlg("Rename", `<label class="f"><span>Name</span><input id="rn" maxlength="16" value="${esc(p.name)}"></label><div class="actions"><button class="btn" id="rnOk">Save</button></div>`);
  $("#rn").focus(); $("#rnOk").onclick=()=>{ const v=$("#rn").value.trim(); if(v){ p.name=v; save(); } closeDlg(); render(); }; }
function care(k){ const D=dayRec(today(),true); D.care=D.care||{}; D.care[k]=true; save(); }
function doPet(){ if(LCD.mode!=="idle") return; care("pet"); lcdPlay("pet",1.4); }
function doClean(){ if(LCD.mode!=="idle") return; const D=dayRec(today(),true); lcdPlay("clean",1,()=>{ D.cleaned=Math.min(3,Math.floor(D.entries.length/2)); save(); LCD.scene.poops=0; toast("Squeaky clean ✨"); renderGameBar(); }); }
function gameInfo(){ const el=$("#gInfo"); if(el&&LCD.game) el.textContent=GAMES[LCD.game.type].info(LCD.game); }
function doPlay(){ if(LCD.mode!=="idle") return; openArcade(); }
function tokenSvg(size=14){ return pixelSvg(SMALL.coin,FIXED,size); }
function openArcade(){
  const p=db.pet, t=db.tokens||0;
  const b=openDlg("Play", `<div class="row2" style="margin-bottom:10px"><div><b style="font:800 22px var(--mono)">${tokenSvg(20)} ${t}</b> <span class="sub">token${t===1?"":"s"}</span></div><button class="btn soft small" id="arW" style="flex:none">🏃 Log a workout</button></div>
    <p class="hint" style="margin-top:0">Each game costs 1 token. You get 1 free token a day, and workouts earn more: 1 per 15 minutes, double when it's hard (up to ${TOKEN_CAP_DAY} a day).</p>
    ${Object.entries(GAMES).map(([k,G])=>`<div class="card" style="margin:10px 0;box-shadow:3px 3px 0 var(--line)"><h3><span class="grow">${G.name}</span>${db.best[k]?`<span class="tag">Best ${db.best[k]} ${G.best}</span>`:""}</h3>
      <p class="sub" style="margin:0">${G.desc}</p><div class="actions" style="margin-top:8px"><button class="btn small" data-play="${k}" ${t<1?"disabled":""}>Play · ${tokenSvg(12)} 1</button></div></div>`).join("")}`);
  $("#arW").onclick=()=>openWorkout(today());
  b.querySelectorAll("[data-play]").forEach(x=>x.onclick=()=>{ if((db.tokens||0)<1) return; db.tokens--; save(); closeDlg(); const k=x.dataset.play, G=GAMES[k];
    gameRun(k,(score,won)=>{ care("play"); if(score>(db.best[k]||0)){ db.best[k]=score; save(); }
      toast(won?`${G.name}: ${score} ${G.best}! ${p.name} is delighted ★`:`${G.name}: ${score} ${G.best}. ${p.name} had fun anyway!`); if(won) lcdPlay("pet",1.4); renderGameBar(); });
    renderGameBar(); });
}
function openWorkout(iso){
  const b=openDlg("Log a workout", `<div class="grid2"><label class="f"><span>Activity</span><select id="wK">${WORKOUTS.map(w=>`<option>${w}</option>`).join("")}</select></label>
      <label class="f"><span>Minutes</span><input id="wM" inputmode="numeric" value="30"></label></div>
    <div class="seg" id="wL">${[1,2,3].map(l=>`<button data-l="${l}" class="${l===2?"on":""}">${LEVELS[l]}</button>`).join("")}</div>
    <p class="hint" id="wT"></p><div class="err" id="wE"></div><div class="actions"><button class="btn" id="wOk">Log it</button></div>`);
  let lvl=2; const D=db.days[iso], earned=D&&D.workouts?D.workouts.reduce((a,w)=>a+(w.tokens||0),0):0;
  const calc=()=>{ const m=parseQty($("#wM").value)||0; const t=m>0?Math.min(Math.max(0,TOKEN_CAP_DAY-earned),workoutTokens(m,lvl)):0;
    $("#wT").textContent=m>0?(t?`Earns ${t} token${t===1?"":"s"}${earned?` (${earned} already earned that day, max ${TOKEN_CAP_DAY})`:""}. Working out also counts as care for the day's score.`:`You've earned the ${TOKEN_CAP_DAY}-token max for that day, but it still counts as care.`):""; return {m,t}; };
  b.querySelectorAll("#wL button").forEach(x=>x.onclick=()=>{ lvl=+x.dataset.l; b.querySelectorAll("#wL button").forEach(y=>y.classList.toggle("on",y===x)); calc(); });
  $("#wM").oninput=calc; calc();
  $("#wOk").onclick=()=>{ const {m,t}=calc(); if(!(m>0)) return $("#wE").textContent="Enter the minutes.";
    const R=dayRec(iso,true); R.workouts=R.workouts||[]; R.workouts.push({id:uid(),kind:$("#wK").value,min:Math.round(m),level:lvl,tokens:t});
    db.tokens=Math.min(TOKEN_MAX,(db.tokens||0)+t); save(); closeDlg(); toast(t?`+${t} token${t===1?"":"s"}! Nice work 💪`:"Workout logged 💪"); render(); };
}
function removeWorkout(iso,id){ const D=db.days[iso]; const w=D.workouts.find(x=>x.id===id); if(!w||!confirm(`Remove this ${w.kind.toLowerCase()}? Its ${w.tokens||0} token(s) are taken back.`)) return;
  D.workouts=D.workouts.filter(x=>x!==w); db.tokens=Math.max(0,(db.tokens||0)-(w.tokens||0)); save(); render(); }
function maybeReport(L){
  const p=db.pet; if(!p||!p.hatched) return;
  const y=yesterday(); const seen=p.seen||addDays(p.hatched,-1); if(seen>=y) return;
  const fresh=L.days.filter(d=>d.d>seen&&d.d<=y); p.seen=y; save(); if(!fresh.length) return;
  const real=fresh.filter(d=>!d.paused), grew=real.filter(d=>d.grew).pop(), last=real[real.length-1];
  const rows=fresh.slice(-7).map(d=>{ const dt=parseISO(d.d).toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
    if(d.paused) return `<div class="day"><span>${dt}</span><span>Daycare (paused)</span></div>`;
    return `<div class="day"><span>${dt}</span><span>${d.missed?"Nothing logged":`${d.score} pts · ${d.label}`} ${d.dh>0?"+♥":d.dh<0?"−♥".repeat(-d.dh):""}</span></div>`; }).join("");
  let head="";
  if(L.dead&&!db.pet.dead) head=`<p class="center"><b>🚨 ${esc(p.name)} collapsed!</b> Add any food you forgot to log yesterday to revive them. Otherwise they'll be gone for good tomorrow.</p>`;
  else if(p.dead) head=`<p class="center"><b>${esc(p.name)} has passed on.</b></p>`;
  else if(last) head=`<div class="big">${last.missed?"—":last.score}</div><div class="stars">${last.missed?"":starsFor(last.score)}</div><p class="center">${last.missed?`You didn't log anything yesterday, and ${esc(p.name)} went hungry.`:last.label+"!"}</p>`;
  const car = grew&&grew.stage==="adult"&&p.career ? CAREERS[p.career] : null;
  const b=openDlg(fresh.length>1?"While you were away":"Yesterday's report", `<div class="report">${head}
    ${grew?`<p class="center"><b>✨ ${esc(p.name)} grew into ${STAGES[L.stage].name==="Adult"?"an adult":"a "+STAGES[L.stage].name.toLowerCase()}!</b></p>`:""}
    ${car?`<p class="center">${esc(p.name)} is now a <b>${car.name}</b>, because you ${car.why}. You can lay eggs from the Pet tab whenever you like.</p>`:""}
    ${rows}</div><div class="actions"><button class="btn" id="rpOk">OK</button></div>`);
  $("#rpOk").onclick=()=>{ closeDlg(); if(grew&&!p.dead&&!L.dead){ LCD.scene.prevStage=grew.stage==="adult"?"junior":"baby"; lcdPlay("grow",2.4); } };
}

/* =========================================================
   Eggs: first egg, new generation, starting over
   ========================================================= */
function eggSvg(egg){ const ink=currentScheme().ink, pal=eggColors(egg,ink), f=EGG_PATTERNS[egg.pattern]||(()=>false);
  return pixelSvg(EGG.map((r,y)=>[...r].map((c,x)=>c==="b"&&f(x,y)?"a":c).join("")), pal); }
function creatureSvg(p, stage, size){ const ink=currentScheme().ink; const pal=creatureColors(p,ink);
  const rows=SPECIES[p.species][stage].map(r=>r.replace(/m/g,"b")); return pixelSvg(rows, c=>pal[c]??FIXED[c], size); }
function layEggs(L){
  const p=db.pet, car=CAREERS[p.career];
  const b=openDlg("Lay eggs", `<p>${esc(p.name)} the ${car.name} is ready to start a family. Pick one of three eggs for generation ${p.gen+1}, then set new goals for it.</p>
    <p class="hint">${esc(p.name)} will retire happily to your Family album.</p><div class="actions"><button class="btn ghost" data-x>Not yet</button><button class="btn" id="layGo">🥚 Lay eggs</button></div>`);
  b.querySelector("[data-x]").onclick=closeDlg; $("#layGo").onclick=()=>chooseEgg(p);
}
function chooseEgg(parent){
  const eggs=makeEggs(parent); let sel=null;
  const draw=()=>{ const b=openDlg(parent?`Generation ${parent.gen+1}`:"Pick an egg", `<p>${parent?`${esc(parent.name)} laid three eggs. Which one will you raise?`:"Three eggs are waiting. Which one will you raise?"}</p>
    <div class="eggs">${eggs.map((e,i)=>`<button class="egg ${sel===i?"on":""}" data-i="${i}">${eggSvg(e)}<small>${esc(SPECIES[e.species].hint)}</small>${e.inherit?`<span class="tag">Like ${esc(parent.name)}</span>`:e.rare?`<span class="tag">Rare color</span>`:""}</button>`).join("")}</div>
    <div class="actions"><button class="btn" id="eggNext" ${sel==null?"disabled":""}>Next</button></div>`);
    b.querySelectorAll(".egg").forEach(x=>x.onclick=()=>{ sel=+x.dataset.i; draw(); });
    $("#eggNext").onclick=()=>details(eggs[sel]); };
  const details=egg=>{ const g=db.goals;
    const b=openDlg("Set your goals", `<p class="center">${eggSvg(egg).replace("<svg",'<svg style="width:70px;height:auto"')}</p>
      <label class="f"><span>Name your creature</span><input id="nm" maxlength="16" value="${esc(randName())}"></label>
      <p>${parent?"A new generation is a fresh start. Keep your daily goals or set new ones:":"Your creature thrives when you eat close to these daily goals:"}</p>
      <div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]} (${k==="kcal"?"kcal":"g"})</span><input id="g_${k}" inputmode="decimal" value="${esc(g[k])}"></label>`).join("")}</div>
      <p class="hint" id="gcal"></p><div class="err" id="gerr"></div>
      <div class="actions"><button class="btn ghost" id="back">Back</button><button class="btn" id="go">${parent?"Start generation "+(parent.gen+1):"Start!"}</button></div>`);
    bindGoalCheck(b); $("#back").onclick=draw;
    $("#go").onclick=()=>{ const ng=readGoals(); if(!ng) return $("#gerr").textContent="Enter a calorie goal.";
      const old=db.pet; if(old){ const L=lifeOf(old); if(!old.dead&&!old.retired) old.retired=today(); db.family.push(archive(old,L)); }
      db.goals=ng; const D=db.days[today()]; if(D) D.goals={...ng};
      db.pet=newPet(egg, $("#nm").value, parent); save(); closeDlg(); go({tab:"pet"}); toast("Log some food to hatch your egg!"); };
  };
  draw();
}
function archive(p, L){ return {...p, how:p.dead?"passed":"retired", ended:p.dead||p.retired||today(), summary:{days:L.days.filter(d=>!d.paused).length, great:L.stats.great, stage:L.stage, career:p.career}}; }
function bindGoalCheck(b){ const upd=()=>{ const v=k=>+$("#g_"+k).value||0; $("#gcal").textContent=`Your macros add up to about ${fmt(v("protein")*4+v("carbs")*4+v("fat")*9)} kcal (4 per g of protein and carbs, 9 per g of fat).`; };
  b.querySelectorAll("[id^=g_]").forEach(i=>i.oninput=upd); upd(); }
function readGoals(){ const g={}; for(const k of MAC){ const n=parseQty($("#g_"+k).value); g[k]=n>=0?n:0; } return g.kcal>0?g:null; }
function openGoals(){
  const g=db.goals; const b=openDlg("Daily goals", `<div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]} (${k==="kcal"?"kcal":"g"})</span><input id="g_${k}" inputmode="decimal" value="${esc(g[k])}"></label>`).join("")}</div>
    <p class="hint" id="gcal"></p><p class="hint">New goals count from today. Earlier days keep the goals they had.</p><div class="err" id="gerr"></div>
    <div class="actions"><button class="btn" id="gsv">Save</button></div>`);
  bindGoalCheck(b);
  $("#gsv").onclick=()=>{ const ng=readGoals(); if(!ng) return $("#gerr").textContent="Enter a calorie goal."; db.goals=ng; const D=db.days[today()]; if(D) D.goals={...ng}; save(); closeDlg(); render(); };
}

/* =========================================================
   Feed tab: today's and yesterday's log
   ========================================================= */
function entryQty(e){ if(e.kind==="quick") return ""; const n=parseQty(e.qty); return `${esc(String(e.qty))} ${esc(unitLabel(e.unit,n))}`; }
function renderFeed(){
  const iso = ui.feedDay==="yesterday"?yesterday():today(); const D=db.days[iso]; const m=dayTotals(iso), g=(D&&D.goals)||db.goals;
  setHeader("Feed", `<button class="btn small">+ Add</button>`, ()=>openAddFood(iso));
  const entries=D?D.entries:[], sc=scoreDay(iso);
  main.innerHTML=`<div class="seg" id="daySeg"><button data-d="yesterday" class="${ui.feedDay==="yesterday"?"on":""}">Yesterday</button><button data-d="today" class="${ui.feedDay==="today"?"on":""}">Today</button></div>
    <div class="card"><h3><span class="grow">${parseISO(iso).toLocaleDateString(undefined,{weekday:"long",month:"short",day:"numeric"})}</span>${sc.missed?"":`<span class="tag">${sc.score} pts${iso===today()?" so far":""}</span>`}</h3>
      ${MAC.map(k=>meter(k,m[k],g[k])).join("")}
      ${sc.missed?"":`<p class="hint">${sc.label}: calories ${sc.parts.kcal}/40 · protein ${sc.parts.protein}/25 · carbs ${sc.parts.carbs}/15 · fat ${sc.parts.fat}/15 · care ${sc.parts.care}/5${sc.dirty?" · −5 for a messy screen (tap Clean)":""}</p>`}</div>
    <div class="card"><h3><span class="grow">Eaten</span></h3>
      ${entries.length?`<div class="list">${entries.map(e=>`<button class="li" data-e="${e.id}"><span class="nm"><b>${e.outing?"🍽️ ":""}${esc(e.name)}</b><small>${short(e.m)}</small></span><span class="qty">${entryQty(e)}</span></button>`).join("")}</div>`
        :`<div class="empty">Nothing logged ${ui.feedDay==="yesterday"?"yesterday":"yet today"}.</div>`}
      <div class="actions"><button class="btn ghost small" id="quick">Quick add</button><button class="btn ghost small" id="paste">📋 Paste</button><button class="btn small" id="addF">+ Add food</button></div></div>
    <div class="card"><h3><span class="grow">Workouts</span>${tokenSvg(14)}<span class="sub">${db.tokens||0}</span></h3>
      ${(D&&D.workouts&&D.workouts.length)?`<div class="list">${D.workouts.map(w=>`<button class="li" data-w="${w.id}"><span class="nm"><b>${esc(w.kind)}</b><small>${w.min} min · ${LEVELS[w.level]}</small></span><span class="qty">+${w.tokens||0} 🪙</span></button>`).join("")}</div>`:`<div class="empty">No workout logged. Workouts earn tokens for minigames.</div>`}
      <div class="actions"><button class="btn small" id="addW">🏃 Log a workout</button></div></div>
    ${ui.feedDay==="yesterday"?`<p class="hint center">You can fill in yesterday until midnight tonight. Older days are locked in.</p>`:""}`;
  main.querySelectorAll("#daySeg button").forEach(b=>b.onclick=()=>{ ui.feedDay=b.dataset.d; renderFeed(); });
  main.querySelectorAll("[data-e]").forEach(b=>b.onclick=()=>editEntry(iso, entries.find(e=>e.id===b.dataset.e)));
  main.querySelectorAll("[data-w]").forEach(b=>b.onclick=()=>removeWorkout(iso,b.dataset.w)); $("#addW").onclick=()=>openWorkout(iso);
  $("#addF").onclick=()=>openAddFood(iso); $("#quick").onclick=()=>quickAdd(iso); $("#paste").onclick=()=>openPaste({logTo:iso});
}
function logEntry(iso, e){
  const D=dayRec(iso,true); D.entries.push(e);
  const k=e.kind+":"+(e.ref||e.name); db.recent=[k,...db.recent.filter(x=>x!==k)].slice(0,12);
  const p=db.pet; if(p&&!p.hatched&&!p.dead){ p.hatched = iso>=p.laid ? iso : today(); p.seen=addDays(p.hatched,-1); p.justHatched=true; }
  save();
}
function afterLog(name){ toast(`Logged ${name}`); if(route.tab==="pet"){ render(); if(!db.pet?.justHatched && LCD.scene?.state==="alive") lcdPlay("eat",2.2); } else render(); }
// Search pantry and log one food
function openAddFood(iso){
  let q="", chosen=null;
  const all=()=>[...db.ingredients.map(x=>({k:"ing",x,label:ingLabel(x),m:ingPerServing(x),sub:`per ${x.serving.qty} ${unitLabel(x.serving.unit,parseQty(x.serving.qty))}`})),
    ...db.recipes.map(r=>({k:r.outing?"out":"rec",x:r,label:r.name,m:r.outing?{...r.outing}:perServing(r),sub:r.outing?(r.place?esc(r.place):"Outing"):"per serving"}))];
  const list=()=>{ let L=all();
    if(ui.addFilter!=="all") L=L.filter(i=>i.k===ui.addFilter);
    if(q) L=L.filter(i=>i.label.toLowerCase().includes(q.toLowerCase()));
    else { const rk=i=>{ const n=db.recent.indexOf((i.k==="ing"?"ing:":"rec:")+i.x.id); return n<0?99:n; }; L.sort((a,b)=>rk(a)-rk(b)||(b.x.fav?1:0)-(a.x.fav?1:0)||a.label.localeCompare(b.label)); }
    return L; };
  const drawList=()=>{ const L=list(); $("#afList").innerHTML = L.length ? L.slice(0,80).map((i,n)=>`<button class="li" data-n="${n}"><span class="nm"><b>${i.k==="out"?"🍽️ ":i.k==="rec"?"🍲 ":""}${esc(i.label)}</b><small>${i.sub}: ${short(i.m)}</small></span></button>`).join("")
      : `<div class="empty">${db.ingredients.length||db.recipes.length?"No matches.":"Your pantry is empty. Add ingredients, recipes and outings in the Pantry tab, or use Quick add."}</div>`;
    $("#afList").querySelectorAll("[data-n]").forEach(b=>b.onclick=()=>{ chosen=L[+b.dataset.n]; amount(); }); };
  const pickView=()=>{ const b=openDlg(iso===today()?"Feed today":"Feed yesterday", `<input class="search" id="afQ" placeholder="Search your pantry" autocomplete="off" value="${esc(q)}">
      <div class="seg" id="afSeg">${[["all","All"],["ing","Foods"],["rec","Recipes"],["out","Outings"]].map(([k,l])=>`<button data-k="${k}" class="${ui.addFilter===k?"on":""}">${l}</button>`).join("")}</div>
      <div class="list" id="afList"></div>
      <div class="actions"><button class="btn ghost small" id="afQuick">Quick add</button><button class="btn ghost small" id="afPaste">📋 Paste</button></div>`);
    const qi=$("#afQ"); qi.oninput=()=>{ q=qi.value; drawList(); };
    b.querySelectorAll("#afSeg button").forEach(x=>x.onclick=()=>{ ui.addFilter=x.dataset.k; pickView(); });
    $("#afQuick").onclick=()=>quickAdd(iso); $("#afPaste").onclick=()=>openPaste({logTo:iso}); drawList(); };
  const amount=()=>{ const i=chosen, x=i.x; const isIng=i.k==="ing";
    const units = isIng ? ["serving",...unitsFor(x)] : recUnits(x);
    const b=openDlg(i.label, `<div class="row2"><label class="f"><span>Amount</span><div class="stepper"><button type="button" class="btn ghost small" data-st="-1">−</button><input id="aq" inputmode="decimal" value="1"><button type="button" class="btn ghost small" data-st="1">+</button></div></label>
      <label class="f"><span>Unit</span><select id="au">${units.map(u=>`<option value="${u}">${u==="serving"&&isIng?`serving (${esc(x.serving.qty)} ${esc(unitLabel(x.serving.unit,parseQty(x.serving.qty)))})`:esc(unitLabel(u,2))}</option>`).join("")}</select></label></div>
      <div id="am"></div><div class="err" id="aerr"></div>
      <div class="actions"><button class="btn ghost" id="aBack">Back</button><button class="btn" id="aAdd">Log it</button></div>`);
    const calc=()=>{ const e={kind:isIng?"ing":"rec", ref:x.id, qty:$("#aq").value.trim(), unit:$("#au").value}; const m=parseQty(e.qty)>0?entryCalc(e):null; $("#am").innerHTML=m?macroBlock(m):`<p class="hint">Enter an amount.</p>`; return {e,m}; };
    b.querySelectorAll("[data-st]").forEach(s=>s.onclick=()=>{ const v=parseQty($("#aq").value)||0; const st=$("#au").value==="g"?25:.5; $("#aq").value=String(Math.max(0,+(v+st*+s.dataset.st).toFixed(2))); calc(); });
    $("#aq").oninput=calc; $("#au").onchange=()=>{ const u=$("#au").value; if(u==="g"&&parseQty($("#aq").value)<10) $("#aq").value="100"; calc(); }; calc();
    $("#aBack").onclick=pickView;
    $("#aAdd").onclick=()=>{ const {e,m}=calc(); if(!m) return $("#aerr").textContent="Enter an amount.";
      logEntry(iso, {...e, id:uid(), name:i.label, m:roundM(m), outing:i.k==="out"||undefined}); closeDlg(); afterLog(i.label); }; };
  pickView();
}
const roundM=m=>({kcal:Math.round(m.kcal),protein:+m.protein.toFixed(1),carbs:+m.carbs.toFixed(1),fat:+m.fat.toFixed(1)});
function macroBlock(m){ return `<div class="macros">${MAC.map(k=>`<div><b>${fmt(m[k])}</b><small>${k==="kcal"?"kcal":MACNAME[k]}</small></div>`).join("")}</div>`; }
function quickAdd(iso, pre){
  const b=openDlg("Quick add", `<label class="f"><span>What was it?</span><input id="qn" placeholder="e.g. Coffee with milk" value="${esc(pre?.name||"")}"></label>
    <div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]} (${k==="kcal"?"kcal":"g"})</span><input id="q_${k}" inputmode="decimal" value="${pre?.m?.[k]??""}"></label>`).join("")}</div>
    <p class="hint">Quick adds go straight into the log without being saved to your pantry.</p><div class="err" id="qerr"></div>
    <div class="actions"><button class="btn" id="qok">Log it</button></div>`);
  $("#qn").focus();
  $("#qok").onclick=()=>{ const m=zero(); MAC.forEach(k=>{ const n=parseQty($("#q_"+k).value); m[k]=n>0?n:0; });
    if(!m.kcal&&!m.protein&&!m.carbs&&!m.fat) return $("#qerr").textContent="Enter at least the calories.";
    const name=$("#qn").value.trim()||"Quick add"; logEntry(iso,{id:uid(),kind:"quick",name,m:roundM(m)}); closeDlg(); afterLog(name); };
}
function editEntry(iso, e){
  if(!e) return; const live = e.kind!=="quick" && entryCalc(e);
  const x = e.kind==="ing"?ing(e.ref): e.kind==="rec"?rec(e.ref):null;
  const units = !live?null : e.kind==="ing" ? ["serving",...unitsFor(x)] : recUnits(x);
  const b=openDlg(e.name, `${live?`<div class="row2"><label class="f"><span>Amount</span><input id="eq" inputmode="decimal" value="${esc(e.qty)}"></label>
      <label class="f"><span>Unit</span><select id="eu">${units.map(u=>`<option value="${u}" ${u===e.unit?"selected":""}>${esc(unitLabel(u,2))}</option>`).join("")}</select></label></div>`
      : e.kind==="quick"?`<div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]}</span><input id="q_${k}" inputmode="decimal" value="${e.m[k]}"></label>`).join("")}</div>`
      : `<p class="hint">This food was removed from your pantry, so only its logged numbers remain.</p>`}
    <div id="em">${macroBlock(e.m)}</div>
    <div class="actions"><button class="btn danger" id="eDel">Remove</button><span class="sp"></span><button class="btn" id="eSv">Save</button></div>`);
  const calc=()=>{ if(live){ const t={...e, qty:$("#eq").value.trim(), unit:$("#eu").value}; const m=parseQty(t.qty)>0?entryCalc(t):null; if(m) $("#em").innerHTML=macroBlock(m); return {t,m}; }
    if(e.kind==="quick"){ const m=zero(); MAC.forEach(k=>{ const n=parseQty($("#q_"+k).value); m[k]=n>0?n:0; }); $("#em").innerHTML=macroBlock(m); return {t:e,m}; } return {t:e,m:e.m}; };
  b.querySelectorAll("input,select").forEach(i=>i.oninput=i.onchange=calc);
  $("#eDel").onclick=()=>{ const D=db.days[iso]; D.entries=D.entries.filter(z=>z.id!==e.id); save(); closeDlg(); render(); };
  $("#eSv").onclick=()=>{ const {t,m}=calc(); if(!m) return; Object.assign(e,{qty:t.qty,unit:t.unit,m:roundM(m)}); save(); closeDlg(); render(); };
}

/* =========================================================
   Pantry: ingredients, recipes, outings
   ========================================================= */
function renderPantry(){
  setHeader("Pantry", `<button class="btn small">+ New</button>`, ()=>newPantryItem());
  const k=ui.pantry, q=ui.q.toLowerCase();
  let items = k==="ing" ? db.ingredients.map(x=>({id:x.id,label:ingLabel(x),sub:`per ${x.serving.qty} ${unitLabel(x.serving.unit,parseQty(x.serving.qty))}: ${short(ingPerServing(x))}`,fav:x.fav}))
    : db.recipes.filter(r=>k==="out"?r.outing:!r.outing).map(r=>({id:r.id,label:r.name,sub:r.outing?`${r.place?esc(r.place)+" · ":""}${short(r.outing)}`:`${plural(r.items.length,"item")} · per serving: ${short(perServing(r))}`,fav:r.fav}));
  if(q) items=items.filter(i=>i.label.toLowerCase().includes(q));
  items.sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)||a.label.localeCompare(b.label));
  main.innerHTML=`<div class="seg" id="pSeg">${[["ing","Ingredients"],["rec","Recipes"],["out","Outings"]].map(([v,l])=>`<button data-k="${v}" class="${k===v?"on":""}">${l}</button>`).join("")}</div>
    <input class="search" id="pq" placeholder="Search" value="${esc(ui.q)}" autocomplete="off">
    <div class="card">${items.length?`<div class="list">${items.map(i=>`<button class="li" data-id="${i.id}"><span class="nm"><b>${i.fav?"★ ":""}${esc(i.label)}</b><small>${i.sub}</small></span></button>`).join("")}</div>`
      :`<div class="empty">${q?"No matches.":{ing:"No ingredients yet. Tap + New, paste a list, or import from Macro Kitchen in Settings.",rec:"No recipes yet. Recipes are built from your ingredients and other recipes.",out:"No outings yet. An outing is a restaurant meal with the macros the restaurant lists."}[k]}</div>`}</div>
    <div class="actions"><button class="btn ghost small" id="pPaste">📋 Paste a list</button><button class="btn ghost small" id="pImp">Import from Macro Kitchen</button></div>`;
  main.querySelectorAll("#pSeg button").forEach(b=>b.onclick=()=>{ ui.pantry=b.dataset.k; renderPantry(); });
  const pq=$("#pq"); pq.oninput=()=>{ ui.q=pq.value; const pos=pq.selectionStart; renderPantry(); const n=$("#pq"); n.focus(); n.setSelectionRange(pos,pos); };
  main.querySelectorAll("[data-id]").forEach(b=>b.onclick=()=>go({tab:"pantry",id:b.dataset.id}));
  $("#pPaste").onclick=()=>openPaste({}); $("#pImp").onclick=()=>importMK();
}
function newPantryItem(){
  const k=ui.pantry;
  if(k==="ing") return go({tab:"pantry",id:"new-ing"});
  const r = k==="out" ? {id:uid(),name:"New outing",servings:1,finalWeight:"",items:[],outing:zero()} : {id:uid(),name:"New recipe",servings:1,finalWeight:"",items:[]};
  db.recipes.push(r); save(); go({tab:"pantry",id:r.id,fresh:true});
}
function renderPantryEdit(){ if(route.id==="new-ing") return renderIngEdit(null); const x=ing(route.id); if(x) return renderIngEdit(x);
  const r=rec(route.id); if(!r) return go({tab:"pantry"}); return r.outing?renderOuting(r):renderRecipe(r); }
const SERV_UNITS=["g","oz","cup","tbsp","tsp","floz","ml","piece"];
function renderIngEdit(x){
  setHeader(x?"Ingredient":"New ingredient", `<button class="btn small ghost">‹ Back</button>`, ()=>go({tab:"pantry"}));
  const s=x?x.serving:{qty:"100",unit:"g",grams:100}, per=x?ingPerServing(x):{};
  main.innerHTML=`<div class="card">
    <div class="grid2"><label class="f"><span>Name</span><input id="iN" value="${esc(x?.name||"")}" placeholder="e.g. Greek yogurt"></label><label class="f"><span>Brand (optional)</span><input id="iB" value="${esc(x?.brand||"")}"></label></div>
    <div class="grid3"><label class="f"><span>Serving</span><input id="iQ" inputmode="decimal" value="${esc(s.qty)}"></label>
      <label class="f"><span>Unit</span><select id="iU">${SERV_UNITS.map(u=>`<option value="${u}" ${u===s.unit?"selected":""}>${unitLabel(u)}</option>`).join("")}</select></label>
      <label class="f" id="iGw"><span>Weighs (g)</span><input id="iG" inputmode="decimal" value="${s.unit==="g"?"":fmt(s.grams,1)}"></label></div>
    <p class="sub" style="margin:0 0 6px">Nutrition for that serving, from the label</p>
    <div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]} (${k==="kcal"?"kcal":"g"})</span><input id="i_${k}" inputmode="decimal" value="${x?+per[k].toFixed(1):""}"></label>`).join("")}</div>
    <div class="err" id="iErr"></div>
    <div class="actions">${x?`<button class="btn danger small" id="iDel">Delete</button><button class="btn ghost small" id="iFav">${x.fav?"★ Favorite":"☆ Favorite"}</button>`:""}<span class="sp"></span><button class="btn" id="iSv">Save</button></div></div>`;
  const updG=()=>{ const u=$("#iU").value; $("#iGw").style.visibility=UNITS[u].t==="m"?"hidden":"visible"; }; $("#iU").onchange=updG; updG();
  $("#iSv").onclick=()=>{ const name=$("#iN").value.trim(), q=parseQty($("#iQ").value), u=$("#iU").value, U=UNITS[u];
    if(!name) return $("#iErr").textContent="Give it a name."; if(!(q>0)) return $("#iErr").textContent="Enter the serving amount.";
    let grams = U.t==="m" ? q*U.f : parseQty($("#iG").value); if(!(grams>0)) return $("#iErr").textContent=`Enter how many grams one serving weighs.`;
    const vals={}; for(const k of MAC){ const n=parseQty($("#i_"+k).value); vals[k]=n>0?n:0; }
    const y=x||{id:uid()}; Object.assign(y,{name, brand:$("#iB").value.trim()||undefined, per:Object.fromEntries(MAC.map(k=>[k,vals[k]/grams])), serving:{qty:String($("#iQ").value.trim()),unit:u,grams}});
    if(U.t==="v") y.gPerMl=grams/(q*U.f); if(u==="piece") y.gPerPiece=grams/q;
    if(!x) db.ingredients.push(y); save(); toast("Saved"); go({tab:"pantry"}); };
  if(x){ $("#iFav").onclick=()=>{ x.fav=!x.fav||undefined; save(); renderIngEdit(x); };
    $("#iDel").onclick=()=>{ const used=db.recipes.filter(r=>r.items.some(it=>it.kind==="ing"&&it.id===x.id)); if(used.length) return $("#iErr").textContent=`It's used in ${used.map(r=>r.name).join(", ")}. Remove it there first.`;
      if(!confirm(`Delete ${x.name}? Days you already logged keep their numbers.`)) return; db.ingredients=db.ingredients.filter(z=>z!==x); save(); go({tab:"pantry"}); }; }
}
function renderOuting(r){
  setHeader("Outing", `<button class="btn small ghost">‹ Back</button>`, ()=>go({tab:"pantry"}));
  main.innerHTML=`<div class="card"><div class="grid2"><label class="f"><span>Meal</span><input id="oN" value="${esc(r.name)}"></label><label class="f"><span>Restaurant</span><input id="oP" value="${esc(r.place||"")}"></label></div>
    <p class="sub" style="margin:0 0 6px">Macros for one serving, as the restaurant lists them</p>
    <div class="grid2">${MAC.map(k=>`<label class="f"><span>${MACNAME[k]} (${k==="kcal"?"kcal":"g"})</span><input id="o_${k}" inputmode="decimal" value="${r.outing[k]||""}"></label>`).join("")}</div>
    <p class="hint">Changes save as you type. Sharing a plate? Log it as ½ serving.</p>
    <div class="actions"><button class="btn danger small" id="oDel">Delete</button><button class="btn ghost small" id="oFav">${r.fav?"★ Favorite":"☆ Favorite"}</button><span class="sp"></span><button class="btn small" id="oLog">Log it today</button></div></div>`;
  const nm=$("#oN"); nm.oninput=()=>{ r.name=nm.value||"Untitled outing"; save(); }; if(route.fresh){ route.fresh=false; nm.select(); }
  $("#oP").oninput=e=>{ r.place=e.target.value.trim()||undefined; save(); };
  MAC.forEach(k=>$("#o_"+k).oninput=e=>{ const n=parseQty(e.target.value); r.outing[k]=n>0?n:0; save(); });
  $("#oFav").onclick=()=>{ r.fav=!r.fav||undefined; save(); renderOuting(r); };
  $("#oLog").onclick=()=>{ logEntry(today(),{id:uid(),kind:"rec",ref:r.id,qty:"1",unit:"serving",name:r.name,m:roundM(perServing(r)),outing:true}); toast(`Logged ${r.name}`); };
  $("#oDel").onclick=()=>{ const used=db.recipes.filter(z=>z.items.some(it=>it.kind==="rec"&&it.id===r.id)); if(used.length) return toast(`Used in ${used[0].name}`);
    if(!confirm(`Delete ${r.name}?`)) return; db.recipes=db.recipes.filter(z=>z!==r); save(); go({tab:"pantry"}); };
}
function renderRecipe(r){
  setHeader("Recipe", `<button class="btn small ghost">‹ Back</button>`, ()=>go({tab:"pantry"}));
  const T=totals(r.id), ps=perServing(r);
  const rows=r.items.map((it,i)=>{ const x=it.kind==="ing"?ing(it.id):rec(it.id); const units=!x?[it.unit]:it.kind==="ing"?["serving",...unitsFor(x)]:recUnits(x); const inf=itemInfo(it);
    return `<div class="li" style="cursor:default"><span class="nm"><b>${it.kind==="rec"?"🍲 ":""}${x?esc(it.kind==="ing"?ingLabel(x):x.name):"<i>(deleted)</i>"}</b><small>${inf.bad==="unit"?"Can't convert that unit":fmt(inf.m.kcal)+" kcal"}</small></span>
      <input data-q="${i}" inputmode="decimal" value="${esc(it.qty)}" style="width:64px"><select data-u="${i}" style="width:92px">${units.map(u=>`<option value="${u}" ${u===it.unit?"selected":""}>${esc(unitLabel(u,2))}</option>`).join("")}</select>
      <button class="btn ghost small" data-rm="${i}" aria-label="Remove">✕</button></div>`; }).join("");
  main.innerHTML=`<div class="card"><label class="f"><span>Recipe name</span><input id="rN" value="${esc(r.name)}"></label>
    <div class="grid2"><label class="f"><span>Servings it makes</span><input id="rS" inputmode="decimal" value="${esc(r.servings)}"></label><label class="f"><span>Cooked weight g (optional)</span><input id="rW" inputmode="decimal" value="${esc(r.finalWeight||"")}"></label></div></div>
    <div class="card"><h3><span class="grow">Ingredients</span></h3>${rows?`<div class="list">${rows}</div>`:`<div class="empty">Add ingredients or other recipes.</div>`}
      <div class="actions"><button class="btn small" id="rAdd">+ Add</button></div></div>
    <div class="card"><h3>Per serving</h3>${macroBlock(ps)}<p class="hint">Whole batch: ${short(T.total)}${T.weight?` · ${fmt(T.weight)} g`:""}</p></div>
    <div class="actions"><button class="btn danger small" id="rDel">Delete</button><button class="btn ghost small" id="rFav">${r.fav?"★ Favorite":"☆ Favorite"}</button><span class="sp"></span><button class="btn small" id="rLog">Log 1 serving today</button></div>`;
  const nm=$("#rN"); nm.oninput=()=>{ r.name=nm.value||"Untitled recipe"; save(); }; if(route.fresh){ route.fresh=false; nm.select(); }
  $("#rS").onchange=e=>{ const n=parseQty(e.target.value); r.servings=n>0?n:1; save(); renderRecipe(r); };
  $("#rW").onchange=e=>{ const n=parseQty(e.target.value); r.finalWeight=n>0?n:""; save(); renderRecipe(r); };
  main.querySelectorAll("[data-q]").forEach(i=>i.onchange=()=>{ r.items[+i.dataset.q].qty=i.value.trim(); save(); renderRecipe(r); });
  main.querySelectorAll("[data-u]").forEach(s=>s.onchange=()=>{ r.items[+s.dataset.u].unit=s.value; save(); renderRecipe(r); });
  main.querySelectorAll("[data-rm]").forEach(b=>b.onclick=()=>{ r.items.splice(+b.dataset.rm,1); save(); renderRecipe(r); });
  $("#rAdd").onclick=()=>pickForRecipe(r);
  $("#rFav").onclick=()=>{ r.fav=!r.fav||undefined; save(); renderRecipe(r); };
  $("#rLog").onclick=()=>{ logEntry(today(),{id:uid(),kind:"rec",ref:r.id,qty:"1",unit:"serving",name:r.name,m:roundM(ps)}); toast(`Logged ${r.name}`); };
  $("#rDel").onclick=()=>{ const used=db.recipes.filter(z=>z.items.some(it=>it.kind==="rec"&&it.id===r.id)); if(used.length) return toast(`Used in ${used[0].name}`);
    if(!confirm(`Delete ${r.name}? Days you already logged keep their numbers.`)) return; db.recipes=db.recipes.filter(z=>z!==r); save(); go({tab:"pantry"}); };
}
function pickForRecipe(r){
  let q="";
  const b=openDlg("Add to recipe", `<input class="search" id="prQ" placeholder="Search" autocomplete="off"><div class="list" id="prL"></div>`);
  const draw=()=>{ const L=[...db.ingredients.map(x=>({k:"ing",id:x.id,label:ingLabel(x)})), ...db.recipes.filter(z=>z.id!==r.id&&canNest(r.id,z.id)).map(z=>({k:"rec",id:z.id,label:z.name}))]
      .filter(i=>!q||i.label.toLowerCase().includes(q)).sort((a,c)=>a.label.localeCompare(c.label));
    $("#prL").innerHTML=L.length?L.map((i,n)=>`<button class="li" data-n="${n}"><span class="nm"><b>${i.k==="rec"?"🍲 ":""}${esc(i.label)}</b></span></button>`).join(""):`<div class="empty">Nothing to add yet. Make some ingredients first.</div>`;
    $("#prL").querySelectorAll("[data-n]").forEach(x=>x.onclick=()=>{ const i=L[+x.dataset.n]; const it={kind:i.k,id:i.id,qty:"1",unit:"serving"};
      r.items.push(it); save(); closeDlg(); renderRecipe(r); }); };
  $("#prQ").oninput=e=>{ q=e.target.value.toLowerCase(); draw(); }; draw();
}

/* =========================================================
   Paste a list (the same JSON format Macro Kitchen's "Paste from AI" uses)
   ========================================================= */
const AI_TPL=`Give me the nutrition for what I list below as a JSON list. One object per item:
{"type": "ingredient", "name": "...", "brand": "...", "amount": "1 cup", "grams": 240, "kcal": 0, "protein": 0, "carbs": 0, "fat": 0}
For a restaurant meal use:
{"type": "outing", "name": "...", "place": "restaurant", "kcal": 0, "protein": 0, "carbs": 0, "fat": 0}
Numbers are for the amount given (outings: one serving). Reply with only the JSON list.

My items:`;
function looseJson(txt){ txt=String(txt||"").replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/```[a-z]*\n?/gi,"").trim();
  const a=txt.search(/[\[{]/); if(a<0) return null; const s=txt.slice(a);
  for(const t of [s, s.replace(/,\s*([\]}])/g,"$1"), s.slice(0,s.lastIndexOf(s[0]==="["?"]":"}")+1).replace(/,\s*([\]}])/g,"$1")]){ try{ return JSON.parse(t); }catch(e){} }
  return null; }
const pnum=v=>{ if(v==null||v==="") return null; if(typeof v==="number") return v; const m=String(v).replace(/,/g,"").match(/\d+(\.\d+)?/); return m?+m[0]:null; };
function pick1(o,keys){ for(const [k,v] of Object.entries(o)){ if(keys.includes(k.toLowerCase().replace(/[^a-z]/g,""))) return v; } return undefined; }
function normPasted(o){
  if(!o||typeof o!=="object"||Array.isArray(o)) return null;
  const m={kcal:pnum(pick1(o,["kcal","calories","cal","energy","energykcal"])), protein:pnum(pick1(o,["protein","proteing"])), carbs:pnum(pick1(o,["carbs","carbohydrates","carb","totalcarbs","carbsg"])), fat:pnum(pick1(o,["fat","fats","totalfat","fatg"]))};
  if(MAC.every(k=>m[k]==null)) return null; MAC.forEach(k=>m[k]=m[k]||0);
  const name=String(pick1(o,["name","item","food","meal","dish","title"])||"Unnamed").trim(), place=pick1(o,["place","restaurant","where","chain"]);
  const type=String(pick1(o,["type","kind"])||"").toLowerCase(); const outing=/out|rest|meal/.test(type)||(!type&&place);
  if(outing) return {type:"outing", name, place:place?String(place):undefined, m};
  let qty="100", unit="g"; const amt=pick1(o,["amount","serving","servingsize","qty","quantity"]);
  if(amt!=null){ const mm=String(amt).trim().match(/^([\d.\/½¼¾⅓⅔ ]+)\s*([a-zA-Z .]*)/); if(mm){ qty=mm[1].trim(); unit=normU(mm[2]); } }
  let grams=pnum(pick1(o,["grams","g","weight","weightg"])); const U=UNITS[unit];
  if(U.t==="m") grams=parseQty(qty)*U.f; else if(!grams && U.t==="v") grams=parseQty(qty)*U.f;
  if(!(grams>0)) return {type:"ingredient", name, err:"needs grams", m};
  return {type:"ingredient", name, brand:pick1(o,["brand"])||undefined, qty, unit, grams, m};
}
function normU(u){ const w=String(u||"").toLowerCase().replace(/\./g,"").trim(); const map={g:"g",gram:"g",grams:"g",oz:"oz",ounce:"oz",ounces:"oz",lb:"lb",lbs:"lb",kg:"kg",cup:"cup",cups:"cup",tbsp:"tbsp",tablespoon:"tbsp",tablespoons:"tbsp",tsp:"tsp",teaspoon:"tsp",teaspoons:"tsp",ml:"ml",l:"l",floz:"floz","fl oz":"floz"};
  return w? (map[w]||"piece") : "g"; }
function collect(v,out=[]){ if(Array.isArray(v)){ v.forEach(x=>collect(x,out)); return out; } if(!v||typeof v!=="object") return out;
  const n=normPasted(v); if(n){ out.push(n); return out; } Object.values(v).forEach(x=>collect(x,out)); return out; }
function savePasted(d){
  if(d.type==="outing"){ let r=db.recipes.find(x=>x.outing&&x.name.toLowerCase()===d.name.toLowerCase()&&(x.place||"")===(d.place||""));
    if(!r){ r={id:uid(),name:d.name,place:d.place,servings:1,finalWeight:"",items:[],outing:d.m}; db.recipes.push(r); } else r.outing=d.m; return {kind:"rec",ref:r.id,qty:"1",unit:"serving",name:r.name,m:roundM(d.m),outing:true}; }
  let x=db.ingredients.find(z=>z.name.toLowerCase()===d.name.toLowerCase()&&(z.brand||"")===(d.brand||""));
  const U=UNITS[d.unit]; const y={name:d.name,brand:d.brand,per:Object.fromEntries(MAC.map(k=>[k,d.m[k]/d.grams])),serving:{qty:d.qty,unit:d.unit,grams:d.grams}};
  if(U.t==="v") y.gPerMl=d.grams/(parseQty(d.qty)*U.f); if(d.unit==="piece") y.gPerPiece=d.grams/parseQty(d.qty);
  if(x) Object.assign(x,y); else { x={id:uid(),...y}; db.ingredients.push(x); }
  return {kind:"ing",ref:x.id,qty:"1",unit:"serving",name:ingLabel(x),m:roundM(d.m)};
}
function openPaste(opts){
  const b=openDlg(opts.logTo?"Paste & log":"Paste a list", `<details><summary>Get the format for an AI chat</summary><pre class="tpl">${esc(AI_TPL)}</pre><button class="btn soft small" id="cpT">Copy format</button></details>
    <label class="f" style="margin-top:10px"><span>Paste the reply here</span><textarea id="pzT" placeholder='[{"name":"Greek yogurt","amount":"1 cup","grams":245,"kcal":150,"protein":25,"carbs":9,"fat":0}]'></textarea></label>
    <div id="pzOut"></div><div class="actions"><button class="btn ghost" id="pzClip">Paste from clipboard</button><button class="btn" id="pzGo">${opts.logTo?"Add & log":"Add to pantry"}</button></div>`);
  $("#cpT").onclick=async()=>{ try{ await navigator.clipboard.writeText(AI_TPL); toast("Copied"); }catch(e){ toast("Couldn't copy. Select the text instead"); } };
  $("#pzClip").onclick=async()=>{ try{ $("#pzT").value=await navigator.clipboard.readText(); }catch(e){ toast("Paste into the box instead"); } };
  $("#pzGo").onclick=()=>{ const items=collect(looseJson($("#pzT").value)); const ok=items.filter(i=>!i.err), bad=items.filter(i=>i.err);
    if(!ok.length) return $("#pzOut").innerHTML=`<p class="err">${bad.length?`These need the grams for one serving: ${bad.map(i=>esc(i.name)).join(", ")}.`:"Couldn't find any foods with numbers in that text."}</p>`;
    const logged=ok.map(savePasted); if(opts.logTo) logged.forEach(e=>logEntry(opts.logTo,{...e,id:uid()})); save();
    b.innerHTML=`<p>✅ Added ${plural(ok.length,"item")}${opts.logTo?" and logged them":""}.${bad.length?` Skipped ${bad.map(i=>esc(i.name)).join(", ")} (no grams for its serving).`:""}</p><div class="actions"><button class="btn" id="pzD">Done</button></div>`;
    $("#pzD").onclick=()=>{ closeDlg(); opts.logTo?afterLog(plural(ok.length,"item")):render(); }; };
}

/* =========================================================
   Family album
   ========================================================= */
function renderFamily(){
  setHeader("Family");
  const p=db.pet, L=p&&p.hatched?syncPet():null;
  const card=(f,cur)=>{ const st=cur?(L?L.stage:"egg"):(f.summary?.stage||"adult"); const car=(cur?f.career:f.summary?.career);
    const pic = st==="egg"||!f.hatched ? eggSvg(f) : creatureSvg(f, st);
    const line = cur ? (!f.hatched?"Egg, waiting to hatch":f.dead?`Passed on ${parseISO(f.dead).toLocaleDateString()}`:`${STAGES[st].name}${car?" · "+CAREERS[car].name:""} · ${plural(L.days.filter(d=>!d.paused).length+1,"day")} old`)
      : f.how==="passed" ? `Passed on after ${plural(f.summary.days,"day")} · ${STAGES[st].name.toLowerCase()}` : `Retired ${car?"as a "+CAREERS[car].name:""} after ${plural(f.summary.days,"day")} · ${f.summary.great} great`;
    return `<div class="fam"><div class="pic">${pic}</div><div class="nm"><b>${esc(f.name)}</b> <span class="tag">Gen ${f.gen}</span><div class="sub">${SPECIES[f.species].name} · ${line}</div></div>${f.how==="passed"?"🪦":f.how==="retired"?"🏅":""}</div>`; };
  const fam=db.family.slice().reverse();
  const seen=new Set([...(p?[p.species]:[]), ...db.family.map(f=>f.species)]);
  main.innerHTML=`<div class="card"><h3>Now raising</h3>${p?card(p,true):`<div class="empty">No creature yet.</div>`}</div>
    <div class="card"><h3><span class="grow">Family album</span><span class="tag">${fam.length}</span></h3>${fam.length?fam.map(f=>card(f,false)).join(""):`<div class="empty">Creatures that retire or pass on are remembered here.</div>`}</div>
    <div class="card"><h3><span class="grow">Creatures discovered</span><span class="tag">${seen.size} / ${SPECIES_IDS.length}</span></h3>
      <div class="eggs" style="grid-template-columns:repeat(4,1fr)">${SPECIES_IDS.map(s=>`<div class="egg" style="cursor:default">${seen.has(s)?creatureSvg({species:s,hue:0},"adult"):pixelSvg(SPECIES[s].adult,()=>mix(currentScheme().lcd,currentScheme().ink,.2))}<small style="min-height:0">${seen.has(s)?SPECIES[s].name:"???"}</small></div>`).join("")}</div></div>
    <div class="card"><h3>Careers</h3><p class="sub" style="margin:0 0 8px">When your creature grows up, its career depends on how you ate while it was growing.</p>
      ${Object.values(CAREERS).map(c=>`<div class="day" style="display:flex;justify-content:space-between;gap:10px;padding:4px 0"><b>${c.name}</b><span class="sub" style="text-align:right">if you ${c.why}</span></div>`).join("")}</div>`;
}

/* =========================================================
   Settings: look, goals, daycare, import, backup
   ========================================================= */
function renderSettings(){
  setHeader("Settings");
  const st=db.style, S=currentScheme();
  main.innerHTML=`<div class="card"><h3>Color scheme</h3><div class="swatches">${Object.entries(SCHEMES).map(([k,s])=>`<button class="sw ${st.scheme===k&&!st.shell?"on":""}" data-s="${k}"><div class="chip"><i style="background:${s.shell}"></i><i style="background:${s.lcd}"></i><i style="background:${s.accent}"></i></div><span>${s.name}</span></button>`).join("")}</div>
      <div class="grid2" style="margin-top:12px"><label class="f"><span>Custom shell</span><input type="color" id="cShell" value="${S.shell}"></label><label class="f"><span>Custom buttons</span><input type="color" id="cAcc" value="${S.accent}"></label></div>
      ${st.shell||st.accent?`<button class="btn ghost small" id="cReset">Use the scheme's colors</button>`:""}</div>
    <div class="card"><h3>Pattern</h3><div class="swatches">${Object.entries(PATTERNS).map(([k,p])=>`<button class="pat ${st.pattern===k?"on":""}" data-p="${k}" style="background-image:${patternCss(k,S.shell2)}"><span>${p.name}</span></button>`).join("")}</div>
      <label class="toggle" style="margin-top:12px"><input type="checkbox" id="pAll" ${st.everywhere?"checked":""}> Show the pattern behind the whole app</label></div>
    <div class="card"><h3>Daily goals</h3>${macroBlock(db.goals)}<div class="actions"><button class="btn small" id="sGoals">Edit goals</button></div></div>
    <div class="card"><h3>Daycare</h3><p class="sub" style="margin:0">Going away or taking a break? Daycare pauses the game: paused days don't count, so your creature can't get sick or grow while you're gone.</p>
      <label class="toggle" style="margin-top:12px"><input type="checkbox" id="dc" ${pausedNow()?"checked":""}> ${db.pet?esc(db.pet.name)+" is at daycare":"Daycare"}</label></div>
    <div class="card"><h3>Import</h3><p class="sub" style="margin:0 0 8px">Transfer your ingredients, recipes, outings and daily goals from a Macro Kitchen backup file (macros-backup-….json). Macro Kitchen itself isn't changed.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn small" id="sImp">Import from Macro Kitchen</button><button class="btn ghost small" id="sPaste">📋 Paste a list</button></div></div>
    <div class="card"><h3>Backup</h3><p class="sub" style="margin:0 0 8px">Everything lives on this device. Removing the app from your home screen deletes it, so save a backup now and then.</p>
      <div class="actions" style="justify-content:flex-start"><button class="btn small" id="bk">Back up now</button><button class="btn ghost small" id="rs">Restore</button></div><p class="hint">Restore takes a Nutrigotchi backup. A Macro Kitchen backup picked here is imported instead.</p></div>
    <div class="card"><h3>How it works</h3><div class="sub">
      <p>Each day is scored out of 100 when it ends: calories within 10% of your goal (40), protein at least 90% of goal (25), carbs and fat within 20% (15 each), and care (5): petting, playing or logging a workout. A messy screen costs 5.</p>
      <p>Tokens: you get 1 free game token a day, and workouts earn 1 per 15 minutes (double when hard, up to 6 a day). Each minigame costs 1 token.</p>
      <p><b>Great</b> (75+): +1 heart, +2 growth. <b>Good</b> (50+): +1 growth. <b>So-so</b> (25+): −1 heart, +1 growth. <b>Rough</b>: −1 heart. <b>Nothing logged</b>: −2 hearts. At 0 hearts your creature dies, but you get until the end of the next day to fill in what you forgot.</p>
      <p>Babies become juniors at ${STAGES.junior.at} growth and adults at ${STAGES.adult.at}. Adults get a career from your eating habits and can lay eggs for the next generation.</p></div></div>`;
  const setS=patch=>{ Object.assign(db.style,patch); save(); applyStyle(); renderSettings(); };
  main.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>setS({scheme:b.dataset.s,shell:null,accent:null}));
  main.querySelectorAll("[data-p]").forEach(b=>b.onclick=()=>setS({pattern:b.dataset.p}));
  $("#cShell").onchange=e=>setS({shell:e.target.value}); $("#cAcc").onchange=e=>setS({accent:e.target.value});
  if($("#cReset")) $("#cReset").onclick=()=>setS({shell:null,accent:null});
  $("#pAll").onchange=e=>setS({everywhere:e.target.checked});
  $("#sGoals").onclick=openGoals;
  $("#dc").onchange=e=>{ const t=today(); if(e.target.checked){ db.pauses.push({from:t,to:null}); toast("Daycare is on"); }
    else { const p=db.pauses.find(x=>!x.to); if(p){ if(p.from===t) db.pauses=db.pauses.filter(x=>x!==p); else p.to=yesterday(); } toast("Welcome back!"); } save(); renderSettings(); };
  $("#sImp").onclick=importMK; $("#sPaste").onclick=()=>openPaste({}); $("#bk").onclick=doBackup; $("#rs").onclick=doRestore;
}
function filePicker(){ return new Promise(res=>{ let i=document.getElementById("hiddenPicker"); if(i) i.remove();
  i=document.createElement("input"); i.type="file"; i.id="hiddenPicker"; i.style.cssText="position:fixed;left:-1000px;top:0;opacity:0;width:1px;height:1px";
  document.body.appendChild(i); i.onchange=()=>res(i.files[0]); i.click(); }); }
const readFileText=f=>f.text?f.text():new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=()=>rej(r.error); r.readAsText(f); });
const readJsonFile=async f=>{ const t=(await readFileText(f)).replace(/^﻿/,"").trim(); return JSON.parse(t.slice(t.indexOf("{"))); };
function mergeMK(d){
  let ni=0, nr=0; const ids=new Set([...db.ingredients,...db.recipes].map(x=>x.id));
  for(const x of d.ingredients||[]){ if(ids.has(x.id)||!x.per) continue; db.ingredients.push({id:x.id,name:x.name,brand:x.brand,per:x.per,serving:x.serving||{qty:"100",unit:"g",grams:100},gPerMl:x.gPerMl||undefined,gPerPiece:x.gPerPiece||undefined,fav:x.fav}); ni++; }
  for(const r of d.recipes||[]){ if(ids.has(r.id)) continue; db.recipes.push({id:r.id,name:r.name,servings:r.servings,finalWeight:r.finalWeight,items:(r.items||[]).map(it=>({kind:it.kind,id:it.id,qty:it.qty,unit:it.unit})),outing:r.outing,place:r.place,fav:r.fav}); nr++; }
  save(); return {ni,nr};
}
const isMK=d=>d&&Array.isArray(d.ingredients)&&Array.isArray(d.recipes)&&d.app!=="nutrigotchi";
function importMK(){
  let local=null; try{ local=JSON.parse(localStorage.getItem("macro-kitchen-v1")||"null"); }catch(e){}
  const hasLocal=isMK(local)&&(local.ingredients.length||local.recipes.length);
  const b=openDlg("Import from Macro Kitchen", `<p>Pick your Macro Kitchen backup file. It's named like <b>macros-backup-2026-12-01.json</b>.</p>
    <p class="sub">No backup yet? Open Macro Kitchen, go to <b>Settings</b>, tap <b>Back up now</b> and choose <b>Save to Files</b>. Then come back here.</p>
    ${hasLocal?`<p>Macro Kitchen data was also found in this browser: ${plural(local.ingredients.length,"ingredient")} and ${plural(local.recipes.length,"recipe")}.</p>`:""}
    <div id="imMsg"></div>
    <div class="actions">${hasLocal?`<button class="btn ghost" id="imLocal">Use this browser's data</button>`:""}<button class="btn" id="imFile">Choose backup file</button></div>`);
  if(hasLocal) $("#imLocal").onclick=()=>reviewMK(local);
  $("#imFile").onclick=async()=>{ const f=await filePicker(); if(!f) return; $("#imMsg").innerHTML=`<p class="sub">Reading ${esc(f.name)}…</p>`;
    let d; try{ d=await readJsonFile(f); }catch(e){ return $("#imMsg").innerHTML=`<p class="err">Couldn't read <b>${esc(f.name)}</b>. Pick the file named like macros-backup-….json.</p>`; }
    if(d&&d.app==="nutrigotchi") return $("#imMsg").innerHTML=`<p class="err">That's a Nutrigotchi backup. Use <b>Restore</b> in Settings for it.</p>`;
    if(!isMK(d)) return $("#imMsg").innerHTML=`<p class="err"><b>${esc(f.name)}</b> isn't a Macro Kitchen backup.</p>`;
    reviewMK(d); };
}
// Shows what's in a Macro Kitchen backup, then copies it in. Macro Kitchen's own data is never touched.
function reviewMK(d){
  const ids=new Set([...db.ingredients,...db.recipes].map(x=>x.id));
  const ni=d.ingredients.filter(x=>x.per&&!ids.has(x.id)).length, rr=d.recipes.filter(r=>!ids.has(r.id)), nr=rr.filter(r=>!r.outing).length, no=rr.filter(r=>r.outing).length;
  const g=d.plan&&d.plan.goals, hasG=g&&+g.kcal>0;
  const total=d.ingredients.length+d.recipes.length;
  if(!total) return openDlg("Import from Macro Kitchen", `<p>That backup is empty: it has no ingredients or recipes${d.exported?` (saved ${esc(new Date(d.exported).toLocaleString())})`:""}. It may have come from Macro Kitchen opened in the browser instead of the home-screen app.</p><div class="actions"><button class="btn" id="imX">OK</button></div>`), $("#imX").onclick=closeDlg;
  const b=openDlg("Import from Macro Kitchen", `<p>This backup${d.exported?` from ${esc(new Date(d.exported).toLocaleDateString())}`:""} has:</p>
    <div class="stats"><div class="stat"><b>${d.ingredients.length}</b><small>ingredients</small></div><div class="stat"><b>${d.recipes.filter(r=>!r.outing).length}</b><small>recipes</small></div><div class="stat"><b>${d.recipes.filter(r=>r.outing).length}</b><small>outings</small></div></div>
    <p>${ni+nr+no?`<b>${plural(ni,"new ingredient")}, ${plural(nr,"new recipe")} and ${plural(no,"new outing")}</b> will be added to your pantry.`:"You already have everything in it."}${ni+nr+no<total?" Items you already have are skipped.":""}</p>
    ${hasG?`<label class="toggle"><input type="checkbox" id="imG" checked> Also use its daily goals: ${fmt(g.kcal)} kcal · P ${fmt(g.protein)} · C ${fmt(g.carbs)} · F ${fmt(g.fat)}</label>`:""}
    <p class="hint">Macro Kitchen itself isn't changed.</p>
    <div class="actions"><button class="btn ghost" id="imNo">Cancel</button><button class="btn" id="imGo">Import</button></div>`);
  $("#imNo").onclick=closeDlg;
  $("#imGo").onclick=()=>{ const r=mergeMK(d); let gm="";
    if(hasG&&$("#imG").checked){ db.goals={kcal:+g.kcal||0,protein:+g.protein||0,carbs:+g.carbs||0,fat:+g.fat||0}; const D=db.days[today()]; if(D) D.goals={...db.goals}; save(); gm=" Your daily goals now match Macro Kitchen."; }
    b.innerHTML=`<p>✅ Added ${plural(r.ni,"ingredient")} and ${plural(r.nr,"recipe and outing","recipes and outings")} to your pantry.${gm}</p><p class="sub">Log them from the Feed tab or the Feed button on your creature.</p><div class="actions"><button class="btn" id="imD">Done</button></div>`;
    $("#imD").onclick=()=>{ closeDlg(); render(); }; };
}
async function doBackup(){
  const txt=JSON.stringify({app:"nutrigotchi",exported:new Date().toISOString(),...db}); const name=`nutrigotchi-backup-${today()}.json`;
  const file=new File([txt],name,{type:"application/json"});
  try{ if(navigator.canShare&&navigator.canShare({files:[file]})) await navigator.share({files:[file],title:name});
    else { const a=document.createElement("a"); a.href=URL.createObjectURL(file); a.download=name; document.body.appendChild(a); a.click(); a.remove(); } toast("Backup saved"); }
  catch(e){ if(e.name!=="AbortError") toast("Couldn't save the backup"); }
}
async function doRestore(){
  const f=await filePicker(); if(!f) return; let d;
  try{ d=await readJsonFile(f); }catch(e){ return toast("Couldn't read that file"); }
  if(isMK(d)) return reviewMK(d);
  if(d.app!=="nutrigotchi") return toast("That isn't a Nutrigotchi or Macro Kitchen backup");
  if(!confirm(`Replace everything on this device with the backup from ${new Date(d.exported).toLocaleString()}? A copy of the current data is kept in case you change your mind.`)) return;
  try{ localStorage.setItem(KEY+"-undo", JSON.stringify(db)); }catch(e){}
  delete d.app; delete d.exported; db=migrate(d); save(); applyStyle(); toast("Restored"); go({tab:"pet"});
}

/* =========================================================
   Start
   ========================================================= */
applyStyle();
render();
// A new day may start while the app stays open
let lastDay=today();
setInterval(()=>{ if(today()!==lastDay){ lastDay=today(); render(); } else if(route.tab==="pet"&&LCD.scene&&db.pet){ const sc=petScene(syncPet()); Object.assign(LCD.scene,{sleeping:sc.sleeping,hungry:sc.hungry}); } }, 60000);
document.addEventListener("visibilitychange",()=>{ if(!document.hidden&&today()!==lastDay){ lastDay=today(); render(); } });
if("serviceWorker" in navigator && location.protocol==="https:") navigator.serviceWorker.register("sw.js").catch(()=>{});
