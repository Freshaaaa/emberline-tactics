// EMBERLINE engine: state, pathfinding, combat math, enemy AI.
import { COLS, ROWS, CLASSES, TERRAIN, SQUAD, MISSIONS, UPGRADES } from './data.js';

let seed = 1234567;
export function setSeed(s){ seed = s >>> 0 || 1; }
export function rand(){ seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
export function randInt(a,b){ return a + Math.floor(rand() * (b - a + 1)); }

export const G = {
  screen:'title', mission:0, turn:1, phase:'player', // player | enemy | over
  units:[], selected:null, reachable:new Map(), hover:null, cursor:{x:1,y:2},
  mode:'move', // move | ability
  log:[], floaters:[], shots:[], shake:0, busy:false,
  mods:{ hp:0, hit:0, move:0, dmg:0 }, upgradesTaken:[], kills:0, shotsFired:0, shotsHit:0,
  message:'', upgradeChoices:[],
};

let nextId = 1;
function makeUnit(cls, name, side, x, y){
  const c = CLASSES[cls];
  const bonusHp = side === 'player' ? G.mods.hp : 0;
  return { id:nextId++, cls, name, side, x, y, hp:c.hp + bonusHp, maxHp:c.hp + bonusHp,
    ap:2, cooldown:0, stun:0, poison:0, alive:true, moved:false };
}

export function terrainAt(x,y){
  const m = MISSIONS[G.mission].map;
  if (x < 0 || y < 0 || y >= ROWS || x >= COLS) return TERRAIN['#'];
  return TERRAIN[m[y][x]] || TERRAIN['.'];
}
export function unitAt(x,y){ return G.units.find(u => u.alive && u.x === x && u.y === y) || null; }
export function dist(a,b){ return Math.abs(a.x-b.x) + Math.abs(a.y-b.y); }
export function log(msg){ G.log.unshift(msg); if (G.log.length > 7) G.log.pop(); }
export function floater(x,y,text,color){ G.floaters.push({x,y,text,color,t:performance.now()}); }

export function startCampaign(){
  G.mission = 0; G.mods = { hp:0, hit:0, move:0, dmg:0 };
  G.upgradesTaken = []; G.kills = 0; G.shotsFired = 0; G.shotsHit = 0;
  startMission(0);
}

export function startMission(idx){
  G.mission = idx; G.turn = 1; G.phase = 'player'; G.selected = null; G.mode = 'move';
  G.log = []; G.floaters = []; G.shots = []; G.busy = false; G.units = [];
  const m = MISSIONS[idx];
  SQUAD.forEach((s,i)=> G.units.push(makeUnit(s.cls, s.name, 'player', m.deploy[i][0], m.deploy[i][1])));
  m.enemies.forEach(([cls,x,y],i)=> G.units.push(makeUnit(cls, CLASSES[cls].name + ' ' + (i+1), 'enemy', x, y)));
  log(m.name); log(m.objective + '. Your move, Commander.');
  G.screen = 'battle';
  const first = G.units.find(u => u.side === 'player');
  selectUnit(first);
}

export function moveRange(u){ return CLASSES[u.cls].move + (u.side === 'player' ? G.mods.move : 0); }

// Dijkstra over terrain costs; occupied tiles block, own tile is start.
export function computeReachable(u){
  const reach = new Map(); const key = (x,y)=> x + ',' + y;
  const budget = moveRange(u);
  const open = [{x:u.x, y:u.y, cost:0}]; reach.set(key(u.x,u.y), 0);
  while (open.length){
    open.sort((a,b)=> a.cost - b.cost);
    const cur = open.shift();
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx = cur.x+dx, ny = cur.y+dy;
      if (nx<0||ny<0||nx>=COLS||ny>=ROWS) continue;
      const t = terrainAt(nx,ny); if (t.block) continue;
      const occ = unitAt(nx,ny); if (occ && occ !== u) continue;
      const nc = cur.cost + t.cost;
      if (nc > budget) continue;
      if (reach.has(key(nx,ny)) && reach.get(key(nx,ny)) <= nc) continue;
      reach.set(key(nx,ny), nc); open.push({x:nx,y:ny,cost:nc});
    }
  }
  reach.delete(key(u.x,u.y));
  return reach;
}

export function selectUnit(u){
  G.selected = u; G.mode = 'move';
  G.reachable = (u && u.side === 'player' && u.ap > 0 && G.phase === 'player') ? computeReachable(u) : new Map();
  if (u) G.cursor = {x:u.x, y:u.y};
}

export function isFlanked(attacker, target){
  // flanked if another living ally of attacker is adjacent to target on a different side
  return G.units.some(u => u.alive && u.side === attacker.side && u !== attacker &&
    dist(u,target) === 1 && Math.sign(u.x-target.x) !== Math.sign(attacker.x-target.x) ||
    (u.alive && u.side === attacker.side && u !== attacker && dist(u,target) === 1 &&
     Math.sign(u.y-target.y) !== Math.sign(attacker.y-target.y) && Math.sign(u.x-target.x) === Math.sign(attacker.x-target.x)));
}

export function hitChance(attacker, target, bonus = 0){
  const c = CLASSES[attacker.cls];
  let hit = c.hit + bonus + (attacker.side === 'player' ? G.mods.hit : 0);
  const tt = terrainAt(target.x,target.y), at = terrainAt(attacker.x,attacker.y);
  if (dist(attacker,target) > 1) hit -= tt.cover;          // cover only vs ranged
  if (at.elev > tt.elev) hit += 10;                          // high ground
  if (tt.elev > at.elev) hit -= 10;
  if (isFlanked(attacker,target)) hit += 15;
  return Math.max(5, Math.min(95, hit));
}

export function damageRoll(attacker, bonus = 0){
  const c = CLASSES[attacker.cls];
  return randInt(c.dmg[0], c.dmg[1]) + bonus + (attacker.side === 'player' ? G.mods.dmg : 0);
}

function applyDamage(target, dmg, source){
  target.hp -= dmg;
  floater(target.x, target.y, '-' + dmg, target.side === 'player' ? '#ff7a6b' : '#ffd166');
  if (target.hp <= 0 && target.alive){
    target.alive = false; target.hp = 0;
    floater(target.x, target.y, 'DOWN', '#ffffff');
    log(target.name + ' is down!');
    if (target.side === 'enemy') G.kills++;
  }
  checkEnd();
}

export function attack(attacker, target, opts = {}){
  const hit = hitChance(attacker, target, opts.hitBonus || 0);
  G.shots.push({x1:attacker.x,y1:attacker.y,x2:target.x,y2:target.y,t:performance.now(),
    color: attacker.side === 'player' ? '#ffd166' : '#c77dff'});
  if (attacker.side === 'player') G.shotsFired++;
  const roll = randInt(1,100);
  if (roll <= hit){
    let dmg = damageRoll(attacker, opts.dmgBonus || 0);
    const crit = opts.crit || roll <= 10;
    if (crit) dmg = Math.round(dmg * 1.5);
    if (attacker.side === 'player') G.shotsHit++;
    log(attacker.name + (crit ? ' CRITS ' : ' hits ') + target.name + ' for ' + dmg + ' (' + hit + '%).');
    applyDamage(target, dmg, attacker);
    if (opts.poison && target.alive){ target.poison = 2; log(target.name + ' is poisoned.'); }
    if (opts.stunChance && target.alive && rand() < opts.stunChance){ target.stun = 1; log(target.name + ' is STUNNED.'); }
    return true;
  }
  const why = terrainAt(target.x,target.y).cover && dist(attacker,target) > 1 ? ' — cover!' : '';
  log(attacker.name + ' misses ' + target.name + ' (' + hit + '%)' + why);
  floater(target.x, target.y, 'MISS', '#b8b2a7');
  return false;
}

export function useAbility(u, targetTile){
  // returns true if ability consumed
  if (u.cooldown > 0 || u.ap <= 0) return false;
  const c = CLASSES[u.cls];
  if (u.cls === 'vanguard' || u.cls === 'husk' || u.cls === 'brute'){
    const t = unitAt(targetTile.x, targetTile.y);
    if (!t || t.side === u.side || dist(u,t) > 1) return false;
    u.ap--; u.cooldown = 2;
    log(u.name + ' uses ' + c.ability + '!');
    attack(u, t, { hitBonus:10, dmgBonus:-2, stunChance: u.cls === 'vanguard' ? 1 : 0.5 });
    return true;
  }
  if (u.cls === 'ranger'){
    const t = unitAt(targetTile.x, targetTile.y);
    if (!t || t.side === u.side || dist(u,t) > 6) return false;
    u.ap--; u.cooldown = 2;
    log(u.name + ' lines up a Deadeye shot...');
    attack(u, t, { hitBonus:25, dmgBonus:4, crit:true });
    return true;
  }
  if (u.cls === 'pyro' || u.cls === 'acolyte'){
    if (dist(u,targetTile) > 4) return false;
    u.ap--; u.cooldown = 3; G.shake = 6;
    log(u.name + ' unleashes ' + c.ability + '!');
    for (let dy=-1; dy<=1; dy++) for (let dx=-1; dx<=1; dx++){
      const t = unitAt(targetTile.x+dx, targetTile.y+dy);
      if (t) applyDamage(t, u.cls === 'pyro' ? 6 : 5, u);
      floater(targetTile.x+dx, targetTile.y+dy, '✦', '#ff9e4f');
    }
    return true;
  }
  if (u.cls === 'medic'){
    const t = unitAt(targetTile.x, targetTile.y);
    if (!t || t.side !== u.side || dist(u,t) > 3) return false;
    u.ap--; u.cooldown = 2;
    const healed = Math.min(9, t.maxHp - t.hp);
    t.hp += healed;
    floater(t.x, t.y, '+' + healed, '#8fe388');
    log(u.name + ' dresses ' + t.name + ' (+' + healed + ' HP).');
    return true;
  }
  if (u.cls === 'stinger'){
    const t = unitAt(targetTile.x, targetTile.y);
    if (!t || t.side === u.side || dist(u,t) > 3) return false;
    u.ap--; u.cooldown = 2;
    log(u.name + ' spits venom!');
    attack(u, t, { poison:true });
    return true;
  }
  return false;
}

export function tryMove(u, x, y){
  if (u.ap <= 0) return false;
  if (!G.reachable.has(x + ',' + y)) return false;
  u.x = x; u.y = y; u.ap--; u.moved = true;
  log(u.name + ' moves to ' + terrainAt(x,y).name + '.');
  selectUnit(u);
  return true;
}

export function tryAttack(u, target){
  if (u.ap <= 0 || !target.alive || target.side === u.side) return false;
  if (dist(u,target) > CLASSES[u.cls].range) return false;
  u.ap--;
  attack(u, target);
  selectUnit(u);
  return true;
}

function startOfTurnEffects(side){
  for (const u of G.units){
    if (!u.alive || u.side !== side) continue;
    if (u.poison > 0){ u.poison--; log(u.name + ' takes 2 poison damage.'); applyDamage(u, 2, null); }
    if (u.cooldown > 0) u.cooldown--;
    u.ap = u.stun > 0 ? 0 : 2;
    if (u.stun > 0){ u.stun--; log(u.name + ' is stunned and loses the turn.'); }
    u.moved = false;
  }
}

export function endPlayerTurn(){
  if (G.phase !== 'player' || G.busy) return;
  G.phase = 'enemy'; G.selected = null; G.reachable = new Map();
  log('— Ashborn turn ' + G.turn + ' —');
  startOfTurnEffects('enemy');
  runEnemyTurn();
}

function bestTarget(u){
  const foes = G.units.filter(t => t.alive && t.side !== u.side);
  if (!foes.length) return null;
  // prefer low HP, then close, then flankable
  return foes.sort((a,b)=> (a.hp - b.hp) * 2 + dist(u,a) - dist(u,b))[0];
}

function aiStep(u){
  if (!u.alive || u.ap <= 0) return;
  const target = bestTarget(u); if (!target) return;
  const range = CLASSES[u.cls].range;
  // ability first if in a good spot
  if (u.cooldown === 0){
    if ((u.cls === 'acolyte') && dist(u,target) <= 4){ useAbility(u, {x:target.x,y:target.y}); return; }
    if (u.cls === 'stinger' && dist(u,target) <= 3 && target.poison === 0){ useAbility(u, target); return; }
    if ((u.cls === 'husk' || u.cls === 'brute') && dist(u,target) === 1){ useAbility(u, target); return; }
  }
  if (dist(u,target) <= range){ u.ap--; attack(u, target); return; }
  // move: reachable tile minimizing distance to target, bonus for cover/elev/flank adjacency
  const reach = computeReachable(u);
  let best = null, bestScore = 1e9;
  for (const k of reach.keys()){
    const [x,y] = k.split(',').map(Number);
    const d = Math.abs(x-target.x) + Math.abs(y-target.y);
    const t = terrainAt(x,y);
    let score = d * 10 - t.cover * 0.2 - t.elev * 3;
    if (d === 1) score -= 6; // get adjacent: flanking pressure
    if (score < bestScore){ bestScore = score; best = {x,y}; }
  }
  if (best){ u.x = best.x; u.y = best.y; u.ap--; }
  else u.ap = 0;
}

function runEnemyTurn(){
  G.busy = true;
  const queue = G.units.filter(u => u.alive && u.side === 'enemy');
  let i = 0;
  const step = () => {
    if (G.phase === 'over'){ G.busy = false; return; }
    while (i < queue.length && (!queue[i].alive || queue[i].ap <= 0)) i++;
    if (i >= queue.length){
      G.busy = false; G.turn++; G.phase = 'player';
      startOfTurnEffects('player');
      log('— Your turn ' + G.turn + ' —');
      const first = G.units.find(u => u.alive && u.side === 'player' && u.ap > 0);
      if (first) selectUnit(first);
      checkEnd();
      return;
    }
    aiStep(queue[i]);
    setTimeout(step, 420);
  };
  setTimeout(step, 500);
}

export function checkEnd(){
  if (G.phase === 'over') return;
  const players = G.units.some(u => u.alive && u.side === 'player');
  const enemies = G.units.some(u => u.alive && u.side === 'enemy');
  if (!enemies && players){
    G.phase = 'over';
    if (G.mission >= MISSIONS.length - 1){ G.screen = 'victory'; }
    else {
      G.upgradeChoices = [...UPGRADES].sort(()=> rand() - 0.5).slice(0,3);
      G.screen = 'upgrade';
    }
    log('Mission complete!');
  } else if (!players){
    G.phase = 'over'; G.screen = 'defeat';
  }
}

export function applyUpgrade(up){
  G.upgradesTaken.push(up.name);
  if (up.id === 'plating'){ G.mods.hp += 6; }
  if (up.id === 'sights'){ G.mods.hit += 8; }
  if (up.id === 'boots'){ G.mods.move += 1; }
  if (up.id === 'edge'){ G.mods.dmg += 2; }
  startMission(G.mission + 1);
  if (up.id === 'tonic' || up.id === 'plating'){
    for (const u of G.units) if (u.side === 'player') u.hp = u.maxHp;
  }
  log('Upgrade installed: ' + up.name);
}
