// Input preferences use physical key codes. Aliases are editable like primary keys.
const keyDefaults = {
  left: ["KeyA","ArrowLeft"], right: ["KeyD","ArrowRight"],
  jump: ["Space","KeyW","ArrowUp"], run: ["ShiftLeft","ShiftRight"],
  fire: ["KeyJ"], use: ["KeyE"], pause: ["KeyP"], restart: ["KeyR"],
  mute: ["KeyM"], fullscreen: ["KeyF"]
};
const keyTitles = {left:"LEFT",right:"RIGHT",jump:"JUMP",run:"RUN",fire:"ATTACK",
  use:"INTERACT",pause:"PAUSE",restart:"RESTART",mute:"MUTE",fullscreen:"FULLSCREEN"};
const keyActions = {jump:"SPACE",fire:"FIRE",use:"E",pause:"P",mute:"M",fullscreen:"F"};
let inputType = "keyboard", captureKey, settingsTab = 0, settingMessage = "", messageUntil = 0;
const pressedCodes = new Set();
function activeInput(type) {
  inputType = type;
  touchUI = type === "touch";
}
function keyName(code) {
  return code.replace(/^Key|^Digit|^Arrow/, "").replace("Numpad","NUM ")
    .replace("Control","Ctrl").replace(/(Shift|Ctrl|Alt|Meta)(Left|Right)/,"$2 $1")
    .replace("Backquote","Grave").toUpperCase();
}
function assigned(code) {
  return Object.keys(keyDefaults).find(k => save.bindings[k].includes(code));
}
function controlHint(key) {
  if (inputType === "pad") return ({left:"D PAD",right:"STICK",jump:"A",run:"RB",use:"Y",fire:"X / RT",pause:"START"})[key];
  if (touchUI) return key.toUpperCase();
  return keyName(save.bindings[key][0]);
}
function settingNote(text) {
  settingMessage = text;
  messageUntil = t + 2.5;
}
function handleKeys(e) {
  activeInput("keyboard");
  if (state === "name") return typeName(e);
  if (pendingFull && state === "play") {
    pendingFull = false;
    if (e.code !== "Escape" && assigned(e.code) !== "fullscreen") fullscreen(true);
  }
  const code = e.code;
  if (captureKey) {
    e.preventDefault();
    if (e.repeat) return;
    if (code === "Escape") { captureKey = null; return; }
    const [key,index] = captureKey;
    const taken = assigned(code);
    if (taken && save.bindings[key][index] !== code) {
      settingNote("ALREADY USED FOR " + keyTitles[taken]);
      return;
    }
    if (!code || /^(Meta|Unidentified|Power|F5$|F11$|F12$)/.test(code)) {
      settingNote("SYSTEM KEY   CHOOSE ANOTHER");
      return;
    }
    save.bindings[key][index] = code;
    captureKey = null;
    settingNote("BINDING SAVED");
    persist();
    return;
  }
  if (e.metaKey || (e.ctrlKey && !assigned("ControlLeft") && !assigned("ControlRight"))) return;
  const key = assigned(code);
  if (key==="restart" && (state==="play" || state==="pause")) {
    if (e.shiftKey && !e.repeat && !e.ctrlKey && !e.altKey && launchAt<0) {
      e.preventDefault();
      restartCurrent();
    }
    return;
  }
  if (code === "Escape") {
    if (!e.repeat) action("ESC");
    return;
  }
  if (state === "play") {
    if (!key) return;
    e.preventDefault();
    pressedCodes.add(code);
    if (!e.repeat && keyActions[key]) action(keyActions[key]);
    return;
  }
  if (e.repeat) return;
  if (state === "pause" && ["pause","mute","fullscreen"].includes(key)) return action(keyActions[key]);
  if (["mute","fullscreen"].includes(key) && !/^(Arrow|Enter|Space|Key[WASD])/.test(code)) return action(keyActions[key]);
  const nav = code.replace("Key","").replace("Arrow","").toUpperCase();
  if (["ENTER","SPACE","LEFT","RIGHT","DOWN","UP","W","A","S","D","I"].includes(nav)) action(nav);
}
function liveKeys() {
  const result = {};
  for (const [id,k] of Object.entries({LEFT:"left",RIGHT:"right",SPACE:"jump",SHIFT:"run"})) {
    result[id] = {get isDown() {return save.bindings[k].some(code => pressedCodes.has(code));}};
  }
  return result;
}

const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
const canFull = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
let requesting = false, pendingFull = false, manualFull = false;
async function fullscreen(auto = false, released = false) {
  if (requesting || (auto && (!save.autoFull || isFull()))) return;
  if (!canFull()) return settingNote("FULLSCREEN UNAVAILABLE IN THIS BROWSER");
  if (!released && !auto && !isFull() && touchUI && !navigator.userActivation?.isActive) {
    manualFull = true;
    return;
  }
  const root = document.documentElement;
  requesting = true;
  try {
    if (isFull()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    }
  } catch {
    settingNote("FULLSCREEN BLOCKED BY BROWSER");
  } finally { requesting = false; }
}
function preferFullscreen() {
  if (typeof document === "undefined" || !save.autoFull || !canFull() || isFull()) return;
  if (navigator.userActivation && !navigator.userActivation.isActive) pendingFull = true;
  else fullscreen(true);
}
function setPref(key, value) {
  save[key] = value;
  persist();
  fx("select");
}

function keyboardPage() {
  backdrop("KEYBOARD");
  captionBox(288,68,450,193);
  let row = 0;
  for (const [key,codes] of Object.entries(save.bindings)) {
    const x = row < 5 ? 64 : 295, y = 91 + 35*(row%5);
    label(keyTitles[key],x+34,y-3,1,"#9de6ff");
    const width = 148/codes.length;
    codes.forEach((code,i) => {
      const cx = R(x+73+width*(i+0.5));
      const waiting = captureKey?.[0] === key && captureKey[1] === i;
      button("",cx,y,width,() => {captureKey = [key,i]; messageUntil = 0;},waiting);
      const text = (key==="restart" ? "SHIFT + " : "") + (waiting ? "?" : keyName(code));
      const parts = text.length*6 > width-9 ? [text.slice(0,6),text.slice(6)] : [text];
      parts.forEach((part,j) => label(part,cx,y-4+(parts.length>1 ? j*9-4 : 0),1,waiting ? ink : cream));
    });
    row++;
  }
  label(t < messageUntil ? settingMessage : captureKey ? "PRESS A KEY   ESC CANCELS" :
    "SELECT A KEY TO CHANGE IT   ESC BACK   MOUSE ALSO ATTACKS",288,251,1,gold);
  button("RESET KEYS",196,276,166,() => {
    save.bindings = structuredClone(keyDefaults);
    captureKey = null;
    settingNote("DEFAULT KEYS RESTORED");
    persist();
  });
  button("BACK",382,276,140,() => {captureKey=null;state="settings";});
}

const gameSizes=mobileScreen ? [60,70,80,85,90,95,100] : [60,70,80,90,100];
function settingsPage() {
  backdrop("SETTINGS");
  captionBox(370,65,282,223);
  const tabs = ["GENERAL","CONTROLS","GRAPHICS","AUDIO","ACCESS"];
  if (settingsTab === 4) label("ACCESSIBILITY",370,72,1,gold);
  tabs.forEach((text,i) => button(text,136,91+i*36,144,() => {
    settingsTab=i;
    messageUntil=0;
  },settingsTab===i));
  button("BACK",136,272,144,() => state=back);
  rect(218,76,1,211,"#416380");
  const line = (text,y,color="#a8e5fa") => label(text,370,y,1,color);
  const option = (name,y,fn,on=false) => button(name,370,y,258,fn,on);
  const toggle = (key,name,y) => option(name+(save[key]?" ON":" OFF"),y,()=>setPref(key,!save[key]),save[key]);
  if (settingsTab === 0) {
    if (canFull()) {
      toggle("autoFull","AUTO FULLSCREEN",98);
      option(isFull()?"EXIT FULLSCREEN":"ENTER FULLSCREEN",139,()=>fullscreen());
    } else line("THIS BROWSER USES WINDOWED PLAY",114);
    toggle("autoFire","AUTO FIRE",177);
    line("MANUAL ATTACKS ARE ALWAYS AVAILABLE",194);
    button("TERMS",304,222,125,()=>state="terms");
    button("CREDITS",436,222,125,()=>state="credits");
    if (testing && !activity) option("DEBUG",262,openDebug);
  } else if (settingsTab === 1) {
    option("KEYBOARD",98,()=>{state="keyboard";messageUntil=0;});
    option("TOUCH LAYOUT",139,openLayout);
    line("CONTROLLER",174,gold);
    ["STICK OR D PAD   MOVE     RB   RUN","A   JUMP     X OR RT   ATTACK",
      "Y   INTERACT     START   PAUSE","A   SELECT     B   BACK"].forEach((s,i)=>line(s,194+16*i,cream));
    line("INPUT SWITCHES AUTOMATICALLY",265);
  } else if (settingsTab === 2) {
    line("GRAPHICS QUALITY",87,gold);
    ["LOW","MEDIUM","HIGH"].forEach((s,i)=>button(s,280+i*90,121,90,()=>setPref("quality",i),save.quality===i));
    line(["STATIC SKY   MINIMAL EFFECTS","FEWER PARTICLES AND WATER EFFECTS","FULL SCENERY AND EFFECTS"][save.quality],153);
    line("GAME SIZE",175,gold);
    for (const dir of [-1,1]) pageArrow(370+dir*109,205,dir,()=>{
      const i=gameSizes.indexOf(save.gameSize);
      setPref("gameSize",gameSizes[(i+dir+gameSizes.length)%gameSizes.length]);
    });
    const canvas=document.querySelector("#playfield canvas");
    label(canvas.clientWidth+"X"+canvas.clientHeight,370,196,2);
    line(save.gameSize===100?"FIT SCREEN":save.gameSize+" PERCENT OF SCREEN",218);
    toggle("showFPS","SHOW FPS",254);
  } else if (settingsTab === 3) {
    for (const [key,name,y] of [["volume","SOUND EFFECTS",126],["music","MUSIC",193]]) {
      line(name+"   "+save[key]+" / 10",y-32,gold);
      for (const dir of [-1,1]) pageArrow(370+dir*109,y,dir,()=>{
        save[key]=clamp(save[key]+dir,0,10);
        save.mute=false;
        syncVolume();
        persist();
        fx("select");
      });
      for (let i=0;i<10;i++) rect(291+i*16,y-6,13,12,i<save[key]&&!save.mute ? gold : "#48667e");
    }
    option(save.mute?"UNMUTE ALL":"MUTE ALL",251,mute,save.mute);
  } else {
    toggle("reduceMotion","REDUCE MOTION",99);
    line("LESS FLASHING AND DECORATIVE MOTION",126);
    toggle("contrast","HIGH CONTRAST",164);
    line("DARKEN BACKGROUNDS DURING PLAY",192);
    toggle("tips","CONTROL TIPS",233);
    line("BOSS AND HAZARD WARNINGS STAY ON",260);
  }
  if (t<messageUntil) line(settingMessage,282,gold);
}


let agreed=false;
function termsPage() {
  const first=state==="agreement";
  backdrop("TERMS & CONDITIONS");
  captionBox(288,68,436,176);
  const lines=[
    "PLAY & PROGRESS",
    "PLAY FOR PERSONAL USE. DO NOT DISRUPT THE GAME.",
    "USE A NICKNAME. KEEP PERSONAL DETAILS OUT OF YOUR NAME.",
    "WE SAVE YOUR NAME / SETTINGS / SCORES / PROGRESS",
    "AND PURCHASES LOCALLY. GOOGLE SIGN IN ALSO SAVES PROGRESS",
    "ON NETLIFY UNDER YOUR GOOGLE ID. GUEST SAVES ARE LOCAL ONLY.",
    "THE GAME LOADS PHASER FROM JSDELIVR WHICH RECEIVES YOUR IP.",
    "COPYRIGHT & REPORTS",
    "MOSSBOUND AND THIRD PARTY WORKS BELONG TO THEIR OWNERS.",
    "DO NOT COPY OR REDISTRIBUTE WITHOUT PERMISSION UNLESS",
    "THE LICENSE OR LAW ALLOWS IT. REPORT SUSPECTED INFRINGEMENT",
    "TO THE DEVELOPERS WITH THE WORK AND PROOF OF OWNERSHIP."
  ];
  lines.forEach((text,i)=>label(text,288,78+i*14,1,i===0||i===7?gold:cream));
  if (!first) return button("BACK",288,268,152,()=>state="settings");
  button("   I AGREE",188,268,162,()=>{agreed=!agreed;focusIndex=agreed?1:0;},agreed);
  panel(126,260,15,15,ink,2);
  rect(128,262,11,11,cream);
  if (agreed) {
    for(let i=0;i<4;i++) rect(129+i,267+i,2,2,"#096948");
    for(let i=0;i<7;i++) rect(132+i,270-i,2,2,"#096948");
  }
  if (agreed) button("CONTINUE",388,268,162,()=>{
    if (!agreed || state!=="agreement") return;
    save.termsVersion=1;
    state="menu";
    persist();
  },true);
  else label("CONTINUE",388,262,2,"#98a9b6");
}
function creditsPage() {
  backdrop("CREDITS");
  captionBox(288,69,404,173);
  label("DEVELOPERS",288,79,1,gold);
  label("HIMESH KUMAR & NISHANT KUMAR",288,93,2,cream);
  label("SOUND EFFECTS",288,120,1,gold);
  label("PIXABAY.COM / ELEVENLABS.IO",288,135,"compact");
  label("MODELS & ASSETS",288,162,1,gold);
  label("KENNEY.NL",288,177,"compact");
  label("SPECIAL THANKS",288,202,1,gold);
  label("OPENAI GPT ASTRA",288,216,2,cream);
  button("BACK",288,268,152,()=>state="settings");
}
