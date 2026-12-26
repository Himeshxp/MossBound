const ink = "#14263b",
  cream = "#fff6d8",
  gold = "#ffcf47",
  R = Math.round;
function rect(x, y, w, h, c) {
  ctx.fillStyle = c;
  ctx.fillRect(R(x), R(y), R(w), R(h));
}
function noise(i) {
  let n = Math.sin(i * 19.13 + 72) * 47921;
  return n - Math.floor(n);
}
function sprite(rows, x, y, pal, s = 1, flip = false) {
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      let c = pal[row[i]];
      if (c) rect(x + (flip ? row.length - i - 1 : i) * s, y + j * s, s, s, c);
    }
  });
}
function heroHover(model,scale) {
  if (model!==10) return 0;
  return scale===1 ? 4+(save.reduceMotion?0:R(Math.sin(t*5))) : 2;
}
function hero(x, y, s, face, run, jump, model = save.hero, dye = save.skin) {
  let f = Math.floor(t * 11) % 4,
    h = (run && f % 2) || (!run && Math.sin(t * 4) > 0) ? 1 : 0;
  x -= 10 * s;
  y -= 23 * s;
  let pal = {
    k: "#172338",
    r: "#ed4142",
    l: "#ff7650",
    w: "#ffcf88",
    d: "#9b2540",
    g: gold,
    a: "#df7729",
    e: "#fff9db",
    b: "#374261",
    c: "#638290",
  };
  const colors = [
    ["#ed4142", "#ff7650", "#9b2540"],
    ["#3088dc", "#9ff6ff", "#193a80"],
    ["#e48012", "#fff787", "#a53f27"],
    ["#35445f", "#79859d", "#202033"],
  ];
  const special=spiritHeroes[model];
  [pal.r, pal.l, pal.d] = dye || !model ? colors[dye] : (special || travelers[model - 3]).suit;
  if (dye) {
    pal.trim = pal.z = ["", "#b4ffff", "#ffef8a", "#ce95ff"][dye];
    pal.g = pal.z;
    pal.a = ["", "#429ed9", "#d76923", "#9655d4"][dye];
    pal.b = ["", "#285283", "#803f27", "#42345f"][dye];
  }
  const part = (rows, dy) => sprite(rows, x, y + dy * s, pal, s, face < 0);
  if (special) {
    part(special.rows,-heroHover(model,s)/s);
    if (model===11 && !save.reduceMotion) {
      const phase=Math.floor(t*6)%3;
      part(["....g...........l...",".............e......"],2-phase);
    }
    if (model!==9) return;
    // Plate boots follow the shared run cycle.
    part(run && f%2 ? ["....kbbk....kccck...","...kccck....kkkkk...","...kkkkk............"] :
      [".....kbbbk.kbbbk....",".....kccck.kcccck...",".....kkkkk.kkkkkk..."],20);
    return;
  }
  part(
    jump || (run && f === 0)
      ? [".....kkkk..kkkk.....", "...kkbbbk..kbbbk....", "...kabbk....kaak....", "....kkk......kk....."]
      : run && f === 2
        ? [
            "......kkkkkkkk......",
            "......kbbbbbk.......",
            ".......kaaaak.......",
            ".......kkkkkk.......",
          ]
        : [
            "......kkkkkkkkk.....",
            "......kbbbkbbbk.....",
            ".....kaaaakaaaak....",
            ".....kkkkkkkkkk.....",
          ],
    19,
  );
  if (model >= 3) return traveler(model, part, pal, h, R(Math.sin(t * 6)), dye);
  part(
    [
      "........kkkkkk......",
      "......kkllllllkk....",
      ".....kllrrrrrrrlk...",
      "....klwrrrrrrrrrrk..",
      "....klrrrrrrrrrrrk..",
      "...klrrrrrrkkkkkkk..",
      "...klrrrrkkbbbbbbkk.",
      "...krrrrkbbkkkkkkkk.",
      "...krrrdkbkkkkkkkkk.",
      "...krrrdkkkkkekkekk.",
      "...kdrrdkkkkkekkekk.",
      "....kddrdkkkkekkekk.",
      "....kdddrdkkkkkkkk..",
      ".....kkddddkkkkkk...",
      "......kgggggggggk...",
      ".....krkaaggggaak...",
      ".....krdkbbkgkbk....",
      "....kbbbkbbkakbrk...",
      "....kwawkbbkkkbwk...",
      ".....kkkkkkkkkkk....",
    ],
    h,
  );
  part(
    [
      ".........kk.........",
      "......kkkggk........",
      "...kkkggggak........",
      "..kggggakkk.........",
      ".kgaakkk............",
      "..kkk...............",
    ],
    13 + h + R(Math.sin(t * 7)),
  );
}
function pine(x, y, h, c, light) {
  rect(x - h * 0.035, y - h * 0.8, h * 0.07, h * 0.8, c);
  for (let i = 0; i < 5; i++) {
    let w = h * (0.11 + i * 0.03);
    for (let j = 0; j < 8; j++) {
      let a = R((w * (j + 1)) / 8),
        b = y - h + i * h * 0.145 + j * h * 0.037;
      rect(x - a, b, a * 2, h * 0.04 + 1, c);
      if (light) rect(x - a, b, a * 0.65, h * 0.04 + 1, light);
    }
  }
}
function cloud(x, y, s, c) {
  for (let [a, b, w, h] of [
    [0, 23, 122, 3],
    [10, 19, 96, 5],
    [18, 14, 66, 7],
    [24, 9, 46, 7],
    [32, 3, 29, 10],
    [38, 0, 16, 5],
    [65, 12, 14, 5],
    [79, 17, 14, 5],
    [112, 20, 17, 2],
    [-11, 28, 55, 2],
  ])
    rect(x + a * s, y + b * s, w * s, h * s, c);
}
function disc(x, y, r, c) {
  for (let i = -r; i <= r; i++) {
    let a = R(Math.sqrt(r * r - i * i));
    rect(x - a, y + i, 2 * a + 1, 1, c);
  }
}
const cliffs = new Map();
function sky(scroll, dusk) {
  let g = ctx.createLinearGradient(0, 0, 0, 250);
  g.addColorStop(0, dusk === 2 ? "#19204b" : dusk ? "#64539a" : "#45bfdb");
  g.addColorStop(0.64, dusk === 2 ? "#5c5aab" : dusk ? "#ff997e" : "#a1eedf");
  g.addColorStop(1, dusk === 2 ? "#eb99bd" : "#fff3b5");
  rect(0, 0, W, H, g);
  if (dusk === 2) for (let i = 0; i < 100; i++) rect(noise(i) * W, noise(i + 4) * 140, 1, 2, cream);
  disc(436, 76, 39, "#fffbd333");
  disc(436, 76, 32, "#fffbc544");
  disc(436, 76, 26, "#fffad1");
  for (let [x, y, s] of [
    [-42, 54, 1.35],
    [141, 19, 0.72],
    [299, 76, 1],
    [461, 37, 1.32],
    [93, 112, 1.6],
    [377, 123, 1.8],
  ]) {
    let a = ((x + 240 - ((scroll * 0.08 + t * 1.7) % 820) + 820) % 820) - 240;
    cloud(a, y + 5, s, dusk ? "#ea8998" : "#cbf6dc");
    cloud(a, y, s, dusk === 2 ? "#9787cb" : cream);
  }
  for (let l = 0; l < 3; l++) {
    let offset = scroll * (0.12 + l * 0.14),
      c = (
        dusk === 2
          ? ["#535491", "#343971", "#26284e"]
          : dusk
            ? ["#bc7390", "#865e88", "#494674"]
            : ["#81d3c4", "#42afa9", "#207886"]
      )[l];
    for (let i = Math.floor(offset / 86) - 1; i <= (offset + W) / 86; i++) {
      let x = R(i * 86 - offset),
        y = R(142 + l * 50 + noise(i + l * 13) * 54 - 39 * Math.cos(i * 1.6 + l));
      // Cache the tree silhouettes once per cliff. Water stays animated.
      const id = [i, c].join("/");
      let tile = cliffs.get(id);
      if (!tile) {
        tile = document.createElement("canvas");
        tile.width = 120;
        tile.height = 300;
        const screen = ctx;
        ctx = tile.getContext("2d");
        ctx.translate(16 - x, 64 - y);
        rect(x, y, 87, 230, c);
        rect(x + 6, y - 9, 69, 10, c);
        rect(x + 16, y - 15, 48, 9, c);
        for (let j = 0; j < 12; j++) {
          let a = x + j * 7;
          rect(a, y + noise(i + j) * 47, 4, 95, "#102f5420");
          pine(a, y + 3, 18 + noise(i * 12 + j) * 35, c);
        }
        ctx = screen;
        cliffs.set(id, tile);
      }
      ctx.drawImage(tile, x - 16, y - 64);
      if (l === 1 && i % 3 === 1) {
        rect(x + 31, y - 12, 23, 220, "#92e4e1");
        rect(x + 34, y - 12, 6, 220, "#e3fff1");
        for (let j = 0; j < 12; j++)
          rect(x + 32 + noise(j) * 19, y - 10 + ((t * 61 + j * 31) % 211), 2, 13, "#f3fff6");
      }
    }
  }
}
function grass(x, y, w, h, thin = false, theme = 0) {
  const colors = realms[m?.biome];
  const turf = colors ? [colors[4], colors[5], colors[3], colors[4], colors[5]] : [
    ["#64ba47", "#c1ec62", "#359850", "#9eda41", "#c7ed58"],
    ["#d46036", "#ffcc69", "#9c3d49", "#ff8436", "#ffe396"],
    ["#4974ad", "#a2ebef", "#345186", "#67bbc6", "#ccffff"],
  ][theme];
  rect(x, y, w, h, colors?.[3] ?? "#423651");
  for (let j = 0; j < h - 14; j += 10)
    for (let i = 3; i < w - 9; i += 12) {
      let a = noise(i + j * 19 + x),
        b = x + i,
        c = y + 10 + j;
      rect(b, c, 9, Math.min(7, h - j - 10), colors ? (a > 0.6 ? "#ffffff15" : "#160a292e") : a > 0.6 ? "#554260" : "#342f4b");
      if (a > 0.7) rect(b + 2, c, 6, 2, colors ? "#fff2cb33" : "#76536a");
    }
  rect(x, y + 2, w, 8, colors?.[3] ?? "#135354");
  rect(x, y, w, 6, turf[0]);
  rect(x, y, w, 3, turf[1]);
  for (let i = 0; i < w - 4; i += 4) {
    let n = noise(i + w + x);
    rect(x + i, y + 5, 4, n * 6, turf[2]);
    rect(x + i, y, 3, n * 4, turf[3]);
    if (n > 0.75) rect(x + i, y - 3, 2, 4, turf[4]);
    if (n < 0.17 && !thin) {
      for (let j = 0; j < Math.min(44 * n * 6, h - 10); j += 4)
        rect(x + Math.min(w - 3, i + (j % 8)), y + 9 + j, 3, Math.min(5, h - 9 - j), colors ? colors[4] : j % 8 ? "#19815c" : "#176257");
    }
  }
}
function flower(x, y, c, s = 1) {
  sprite(
    ["..w..", ".wcw.", "..w..", "g.g..", ".gg.g", "..gg.", "..g.."],
    x,
    y - 7 * s,
    { w: c, c: "#ee8a32", g: "#39874b" },
    s,
  );
}
function star(x, y, c, s = 1) {
  rect(x - s, y - 4 * s, 2 * s, 8 * s, c);
  rect(x - 4 * s, y - s, 8 * s, 2 * s, c);
  rect(x - 2 * s, y - 2 * s, 4 * s, 4 * s, c);
}

// A weathered mill marks each safe clearing.
function mill(x, y) {
  rect(x - 17, y - 62, 34, 62, "#613e48");
  rect(x - 14, y - 56, 28, 56, "#e1a065");
  rect(x - 12, y - 56, 17, 56, "#ffdb93");
  for (let i = 0; i < 12; i++)
    rect(x - 2 * i, y - 82 + i * 2, 4 * i + 2, 3, i < 9 ? "#b54139" : "#7b3341");
  panel(x - 7, y - 22, 14, 23, "#502e43");
  rect(x - 4, y - 40, 8, 10, ink);
  rect(x - 3, y - 39, 3, 8, gold);
  for (let i = 0; i < 4; i++) {
    let a = time * 0.72 + (i * Math.PI) / 2;
    for (let j = 0; j < 47; j++) {
      let u = Math.cos(a),
        v = Math.sin(a);
      rect(x + j * u - 1, y - 62 + j * v - 1, 3, 3, "#573248");
      if (j > 12)
        for (let k = 2; k < 10; k += 2)
          rect(x + j * u - v * k, y - 62 + j * v + u * k, 3, 3, j % 12 < 2 ? "#cf7651" : "#ffedba");
    }
  }
  disc(x, y - 62, 6, ink);
  disc(x, y - 62, 3, gold);
}
