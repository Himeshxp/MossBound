// Guest progress stays in mossbound. Credentials live only in this page's memory.
const cloudSave=(()=>{
  const dialog=document.getElementById("account");
  const message=dialog.querySelector("p");
  const title=dialog.querySelector("h2");

  const googleButton=dialog.querySelector(".google");
  const logout=dialog.querySelector(".logout");
  const retry=dialog.querySelector(".retry");
  const local=location.origin===accountConfig.local;
  const nativeLogin=location.origin==="https://appassets.androidplatform.net" && globalThis.StompwoodLogin;
  const endpoint=accountConfig.production+accountConfig.path;
  let session=null, sdk, status="", connecting=false;
  let signInError="",justConnected=false;
  const notice=local?"Local testing only. First sign-in copies guest progress.":
    "New accounts start with 0 coins. Guest purchases and progress stay on this device and won’t transfer.";
  const deviceKeys=["bindings","touchPads","customPads","autoFull","gameSize","showFPS",
    "quality","music","volume","mute","reduceMotion","contrast","termsVersion"];
  function progressData(data) {
    const profile={...data};
    for(const k of deviceKeys) delete profile[k];
    return profile;
  }
  function show(){
    logout.hidden=!session;
    logout.disabled=!!session?.busy;
    retry.hidden=!session?.failed || session.conflict;
    googleButton.hidden=connecting || (!!session && !session.expired);
    if(signInError){
      paintTitle("SIGN-IN FAILED","#ff9091");
      message.textContent=signInError+(session?"":" "+notice);
      return;
    }
    if(!session){
      paintTitle(connecting?"SIGNING IN":"CLOUD SAVE");
      message.textContent=connecting?"Checking your cloud save...":notice;
      return;
    }
    if(justConnected && status==="SAVED"){
      paintTitle("SIGNED IN","#85ffcf");
      message.textContent=session.account+" — "+(session.newAccount?"Cloud profile created.":"Cloud progress loaded.");
      return;
    }
    paintTitle(status,session.failed?"#ff9091":gold);
    message.textContent=session.account+
      (session.rejected?" — Changes rejected. Sign out and reconnect to restore your cloud save.":
       session.conflict?" — Newer save detected. Sign out and reconnect to load it.":
       session.failed&&!session.expired?" — Signed in, but progress hasn’t synced. Please retry.":"")+
      (session.expired?" — Sign in again to sync.":"");
  }
  async function request(token,body){
    const res=await fetch(endpoint,{method:"POST",credentials:"omit",redirect:"error",
      headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},
      body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});
    if(!res.ok) throw new Error(String(res.status));
    return res.json();
  }
  function cache(s){
    try {
      if (s.rejected || (s.latest===s.saved && !s.count)) { localStorage.removeItem(s.key); return; }
      localStorage.setItem(s.key,JSON.stringify({version:s.version,data:s.latest,operations:s.operations.slice(0,s.count)})); }
    catch { /* Cloud saving can still work if device storage is full. */ }
  }
  async function flush(){
    const s=session;
    if(!s || s.busy || s.expired || s.conflict) return;
    clearTimeout(s.timer);
    const snapshot=s.latest, count=s.count;
    s.busy=true;
    s.failed=false;
    status="SAVING";
    show();
    try {
      const result=await request(s.token,{action:"write",version:s.version,save:JSON.parse(snapshot),
        operations:s.operations.slice(0,count)});
      s.operations.splice(0,count);
      s.count-=count;
      s.version=result.version;
      s.saved=snapshot;
      cache(s);
      status="SAVED";
    } catch(error) {
      s.failed=true;
      s.expired=error.message==="401";
      s.rejected=error.message==="422";
      s.conflict=error.message==="409" || s.rejected;
      if(s.rejected) cache(s);
      status=s.rejected?"SAVE REJECTED":s.conflict?"SAVE CONFLICT":"NOT SYNCED";
    } finally {
      s.busy=false;
      if(!s.failed && (s.latest!==snapshot || s.count)) schedule(s);
      show();
    }
  }
  function schedule(s){
    status="PENDING";
    s.timer=setTimeout(flush,state==="play"?12000:450);
    show();
  }
  function record(operation){
    if(session && !local && !session.conflict) session.operations.push(operation);
  }
  function saveAccount(raw){
    const s=session;
    if(!s || (raw===s.lastRaw && s.count===s.operations.length)) return;
    s.lastRaw=raw;
    const next=JSON.stringify(progressData(save));
    if(next===s.latest && s.count===s.operations.length) return;
    s.count=s.operations.length;
    const alreadyWaiting=status==="PENDING";
    s.latest=next;
    cache(s);
    if(s.busy || s.conflict || s.expired) return;
    if(alreadyWaiting && state==="play") return;
    clearTimeout(s.timer);
    schedule(s);
  }
  if(nativeLogin){
    const button=document.createElement("button");
    button.type="button";
    button.textContent="Sign in with Google";
    button.onclick=()=>{
      if(connecting || !dialog.open) return;
      signInError="";
      connecting=true;
      show();
      message.textContent="Choose a Google account on your phone.";
      nativeLogin.signIn();
    };
    googleButton.append(button);
    window.stompwoodLoginResult=(credential,error)=>{
      connecting=false;
      if(credential && dialog.open) return connect({credential});
      signInError=error==="cancel"?"":error==="missing"?"Add a Google account to your phone and retry.":
        "Check your connection and Google Play services, then retry.";
      show();
    };
  }
  async function connect({credential}){
    if(connecting || !dialog.open || (session&&!session.expired)) return;
    connecting=true;
    signInError="";
    dialog.querySelector(".close").disabled=true;
    show();
    try {
      const info=await request(credential,{action:"read"});
      if(!dialog.open) return;
      const key="mossbound.account."+info.id;
      if(session && session.key!==key) throw new Error("different");
      let pending;
      try { pending=JSON.parse(localStorage.getItem(key)); } catch {}
      const snapshot=info.save ? JSON.stringify(info.save) : null;
      const resume=session?.version===info.version ? session :
        pending?.version===info.version && Array.isArray(pending.operations) ? pending : null;
      const operations=resume?.operations||[];
      let latest=resume?.latest ?? resume?.data ?? snapshot;
      if(!latest){
        const initial=local?save:{player:save.player,open:0,guardianHistory:{defeated:[]}};
        if(!local) initializeProfile(initial);
        latest=JSON.stringify(progressData(initial));
      }
      const profile=JSON.parse(latest);
      if(!profile.player || !Array.isArray(profile.owned)) throw new Error("invalid");
      const device=Object.fromEntries(deviceKeys.filter(k=>k in save).map(k=>[k,save[k]]));
      save={...profile,...device};
      save.quests=normalizeQuests(save.quests,Date.now());
      initJournal(save);
      session={account:info.account,key,token:credential,latest,version:info.version,saved:snapshot,
        operations,count:operations.length,newAccount:!snapshot};
      justConnected=true;
      status="SAVED";
      cache(session);
      if(latest!==snapshot || operations.length) await flush();
      persist();
    } catch(error) {
      signInError=error.message==="different"?"Use the same Google account to reconnect.":
        "Couldn’t connect. Please try again.";
    } finally {
      connecting=false;
      dialog.querySelector(".close").disabled=false;
      show();
    }
  }
  // Use the same pixel lettering and button faces as the canvas menus.
  function paint(element,text,width,height,draw){
    const canvas=element.querySelector("canvas") || document.createElement("canvas");
    canvas.width=width;
    canvas.height=height;
    canvas.setAttribute("aria-hidden","true");
    element.setAttribute("aria-label",text);
    if(!canvas.parentNode) element.replaceChildren(canvas);
    const gameContext=ctx;
    try { ctx=canvas.getContext("2d"); draw(); }
    finally { ctx=gameContext; }
  }
  function paintTitle(text,color=gold){
    paint(title,text,160,19,()=>label(text,80,1,"banner",color));
  }
  const paintButtons=[retry,logout,dialog.querySelector(".close")].map(button=>{
    const name=button.textContent;
    const redraw=()=>paint(button,name,108,32,()=>drawMenuButton(name,54,15,104,
      button===retry,false,button.matches(":hover,:focus-visible"),button.matches(":active")));
    for(const event of ["pointerenter","pointerleave","pointerdown","pointerup","focus","blur"])
      button.addEventListener(event,redraw);
    return redraw;
  });
  function open(){
    signInError="";
    justConnected=false;
    paintButtons.forEach(redraw=>redraw());
    paintTitle("CLOUD SAVE");
    dialog.showModal();
    if(session || nativeLogin) return show();
    if(!local && location.origin!==accountConfig.production){
      message.textContent="Google sign-in is available on the game website and 127.0.0.1:5500.";
      return;
    }
    show();
    if(sdk) return;
    sdk=document.createElement("script");
    sdk.src="https://accounts.google.com/gsi/client";
    sdk.onload=()=>{
      google.accounts.id.initialize({client_id:accountConfig.clientId,callback:connect,auto_select:false});
      google.accounts.id.renderButton(googleButton,{theme:"outline",size:"large",text:"signin_with",shape:"pill"});
    };
    sdk.onerror=()=>{sdk=null;signInError="Google sign-in unavailable. Close and try again.";show();};
    document.head.append(sdk);
  }
  retry.onclick=flush;
  logout.onclick=()=>{
    if(!session || session.busy) return;
    if(session.latest!==session.saved && !confirm("Unsynced progress may be lost. Sign out anyway?")) return;
    clearTimeout(session.timer);
    globalThis.google?.accounts?.id.disableAutoSelect();
    if(nativeLogin) nativeLogin.signOut();
    location.reload();
  };
  dialog.querySelector(".close").onclick=()=>dialog.close();
  dialog.addEventListener("cancel",e=>{if(connecting)e.preventDefault()});
  dialog.addEventListener("keydown",e=>e.stopPropagation());
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden && status==="PENDING") flush();
  });
  async function resetProgress(){
    const s=session;
    if(!s || s.busy || status!=="SAVED") throw new Error("Sync first");
    const fresh={player:save.player,open:0,guardianHistory:{defeated:[]}};
    initializeProfile(fresh);
    for(const k of deviceKeys) if(k in save) fresh[k]=save[k];
    const data=progressData(fresh);
    s.busy=true;
    try {
      const result=await request(s.token,{action:"reset",version:s.version,save:data});
      s.version=result.version;
      save=fresh;
      s.latest=s.saved=JSON.stringify(data);
      s.lastRaw=JSON.stringify(save);
      cache(s);
    } finally { s.busy=false; }
  }
  return {open,record,saveAccount,resetProgress,get active(){return !!session},get visible(){return dialog.open},
    get label(){return session?status:"ACCOUNT"}};
})();
