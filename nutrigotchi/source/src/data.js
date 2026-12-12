/* =========================================================
   Units and amounts (same conventions as Macro Kitchen, so its backups import cleanly)
   ========================================================= */
const UNITS = {
  g:{t:"m",f:1,l:"g"}, kg:{t:"m",f:1000,l:"kg"}, mg:{t:"m",f:0.001,l:"mg"},
  oz:{t:"m",f:28.349523,l:"oz"}, lb:{t:"m",f:453.59237,l:"lb"},
  tsp:{t:"v",f:4.928922,l:"tsp"}, tbsp:{t:"v",f:14.786765,l:"tbsp"}, floz:{t:"v",f:29.57353,l:"fl oz"},
  cup:{t:"v",f:236.5882,l:"cup"}, pint:{t:"v",f:473.1765,l:"pint"}, quart:{t:"v",f:946.3529,l:"quart"},
  gallon:{t:"v",f:3785.412,l:"gallon"}, ml:{t:"v",f:1,l:"ml"}, l:{t:"v",f:1000,l:"L"},
  piece:{t:"p",f:1,l:"piece"}
};
const MASS=["g","oz","lb","kg"], VOL=["tsp","tbsp","cup","floz","ml","l"];
const FRAC={"¼":.25,"½":.5,"¾":.75,"⅓":1/3,"⅔":2/3,"⅛":.125};
function parseQty(s){
  if(typeof s==="number") return s;
  s=String(s??"").trim().replace(",",".");
  if(!s) return NaN;
  let extra=0; s=s.replace(/[¼½¾⅓⅔⅛]/g,m=>{ extra+=FRAC[m]; return " "; }).trim();
  if(!s) return extra;
  let m;
  if((m=s.match(/^(\d*\.?\d+)$/))) return +m[1]+extra;
  if((m=s.match(/^(\d+)\s*\/\s*(\d+)$/))) return +m[2]? m[1]/m[2]+extra : NaN;
  if((m=s.match(/^(\d+)[\s-]+(\d+)\s*\/\s*(\d+)$/))) return +m[3]? +m[1]+m[2]/m[3]+extra : NaN;
  return NaN;
}
const unitLabel=(u,n=1)=>{ if(u==="serving") return n===1?"serving":"servings"; if(u==="batch") return n===1?"batch":"batches";
  const l=UNITS[u]?.l||u; if(n<=1||["g","kg","mg","oz","lb","ml","L","tsp","tbsp","fl oz"].includes(l)) return l; return l==="piece"?"pieces":l+"s"; };
function gramsPerUnit(x,u){ const U=UNITS[u]; if(!U) return null;
  if(U.t==="m") return U.f; if(U.t==="v") return x&&x.gPerMl? U.f*x.gPerMl : null; return x&&x.gPerPiece? x.gPerPiece : null; }
const unitsFor=x=>[...MASS, ...(x&&x.gPerMl?VOL:[]), ...(x&&x.gPerPiece?["piece"]:[])];

/* =========================================================
   Storage
   ========================================================= */
// Ingredient: {id,name,brand?,per:{kcal,protein,carbs,fat} per gram, serving:{qty,unit,grams}, gPerMl?, gPerPiece?, fav?}
// Recipe: {id,name,servings,finalWeight,items:[{kind:'ing'|'rec',id,qty,unit}]}
//   Outing: recipe with items:[] and outing:{kcal,protein,carbs,fat} for one serving, place?
// days[YYYY-MM-DD]: {workouts:[{id,kind,min,level,tokens}], entries:[{id,kind:'ing'|'rec'|'quick',ref,qty,unit,name,m}], goals (copied when the day starts), care:{pet,play}, cleaned}
//   Each entry keeps its own macros (m), so later pantry edits never rewrite history.
// pet: {id,name,species,hue,pattern,gen,laid,hatched,career,adultOn,dead,seen,parent}
// family: retired and departed creatures, newest last
const KEY="nutrigotchi-v1";
const MAC=["kcal","protein","carbs","fat"];
const MACNAME={kcal:"Calories",protein:"Protein",carbs:"Carbs",fat:"Fat"};
const MACSHORT={kcal:"KCAL",protein:"PROT",carbs:"CARB",fat:"FAT"};
const zero=()=>({kcal:0,protein:0,carbs:0,fat:0});
function add(a,b,m=1){ for(const k of MAC) a[k]+=((b&&b[k])||0)*m; return a; }
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const pad=n=>String(n).padStart(2,"0");
const isoDay=(d=new Date())=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const parseISO=s=>{ const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d); };
const addDays=(iso,n)=>{ const d=parseISO(iso); d.setDate(d.getDate()+n); return isoDay(d); };
const daysBetween=(a,b)=>Math.round((parseISO(b)-parseISO(a))/864e5);
const today=()=>isoDay();
const yesterday=()=>addDays(today(),-1);

function blankDb(){ return {v:1, ingredients:[], recipes:[], goals:{kcal:2000,protein:120,carbs:225,fat:65}, days:{}, pet:null, family:[], pauses:[],
  style:{scheme:"bubblegum", pattern:"dots", shell:null, accent:null, everywhere:false}, recent:[], tokens:0, freeDay:null, best:{}}; }
function loadDb(){ let d=null; try{ d=JSON.parse(localStorage.getItem(KEY)||"null"); }catch(e){}
  if(!d||!Array.isArray(d.ingredients)||!Array.isArray(d.recipes)) d=blankDb(); return migrate(d); }
function migrate(d){ const b=blankDb(); for(const k in b) if(d[k]==null) d[k]=b[k];
  d.style=Object.assign(b.style,d.style); d.goals=Object.assign(b.goals,d.goals);
  for(const x of d.ingredients) if(!x.serving) x.serving={qty:"100",unit:"g",grams:100};
  for(const r of d.recipes) for(const it of r.items||[]) if(!it.unit) it.unit=it.kind==="ing"?"g":"serving";
  return d; }
let db=loadDb();
function save(){ try{ localStorage.setItem(KEY, JSON.stringify(db)); }catch(e){ toast("Couldn't save on this device"); } }

/* =========================================================
   Food math
   ========================================================= */
const ing=id=>db.ingredients.find(x=>x.id===id);
const rec=id=>db.recipes.find(x=>x.id===id);
function uses(fromId,targetId,seen=new Set()){ if(fromId===targetId) return true; if(seen.has(fromId)) return false; seen.add(fromId);
  const r=rec(fromId); return !!r && r.items.some(it=>it.kind==="rec"&&uses(it.id,targetId,seen)); }
const canNest=(parentId,childId)=>!uses(childId,parentId);
function itemInfo(it,stack=[]){
  const q=parseQty(it.qty), qq=isNaN(q)?0:q;
  if(it.kind==="ing"){ const x=ing(it.id); if(!x) return {m:zero(),grams:0,bad:"missing"};
    const gpu = it.unit==="serving" ? x.serving.grams : gramsPerUnit(x,it.unit); if(gpu==null) return {m:zero(),grams:0,bad:"unit"};
    const g=qq*gpu; return {m:add(zero(),x.per,g), grams:g}; }
  const sr=rec(it.id); if(!sr) return {m:zero(),grams:0,bad:"missing"};
  const sub=totals(it.id,stack); let frac;
  if(it.unit==="serving") frac=qq/(Number(sr.servings)||1); else if(it.unit==="batch") frac=qq;
  else { const g=qq*(UNITS[it.unit]?.f||1); frac=sub.weight? g/sub.weight : 0; }
  return {m:add(zero(),sub.total,frac), grams:frac*sub.weight, frac, bad:sub.bad};
}
function totals(id,stack=[]){
  const r=rec(id); if(!r||stack.includes(id)) return {total:zero(),weight:0,bad:"missing"};
  if(r.outing) return {total:add(zero(),r.outing,Number(r.servings)||1), weight:Number(r.finalWeight)||0, bad:null};
  const t=zero(); let w=0, bad=null;
  for(const it of r.items){ const i=itemInfo(it,stack.concat(id)); add(t,i.m); w+=i.grams; if(i.bad) bad=i.bad; }
  const fw=Number(r.finalWeight)||0; return {total:t, weight:fw>0?fw:w, bad};
}
const perServing=r=>add(zero(), totals(r.id).total, 1/(Number(r.servings)||1));
const ingPerServing=x=>add(zero(), x.per, x.serving.grams);
const recUnits=r=>["serving","batch", ...(totals(r.id).weight>0?["g","oz"]:[])];
// What one logged entry is worth right now (null when its food is gone)
function entryCalc(e){
  if(e.kind==="quick") return e.m;
  if(e.kind==="ing"){ if(!ing(e.ref)) return null; const i=itemInfo({kind:"ing",id:e.ref,qty:e.qty,unit:e.unit}); return i.bad?null:i.m; }
  if(!rec(e.ref)) return null; return itemInfo({kind:"rec",id:e.ref,qty:e.qty,unit:e.unit}).m;
}
const ingLabel=x=>x.brand?`${x.name} · ${x.brand}`:x.name;

/* =========================================================
   Days
   ========================================================= */
function dayRec(iso,create){ let D=db.days[iso];
  if(!D&&create){ D=db.days[iso]={entries:[], goals:{...db.goals}, care:{}, cleaned:0}; }
  return D; }
function dayTotals(iso){ const m=zero(); const D=db.days[iso]; if(D) D.entries.forEach(e=>add(m,e.m)); return m; }
const isPaused=iso=>db.pauses.some(p=>iso>=p.from && (!p.to||iso<=p.to));
const pausedNow=()=>db.pauses.some(p=>!p.to);
// Workouts earn tokens for minigames: 1 per 15 minutes (double when hard), at most 6 a day
const WORKOUTS=["Walk","Run","Cycling","Strength","Yoga","Swim","Dance","Sports","Hike","Other"];
const LEVELS=["","Easy","Moderate","Hard"];
const TOKEN_CAP_DAY=6, TOKEN_MAX=30;
const workoutTokens=(min,level)=>Math.max(1,Math.round(min/15))*(level===3?2:1);
function grantFreeToken(){ if(!db.pet||!db.pet.hatched||db.pet.dead||db.freeDay===today()) return false; db.freeDay=today(); db.tokens=Math.min(TOKEN_MAX,(db.tokens||0)+1); save(); return true; }
const poopsFor=iso=>{ const D=db.days[iso]; if(!D) return 0; return Math.min(3, Math.floor(D.entries.length/2)) - (D.cleaned||0); };

/* =========================================================
   Scoring: how a day's food compares with that day's goals
   Calories 40 · Protein 25 · Carbs 15 · Fat 15 · Care 5 = 100
   ========================================================= */
const RATING=[[75,"great","Great day"],[50,"good","Good day"],[25,"meh","So-so day"],[0,"poor","Rough day"]];
function scoreDay(iso){
  const D=db.days[iso];
  if(!D||!D.entries.length) return {missed:true, score:0, rating:"missed", label:"Nothing logged"};
  const g=D.goals||db.goals, m=dayTotals(iso), r=k=>Number(g[k])>0 ? m[k]/g[k] : 1;
  const dc=Math.abs(r("kcal")-1), p=r("protein"), dcarb=Math.abs(r("carbs")-1), dfat=Math.abs(r("fat")-1);
  const parts={
    kcal: dc<=.1?40 : dc<=.2?28 : dc<=.35?12 : 0,
    protein: p>=.9?25 : p>=.7?14 : p>=.5?6 : 0,
    carbs: dcarb<=.2?15 : dcarb<=.4?8 : 0,
    fat: dfat<=.2?15 : dfat<=.4?8 : 0,
    care: ((D.care&&(D.care.pet||D.care.play))||(D.workouts&&D.workouts.length))?5:0 };
  let score=parts.kcal+parts.protein+parts.carbs+parts.fat+parts.care;
  const dirty = Math.min(3,Math.floor(D.entries.length/2)) > (D.cleaned||0);
  if(dirty) score=Math.max(0,score-5);
  const [,rating,label]=RATING.find(([t])=>score>=t);
  return {score, rating, label, parts, dirty, m, g,
    hits:{cal:dc<=.1, protein:p>=.9, carbs:dcarb<=.2, fat:dfat<=.2},
    recipe:D.entries.some(e=>e.kind==="rec"&&!e.outing), outing:D.entries.some(e=>e.outing), foods:D.entries.map(e=>e.kind+":"+(e.ref||e.name))};
}
const EFFECT={great:{h:1,g:2}, good:{h:0,g:1}, meh:{h:-1,g:1}, poor:{h:-1,g:0}, missed:{h:-2,g:0}};
const STAGES={egg:{name:"Egg"}, baby:{name:"Baby",at:0,next:"junior"}, junior:{name:"Junior",at:4,next:"adult"}, adult:{name:"Adult",at:12}};
const MAX_HEARTS=5, START_HEARTS=3;

// Replays a creature's whole life from the day it hatched through yesterday.
// Only today and yesterday can still be edited, so everything older always replays the same.
function lifeOf(p){
  const L={hearts:START_HEARTS, growth:0, stage:p.hatched?"baby":"egg", days:[], dead:null, adultOn:null, juniorOn:null, career:p.career||null,
    stats:{days:0,great:0,cal:0,protein:0,carbs:0,fat:0,recipe:0,outing:0}, foods:new Set()};
  if(!p.hatched) return L;
  const end = p.retired ? addDays(p.retired,-1) : yesterday();
  for(let d=p.hatched; d<=end; d=addDays(d,1)){
    if(isPaused(d)){ L.days.push({d,paused:true}); continue; }
    const s=scoreDay(d), fx=EFFECT[s.rating];
    L.hearts=Math.max(0,Math.min(MAX_HEARTS,L.hearts+fx.h)); L.growth+=fx.g;
    const st=L.stats; st.days++; if(s.rating==="great") st.great++;
    if(!s.missed){ for(const k of ["cal","protein","carbs","fat"]) if(s.hits[k]) st[k]++; if(s.recipe) st.recipe++; if(s.outing) st.outing++; s.foods.forEach(f=>L.foods.add(f)); }
    const before=L.stage;
    if(L.stage==="baby"&&L.growth>=STAGES.junior.at){ L.stage="junior"; L.juniorOn=d; }
    if(L.stage==="junior"&&L.growth>=STAGES.adult.at){ L.stage="adult"; L.adultOn=d; if(!L.career) L.career=pickCareer(st,L.foods.size); }
    L.days.push({d, ...s, dh:fx.h, dg:fx.g, hearts:L.hearts, stage:L.stage, grew:before!==L.stage});
    if(L.hearts<=0){ L.dead=d; break; }
  }
  return L;
}
function pickCareer(st, variety){
  const n=Math.max(1,st.days);
  const cand=[["astronaut",st.great/n/.7],["chef",st.recipe/n/.4],["critic",st.outing/n/.3],["lifter",st.protein/n/.6],
    ["timekeeper",st.cal/n/.6],["runner",st.carbs/n/.6],["yogi",st.fat/n/.6],["explorer",variety/15]];
  cand.sort((a,b)=>b[1]-a[1]);
  return cand[0][1]>=1 ? cand[0][0] : "napper";
}
const progressTo=(L)=>{ const S=STAGES[L.stage]; if(!S.next) return null; const nx=STAGES[S.next]; return {next:nx.name, have:L.growth-S.at, need:nx.at-S.at}; };

/* =========================================================
   Eggs and generations
   ========================================================= */
const NAMES=["Mochi","Pip","Bean","Nori","Taro","Kiwi","Biscuit","Dumpling","Pico","Miso","Olive","Peanut","Sesame","Clementine","Waffle","Juniper","Pickle","Sprinkle","Tofu","Mango","Fig","Basil","Noodle","Plum","Cocoa","Pebble","Yuzu","Crumpet"];
const randName=()=>NAMES[Math.floor(Math.random()*NAMES.length)];
const rnd=(a,b)=>a+Math.random()*(b-a);
const pick=a=>a[Math.floor(Math.random()*a.length)];
function makeEggs(parent){
  const pats=Object.keys(EGG_PATTERNS);
  const others=SPECIES_IDS.filter(s=>!parent||s!==parent.species).sort(()=>Math.random()-.5);
  const eggs=[];
  if(parent) eggs.push({species:parent.species, hue:Math.round((parent.hue||0)+rnd(-25,25)), pattern:pick(pats), inherit:true});
  while(eggs.length<3){ const sp=others.shift(); const rare=Math.random()<.12; eggs.push({species:sp, hue:Math.round(rare?rnd(90,270):rnd(-35,35)), pattern:pick(pats), rare}); }
  return eggs.sort(()=>Math.random()-.5);
}
function newPet(egg, name, parent){
  return {id:uid(), name:(name||"").trim()||randName(), species:egg.species, hue:egg.hue, pattern:egg.pattern, gen:(parent?parent.gen:(db.family.length?Math.max(...db.family.map(f=>f.gen||1)):0))+1,
    parent:parent?parent.id:null, laid:today(), hatched:null, career:null, dead:null, seen:null};
}
