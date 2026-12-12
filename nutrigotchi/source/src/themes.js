/* =========================================================
   Color schemes and shell patterns
   ========================================================= */
const SCHEMES={
  bubblegum:{name:"Bubblegum", shell:"#ff8fb7", shell2:"#ffd1e3", lcd:"#cfe8c4", ink:"#1f3324", accent:"#ff4f8b", page:"#fff0f6", line:"#2a1f27"},
  lagoon:{name:"Lagoon", shell:"#4fc3c8", shell2:"#b5f1f0", lcd:"#d6f0e0", ink:"#143338", accent:"#ff7a45", page:"#eafaf9", line:"#14303a"},
  lemon:{name:"Lemonade", shell:"#ffd84d", shell2:"#fff1a8", lcd:"#e2ecc6", ink:"#2e2a12", accent:"#ff7a2f", page:"#fffbe6", line:"#2e2a12"},
  grape:{name:"Grape Soda", shell:"#9b7fe6", shell2:"#d9ccff", lcd:"#dfe6cf", ink:"#231b3d", accent:"#ff5fae", page:"#f4f0ff", line:"#231b3d"},
  mint:{name:"Mint Chip", shell:"#7fd8a4", shell2:"#c9f2d9", lcd:"#e8f3dc", ink:"#18331f", accent:"#e8475f", page:"#effbf3", line:"#18331f"},
  sunset:{name:"Sunset", shell:"#ff9966", shell2:"#ffd0b3", lcd:"#f4e6c9", ink:"#3a1e12", accent:"#d9366f", page:"#fff3eb", line:"#3a1e12"},
  retro:{name:"Retro Gray", shell:"#c9c6bd", shell2:"#e6e3db", lcd:"#b7c49a", ink:"#2b3320", accent:"#d0453b", page:"#f2f0ea", line:"#2b2b2b"},
  midnight:{name:"Midnight", shell:"#3a3f6b", shell2:"#565d99", lcd:"#9bb08f", ink:"#10170f", accent:"#ffb627", page:"#15172a", line:"#8f96e0", dark:true}
};
// Each pattern is a pixel tile: [width, height, list of [x,y,w,h]]
const PATTERNS={
  none:{name:"Plain", tile:null},
  dots:{name:"Dots", tile:[16,16,[[3,3,3,3],[11,11,3,3]]]},
  stripes:{name:"Stripes", tile:[12,12,[[0,0,12,4]]]},
  checker:{name:"Checks", tile:[16,16,[[0,0,8,8],[8,8,8,8]]]},
  gingham:{name:"Gingham", tile:[16,16,[[0,0,8,16,.5],[0,0,16,8,.5]]]},
  hearts:{name:"Hearts", tile:[20,20,[[5,6,2,1],[8,6,2,1],[4,7,7,2],[5,9,5,1],[6,10,3,1],[7,11,1,1]]]},
  stars:{name:"Stars", tile:[22,22,[[6,3,1,7],[3,6,7,1],[5,5,3,3],[16,14,1,3],[15,15,3,1]]]},
  zigzag:{name:"Zigzag", tile:[16,10,[[0,0,2,2],[2,2,2,2],[4,4,2,2],[6,6,2,2],[8,4,2,2],[10,2,2,2],[12,0,2,2],[14,0,2,2]]]},
  sprinkles:{name:"Sprinkles", tile:[24,24,[[3,4,4,2],[14,2,2,4],[19,12,4,2],[8,14,2,4],[2,19,4,2],[15,19,2,3]]]},
  plaid:{name:"Plaid", tile:[24,24,[[0,4,24,3,.6],[0,15,24,2,.6],[4,0,3,24,.6],[15,0,2,24,.6],[16,16,1,1]]]},
  waves:{name:"Waves", tile:[16,8,[[0,4,4,2],[4,2,4,2],[8,0,4,2],[12,2,4,2]]]}
};
function patternCss(id, color, scale=2){
  const P=PATTERNS[id]; if(!P||!P.tile) return "none";
  const [w,h,rects]=P.tile;
  const body=rects.map(([x,y,rw,rh,o])=>`<rect x='${x}' y='${y}' width='${rw}' height='${rh}' fill='${color}'${o?` fill-opacity='${o}'`:""}/>`).join("");
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='${w*scale}' height='${h*scale}' viewBox='0 0 ${w} ${h}' shape-rendering='crispEdges'>${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
function currentScheme(){ const st=db.style; const S={...(SCHEMES[st.scheme]||SCHEMES.bubblegum)};
  if(st.shell){ S.shell=st.shell; S.shell2=shift(st.shell,0,-10,18); } if(st.accent) S.accent=st.accent; return S; }
function applyStyle(){
  const S=currentScheme(), r=document.documentElement.style, st=db.style;
  const set=(k,v)=>r.setProperty(k,v);
  set("--page",S.page); set("--shell",S.shell); set("--shell2",S.shell2); set("--lcd",S.lcd); set("--ink",S.ink); set("--accent",S.accent); set("--line",S.line); set("--bezel",S.dark?"#0a0b16":S.line);
  set("--text", S.dark?"#f2efff":S.line); set("--muted", S.dark?"#a9a6c8":mix(S.line,"#ffffff",.42)); set("--card", S.dark?"#23264a":"#ffffff");
  set("--pattern", patternCss(st.pattern, S.shell2));
  set("--pagepat", st.everywhere ? patternCss(st.pattern, S.dark?mix(S.page,"#ffffff",.06):mix(S.page,S.shell,.25)) : "none");
  if(S.dark) document.documentElement.dataset.dark=""; else delete document.documentElement.dataset.dark;
  const m=document.querySelector('meta[name="theme-color"]'); if(m) m.content=S.page;
}
