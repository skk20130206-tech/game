import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,productionStatus,dist,xpForLevel}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');

function settlement(){
  const g=new Game();
  g.collectStarterTools();
  g.state.player={x:335,y:420,angle:0};
  g.state.inventory={iron:12,biomass:8,crystal:4};
  assert.ok(g.build('habitat',440,420).ok);
  return g;
}
function reload(g){return new Game(parseMain(JSON.stringify(g.snapshot())));}
function home(g){return g.world().buildings[0];}
function wait(g,seconds){for(let i=0;i<seconds*20;i++)g.tick(.05);}
function until(g,done){
  for(let i=0;i<1200&&!done();i++)g.tick(.05);
  assert.ok(done(),'did not reach destination on '+g.state.planet);
}
function fly(g,planet){
  g.returnToShip();
  until(g,()=>!g.moveTarget);
  assert.ok(g.launch().ok);
  until(g,()=>!g.flight);
  assert.ok(g.warp(planet).ok);
  until(g,()=>!g.travel);
  assert.ok(g.land().ok);
  until(g,()=>!g.flight);
  assert.equal(g.state.planet,planet);
}

test('a first house makes a single batch on game time, even across a pause and two reloads',()=>{
  let g=reload(settlement());
  const xp=g.levelInfo().xp;
  assert.deepEqual(g.state.inventory,{iron:0,biomass:0,crystal:4});
  assert.equal(home(g).production,undefined);
  assert.ok(g.equipTool('axe').ok);
  assert.ok(g.useBuilding(home(g).id,'produce','biomass').ok);
  assert.equal(home(g).production.startedAt,0);
  wait(g,30);
  g.paused=true;
  wait(g,65);
  g=reload(g);
  assert.equal(g.productionRoute('verdant').job.remaining,30);
  assert.equal(g.useBuilding(home(g).id,'claim').ok,false);
  assert.equal(g.useBuilding(home(g).id,'produce','biomass').ok,false);
  wait(g,30);
  assert.equal(g.productionRoute('verdant').ready,1);
  wait(g,70);
  g=reload(g);
  assert.equal(g.state.inventory.biomass,0);
  assert.equal(g.useBuilding(home(g).id,'produce','biomass').ok,false);
  assert.ok(g.useBuilding(home(g).id,'claim').ok);
  assert.equal(g.useBuilding(home(g).id,'claim').ok,false);
  assert.ok(g.events.some(e=>e.type==='save'));
  g=reload(g);
  assert.equal(home(g).production,undefined);
  assert.equal(g.useBuilding(home(g).id,'claim').ok,false);
  assert.equal(g.state.inventory.biomass,5);
  assert.equal(g.state.stats.collected.biomass,5);
  assert.equal(g.state.stats.mined,0);
  assert.equal(g.levelInfo().xp,xp);
  assert.ok(g.useBuilding(home(g).id,'produce','biomass').ok);
});

test('local friendship boosts a batch at dispatch and the returned ore pays for an alloy tool',()=>{
  let g=settlement();
  const s=g.state,friend=g.world().creatures[0];
  s.player={x:friend.x-60,y:friend.y,angle:0};
  assert.ok(g.interact(friend.id).ok);
  assert.ok(g.careForCreature(friend.id,'pet').ok);
  assert.equal(g.careForCreature(friend.id,'follow').ok,false);
  assert.ok(g.careForCreature(friend.id,'feed').ok);
  assert.equal(g.productionOptions()[0].amount,6);
  assert.ok(g.careForCreature(friend.id,'follow').ok);
  assert.equal(g.productionOptions()[0].amount,8);
  s.player={x:335,y:420,angle:0};
  g.addResource('iron',16);g.addResource('biomass',8);g.addResource('crystal',2);
  assert.ok(g.build('workbench',230,350).ok);
  s.progression.xp=xpForLevel(2);
  assert.ok(g.equipTool('pickaxe').ok);
  assert.ok(g.useBuilding(home(g).id,'produce','iron').ok);
  assert.equal(home(g).production.helper,friend.species);
  assert.equal(g.toolCraftStatus(g.world().buildings[1].id,'pickaxe').ok,false);
  s.player={x:friend.x-60,y:friend.y,angle:0};
  assert.ok(g.careForCreature(friend.id,'follow').ok);
  assert.equal(s.companion,null);
  fly(g,'solara');
  g=reload(g);
  wait(g,60);
  const route=g.productionRoute('verdant');
  assert.ok(route.job.ready);
  assert.equal(route.job.amount,8);
  assert.equal(g.useBuilding(route.house.id,'claim').ok,false);
  fly(g,'verdant');
  const id=g.productionRoute('verdant').house.id;
  assert.equal(g.useBuilding(id,'claim').ok,false);
  assert.ok(g.approach(id));
  until(g,()=>!g.pendingInteraction);
  assert.ok(dist(g.state.player,home(g))<160);
  assert.ok(g.useBuilding(id,'claim').ok);
  assert.equal(g.state.inventory.iron,8);
  const bench=g.world().buildings[1];
  assert.ok(g.approach(bench.id));
  until(g,()=>!g.pendingInteraction);
  assert.ok(g.craftTool(bench.id,'pickaxe',1).ok);
  assert.equal(g.state.inventory.iron,0);
  assert.equal(reload(g).state.toolTiers.pickaxe,1);
});

test('only owned and equipped local tools start production, never in training or during another action',()=>{
  const g=settlement(),s=g.state,id=home(g).id;
  const start=()=>g.useBuilding(id,'produce','crystal');
  assert.equal(start().ok,false);
  g.equipTool('sword');
  for(const key of ['paused','travel','beam','selectedBuild']){
    const old=g[key];g[key]=true;
    assert.equal(start().ok,false);
    g[key]=old;
  }
  s.flight={kind:'launch'};
  assert.equal(start().ok,false);
  s.flight=null;
  s.tools=[];
  assert.equal(start().ok,false);
  s.tools=['sword'];
  assert.ok(start().ok);
  const raw=g.snapshot();raw.training=true;
  const t=new Game(raw);
  assert.deepEqual(t.productionOptions(),[]);
  assert.equal(t.productionRoute('verdant'),null);
  assert.equal(home(t).production,undefined);
  assert.equal(t.useBuilding(home(t).id,'produce','crystal').ok,false);
  for(const p of PLANETS.slice(1)){
    const saved=g.snapshot();
    saved.planet=p.id;saved.worlds[p.id]=saved.worlds.verdant;
    saved.worlds[p.id].buildings[0].production.resource='biomass';
    saved.tools=['axe'];saved.equippedTool='axe';
    const away=new Game(saved);
    assert.equal(home(away).production,undefined);
    assert.deepEqual(away.productionOptions().map(v=>v.resource),['iron','crystal']);
    assert.equal(away.useBuilding(home(away).id,'produce','biomass').ok,false);
  }
});

test('bad order fields never grant extra stock or erase a valid house and its roof display',()=>{
  const g=settlement(),s=g.state;
  s.met=[...PLANETS[0].species,'dunecrab'];s.friendship.dunecrab=3;
  assert.ok(g.useBuilding(home(g).id,'exhibit','verdant').ok);
  for(const job of [{resource:'__proto__',startedAt:0},null,...[-1,1,'0',null].map(startedAt=>({resource:'iron',startedAt}))]){
    home(g).production=job;
    const loaded=reload(g);
    assert.equal(home(loaded).production,undefined);
    assert.equal(home(loaded).exhibit,'verdant');
  }
  home(g).production={resource:'crystal',startedAt:0,helper:'dunecrab',amount:99999,ready:true};
  const loaded=reload(g),b=home(loaded),job=productionStatus(b,loaded.state.time);
  assert.equal(job.ready,false);
  assert.equal(job.amount,4);
  assert.equal(job.helper,null);
  assert.equal(b.exhibit,'verdant');
  home(g).type='solar';
  assert.equal(home(reload(g)).production,undefined);
});

test('a ready house takes priority over a closer order and a full bag keeps its crate intact',()=>{
  let g=settlement();
  g.state.inventory={iron:12,biomass:8,crystal:99998};
  assert.ok(g.build('habitat',230,350).ok);
  const far=g.world().buildings[1];
  g.equipTool('sword');
  assert.ok(g.useBuilding(far.id,'produce','crystal').ok);
  wait(g,40);
  assert.ok(g.useBuilding(home(g).id,'produce','crystal').ok);
  wait(g,20);
  g=reload(g);
  const route=g.productionRoute('verdant');
  assert.equal(route.house,g.world().buildings[1]);
  assert.equal(route.ready,1);
  assert.equal(g.useBuilding(route.house.id,'claim').ok,false);
  assert.equal(g.state.inventory.crystal,99998);
  g.state.inventory.crystal-=3;
  assert.ok(g.useBuilding(route.house.id,'claim').ok);
  assert.equal(g.state.inventory.crystal,99999);
  assert.equal(g.productionRoute('verdant').job.remaining,40);
  assert.equal(reload(g).state.inventory.crystal,99999);
});

test('low frame rates preserve the 60-second production clock without simulating a long physics step',()=>{
  const g=settlement();
  assert.ok(g.equipTool('axe').ok);
  assert.ok(g.useBuilding(home(g).id,'produce','biomass').ok);
  const frame=()=>{
    const budget=g.frameTime(.25);
    assert.ok(budget<=.1);
    for(let i=0;i<Math.round(budget*60);i++)g.tick(1/60);
  };
  for(let i=0;i<120;i++)frame();
  assert.equal(g.productionRoute('verdant').job.remaining,30);
  g.paused=true;assert.equal(g.frameTime(3600),0);
  assert.equal(g.productionRoute('verdant').job.remaining,30);
  g.paused=false;
  for(let i=0;i<119;i++)frame();
  assert.equal(g.productionRoute('verdant').ready,0);
  frame();
  assert.equal(g.productionRoute('verdant').ready,1);
  assert.ok(g.useBuilding(home(g).id,'claim').ok);
  assert.equal(g.state.inventory.biomass,5);
});
