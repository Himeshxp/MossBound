const samples = {};
for (const [id, path] of Object.entries(soundFiles)) {
  samples[id] = new Audio(path);
  samples[id].preload = "auto";
}
const gain = { bomb: 0.48, purchase: 0.63, start: 1, boss: 0.26, item: 0.32, coin: 0.25, treasure: 0.5, achievement: 0.65 };
function syncVolume() {
  for (const [id, sample] of Object.entries(samples)) {
    sample.muted = !!save.mute;
    sample.volume = ((id === "boss" ? save.music : save.volume) / 10) * (gain[id] ?? 1);
  }
}
let ac,
  next = 0,
  beat = 0;
function unlock() {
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
  vol *= (volume / 10) * (song ? 1 : 2);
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
  const sample = samples[id];
  if (sample && !sample.error && !save.mute && save.volume !== 0) {
    sample.currentTime = 0;
    sample.play().catch(() => synth(id));
  } else synth(id);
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
let battlePlaying = false;
function music() {
  const track = samples.boss;
  const battle = !!(track && !track.error && state === "play" && boss?.active && boss.hp);
  if (battle !== battlePlaying) {
    battlePlaying = battle;
    if (battle) {
      syncVolume();
      track.loop = true;
      track.play().catch(() => {});
    } else {
      track.pause();
      if (!["pause","guide","itemDetail"].includes(state)) track.currentTime = 0;
    }
  }
  if (
    !ac ||
    (battle && !track.paused) ||
    (samples.start?.paused === false && samples.start.currentTime < 0.9) ||
    ["pause", "guide", "itemDetail", "won", "over", "dying", "revive"].includes(state) ||
    ac.currentTime < next
  )
    return;
  const root = [
      [0, 7, 9, 5, 0, 4, 5, 7],
      [2, 5, 9, 7, 2, 0, 5, 7],
      [9, 5, 2, 4, 9, 7, 5, 4],
    ][theme][beat >> 3],
    freq = (n) => 220 * 2 ** ((n + (level ? 0 : 3)) / 12);
  const note = (f, len, volume, type) => tone(f, len, volume, type, 0, f, true);
  if (beat % 4 === 0) note(freq(root - 12), 1, 0.13, "sine");
  let n = [12, 19, 24, 19, 16, 19, 24, 26, 28, 24, 19, 16, 14, 16, 19, 21][beat % 16];
  if (beat % 3 || beat % 8 === 0)
    note(freq(n + ([9, 4].includes(root) && n === 16 ? -1 : 0)), 0.56, 0.055);
  next = ac.currentTime + (level ? 0.163 : 0.19);
  beat = (beat + 1) % 64;
}

function statChime(row) {
  const pitch = [392, 494, 587, 784, 988][row - 1];
  tone(pitch / 2, 0.09, 0.12, "sine", 0, pitch);
  tone(pitch, 0.32, 0.19, "triangle", 0.025);
  tone(pitch * 1.5, 0.26, 0.105, "sine", 0.09);
}
