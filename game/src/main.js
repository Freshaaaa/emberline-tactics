// EMBERLINE main: input (mouse + keyboard), game loop, screenshot poses.
import { TILE, BOARD_X, BOARD_Y, COLS, ROWS, CLASSES } from './data.js';
import { G, setSeed, startCampaign, startMission, selectUnit, tryMove, tryAttack,
  useAbility, endPlayerTurn, applyUpgrade, unitAt, dist, log } from './engine.js';
import { draw, buttons, abilityRange } from './render.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

let audio = null;
function beep(freq, dur = 0.08, type = 'square'){
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.05, audio.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
    o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + dur);
  } catch(e) { /* silent */ }
}

function tileFromEvent(e){
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (1280 / r.width);
  const my = (e.clientY - r.top) * (720 / r.height);
  return { mx, my,
    tx: Math.floor((mx - BOARD_X) / TILE), ty: Math.floor((my - BOARD_Y) / TILE) };
}

function handleButton(id){
  if (id === 'start' || id === 'restart'){ beep(520); startCampaign(); return; }
  if (id.startsWith('upgrade')){ beep(660); applyUpgrade(G.upgradeChoices[Number(id.slice(7))]); return; }
  if (G.screen !== 'battle' || G.phase !== 'player') return;
  if (id === 'endturn'){ beep(330); endPlayerTurn(); }
  if (id === 'wait' && G.selected){ G.selected.ap = 0; beep(262); nextUnit(); }
  if (id === 'ability' && G.selected){
    if (G.selected.cooldown > 0 || G.selected.ap <= 0) return;
    G.mode = G.mode === 'ability' ? 'move' : 'ability';
    beep(440);
    log('Ability ready: ' + CLASSES[G.selected.cls].ability + ' — pick a target.');
  }
}

function nextUnit(){
  const ready = G.units.filter(u => u.alive && u.side === 'player' && u.ap > 0);
  if (!ready.length){ selectUnit(null); return; }
  const idx = ready.indexOf(G.selected);
  selectUnit(ready[(idx + 1) % ready.length]);
}

function clickTile(tx, ty){
  if (G.screen !== 'battle' || G.phase !== 'player' || G.busy) return;
  if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return;
  G.cursor = {x:tx, y:ty};
  const clicked = unitAt(tx, ty);
  const u = G.selected;
  if (u && G.mode === 'ability'){
    if (useAbility(u, {x:tx, y:ty})){ beep(180,0.15,'sawtooth'); G.mode = 'move'; selectUnit(u); if (u.ap<=0) nextUnit(); }
    else beep(140);
    return;
  }
  if (clicked && clicked.side === 'player'){ selectUnit(clicked); beep(494); return; }
  if (u && clicked && clicked.side === 'enemy'){
    if (tryAttack(u, clicked)){ beep(196,0.12,'sawtooth'); if (u.ap<=0) nextUnit(); }
    else { log(clicked.name + ' is out of range (' + dist(u,clicked) + ' > ' + CLASSES[u.cls].range + ').'); beep(140); }
    return;
  }
  if (u && tryMove(u, tx, ty)){ beep(392); if (u.ap<=0) nextUnit(); }
}

canvas.addEventListener('mousemove', e => {
  const {tx,ty} = tileFromEvent(e);
  G.hover = (tx>=0 && ty>=0 && tx<COLS && ty<ROWS) ? {x:tx,y:ty} : null;
});
canvas.addEventListener('click', e => {
  const {mx,my,tx,ty} = tileFromEvent(e);
  for (const b of buttons){
    if (mx>=b.x && mx<=b.x+b.w && my>=b.y && my<=b.y+b.h){ handleButton(b.id); return; }
  }
  clickTile(tx,ty);
});

window.addEventListener('keydown', e => {
  const k = e.key;
  if (G.screen === 'title' && (k === 'Enter' || k === ' ')){ startCampaign(); return; }
  if ((G.screen === 'victory' || G.screen === 'defeat') && k === 'Enter'){ startCampaign(); return; }
  if (G.screen === 'upgrade' && ['1','2','3'].includes(k)){
    applyUpgrade(G.upgradeChoices[Number(k)-1]); return;
  }
  if (G.screen !== 'battle') return;
  if (k === 'Tab'){ e.preventDefault(); nextUnit(); }
  else if (k === 'e' || k === 'E') endPlayerTurn();
  else if (k === 'Escape'){ G.mode = 'move'; }
  else if (k === '1') handleButton('ability');
  else if (k.startsWith('Arrow')){
    e.preventDefault();
    if (k === 'ArrowLeft') G.cursor.x = Math.max(0, G.cursor.x-1);
    if (k === 'ArrowRight') G.cursor.x = Math.min(COLS-1, G.cursor.x+1);
    if (k === 'ArrowUp') G.cursor.y = Math.max(0, G.cursor.y-1);
    if (k === 'ArrowDown') G.cursor.y = Math.min(ROWS-1, G.cursor.y+1);
    G.hover = {...G.cursor};
  }
  else if (k === 'Enter' || k === ' ') clickTile(G.cursor.x, G.cursor.y);
});

// Screenshot poses (?shot=title|battle|upgrade|victory) — real game states.
const params = new URLSearchParams(location.search);
setSeed(Number(params.get('seed') || 42));
const shot = params.get('shot');
if (shot === 'battle' || shot === 'upgrade' || shot === 'victory'){
  startCampaign();
  if (shot !== 'battle'){
    // fast-forward: clear mission 1 board state for the pose
    for (const u of G.units) if (u.side === 'enemy') u.alive = false;
    G.kills = 5; G.shotsFired = 14; G.shotsHit = 11;
    if (shot === 'upgrade'){
      G.upgradeChoices = [
        {id:'plating',name:'Ash Plating',desc:'+6 max HP for the whole squad, heal 6'},
        {id:'sights',name:'Ember Sights',desc:'+8 hit chance for the whole squad'},
        {id:'edge',name:'Obsidian Edge',desc:'+2 damage for the whole squad'}];
      G.screen = 'upgrade';
    } else {
      G.mission = 2; G.screen = 'victory';
      G.upgradesTaken = ['Ash Plating','Obsidian Edge'];
    }
  } else {
    // mid-battle pose: advance squad, wound some units, select ranger aiming
    const [kaia, torv, sable, june] = G.units.filter(u => u.side === 'player');
    kaia.x = 5; kaia.y = 3; torv.x = 4; torv.y = 4; sable.x = 3; sable.y = 6; june.x = 2; june.y = 5;
    const foes = G.units.filter(u => u.side === 'enemy');
    foes[0].x = 8; foes[0].y = 3; foes[0].hp = 9;
    foes[2].x = 7; foes[2].y = 5; foes[2].hp = 6;
    kaia.hp = 19; G.turn = 3; G.kills = 1;
    selectUnit(torv);
    G.hover = {x:foes[0].x, y:foes[0].y};
    log('Torv lines up a shot on Ash Husk 1 — HIT 75%.');
    log('Kaia holds the Ember Rise. Flank bonus ready.');
  }
}
window.__game = G; // playtest hook
window.__clickTile = clickTile;
window.__endTurn = endPlayerTurn;

function frame(now){ draw(ctx, now); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
