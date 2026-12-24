// Use separate pointers so movement and a held jump can overlap.
const mobileScreen = !!globalThis.matchMedia?.("(pointer: coarse)").matches;
let touchUI = false;
const fingers = new Map();
const touchHeld = (key) => {
  for (const entry of fingers.values()) if (entry.key === key) return true;
  return false;
};
// Coordinates are in Phaser's fitted 576 x 324 playfield, independent of CSS size.
function defaultLayout(mobile = mobileScreen) {
  const centers = mobile ? [45,115,391,461,531] : [36,101,409,474,539];
  return ["left","right","use","fire","jump"].map((key,i) => ({
    key, x:centers[i], y:mobile?279:289, size:mobile?62:54, opacity:75
  }));
}
let selectedPad = "jump", dragging = null, draftPads;
function controls() {
  return save.touchPads.filter(({key}) =>
    key === "fire" ? save.weapon !== null && !outside :
    key === "use" ? nearby() || outside : true);
}
function hitPad(list,q) {
  return list.find(b=>Math.max(Math.abs(q.x-b.x),Math.abs(q.y-b.y)) <= b.size/2+2);
}
function pressPad(q) {
  const b = hitPad(controls(),q);
  if (!b) return;
  const {key} = b;
  fingers.set(q.id,{key,q});
  if (key === "jump") {
    buffer = 0.17;
    p.touchJump = true;
  }
  if (key === "fire") attack();
  if (key === "use") useDoor();
}
function updatePads() {
  if (state !== "play") {
    fingers.clear();
    return;
  }
  for (const [id, entry] of fingers) {
    if (!entry.q.isDown) fingers.delete(id);
    else if (entry.key === "left" || entry.key === "right") {
      const pad = hitPad(save.touchPads,entry.q);
      if (pad && ["left","right"].includes(pad.key)) entry.key = pad.key;
    }
  }
}
function drawPads(edit = false) {
  for (const {key,x,y,size,opacity} of edit ? draftPads : controls()) {
    const down = !edit && touchHeld(key);
    ctx.save();
    const a = x-size/2, b = y-size/2;
    if (edit && key === selectedPad) {
      for (const u of [a-3,a+size-6]) for (const v of [b-3,b+size-6]) {
        rect(u,v===b-3?v:v+7,9,2,gold);
        rect(u===a-3?u:u+7,v,2,9,gold);
      }
    }
    ctx.globalAlpha = Math.min(1,opacity/100 + (down ? 0.22 : 0));
    panel(a,b,size,size,down ? gold : "#132843",9);
    const color = down ? ink : cream;
    if (key === "left" || key === "right") {
      const scale = Math.floor(size/16);
      sprite(["...w...", "..ww...", ".ww....", "wwwwwww", ".ww....", "..ww...", "...w..."],
        x-R(3.5*scale),y-R(3.5*scale),{w:color},scale,key==="right");
    } else {
      const font = size>=52 ? 2 : 1;
      label(key.toUpperCase(),x,y-3.5*font,font,color);
    }
    ctx.restore();
  }
}
function openLayout() {
  draftPads = structuredClone(save.touchPads);
  dragging = null;
  state = "layout";
}
function grabPad(q) {
  const pad = hitPad(draftPads,q);
  if (!pad || dragging) return;
  selectedPad = pad.key;
  dragging = {pad,id:q.id,dx:q.x-pad.x,dy:q.y-pad.y};
}
function movePad(b,x,y,size=b.size) {
  const r = size/2+4;
  x = clamp(R(x),r,W-r);
  y = clamp(R(y),100+r,H-r);
  if (draftPads.some(o=>o!==b && Math.max(Math.abs(x-o.x),Math.abs(y-o.y))<(o.size+size)/2+5)) {
    settingNote("MOVE BUTTONS APART");
    return;
  }
  Object.assign(b,{x,y,size});
  messageUntil=0;
}
function editLayout() {
  if (back==="pause") world();
  else {
    sky(0,0);
    grass(0,233,W,100);
    hero(288,233,1,1,false,false);
  }
  rect(0,0,W,H,"#09132944");
  panel(4,3,W-8,81,ink);
  const pad = draftPads.find(b=>b.key===selectedPad);
  label(selectedPad.toUpperCase(),62,18,2,gold);
  for (const dir of [-1,1]) {
    pageArrow(199+dir*57,27,dir,()=>movePad(pad,pad.x,pad.y,clamp(pad.size+4*dir,38,86)));
    pageArrow(365+dir*57,27,dir,()=>pad.opacity=clamp(pad.opacity+5*dir,20,100));
  }
  label("SIZE",199,13);
  label(pad.size,199,26,2,gold);
  label("OPACITY",365,13);
  label(pad.opacity,365,26,2,gold);
  button("SAVE",506,23,106,()=>{save.touchPads=draftPads;save.customPads=true;persist();state="settings";},true);
  button("RESET",506,61,106,()=>{draftPads=defaultLayout();dragging=null;});
  button("BACK",62,61,108,()=>state="settings");
  label(t<messageUntil?settingMessage:"DRAG ANY BUTTON   BACK DISCARDS CHANGES",282,60,1,"#9de6ff");
  drawPads(true);
}
