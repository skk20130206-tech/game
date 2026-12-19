import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,SHIP_PARTS,SHIP_TIERS,SPECIES,SIGNALS,exhibitStatus,xpForLevel,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const {TrainingSession}=require('../game/tutorial.js');
const tick=(g,frames,input={})=>{for(let i=0;i<frames;i++)g.tick(1/60,input);};
function pilot(tier=0){
  const g=new Game();g.state.progression={shipTier:tier,xp:xpForLevel(10)};
  g.state.inventory={iron:500,crystal:500,biomass:500};
  return g;
}
function install(g,key,rank){
  for(let i=0;i<rank;i++)assert.ok(g.upgradePart(key,i).ok,key+' rank '+(i+1));
}
test('16 discoverable species and one distinct rare animal per world, none in training',()=>{
  const all=PLANETS.flatMap(p=>p.species);
  assert.equal(new Set(all).size,16);
  assert.deepEqual(all.sort(),Object.keys(SPECIES).sort());
  for(const p of PLANETS){
    const g=new Game(),w=g.makeWorld(p);
    assert.equal(w.creatures.filter(c=>SPECIES[c.species].home).length,1);
    assert.equal(w.creatures[0].id,p.id+'-life-0-0');
    assert.equal(w.creatures[0].x,365);
    assert.ok(w.creatures.every(c=>SPECIES[c.species].planet===p.id));
    assert.equal(g.makeWorld(p,true).creatures.some(c=>SPECIES[c.species].home),false);
    const rare=w.creatures.at(-1);
    assert.ok(w.nodes.every(n=>dist(n,rare)>100));
  }
});
test('tracking all five habitats stops in scan range, greeting once grants one gift and a persistent companion',()=>{
  for(const p of PLANETS){
    const g=pilot(3),s=g.state;s.planet=p.id;s.visited=PLANETS.map(p=>p.id);
    const c=g.rareTarget(),spec=SPECIES[c.species],initial={...s.inventory};
    assert.equal(g.seekRare().action,'track',p.id);
    assert.ok(!s.discovered.includes(c.species));
    for(let i=0;i<900&&g.moveTarget;i++)g.tick(1/60);
    assert.ok(dist(s.player,c)<650&&dist(s.player,c)>160);
    assert.equal(g.seekRare().action,'scan');
    assert.ok(s.discovered.includes(c.species));assert.ok(!s.met.includes(c.species));
    assert.equal(g.waypoint?.rare,undefined);
    assert.equal(g.seekRare().action,'meet');
    for(let i=0;i<900&&!s.met.includes(c.species);i++)g.tick(1/60);
    assert.ok(s.met.includes(c.species),p.id);
    const xp=g.levelInfo().xp;
    assert.equal(g.befriend(c).first,false);assert.equal(g.levelInfo().xp,xp);
    for(const key of Object.keys(initial))assert.equal(s.inventory[key],initial[key]+(spec.gift[key]||0));
    assert.equal(s.inventory.biomass,initial.biomass);
    assert.ok(g.careForCreature(c.id,'pet').ok);assert.ok(g.careForCreature(c.id,'feed').ok);
    assert.ok(g.careForCreature(c.id,'follow').ok);
    const loaded=new Game(parseMain(JSON.stringify(g.snapshot())));
    assert.equal(loaded.rareTarget().id,loaded.state.companion);
    assert.equal(loaded.state.friendship[c.species],2);
    assert.equal(loaded.befriend(loaded.rareTarget()).first,false);
    assert.deepEqual(loaded.state.inventory,s.inventory);
  }
});
test('v37 exhibits need no new greetings and rare friends join the same projection',()=>{
  const old=pilot(3).snapshot();delete old.shipParts;
  old.visited=PLANETS.map(p=>p.id);
  old.met=old.discovered=Object.keys(SPECIES).filter(id=>!SPECIES[id].home);
  old.worlds.verdant.buildings=PLANETS.map((p,i)=>({type:'habitat',x:400,y:180*i,exhibit:p.id}));
  const g=new Game(old);
  assert.equal(g.state.met.length,11);
  assert.deepEqual(g.world().buildings.map(b=>b.exhibit),old.visited);
  assert.deepEqual(g.state.shipParts,{engine:0,recycler:0,scanner:0,support:0});
  for(const p of PLANETS){
    const before=exhibitStatus(g.state,p.id);assert.ok(before.ready);assert.ok(!before.rareMet);
    g.state.planet=p.id;g.befriend(g.rareTarget());
    const after=exhibitStatus(g.state,p.id);
    assert.ok(after.ready&&after.rareMet);assert.equal(after.count,before.count);
  }
  assert.equal(new Game(g.snapshot()).state.met.length,16);
});
test('a graduate can choose any first module, but cannot skip a hull tier or unlock a new route with parts',()=>{
  for(const part of Object.keys(SHIP_PARTS)){
    const session=new TrainingSession(null,null);session.tutorial.done.fill(true);
    const g=new Game(session.destination(new Game(session.state)));
    assert.ok(g.upgradePart(part,0).ok);
    assert.equal(g.partStatus(part).needsHull,true);
    const inventory={...g.state.inventory};
    assert.equal(g.upgradePart(part,1).ok,false);
    assert.deepEqual(g.state.inventory,inventory);assert.equal(g.planetAccess('nix').ok,false);
    assert.equal(g.state.progression.shipTier,0);
  }
});
test('twelve installs charge exact costs once, reject stale clicks and survive hull upgrades and reloads',()=>{
  const g=pilot(),s=g.state;
  for(let rank=0;rank<3;rank++){
    if(rank)assert.equal(g.upgradeShip(rank).ok,true);
    for(const key of Object.keys(SHIP_PARTS)){
      const inventory={...s.inventory},preview=g.partStatus(key);
      const {cost,after}=preview;g.events=[];
      assert.equal(g.upgradePart(key,rank).ok,true);
      assert.equal(g.upgradePart(key,rank).ok,false);
      assert.equal(g.events.filter(e=>e.type==='save').length,1);
      for(const k of Object.keys(after))assert.equal(g.shipInfo()[k],after[k],k);
      for(const k in inventory)assert.equal(s.inventory[k],inventory[k]-(cost[k]||0));
    }
  }
  assert.ok(g.upgradeShip(3).ok);
  assert.equal(s.progression.xp,xpForLevel(10));
  const g2=new Game(g.snapshot());
  for(const key of Object.keys(SHIP_PARTS)){
    assert.equal(g2.state.shipParts[key],3);assert.equal(g2.partStatus(key).max,true);assert.ok(!g2.upgradePart(key,3).ok);
  }
  assert.equal(g2.shipInfo().speed,1.95);assert.equal(g2.shipInfo().warpCost,9);
  assert.equal(SHIP_TIERS[3].speed,1.5);assert.equal(SHIP_TIERS[3].warpCost,12);
  assert.equal(new Game().shipInfo().speed,1);
});
test('invalid, unaffordable, busy and distant upgrades preserve inventory and levels',()=>{
  const g=pilot(2),s=g.state,before=g.snapshot();
  for(const key of ['toString','__proto__',null,['scanner'],'wrong'])assert.ok(!g.upgradePart(key,0).ok);
  for(const [owner,key,value] of [[g,'paused',true],[g,'beam',{}],[g,'travel',{}],[g,'selectedBuild','solar'],[s,'training',true],[s,'mode','space'],[s,'flight',{}],[s.player,'x',300],[s.probeQuest,'stage','repairing']]){
    const prior=owner[key];owner[key]=value;
    assert.ok(!g.upgradePart('scanner',0).ok,key);owner[key]=prior;
  }
  assert.deepEqual(s.inventory,before.inventory);assert.deepEqual(s.shipParts,before.shipParts);
  s.inventory.crystal=2;
  const inventory={...s.inventory};assert.equal(g.upgradePart('scanner',0).ok,false);assert.deepEqual(s.inventory,inventory);
  assert.equal(g.events.filter(e=>e.type==='save').length,0);
});
test('malformed, over-tier and training modules cannot leak bonuses',()=>{
  const old=pilot(1).snapshot();
  old.shipParts={engine:3,recycler:-1,scanner:'2',support:1.2,ghost:88};
  const g=new Game(old);assert.deepEqual(g.state.shipParts,{engine:0,recycler:0,scanner:0,support:0});
  old.shipParts={engine:2,recycler:2,scanner:2,support:2};old.training=true;
  const training=new Game(old);assert.deepEqual(training.state.shipParts,g.state.shipParts);
  assert.equal(training.rareTarget(),null);assert.equal(training.seekRare().ok,false);
  assert.equal(training.shipInfo().radius,650);assert.equal(training.oxygenSaving(),0);
  assert.ok(!training.upgradePart('support',0).ok);
});
test('engine and recycler change real flight distance, cruise consumption and exact warp threshold',()=>{
  for(const run of [false,true]){
    const base=pilot(3),tuned=pilot(3);install(tuned,'engine',3);install(tuned,'recycler',3);
    for(const g of [base,tuned]){g.state.mode='space';g.state.ship={x:0,y:0,angle:0};tick(g,60,{right:true,run});}
    assert.ok(Math.abs(tuned.state.ship.x/base.state.ship.x-1.3)<1e-9);
    assert.ok(Math.abs((100-tuned.state.fuel)/(100-base.state.fuel)-.75)<1e-8);
    tuned.state.fuel=8.99;assert.ok(!tuned.warp('prisma').ok);assert.equal(tuned.state.fuel,8.99);
    tuned.state.fuel=9;assert.ok(tuned.warp('prisma').ok);assert.equal(tuned.state.fuel,0);
    const loaded=new Game(tuned.snapshot());assert.equal(loaded.travel.planet,'prisma');assert.equal(loaded.shipInfo().warpCost,9);
  }
});
test('scanner expands actual creature and resource detection, displayed ring and recharge',()=>{
  for(let rank=0;rank<=3;rank++){
    const g=pilot(2);install(g,'scanner',rank);
    const r=650+rank*200,c=g.rareTarget();
    g.state.player={x:0,y:0,angle:0};
    const n=g.world().nodes.filter(n=>dist(n,g.state.player)<r).length;
    const result=g.scan();assert.equal(result.nodes,n);assert.equal(g.scanRing.radius,r);
    assert.equal(g.state.discovered.includes(c.species),rank>0);
    assert.equal(g.scanCooldown,5-rank);
    tick(g,(5-rank)*60-1);assert.ok(!g.scan().ok);tick(g,2);assert.ok(g.scan().ok);
  }
});
test('oxygen recycler stacks multiplicatively with the drone and does not reduce safe-zone refill',()=>{
  const g=pilot(3);install(g,'support',3);
  const s=g.state;s.player={x:1100,y:1200,angle:0};s.oxygen=75;
  assert.equal(g.oxygenSaving(),30);
  s.probeQuest.stage='complete';s.visited=PLANETS.map(p=>p.id);s.signals=SIGNALS.map(v=>v.id);s.relics=[...s.signals];
  const loaded=new Game(g.snapshot());assert.equal(loaded.oxygenSaving(),72);
  tick(loaded,60);
  assert.ok(Math.abs(75-loaded.state.oxygen-loaded.planet().oxygen*.28)<1e-8);
  loaded.state.player={x:100,y:0,angle:0};loaded.state.oxygen=50;tick(loaded,60);
  assert.ok(Math.abs(loaded.state.oxygen-65)<1e-8);
});
