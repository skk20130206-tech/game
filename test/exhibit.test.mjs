import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,SPECIES,exhibitStatus}=require('../game/core.js');

function settlement(){
  const game=new Game(),s=game.state;
  s.inventory={iron:45,biomass:32,crystal:21};
  s.player={x:335,y:420,angle:0};
  assert.ok(game.build('habitat',440,420).ok);
  return game;
}
function greet(game,planet){
  const s=game.state;s.planet=planet.id;game.ensureWorld(planet.id);
  if(!s.visited.includes(planet.id))s.visited.push(planet.id);
  for(const id of planet.species.filter(id=>!SPECIES[id].home))game.befriend(game.world().creatures.find(c=>c.species===id));
}
test('scan, repeat greetings and the last missing friend are distinct milestones',()=>{
  const g=settlement(),s=g.state,home=g.world().buildings[0];
  s.player={x:0,y:0,angle:0};g.scan();
  assert.equal(s.discovered.length,3);
  assert.equal(exhibitStatus(s,'verdant').count,0);
  const friends=PLANETS[0].species.map(id=>g.world().creatures.find(c=>c.species===id));
  g.befriend(friends[0]);g.befriend(friends[0]);g.befriend(friends[1]);
  assert.equal(exhibitStatus(s,'verdant').count,2);
  s.player={x:335,y:420,angle:0};
  assert.ok(!g.useBuilding(home.id,'exhibit','verdant').ok);
  g.befriend(friends[2]);assert.ok(exhibitStatus(s,'verdant').ready);
  const legacy=new Game(g.snapshot()); // no exhibit field in a v36 habitat
  assert.ok(legacy.useBuilding(legacy.world().buildings[0].id,'exhibit','verdant').ok);
});
test('the five native families can be displayed separately with no XP or resource changes',()=>{
  const g=settlement(),s=g.state;
  for(const p of PLANETS)greet(g,p);
  s.planet='verdant';assert.equal(s.met.length,11);
  const [a]=g.world().buildings,b={id:'second',type:'habitat',x:230,y:420,lit:false};
  g.world().buildings.push(b);
  const before=structuredClone({inventory:s.inventory,progression:s.progression});
  g.events=[];assert.ok(g.useBuilding(b.id,'exhibit','solara').ok);
  for(const p of PLANETS){
    assert.ok(g.useBuilding(a.id,'exhibit',p.id).ok);
    assert.ok(!g.useBuilding(a.id,'exhibit',p.id).ok);
    assert.equal(a.exhibit,p.id);
    assert.equal(b.exhibit,'solara');
  }
  assert.equal(g.events.filter(e=>e.type==='save').length,6);
  assert.deepEqual({inventory:s.inventory,progression:s.progression},before);
  const next=new Game(g.snapshot()),[left,right]=next.world().buildings;
  assert.equal(left.exhibit,'prisma');assert.equal(right.exhibit,'solara');assert.equal(right.lit,false);
  assert.ok(next.useBuilding(left.id,'exhibit',null).ok);
  assert.equal(new Game(next.snapshot()).world().buildings[0].exhibit,undefined);
  assert.equal(right.exhibit,'solara');
});
test('invalid, distant, busy and training displays never overwrite an existing exhibit',()=>{
  const g=settlement();greet(g,PLANETS[0]);const home=g.world().buildings[0];
  assert.ok(g.useBuilding(home.id,'exhibit','verdant').ok);g.events=[];
  for(const id of ['nix','__proto__',undefined,42])assert.ok(!g.useBuilding(home.id,'exhibit',id).ok);
  for(const [obj,key,value] of [[g,'paused',true],[g,'travel',{}],[g,'beam',{}],[g,'selectedBuild','habitat'],
    [g.state,'mode','space'],[g.state,'training',true],[home,'type','solar'],[home,'x',1050]]){
    const old=obj[key];obj[key]=value;
    assert.ok(!g.useBuilding(home.id,'exhibit',null).ok);
    obj[key]=old;
  }
  assert.equal(home.exhibit,'verdant');assert.equal(g.events.length,0);
  const save=g.snapshot(),list=save.worlds.verdant.buildings;
  list.push({...home,type:'workbench'},{...home,exhibit:'other'},{...home,exhibit:'prisma'});
  save.met.push(...PLANETS.at(-1).species); // unvisited planet
  const loaded=new Game(save);
  assert.deepEqual(loaded.world().buildings.map(b=>b.exhibit),['verdant',undefined,undefined,undefined]);
  save.training=true;
  const training=new Game(save);assert.equal(exhibitStatus(training.state,'verdant'),null);
  assert.ok(training.world().buildings.every(b=>!b.exhibit));
});
test('roof projections keep the nameplate clear and the projected friends inside the hit area at every zoom',()=>{
  require('../game/portraits.js');
  const {roofBounds,Renderer}=require('../game/renderer-2d.js');
  const home={type:'habitat',x:440,y:420};
  assert.equal(roofBounds(home),null);
  const bounds=roofBounds({...home,exhibit:'verdant'});
  for(const scale of [.6,.8,1,1.3,1.7]){
    const view={width:384,height:824,camera:{x:335,y:420},scale};
    const label=Renderer.prototype.project.call(view,home.x,bounds.top);
    for(const [x,y] of [[-38,-103],[0,-137],[43,-85]]){
      const pt=Renderer.prototype.project.call(view,home.x+x,home.y+y);
      const hit=Renderer.prototype.unproject.call(view,pt.x,pt.y);
      assert.ok(label.y<pt.y);
      assert.ok(hit.x>=bounds.left&&hit.x<=bounds.right&&hit.y>=bounds.top&&hit.y<=bounds.bottom);
    }
  }
});
