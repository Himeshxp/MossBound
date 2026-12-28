const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-!?/.&i%+:,@";
const glyphs = [
  "0e11111f111111",
  "1e11111e11111e",
  "0f10101010100f",
  "1e11111111111e",
  "1f10101e10101f",
  "1f10101e101010",
  "0f10101711110f",
  "1111111f111111",
  "1f04040404041f",
  "0702020212120c",
  "11121418141211",
  "1010101010101f",
  "111b1515111111",
  "11191513111111",
  "0e11111111110e",
  "1e11111e101010",
  "0e11111115120d",
  "1e11111e141211",
  "0f10100e01011e",
  "1f040404040404",
  "1111111111110e",
  "11111111110a04",
  "11111115151b11",
  "11110a040a1111",
  "11110a04040404",
  "1f01020408101f",
  "0e11131519110e",
  "040c040404040e",
  "0e11010204081f",
  "1e01010e01011e",
  "02060a121f0202",
  "1f10101e01011e",
  "0e10101e11110e",
  "1f010204080808",
  "0e11110e11110e",
  "0e11110f01010e",
  "0000001f000000",
  "04040404040004",
  "0e110102040004",
  "01010204081010",
  "00000000000606",
  "0c12140c151209",
  "04000c0404040e",
  "19190204081313",
  "0004041f040400",
  "00040400040400",
  "00000000060604",
  "0e11171517100e",
];
// Precompute the bitmap font so HUD updates do not parse hex per pixel row.
const fontRows = glyphs.map(glyph =>
  Array.from({length: 7}, (_, j) => parseInt(glyph.slice(j * 2, j * 2 + 2), 16)),
);
// Intermediate 8 x 11 menu glyphs. Align strokes to whole pixels.
const menuX=[0,2,3,5,6,8],menuY=[0,1,3,5,6,8,10,11];
const compactX=[0,1,2,4,5,6],compactY=[0,1,3,4,5,6,8,9];
function menuTextWidth(text) { return String(text).length*10-2; }
function label(str, x, y, s = 1, c = cream, pad = 0) {
  str = String(str);
  if (s==="compact" || s==="banner" || (s===2 && !pad && state!=="play" && state!=="dying")) {
    const small=s==="compact", xs=small?compactX:menuX, ys=small?compactY:menuY;
    x=R(x-(small?str.length*7-1:menuTextWidth(str))/2);
    if (!small) y+=2;
    for (const ch of str) {
      const glyph=fontRows[letters.indexOf(ch)];
      if (glyph) for(let j=0;j<7;j++) for(let i=0;i<5;i++) {
        if(glyph[j] & (16>>i)) rect(x+xs[i],y+ys[j],
          xs[i+1]-xs[i],ys[j+1]-ys[j],typeof c==="function"?c(j):c);
      }
      x+=small?7:10;
    }
    return;
  }
  // A single dark baseline keeps small captions readable over scenery.
  const shade=state!=="menu" && s===1 && !pad && c!==ink;
  x = R(x - ((str.length * 6 - 1) * s) / 2);
  for (let ch of str) {
    let glyph = fontRows[letters.indexOf(ch)];
    if (glyph)
      for (let j = 0; j < 7; j++) {
        let bits = glyph[j];
        for (let i = 0; i < 5; i++)
          if (bits & (16 >> i)) {
            if (shade && !(glyph[j+1] & (16 >> i))) rect(x+i,y+j+1,1,1,"#0a1729");
            rect(
              x + i * s - pad,
              y + j * s - pad,
              s + 2 * pad,
              s + 2 * pad,
              typeof c === "function" ? c(j) : c,
            );
          }
      }
    x += 6 * s;
  }
}
function panel(x, y, w, h, c, r = 4) {
  rect(x + r, y, w - 2 * r, h, c);
  rect(x, y + r, w, h - 2 * r, c);
  rect(x + 2, y + 2, w - 4, h - 4, c);
}
let pointer, purchaseFlash;
// Coin purchases and free rewards share a beveled frame, with distinct faces.
const claimButton = Symbol("CLAIM");
function rewardFace(action, x, y, w, hot) {
  const claim = action === claimButton;
  const left = R(x - w / 2);
  if (!claim && save.wallet < action) {
    const title = String(action);
    panel(left, y - 13, w, 30, "#363e4a");
    panel(left, y - 14, w, 28, hot ? "#d5dce1" : "#858e9a");
    panel(left + 2, y - 12, w - 4, 24, hot ? "#606975" : "#505966");
    rect(left + 6, y - 11, w - 12, 2, "#77808b");
    sprite(["..ggg..",".g...g.",".g...g.","ggggggg","ggg.ggg","ggg.ggg","ggggggg"],
      x - title.length * 5 - 12, y - 7, {g:"#c0c8d1"}, 2);
    label(title, x + 11, y - 7, 2, "#e0e4ea");
    return;
  }
  const clock = save.reduceMotion ? 0 : t;
  const phase = clock * 3 + x * 0.03 + y * 0.05;
  const glow = hot ? 4 : 2 + R(Math.sin(phase));
  panel(left-glow,y-14-glow,w+2*glow,31+glow*2,claim?"#ff896644":"#ffb92838",6);
  panel(left,y-12,w,30,claim?"#a22c28":"#bf581c");
  panel(left,y-14,w,29,hot?"#ffffff":claim?"#ffdf9b":"#ffed83");
  const face = claim ? (hot?"#ffc585":"#ffad68") : hot?"#ffe969":"#ffcb33";
  panel(left+2,y-12,w-4,25,face);
  rect(left+4,y+6,w-8,6,claim?"#e96d48":"#ffa71a");
  rect(left+5,y-11,w-10,3,claim?"#ffda9c":"#ffef86");
  if (!save.reduceMotion) {
    const beam = R(((clock * 0.52 + x * 0.003 + y * 0.002) % 1) * (w + 120)) - 30;
    for (let j = 0; j < 11; j++) {
      const dx = beam - j;
      if (dx > 4 && dx < w - 16) rect(left + dx, y - 10 + j * 2, 10, 2, "#fff9bc77");
    }
  }
  if (claim) {
    label("CLAIM",x,y-7,2,"#481520");
    for (const side of [-1,1]) {
      const cx=x+side*R(w/2-13);
      star(cx,y,"#d4491c",1.55);
      star(cx,y,"#fff8cc",1.1+side*0.2*Math.sin(phase));
    }
  } else {
    const title=String(action);
    drawCoin(R(x-title.length*5-5),y,false);
    label(title,x+11,y-7,2,"#56250c");
  }
  star(left + 5, y + 7, cream, 0.7 + 0.25 * Math.sin(phase));
  star(left + w - 5, y - 10, "#fffdea", 1 + 0.4 * Math.cos(phase));
}

function purchaseEffects() {
  if (!purchaseFlash || save.reduceMotion) return;
  const { x, y, start, screen } = purchaseFlash;
  const age = (t - start) / 0.55;
  if (age >= 1 || state !== screen) {
    purchaseFlash = null;
    return;
  }
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI) / 6;
    star(
      x + Math.cos(angle) * (24 + age * 32),
      y + Math.sin(angle) * (9 + age * 18) - age * 13,
      i % 2 ? cream : gold,
      1 - age,
    );
  }
}

function pageArrow(x, y, dir, run) {
  const hit = q => Math.hypot(q.x - x, q.y - y) <= 21;
  const hot = keyboardFocus ? buttons.length === focusIndex : hit(pointer);
  buttons.push({ hit, run, option: true });
  disc(x, y + 2, 18, "#822e23");
  y += hot ? (pointer.isDown ? 1 : -2) : 0;
  disc(x, y, 18, hot ? cream : "#ff762b");
  disc(x, y, 15, hot ? "#ae411b" : ink);
  sprite(["xxx....", ".xxx...", "..xxx..", "...xxx.", "....xxx", "...xxx.", "..xxx..", ".xxx...", "xxx...."],
    x - (dir > 0 ? 6 : 8), y - 9, { x: hot ? cream : "#ff8838" }, 2, dir < 0);
}

let recentPurchase;
function button(name, x, y, w, run, bright = false, icon = false) {
  // The hit area never moves when the face lifts or presses down.
  const baseY = y;
  const hitWidth = w - 4;
  const hit = (q) => Math.abs(q.x - x) < hitWidth / 2 && q.y >= baseY - 16 && q.y <= baseY + 18;
  const selected = keyboardFocus && buttons.length === focusIndex;
  const hovered = !keyboardFocus && hit(pointer);
  const hot = selected || hovered;
  const price = typeof name === "number";
  const claim = name===claimButton;
  const screen=state;
  const activate = () => {
    if (state!==screen) return;
    if (price && recentPurchase && recentPurchase.screen===state && recentPurchase.x===x &&
        recentPurchase.y===baseY && t-recentPurchase.at<0.32) return;
    const before = save.wallet;
    run();
    if (price && save.wallet<before) recentPurchase={screen,x,y:baseY,at:t};
    if ((price && save.wallet < before) || (claim && save.wallet > before)) purchaseFlash = { x, y: baseY, start: t, screen: state };
  };
  buttons.push({ hit, run: activate, option: true });
  w -= 10;
  if (price || claim) {
    const lift = hot && (claim || save.wallet >= name) ? (pointer.isDown ? 1 : -1) : 0;
    return rewardFace(name, x, baseY + lift, w, hot);
  }
  drawMenuButton(name,x,y,w,bright,icon,hot,hovered && pointer.isDown);
}
function drawMenuButton(name,x,y,w,bright,icon,hot,pressed){
  const baseY=y;
  const isBack = name === "BACK",
    a = x - w / 2;
  const red = isBack || name === "END RUN" || name === "RESET DATA" || name === "ERASE ALL";
  const c = bright && !red ? ink : cream;
  const rim = hot ? cream : red ? "#87233d" : bright ? "#9d521d" : "#142b44";
  const face = red
    ? hot
      ? "#e94953"
      : "#c73149"
    : bright
      ? hot
        ? "#ffe685"
        : "#ffce49"
      : hot
        ? "#247890"
        : "#305672";
  const shine = red ? "#ff9091" : bright ? "#fff2a9" : "#6393ac";

  y += pressed ? 2 : hot ? -1 : 0;
  panel(a, baseY - 10, w, 25, red ? "#7d253b" : bright ? "#ab6226" : "#162e49", 5);
  panel(a, y - 12, w, 24, rim, 5);
  panel(a + 2, y - 10, w - 4, 20, face);
  rect(a + 6, y - 9, w - 12, 2, shine);
  rect(a + 5, y + 8, w - 10, 1, "#0d1b3322");
  if (hot && w >= name.length * 12 + 20) {
    rect(a + 4, y - 3, 2, 5, c);
    rect(a + w - 6, y - 3, 2, 5, c);
  }
  label(name, x + (isBack ? 11 : icon ? 9 : 0), y - 8, 2, c);
  if (isBack)
    sprite(
      ["...w....", "..ww....", ".ww.....", "wwwwwwww", ".ww.....", "..ww....", "...w...."],
      x - 30,
      y - 7,
      { w: cream },
      2,
    );
  if (icon)
    for (let i = 0; i < 6; i++)
      rect(x - name.length * 5 - 10 + i * 2, y - 9 + i * 1.4, 2, 16 - i * 2.8, c);
}
// Hand-drawn, 14-pixel emblems for the home screen.
const homeEmblems = {
  shop: ["...gggggggg...","..goooooooog..","..wwrrwwrrww..",".wwwrrwwrrwww.",".wwrrrwwrrrww.","wwwwrrwwrrwwww","sssrddssddrsss",".os..oooo..so.",".ogwwowwo..go.",".ogssosso..go.",".oooooooggggo.",".gggggggooooo.","..o........o.."],
  quests: [".........gg...","..wwwwwwwwog..",".wswwwwwwwoog.",".ssssssssssgg.","..gwwwwwwws...","..gwwbbbwws...","..gwwwwwwws.v.","..gwbbbbwsvv..","..gwwwwwsvv...",".ggwwwwsvv....","goggggovs.....","gggggggooo....",".ooooooo......"],
  map: ["..........rr..","...gg.ww.rrrr.",".wwwggwwwrwwr.","gwwwggwwwrrrr.","gwwbggwwwwrrg.","gwbbgvvvwwrwg.","gvvwgwwbbwwwg.","gwvvvwwwbbvvg.","gwwwgwwggvvwg.","gwwwgwwwgwwwg.","gwwgggwwgwwgg.","ggg..gggggg...", ".......gg....."],
  mastery: ["...gggggggg...",".ggwggggggoo..","gg.gwgggggo.gg","go.gwgggggo.og","go.ggggggoo.og",".gg.oggggo.gg.","...g.oggo.g...","......go......",".....gggo.....","....ggggoo....","...bbbbbbbb...","..ubbggggbbu..","..uuuuuuuuuu.."],
  arcade: ["..ww......ww..","..ssww..wwss..","....sswwss....","......ss......","..bbbbbbbbbb..",".bssbbbbbbssb.","bsswwwbbbbbsbb","bsbwkwbbbbrbbb","bsbwwwbbgrrbbb","bsbbbbbbbbbbbb","bbbuuuuuuuubbb","bbu........ubb"],
  expedition: ["......ww......",".....wssw.....","....wwsssw....","...wwswsww..w.","..wwsbbbbswwsw","..sbbvvbbbsbss",".sbbvvvbbvvvbb","sbvvvggvvvsvvb","vvvvgoggvvvvvv","vvvvgooggvvvvv","vvgggooooggvvv","..oooooooogg.."],
  bosses: ["w............w","ww..........ww","gsw..rrrr..wsg","gwwrrrrrrrrwwg",".ggrrrrrrrrgg.","..rddrrrrddr..",".rdkkkrrkkkdr.",".rdggdrrdggdr.",".rrrddrrddrrr.","..rdkkkkkkdr..","..ddwkkkkwdd..","...dwddddwd...",".....dddd....."],
  settings: [".....wwww.....","..ww.wssw.ww..",".wsswwsswwssw.",".wssssssssssw.","..wssbbbbssw..","wwssbkuuubssww","wsssbkuuubsssw","wsssbkuuubsssw","ssbsbbuuubssbs","..bssbbbbssb..",".ssbssssssbss.",".bbssssssssbb.","..bb.bssb.bb..",".....bbbb....."]
};
const homePalette={w:"#fff7da",s:"#a6e2f3",b:"#46769f",u:"#244267",k:ink,
  r:"#ff6c54",d:"#b33850",g:"#ffcf49",o:"#af592c",v:"#58cb80"};
function homeIcon(id,x,y) {
  // Snap shared pixel edges so compact icons stay sharp.
  const rows=homeEmblems[id], step=12/7;
  for (const pad of [1,0]) rows.forEach((row,j)=>{
    const top=R((j-rows.length/2)*step),bottom=R((j+1-rows.length/2)*step);
    for(let i=0;i<row.length;i++) {
      if(row[i]===".") continue;
      const left=R(i*step),right=R((i+1)*step);
      rect(x-12+left-pad,y+top-pad,right-left+2*pad,bottom-top+2*pad,pad?ink:homePalette[row[i]]);
    }
  });
}
function rewardDot(x,y) {
  disc(x,y,8,ink);
  disc(x,y,6,gold);
  label("!",x,y-4,1,ink);
}
function guestDot(x,y) {
  if (cloudSave.active) return;
  disc(x,y,6,ink);
  disc(x,y,4,gold);
  rect(x-2,y-2,3,2,cream);
}
function homeButton(id,name,x,y,run,colors,side=false,ready=false) {
  const w=side?(mobileScreen?62:54):(mobileScreen?210:204);
  const h=side?(mobileScreen?50:46):(mobileScreen?38:34);
  const hit=q=>Math.abs(x-q.x)<w/2 && Math.abs(y-q.y)<h/2+2;
  const hot=keyboardFocus?focusIndex===buttons.length:hit(pointer);
  buttons.push({hit,option:true,run:()=>{if(state==="menu") run();}});
  const left=x-w/2,top=y-h/2;
  const [face,edge,light]=colors;
  const lift=hot?(pointer.isDown?2:-2):0;
  panel(left,top+4,w,h,ink,6);
  panel(left+2,top+3,w-4,h-1,edge,5);
  const dy=top+lift;
  panel(left,dy,w,h,hot?cream:ink,6);
  panel(left+2,dy+2,w-4,h-4,face,5);
  rect(left+6,dy+3,w-12,2,light);
  rect(left+6,dy+h-5,w-12,3,edge);
  if (hot) panel(left+3,dy+3,w-6,h-6,"#ffffff14");
  if (side) {
    homeIcon(id,x,y-5+lift);
    label(name,x,y+10+lift,1,cream);
    if(ready) rewardDot(left+w-5,dy+5);
    return;
  }
  const text=id==="arcade"?ink:cream;
  panel(left+4,dy+(h-26)/2,31,26,"#14263b44");
  homeIcon(id,left+20,y+lift);
  label(name,x+10,y-8+lift,2,text);
  for(let j=-4;j<=4;j++) rect(left+w-13-Math.abs(j),y+j+lift,3,1,text);
}
function menu() {
  sky(0, false);
  for (let i = 0; i < 4; i++) {
    let x = 314 + i * 17 + Math.sin(t * 1.4 + i) * 3,
      y = 39 + Math.sin(i * 12 + t) * 5 + i * 4;
    rect(x, y, 3, 1, ink);
    rect(x + 3, y + 1, 2, 1, ink);
    rect(x + 5, y, 3, 1, ink);
  }
  pine(544, 215, 161, "#164858", "#206461");
  pine(494, 213, 106, "#1b5858", "#28786a");
  pine(575, 233, 202, "#102d44", "#173f4c");
  for (let i = 0; i < 24; i++)
    disc(
      399 + i * 9,
      219 + Math.sin(i * 3) * 8 - (i > 11 ? 14 : 0),
      11 + R(noise(i) * 9),
      i % 2 ? "#236f52" : "#348449",
    );
  ctx.save();
  ctx.translate(350, 213);
  ctx.scale(2, 2);
  grass(0, 0, 130, 70);
  ctx.restore();
  for (let i = 0; i < 62; i++) {
    let a = 350 + R(noise(i + 101) * 220),
      b = 215 + R(noise(i + 43) * 16);
    rect(a, b, 5, 4, b < 221 ? "#ddf67a" : "#62bd44");
    if (i % 5 === 0)
      for (let j = 0; j < noise(i) * 17; j++) {
        let xx = a + R(3 * Math.sin(j));
        rect(xx, 230 + j * 5, 3, 6, "#155343");
        rect(xx + (j % 2 ? -4 : 2), 229 + j * 5, 5, 5, j % 2 ? "#279255" : "#47ae45");
      }
  }
  for (let i = 0; i < 11; i++) flower(356 + noise(i) * 213, 213, [cream, gold, "#ff7853"][i % 3], 2);
  hero(439, 214, 4, -1, false, false);
  for (let i = 0; i < 6; i++)
    star(370 + noise(i) * 114, 92 + noise(i + 8) * 99, cream, Math.sin(t * 3 + i) > 0.3 ? 1 : 0.5);
  let bx = 373 + Math.cos(t) * 9,
    by = 125 + Math.sin(2 * t) * 6;
  sprite(["gg...gg", "gogkgog", ".ggkgg.", ".ogkgo."], bx, by, { g: gold, o: "#fa692f", k: ink }, 2);
  for (let i = 0; i < 9; i++) pine(i * 14 - 26, 343, 154 - i * 11, "#10374a", "#195154");
  for (let i = 0; i < 65; i++)
    disc(i * 10, 333 + Math.sin(i * 0.18 - 2) * 9, 15 + R(noise(i) * 12), "#102a3c");
  const x = 223;
  for (let [dy, pad, c] of [
    [0, 3, ink],
    [0, 1, (j) => (j < 4 ? cream : j === 4 ? "#ffe594" : "#ffce48")],
  ])
    label("STOMPWOOD", W / 2, 26 + dy, 4, c, pad);
  sprite(
    ["......ggg", "ggg..ggg", ".ggggg...", "....g....", "....g...."],
    W / 2 - 12,
    11,
    { g: "#205342" },
    3,
  );
  const resume=save.run;
  if (resume) button("CONTINUE",439,90,134,()=>start(resume.level,true),true,true);
  homeButton("arcade","ARCADE MODE",x,122,()=>choose(0),["#ffd04c","#cc7522","#fff9b9"]);
  homeButton("expedition","CHALLENGE MODE",x,172,()=>state="expedition",["#147d77","#0c4556","#51dfbb"]);
  homeButton("bosses","BOSSES",x,222,()=>state="bosses",["#b04355","#702a47","#ff9480"]);
  homeButton("settings","SETTINGS",x,272,()=>{
    back="menu";
    state="settings";
  },["#365d7d","#203b5b","#7fbad5"]);
  const slate=["#244560","#142d49","#5589a4"];
  homeButton("shop","SHOP",44,80,()=>state="shop",slate,true,roster.some(skinReady));
  homeButton("map","MAP",44,141,()=>{
    mapPage=Math.floor(save.open/3);
    state="levels";
  },slate,true);
  homeButton("quests","QUESTS",44,202,openQuests,slate,true,questCatalog.some(questReady));
  homeButton("mastery","MASTERY",44,263,()=>{
    masteryPage=roster.indexOf(save.hero);
    state="mastery";
  },slate,true);
  wallet();
  panel(407, 226, 60, 18, ink);
  label(heroes[save.hero][0], 437, 232, 1, gold);
  const profileWidth=Math.max(148, save.player.length*12+20);
  button(save.player, 437, 264, profileWidth, () => (state = "profile"));
  guestDot(437+profileWidth/2-7,253);
  panel(392, 284, 90, 17, ink);
  label("PROFILE", 437, 289);
  for (let i = 0; i < (save.reduceMotion ? 0 : save.quality*18); i++)
    rect((noise(i) * W + t * 7) % W, (noise(i + 6) * H + t * 4) % H, 2, 2, "#ffffafbb");
}
// Stamp the coin once at each angle. The rim stays bright even edge-on.
const coinArt=[
  "....kkkkk....",
  "..kkwwwwwkk..",
  ".kwwhhhhhygk.",
  ".kwhgoooogak.",
  "kwhgoyhyyoagk",
  "kwhoyhwhyyogk",
  "khgohwwwhooak",
  "khgoyhwhyoogk",
  "kygoyyhygooak",
  "kyagoyygoagak",
  ".kgagoooagak.",
  ".kaggyyygack.",
  "..kcaagaack..",
  "...kkccckk...",
  ".....kkk....."
];
const coinFrames=new Map();
function drawCoin(x,y,spin) {
  const phase=t*4+x*0.015;
  const width=spin && itemMotion() ? [3,5,9,11,13,13,13][R(Math.abs(Math.cos(phase))*6)] : 13;
  if (!coinFrames.has(width)) {
    const pal={k:"#592339",c:"#ad451b",a:"#ec7810",o:"#c4550c",g:"#ffb414",y:"#ffe241",h:"#fff78a",w:"#fffde1"};
    const tile=document.createElement("canvas");
    tile.width=width; tile.height=15;
    const pen=tile.getContext("2d");
    coinArt.forEach((row,j)=>{
      for(let i=0;i<width;i++){
        const key=row[R(i*12/(width-1))];
        if (key===".") continue;
        pen.fillStyle=pal[width<=5 && j>0 && j<13 ? (i===0 || i===width-1?"k":i===1?"h":"g") : key];
        pen.fillRect(i,j,1,1);
      }
    });
    coinFrames.set(width,tile);
  }
  ctx.drawImage(coinFrames.get(width),R(x)-(width>>1),R(y)-7);
  if (spin && itemMotion() && save.quality===2 && Math.cos(phase)>0.97) star(x-4,y-5,cream,0.8);
}
function pickup(x, y, type, spinning = false) {
  if (type === 0) {
    drawCoin(x,y,spinning);
  } else if (type === 1) {
    if (spinning) disc(x, y, 10, "#18205bbd");
    sprite(
      ["..ww..", ".wccw.", "wcbbbw", ".cbbd.", "..dd.."],
      x - 9,
      y - 8,
      { w: cream, c: "#68f7ff", b: "#139bea", d: "#3d56c1" },
      3,
    );
  }
}
function drawArrival() {
  if (!arrival || state !== "play" || save.reduceMotion || !save.quality) return;
  const age = t - arrival.at;
  if (age >= 0.64) return;
  const u = age / 0.64, out = 1 - (1 - u) ** 3;
  const x = R(p.x), y = R(p.y) - 12;
  const color = arrival.revived ? "#68ffce" : gold;
  ctx.save();
  ctx.globalAlpha = 1 - u;
  // An expanding halo breaks into alternating stars and rising motes.
  for (let i = 0; i < 32; i += 3-save.quality) {
    const a = i * Math.PI / 16 + u * 0.7;
    const r = 8 + out * (i % 4 ? 22 : 34);
    const dx = R(Math.cos(a) * r), dy = R(Math.sin(a) * r * 0.72);
    if (i % 4 === 0) star(x + dx, y + dy - 12 * u, i % 8 ? color : cream, 1.25 - u);
    else rect(x + dx, y + dy, 2, 2, color);
  }
  for (let i = -3; i <= 3; i++) {
    const h = (20 + (i * i * 13) % 29) * (1 - u);
    rect(x + i * 6, y + 12 - 38 * u - h, 2, h, i % 2 ? color : cream);
  }
  ctx.restore();
}
function drawLift(b) {
  const x = R(b.x), y = R(b.y), w = b.w;
  rect(x + 2, y + 2, w - 4, 8, "#453456");
  rect(x, y, w, 5, "#d57937");
  rect(x, y, w, 2, "#fff3a2");
  for (const edge of [x + 2, x + w - 8]) {
    rect(edge, y, 6, 8, gold);
    rect(edge + 2, y + 3, 2, 2, "#814231");
    rect(edge, y + 8, 6, 2, "#6afaff");
  }
  for (let i = 12; i < w - 10; i += 6) rect(x + i, y + 6, 3, 2, "#9582aa");
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const dx = b.dx ? side * (5 - i) : side * i;
      rect(x + w / 2 + dx - 1, y + (b.dx ? 6 : 4) + i, 2, 2, "#91ffff");
      if (b.dx) rect(x + w / 2 + dx - 1, y + 6 - i, 2, 2, "#91ffff");
    }
}

// Keep the dark outline and bright cutting edge on every terrain palette.
const spikePalettes = {
  thorn:    {k:"#141e24",w:"#ffffdc",h:"#e0fa79",r:"#80bf39",d:"#276239"},
  ember:    {k:"#280f23",w:"#ffffd2",h:"#ffce59",r:"#ff5627",d:"#a42727"},
  rune:     {k:"#17102d",w:"#fffaff",h:"#e5cbff",r:"#ae80f4",d:"#563195"},
  desert:   {k:"#341829",w:"#fffbd2",h:"#ffe08a",r:"#e5883e",d:"#903731"},
  festival: {k:"#34142e",w:"#fff7ce",h:"#ffcf62",r:"#ff4863",d:"#971c47"},
  ice:      {k:"#0d2245",w:"#ffffff",h:"#c0faff",r:"#64d7ff",d:"#2a63b2"},
  horror:   {k:"#180d21",w:"#ffead4",h:"#ffa39d",r:"#ec3155",d:"#8c1745"},
  lava:     {k:"#210f22",w:"#fff8cb",h:"#ffb743",r:"#ff3e1d",d:"#861632"},
  moon:     {k:"#16132e",w:"#ffffff",h:"#eae7ff",r:"#adacee",d:"#594f9c"},
  marsh:    {k:"#122124",w:"#fffed2",h:"#e7ff72",r:"#8bdb4c",d:"#2e7260"},
  forge:    {k:"#26192a",w:"#fff4cb",h:"#ffd478",r:"#dc8343",d:"#8b4234"},
  aurora:   {k:"#101d38",w:"#ffffff",h:"#a4fff8",r:"#2be2bd",d:"#4160a6"},
  crown:    {k:"#251435",w:"#fffbd5",h:"#ffe082",r:"#f7ad31",d:"#953979"}
};
const spikeBlade=[
  "....k....","...kwk...","...kwk...","..kkwkk..","..kwhdk..","..kwhdk..",
  ".kkwhrkk.",".kwhrrdk.",".kwhrrdk.",".khrrrdk.","kkhrrrdkk","kwhrrrddk",
  "khrrrdddk","krrrddddk","kkkkkkkkk"
];
const spikedTrap=[
  "..........k..........",".........kwk.........","..kk.....kwk.....kk..",
  "..kwkk..kwhdk..kkwk..","...kwrkkkrrrkkkrdk...","...kkrdrddddddrdkk...",
  ".....kdkkkkkkkdk.....","....krkkrrrrrkkdk....","...kkdkrkwwwkrkdkk...",
  ".kkwrkkrkwwwkrkkdrkk.","kwhhrdkrkkwkkrkdrhhwk",
  ".kkdrkkrkkkkkrkkrwkk.","...kkdkrkkwkkrkdkk...","....krkkrrrrrkkdk....",
  ".....kdkkkkkkkdk.....","...kkrdrddddddrdkk...","...khrkkkrrrkkkrdk...",
  "..kwkk..kdhwk..kkwk..","..kk.....kwk.....kk..",".........kwk.........",
  "..........k.........."
];
function drawHazard({kind,x,y,count}) {
  const colors=spikePalettes[kind] || spikePalettes.thorn;
  if (["moon","rune","forge","horror"].includes(kind)) {
    sprite(spikedTrap,x-10,y-10,colors);
    return;
  }
  const left=x-count*9, top=y-(kind==="thorn"?5:8);
  for(let i=0;i<count*2;i++) {
    const a=left+i*9;
    sprite(spikeBlade,a,top,colors);
    if(kind==="thorn") continue;
    rect(a,y+4,9,3,colors.k);
    rect(a+1,y+4,7,3,colors.d);
    rect(a+1,y+4,3,2,colors.r);
  }
  // Extend the bases down to the floor, including short grass spikes.
  rect(left-1,y+7,count*18+2,5,colors.k);
  for(let a=left;a<left+count*18;a+=6)
    for(let j=0;j<3;j++) rect(a+2-j,y+8+j,3,1,colors.h);
}
function paintTerrain(b) {
  if (!b.thin) {
    ctx.save();
    ctx.globalAlpha = 0.48;
    for (let j = 1; j < b.w / T; j++) {
      let x = b.x + j * T,
        n = noise(x);
      if (m.biome) {
        if (m.biome !== "desert" && j % 2 && b.y < 270) trailProp(m.biome, x, b.y, n);
        continue;
      }
      if (n > 0.8 && b.y < 270) pine(x, b.y, 42 + n * 52, "#145154", "#247457");
      if (n < 0.52 && b.y < 270) flower(x, b.y, n < 0.26 ? cream : "#ff8c46");
    }
    ctx.restore();
    if (b.h === 72) {
      rect(b.x, b.y, b.w, 126, "#1c2339");
      for (let j = 10; j < b.w; j += 36) {
        rect(b.x + j, b.y + b.h - 3, 6, 130 - b.h, "#42364e");
        disc(b.x + j, b.y + 107, 12, "#ffab352a");
        rect(b.x + j, b.y + 103, 4, 7, gold);
      }
    }
  }
  if (m.bridges.includes(b.a / T)) bridge(b);
  else grass(b.x, b.y, b.w, Math.min(b.h, H - b.y + 4), b.thin, theme);
}
let stillSky;
function world() {
  let scroll = R(cam);
  if (outside) vaultArt();
  else if (save.quality === 0 || save.reduceMotion) {
    const key = m.biome ?? theme;
    if (stillSky?.key !== key) {
      const canvas = document.createElement("canvas");
      canvas.width = W;
      canvas.height = H;
      const screen = ctx;
      ctx = canvas.getContext("2d");
      if (m.biome) skyline(m.biome,0);
      else sky(0,theme);
      ctx = screen;
      stillSky = {key,canvas};
    }
    ctx.drawImage(stillSky.canvas,0,0);
  } else if (m.biome) skyline(m.biome, scroll);
  else sky(scroll, theme);
  atmosphere(scroll);
  rect(0, 0, W, H, save.contrast ? "#07102fb0" : "#0c163b55");
  ctx.save();
  ctx.translate(-scroll, 0);
  for (let b of blocks) {
    // Cached terrain includes 40px of foliage beyond either edge.
    if (b.x-40 > scroll + W || b.x + b.w+40 < scroll) continue;
    if (b.lift) drawLift(b);
    else {
      // Bake static platforms with their foliage once as they enter view.
      if (!b.tile) {
        const tile = document.createElement("canvas");
        tile.width = b.w + 80;
        tile.height = Math.max(108, Math.min(H - b.y, b.h === 72 ? 130 : b.h + 5) + 104);
        const screen = ctx;
        ctx = tile.getContext("2d");
        ctx.translate(40 - b.x, 104 - b.y);
        paintTerrain(b);
        ctx = screen;
        b.tile = tile;
      }
      ctx.drawImage(b.tile, b.x - 40, b.y - 104);
    }
  }
  props();
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (save.quality && !save.reduceMotion) for (let tile of m.mills) {
    if (Math.abs(tile * T - scroll - W / 2) < W / 2 + 60) mill(tile * T, floorAt(tile) * T);
  }
  ctx.restore();
  for (const spike of m.spikes) {
    const [x, , n] = spike;
    if (x * T < scroll + W && (x + n) * T > scroll) drawHazard(hazardPose(m, spike, time));
  }
  if (!inArena()) for (const o of loot) {
    if (o.dead || o.x <= scroll - 15 || o.x >= scroll + W + 15) continue;
    if (o.key) itemToken(o);
    else pickup(o.x, o.y + (save.reduceMotion || !save.quality ? 0 : Math.sin(time * 4 + o.x) * 2), o.type, true);
  }
  if (!inArena()) for (const e of mobs) if (!e.dead && e.x > scroll - 30 && e.x < scroll + W + 30) monster(e);
  threats();
  drawRaid();
  if (!outside) {
    let a = m.flag * T,
      b = floorAt(m.flag) * T;
    if (mode < 2 && !activity) {
      rect(a, b - 51, 4, 51, ink);
      rect(a + 4, b - 48, 23, 15, checkpoint ? gold : "#ed4050");
      star(a + 14, b - 41, cream);
    }
    a = m.end * T;
    b = floorAt(m.end) * T;
    panel(a - 21, b - 63, 42, 66, ink, 8);
    panel(a - 17, b - 59, 34, 62, "#17a9bb", 7);
    panel(a - 13, b - 54, 26, 55, "#85ffdb", 6);
    if (boss?.hp) panel(a - 13, b - 53, 26, 54, "#693456");
    star(a, b - 30 + Math.sin(t * 4) * 4, cream, 2);
    const [cx, cy] = m.chest;
    if (hasTreasureRoom() && !chest && (Math.abs(p.x - cx * T) > 65 || p.y < (cy - 3) * T)) {
      for (let i = -30; i < 30; i += 6) {
        const h = 42 + R(noise(i) * 12);
        rect(cx * T + i, cy * T - h, 6, h, "#292740");
        rect(cx * T + i, cy * T - h, 3, h - 6, "#39314b");
      }
      star(cx * T, cy * T - 22, gold, 1 + Math.sin(t * 4) * 0.35);
    }
  }
  drawArrival();
  drawItemEffects();
  if (state === "dying") drawDefeat();
  else {
    if (p.safe>0 && (save.reduceMotion || Math.floor(time*24)%2))
      ctx.globalAlpha=save.reduceMotion?0.8:0.55;
    if (effects.cloak) ctx.globalAlpha *= 0.55;
    hero(R(p.x), R(p.y), 1, p.face, Math.abs(p.u) > 10, !p.ground);
    ctx.globalAlpha = 1;
  }
  drawWeapons();
  for (const hit of hitLabels) {
    const u=(time-hit.start)/hit.duration;
    if (u<0 || u>=1) continue;
    const y=hit.y-22*u*(2-u);
    ctx.globalAlpha=Math.min(1,(1-u)*4);
    label(hit.text,hit.x,y,1,ink,1);
    label(hit.text,hit.x,y,1,hit.color);
    ctx.globalAlpha=1;
  }
  for (const o of particles) {
    if (!o.smoke) rect(o.x,o.y,3,3,o.c);
    else {
      ctx.globalAlpha=Math.min(0.65,o.life*3);
      const size=R(6-o.life*12);
      rect(o.x,o.y,size,size,o.c);
      ctx.globalAlpha=1;
    }
  }
  ctx.restore();
  itemOverlay();
  if (state==="play" && p.hp>0 && p.hp<=build.hp*0.35) {
    const opacity=0.18+0.22*(1-p.hp/(build.hp*0.35));
    const step=save.quality?1:3;
    ctx.save();
    for(let d=0;d<24;d+=step){
      ctx.globalAlpha=opacity*(1-d/24)**2;
      rect(d,d,W-2*d,step,"#ff3048");
      rect(d,H-d-step,W-2*d,step,"#ff3048");
      rect(d,d+step,step,H-2*(d+step),"#ff3048");
      rect(W-d-step,d+step,step,H-2*(d+step),"#ff3048");
    }
    ctx.restore();
  }
  drawStatus();
  if (state==="routes" || state==="bank") return;
  if (boss?.victory > 0) victoryBanner();
  if (state === "dying") return;
  if (boss?.active && boss.hp && boss.cycle === 0) {
    const y = touchUI ? 58 : 272;
    hudPlate(181,y,214,34);
    label("AFTER THE BOSS LANDS",288,y+6,1,cream);
    label("JUMP ON THE GLOWING PLUS",288,y+19,1,gold);
    return;
  }
  const use = controlHint("use");
  let tip = noticeTime > 0 ? notice : "";
  if (nearby()) tip = use + (outside ? "   OPEN CHEST" : "   ENTER SECRET ROOM");
  else if (outside) tip = use + " AT THE DOOR TO RETURN";
  else if (save.tips && !tip && p.x < 240) {
    if (level === 1) tip = controlHint("jump")+" AGAIN IN AIR";
    else if (save.weapon !== null && time < 4)
      tip = controlHint("fire")+(inputType==="keyboard" ? " OR CLICK" : "")+"   ATTACK AT YOUR HEIGHT";
    else if (level === 0 && time < 6) {
      const move = inputType==="pad" ? "STICK / D PAD" : controlHint("left")+"/"+controlHint("right");
      tip = touchUI ? "HOLD ARROWS TO RUN   TAP JUMP TO LEAP" :
        move+" MOVE   "+controlHint("jump")+" JUMP   "+controlHint("run")+" RUN";
    }
  }
  if (tip && !(touchUI && boss?.active)) {
    const width = tip.length*6+22, y = touchUI ? (milestonesQueue.length?77:58) : 293;
    hudPlate(288-width/2,y,width,21);
    label(tip,288,y+7,1,gold);
  }
}
function drawDefeat() {
  const q = Math.min(1, elapsed / 0.84);
  const floor = Math.min(311, p.y);
  if (save.reduceMotion) {
    ctx.save();
    ctx.globalAlpha = 1-q;
    hero(R(p.x),R(floor),1,p.face,false,false);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(R(p.x - 10 * p.face * q), R(floor - 12 + q * 6 - Math.sin(Math.PI * q) * 29));
  ctx.rotate((-p.face * q * Math.PI) / 2);
  ctx.globalAlpha = q < 0.95 && Math.floor(elapsed * 17) % 2 ? 0.34 : 1;
  hero(0, 12, 1, p.face, false, q < 0.8);
  ctx.restore();
}
function hudPlate(x, y, w, h) {
  panel(x, y, w, h, "#12304bdf", 5);
  rect(x + 6, y, w - 12, 1, "#a9e2ef88");
}
// Queue simultaneous rewards without pausing play or collecting coins automatically.
function drawMilestones() {
  const reward=milestonesQueue[0];
  if(!reward) return;
  if(state==="menu" || state==="quests") { milestonesQueue.length=0; return; }
  if(!["play","between","over","won","bank","routes","activityResult"].includes(state)) return;
  if(reward.start==null) {
    reward.start=t;
    milestoneChime(reward.title==="LEVEL UP");
  }
  const age=t-reward.start;
  if(age>=1.65) { milestonesQueue.shift(); return; }
  const motion=save.quality && !save.reduceMotion;
  const fade=motion?clamp(Math.min(age*8,(1.65-age)*5),0,1):1;
  const y=(state==="play" ? (boss?.active?111:34) : state==="between"?42:1)-R(8*(1-fade));
  const color=reward.title==="LEVEL UP"?gold:"#7affe2";
  const w=Math.max(182,reward.text.length*6+24);
  ctx.save();
  ctx.globalAlpha=fade;
  panel(288-w/2,y,w,34,color,6);
  panel(289-w/2,y+1,w-2,32,"#251633",5);
  label(reward.title,288,y+3,"banner",color);
  label(reward.text,288,y+21);
  for(const dir of [-1,1]) {
    star(288+dir*(w/2-10),y+9,color,1.1);
    if(motion && w<200) for(let i=0;i<6;i++) {
      const u=(age+i/6)%1;
      star(288+dir*(w/2+5+u*21),y+29-u*32+Math.sin(i)*9,i%2?color:cream,1-u);
    }
  }
  ctx.restore();
}
// One horizontal scorecard. Fit the actual digits first, then give the
// remaining space to the stage name. Keep the touch controls clear at x=494.
function drawScoreStrip() {
  const seconds=Math.floor(stats.seconds);
  const timer=Math.floor(seconds/60)+":"+String(seconds%60).padStart(2,"0");
  const difficulty=activity?"MEDIUM":modes[runMode()];
  const armed=weapons[save.weapon] && !outside;
  const fighting=boss?.active && boss.hp;
  let scoreText=activity?activityStatus():points()+" PTS";
  if(!activity && scoreText.length>10) scoreText=String(points());
  const pitch=mobileScreen && timer.length+difficulty.length+scoreText.length<=20 ? 7 : 6;
  const timeWidth=Math.max(42,timer.length*pitch+10);
  const modeWidth=Math.max(51,difficulty.length*pitch+12);
  const scoreWidth=Math.max(63,scoreText.length*pitch+12);
  const stripEnd=mobileScreen?464:474;
  const scoreX=stripEnd-scoreWidth,modeX=scoreX-modeWidth,timeX=modeX-timeWidth;
  const stageEnd=timeX-(armed?57:0);
  const stageWidth=stageEnd-172;
  const height=mobileScreen?18:16;
  function cell(text,left,right,color) {
    const large=mobileScreen && text.length*7<=right-left-6;
    label(text,R((left+right)/2),4+Math.floor((height-(large?9:7))/2),large?"compact":1,color);
  }
  hudPlate(172,4,stripEnd-172,height);
  panel(scoreX,4,scoreWidth,height,"#573619",4);
  rect(scoreX+4,4,scoreWidth-8,1,gold);
  for(const x of armed?[stageEnd,timeX,modeX]:[timeX,modeX]) rect(x,7,1,height-6,"#66849a");
  cell(timer,timeX,modeX,cream);
  cell(difficulty,modeX,scoreX,"#99ebff");
  cell(scoreText,scoreX,stripEnd,"#ffdf72");
  if(armed) weaponStatus(stageEnd,timeX,cell,height);
  let title=activity?activityHeading():stageNumber()+" "+m.name.toUpperCase();
  if(fighting) {
    title=boss.name+" "+boss.hp+"/"+boss.maxHP;
    if(title.length*6>stageWidth-6) title=boss.name+" "+boss.hp;
    if(title.length*6>stageWidth-6) title=boss.name;
    if(title.length*6>stageWidth-6) title=boss.hp+" HP";
  } else if(title.length*6>stageWidth-6) {
    title=activity?activityHeading().replace("   "," "):"STAGE "+stageNumber();
  }
  if(title.length*6>stageWidth-6) title=activity ? (isPractice()?"BOSS":"LEG "+(activity.legs+1)) : String(stageNumber());
  cell(title,172,stageEnd,fighting?gold:cream);
  if(!outside) {
    const progress=fighting?boss.hp/boss.maxHP:clamp(p.x/(m.end*T),0,1);
    rect(176,height+2,stageWidth-8,2,fighting?"#653442":"#425276");
    rect(176,height+2,(stageWidth-8)*progress,2,fighting?"#ff6552":"#68ebbf");
  }
}
function drawStatus() {
  ctx.save();
  if (p.y < 66) ctx.globalAlpha = 0.46;
  hudPlate(6,4,103,22);
  const hpIcon=[".rrr.rrr.","rwwrrrrrr","rwrrrrrrr","rrrrrrrrr",".rrrrrrr.","..rrrrr..","...rrr...","....r...."];
  const shieldIcon=[".ccccccc.",".cwwbbbc.",".cwbbbbc.",".cbbbbbc.",".cbbbbbc.","..cbbbc..","...cbc...","....c...."];
  for(const [icon,y,value,max,color] of [
    [hpIcon,6,p.hp,build.hp,"#ff6066"],[shieldIcon,16,p.shield,build.shield,"#4edbff"]
  ]) {
    sprite(icon,10,y,{w:cream,r:"#ff5366",c:"#91faff",b:"#308cea"});
    rect(22,y+1,36,5,"#466078");
    const fill=36*value/max;
    rect(22,y+1,fill,5,color);
    rect(22,y+1,fill,1,"#ffffff88");
    label(value+"/"+max,82,y);
  }
  if (canAirJump() && p.air) star(105,23,"#8fffff",0.75);
  hudPlate(112,4,56,22);
  const age=t-coinPulse;
  if (itemMotion() && age>=0 && age<0.21) itemRing(121,10,5+25*age,gold,1);
  sprite(["..gggg..",".gyyyyg.","gywwgyyg","gyyggyyg","gyyggyyg",".gyyyyg.","..gggg.."],117,6,{g:"#ef8e11",y:gold,w:cream});
  sprite(["..wwww..",".wccccw.","wccccccb",".cbbbbd.","..cbbd..","...dd..."],117,17,{w:cream,c:"#68f7ff",b:"#139bea",d:"#3d56c1"});
  label(stats.coins,146,6,1,gold);
  label(shards+"/3",146,16);
  drawScoreStrip();
  itemHud();
  const condition = (outside?.m ?? m).condition;
  if (condition) {
    const y=29;
    const title = condition.coins && effects.double ? "3X COINS" : condition.label;
    const text=title+"  "+condition.left+" LEFT", width=text.length*6+10;
    hudPlate(514-width,y,width,15);
    label(text,514-width/2,y+4,1,condition.coins ? gold : "#ffa48a");
  }
  ctx.restore();
}
function draw(q) {
  pointer = q;
  if (state === "layout") return editLayout();
  if (Object.hasOwn(journalScreens,state)) journalScreens[state]();
  else if (state === "quests") questScreen();
  else if (state === "recovery") recoveryScreen();
  else if (state === "itemDetail") itemDetail();
  else if (state==="terms" || state==="agreement") termsPage();
  else if (state==="credits") creditsPage();
  else if (state==="contact") contactPage();
  else if (state === "settings") settingsPage();
  else if (state === "keyboard") keyboardPage();
  else if (state === "name") nameScreen();
  else if (state === "profile") profile();
  else if (testing && state === "debug") debugMenu();
  else if (state === "reset") resetProfileScreen();
  else if (state === "training") training();
  else if (state === "tune") tune();
  else if (state === "armory") armory();
  else if (state === "shop") shop();
  else if (state === "modes") difficulty();
  else if (state === "levels") worldMap();
  else {
    if (state === "menu") menu();
    else world();
    if (!["menu", "play", "dying"].includes(state)) {
      buttons = [];
      if (state === "revive") revivePrompt();
      else if (["between", "over", "won"].includes(state)) results();
      else overlay();
    }
  }
  purchaseEffects();
  drawRewards();
  drawMilestones();
  if (!save.reduceMotion && state === "play" && arrival && !arrival.revived && t - arrival.at < 0.2) {
    const w = W / 2 * (1 - (t - arrival.at) / 0.2) ** 3;
    rect(0, 0, w, H, ink);
    rect(W - w, 0, w, H, ink);
  }
  const spacing=mobileScreen?35:30;
  const soundX=mobileScreen?555:551;
  const iconY=state==="play"?15:17;
  const radius=spacing/2;
  function icon(x, fn) {
    buttons.push({ hit: (q) => Math.abs(q.x - x) < radius && q.y > iconY-radius && q.y < iconY+radius, run: fn });
    const hot = buttons.at(-1).hit(pointer);
    const r=state==="play"?11:mobileScreen?16:13;
    panel(x-r, iconY-r, 2*r, 2*r, hot ? "#32869a" : "#173450eb");
    rect(x - 9, iconY+1-r, 18, 1, hot ? cream : "#7ea6b8");
  }
  const fullX=soundX-spacing;
  if (canFull()) {
    icon(fullX,()=>fullscreen());
    // The four corner brackets face inward when already fullscreen.
    const inset=isFull()?2:7;
    const length=isFull()?4:-4;
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      const x=fullX+dx*inset, y=iconY+dy*inset;
      rect(x-1+Math.min(0,dx*length),y-1,6,2,cream);
      rect(x-1,y-1+Math.min(0,dy*length),2,6,cream);
    }
  }
  icon(soundX, mute);
  sprite(
    ["...w.....", "..ww..w..", "wwww.w.w.", "wwww.w.w.", "wwww.w.w.", "..ww..w..", "...w....."],
    soundX-8,
    iconY-7,
    { w: save.mute ? "#8897a4" : cream },
    2,
  );
  if (save.mute) for (let i = 0; i < 8; i++) rect(soundX-8 + i * 2, iconY+6 - i * 2, 3, 2, "#ff5656");
  if (state === "play") {
    if (touchUI) drawPads();
    const pauseX=canFull()?fullX-spacing:fullX;
    icon(pauseX, () => (state = "pause"));
    rect(pauseX-5, iconY-6, 4, 12, cream);
    rect(pauseX+2, iconY-6, 4, 12, cream);
  }
}
