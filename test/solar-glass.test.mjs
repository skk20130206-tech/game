import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,SIGNALS,SHIP_TIERS,RESOURCE_TOOLS,XP_REWARDS,dist}=require('../game/core.js');

function until(g,done,input={}){
  for(let i=0;i<1600&&!done();i++)g.tick(1/30,input);
  assert.ok(done(), 'action did not finish on '+g.state.planet);
}
function approach(g,id){
  assert.ok(g.approach(id));
  until(g,()=>!g.pendingInteraction);
}
function landing(){
  // Graduate who gathered one iron and one plant deposit, then paid for Lumi's repair.
  const g=new Game();
  g.collectStarterTools();
  g.state.probeQuest.stage='complete';
  g.state.inventory.biomass=3;
  g.state.progression.xp=2*XP_REWARDS.mine+XP_REWARDS.probe;
  assert.ok(g.launch().ok);
  until(g,()=>!g.flight);
  assert.ok(g.warp('solara').ok);
  until(g,()=>!g.travel);
  assert.ok(g.land().ok);
  until(g,()=>!g.flight);
  return g;
}
function firstSignal(g){
  const {id,tones}=SIGNALS[0];
  approach(g,id);
  assert.ok(g.restoreSignal(id,tones).ok);
}

test('both survey orders lead from the first signal to Nix without a return warp or a plant reward',()=>{
  for(const order of [[1,2],[2,1]]){
    let g=landing();
    firstSignal(g);
    assert.deepEqual(g.state.inventory,{iron:4,crystal:5,biomass:3});
    const stories=new Set();
    for(const index of order){
      const plan=g.solarBlueprint(),site=plan.sites[index];
      assert.equal(plan.ready,false);
      assert.equal(g.planetAccess('nix').ok,false);
      approach(g,site.id);
      stories.add(g.events.find(e=>e.type==='relic-story'&&e.id===site.id).text);
      const saved=g.snapshot();
      assert.equal(g.studyRelic(site.id).ok,false);
      assert.deepEqual(g.snapshot(),saved);
      g=new Game(saved);
      assert.equal(g.solarBlueprint().count,plan.count+1);
    }
    assert.equal(stories.size,2);
    assert.deepEqual(g.state.inventory,{iron:12,crystal:15,biomass:3});
    for(let i=0;i<3;i++){
      const {next}=g.shipUpgradeStatus('solar');
      const n=g.missingDeposit(next.cost);
      assert.ok(n&&dist(n,g.state.player)<g.shipInfo().radius);
      g.equipTool(RESOURCE_TOOLS[n.type]);
      approach(g,n.id);
      until(g,()=>!n.hp,{interact:true});
      until(g,()=>!g.beam&&!g.cooldown);
    }
    assert.deepEqual(g.state.inventory,{iron:24,crystal:19,biomass:3});
    assert.equal(g.upgradeShip(1,'solar').ok,false);
    g.returnToShip();
    until(g,()=>!g.moveTarget);
    assert.equal(g.upgradeShip(1).ok,false);
    const xp=g.levelInfo().xp;
    assert.ok(g.upgradeShip(1,'solar').ok);
    assert.equal(g.upgradeShip(1,'solar').ok,false);
    assert.equal(g.levelInfo().xp,xp);
    g=new Game(g.snapshot());
    assert.deepEqual(g.state.inventory,{iron:0,crystal:3,biomass:3});
    assert.equal(g.shipInfo().name,'MK II');
    assert.equal(g.solarBlueprint(),null);
    assert.ok(g.launch().ok);
    until(g,()=>!g.flight);
    assert.ok(g.warp('nix').ok);
    until(g,()=>!g.travel);
    assert.ok(g.land().ok);
    until(g,()=>!g.flight);
    assert.deepEqual(g.state.visited,['verdant','solara','nix']);
    assert.equal(g.state.fuel,66);
  }
});

test('prior discoveries count, but only a restored Solara signal and all three distinct sites open the recipe',()=>{
  const g=landing();
  const saved=g.snapshot();
  saved.relics=g.world().relics.map(r=>r.id);
  saved.inventory={iron:24,crystal:16,biomass:0};
  saved.progression.xp=500;
  assert.equal(new Game(saved).upgradeShip(1,'solar').ok,false);
  saved.signals=[SIGNALS[0].id];
  const prior=new Game(saved);
  assert.ok(prior.solarBlueprint().ready);
  assert.ok(prior.upgradeShip(1,'solar').ok);
  assert.deepEqual(prior.state.inventory,{iron:0,crystal:0,biomass:0});
  saved.relics[2]=saved.relics[1];
  const duplicate=new Game(saved);
  assert.equal(duplicate.solarBlueprint().count,2);
  assert.equal(duplicate.upgradeShip(1,'solar').ok,false);
});

test('recheck the chosen recipe at purchase, preserving the original hull price and later tiers',()=>{
  const saved=landing().snapshot();
  saved.progression.xp=5000;saved.signals=[SIGNALS[0].id];
  saved.relics=saved.worlds.solara.relics.map(r=>r.id);
  saved.inventory={iron:100,crystal:80,biomass:40};
  for(const change of [
    g=>g.state.training=true,g=>g.state.planet='verdant',g=>g.state.mode='space',
    g=>g.state.progression.xp=0,g=>g.state.progression.shipTier=1,
    g=>g.state.inventory.crystal=15,g=>g.state.inventory.iron=23,
    g=>g.paused=true,g=>g.startFlight('launch'),g=>g.selectedBuild='habitat',
    g=>g.state.relics.pop(),g=>g.state.signals=[]
  ]){
    const g=new Game(saved);
    change(g);
    const before=g.snapshot();
    assert.equal(g.upgradeShip(g.state.progression.shipTier+1,'solar').ok,false);
    assert.deepEqual(g.snapshot(),before);
  }
  const g=new Game(saved);
  assert.equal(g.upgradeShip(1,'unknown').ok,false);
  assert.equal(g.upgradeShip(2,'solar').ok,false);
  assert.ok(g.shipUpgradeStatus('solar').ok);
  assert.deepEqual(SHIP_TIERS[1].cost,{iron:24,crystal:8,biomass:10});
  assert.ok(g.upgradeShip(1).ok);
  assert.equal(g.upgradeShip(2,'solar').ok,false);
  assert.deepEqual(g.state.inventory,{iron:76,crystal:72,biomass:30});
  assert.ok(g.upgradeShip(2).ok);
});
