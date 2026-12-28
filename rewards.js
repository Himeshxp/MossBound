// No ad SDK is loaded by default. A consented, ready H5 Games integration
// supplies window.adBreak. Other networks can supply the same callbacks.
const rewardAds=(()=>{
  let offer=null, busy=false;
  function placement(){
    if(state==="quests" && questTab===0 && (!save.dailyAdDay || save.dailyAdDay<save.quests.day)) return "daily";
    if(activity || !stats || stats.debug) return null;
    if(state==="revive" && runMode()!==3 && !stats.adRevived) return "revive";
    if((state==="won" || state==="over") && !waitingForResults() && !stats.adBonus) return "results";
    return null;
  }
  function valid(o){
    return offer===o && o.profile===save && o.name===placement() &&
      (o.name==="daily"?o.day===save.quests.day:o.run===stats);
  }
  function prepare(){
    // Cloud rewards require provider verification before enabling ads.
    if((cloudSave.active && location.origin===accountConfig.production) || busy || typeof window.adBreak!=="function") return;
    if(offer && valid(offer)) return;
    const name=placement();
    offer=null;
    if(!name) return;
    const o=offer={name,profile:save,run:stats,day:save.quests.day};
    try {
      window.adBreak({
        type:"reward",name,
        beforeReward(show){ if(valid(o) && !o.started && !o.done) o.show=show; },
        adViewed(){ if(offer===o && o.started && !o.done) o.earned=true; },
        adDismissed(){ o.earned=false; },
        adBreakDone(){ finishAd(o); }
      });
    } catch { finishAd(o); }
  }
  function finishAd(o){
    if(o.done || offer!==o) return;
    o.done=true;
    if(!o.started) return;
    clearTimeout(o.timeout);
    busy=false;
    syncVolume();
    if(o.resumeAudio) ac.resume().catch(()=>{});
    if(!valid(o) || !o.earned){
      o.retryAt=t+5;
      return;
    }
    if(o.name==="revive"){
      stats.adRevived=true;
      restoreAfterDefeat();
      return;
    }
    if(o.name==="daily") save.dailyAdDay=questDay(Date.now());
    else stats.adBonus=true;
    save.wallet+=25;
    persist();
    fx("claim");
  }
  function ready(name){
    if(offer?.retryAt && t>=offer.retryAt) offer=null;
    return !!offer?.show && !offer.started && !offer.done && offer.name===name && valid(offer);
  }
  function watch(name){
    if(busy || !ready(name)) return;
    const o=offer;
    busy=o.started=true;
    for(const sample of [...Object.values(samples),...coinPool]) sample.muted=true;
    o.resumeAudio=ac?.state==="running";
    if(o.resumeAudio) ac.suspend().catch(()=>{});
    const fail=()=>{ if(!o.done){ o.earned=false; finishAd(o); } };
    o.timeout=setTimeout(fail,180000);
    try { Promise.resolve(o.show()).catch(fail); } catch { fail(); }
  }
  return {prepare,ready,watch,get busy(){return busy}};
})();
