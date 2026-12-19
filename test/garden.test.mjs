import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,SIGNALS,STAR_GARDEN,exhibitStatus,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const reload=g=>new Game(parseMain(JSON.stringify(g.snapshot())));
function pilot(){
  const g=new Game(),s=g.state;
  s.planet='prisma';s.visited=PLANETS.map(p=>p.id);s.progression.shipTier=3;
  s.probeQuest.stage='complete';s.relics=SIGNALS.map(v=>v.id);
  s.signals=s.relics.slice(0,3);
  s.inventory={iron:35,biomass:21,crystal:20};
  return reload(g);
}
function until(g,done){
  for(let i=0;i<600&&!done();i++)g.tick(.05);
  assert.ok(done(),g.state.planet+' / '+JSON.stringify(g.gardenRoute()));
}
function restoreLast(g){
  const v=SIGNALS.at(-1),r=g.signalTarget();
  Object.assign(g.state.player,{x:r.x+75,y:r.y});
  assert.ok(g.restoreSignal(v.id,v.tones).complete);
}
test('after the fourth melody the route follows all five encounters, flights and reloads',()=>{
  let g=pilot();
  assert.equal(g.gardenRoute(),null);
  restoreLast(g);
  assert.equal(g.gardenRoute().planet,'prisma');
  const seen=new Set();
  for(let i=0;i<5;i++){
    g=reload(g);
    const {planet,species,count}=g.gardenRoute();
    assert.equal(count,i);
    assert.equal(planet,g.state.planet);
    seen.add(planet);
    if(g.gardenRoute().action==='track'){
      assert.equal(g.seekRare().action,'track');
      until(g,()=>!g.moveTarget);
    }
    assert.equal(g.gardenRoute().action,'scan');
    assert.ok(g.seekRare().ok);
    assert.equal(g.gardenRoute().count,i);
    g=reload(g);
    assert.equal(g.gardenRoute().action,'meet');
    assert.equal(g.seekRare().action,'meet');
    until(g,()=>g.state.met.includes(species));
    assert.equal(g.gardenRoute().count,i+1);
    assert.ok(g.events.some(e=>e.type==='dialogue'&&e.first&&e.species===species));
    if(i===4)break;
    assert.equal(g.gardenRoute().action,'return');
    const fuel=g.state.fuel;
    g.launch();
    until(g,()=>!g.moveTarget);
    assert.equal(g.gardenRoute().action,'launch');
    assert.ok(g.launch().ok);
    until(g,()=>!g.flight);
    const route=g.gardenRoute();
    assert.equal(route.action,'map');
    assert.ok(!seen.has(route.planet));
    assert.equal(g.state.fuel,fuel);
    assert.ok(g.warp(route.planet).ok);
    g=reload(g);
    until(g,()=>!g.travel);
    assert.equal(g.gardenRoute().action,'land');
    assert.equal(g.gardenRoute().planet,route.planet);
    assert.equal(g.state.fuel,fuel-g.shipInfo().warpCost);
    assert.ok(g.land(route.planet).ok);
    until(g,()=>!g.flight);
  }
  assert.equal(seen.size,5);
  assert.equal(reload(g).gardenRoute().action,'exhibit');
});
test('upgraded sensors skip the walk, greetings count once and any reachable orbit takes priority',()=>{
  const g=pilot();restoreLast(g);
  g.state.planet='verdant';Object.assign(g.state.player,{x:90,y:100});
  assert.equal(g.gardenRoute().action,'track');
  assert.ok(g.upgradePart('scanner',0).ok);
  assert.equal(g.gardenRoute().action,'scan');
  g.scan();
  const c=g.rareTarget();
  const {species}=g.gardenRoute();
  assert.equal(c.species,species);
  assert.equal(g.gardenRoute().count,0);
  g.befriend(c);const snapshot=g.snapshot();g.befriend(c);
  assert.deepEqual(g.state.inventory,snapshot.inventory);
  assert.equal(g.gardenRoute().count,1);
  assert.ok(g.launch().ok);until(g,()=>!g.flight);
  assert.equal(g.gardenRoute().planet,'solara');
  assert.ok(g.warp('nix').ok);until(g,()=>!g.travel);
  const resumed=reload(g);
  assert.equal(resumed.gardenRoute().planet,'nix');
  assert.equal(resumed.gardenRoute().action,'land');
  assert.ok(dist(resumed.state.ship,resumed.nearest().entity)<220);
});
test('previous rare encounters unlock a separate garden on each roof without changing costs, XP or existing exhibits',()=>{
  let g=pilot();
  g.state.planet='verdant';
  g.state.player={x:335,y:420,angle:0};
  assert.ok(g.build('habitat',440,420).ok);
  assert.ok(g.build('habitat',230,420).ok);
  g.state.met=g.state.discovered=[...new Set([...STAR_GARDEN.species,...PLANETS[0].species])];
  g=reload(g);
  const [a,b]=g.world().buildings;
  assert.ok(g.useBuilding(b.id,'exhibit','verdant').ok);
  const id=STAR_GARDEN.id;
  assert.ok(!g.useBuilding(a.id,'exhibit',id).ok);
  assert.equal(g.gardenRoute(),null);
  g.state.signals=[...g.state.relics];
  const before=g.snapshot();
  assert.ok(exhibitStatus(g.state,id).ready);
  g.events=[];
  assert.ok(g.useBuilding(a.id,'exhibit',id).ok);
  assert.ok(!g.useBuilding(a.id,'exhibit',id).ok);
  assert.equal(g.events.filter(e=>e.type==='save').length,1);
  const next=reload(g);
  assert.equal(next.gardenRoute().count,5);
  assert.deepEqual(next.state.inventory,before.inventory);
  assert.deepEqual(next.state.progression,before.progression);
  assert.deepEqual(next.world().buildings.map(home=>home.exhibit),[id,'verdant']);
  assert.ok(next.useBuilding(next.world().buildings[0].id,'exhibit',null).ok);
  assert.equal(reload(next).world().buildings[0].exhibit,undefined);
  for(const invalid of [{training:true},{met:STAR_GARDEN.species.slice(1)},{relics:[]},
    {signals:Array(4).fill(SIGNALS[0].id)},{visited:['verdant']},{probeQuest:{stage:'collecting'}}]){
    const loaded=new Game({...g.snapshot(),...invalid});
    assert.equal(loaded.world().buildings[0].exhibit,undefined);
    assert.ok(!loaded.useBuilding(loaded.world().buildings[0].id,'exhibit',id).ok);
    assert.notEqual(loaded.gardenRoute()?.action,'exhibit');
  }
});
test('the last friend points back to an existing home until the garden is displayed',()=>{
  const setup=pilot();
  restoreLast(setup);
  setup.state.planet='verdant';
  setup.state.player={x:335,y:420,angle:0};
  assert.ok(setup.build('habitat',440,420).ok);
  setup.state.planet='prisma';
  setup.state.met=setup.state.discovered=[...STAR_GARDEN.species];
  const g=reload(setup);
  const route=g.gardenRoute();
  assert.equal(route.planet,'verdant');
  assert.equal(route.action,'return');
  assert.equal(route.count,5);
  g.launch();until(g,()=>!g.moveTarget);
  assert.ok(g.launch().ok);until(g,()=>!g.flight);
  assert.equal(g.gardenRoute().action,'map');
  assert.ok(g.warp('verdant').ok);until(g,()=>!g.travel);
  assert.equal(g.gardenRoute().action,'land');
  assert.ok(g.land().ok);until(g,()=>!g.flight);
  assert.equal(g.gardenRoute().action,'exhibit');
  const [home]=g.world().buildings;
  assert.ok(g.approach(home.id));until(g,()=>!g.pendingInteraction);
  assert.ok(g.useBuilding(home.id,'exhibit',STAR_GARDEN.id).ok);
  g.state.planet='prisma';
  assert.equal(reload(g).gardenRoute().action,'exhibit');
});
