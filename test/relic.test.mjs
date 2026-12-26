import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const Relic=require('../game/relic.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');

function visit(planet='verdant',distance=85){
  const g=new Game(),s=g.state;
  g.collectStarterTools();
  if(planet!=='verdant'){
    s.planet=planet;s.visited.push(planet);s.probeQuest.stage='complete';
  }
  const site=g.world().relics[0];
  s.player={x:site.x,y:site.y+distance,angle:-1.57};
  return {g,site};
}

test('a saved discovery reopens the original story without rewards, a save event or a route change',()=>{
  const {g,site}=visit(),id=site.id;
  assert.equal(g.relicAction(id),'study');
  assert.equal(g.interact(id).type,'relic');
  const first=g.events.findLast(e=>e.type==='relic-story');
  assert.equal(g.state.inventory.crystal,5);
  assert.equal(g.state.inventory.iron,4);
  const loaded=new Game(parseMain(JSON.stringify(g.snapshot())));
  assert.equal(loaded.relicAction(id),'read');
  const next=loaded.waypoint=loaded.beaconTarget(site),before=loaded.snapshot();
  assert.notEqual(next.id,id);
  loaded.events.length=0;
  for(let i=0;i<2;i++)assert.equal(loaded.interact(id).type,'relic-record');
  assert.deepEqual(loaded.events.map(e=>e.type),['relic-story','relic-story']);
  assert.ok(loaded.events.every(e=>e.revisit&&!e.guided&&e.text===first.text));
  assert.equal(loaded.waypoint,next);
  assert.equal(loaded.studyRelic(id).ok,false);
  assert.deepEqual(loaded.snapshot(),before);
  loaded.state.player.y=site.y+200;
  assert.equal(loaded.interact(id).ok,false);
});

test('the outstanding signal takes priority over rereading until the correct tones are restored',()=>{
  const {g,site}=visit('solara'),id=site.id;
  g.waypoint=g.beaconTarget(site);
  assert.equal(g.relicAction(id),'signal');
  assert.equal(g.interact(id).type,'relic');
  const first=g.events.findLast(e=>e.type==='relic-story'),before=g.snapshot();
  g.cooldown=0;
  assert.equal(g.restoreSignal(id,[]).ok,false);
  assert.equal(g.relicAction(id),'signal');
  assert.equal(g.interact(id).type,'signal');
  assert.equal(g.events.at(-1).type,'signal-puzzle');
  assert.deepEqual(g.snapshot(),before);
  assert.ok(g.restoreSignal(id,g.signalFor().tones).guided);
  const next=g.waypoint,restored=g.snapshot();
  assert.notEqual(next.id,id);
  assert.equal(g.relicAction(id),'read');
  assert.equal(g.interact(id).type,'relic-record');
  assert.equal(g.events.at(-1).text,first.text);
  assert.equal(g.waypoint,next);
  assert.deepEqual(g.snapshot(),restored);
  assert.equal(new Game(parseMain(JSON.stringify(restored))).relicAction(id),'read');
});

function tap(r,site,x,y){
  const p=r.project(site.x+x,site.y+y);
  return r.surfaceAt(p.x,p.y);
}
test('tapping the crystal, spires and base works at desktop and mobile zoom levels',()=>{
  const {g,site}=visit(),before=g.snapshot();
  for(const [width,height,zoom] of [[1360,800,1],[384,824,.8],[384,824,1.7],[825,390,.5]]){
    const r=new Renderer({width,height,getContext:()=>({})},null,g);
    r.zoom=zoom;
    for(const [x,y] of [[0,-63],[24,-54],[-24,-54],[0,-20],[0,14]])assert.equal(tap(r,site,x,y),site);
    assert.equal(tap(r,site,52,0),null);
  }
  assert.deepEqual(g.snapshot(),before);
});

test('the visible facets and name shift with the camera while the base and foreground order stay registered',()=>{
  const {g,site}=visit();
  const r=new Renderer({width:1360,height:800,getContext:()=>({})},null,g);
  for(const side of [-1,1]){
    r.camera={x:site.x+side*320,y:site.y};
    const shape=Relic.project(site,r.camera);
    assert.equal(Relic.project(site,r.camera),shape);
    assert.ok(shape.labelX*side< -32);
    assert.deepEqual(r.labelPoint(site),r.project(site.x+shape.labelX,site.y+shape.top));
    assert.ok(shape.faces.some(f=>f.points.some(([x,y])=>x===-33&&y===18)));
    assert.equal(tap(r,site,...shape.center),site);
    assert.equal(tap(r,site,-shape.labelX,shape.top+4),null);
  }
  r.reset();
  const node=g.world().nodes.find(n=>n.type==='crystal');
  Object.assign(node,{x:site.x,y:site.y+52,size:1.28});
  assert.equal(tap(r,site,0,0),node);
  node.hp=0;
  assert.equal(tap(r,site,0,0),site);
  const b={type:'beacon',x:site.x,y:site.y+6,level:1};
  g.world().buildings.push(b);
  assert.equal(tap(r,site,0,0),b);
  b.y=site.y-6;
  assert.equal(tap(r,site,0,0),site);
});

test('touching a distant signal walks to its ground position and studies it once',()=>{
  const {g,site}=visit('solara',220);
  const r=new Renderer({width:384,height:824,getContext:()=>({})},null,g);
  r.zoom=.8;
  const target=tap(r,site,0,-61);
  assert.equal(target,site);
  assert.ok(g.approach(target.id));
  for(let i=0;i<180&&g.pendingInteraction;i++)g.tick(1/60);
  assert.equal(g.pendingInteraction,null);
  assert.deepEqual(g.state.relics,[site.id]);
  assert.equal(g.events.filter(e=>e.type==='relic-story').length,1);
  assert.equal(g.relicAction(site.id),'signal');
});
