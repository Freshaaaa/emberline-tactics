// Playtest + screenshots for EMBERLINE. Serves game/ locally, drives real input.
import { chromium } from '/home/hatch/workspace/testnet-daily/node_modules/playwright/index.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const GAME = '/home/hatch/workspace/makefun/tactics-20261214/game';
const SHOTS = '/home/hatch/workspace/makefun/tactics-20261214/screenshots';
const MIME = { '.html':'text/html', '.js':'text/javascript', '.css':'text/css' };
const server = http.createServer(async (req,res)=>{
  const path = req.url.split('?')[0] === '/' ? '/index.html' : req.url.split('?')[0];
  try { const data = await readFile(join(GAME,path));
    res.writeHead(200,{'Content-Type':MIME[extname(path)]||'application/octet-stream'}); res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port = server.address().port;
const base = `http://127.0.0.1:${port}`;
console.log('serving', base);

const browser = await chromium.launch({ args:['--proxy-server=http://127.0.0.1:18080','--proxy-bypass-list=localhost,127.0.0.1','--ignore-certificate-errors'] });
const page = await browser.newPage({ viewport:{width:1280,height:720} });
const errors = [];
page.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
page.on('pageerror', e => errors.push(String(e)));
let pass=0, fail=0;
const check=(name,ok,detail='')=>{ ok?pass++:fail++; console.log((ok?'PASS ':'FAIL ')+name+(detail?' — '+detail:'')); };

// title
await page.goto(base+'/?seed=42'); await page.waitForTimeout(600);
check('title screen', await page.evaluate(()=>window.__game.screen==='title'));
await page.screenshot({path:SHOTS+'/2-title.jpg', type:'jpeg', quality:82});

// start campaign via Enter
await page.keyboard.press('Enter'); await page.waitForTimeout(400);
check('battle starts', await page.evaluate(()=>window.__game.screen==='battle' && window.__game.units.length===9));

// move selected unit via clickTile hook (same path as mouse)
const before = await page.evaluate(()=>{const u=window.__game.selected; return {x:u.x,y:u.y,ap:u.ap};});
await page.evaluate(()=>{ const g=window.__game; const k=[...g.reachable.keys()][0]; const [x,y]=k.split(',').map(Number); window.__clickTile(x,y); });
const after = await page.evaluate(()=>{const u=window.__game.units.find(u=>u.name==='Kaia'); return {x:u.x,y:u.y,ap:u.ap};});
check('unit moves, AP spent', (after.x!==before.x||after.y!==before.y) && after.ap===before.ap-1, JSON.stringify(after));

// Tab cycles, E ends turn, AI acts and returns control
await page.keyboard.press('Tab'); await page.waitForTimeout(200);
await page.keyboard.press('e');
await page.waitForFunction(()=>window.__game.phase==='player' && window.__game.turn===2, null, {timeout:15000});
check('enemy AI turn completes, turn 2', true);
const logLen = await page.evaluate(()=>window.__game.log.length);
check('battle log populated', logLen>0, 'lines='+logLen);

// simulate several full rounds: end turn repeatedly, game must progress without crash
for (let i=0;i<4;i++){
  await page.evaluate(()=>window.__endTurn());
  await page.waitForFunction(()=>window.__game.phase!=='enemy', null, {timeout:20000}).catch(()=>{});
  await page.waitForTimeout(300);
  const scr = await page.evaluate(()=>window.__game.screen);
  if (scr!=='battle') break;
}
const state = await page.evaluate(()=>({screen:window.__game.screen, turn:window.__game.turn,
  players:window.__game.units.filter(u=>u.alive&&u.side==='player').length,
  enemies:window.__game.units.filter(u=>u.alive&&u.side==='enemy').length}));
check('multi-round sim progresses', state.turn>=3, JSON.stringify(state));

// screenshot poses
for (const [pose,name] of [['battle','1-battle.jpg'],['upgrade','3-upgrade.jpg'],['victory','4-victory.jpg']]){
  await page.goto(base+`/?shot=${pose}&seed=42`); await page.waitForTimeout(700);
  await page.screenshot({path:SHOTS+'/'+name, type:'jpeg', quality:82});
  console.log('shot', name);
}
check('no console/page errors', errors.length===0, errors.join(' | ').slice(0,300));
console.log(`RESULT ${pass} pass ${fail} fail`);
await browser.close(); server.close();
process.exit(fail?1:0);
