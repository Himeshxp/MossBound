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

const phoneDisplay = globalThis.StompwoodDisplay;
let phoneFull = phoneDisplay?.isFullscreen();
const isFull = () => phoneDisplay ? phoneFull : !!(document.fullscreenElement || document.webkitFullscreenElement);
const canFull = () => !!(phoneDisplay || document.fullscreenEnabled || document.webkitFullscreenEnabled);
let requesting = false, pendingFull = false, manualFull = false;
async function fullscreen(auto = false, released = false) {
  if (requesting || (auto && (!save.autoFull || isFull()))) return;
  if (!canFull()) return settingNote("FULLSCREEN UNAVAILABLE IN THIS BROWSER");
  if (phoneDisplay) {
    phoneFull = !phoneFull;
    phoneDisplay.setFullscreen(phoneFull);
    return;
  }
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
      if (mobileScreen) {
        try { await screen.orientation?.lock?.("landscape"); } catch { /* Rotation may be user-controlled. */ }
      }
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
if (phoneDisplay) gameSizes.push("full");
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
    button("TERMS",304,222,125,()=>{termsIndex=0;state="terms";});
    button("CREDITS",436,222,125,()=>state="credits");
    if (testing && !activity) {
      button("CONTACT US",304,262,125,()=>state="contact");
      button("DEBUG",436,262,125,openDebug);
    } else option("CONTACT US",262,()=>state="contact");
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
    line(save.gameSize==="full"?"FULL SCREEN":save.gameSize===100?"FIT SCREEN":save.gameSize+" PERCENT OF SCREEN",218);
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


let agreed=false, termsIndex=0;
// Two short paragraphs per page keep the notice readable at game scale.
const termsPages=[
  ["Welcome to Stompwood",
    "These terms explain the rules for playing Stompwood, how the game saves your progress and how we use your information.",
    "You can play as a guest. Google sign-in is optional. If you need permission from a parent or guardian to play or use Google sign-in where you live, please review these terms together."],
  ["Your local save",
    "Your browser stores your nickname and progress so you can resume play. It also remembers your controls, display and audio settings, plus the version of the terms you accepted.",
    "Guest progress belongs to this browser on this site. Clearing site data or ending a private session can remove it. Anyone using this browser profile may be able to see or change it."],
  ["Progress and rewards",
    "Your save includes coins, purchases, heroes, skins, gear, upgrades, quests, mastery, records and checkpoints. These restore your inventory and determine rewards.",
    "Run history keeps up to 100 recent results including the date, nickname, hero, skin, mode, stage, points, kills and outcome. The game uses records to show personal bests."],
  ["Google sign-in",
    "Opening Account loads the Google sign-in service. If you sign in, Google sends a credential for verification. We use your Google ID to find your save and show your email or name so you can check the account.",
    "Stompwood does not receive your Google password. The game keeps the credential in memory for this session. Your Google email is not part of the stored game profile."],
  ["Cloud saves",
    "Google profiles start fresh with your nickname. Our server checks transactions and stores progress under your Google ID. Guest progress stays separate. Device controls, display and audio settings stay local.",
    "Unsynced changes may remain in this browser under your account ID until a successful sync. Wait for SAVED before leaving. A newer save on another device can prevent older changes from syncing."],
  ["Hosting and privacy",
    "Vercel hosts the website and Neon stores cloud saves. The game loads Phaser from jsDelivr. These services, including Google when used, may receive an IP address and browser details to deliver and protect their services.",
    "Providers may process data in other countries and keep service logs under their own policies. The game does not sell your save or use it for targeted ads. No online storage is entirely risk free."],
  ["Your choices",
    "View progress and edit your nickname in Profile. Choose a nickname without private details. Sign out on shared devices. Signing out returns to guest play and keeps your cloud progress.",
    "Guest data remains until reset or cleared from your browser. Reset Data while signed out removes the guest save and settings on this device. This does not erase a Google save."],
  ["Reset and retention",
    "Cloud progress has no automatic expiry. Reset Data while signed in replaces progress with a fresh save. Your nickname and Google ID remain linked. This does not delete your Google account.",
    "Reset cannot be undone. Other browsers may still hold local copies. Reset does not clear provider logs or backups. Clearing site data removes local copies including any changes still waiting to sync."],
  ["Fair play and updates",
    "Please play fairly and respect other players and their accounts. Please avoid interfering with the service or altering online balances. Game coins and unlocks are for play and have no cash value.",
    "Updates may change prices or abilities. Outages may delay access or saving. These terms do not limit rights you have under applicable law. You can review this notice again in Settings / Terms."],
  ["Your privacy rights",
    "Depending on where you live, you may have rights to access, correct, receive a copy of or delete your data. You may also be able to object to or restrict its use and contact your local privacy authority.",
    "For an account request, tell the developers what you would like to change. We may need to verify that the save belongs to you before acting. Never share your password or a Google sign-in code."],
  ["Rights and questions",
    "The creators and their licensors retain rights to the game and its assets. Please follow applicable licences when sharing or reusing material. Exceptions provided by law still apply.",
    "For privacy or copyright questions, open Settings / General / Contact Us. For copyright reports, please identify the work, where it appears in Stompwood and your relationship to the rights holder."]
];
function termsPage() {
  const first=state==="agreement";
  backdrop("TERMS & PRIVACY");
  captionBox(288,67,378,173,31);
  const [title,...paragraphs]=termsPages[termsIndex];
  label(title.toUpperCase(),266,78,"compact",gold);
  label((termsIndex+1)+" / "+termsPages.length,440,79,1,"#86f6d2");
  let y=108;
  for(const paragraph of paragraphs){
    let line="";
    for(const word of paragraph.toUpperCase().split(" ")){
      if(line.length+word.length+1>58){
        label(line,114+(line.length*6-1)/2,y);
        y+=12;
        line="";
      }
      line+=(line?" ":"")+word;
    }
    label(line,114+(line.length*6-1)/2,y);
    y+=20;
  }
  for(const dir of [-1,1]) pageArrow(288+dir*213,151,dir,()=>{
    termsIndex=(termsIndex+dir+termsPages.length)%termsPages.length;
  });
  if (!first) return button("BACK",288,268,152,()=>state="settings");
  button("   I AGREE",188,268,162,()=>{agreed=!agreed;focusIndex=agreed?3:2;},agreed);
  panel(126,260,15,15,ink,2);
  rect(128,262,11,11,cream);
  if (agreed) {
    for(let i=0;i<4;i++) rect(129+i,267+i,2,2,"#096948");
    for(let i=0;i<7;i++) rect(132+i,270-i,2,2,"#096948");
  }
  if (agreed) button("CONTINUE",388,268,162,()=>{
    if (!agreed || state!=="agreement") return;
    save.termsVersion=2;
    state="menu";
    persist();
  },true);
  else label("CONTINUE",388,262,2,"#98a9b6");
}
const contactEmails=["himeshkumar562@gmail.com","himeshlearns@gmail.com"];
function contactPage() {
  backdrop("CONTACT US");
  captionBox(288,79,348,150);
  label("FEEDBACK, BUG REPORTS AND PRIVACY QUESTIONS",288,95,1,gold);
  label("SELECT AN ADDRESS TO OPEN YOUR EMAIL APP",288,113);
  contactEmails.forEach((email,i)=>{
    button(email.toUpperCase(),288,150+i*44,304,()=>{
      window.location.href="mailto:"+email;
    });
  });
  button("BACK",288,267,152,()=>state="settings");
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
