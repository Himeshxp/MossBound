// Hand-pixelled masks, with a one-pixel dark keyline around each silhouette.
const itemPixels = {
  medkit:"...ssssss.../...s....s.../.wwwwwwwwww./wrrrrwwrrrrr/wrrrrwwrrrrd/rrrrwwwwrrrd/rrrwwwwwwrrd/rrrrwwwwrrrd/rrrrrwwrrrrd/rdrrrwwrrrdd/.dddddddddd.",
  magnet:".wws....wws./.wss....wss./.sbb....sbb./.hrr....hrr./.hrr....hrr./.hrr....rrd./.hrr....rrd./.whrr..rrdd./..whrrrrdd../...hrrrdd.../....dddd....",
  speed:".....www..../.ws..hrrd.../...sshrwd.../ww..hrwrdd../..sshrwrhrd./ww..hrrrrrhd/..hhrgggrrrd/.hrgggrrrrrd/.wwwwwwwwwws/..bbbbb.bbb.",
  jump:"..wwwss...../..wpppv...../..wpwwv...../..wpvpvs..../..wpvpppss../..ppppppppv./..wwwwwwwws./...gg...gg../....og.og.../...gg...gg../..sssb.sssb.",
  feather:".........wws/.......wwwss/......wwswss/.....wwswssb/....wwws..b./....wwswss../...wwswssb../...wsssb..../..swss....../..ss......../.s........../s...........",
  shield:".....gg...../...ggwwgg.../.ggwsssbogg./gwsswcbbbboo/gwscwcbbbboo/gsccwcbbubbo/.gccwcbuubo./.gscwcbuuoo./..gscbuuoo../...ggbuoo.../.....go.....",
  double:"..ggggg...../.gwwgggo..../gwggoggg..../gwggogggggg./ggggoowwgggo/.gooogggoggo/..oogwggoggo/....gwggoggo/....ggggoggo/.....oggggo./......oooo..",
  armor:".sss....sss./swwsb..bswws/wsbbssssbbsb/sbwsbggbswbb/b.swsggosb.b/..swbggbsb../..bssssbbb../..swbbbbub../..ssbbbubb../..gggooogo../..bbbuubbb..",
  wings:"w..........w/ww........ww/sww......wws/ssww....wwss/.wwws..swww./.sswwsswwss./..wwwggwww../...ssggss.../....s..s....",
  bomb:"........g.g./......oo.w.g/.....g..g.g./....ssbb..../...sbbbb..../..ssbbbuu.../.swbbbbbuu../.swbbbubuu../.sbbbbbuuu../.bbbbbuuuu../..bbuuuuu.../...uuuuu....",
  extra:"..hhh..hhh../.hwwwrhrrrd./hwwhrrrrrrrd/hwhrrrggrrrd/hrrrrrggrrrd/hrrrggggggrd/.rrrggggggd./..rrrgggrd../...rrggdd.../....rrdd..../.....dd.....",
  cloak:".....pppp.../....pwwppv../...pwpvvvp../...ppuuuvv../..ppucucuv../..pvvuuuvvv./..pppggpvvv./.pwpvppvpvv./.ppvvppvpvvv/ppvvvpvvv.vv/pv..vv.v...v",
  freeze:"....gggg..../.....oo...../...wwsssb.../..wscccbub../.wscuwcccub./.wccuwcccub./.wucuwgguub./.sccuccccub./.bscuccbcub./..bscucbub../...bbbbbb..."
};
const itemPalette={w:"#fffdf0",s:"#acdafa",b:"#486193",u:"#262342",g:gold,o:"#c36a30",
  h:"#ff9d95",r:"#fc485c",d:"#9d284e",p:"#c291ff",v:"#7046bd",c:"#36caee"};
function itemSprite(k,x,y,s=1) {
  const rows=itemPixels[k].split("/");
  x=R(x-6*s);
  y=R(y-rows.length*s/2);
  for (const [j,row] of rows.entries())
    for (let i=0;i<row.length;i++) if (itemPalette[row[i]])
      rect(x+i*s-1,y+j*s-1,s+2,s+2,ink);
  sprite(rows,x,y,itemPalette,s);
}
const itemColor=k=>tiers[items[k][1]][2];
const itemMotion=()=>save.quality && !save.reduceMotion;
function itemToken(o) {
  const c=itemColor(o.key),x=o.x,y=o.y+(itemMotion()?Math.sin(time*4+x)*2:0);
  if (save.quality) disc(x,y,15,c+"30");
  if (itemMotion() && save.quality===2 && items[o.key][1]>=2) {
    const phase=time*3+x;
    for(const side of [-1,1]) star(x+side*15*Math.cos(phase),y+side*15*Math.sin(phase),c,0.75);
  }
  panel(x-10,y-10,20,20,ink);
  panel(x-9,y-9,18,18,c);
  panel(x-8,y-8,16,16,"#21334c");
  itemSprite(o.key,x,y);
  if (itemMotion() && Math.sin(time*4+x)>0.6) star(x+8,y-8,cream);
}
function itemRing(x,y,r,c,width=2) {
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.strokeStyle=c;
  ctx.lineWidth=width;
  ctx.stroke();
}
function drawItemEffects() {
  const x=R(p.x),y=R(p.y)-11-heroHover(save.hero,1), motion=itemMotion();
  ctx.save();
  if (effects.magnet && motion) for (const o of loot) {
    if (!o.pull || o.dead || Math.hypot(o.x-x,o.y-y)>magnetRange()) continue;
    const a=Math.atan2(o.y-y,o.x-x);
    for (let i=1;i<=3;i++) rect(o.x+Math.cos(a)*i*5,o.y+Math.sin(a)*i*5,2,2,"#fff3adbb");
  }
  if (effects.shield || stats.guardPoints || flashes.impact) {
    disc(x,y,18,"#65daff32");
    itemRing(x,y,18,flashes.impact?cream:"#84f5ff",flashes.impact?3:1);
    rect(x-12,y-12,5,2,cream);
  }
  if (effects.armor) for (const sign of [-1,1])
    for(let i=0;i<3;i++) {
      rect(x+sign*(12-i)-2,y-5+i*5,5,5,ink);
      rect(x+sign*(12-i)-1,y-5+i*5,3,4,i===1?gold:"#a1bbd5");
      rect(x+sign*(12-i)-1,y-5+i*5,3,1,cream);
    }
  if (effects.wings) for (const sign of [-1,1]) {
    ctx.save();
    ctx.translate(x+sign*6,y);
    ctx.scale(sign,1);
    if (motion) ctx.rotate(flashes.flap?0.95*Math.cos(flashes.flap.left*19):Math.sin(time*8)*0.16);
    sprite(["......ww","....wwws","..wwwss.",".wwwss..","wwssww..","wssws...","sss....."],0,-12,itemPalette,2);
    ctx.restore();
  }
  if (motion && effects.speed && Math.abs(p.u)>80)
    for(let i=0;i<3;i++) rect(x-p.face*(13+i*4)-5,y+9-i*4,10,1,"#87ffb8cb");
  if (motion && effects.feather && p.v>0)
    for(let i=0;i<4;i++) star(x+Math.sin(i*4+time*3)*14,y+12-(i*7+time*28)%26,cream,0.55);
  for (const [k,f] of Object.entries(flashes)) {
    const a=f.left/f.total,u=motion?1-a:0.5;
    ctx.globalAlpha=motion?Math.min(1,a*3):1;
    if (k==="bomb") {
      disc(f.x,f.y,itemValue("bomb"),"#ff892638");
      itemRing(f.x,f.y,itemValue("bomb"),gold);
      itemRing(f.x,f.y,itemValue("bomb")*Math.sqrt(u),cream,4);
      const sparks=[4,8,16][save.quality];
      for(let i=0;i<sparks;i++) {
        const angle=i*2.4, r=u*(48+28*noise(i));
        const dx=f.x+Math.cos(angle)*r,dy=f.y+Math.sin(angle)*r;
        disc(dx,dy,3+a*10,"#cc4128");
        disc(dx,dy-1,2+a*9,"#ff9e28");
        disc(dx-1,dy-2,1+a*6,cream);
        if(motion) star(f.x+Math.cos(angle)*r*1.2,f.y+Math.sin(angle)*r*1.2,gold);
      }
    } else if (items[k]) {
      itemSprite(k,x,y-19-u*16);
      if (k==="medkit" || k==="extra") for(const sign of [-1,1]) {
        const cy=y-18*u;
        rect(x+sign*11-3,cy,7,3,"#65ffa0");
        rect(x+sign*11-1,cy-2,3,7,"#65ffa0");
      }
    }
  }
  ctx.restore();
}
function itemOverlay() {
  if (effects.double) {
    const bands=save.quality?12:3, w=24/bands;
    for(let i=0;i<bands;i++) {
      const c="rgba(255,196,35,"+(0.24*(1-i/bands)**2)+")";
      rect(0,i*w,W,w,c); rect(0,H-i*w-w,W,w,c);
      rect(i*w,0,w,H,c); rect(W-i*w-w,0,w,H,c);
    }
  }
  if (effects.freeze) {
    rect(0,0,W,H,"#62dfff27");
    for(const e of mobs) if(!e.dead && Math.abs(e.x-cam-W/2)<W/2+20) {
      panel(R(e.x-cam)-e.half-2,e.y-e.height-3,e.half*2+4,e.height+4,"#84efff64");
      star(e.x-cam,e.y-e.height-4,cream);
    }
    if(save.quality) for(let i=0;i<28;i++)
      star(i*157%W,(i*73+(itemMotion()?time*13:0))%H,"#d7ffff",0.7);
  }
}
function itemRemaining(k) {
  return items[k][2]?Math.ceil(effects[k])+"S":effects[k]+(k==="extra"?"HP":k==="shield"?"SH":"");
}
function itemHud() {
  let i=0;
  if (stats.guardPoints) {
    hudPlate(6,29,57,15);
    itemSprite("shield",15,36);
    label(stats.guardPoints+"/"+Math.ceil(stats.guardTime)+"S",43,33,1,"#89eeff");
    i++;
  }
  for (const k in effects) if (effects[k]) {
    const x=6+(i%3)*47+(stats.guardPoints && i<3?12:0),y=29+Math.floor(i/3)*17;
    hudPlate(x,y,45,15);
    itemSprite(k,x+8,y+7);
    label(itemRemaining(k),x+30,y+4,1,itemColor(k));
    if (k==="wings") for (let j=0;j<limits.flaps-p.flapsUsed;j++) rect(x+2+j*7,y+13,5,2,cream);
    i++;
  }
  if (flashes.extra) {
    const f=flashes.extra;
    rect(22,7,36*(itemMotion()?f.left/f.total:1),2,gold);
  }
}
let inspected;
const gearNames={reach:"REACH",bounty:"BOUNTY"};
function itemSummary(k) {
  const n=items[k]?.[2] ? limits[k] : itemValue(k);
  return ({
    reach:n+" PX", bounty:n+" COINS", medkit:n+" PERCENT OF MAX HP",
    magnet:magnetRange()+" PX RANGE", shield:n+" POINTS", armor:n+" PERCENT LESS DAMAGE",
    speed:n+" PERCENT FASTER", jump:n+" PERCENT HIGHER",
    double:"2X VALUE FOR "+n+" COINS", bomb:n+" PX RADIUS",
    extra:n+" HP EACH / "+limits.maxExtra+" HP LIMIT",
    wings:n+" PERCENT SLOWER FALL / "+limits.flaps+" FLAPS PER LANDING / "+limits.lift+" PX/S LIFT",
    feather:n+" PERCENT SLOWER FALL",freeze:"BOSSES MOVE "+limits.bossSlow+" PERCENT SLOWER",
    cloak:"ENEMIES STOP TRACKING YOU"
  })[k];
}
function infoCard(k,x,y,w,h,c) {
  const hit=q=>Math.abs(q.x-x)<w/2 && q.y>=y && q.y<y+h;
  const hot=keyboardFocus?focusIndex===buttons.length:hit(pointer);
  buttons.push({option:true,hit,run:()=>{
    inspected=k;
    state="itemDetail";
  }});
  panel(x-w/2,y,w,h,hot?cream:c);
  panel(x-w/2+2,y+2,w-4,h-4,hot?"#355679":"#21152d");
  disc(x+w/2-10,y+10,6,c);
  label("i",x+w/2-10,y+6,1,ink);
}
function gearCard(x,i,rank) {
  const k=gearKeys[i],c=items[k]?itemColor(k):gold;
  infoCard(k,x,108,118,85,c);
  if (items[k]) {
    itemSprite(k,x,131,2);
    label(tiers[items[k][1]][0],x,147,1,c);
  }
  else pickup(x,138,i-4);
  label(items[k]?.[0] || gearNames[k],x,159,1,c);
  label(gearStat(k,rank),x,171);
  const status=save.reserved===k?"EQUIPPED":save.storedItems.includes(k)?"STORED":"";
  label("LV "+rank+"/3  "+status,x,183,1,status?gold:"#b0d7ec");
}
let pickupLock;
function itemDetail() {
  const k=inspected,def=items[k],c=def?itemColor(k):gold;
  backdrop(def?.[0] || gearNames[k]);
  const description=def?.[3] || (k==="reach"?"EXTENDS COIN PICKUP RANGE.":"BONUS COINS PER NON BOSS KILL.");
  const summary=itemSummary(k);
  const width=Math.max(300,description.length*6,summary.length*(summary.length<=37?10:6));
  captionBox(288,125,width+28,111,67);
  if (def) itemSprite(k,288,99,4);
  else pickup(288,99,k==="reach"?0:1);
  label(def?tiers[def[1]][0]:"PERMANENT GEAR",288,132,2,c);
  label(description,288,155);
  label(summary,288,170,summary.length<=37?2:1,c);
  if (def) {
    const rule=def[2]?itemValue(k)+" SEC / REFRESHES ON PICKUP":
      ({shield:"REFILLS TO CAP",double:"ADDS TO REMAINING COINS",extra:"LASTS ALL RUN"})[k] || "INSTANT";
    label(rule,288,198);
  }
  const i=gearKeys.indexOf(k),rank=save.upgrades[i],cost=shopPrice("upgrade",i);
  label("LV "+rank+"/3   "+gearStat(k,rank)+(cost?" TO "+gearStat(k,rank+1):" MAX"),288,211,1,gold);
  if (def) {
    const held=save.reserved, equipped=held===k, stored=save.storedItems.includes(k);
    const note=equipped ? "EQUIPPED" : stored ? "STORED" : "BUY AND EQUIP";
    label(note+(held && !equipped?" / STORE "+items[held][0]:"")+
      (exclusions[3].includes(k)?" / NO HARDCORE":""),288,225);
    label(k==="double"?"PACK "+reserveDoublerUses()+" COINS":k==="bomb"?"AUTO USE NEAR FOES":k==="medkit"?"AUTO USE WHEN HURT":"AUTO USE IN PLAY",286,244,1,gold);
    const action=equipped?"UNEQUIP":stored?"EQUIP":pickupPrice(k);
    button(action,286,270,132,()=> {
      if (pickupLock?.key===k && t < pickupLock.until) return;
      pickupLock={key:k,until:t+0.32};
      if (equipped || stored) equipPickup(k,held);
      else buyPickup(k);
    },equipped || stored);
  }
  label("WALLET "+save.wallet,288,66,1,gold);
  label("UPGRADE",437,244,1,gold);
  button(cost??"MAX",437,270,126,()=>purchaseRank(i,rank));
  button("BACK",138,270,126,()=>state="shop");
}
