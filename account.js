// Guest progress stays in mossbound. Credentials live only in this page's memory.
const cloudSave=(()=>{
  const dialog=document.getElementById("account");
  const message=dialog.querySelector("p");
  const googleButton=dialog.querySelector(".google");
  const logout=dialog.querySelector(".logout");
  const retry=dialog.querySelector(".retry");
  const local=location.origin===accountConfig.local;
  const endpoint=accountConfig.production+"/.netlify/functions/account";
  let session=null, sdk, status="", connecting=false;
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
    if(session) message.textContent=session.account+" / "+status+
      (session.conflict?" — Newer save detected. Sign out and reconnect to load it.":"")+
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
      if (s.latest===s.saved) { localStorage.removeItem(s.key); return; }
      localStorage.setItem(s.key,JSON.stringify({version:s.version,data:s.latest})); }
    catch { /* Cloud saving can still work if device storage is full. */ }
  }
  async function flush(){
    const s=session;
    if(!s || s.busy || s.expired || s.conflict) return;
    clearTimeout(s.timer);
    const snapshot=s.latest;
    s.busy=true;
    s.failed=false;
    status="SAVING";
    show();
    try {
      const result=await request(s.token,{action:"write",version:s.version,save:JSON.parse(snapshot)});
      s.version=result.version;
      s.saved=snapshot;
      cache(s);
      status="SAVED";
    } catch(error) {
      s.failed=true;
      s.expired=error.message==="401";
      s.conflict=error.message==="409";
      status=s.conflict?"SAVE CONFLICT":"NOT SYNCED";
    } finally {
      s.busy=false;
      if(!s.failed && s.latest!==snapshot) schedule(s);
      show();
    }
  }
  function schedule(s){
    status="PENDING";
    s.timer=setTimeout(flush,state==="play"?12000:450);
    show();
  }
  function saveAccount(raw){
    const s=session;
    if(!s || raw===s.lastRaw) return;
    s.lastRaw=raw;
    const next=JSON.stringify(progressData(save));
    if(next===s.latest) return;
    const alreadyWaiting=status==="PENDING";
    s.latest=next;
    cache(s);
    if(s.busy || s.conflict || s.expired) return;
    if(alreadyWaiting && state==="play") return;
    clearTimeout(s.timer);
    schedule(s);
  }
  async function connect({credential}){
    if(connecting || !dialog.open || (session&&!session.expired)) return;
    connecting=true;
    dialog.querySelector(".close").disabled=true;
    message.textContent="Checking your cloud save...";
    googleButton.hidden=true;
    try {
      const info=await request(credential,{action:"read"});
      if(!dialog.open) return;
      const key="mossbound.account."+info.id;
      if(session && session.key!==key) throw new Error("different");
      let pending;
      try { pending=JSON.parse(localStorage.getItem(key)); } catch {}
      const snapshot=info.save ? JSON.stringify(info.save) : null;
      const latest=(session?.version===info.version ? session.latest : null) ?? (pending?.version===info.version ? pending.data : null) ??
        snapshot ?? JSON.stringify(progressData(save));
      const profile=JSON.parse(latest);
      if(!local && !snapshot && profile.testGrant){
        message.textContent="This device has an old debug wallet. Start with a fresh guest profile in another browser to create a regular account. Your local save is unchanged.";
        return;
      }
      if(!profile.player || !Array.isArray(profile.owned)) throw new Error("invalid");
      const device=Object.fromEntries(deviceKeys.filter(k=>k in save).map(k=>[k,save[k]]));
      save={...profile,...device};
      save.quests=normalizeQuests(save.quests,Date.now());
      initJournal(save);
      session={account:info.account,key,token:credential,latest,version:info.version,saved:snapshot};
      status="SAVED";
      cache(session);
      if(latest!==snapshot) await flush();
      persist();
    } catch(error) {
      message.textContent=error.message==="different"?"Sign in with the same Google account.":
        "Could not connect. Check the network and Google configuration, then retry.";
    } finally {
      connecting=false;
      dialog.querySelector(".close").disabled=false;
      show();
    }
  }
  function open(){
    dialog.showModal();
    if(session) return show();
    if(!local && location.origin!==accountConfig.production){
      message.textContent="Google sign-in is available on the game website and 127.0.0.1:5500.";
      return;
    }
    message.textContent=(local?"Test account only. ":"")+"Your first sign-in copies guest progress to your private save. Returning players load their account. Guest progress stays separate. Sign in again after reloading.";
    show();
    if(sdk) return;
    sdk=document.createElement("script");
    sdk.src="https://accounts.google.com/gsi/client";
    sdk.onload=()=>{
      google.accounts.id.initialize({client_id:accountConfig.clientId,callback:connect,auto_select:false});
      google.accounts.id.renderButton(googleButton,{theme:"outline",size:"large",text:"signin_with",shape:"pill"});
    };
    sdk.onerror=()=>{sdk=null;message.textContent="Google sign-in unavailable. Close and try again.";};
    document.head.append(sdk);
  }
  retry.onclick=flush;
  logout.onclick=()=>{
    if(!session || session.busy) return;
    if(session.latest!==session.saved && !confirm("Unsynced progress may be lost. Sign out anyway?")) return;
    clearTimeout(session.timer);
    globalThis.google?.accounts?.id.disableAutoSelect();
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
    const fresh={player:save.player,open:0};
    initializeProfile(fresh);
    for(const k of deviceKeys) if(k in save) fresh[k]=save[k];
    const data=progressData(fresh);
    s.busy=true;
    try {
      const result=await request(s.token,{action:"write",version:s.version,save:data});
      s.version=result.version;
      save=fresh;
      s.latest=s.saved=JSON.stringify(data);
      s.lastRaw=JSON.stringify(save);
      cache(s);
    } finally { s.busy=false; }
  }
  return {open,saveAccount,resetProgress,get active(){return !!session},get visible(){return dialog.open},
    get label(){return session?status:"ACCOUNT"}};
})();
