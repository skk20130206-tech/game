import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,TOOLS,toolStats,xpForLevel,XP_REWARDS}=require('../game/core.js');
const {TrainingSession}=require('../game/tutorial.js');

function prepared(level=5){
  const g=new Game();
  g.collectStarterTools();
  g.state.player={x:335,y:420,angle:0};
  g.state.inventory={iron:100,crystal:50,biomass:50};
  assert.ok(g.build('workbench',440,420).ok);
  g.state.progression.xp=xpForLevel(level);
  g.events=[];
  return g;
}
const bench=g=>g.world().buildings.find(b=>b.type==='workbench').id;
const tick=(g,n=60)=>{for(let i=0;i<n;i++)g.tick(1/60);};

test('a v34 workbench works on reload, with two sequential upgrades and no extra XP',()=>{
  const old=prepared().snapshot();
  delete old.toolTiers;
  const g=new Game(old),id=bench(g);
  assert.deepEqual(g.state.toolTiers,{pickaxe:0,axe:0,sword:0});
  assert.equal(g.craftTool(id,'axe',2).ok,false);
  assert.ok(g.craftTool(id,'axe',1).ok);
  assert.equal(g.state.equippedTool,'axe');
  assert.equal(g.craftTool(id,'axe',1).ok,false);
  assert.deepEqual(g.state.inventory,{iron:76,crystal:44,biomass:39});
  assert.ok(g.craftTool(id,'axe',2).ok);
  assert.equal(g.craftTool(id,'axe',2).ok,false);
  assert.equal(g.toolCraftStatus(id,'axe').max,true);
  assert.deepEqual(g.state.inventory,{iron:58,crystal:36,biomass:33});
  assert.equal(g.events.filter(e=>e.type==='save').length,2);
  assert.deepEqual(g.state.progression,old.progression);
  const resumed=new Game(g.snapshot());
  assert.deepEqual(resumed.state.toolTiers,{pickaxe:0,axe:2,sword:0});
  assert.deepEqual(resumed.state.inventory,g.state.inventory);
  assert.equal(resumed.state.equippedTool,'axe');
  assert.deepEqual(resumed.state.tools,old.tools);
  assert.ok(resumed.equipTool('pickaxe').ok);
  assert.ok(resumed.equipTool('axe').ok);
  assert.equal(resumed.nearbyState().toolTiers.axe,2);
});

test('unlock thresholds and exact material costs are rechecked even after preview',()=>{
  const g=prepared(1),id=bench(g);
  g.state.progression.xp=xpForLevel(2)-1;
  assert.equal(g.craftTool(id,'pickaxe',1).ok,false);
  g.awardXp(1,'test');
  assert.ok(g.toolCraftStatus(id,'pickaxe').ok);
  g.state.inventory={iron:8,crystal:2,biomass:2};
  assert.deepEqual(g.toolCraftStatus(id,'pickaxe').missing,['식물 1개']);
  assert.equal(g.craftTool(id,'pickaxe',1).ok,false);
  g.state.inventory.biomass++;
  assert.ok(g.craftTool(id,'pickaxe',1).ok);
  assert.deepEqual(g.state.inventory,{iron:0,crystal:0,biomass:0});
  g.state.inventory={iron:18,crystal:8,biomass:6};
  g.state.progression.xp=xpForLevel(5)-1;
  assert.equal(g.craftTool(id,'pickaxe',2).ok,false);
  g.awardXp(1,'test');
  assert.ok(g.craftTool(id,'pickaxe',2).ok);
  assert.deepEqual(g.state.inventory,{iron:0,crystal:0,biomass:0});
});

test('invalid, stale, remote and interrupted requests leave state and effects unchanged',()=>{
  for(const reason of ['tool','unowned','tier','wrong type','other planet','gone','far','space','flight','warp','swing','building','paused','cinematic','training']){
    const g=prepared(),id=bench(g),s=g.state;
    if(reason==='unowned')s.tools=['pickaxe'];
    if(reason==='wrong type')g.world().buildings[0].type='habitat';
    if(reason==='other planet'){s.planet='solara';g.ensureWorld(s.planet);}
    if(reason==='gone')g.world().buildings=[];
    if(reason==='far')s.player.x=280;
    if(reason==='space')s.mode='space';
    if(reason==='flight')s.flight={kind:'launch'};
    if(reason==='warp')g.travel={planet:'nix'};
    if(reason==='swing')g.beam={tool:'pickaxe'};
    if(reason==='building')g.selectedBuild='solar';
    if(reason==='paused')g.paused=true;
    if(reason==='cinematic')s.probeQuest.stage='malfunction';
    if(reason==='training')s.training=true;
    const before=g.snapshot();
    const result=g.craftTool(id,reason==='tool'?'constructor':'sword',reason==='tier'?undefined:1);
    assert.equal(result.ok,false,reason);
    assert.deepEqual(g.snapshot(),before,reason);
    assert.deepEqual(g.events,[],reason);
  }
});

for(const [id,hits,amount] of [['pickaxe',2,6],['axe',1,5],['sword',2,4]]){
  test(id+' grades affect real impacts and yield exactly once per node',()=>{
    for(const tier of [1,2]){
      const g=prepared(),resource=TOOLS[id].resource;
      for(let n=1;n<=tier;n++)assert.ok(g.craftTool(bench(g),id,n).ok);
      const node=g.world().nodes.find(n=>n.type===resource);
      const start=g.state.inventory[resource],xp=g.levelInfo().xp;
      const expected=amount+(tier===2?2:0);
      assert.equal(toolStats(id,tier).hits,hits);
      assert.equal(toolStats(id,tier).amount,expected);
      g.state.player={x:node.x-45,y:node.y,angle:0};
      for(let i=0;i<hits;i++){
        assert.ok(g.interact(node.id).ok);
        assert.equal(g.state.inventory[resource],start);
        assert.equal(node.hp,node.maxHp-2*i);
        tick(g);
      }
      assert.equal(node.hp,0);
      assert.equal(g.interact(node.id).ok,false);
      assert.equal(g.state.inventory[resource],start+expected);
      assert.equal(g.state.stats.collected[resource],expected);
      assert.equal(g.state.stats.mined,1);
      assert.equal(g.levelInfo().xp,xp+XP_REWARDS.mine);
      assert.equal(g.events.filter(e=>e.kind==='break').length,1);
      assert.equal(g.events.filter(e=>e.kind==='mine').length,hits);
      const loaded=new Game(g.snapshot());
      assert.equal(loaded.world().nodes.find(n=>n.id===node.id).hp,0);
      assert.equal(loaded.state.inventory[resource],start+expected);
    }
  });
}

test('changing equipment before impact cancels even a one-hit upgraded harvest',()=>{
  const g=prepared(),node=g.world().nodes.find(n=>n.type==='biomass');
  assert.ok(g.craftTool(bench(g),'axe',1).ok);
  g.state.player={x:node.x-50,y:node.y,angle:0};
  assert.ok(g.interact(node.id).ok);g.equipTool('sword');tick(g);
  assert.equal(g.interact(node.id).ok,false);
  assert.equal(node.hp,node.maxHp);assert.equal(g.state.stats.mined,0);
});

test('invalid grades, unowned items and practice saves never grant upgraded equipment',()=>{
  const s=prepared().snapshot(),base={pickaxe:0,axe:0,sword:0};
  for(const invalid of [-1,1.1,3,Infinity,NaN,'2',null,true,{}]){
    s.toolTiers={pickaxe:invalid,wand:1};
    assert.deepEqual(new Game(s).state.toolTiers,base);
  }
  s.toolTiers={pickaxe:1,axe:2,sword:2};s.tools=['pickaxe','axe'];
  assert.deepEqual(new Game(s).state.toolTiers,{...base,pickaxe:1,axe:2});
  const session=new TrainingSession(s,{version:2,active:true,game:s});
  assert.deepEqual(new Game(session.state).state.toolTiers,base);
  session.tutorial.done.fill(true);
  assert.deepEqual(session.destination(new Game(session.state)),s);
  s.progression.xp=0;
  assert.deepEqual(new Game(s).state.toolTiers,base);
});
