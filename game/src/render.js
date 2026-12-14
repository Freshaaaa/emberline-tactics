// EMBERLINE render: board, units, HUD, screens. Canvas 2D, no assets.
import { COLS, ROWS, TILE, BOARD_X, BOARD_Y, CLASSES, TERRAIN, MISSIONS } from './data.js';
import { G, terrainAt, unitAt, dist, hitChance } from './engine.js';

export const buttons = [];
function btn(x,y,w,h,id,label,sub){
  buttons.push({x,y,w,h,id});
  return {x,y,w,h,label,sub};
}
function rr(ctx,x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function text(ctx,s,x,y,size,color,align='left',bold=false){
  ctx.fillStyle = color; ctx.font = (bold?'700 ':'') + size + 'px Georgia, serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(s,x,y);
}

const TILE_COLORS = {
  '.':['#4a3b2c','#423426'], 'f':['#2e4630','#29402b'], '^':['#6b5636','#61502f'],
  '#':['#3a3a42','#33333b'], '~':['#5c5148','#544a41'],
};

function drawTile(ctx,x,y){
  const m = MISSIONS[G.mission].map; const ch = m[y][x];
  const px = BOARD_X + x*TILE, py = BOARD_Y + y*TILE;
  ctx.fillStyle = TILE_COLORS[ch][(x+y)%2];
  ctx.fillRect(px,py,TILE,TILE);
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.strokeRect(px+0.5,py+0.5,TILE-1,TILE-1);
  // deterministic speckle
  let s = (x*73 + y*149) % 97;
  ctx.fillStyle = 'rgba(255,190,120,0.10)';
  for (let i=0;i<4;i++){ s = (s*37+11)%97; ctx.fillRect(px + (s%56)+3, py + ((s*7)%56)+3, 3, 2); }
  if (ch === 'f'){ // charwood trees
    for (const [ox,oy] of [[16,20],[40,14],[28,42]]){
      ctx.strokeStyle = '#1c2b1e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(px+ox,py+oy+16); ctx.lineTo(px+ox,py+oy-8); ctx.stroke();
      ctx.fillStyle = '#3f6b3a';
      ctx.beginPath(); ctx.arc(px+ox,py+oy-12,11,0,7); ctx.fill();
      ctx.fillStyle = '#54854c';
      ctx.beginPath(); ctx.arc(px+ox-4,py+oy-16,7,0,7); ctx.fill();
    }
    text(ctx,'COVER',px+TILE/2,py+TILE-8,9,'#a8d69a','center',true);
  }
  if (ch === '^'){ // ember rise
    ctx.fillStyle = '#7d683f';
    ctx.beginPath(); ctx.moveTo(px+8,py+50); ctx.lineTo(px+32,py+14); ctx.lineTo(px+56,py+50); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff9e4f';
    ctx.beginPath(); ctx.moveTo(px+26,py+24); ctx.lineTo(px+32,py+14); ctx.lineTo(px+38,py+24); ctx.closePath(); ctx.fill();
    text(ctx,'HIGH +10',px+TILE/2,py+TILE-8,9,'#ffd9a0','center',true);
  }
  if (ch === '#'){ // basalt spire
    ctx.fillStyle = '#55555f';
    ctx.beginPath(); ctx.moveTo(px+14,py+58); ctx.lineTo(px+26,py+8); ctx.lineTo(px+40,py+58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d6d78';
    ctx.beginPath(); ctx.moveTo(px+34,py+58); ctx.lineTo(px+46,py+22); ctx.lineTo(px+56,py+58); ctx.closePath(); ctx.fill();
  }
  if (ch === '~'){ // ash marsh
    ctx.strokeStyle = 'rgba(190,200,210,0.35)'; ctx.lineWidth = 2;
    for (let i=0;i<3;i++){ ctx.beginPath(); ctx.arc(px+18+i*14, py+20+i*12, 8, 0.2, 2.6); ctx.stroke(); }
    text(ctx,'SLOW',px+TILE/2,py+TILE-8,9,'#c9d4dd','center',true);
  }
}

function drawUnit(ctx,u,now){
  const c = CLASSES[u.cls];
  const px = BOARD_X + u.x*TILE + TILE/2, py = BOARD_Y + u.y*TILE + TILE/2;
  const bob = Math.sin(now/400 + u.id*1.7) * 1.5;
  // shadow + team ring
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(px,py+22,18,6,0,0,7); ctx.fill();
  ctx.strokeStyle = u.side === 'player' ? '#ffd166' : '#c77dff'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(px,py+22,19,7,0,0,7); ctx.stroke();
  const spent = u.side === 'player' && u.ap <= 0 && G.phase === 'player';
  ctx.globalAlpha = spent ? 0.55 : 1;
  // body silhouette per class
  ctx.fillStyle = c.color; ctx.strokeStyle = c.dark; ctx.lineWidth = 2;
  const by = py + bob;
  if (u.cls === 'vanguard' || u.cls === 'brute'){
    rr(ctx,px-15,by-12,30,32,6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.dark; rr(ctx,px-19,by-6,10,24,4); ctx.fill(); // shield
    ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(px+2,by-18,9,0,7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = c.dark; ctx.fillRect(px-7,by-28,18,7); // helm
  } else if (u.cls === 'ranger' || u.cls === 'stinger'){
    ctx.beginPath(); ctx.moveTo(px,by-26); ctx.lineTo(px+13,by+20); ctx.lineTo(px-13,by+20); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(px,by-16,8,0,7); ctx.fill();
    ctx.strokeStyle = '#5a3d1e'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(px+14,by,14,-1.2,1.2); ctx.stroke(); // bow
  } else if (u.cls === 'pyro' || u.cls === 'acolyte'){
    ctx.beginPath(); ctx.moveTo(px,by-30); ctx.lineTo(px+14,by+20); ctx.lineTo(px-14,by+20); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe9c9'; ctx.beginPath(); ctx.arc(px,by-12,7,0,7); ctx.fill();
    const fl = 5 + Math.sin(now/90 + u.id)*2;
    ctx.fillStyle = '#ffb347'; ctx.beginPath(); ctx.arc(px+16,by-14,fl,0,7); ctx.fill();
    ctx.fillStyle = '#ff7847'; ctx.beginPath(); ctx.arc(px+16,by-14,fl*0.55,0,7); ctx.fill();
  } else if (u.cls === 'medic'){
    rr(ctx,px-12,by-10,24,30,8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2d5b8'; ctx.beginPath(); ctx.arc(px,by-17,8,0,7); ctx.fill();
    ctx.fillStyle = '#c73e4e';
    ctx.fillRect(px-2,by-4,4,14); ctx.fillRect(px-7,by+1,14,4);
  } else { // husk
    rr(ctx,px-12,by-14,24,34,10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d8d2e0'; ctx.beginPath(); ctx.arc(px,by-20,8,0,7); ctx.fill();
    ctx.fillStyle = '#2a2433';
    ctx.beginPath(); ctx.arc(px-3,by-21,2,0,7); ctx.arc(px+3,by-21,2,0,7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // glyph badge
  ctx.fillStyle = 'rgba(20,14,10,0.85)';
  ctx.beginPath(); ctx.arc(px-20,py-24,9,0,7); ctx.fill();
  text(ctx,c.glyph,px-20,py-23,11,'#ffe9c9','center',true);
  // HP bar + number
  const w = 46, frac = Math.max(0,u.hp/u.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(px-w/2-1,py+27,w+2,9);
  ctx.fillStyle = frac > 0.5 ? '#7fc96b' : frac > 0.25 ? '#e8a33d' : '#e4572e';
  ctx.fillRect(px-w/2,py+28,w*frac,7);
  text(ctx,u.hp+'',px,py+31,9,'#fff','center',true);
  // AP pips
  for (let i=0;i<2;i++){
    ctx.fillStyle = i < u.ap ? '#ffd166' : 'rgba(255,255,255,0.25)';
    ctx.beginPath(); ctx.arc(px+16+i*10,py-24,4,0,7); ctx.fill();
  }
  if (u.stun > 0) text(ctx,'STUN',px,py-38,10,'#ffe066','center',true);
  if (u.poison > 0) text(ctx,'☠',px+22,py-34,13,'#a8e063','center',true);
  if (G.selected === u){
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    ctx.strokeRect(BOARD_X+u.x*TILE+2, BOARD_Y+u.y*TILE+2, TILE-4, TILE-4);
  }
}

function drawBoard(ctx,now){
  for (let y=0;y<ROWS;y++) for (let x=0;x<COLS;x++) drawTile(ctx,x,y);
  // reachable overlay
  if (G.selected && G.phase === 'player'){
    for (const k of G.reachable.keys()){
      const [x,y] = k.split(',').map(Number);
      ctx.fillStyle = G.mode === 'ability' ? 'rgba(255,120,70,0.20)' : 'rgba(120,200,255,0.13)';
      ctx.fillRect(BOARD_X+x*TILE+2, BOARD_Y+y*TILE+2, TILE-4, TILE-4);
      ctx.strokeStyle = 'rgba(160,220,255,0.7)'; ctx.lineWidth = 1;
      ctx.strokeRect(BOARD_X+x*TILE+2.5, BOARD_Y+y*TILE+2.5, TILE-5, TILE-5);
    }
    // attackable enemies ring
    const u = G.selected, range = G.mode === 'ability' ? abilityRange(u) : CLASSES[u.cls].range;
    for (const e of G.units){
      if (!e.alive || e.side === u.side) continue;
      if (dist(u,e) <= range){
        ctx.strokeStyle = '#ff5a4e'; ctx.lineWidth = 3;
        ctx.strokeRect(BOARD_X+e.x*TILE+3, BOARD_Y+e.y*TILE+3, TILE-6, TILE-6);
      }
    }
    if (G.mode === 'ability' && (u.cls === 'pyro')){
      ctx.fillStyle = 'rgba(255,140,60,0.15)';
      ctx.beginPath(); ctx.arc(BOARD_X+u.x*TILE+32, BOARD_Y+u.y*TILE+32, TILE*4, 0, 7); ctx.fill();
    }
  }
  // cursor
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 2;
  ctx.strokeRect(BOARD_X+G.cursor.x*TILE+1, BOARD_Y+G.cursor.y*TILE+1, TILE-2, TILE-2);
  for (const u of G.units) if (u.alive) drawUnit(ctx,u,now);
  // shots
  G.shots = G.shots.filter(s => now - s.t < 350);
  for (const s of G.shots){
    const p = (now - s.t)/350;
    const x1 = BOARD_X+s.x1*TILE+32, y1 = BOARD_Y+s.y1*TILE+32;
    const x2 = BOARD_X+s.x2*TILE+32, y2 = BOARD_Y+s.y2*TILE+32;
    ctx.strokeStyle = s.color; ctx.lineWidth = 3; ctx.globalAlpha = 1-p;
    ctx.beginPath(); ctx.moveTo(x1+(x2-x1)*Math.max(0,p-0.25), y1+(y2-y1)*Math.max(0,p-0.25));
    ctx.lineTo(x1+(x2-x1)*p, y1+(y2-y1)*p); ctx.stroke(); ctx.globalAlpha = 1;
  }
  // floaters
  G.floaters = G.floaters.filter(f => now - f.t < 1100);
  for (const f of G.floaters){
    const p = (now - f.t)/1100;
    ctx.globalAlpha = 1-p;
    text(ctx,f.text,BOARD_X+f.x*TILE+32,BOARD_Y+f.y*TILE+6-p*30,17,f.color,'center',true);
    ctx.globalAlpha = 1;
  }
}

export function abilityRange(u){
  return { vanguard:1, ranger:6, pyro:4, medic:3 }[u.cls] || CLASSES[u.cls].range;
}

function panel(ctx,x,y,w,h,title){
  ctx.fillStyle = 'rgba(28,20,15,0.94)'; rr(ctx,x,y,w,h,10); ctx.fill();
  ctx.strokeStyle = '#8a6a3d'; ctx.lineWidth = 2; rr(ctx,x,y,w,h,10); ctx.stroke();
  if (title) text(ctx,title,x+14,y+16,14,'#ffd9a0','left',true);
}

function drawButton(ctx,b,active=false,disabled=false){
  ctx.fillStyle = disabled ? '#3a332c' : active ? '#8a5a17' : '#57432a';
  rr(ctx,b.x,b.y,b.w,b.h,8); ctx.fill();
  ctx.strokeStyle = active ? '#ffd166' : '#8a6a3d'; ctx.lineWidth = 2; rr(ctx,b.x,b.y,b.w,b.h,8); ctx.stroke();
  text(ctx,b.label,b.x+b.w/2,b.y+(b.sub?16:b.h/2),15,disabled?'#8d8578':'#ffe9c9','center',true);
  if (b.sub) text(ctx,b.sub,b.x+b.w/2,b.y+34,11,'#d8c9a8','center');
}

function drawHUD(ctx,now){
  // top bar
  ctx.fillStyle = '#1d150f'; ctx.fillRect(0,0,1280,72);
  ctx.strokeStyle = '#8a6a3d'; ctx.beginPath(); ctx.moveTo(0,72); ctx.lineTo(1280,72); ctx.stroke();
  text(ctx,'EMBERLINE',24,26,26,'#ffd166','left',true);
  text(ctx,MISSIONS[G.mission].name,24,54,14,'#d8c9a8');
  const foes = G.units.filter(u=>u.alive&&u.side==='enemy').length;
  const mine = G.units.filter(u=>u.alive&&u.side==='player').length;
  text(ctx,'TURN ' + G.turn,560,26,22,'#fff','center',true);
  text(ctx,G.phase === 'player' ? '◆ YOUR MOVE' : G.phase === 'enemy' ? '◆ ASHBORN MOVE' : '◆ DONE',
    560,54,14,G.phase==='player'?'#8fe388':'#c77dff','center',true);
  text(ctx,'Squad ' + mine + '/4    Ashborn left ' + foes + '    Kills ' + G.kills,1256,26,16,'#ffe9c9','right',true);
  text(ctx,MISSIONS[G.mission].objective,1256,54,13,'#d8c9a8','right');

  // right panel
  const px = 808, pw = 448;
  panel(ctx,px,84,pw,196,'TURN ORDER');
  const order = [...G.units].filter(u=>u.alive)
    .sort((a,b)=> (a.side===b.side? b.ap-a.ap : a.side==='player'?-1:1));
  order.slice(0,8).forEach((u,i)=>{
    const y = 118 + i*20;
    ctx.fillStyle = CLASSES[u.cls].color;
    ctx.beginPath(); ctx.arc(px+24,y,7,0,7); ctx.fill();
    text(ctx,u.name + ' · ' + CLASSES[u.cls].name,px+40,y,13,u.side==='player'?'#ffe9c9':'#d9c2f0');
    text(ctx,'HP ' + u.hp + '/' + u.maxHp + '  AP ' + u.ap + (u.cooldown?'  CD '+u.cooldown:''),
      px+pw-14,y,12,'#b8ab90','right');
  });

  // selected unit card / preview
  panel(ctx,px,292,pw,196,'');
  const u = G.selected;
  const hoverUnit = G.hover ? unitAt(G.hover.x,G.hover.y) : null;
  if (u){
    const c = CLASSES[u.cls];
    text(ctx,u.name + ' — ' + c.name,px+14,318,19,'#ffd166','left',true);
    text(ctx,'HP ' + u.hp + '/' + u.maxHp + '   AP ' + u.ap + '/2   Move ' + (c.move + G.mods.move) +
      '   Range ' + c.range + '   Dmg ' + c.dmg[0] + '-' + c.dmg[1],px+14,346,14,'#ffe9c9');
    text(ctx,'Tile: ' + terrainAt(u.x,u.y).name,px+14,366,13,'#b8ab90');
    if (hoverUnit && hoverUnit.side !== u.side && dist(u,hoverUnit) <= (G.mode==='ability'?abilityRange(u):c.range)){
      const hit = hitChance(u,hoverUnit, G.mode==='ability'&&u.cls==='ranger'?25:0);
      ctx.fillStyle = 'rgba(120,30,20,0.55)'; rr(ctx,px+14,378,pw-28,44,8); ctx.fill();
      text(ctx,'▶ ' + hoverUnit.name + '  HP ' + hoverUnit.hp + '/' + hoverUnit.maxHp +
        '   HIT ' + hit + '%   DMG ' + c.dmg[0] + '-' + c.dmg[1],px+26,392,15,'#fff','left',true);
      const notes = [];
      if (terrainAt(hoverUnit.x,hoverUnit.y).cover && dist(u,hoverUnit)>1) notes.push('cover -' + terrainAt(hoverUnit.x,hoverUnit.y).cover);
      if (terrainAt(u.x,u.y).elev > terrainAt(hoverUnit.x,hoverUnit.y).elev) notes.push('high ground +10');
      text(ctx,notes.length ? notes.join(' · ') : 'clean shot — click to fire',px+26,410,12,'#ffd9a0');
    } else {
      text(ctx,G.mode==='ability' ? 'Choose a target for ' + c.ability + ' (Esc cancels)'
        : 'Click blue tile to move · red enemy to attack',px+14,392,13,'#d8c9a8');
      text(ctx,c.flavor,px+14,412,12,'#8d8578');
    }
    drawButton(ctx,btn(px+14,430,200,46,'ability',c.ability,
      u.cooldown ? 'cooldown ' + u.cooldown : c.abilityDesc), G.mode==='ability', u.cooldown>0||u.ap<=0);
    drawButton(ctx,btn(px+226,430,96,46,'wait','Wait','end unit'), false, u.ap<=0);
    drawButton(ctx,btn(px+334,430,100,46,'endturn','END TURN','E'), false, G.phase!=='player');
  } else {
    text(ctx,G.phase==='enemy' ? 'Ashborn are moving…' : 'Select a unit (Tab cycles).',px+14,330,15,'#d8c9a8');
    drawButton(ctx,btn(px+334,430,100,46,'endturn','END TURN','E'), false, G.phase!=='player');
  }

  // log
  panel(ctx,px,500,pw,160,'BATTLE LOG');
  G.log.slice(0,6).forEach((l,i)=> text(ctx,l,px+14,534+i*21,13,i===0?'#ffe9c9':'#a99c82'));
  text(ctx,'Arrows+Enter · Tab next unit · 1 ability · E end turn',24,692,13,'#8d8578');
}

function drawTitle(ctx,now){
  const grad = ctx.createLinearGradient(0,0,0,720);
  grad.addColorStop(0,'#2a1a10'); grad.addColorStop(0.6,'#4a2415'); grad.addColorStop(1,'#17100b');
  ctx.fillStyle = grad; ctx.fillRect(0,0,1280,720);
  // ember particles
  for (let i=0;i<70;i++){
    const x = (i*173 + now*0.02*(1+i%3)) % 1280, y = 720 - ((i*97 + now*0.05) % 720);
    ctx.fillStyle = 'rgba(255,' + (140+i%80) + ',60,' + (0.25+(i%5)*0.12) + ')';
    ctx.beginPath(); ctx.arc(x,y,1.5+(i%3),0,7); ctx.fill();
  }
  // distant spires
  ctx.fillStyle = '#241610';
  for (let i=0;i<9;i++){ const x=i*160-40,h=180+((i*67)%160);
    ctx.beginPath(); ctx.moveTo(x,720); ctx.lineTo(x+70,720-h); ctx.lineTo(x+140,720); ctx.closePath(); ctx.fill(); }
  text(ctx,'EMBERLINE',640,120,84,'#ffd166','center',true);
  text(ctx,'A S H F A L L   C O M M A N D',640,172,24,'#ffb37a','center',true);
  text(ctx,'Turn-based tactics on a burning grid. Four souls against the Ashborn.',640,214,18,'#e8dcc4','center');
  // squad parade cards
  const classes = ['vanguard','ranger','pyro','medic'];
  classes.forEach((cls,i)=>{
    const c = CLASSES[cls], x = 190 + i*230, y = 262;
    panel(ctx,x,y,200,190,'');
    ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(x+100,y+52,30,0,7); ctx.fill();
    text(ctx,c.glyph,x+100,y+54,34,'#1d150f','center',true);
    text(ctx,c.name,x+100,y+102,18,'#ffe9c9','center',true);
    text(ctx,'HP '+c.hp+' · Move '+c.move+' · Rng '+c.range,x+100,y+126,13,'#b8ab90','center');
    text(ctx,c.ability,x+100,y+150,14,'#ffd166','center',true);
    text(ctx,c.abilityDesc,x+100,y+170,11,'#d8c9a8','center');
  });
  drawButton(ctx,btn(490,492,300,62,'start','▶  BEGIN CAMPAIGN','3 missions · upgrades between battles'));
  text(ctx,'Mouse or keyboard · Cover, high ground and flanking decide every shot',640,592,15,'#cbb894','center');
  text(ctx,'Charwood = cover · Ember Rise = +10 hit · Flank = +15 hit · Ash Marsh = slow',640,622,14,'#a99c82','center');
}

function drawEnd(ctx,title,sub,color){
  ctx.fillStyle = 'rgba(15,10,7,0.88)'; ctx.fillRect(0,0,1280,720);
  text(ctx,title,640,210,64,color,'center',true);
  text(ctx,sub,640,268,20,'#e8dcc4','center');
  const acc = G.shotsFired ? Math.round(100*G.shotsHit/G.shotsFired) : 0;
  panel(ctx,440,320,400,170,'CAMPAIGN RECORD');
  text(ctx,'Kills: ' + G.kills,640,368,18,'#ffe9c9','center');
  text(ctx,'Shots: ' + G.shotsHit + '/' + G.shotsFired + ' hit (' + acc + '%)',640,400,18,'#ffe9c9','center');
  text(ctx,'Upgrades: ' + (G.upgradesTaken.join(', ') || 'none'),640,432,15,'#b8ab90','center');
  drawButton(ctx,btn(490,530,300,58,'restart','↻  PLAY AGAIN',''));
}

function drawUpgrade(ctx){
  ctx.fillStyle = 'rgba(15,10,7,0.9)'; ctx.fillRect(0,0,1280,720);
  text(ctx,'MISSION COMPLETE',640,130,52,'#8fe388','center',true);
  text(ctx,'The squad catches its breath. Choose one upgrade:',640,182,19,'#e8dcc4','center');
  G.upgradeChoices.forEach((up,i)=>{
    const x = 190 + i*310, y = 240;
    panel(ctx,x,y,280,220,'');
    text(ctx,'✦',x+140,y+52,40,'#ffd166','center',true);
    text(ctx,up.name,x+140,y+104,22,'#ffe9c9','center',true);
    // wrap desc
    const words = up.desc.split(' '); let line='', ly=y+140;
    for (const w of words){ if ((line+' '+w).length > 26){ text(ctx,line,x+140,ly,14,'#b8ab90','center'); ly+=20; line=w; } else line = line?line+' '+w:w; }
    text(ctx,line,x+140,ly,14,'#b8ab90','center');
    drawButton(ctx,btn(x+40,y+168,200,42,'upgrade'+i,'CHOOSE',''));
  });
  text(ctx,'Next: ' + MISSIONS[G.mission+1].name,640,530,17,'#ffd9a0','center',true);
  text(ctx,MISSIONS[G.mission+1].brief,640,562,15,'#b8ab90','center');
}

export function draw(ctx,now){
  buttons.length = 0;
  ctx.save();
  if (G.shake > 0){ ctx.translate((Math.random()-0.5)*G.shake,(Math.random()-0.5)*G.shake); G.shake *= 0.85; if (G.shake<0.4) G.shake=0; }
  ctx.fillStyle = '#17110c'; ctx.fillRect(-10,-10,1300,740);
  if (G.screen === 'title'){ drawTitle(ctx,now); }
  else if (G.screen === 'upgrade'){ drawBoard(ctx,now); drawHUD(ctx,now); drawUpgrade(ctx); }
  else if (G.screen === 'victory'){ drawBoard(ctx,now); drawHUD(ctx,now);
    drawEnd(ctx,'🏆 THE ASHFALL ENDS','The Brute falls. The road home is open.','#ffd166'); }
  else if (G.screen === 'defeat'){ drawBoard(ctx,now); drawHUD(ctx,now);
    drawEnd(ctx,'THE LINE BREAKS','The ash takes another company. Try again, Commander.','#ff7a6b'); }
  else { drawBoard(ctx,now); drawHUD(ctx,now); }
  ctx.restore();
}
