/* =========================================================
   The little screen: a 40 × 30 dot-matrix display
   ========================================================= */
const LCD={W:40,H:30,S:8, cv:null, ctx:null, raf:0, last:0, t:0, x:20, dir:1, stepT:0, bob:0, blinkT:0, blinking:false,
  fx:[], mode:"idle", modeT:0, modeLen:0, onDone:null, game:null, scene:null, wob:0};
const mix=(a,b,f)=>{ const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)); const A=p(a),B=p(b);
  return "#"+A.map((v,i)=>Math.round(v+(B[i]-v)*f).toString(16).padStart(2,"0")).join(""); };
let FB=[];
const put=(x,y,c)=>{ x=Math.round(x); y=Math.round(y); if(x>=0&&y>=0&&x<LCD.W&&y<LCD.H&&c) FB[y*LCD.W+x]=c; };
const firstRowWith=(rows,ch)=>{ const i=rows.findIndex(r=>r.includes(ch)); return i<0?0:i; };
// Draws a sprite with its top-left at (x0,y0). opts: flip, closed (eyes shut), mouth, pal
function spr(rows, x0, y0, pal, opts={}){
  const w=rows[0].length, h=rows.length; let mouth=null;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const c=rows[y][opts.flip?w-1-x:x]; if(c===".") continue;
    let col=pal[c]??FIXED[c];
    if(c==="e"&&opts.closed){ const below=rows[y+1]&&rows[y+1][opts.flip?w-1-x:x]; col = below==="e" ? pal.b : pal.o; }
    if(c==="m") mouth=[x0+x,y0+y];
    put(x0+x,y0+y,col);
  }
  if(mouth&&opts.mouth){ const [mx,my]=mouth, o=pal.o;
    ({happy:()=>{ put(mx-1,my,o); put(mx+1,my,o); put(mx,my+1,o); },
      sad:()=>{ put(mx,my,o); put(mx-1,my+1,o); put(mx+1,my+1,o); },
      flat:()=>{ put(mx-1,my,o); put(mx,my,o); put(mx+1,my,o); },
      open:()=>{ put(mx-1,my,o); put(mx,my,o); put(mx+1,my,o); put(mx-1,my+1,o); put(mx,my+1,"#e8475f"); put(mx+1,my+1,o); },
      tiny:()=>{ put(mx,my,o); }}[opts.mouth]||(()=>{}))();
  }
  return {w,h};
}
function drawCreature(sc, cx, bottom, o={}){
  const p=sc.pet, stage=o.stage||sc.stage, rows=SPECIES[p.species][stage]; const w=rows[0].length, h=rows.length;
  const x0=Math.round(cx-w/2), y0=bottom-h+(o.bob||0), pal=sc.colors;
  spr(rows,x0,y0,pal,{flip:o.flip, closed:o.closed, mouth:o.mouth});
  const car = stage==="adult" && p.career && CAREERS[p.career];
  if(car){ const headTop=firstRowWith(rows,"b");
    if(car.hat){ const hw=car.hat[0].length; const dx=(car.dx||0)*(o.flip?-1:1);
      spr(car.hat, Math.round(cx-hw/2+dx), y0+headTop+(car.dy||0)-1, {o:pal.o}); }
    if(car.band){ const yy=headTop+1; for(let x=0;x<w;x++){ const c=rows[yy][x]; if(c==="b"||c==="s") put(x0+x,y0+yy,FIXED[car.band]); } }
    if(p.career==="astronaut"){ const r=Math.max(w,h)/2+1.5, cy=y0+h/2; for(let a=0;a<64;a++){ const t=a/64*Math.PI*2; put(cx+Math.cos(t)*r-.5, cy+Math.sin(t)*r, "#9fd7ff"); } }
  }
  return {x0,y0,w,h};
}
function drawEgg(egg, cx, bottom, ink, opts={}){
  const pal=eggColors(egg,ink), w=EGG[0].length, h=EGG.length, x0=Math.round(cx-w/2)+(opts.dx||0), y0=bottom-h;
  const f=EGG_PATTERNS[egg.pattern]||(()=>false);
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){ const c=EGG[y][x]; if(c===".") continue;
    put(x0+x,y0+y, c==="b"&&f(x,y)? pal.a : (pal[c]??"#fff")); }
  if(opts.crack){ const k=opts.crack; const pts=[[2,7],[3,6],[4,7],[5,6],[6,7],[7,6],[8,7],[9,6]].slice(0,Math.ceil(k*8));
    pts.forEach(([x,y])=>put(x0+x,y0+y,ink)); }
}
function drawSmall(name,x,y,ink){ spr(SMALL[name],Math.round(x),Math.round(y),{o:ink}); }

/* ---------- loop ---------- */
function lcdMount(canvas){
  LCD.cv=canvas; canvas.width=LCD.W*LCD.S; canvas.height=LCD.H*LCD.S; LCD.ctx=canvas.getContext("2d");
  cancelAnimationFrame(LCD.raf); LCD.last=performance.now();
  const loop=now=>{ if(!document.body.contains(LCD.cv)) return; const dt=Math.min(.1,(now-LCD.last)/1000); LCD.last=now; lcdTick(dt); lcdDraw(); LCD.raf=requestAnimationFrame(loop); };
  LCD.raf=requestAnimationFrame(loop);
}
function lcdPlay(mode, len, onDone){ LCD.mode=mode; LCD.modeT=0; LCD.modeLen=len; LCD.onDone=onDone||null;
  if(mode==="pet") for(let i=0;i<4;i++) LCD.fx.push({k:"heart",x:LCD.x+rnd(-8,6),y:rnd(14,20),vy:-rnd(5,9),life:rnd(1,1.6)});
}
function lcdTick(dt){
  const sc=LCD.scene; if(!sc) return; LCD.t+=dt;
  if(LCD.mode!=="idle"){ LCD.modeT+=dt; if(LCD.modeLen && LCD.modeT>=LCD.modeLen){ const cb=LCD.onDone; LCD.mode="idle"; LCD.onDone=null; cb&&cb(); } }
  // blink
  LCD.blinkT-=dt; if(LCD.blinkT<=0){ LCD.blinking=!LCD.blinking; LCD.blinkT=LCD.blinking?.15:rnd(2,5); }
  // wander
  const busy=LCD.mode!=="idle"||sc.sleeping||sc.state!=="alive";
  if(!busy){ LCD.stepT+=dt; const spd=sc.critical?1.1:sc.mood==="happy"?.35:.55;
    if(LCD.stepT>spd){ LCD.stepT=0; LCD.bob=LCD.bob?0:1;
      if(Math.random()<.12) LCD.dir*=-1;
      LCD.x+=LCD.dir; const lim=10; if(LCD.x<lim){LCD.x=lim;LCD.dir=1;} if(LCD.x>LCD.W-lim){LCD.x=LCD.W-lim;LCD.dir=-1;} } }
  else if(LCD.mode==="game"||LCD.mode==="eat"||LCD.mode==="hatch") { LCD.x+= (LCD.W/2-LCD.x)*Math.min(1,dt*6); }
  if(sc.sleeping && Math.random()<dt*.8) LCD.fx.push({k:"z",x:LCD.x+5,y:12,vy:-3,vx:2,life:2.2});
  LCD.fx.forEach(f=>{ f.y+=f.vy*dt; f.x+=(f.vx||0)*dt; f.life-=dt; }); LCD.fx=LCD.fx.filter(f=>f.life>0);
  LCD.wob+=dt;
}
function lcdDraw(){
  const sc=LCD.scene, ctx=LCD.ctx; if(!sc||!ctx) return; const W=LCD.W,H=LCD.H,S=LCD.S;
  FB=new Array(W*H).fill(null); const ink=sc.ink, bottom=H-3;
  if(sc.state==="none"){ if(Math.floor(LCD.t*1.5)%2) spr(EGG, Math.round(W/2-6), bottom-EGG.length, {o:ink, b:mix(sc.lcd,ink,.12), s:mix(sc.lcd,ink,.2), w:mix(sc.lcd,ink,.05)}); }
  else if(sc.state==="egg"){
    const hatching=LCD.mode==="hatch", k=hatching?LCD.modeT/LCD.modeLen:0;
    const wob = hatching ? (Math.round(LCD.t*14)%2?1:-1) : (Math.floor(LCD.wob)%4===0 ? (Math.round(LCD.t*8)%2?1:-1) : 0);
    drawEgg(sc.pet, W/2, bottom, ink, {dx:wob, crack:hatching?Math.min(1,k*1.5):0});
  }
  else if(sc.state==="dead"){
    spr(GRAVE,7,bottom-GRAVE.length+1,{o:ink,b:"#b9b9b9",s:"#8f8f8f",g:"#5fb35f"});
    const gy=10+Math.round(Math.sin(LCD.t*2)*2); spr(GHOST,W-14,gy,{o:ink,w:"#ffffff",e:ink});
  }
  else {
    const asleep=sc.sleeping&&LCD.mode==="idle";
    let mouth = sc.mood==="happy"?"happy" : sc.mood==="sad"?"sad" : "flat", flip=LCD.dir<0, bob=asleep?0:LCD.bob, closed=asleep||LCD.blinking;
    if(LCD.mode==="eat"){ const k=LCD.modeT/LCD.modeLen; mouth = k>.35 ? (Math.floor(LCD.modeT*6)%2?"open":"flat") : "open"; flip=false; bob=0; }
    if(LCD.mode==="pet"){ mouth="happy"; closed=true; bob=Math.floor(LCD.modeT*6)%2; }
    if(LCD.mode==="grow"){ bob=0; closed=true; mouth="happy"; }
    if(LCD.mode==="game"&&LCD.game){ const g=LCD.game; flip = g.phase==="show" ? g.turn<0 : false; mouth = g.phase==="show" ? (g.win?"happy":"sad") : "flat"; closed=false; bob=0; }
    if(LCD.mode==="hatch"){ mouth="happy"; }
    if(sc.critical){ mouth="sad"; }
    const showStage = LCD.mode==="grow" && LCD.modeT<LCD.modeLen*.6 && Math.floor(LCD.modeT*8)%2 ? sc.prevStage||sc.stage : sc.stage;
    drawCreature(sc, LCD.x, bottom, {flip, bob, closed, mouth, stage:showStage});
    if(LCD.mode==="eat"){ const k=LCD.modeT/LCD.modeLen; const fy=Math.min(bottom-9, 1+k*45); if(k<.8){ spr(SMALL.food.slice(k>.55?2:k>.4?1:0), Math.round(LCD.x+7), fy, {o:ink}); } }
    if(sc.critical && Math.floor(LCD.t*2)%2){ drawSmall("drop",LCD.x+8,10,ink); }
    else if(sc.mood==="sad" && Math.floor(LCD.t)%3===0){ drawSmall("drop",LCD.x+8,12,ink); }
    if(sc.hungry && !asleep && Math.floor(LCD.t*1.5)%2){ drawSmall("food",2,2,ink); }
    for(let i=0;i<Math.max(0,sc.poops);i++) drawSmall("poop", LCD.W-7-i*6, bottom-2, ink);
    if(LCD.mode==="clean"){ const wx=Math.round(LCD.W*(1-LCD.modeT/LCD.modeLen)); for(let y=0;y<H;y++){ put(wx,y,ink); put(wx+1,y,ink); } }
    if(LCD.mode==="grow"){ for(let i=0;i<6;i++){ const a=LCD.t*3+i; drawSmall("star", LCD.x+Math.cos(a)*13-2, 15+Math.sin(a)*8-2, ink); } }
    if(LCD.mode==="game"&&LCD.game){ const g=LCD.game;
      if(g.phase==="wait"){ if(Math.floor(LCD.t*3)%2){ put(3,15,ink);put(2,16,ink);put(3,17,ink); put(W-4,15,ink);put(W-3,16,ink);put(W-4,17,ink); } }
      else if(g.win) drawSmall("star", LCD.x-2, 4, ink); }
  }
  for(const f of LCD.fx) drawSmall(f.k, f.x, f.y, ink);
  // blit as a dot-matrix screen with faint unlit dots
  let bg=sc.lcd; if(sc.sleeping&&sc.state==="alive"&&LCD.mode==="idle") bg=mix(bg,ink,.28);
  const ghost=mix(bg,ink,.07);
  ctx.fillStyle=bg; ctx.fillRect(0,0,W*S,H*S);
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ ctx.fillStyle=FB[y*W+x]||ghost; ctx.fillRect(x*S,y*S,S-1,S-1); }
}
/* ---------- left-or-right game ---------- */
function gameStart(onEnd){ LCD.game={round:1,wins:0,phase:"wait",onEnd}; lcdPlay("game",0); }
function gameGuess(side){ const g=LCD.game; if(!g||g.phase!=="wait") return;
  g.turn=Math.random()<.5?-1:1; g.win=g.turn===side; if(g.win) g.wins++; g.phase="show";
  setTimeout(()=>{ if(!LCD.game) return; if(g.round>=5){ const w=g.wins; LCD.game=null; LCD.mode="idle"; g.onEnd&&g.onEnd(w); } else { g.round++; g.phase="wait"; } renderGameBar&&renderGameBar(); }, 900);
}
