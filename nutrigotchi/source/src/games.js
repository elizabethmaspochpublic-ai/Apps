/* =========================================================
   Minigames on the little screen. Each costs one token.
   A game: start(g), tick(g,dt), draw(g,sc,bottom,ink), input(g,v), info(g), controls
   ========================================================= */
const GAME_DUR=30;
function gameRun(type, onEnd){ const g={type, onEnd, score:0, t:0}; GAMES[type].start(g); LCD.game=g; lcdPlay("game",0); }
function gameEnd(g, score, won){ if(LCD.game!==g) return; LCD.game=null; LCD.mode="idle"; g.onEnd&&g.onEnd(score, won); }
const fx=(k,x,y)=>LCD.fx.push({k,x,y,vy:-6,life:.9});
const GAMES={
  lr:{ name:"Left or Right", desc:"Guess which way your creature will turn. Win 3 of 5 rounds.", best:"rounds",
    controls:[["left","Left",-1],["right","Right",1]],
    start(g){ g.round=1; g.phase="wait"; },
    input(g,v){ if(g.phase!=="wait") return; g.turn=Math.random()<.5?-1:1; g.win=g.turn===v; if(g.win){ g.score++; fx("heart",LCD.W/2-2,8); } g.phase="show";
      setTimeout(()=>{ if(LCD.game!==g) return; if(g.round>=5) return gameEnd(g, g.score, g.score>=3); g.round++; g.phase="wait"; gameInfo(); }, 900); gameInfo(); },
    info:g=>`ROUND ${g.round}/5 · ★${g.score}`,
    draw(g,sc,bottom,ink){ const W=LCD.W; const show=g.phase==="show";
      drawCreature(sc, W/2, bottom, {flip:show&&g.turn<0, mouth:show?(g.win?"happy":"sad"):"flat", closed:!show&&LCD.blinking});
      if(!show && Math.floor(LCD.t*3)%2){ drawSmall("left",1,13,ink); drawSmall("right",W-6,13,ink); }
      if(show) drawSmall(g.win?"star":"x", W/2-2, 3, ink); } },
  catch:{ name:"Snack Catch", desc:"Slide left and right to catch fruit and veg. Dodge the sweets! Catch 10 to win.", best:"snacks",
    controls:[["left","Left",-1],["right","Right",1]], hold:true,
    start(g){ g.x=LCD.W/2; g.items=[]; g.spawn=0; g.miss=0; g.hold=0; g.chomp=0; },
    tick(g,dt){ const W=LCD.W, H=LCD.H; g.t+=dt; g.chomp=Math.max(0,g.chomp-dt);
      g.x=Math.max(6,Math.min(W-6,g.x+g.hold*dt*24));
      g.spawn-=dt; if(g.spawn<=0){ g.spawn=Math.max(.5,1-g.t*.016); const good=Math.random()<.7; g.items.push({x:Math.round(rnd(2,W-6)), y:-5, good, k:good?pick(["apple","carrot"]):pick(["donut","candy"])}); }
      const rows=SPECIES[LCD.scene.pet.species][LCD.scene.stage], w=rows[0].length, top=H-3-rows.length+3, sp=10+g.t*.35;
      for(const it of g.items){ it.y+=sp*dt;
        if(!it.done && it.y+4>=top && it.y<top+4 && Math.abs(it.x+2-g.x)<=w/2){ it.done=true; g.chomp=.35;
          if(it.good){ g.score++; fx("heart",g.x-2,top-6); } else { g.miss++; fx("x",g.x-2,top-6); } gameInfo(); } }
      g.items=g.items.filter(it=>!it.done&&it.y<H);
      if(g.t>=GAME_DUR||g.miss>=3) gameEnd(g, g.score, g.score>=10); },
    input(g,v){ g.hold=v; },
    info:g=>`★${g.score} · ✕${g.miss}/3 · ${Math.max(0,Math.ceil(GAME_DUR-g.t))}s`,
    draw(g,sc,bottom,ink){ for(const it of g.items) spr(SMALL[it.k], it.x, Math.round(it.y), {o:ink});
      drawCreature(sc, g.x, bottom, {mouth:g.chomp>0?"open":"happy", flip:g.hold<0, bob:g.hold&&Math.floor(LCD.t*8)%2}); } },
  copy:{ name:"Copy Cat", desc:"Watch the moves, then copy them in order. Each round adds one more. Reach 5 to win.", best:"moves",
    controls:[["left","Left",-1],["up","Jump",0],["right","Right",1]],
    start(g){ g.seq=[pick([-1,0,1])]; g.phase="show"; g.i=0; g.wait=.8; g.act=null; },
    tick(g,dt){ if(g.act){ g.act.t+=dt; if(g.act.t>.45) g.act=null; }
      if(g.phase==="show"){ g.wait-=dt; if(g.wait<=0){ if(g.i<g.seq.length){ g.act={v:g.seq[g.i],t:0}; g.i++; g.wait=.7; } else { g.phase="input"; g.i=0; gameInfo(); } } }
      else if(g.phase==="good"||g.phase==="fail"){ g.wait-=dt; if(g.wait<=0){ if(g.phase==="fail") return gameEnd(g, g.score, g.score>=5);
        g.seq.push(pick([-1,0,1])); g.phase="show"; g.i=0; g.wait=.6; gameInfo(); } } },
    input(g,v){ if(g.phase!=="input") return; g.act={v,t:0};
      if(v===g.seq[g.i]){ g.i++; if(g.i===g.seq.length){ g.score=g.seq.length; g.phase="good"; g.wait=.9; fx("star",LCD.W/2-2,6); } }
      else { g.phase="fail"; g.wait=1.1; fx("x",LCD.W/2-2,6); } gameInfo(); },
    info:g=>g.phase==="input"?`YOUR TURN · ${g.i}/${g.seq.length}`:g.phase==="fail"?"OOPS!":`WATCH · LEVEL ${g.seq.length}`,
    draw(g,sc,bottom,ink){ const W=LCD.W, a=g.act; const dx=a?a.v*4:0, bob=a&&a.v===0?-3:0;
      drawCreature(sc, W/2+dx, bottom, {flip:a&&a.v<0, bob, mouth:g.phase==="fail"?"sad":g.phase==="good"?"happy":"flat", closed:false});
      if(a) drawSmall(a.v<0?"left":a.v>0?"right":"up", W/2-2, 2, ink);
      if(g.phase==="input") for(let k=0;k<g.seq.length;k++) put(W/2-g.seq.length+k*2, 1, k<g.i?ink:mix(LCD.scene.lcd,ink,.3)); } }
};
