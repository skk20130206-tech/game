import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,ORE,WRECK,SITE_REACH,ORE_RETURN,ORE_HP,siteDistance,XP_REWARDS,xpForLevel}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const reload=g=>new Game(parseMain(JSON.stringify(g.snapshot())));
function step(g,frames,input={}){
  for(let i=0;i<frames;i++)g.tick(1/60,input);
}
function launch(planet=PLANETS[0]){
  const g=new Game();
  g.state.planet=planet.id;
  if(!g.state.visited.includes(planet.id))g.state.visited.push(planet.id);
  g.ensureWorld(planet.id);
  g.collectStarterTools();
  assert.ok(g.launch().ok);
  step(g,210);
  assert.equal(g.state.mode,'space');
  return g;
}
function fly(g,site){
  assert.ok(g.flyToSite(site.id).ok);
  for(let i=0;i<1200&&g.moveTarget;i++)g.tick(1/60);
  assert.equal(g.moveTarget,null);
  assert.ok(siteDistance(g.state.ship,site)<=SITE_REACH);
  assert.equal(g.nearest()?.entity,site);
  assert.equal(g.land().ok,false);
}
function atOre(){
  const g=launch();
  g.scan();fly(g,ORE);
  return g;
}
function atWreck(){
  const g=atOre();
  step(g,240,{interact:true});fly(g,WRECK);
  return g;
}

test('all five departures can follow the distress call without colliding or losing landing access',()=>{
  for(const site of [ORE,WRECK])for(const planet of PLANETS){
    assert.ok(siteDistance(planet,site)-planet.r>SITE_REACH+105);
  }
  assert.ok(siteDistance(ORE,WRECK)>SITE_REACH*2);
  for(const p of PLANETS){
    const g=launch(p);
    assert.deepEqual(g.orbitSites(),[]);
    assert.equal(g.flyToSite(ORE.id).ok,false);
    assert.equal(g.scan().site,ORE.id);
    assert.equal(g.flyToSite(WRECK.id).ok,false);
    assert.equal(g.exploreWreck('radio').ok,false);
    fly(g,ORE);
    step(g,240,{interact:true});
    assert.equal(g.state.stats.mined,1);
    assert.equal(g.orbitObjective(),WRECK);
    assert.equal(g.state.inventory.iron,6);
    fly(g,WRECK);
    assert.equal(g.interact().type,'wreck');
    assert.ok(g.events.some(e=>e.type==='wreck'));
    assert.ok(g.warp(p.id).ok);
    assert.deepEqual(g.orbitSites(),[]);
    assert.equal(g.exploreWreck('engine').ok,false);
    step(g,150);assert.equal(g.land().planet,p.id);
    step(g,210);assert.deepEqual(g.orbitSites(),[]);
  }
});

test('manual thrust cancels a bypass and height matters for mining and boarding',()=>{
  const g=launch();
  g.scan();g.flyToSite(ORE.id);
  step(g,12,{ascend:true});
  assert.equal(g.moveTarget,null);
  g.state.ship={...g.state.ship,x:ORE.x,y:ORE.y,z:ORE.z+SITE_REACH+5};
  assert.equal(g.nearest(),null);assert.equal(g.mineAsteroid().ok,false);
  const w=atWreck();
  w.state.ship={...w.state.ship,x:WRECK.x,y:WRECK.y,z:WRECK.z-SITE_REACH-1};
  assert.equal(w.exploreWreck('radio').ok,false);
  assert.deepEqual(w.state.salvage.rooms,[]);
});

test('ore needs an equipped pickaxe and bag space at impact, with no rewards for an interrupted swing',()=>{
  const g=atOre(),s=g.state;
  s.tools=['axe'];s.equippedTool='axe';
  assert.equal(g.interact().ok,false);
  s.tools.push('pickaxe');
  assert.equal(g.interact().tool,'pickaxe');
  step(g,90,{interact:true});assert.equal(s.salvage.hp,ORE_HP);
  s.inventory.iron=99994;assert.equal(g.interact().ok,false);
  s.inventory.iron=0;step(g,1);
  assert.equal(g.interact().phase,'windup');
  const pos={...s.ship};s.ship.z=640;
  step(g,60);assert.equal(s.salvage.hp,ORE_HP);
  s.ship=pos;g.interact();g.equipTool('axe');step(g,60);
  assert.equal(s.salvage.hp,ORE_HP);
  g.equipTool('pickaxe');g.interact();s.inventory.iron=99999;step(g,60);
  assert.equal(s.salvage.hp,ORE_HP);
  s.inventory.iron=0;g.interact();
  assert.ok(g.warp('verdant').ok);step(g,180);
  assert.equal(s.salvage.hp,ORE_HP);assert.equal(s.inventory.iron,0);
  assert.equal(s.progression.xp,0);
});

test('v43 saves gain a fresh signal, swings persist at impact, and only the finished vein pays',()=>{
  const old=launch().snapshot();
  delete old.salvage;old.inventory.crystal=42;
  let g=new Game(parseMain(JSON.stringify(old)));
  assert.equal(g.state.inventory.crystal,42);
  assert.deepEqual(g.state.salvage,{scanned:false,hp:4,minedAt:null,rooms:[]});
  g.scan();g=reload(g);fly(g,ORE);
  for(let i=1;i<=4;i++){
    g.events=[];
    assert.equal(g.interact().phase,'windup');
    assert.equal(reload(g).state.salvage.hp,5-i);
    const action=g.beam;
    for(let n=0;n<60&&!action.hit;n++)g.tick(1/60);
    g.applyToolImpact(action); // repeated notification must not pay twice
    assert.ok(g.events.some(e=>e.type==='save'));
    g=reload(g);
    assert.equal(g.state.salvage.hp,4-i);
    assert.equal(g.state.inventory.iron,i<4?0:6);
    assert.equal(g.state.progression.xp,i<4?0:XP_REWARDS.mine);
  }
  assert.deepEqual(g.orbitSites(),[WRECK]);
  assert.equal(g.mineAsteroid().ok,false);
  assert.equal(g.state.stats.collected.iron,6);
  assert.equal(g.state.inventory.crystal,42);
});

test('upgraded tools carry over and ore returns on active time without resetting the ship log',()=>{
  let g=atOre();
  g.state.progression.xp=xpForLevel(5);g.state.toolTiers.pickaxe=2;
  g=reload(g);
  g.interact();step(g,60);assert.equal(g.state.salvage.hp,2);
  g.interact();step(g,60);assert.equal(g.state.inventory.iron,8);
  fly(g,WRECK);g.exploreWreck('radio');
  g.paused=true;step(g,60);g.frameTime(ORE_RETURN);
  assert.equal(g.state.salvage.hp,0);
  g.paused=false;
  g.frameTime(ORE_RETURN-(g.state.time-g.state.salvage.minedAt));
  step(g,3);g=reload(g);
  assert.equal(g.state.salvage.hp,0);
  step(g,6);
  assert.deepEqual(g.orbitSites(),[ORE,WRECK]);
  assert.equal(g.orbitObjective(),WRECK);
  g.exploreWreck('engine');g.exploreWreck('bridge');
  assert.equal(g.orbitObjective(),ORE);
  fly(g,ORE);step(g,180,{interact:true});
  g=reload(g);
  assert.equal(g.state.inventory.iron,16);
  assert.equal(g.state.salvage.rooms.length,3);
  assert.equal(g.emergencyFuel(),30);
});

test('two cabins in either order unlock one permanent emergency upgrade and never multiply XP',()=>{
  for(const order of [['radio','engine'],['engine','radio']]){
    let g=atWreck();
    const charge=amount=>{
      g.state.fuel=5;
      assert.equal(g.refuel().emergency,true);
      step(g,365);assert.equal(g.state.fuel,5+amount);
    };
    charge(22);
    assert.equal(g.exploreWreck('bridge').ok,false);
    assert.equal(g.exploreWreck('fake').ok,false);
    assert.ok(g.exploreWreck(order[0]).ok);g=reload(g);
    assert.ok(g.exploreWreck(order[0]).revisit);
    assert.equal(g.exploreWreck('bridge').ok,false);
    assert.ok(g.exploreWreck(order[1]).ok);
    assert.equal(g.emergencyFuel(),22);
    assert.ok(g.exploreWreck('bridge').ok);g=reload(g);
    assert.ok(g.exploreWreck('bridge').revisit);
    assert.equal(g.state.progression.xp,XP_REWARDS.mine+XP_REWARDS.relic);
    charge(30);
    g.state.inventory.biomass=3;
    assert.equal(g.refuel().amount,40);assert.equal(g.state.inventory.biomass,0);
  }
});

test('invalid salvage data cannot bypass the distress call or training boundaries',()=>{
  const data=atWreck().snapshot(),d=data.salvage;
  d.rooms=['engine','engine','fake','bridge'];d.hp=4;
  assert.deepEqual(new Game(data).state.salvage.rooms,['engine']);
  assert.equal(new Game(data).state.salvage.hp,0);
  d.rooms=['radio','engine','bridge'];d.minedAt=data.time+10;d.hp=-1;
  assert.deepEqual(new Game(data).state.salvage,{scanned:true,hp:4,minedAt:null,rooms:[]});
  d.minedAt=data.time;d.scanned='yes';
  assert.equal(new Game(data).emergencyFuel(),22);
  d.scanned=true;data.training=true;
  const sim=new Game(data);sim.trainingStep=6;
  assert.deepEqual(sim.scan(),{ok:true,planets:5});
  assert.deepEqual(sim.orbitSites(),[]);
  assert.equal(sim.flyToSite('ore').ok,false);
  assert.equal(sim.exploreWreck('bridge').ok,false);
  assert.equal(sim.emergencyFuel(),22);
  assert.equal(sim.state.salvage.scanned,false);
});

test('return flight from the asteroid can bypass Verdant en route to unlocked Nix without a warp',()=>{
  const g=atOre();
  assert.equal(g.flyToPlanet('nix').ok,false);
  g.state.visited.push('nix');
  assert.ok(g.flyToPlanet('nix').ok);
  assert.ok(g.moveTarget.via.length);
  for(let i=0;i<1400&&g.moveTarget;i++)g.tick(1/60);
  assert.equal(g.state.stats.travel,0);
  assert.equal(g.nearest()?.entity.id,'nix');
  assert.equal(g.land().planet,'nix');
});
