import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PROBE,RESOURCE_TOOLS,XP_REWARDS}=require('../game/core.js');

function landing(){
  const g=new Game();
  g.collectStarterTools();
  return g;
}
function arrive(g,n){
  assert.ok(g.approach(n.id));
  for(let i=0;i<360&&g.pendingInteraction;i++)g.tick(1/60);
  assert.equal(g.pendingInteraction,null);
}
function advance(g,held=false){
  for(let i=0;i<240;i++)g.tick(1/60,{interact:held});
}

test('each of the six landing deposits keeps its ring and receives the entire hold exactly once',()=>{
  for(let i=0;i<6;i++){
    const g=landing(),nodes=g.world().nodes,n=nodes[i];
    g.equipTool(RESOURCE_TOOLS[n.type]);
    arrive(g,n);
    assert.equal(g.nearest()?.entity,n,n.id);
    assert.equal(g.beam.nodeId,n.id);
    advance(g,true);
    assert.equal(n.hp,0);
    assert.ok(nodes.every(other=>other===n||other.hp===other.maxHp));
    assert.equal(g.state.stats.mined,1);
    assert.equal(g.levelInfo().xp,XP_REWARDS.mine);
    assert.equal(g.miningTarget,null);
    g.tick(1/60);
    assert.equal(g.waitForRelease,false);
  }
});

test('pressing interact en route or beside the ship cannot launch instead of hitting the selected crystal',()=>{
  const g=landing(),n=g.world().nodes.find(n=>n.type==='crystal');
  g.approach(n.id);
  assert.equal(g.interact().ok,false);
  advance(g);
  assert.equal(n.hp,n.maxHp);
  assert.equal(g.nearest().entity,n);
  assert.ok(g.equipTool('sword').ok);
  assert.equal(g.interact().resource,'crystal');
  advance(g);
  assert.equal(n.hp,n.maxHp-1);
  assert.equal(g.interact().resource,'crystal');
  assert.ok(!g.flight);
  assert.equal(new Game(g.snapshot()).miningTarget,null);
  g.tick(1/60,{right:true});
  assert.equal(g.miningTarget,null);
});

test('a new target, a cancelled route and flight release the old selection',()=>{
  const g=landing(),[a,b]=g.world().nodes;
  arrive(g,a);
  advance(g);
  assert.equal(g.nearest().entity,a);
  assert.ok(g.approach(b.id));
  g.tick(1/60,{left:true});
  assert.equal(g.pendingInteraction,null);
  assert.equal(g.miningTarget,null);
  arrive(g,a);
  advance(g);
  assert.ok(g.launch().ok);
  assert.equal(g.miningTarget,null);
});

test('Lumi suggests only missing materials and the two starter gathers lead to a separate repair decision',()=>{
  const g=landing();
  Object.assign(g.state.inventory,{iron:12,biomass:8,crystal:4});
  assert.equal(g.probeGatherTarget(),null);
  g.startProbeQuest();g.finishProbeScene();
  for(const type of ['iron','biomass']){
    const before={...g.state.inventory},n=g.probeGatherTarget();
    assert.equal(n.type,type);
    g.equipTool(RESOURCE_TOOLS[type]);
    arrive(g,n);
    assert.deepEqual(g.state.inventory,before);
    advance(g,true);
    g.tick(1/60);
  }
  assert.equal(g.probeGatherTarget(),null);
  arrive(g,PROBE);
  assert.equal(g.state.probeQuest.stage,'collecting');
  assert.deepEqual(g.state.inventory,{iron:18,biomass:13,crystal:4});
  assert.ok(g.repairProbe().ok);
  assert.equal(g.repairProbe().ok,false);
  assert.deepEqual(g.state.inventory,{iron:0,biomass:3,crystal:0});
});

test('the scanner respects tool ownership, range, depletion and planet when seeking repair supplies',()=>{
  const g=new Game();
  g.startProbeQuest();g.finishProbeScene();
  assert.equal(g.probeGatherTarget(),null);
  g.collectStarterTools();
  const w=g.world(),n=w.nodes[0];
  w.nodes=[n];n.x=g.state.player.x+700;n.y=g.state.player.y;
  assert.equal(g.probeGatherTarget(),null);
  g.state.shipParts.scanner=1;
  assert.equal(g.probeGatherTarget(),n);
  n.hp=0;
  assert.equal(g.probeGatherTarget(),null);
  g.state.planet='solara';
  assert.equal(g.probeGatherTarget(),null);
});
