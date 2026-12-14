// EMBERLINE data: unit classes, terrain, missions, upgrades.
export const COLS = 12, ROWS = 9, TILE = 64;
export const BOARD_X = 24, BOARD_Y = 84;

export const CLASSES = {
  vanguard: { name:'Vanguard', glyph:'V', hp:26, move:4, range:1, dmg:[7,10], hit:85,
    color:'#e8a33d', dark:'#8a5a17', ability:'Shield Bash', abilityDesc:'Melee: 5 dmg + STUN 1 turn',
    flavor:'Frontline wall of the Ashfall company.' },
  ranger:   { name:'Ranger', glyph:'R', hp:17, move:4, range:5, dmg:[5,8], hit:75,
    color:'#7fc96b', dark:'#3d6b30', ability:'Deadeye', abilityDesc:'Range 6: +25 hit, +4 dmg, crits',
    flavor:'Longbow over the cinder flats.' },
  pyro:     { name:'Pyromancer', glyph:'P', hp:15, move:3, range:3, dmg:[4,7], hit:80,
    color:'#e4572e', dark:'#7e2c12', ability:'Ember Nova', abilityDesc:'Blast 3x3: 6 dmg to all inside',
    flavor:'Carries the last bottled wildfire.' },
  medic:    { name:'Field Medic', glyph:'M', hp:18, move:4, range:2, dmg:[3,5], hit:80,
    color:'#e8e3d5', dark:'#8d8672', ability:'Field Dressing', abilityDesc:'Heal ally in range 3 for 9 HP',
    flavor:'Keeps the line standing.' },
  husk:     { name:'Ash Husk', glyph:'H', hp:16, move:3, range:1, dmg:[5,8], hit:75,
    color:'#9b8ea6', dark:'#4c4257', ability:'Cinder Slam', abilityDesc:'Heavy melee, may stun',
    flavor:'What the ash makes of the fallen.' },
  stinger:  { name:'Stinger', glyph:'S', hp:12, move:5, range:3, dmg:[4,6], hit:70,
    color:'#b565a7', dark:'#5e2f56', ability:'Venom Spit', abilityDesc:'Poisons: 2 dmg/turn, 2 turns',
    flavor:'Fast, spiteful, fragile.' },
  brute:    { name:'Cinder Brute', glyph:'B', hp:34, move:3, range:1, dmg:[8,12], hit:70,
    color:'#c73e4e', dark:'#5e1620', ability:'Cinder Slam', abilityDesc:'Heavy melee, may stun',
    flavor:'A siege engine that learned to walk.' },
  acolyte:  { name:'Ash Acolyte', glyph:'A', hp:14, move:3, range:4, dmg:[5,8], hit:72,
    color:'#6b7fd7', dark:'#2e3866', ability:'Ember Nova', abilityDesc:'Blast 3x3: 5 dmg to all inside',
    flavor:'Chants the fire back to life.' },
};

// terrain chars: . plain  f forest(cover)  ^ hill(elev)  # rock(block)  ~ ash marsh(slow)
export const TERRAIN = {
  '.': { name:'Cinder Plain', cost:1, cover:0,  elev:0, block:false },
  'f': { name:'Charwood',     cost:2, cover:20, elev:0, block:false },
  '^': { name:'Ember Rise',   cost:2, cover:10, elev:1, block:false },
  '#': { name:'Basalt Spire', cost:99,cover:0,  elev:0, block:true  },
  '~': { name:'Ash Marsh',    cost:3, cover:0,  elev:0, block:false },
};

export const SQUAD = [
  { cls:'vanguard', name:'Kaia' }, { cls:'ranger', name:'Torv' },
  { cls:'pyro', name:'Sable' },    { cls:'medic', name:'June' },
];

export const MISSIONS = [
  { name:'Mission 1 — The Charwood Road', objective:'Defeat all Ashborn',
    brief:'Ashborn husks block the only road through the charwood. Break them.',
    map:[
      '............',
      '.ff....##...',
      '.ff..^^.....',
      '.....^^..f..',
      '..~~....ff..',
      '..~~..#.....',
      '......#..ff.',
      '.f..........',
      '............',
    ],
    enemies:[ ['husk',9,1],['husk',10,3],['stinger',9,5],['husk',10,7],['stinger',8,7] ],
    deploy:[[1,2],[1,4],[0,6],[1,7]] },
  { name:'Mission 2 — Marsh of Cinders', objective:'Defeat all Ashborn',
    brief:'Acolytes chant in the ash marsh. Their novas punish tight formations — spread out.',
    map:[
      '..f......f..',
      '....~~......',
      '.#..~~..^^..',
      '.#......^^..',
      '...ff.......',
      '...ff..##...',
      '......##....',
      '.^^....~~.f.',
      '.^^....~~...',
    ],
    enemies:[ ['acolyte',10,1],['husk',9,3],['stinger',10,4],['acolyte',9,6],['husk',10,7],['stinger',8,2] ],
    deploy:[[1,1],[0,3],[1,5],[0,7]] },
  { name:'Mission 3 — The Ember Throne', objective:'Slay the Cinder Brute and its guard',
    brief:'The Brute holds the throne of basalt. Use the rises, flank it, end the ashfall.',
    map:[
      '....#..#....',
      '.f........f.',
      '.f..^^^^....',
      '....^^^^..#.',
      '..~~....~~..',
      '..~~.##.~~..',
      '.....##.....',
      '.ff......ff.',
      '............',
    ],
    enemies:[ ['brute',9,4],['acolyte',10,2],['husk',8,2],['husk',8,6],['stinger',10,6],['acolyte',10,7],['stinger',9,1] ],
    deploy:[[1,2],[0,4],[1,6],[0,7]] },
];

export const UPGRADES = [
  { id:'plating', name:'Ash Plating', desc:'+6 max HP for the whole squad, heal 6' },
  { id:'sights',  name:'Ember Sights', desc:'+8 hit chance for the whole squad' },
  { id:'boots',   name:'Cinder Boots', desc:'+1 move for the whole squad' },
  { id:'edge',    name:'Obsidian Edge', desc:'+2 damage for the whole squad' },
  { id:'tonic',   name:'Field Tonics', desc:'Heal the squad to full' },
];
