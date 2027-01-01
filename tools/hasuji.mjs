// 刃すじの素: アストラルの技ごとに、剣の向きを 1 コマずつ記録する（出力 /tmp/edge.json）。次に python3 tools/hasuji.py
import {page, browser, errors} from './shot.mjs';import fs from 'fs';
page.setDefaultTimeout(300000);await page.setViewportSize({width:64,height:64});await page.waitForTimeout(300);
await page.evaluate(()=>{const G=window.__game;G.cfg.slots.forEach(s=>s.kind='human');G.cfg.stage='summit';G.quick()});await page.waitForFunction(()=>window.__game.state);
const out=await page.evaluate(async()=>{const G=window.__game;window.__still=true;G.tick=()=>{};G.controls.poll=n=>new Array(n).fill(0);G.advance(330,false);G.scene().visible=false;const M=(await import('/js/sim/moves.js')).MOVES.astral,res={};
for(const id of ['dash','ftilt','utilt','dtilt','getupatk','downatk','fsmash','usmash','dsmash','nair','fair','bair','uair','dair']){const air=/air$/.test(id),m=M[id];
Object.assign(G.state.fighters[1],{st:'idle',x:5500,y:0,vx:0,vy:0,ground:true,plat:-1});Object.assign(G.state.fighters[0],{st:air?'air':'idle',move:'',t:0,x:0,y:air?8000:0,vx:0,vy:0,ground:!air,plat:air?-2:-1,face:1,hitlag:0,hitstun:0,lag:0,dk:'',jumps:1,inv:0,bt:0,charge:0});G.advance(air?4:30,true);
Object.assign(G.state.fighters[0],{st:'attack',move:id,t:0,hitIds:[],charge:0,shot:false,vx:0,vy:0,x:0});const O=[];
for(let q=0;q<m.total+2;q++){G.advance(1,true);const f=G.state.fighters[0];if(f.st!=='attack')break;const k=G.view().views[0].k,H=k.nodes.weaponR;H.updateWorldMatrix(true,false);O.push([f.t,f.x/1000,f.y/1000,[...H.matrixWorld.elements].map(x=>+x.toFixed(5)),k.roll.rotation.z])}res[id]={O,hits:m.hits.map(h=>[h.f0,h.f1]),total:m.total,c:m.charge?m.charge.from:-1}}return res});
fs.writeFileSync('/tmp/edge.json',JSON.stringify(out));console.log(Object.keys(out).length,errors.filter(e=>!/404|ERR|403/.test(e)).slice(0,3));await browser.close();
