/* Sky, horizon, distant cliffs, foreground, trail, rim and water. */
const realms = {
  desert: ["#4194cb","#ffe7a2","#e9a255","#ab5144","#e89639","#ffe79c","#ca7634"],
  festival: ["#32205b","#fd829b","#a64970","#4b2351","#ce435a","#ffce75","#572976"],
  ice: ["#3066b0","#bbeffe","#7ab4e5","#4165a6","#62bcea","#edffff","#315cb2"],
  horror: ["#19132f","#b189af","#674779","#331f4b","#824aa2","#dc9bfc","#5d3e8c"],
  lava: ["#321832","#ff732d","#ae3437","#501c31","#af321e","#ffb53e","#f83911"],
  moon: ["#090b27","#555eb0","#484d92","#27235d","#7978ac","#eee8ff","#34378b"],
  marsh: ["#143552","#8ddf9c","#418e86","#175261","#41aa79","#cdff79","#107c7f"],
  forge: ["#2b2546","#ee9853","#99505b","#45334d","#ab6242","#ffcc80","#bb462c"],
  aurora: ["#10193c","#4095ad","#306194","#1d325f","#426da9","#78ffe1","#165785"],
  crown: ["#160e38","#ae5596","#642f78","#32174c","#a557a2","#ffd169","#652d92"],
};
let vista;
function skyline(kind, scroll) {
  if (vista?.kind !== kind) {
    const screen = ctx;
    const colors = realms[kind];
    const layers = [0, 1].map(layer => {
      const canvas = document.createElement("canvas");
      canvas.width = layer ? 1590 : 980;
      canvas.height = H;
      ctx = canvas.getContext("2d");
      if (!layer) {
        const gradient = ctx.createLinearGradient(0, 0, 0, 225);
        gradient.addColorStop(0, colors[0]);
        gradient.addColorStop(1, colors[1]);
        rect(0, 0, canvas.width, H, gradient);
        if (kind !== "desert") for (let i = 0; i < 270; i++)
          rect(noise(i) * 980, noise(i + 9) * 162, 1, 1, "#ffffff90");
        if (kind === "aurora") for (let x = 0; x < 980; x += 3) {
          const y = 86 + Math.sin(x / 65) * 29 + Math.cos(x / 29) * 8;
          for (let h = 0; h < 10; h++)
            rect(x, y - h * 7, 3, 8, "rgba(81,255,191," + (0.45 - h * 0.045) + ")");
        }
        const r = kind === "moon" ? 51 : 30;
        disc(441, 83, r + 10, "#ffe9cc20");
        disc(441, 83, r + 5, "#ffe9cc30");
        disc(441, 83, r, kind === "moon" ? "#51c6f5" : "#fff6ca");
        if (kind === "moon") {
          for (let i = 0; i < 24; i++) {
            const dy = i * 4 - 46, dx = Math.sqrt(r*r - dy*dy);
            rect(441 - dx, 83 + dy, dx * (1 + 0.8 * Math.sin(i * 0.7)), 4, "#3080da");
            rect(441 - dx * 0.76, 83 + dy, dx * (0.6 + 0.45 * Math.cos(i)), 4, "#88dbb4");
          }
          for (let i = 0; i < 7; i++) rect(409 + noise(i) * 44, 57 + 9*i, 22, 2, "#d1f6ff");
        }
      }
      const color = colors[2 + layer], step = layer ? 111 : 202;
      for (let j = -1; j < canvas.width / step + 1; j++) {
        const x = j * step + (layer ? 36 : 98);
        const y = R((layer ? 164 : 103) + noise(j + 2 * layer) * 47);
        landmark(kind, x, y, color, layer, j);
      }
      return canvas;
    });
    ctx = screen;
    vista = { kind, layers };
  }
  ctx.drawImage(vista.layers[0], -R(scroll * 0.11), 0);
  ctx.drawImage(vista.layers[1], -R(scroll * 0.32), 0);
  if (kind === "festival") {
    for (let i = 0; i < 11; i++) {
      const x = (i * 65 + 700 - (scroll * 0.52) % 700) % 700 - 25;
      lantern(x, 55 + 26 * Math.sin(i * 2 + time * 0.55) + 32 * noise(i));
    }
  }
}
function lantern(x, y) {
  disc(R(x), R(y), 12, "#ffa03725");
  panel(x-5, y-7, 11, 14, "#ed5440", 3);
  rect(x-2, y-6, 5, 12, "#ffbe4d");
  rect(x-1, y-4, 2, 7, cream);
  for (const dy of [-8, 7]) rect(x-3, y+dy, 7, 2, ink);
  rect(x, y+9, 1, 4, gold);
}
function landmark(kind, x, y, c, near, j) {
  const shade = "#12143232", glow = "#ffc973";
  if (kind === "desert" || kind === "moon") {
    if (!near && kind === "desert") {
      for (let i = 0; i < 112; i += 3) {
        rect(x-i, y+i, 2*i+1, 3, c);
        rect(x+i*0.22, y+i, i*0.8, 3, shade);
      }
    }
    for (let i = -104; i < 104; i += 2) {
      const h = y + (near ? 29 : 77) + 16 * Math.sin((x+i)/48 + near) + 6 * Math.cos((x+i)/25);
      rect(x+i, h, 2, 180, c);
      rect(x+i, h, 2, 4, "#fff8b244");
    }
    if (kind === "moon") for (let i = 0; i < 9; i++) {
      const a = x + noise(j*9+i)*110;
      rect(a, y+85+i*8, 9+i, 3, shade);
      rect(a, y+88+i*8, 10+i, 1, "#eefaff44");
    }
  } else if (kind === "ice" || kind === "aurora" || kind === "lava") {
    const lava = kind === "lava";
    for (let h = 0; h < 222; h += 3) {
      const w = R(h * (near ? 0.65 : 0.9)) + (lava ? 20 : 1);
      rect(x-w, y+h, 2*w, 3, c);
      rect(x-w, y+h, w + 0.24*w*Math.sin(h/22), 3, shade);
      if (!lava && h < 32 + 8*Math.cos(h)) rect(x, y+h, w, 3, "#e5ffff9c");
      if (lava && !near && h < 114) rect(x+Math.sin(h/10)*6+h*0.22, y+h, 6+noise(h)*5, 3, "#ff8635");
    }
    if (lava && !near) {
      disc(x, y, 27, "#ff821c33");
      rect(x-21, y, 42, 5, "#ffd653");
      for (let i = 0; i < 24; i++) rect(x-24+noise(i)*48, y-51*noise(i+10), 2, 4, glow);
    }
  } else if (kind === "horror" || kind === "marsh") {
    rect(x-65, y+39, 132, 180, c);
    const a = y - (near ? 79 : 55);
    for (let i = 0; i < 53; i++) {
      const dx = R(Math.sin(i/8)*8);
      rect(x+dx, a+i*3, 4+i*0.24, 4, c);
      if (i % 9 === 4) {
        const dir = i % 2 ? 1 : -1;
        for (let k = 0; k < 17; k++) {
          const left = x+dx+k*dir*3, top = a+i*3-k*k*0.12;
          rect(left, top, 5, 6, c);
          if (k === 9) rect(left, top-18, 3, 20, c);
          if (kind === "marsh" && k % 4 === 0) disc(R(left), R(top), 14, c);
        }
      }
    }
    if (kind === "horror" && near) {
      rect(x+31, y+7, 6, 34, c);
      rect(x+23, y+15, 22, 5, c);
      for (const dx of [-2, 5]) rect(x+dx, y+24, 3, 2, "#fa9d87");
    }
  } else {
    rect(x-104, y+60, 209, 160, c);
    for (const dx of [-42, 0, 42]) {
      const a = x+dx, b = y+(dx ? 39 : 0);
      rect(a-17, b, 34, 116, c);
      rect(a+9, b, 8, 115, shade);
      if (kind === "forge") {
        rect(a-11, b-43, 17, 44, c);
        for (let i = 0; i < 4; i++) rect(a-13, b-43+i*11, 21, 4, shade);
        for (let i = 0; i < 6; i++) disc(a-4+i*6, b-48-i*7, 6+i, "#49243655");
      } else {
        const pagoda = kind === "festival";
        for (let h = 0; h < 24; h+=2) {
          const w = pagoda ? 4 + h*h/22 : h*0.85;
          rect(a-w, b-24+h, w*2, 3, c);
        }
        rect(a-2, b-32, 3, 11, c);
        if (pagoda) rect(a-30, b, 60, 2, glow);
        else rect(a+1, b-32, 12, 6, "#e36471");
      }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++)
        rect(a-11+i*9, b+8+k*15, 4, 7, noise(i+k+j) < 0.55 ? glow : shade);
    }
  }
}
function trailProp(kind, x, y, n) {
  if (n < 0.57) return;
  if (kind === "desert") {
    const h = 21 + R(n * 14);
    rect(x-3, y-h, 7, h, "#287359");
    rect(x-2, y-h, 2, h, "#93cc60");
    for (const dir of [-1, 1]) {
      const b = y-11+dir*4;
      rect(x+(dir<0 ? -9 : 0), b, 10, 4, "#287359");
      rect(x+dir*8-2, b-10, 5, 13, "#287359");
      rect(x+dir*8-2, b-10, 2, 10, "#93cc60");
    }
    rect(x-2, y-h-3, 5, 4, "#f25761");
  } else if (kind === "festival") {
    rect(x, y-39, 3, 39, ink);
    rect(x-4, y-40, 19, 3, ink);
    lantern(x+10, y-29);
  } else if (kind === "horror") {
    panel(x-8, y-17, 16, 19, "#554878", 5);
    rect(x-1,y-14,2,10,"#b3a1b7");
    rect(x-4,y-11,8,2,"#b3a1b7");
  } else if (kind === "marsh") {
    for (const dx of [-6,0,6]) {
      const h = 13 + noise(x+dx)*17;
      rect(x+dx, y-h, 2, h, "#124934");
      rect(x+dx-1, y-h, 4, 8, "#edbb5b");
    }
  } else {
    const colors = realms[kind];
    for (const dx of [-6, 1, 7]) {
      const h = 6 + R(noise(x+dx)*20);
      for (let i=0; i<h; i+=2) {
        const w = Math.min(4, 1+i/2), a = x+dx+(h-i)*dx/22;
        rect(a-w, y-h+i, 2*w, 2, colors[3]);
        rect(a, y-h+i, w, 2, colors[4]);
      }
      rect(x+dx+dx*h/22, y-h, 2, 3, colors[5]);
    }
  }
}
