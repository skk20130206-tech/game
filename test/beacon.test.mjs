import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Beacon=require('../game/beacon.js');

function station(planet='verdant'){
  const g=new Game(),s=g.state;
  g.collectStarterTools();
  if(planet!=='verdant'){
    s.planet=planet;s.visited.push(planet);s.probeQuest.stage='complete';
  }
  s.player={x:440,y:540,angle:-1.57};
  s.inventory={iron:6,crystal:4,biomass:0};
  assert.ok(g.build('beacon',440,420).ok);
  return {g,b:g.world().buildings[0]};
}
function reach(g){
  const target=g.waypoint;
  assert.ok(target.beacon);
  assert.ok(g.approach(target.id));
  for(let i=0;i<2400&&g.pendingInteraction;i++)g.tick(1/60);
  assert.equal(g.pendingInteraction,null);
  assert.ok(dist(g.state.player,target)<160);
  assert.ok(g.state.relics.includes(target.id));
  return target.id;
}

test('one scan guides three separate walks, rewards each record once and ends without moving again',()=>{
  const {g,b}=station(),s=g.state;
  assert.ok(g.useBuilding(b.id,'scan').ok);
  assert.equal(g.waypoint.id,'verdant-relic-0');
  for(let i=1;i<=3;i++){
    assert.equal(g.moveTarget,null);
    const id=reach(g);
    assert.equal(g.events.findLast(e=>e.type==='relic-story').guided,true);
    assert.equal(g.studyRelic(id).ok,false);
    assert.equal(s.relics.length,i);
    assert.equal(s.inventory.iron,4*i);
    assert.equal(s.inventory.crystal,5*i);
  }
  assert.equal(g.moveTarget,null);
  assert.equal(g.waypoint,null);
  s.player={x:440,y:540,angle:0};
  const marker=g.waypoint={x:0,y:0,label:'우주선'};
  assert.ok(g.useBuilding(b.id,'scan').ok);
  assert.equal(g.waypoint,marker);
});

test('a saved survey resumes from remaining sites on a new scan and accepts manual interruption',()=>{
  const {g,b}=station();
  assert.ok(g.useBuilding(b.id,'scan').ok);
  const first=reach(g);
  const loaded=new Game(parseMain(JSON.stringify(g.snapshot())));
  assert.equal(loaded.waypoint,null);
  assert.deepEqual(loaded.state.relics,[first]);
  loaded.state.player={x:b.x,y:b.y+120,angle:0};
  assert.ok(loaded.useBuilding(loaded.world().buildings[0].id,'scan').ok);
  assert.notEqual(loaded.waypoint.id,first);
  const next=loaded.waypoint;
  assert.ok(loaded.approach(next.id));
  loaded.tick(1/60,{right:true});
  assert.equal(loaded.pendingInteraction,null);
  assert.equal(loaded.moveTarget,null);
  assert.equal(loaded.waypoint,next);
  assert.equal(reach(loaded),next.id);
  assert.equal(loaded.state.inventory.crystal,10);
});

test('an independent discovery neither starts a tour nor replaces a different tracked site',()=>{
  const {g,b}=station();
  const [first,second,third]=g.world().relics;
  g.state.player={x:third.x,y:third.y+80,angle:0};
  assert.ok(g.studyRelic(third.id).ok);
  assert.equal(g.waypoint,null);
  g.state.player={x:b.x,y:b.y+120,angle:0};
  assert.ok(g.useBuilding(b.id,'scan').ok);
  assert.equal(g.waypoint.id,first.id);
  g.state.player={x:second.x,y:second.y+80,angle:0};
  assert.ok(g.studyRelic(second.id).ok);
  assert.equal(g.waypoint.id,first.id);
  assert.equal(g.events.findLast(e=>e.type==='relic-story').guided,false);
  reach(g);
  assert.equal(g.waypoint,null);
});

test('Solara guidance waits for correct tones, including when the signal record was studied before scanning',()=>{
  for(const studied of [false,true]){
    const {g,b}=station('solara'),s=g.state,id=g.signalTarget().id;
    if(studied)s.relics.push(id);
    b.level=2;
    assert.ok(g.useBuilding(b.id,'scan').ok);
    assert.ok(g.world().creatures.every(c=>s.discovered.includes(c.species)));
    assert.equal(reach(g),id);
    assert.equal(g.restoreSignal(id,[]).ok,false);
    assert.equal(g.waypoint.id,id);
    assert.ok(g.waypoint.beacon);
    const tones=g.signalFor().tones,result=g.restoreSignal(id,tones);
    assert.ok(result.ok&&result.guided);
    assert.notEqual(g.waypoint.id,id);
    const xp=g.levelInfo().xp;
    assert.equal(g.restoreSignal(id,tones).ok,false);
    assert.equal(g.levelInfo().xp,xp);
    reach(g);reach(g);
    assert.ok(g.solarBlueprint().ready);
    assert.equal(g.waypoint,null);
  }
});

function tap(r,b,x,y){
  const p=r.project(b.x+x,b.y+y);
  return r.surfaceAt(p.x,p.y);
}
test('dish, mast and progress lamps are touchable across zoom levels and stay anchored to the build site',()=>{
  const {g,b}=station(),before=g.snapshot();
  for(const [width,height,zoom] of [[1360,800,1],[384,824,.8],[384,824,1.7],[825,390,.5]]){
    const r=new Renderer({width,height,getContext:()=>({})},null,g);
    r.zoom=zoom;
    for(const [x,y] of [[0,-55],[12,-58],[0,-20],[0,14]])assert.equal(tap(r,b,x,y),b);
    const p=r.project(b.x,b.y);
    assert.deepEqual(r.unproject(p.x,p.y),{x:b.x,y:b.y});
  }
  assert.deepEqual(g.snapshot(),before);
});

test('beacon silhouette, preview, label and foreground ore follow camera depth',()=>{
  const {g,b}=station();
  const r=new Renderer({width:1360,height:800,getContext:()=>({})},null,g);
  for(const side of [-1,1]){
    r.camera={x:b.x+side*320,y:b.y};
    const shape=Beacon.project(b,r.camera);
    assert.ok(shape.labelX*side< -30);
    assert.deepEqual(r.labelPoint(b),r.project(b.x+shape.labelX,b.y+shape.top));
    assert.ok(shape.faces.some(f=>f.points.some(([x,y])=>x===-24&&y===9)));
    assert.equal(tap(r,b,shape.labelX,shape.top+4),b);
    assert.equal(tap(r,b,-shape.labelX,shape.top+4),null);
    assert.deepEqual(Beacon.project({x:b.x,y:b.y,type:'beacon'},r.camera).faces,shape.faces);
  }
  r.reset();
  const n=g.world().nodes.find(v=>v.type==='crystal');
  Object.assign(n,{x:b.x,y:b.y+52,size:1.28});
  assert.equal(tap(r,b,0,0),n);
  n.hp=0;
  assert.equal(tap(r,b,0,0),b);
  g.state.mode='space';r.reset();
  assert.equal(r.surfaceAt(680,400),null);
});
