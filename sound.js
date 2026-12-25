const samples = {};
for (const [id, path] of Object.entries(soundFiles)) {
  samples[id] = new Audio(path);
  samples[id].preload = "auto";
}
// Matched by active loudness, leaving headroom for overlapping pickups.
const gain = {
  home:0.17, level:0.16, shop:0.21, boss:0.27,
  bomb:0.32, purchase:0.43, start:1, item:0.19, coin:0.32,
  treasure:0.30, achievement:0.83, select:0.92, claim:0.33, defeat:0.28
};
const tracks=["home","level","shop","boss"];
const mix={home:0,level:0,shop:0,boss:0};
const coinPool=[samples.coin,...Array.from({length:3},()=>samples.coin.cloneNode())];
let ac, coinVoice=0, chain=0, lastCoin=-1, lastClick=-1, lastDefeat=-1;
function syncVolume() {
  for (const [id,sample] of Object.entries(samples)) {
    sample.muted=!!save.mute;
    if (!tracks.includes(id)) sample.volume=(save.volume/10)*(gain[id]??1);
  }
  for (const coin of coinPool) {
    coin.muted=!!save.mute;
    coin.volume=samples.coin.volume;
  }
}
let blockedTrack;
function unlock() {
  if (blockedTrack) { mix[blockedTrack]=0; blockedTrack=null; }
  if (!ac) {
    ac = new AudioContext();
    syncVolume();
  }
  if (ac.state === "suspended") ac.resume();
}
function mute() {
  save.mute = !save.mute;
  syncVolume();
  persist();
  fx("select");
}
function tone(f, len, vol, type = "triangle", delay = 0, end = f, song = false) {
  const volume = song ? save.music : save.volume;
  if (!ac || save.mute || !volume) return;
  vol *= (volume / 10) * (song ? 1 : 0.72);
  let a = ac.createOscillator(),
    g = ac.createGain(),
    s = ac.currentTime + delay;
  a.type = type;
  a.frequency.setValueAtTime(f, s);
  a.frequency.exponentialRampToValueAtTime(end, s + len);
  g.gain.setValueAtTime(0.0001, s);
  g.gain.exponentialRampToValueAtTime(vol, s + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, s + len);
  a.connect(g).connect(ac.destination);
  a.start(s);
  a.stop(s + len + 0.01);
}
function fx(id) {
  if (save.mute || !save.volume || !ac) return;
  const now=ac.currentTime;
  if (id==="select") {
    if (now-lastClick<0.055) return;
    lastClick=now;
  }
  if (id==="defeat") {
    if (now-lastDefeat<0.07) return;
    lastDefeat=now;
  }
  let sample=samples[id];
  if (id==="coin") {
    if (now-lastCoin<0.035) return;
    chain=now-lastCoin<0.43 ? Math.min(chain+1,6) : 0;
    lastCoin=now;
    sample=coinPool[coinVoice++%coinPool.length];
    sample.preservesPitch=false;
    sample.playbackRate=1+chain*0.045;
  }
  if (sample && !sample.error) {
    sample.currentTime=0;
    sample.play().catch(()=>{});
  } else if (id!=="defeat" && id!=="claim") synth(id);
}
function synth(id) {
  if (id === "bomb") id = "hit";
  if (id === "select" || id === "launch") {
    const pitch = id === "launch" ? 660 : 494;
    tone(pitch, 0.09, 0.13, "sine", 0, pitch * 1.3);
    tone(pitch * 1.5, 0.15, 0.1, "triangle", 0.045);
    if (id === "launch") tone(1320, 0.21, 0.12, "triangle", 0.095);
    return;
  }
  if (id === "treasure" || id === "achievement") id = "win";
  if (id === "purchase") id = "bell";
  if (id === "item") id = "bell";
  if (id === "start") return;
  if (id === "swing") tone(330, 0.14, 0.15, "triangle", 0, 67);
  else if (id === "arrow") tone(960, 0.17, 0.1, "triangle", 0, 225);
  else if (id === "pistol") tone(195, 0.125, 0.16, "sawtooth", 0, 32);
  else if (id === "sniper") {
    tone(340, 0.12, 0.16, "square", 0, 41);
    tone(110, 0.42, 0.21, "triangle", 0.04, 31);
  } else if (id === "crack") {
    tone(660, 0.12, 0.15, "square", 0, 180);
    tone(990, 0.28, 0.13, "triangle", 0.06);
  } else if (id === "down") {
    [392, 311, 233, 147].forEach((note, i) => tone(note, 0.35, 0.15, "triangle", i * 0.115));
  } else if (id === "jump") tone(250, 0.21, 0.13, "square", 0, 740);
  else if (id === "hit") tone(175, 0.36, 0.2, "sawtooth", 0, 37);
  else if (id === "stomp") tone(390, 0.2, 0.24, "triangle", 0, 70);
  else
    ({
      coin: [988, 1319],
      bell: [660, 880, 988, 1320],
      win: [523, 659, 784, 1046, 784, 1046, 1318, 1568],
    })[id].forEach((f, i) => tone(f, 0.38, 0.16, "triangle", i * (id === "coin" ? 0.065 : 0.115)));
}
function music(d) {
  const paused=["pause","dying","revive","over","won","activityResult"].includes(state) ||
    (["settings","layout","keyboard"].includes(state) && back==="pause");
  const gameplay=["play","between","recovery"].includes(state);
  const shopping=["shop","armory","tune","training","itemDetail"].includes(state);
  const target=paused || save.mute || !save.music || document.hidden ? null :
    gameplay ? (state==="play" && boss?.active && boss.hp ? "boss":"level") :
    shopping ? "shop":"home";
  for (const id of tracks) {
    const track=samples[id];
    if (!track || track.error) continue;
    const active=id===target && blockedTrack!==id;
    const previous=mix[id];
    mix[id]=active ? Math.min(1,previous+d*2.5) : Math.max(0,previous-d*4);
    if (active && !previous) {
      track.loop=true;
      track.volume=0;
      track.play().catch(error=>{
        if (error.name!=="AbortError") blockedTrack=id;
        mix[id]=0;
      });
    }
    if (mix[id] || previous) track.volume=mix[id]*gain[id]*save.music/10;
    if (!mix[id] && previous) track.pause();
  }
}
document.addEventListener("visibilitychange",()=>{
  if (document.hidden) for (const id of tracks) {
    samples[id].pause();
    mix[id]=0;
  }
});

function statChime(row) {
  const pitch = [392, 494, 587, 784, 988][row - 1];
  tone(pitch / 2, 0.09, 0.12, "sine", 0, pitch);
  tone(pitch, 0.32, 0.19, "triangle", 0.025);
  tone(pitch * 1.5, 0.26, 0.105, "sine", 0.09);
}
