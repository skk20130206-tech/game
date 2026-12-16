import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,SIGNALS,dist,xpForLevel,XP_REWARDS,MAX_LEVEL}=require('../game/core.js');

function pilot(tier=3){
  const g=new Game();
  g.collectStarterTools();
  g.state.progression={shipTier:tier,xp:xpForLevel(10)};
  g.state.probeQuest.stage='complete';
  return g;
}
function until(g,condition,dt=1/60){
  for(let i=0;i<Math.ceil(40/dt)&&!condition();i++)g.tick(dt);
  assert.ok(condition(),'timed out on '+g.planet().id);
}
function fly(g,id){
  assert.ok(g.launch().ok);
  until(g,()=>!g.flight);
  assert.ok(g.warp(id).ok);
  until(g,()=>!g.travel);
  assert.ok(g.land(id).ok);
  until(g,()=>!g.flight);
  g.tick(.016);
}
function atRelic(){
  const g=pilot();
  fly(g,'solara');
  const t=g.signalTarget();
  Object.assign(g.state.player,{x:t.x+65,y:t.y});
  return g;
}
test('all four missions can be completed with movement, a reload at every stop and a flight home',()=>{
  let g=pilot();
  for(const [i,v] of SIGNALS.entries()){
    fly(g,v.planet);
    assert.equal(g.waypoint.id,v.id);
    assert.ok(g.approach(v.id));
    until(g,()=>!g.pendingInteraction,i%2?.05:1/60);
    assert.ok(g.events.some(e=>e.type==='relic-story'&&e.id===v.id));
    assert.ok(g.state.relics.includes(v.id));
    const xp=g.state.progression.xp;
    const result=g.restoreSignal(v.id,v.tones);
    assert.deepEqual(result,{ok:true,count:i+1,complete:i===3,xp:XP_REWARDS.signal});
    assert.equal(g.state.progression.xp,xp+XP_REWARDS.signal);
    assert.equal(g.signalTarget(),null);
    assert.equal(g.waypoint,null);
    g=new Game(JSON.parse(JSON.stringify(g.snapshot())));
    assert.equal(g.oxygenSaving(),15*(i+1));
    assert.equal(g.restoreSignal(v.id,v.tones).ok,false);
    assert.equal(g.state.progression.xp,xp+XP_REWARDS.signal);
    assert.equal(g.launch().ok,false);
    until(g,()=>!g.moveTarget);
    assert.ok(dist(g.state.player,{x:0,y:0})<=190);
  }
  fly(g,'verdant');
  assert.equal(g.signalTarget(),null);
  assert.deepEqual(g.state.signals,SIGNALS.map(v=>v.id));
});
test('v35 studied relics reopen the puzzle without duplicating materials, XP or tools',()=>{
  const prior=atRelic(),v=SIGNALS[0];
  prior.state.toolTiers.pickaxe=2;
  prior.studyRelic(v.id);
  const legacy=prior.snapshot();
  delete legacy.signals;
  const g=new Game(legacy);
  assert.deepEqual(g.state.signals,[]);
  assert.equal(g.state.toolTiers.pickaxe,2);
  assert.equal(g.interact(v.id).type,'signal');
  assert.ok(g.events.some(e=>e.type==='signal-puzzle'&&e.id===v.id));
  assert.deepEqual(g.state.inventory,legacy.inventory);
  assert.equal(g.state.progression.xp,legacy.progression.xp);
  assert.ok(g.restoreSignal(v.id,v.tones).ok);
  assert.deepEqual(g.state.inventory,legacy.inventory);
});
test('invalid signals, busy states, duplicate submissions and out-of-range repairs grant nothing',()=>{
  const g=atRelic(),v=SIGNALS[0],fail=(id=v.id,tones=v.tones)=>{
    const before=g.snapshot();
    assert.equal(g.restoreSignal(id,tones).ok,false);
    assert.deepEqual(g.snapshot(),before);
  };
  fail();
  g.interact(v.id);
  for(const value of [null,'132',[1,2,3],[1,3,'2'],new Array(3),[1,3,2,1],[1,3]])fail(v.id,value);
  fail(SIGNALS[1].id);
  g.paused=true;fail();g.paused=false;
  g.selectedBuild='workbench';fail();g.selectedBuild=null;
  g.state.player.x+=200;fail();g.state.player.x-=200;
  g.state.probeQuest.stage='available';fail();g.state.probeQuest.stage='complete';
  g.state.progression.xp=xpForLevel(MAX_LEVEL);
  const result=g.restoreSignal(v.id,v.tones);
  assert.ok(result.ok);assert.equal(result.xp,0);fail();
});
test('signal saves keep only eligible, visited and investigated sites, never training bonuses',()=>{
  const g=atRelic(),v=SIGNALS[0];
  g.interact(v.id);
  const record=g.snapshot();
  record.signals=['nonsense',v.id,v.id,...SIGNALS.map(v=>v.id)];
  record.relics.push(SIGNALS[3].id);
  record.visited.push('nix');
  const valid=new Game(record);
  assert.deepEqual(valid.state.signals,[v.id]);
  assert.equal(valid.oxygenSaving(),15);
  const plain=new Game({...record,signals:null});
  const before=plain.state.oxygen;
  for(let i=0;i<60;i++){plain.tick(1/60);valid.tick(1/60);}
  assert.ok(Math.abs((before-valid.state.oxygen)/(before-plain.state.oxygen)-.85)<1e-7);
  for(const r of [{...record,training:true},{...record,probeQuest:{stage:'collecting'}}]){
    const locked=new Game(r);
    assert.equal(locked.signalFor(),null);
    assert.equal(locked.oxygenSaving(),0);
    assert.deepEqual(locked.state.signals,[]);
  }
});
test('warp save resumes exactly once, with correct arrival position and no second charge',()=>{
  const g=pilot(0);
  g.launch();g.finishFlight();g.events=[];
  assert.ok(g.warp('solara').ok);
  assert.ok(g.events.some(e=>e.type==='save'));
  for(let i=0;i<20;i++)g.tick(.05);
  const save=g.snapshot(),resumed=new Game(save);
  assert.equal(resumed.travel.age,g.travel.age);
  assert.ok(!resumed.warp('solara').ok);
  until(resumed,()=>!resumed.travel);
  assert.equal(resumed.nearest().entity.id,'solara');
  assert.equal(resumed.state.fuel,100-g.shipInfo().warpCost);
  assert.equal(resumed.state.stats.travel,1);
  const again=new Game(resumed.snapshot());
  assert.equal(again.travel,null);
  assert.ok(again.land().ok);
  for(const value of [{planet:'bogus',age:1},{planet:'prisma',age:1},{planet:'solara',age:NaN}]){
    assert.equal(new Game({...save,travel:value}).travel,null);
  }
  assert.equal(new Game({...save,mode:'surface'}).travel,null);
});
test('walking to a target routes around the ship and manual steering cancels the whole queue',()=>{
  const g=pilot(),w=g.world();
  w.buildings.push({type:'workbench',id:'bench',x:-300,y:0,level:1});
  Object.assign(g.state.player,{x:280,y:0});
  assert.equal(g.approach('missing'),false);
  assert.ok(g.approach('bench'));
  g.tick(.03,{up:true});
  assert.equal(g.pendingInteraction,null);assert.equal(g.moveTarget,null);
  assert.ok(g.approach('bench'));
  until(g,()=>!g.pendingInteraction);
  assert.ok(g.events.some(e=>e.type==='building-menu'&&e.id==='bench'));
  assert.ok(dist(g.state.player,w.buildings.at(-1))<115);
});
