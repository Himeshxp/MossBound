// Use separate pointers so movement and a held jump can overlap.
let touchUI = false;
const fingers = new Map();
const touchHeld = (key) => {
  for (const entry of fingers.values()) if (entry.key === key) return true;
  return false;
};
function controls() {
  const pads = [
    ["left", 36],
    ["right", 101],
    ["jump", 539],
  ];
  if (save.weapon !== null && !outside) pads.push(["fire", 474]);
  if (nearby() || outside) pads.push(["use", save.weapon !== null && !outside ? 409 : 474]);
  return pads;
}
function pressPad(q) {
  for (const [key, x] of controls()) {
    if (Math.abs(q.x - x) > 32 || q.y < 253) continue;
    fingers.set(q.id, { key, q });
    if (key === "jump") {
      buffer = 0.17;
      p.touchJump = true;
    }
    if (key === "fire") attack();
    if (key === "use") useDoor();
    return;
  }
}
function updatePads() {
  if (state !== "play") {
    fingers.clear();
    return;
  }
  for (const [id, entry] of fingers) {
    if (!entry.q.isDown) fingers.delete(id);
    else if (entry.key === "left" || entry.key === "right")
      entry.key = entry.q.x < 69 ? "left" : "right";
  }
}
function drawPads() {
  for (const [key, x] of controls()) {
    const down = touchHeld(key);
    ctx.save();
    ctx.globalAlpha = down ? 0.95 : 0.74;
    panel(x - 27, 263, 54, 52, down ? gold : "#132843", 9);
    const color = down ? ink : cream;
    if (key === "left" || key === "right") {
      sprite(
        ["...w...", "..ww...", ".ww....", "wwwwwww", ".ww....", "..ww...", "...w..."],
        x - 10,
        279,
        { w: color },
        3,
        key === "right",
      );
    } else label(key.toUpperCase(), x, 282, 2, color);
    ctx.restore();
  }
}
