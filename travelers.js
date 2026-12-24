// The six travelers use the same 20 x 23 frame and foot anchor as Pip.
// r/l/d are dyed fabric, while hair, fur and face colors stay recognizable.
const travelers = [
  {
    // Finn, backwards cap and canvas pack
    suit: ["#268bc4", "#7aedee", "#234377"],
    head: [
      ".......kkkkkk.......",
      ".....kkllrrrrkk.....",
      "....kllrrrrrrrrk....",
      "....klrrrrrgggrk....",
      "..kkdrrrrrrgdgrk....",
      ".krrdddddddddddk....",
      ".kkkkhhhhhwwhwwk....",
      "....khhhhwwwwwwwk...",
      "....khphwwwwkkwkk...",
      "....khwwwwwwkkwkk...",
      ".....khpwwwwwwwwk...",
      "......kkppwwwppk....",
      "........kkkkkkk.....",
    ],
    coat: [
      "....kkkkggggggk.....",
      "...kqqkrkaaaaark....",
      "...kqakrlrekkrrk....",
      "...kaakdrrekkdrk....",
      "...kkkwkdrdddkpk....",
      ".....kwkbbbbbbkk....",
      "......kkkkkkkkk.....",
    ],
  },
  {
    // Bea, copper ponytail, hair ribbon and flared jacket
    suit: ["#df478d", "#ff9fbd", "#8b265e"],
    head: [
      "....kk...kkkkk......",
      "...kllkkkqqqqqkk....",
      "..krrrkqqaaaaaqqk...",
      ".khkdkqaaqqqqqqqk...",
      "kqqrkqqqqqqhhqqqqk..",
      "kqhkqqqqqhppphhqqk..",
      "khhkqqqqhwwwwwwhk...",
      "kh.kqhqhwwwkkwwkk...",
      ".k.kqhphwwwkkwwkk...",
      "...khhqwwppwwwwwk...",
      "....khqwwwwwwppk....",
      ".....kkhhppwwwk.....",
      ".......kkkkkkk......",
    ],
    coat: [
      "......klrgggggrk....",
      ".....klrrkgkgkrk....",
      ".....krddrrgrrrk....",
      ".....kdkrddaddkk....",
      ".....kwklrrrrrrk....",
      ".....kkrrlrrrlrrk...",
      "......kkkkkkkkkk....",
    ],
  },
  {
    // Rivet, enamel plating and a pulsing antenna
    suit: ["#ef7336", "#ffcc77", "#973849"],
    head: [
      ".........gg.........",
      ".........kk.........",
      ".....kkkkkkkkkkk....",
      "....kllllllllllrk...",
      "....klrreeeeeeeerk..",
      "...kkrrkkkkkkkkkkk..",
      "..kcrrkbbbbbbbbbbk..",
      "..kbdrkbbuubbbuubk..",
      "..kbdrkbbuubbbuubk..",
      "...kkdkbbbbbbbbbbk..",
      "....kddkkkkkkkkkk...",
      ".....kccceeeekk.....",
      "......kkkkkkkk......",
    ],
    coat: [
      "....kkkccbbcckkk....",
      "...klrrkrrrrrkrlk...",
      "...krrkrekukerkrk...",
      "...kddkrkuuukrkdk...",
      "...kcckdrkkkrdkck...",
      "...kbkkcbbbbcckkk...",
      "......kkkkkkkkk.....",
    ],
  },
  {
    // Orbit, wide eyes, luminous ear fins and a flight suit
    suit: ["#863fd7", "#e590ff", "#502895"],
    head: [
      ".......kkkkkk.......",
      ".....kkviivvvkk.....",
      "....kviivvvvvvvk....",
      "....kivvvvvvvvvvk...",
      ".kkkvvvvkkkvvkkkvk..",
      "kivvvvkkekkvvkekkk..",
      ".kvvvvkkkkkvkkkkk...",
      "..kvvvvkkkvvvkkvk...",
      "...kkvvvviivvvvvk...",
      ".....knvvvvkkvvk....",
      "......knnvvvvnk.....",
      ".......kknnnkk......",
      ".........kkk........",
    ],
    coat: [
      ".....kkeeuuueekk....",
      "....klrrkkkkrrrlk...",
      "....krkrreuerkrdk...",
      "....kdklrgggrdkvk...",
      "....kvkdrdddrdkk....",
      ".....kkccbccbck.....",
      "......kkkkkkkkk.....",
    ],
  },
  {
    // Pogo, tiny hat, curls, painted smile and bow tie
    suit: ["#e93458", "#ff929b", "#8e2d61"],
    head: [
      ".......kkkk.........",
      "......krrrgk........",
      "...kkkggggggkkk.....",
      "..kqqkkkkkkqqqqk....",
      ".kqaaqkeeeekqaqqk...",
      "..kqqkeekeeekkqk....",
      ".kqqkeeeekeeekk.....",
      ".kaqkeeeekexxxxk....",
      "..kqkeeeeeexxxxk....",
      "...kkexeeeeeexk.....",
      "....kkeexxxxeek.....",
      "......kkeeeekk......",
      "........kkkk........",
    ],
    coat: [
      ".....kggkrrkggk.....",
      "....klkggkkggkrk....",
      "....krkerrererkdk...",
      "....kdkreegeerkek...",
      "....kekrrrererkk....",
      ".....kkddgggddk.....",
      "......kkkkkkkkk.....",
    ],
  },
  {
    // Momo, round ears, tan muzzle and a curled tail
    suit: ["#1aa799", "#85f4b9", "#135278"],
    head: [
      ".........kk.........",
      ".......kkqqkk.......",
      ".....kkqqqqqqkk.....",
      "...kkqqqhhhqqqqkk...",
      "..kqqqhwwwwhwwwhk...",
      ".kqwwqhwwwwwwwwwk...",
      ".khppqhwwwkkwwkkk...",
      ".kqwwqhwwwkkwwkkk...",
      "..kkqqqwwwwwwwwwwk..",
      "....khqwwwppwwkkwk..",
      ".....khqwwwwwwwwk...",
      "......kkhppppppk....",
      "........kkkkkkk.....",
    ],
    coat: [
      ".....kklrrgggrk.....",
      "....kqqkrlrkrrrk....",
      "....kqhkdrgggrkqk...",
      "....kqkkrrrrrdkqk...",
      "....kwkkdrrrdkkwk...",
      ".....kkhqqqqhhkk....",
      "......kkkkkkkkk.....",
    ],
  },
];
function traveler(id, part, pal, h, sway, dye) {
  const model = travelers[id - 3];
  Object.assign(pal, {
    q: "#b35a30",
    h: "#572b2a",
    p: "#de8953",
    u: "#43f8ee",
    i: "#d0ff89",
    v: "#74da89",
    n: "#258477",
    x: "#ff3846",
  });
  // Dye the accents on each costume, leaving human faces and hair intact.
  if (dye) {
    if (id === 5) pal.u = pal.l;
    if (id === 6) [pal.i, pal.v, pal.n] = [pal.l, pal.r, pal.d];
    if (id === 7 || id === 8) [pal.q, pal.h] = [pal.r, pal.d];
    if (id === 8) [pal.r, pal.l] = [pal.trim, pal.e];
  }
  if (id === 8)
    part(
      [
        ".kkk................",
        "kqqqk...............",
        "kqkkk...............",
        "kqk.................",
        ".kqqkk..............",
        "..kkqqkk............",
        "....kkkk............",
      ],
      12 + sway,
    );
  if (id === 5 && sway > 0) pal.g = pal.u;
  part(model.head, h);
  part(model.coat, 13 + h);
  if (dye) part(["......kzzzzzzzk.....", ".......kzzezzk......"], 13 + h);
}

// Full silhouettes for the plate helmet, hovering cloak and living flame.
// Shade's scythe is part of the sprite and has no attack hitbox.
const spiritHeroes={
  9:{suit:["#d63654","#ff7756","#891b40"],rows:[
    ".....kkkkkk.........",
    "...kkllrrrlkk.......",
    "..klrrddkrrrk.......",
    "..krddk..krdk.......",
    "..kdk..kkkkkkkk.....",
    "...k..kceeecccck....",
    ".....kceellcccbck...",
    "....kceccgcccccbk...",
    "....kccbbgbbbbbbk...",
    "....kbkkkkkkkkkkk...",
    "....kbckkekkekkck...",
    "....kbbceccccccck...",
    ".....kbbckckckck....",
    "....krkbbcccccbk....",
    "...kllrkkggggkkck...",
    "..krrkceckggkcecck..",
    "..krdkcbccggcbbcbk..",
    ".krrdkbbcecccbkbk...",
    ".krddkgggggggggk....",
    "kdddkckbbccbbcck....",
    "kkkkkkkkkkkkkkkk...."
  ]},
  10:{suit:["#7046bf","#b598ff","#38255f"],rows:[
    "....kkkkkk..........",
    "..kkceeecck.........",
    ".kcecckkgbk.........",
    "kcckk...kgk.kkk.....",
    "kck.....kkkklrrk....",
    "kk....kkllrrrrrrk...",
    ".....kllrrrdddddkk..",
    ".....klrrdkkkkkkkrk.",
    "....klrrdkkkkkkkkdk.",
    "....krrdkkeekkeekdk.",
    "....krddkkllkkllkdk.",
    "....kdddkklkkklkkdk.",
    "....kdrddkkkkkkkdk..",
    "...kkrlrrddddddrrk..",
    "...kgkdrllgggllrdkk.",
    "..kggkrddkgwgkdrdrk.",
    "..kgkkrddrkgkdrddbk.",
    "..kgkldrdrrrdrddkk..",
    ".kgkkdrddrrddrdk....",
    ".kgkdrdrrddrdldk....",
    ".kkkrddlkddkddrk....",
    "...kldkkkdk.kkdk....",
    "..kkk...kk....kk...."
  ]},
  11:{suit:["#ff622d","#ffba42","#a21a43"],rows:[
    "..........l.........",
    ".........ll.........",
    "........lgl...l.....",
    ".....l..lgl..rl.....",
    ".....lrlggglrrl.....",
    "....lglggwgggrrl....",
    "....lgggwewgggll....",
    "...rlgwweewwwgglr...",
    "...rlgwkkkkkkkkgr...",
    "...drgkkkeekkeekr...",
    "...drgkkkggkkggkr...",
    "....drgkkkkkkkkr....",
    ".....drgggggggr.....",
    "....kkdrrrrrrdkk....",
    "...krlkddggddklrk...",
    "..lkrgkrgewgrkgrkl..",
    "..lggekrlgglrkeggl..",
    "...lrkkdrllrdkkrl...",
    ".....kdrggggrdk.....",
    ".....krrkddkrrk.....",
    ".....klgk..kglk.....",
    "....klggk..kgglk....",
    "....kkkkk..kkkkk...."
  ]}
};
