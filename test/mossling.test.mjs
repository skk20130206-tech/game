import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game}=require('../game/core.js');
const {TrainingSession}=require('../game/tutorial.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Mossling=require('../game/mossling.js');

function scene(g,width=384,height=824,zoom=1.7){
  const r=new Renderer({width,height,getContext:()=>({})},null,g);
  r.zoom=zoom;
  return r;
}
function tap(r,n,x,y){
  const p=r.project(n.x+x,n.y+y);
  return r.surfaceAt(p.x,p.y)?.id;
}
const friend=g=>g.world().creatures.find(n=>n.species==='mossling');

test('both leaves and the face select Mossling at phone and desktop zooms, including step five',()=>{
  for(const session of [new TrainingSession(null,null),null]){
    const g=new Game(session?.state),n=friend(g);
    if(session){session.tutorial.done.fill(true,0,4);session.tutorial.sync(g);}
    g.state.player={x:n.x,y:n.y+85,angle:0};
    const before=g.snapshot();
    for(const size of [[1360,800,1],[384,824,.8],[384,824,1.7]]){
      const r=scene(g,...size);
      for(const [x,y] of [[0,-18],[-13,-52],[14,-57]])assert.equal(tap(r,n,x,y),n.id);
    }
    assert.deepEqual(g.snapshot(),before);
    const r=scene(g),label=r.labelPoint(n);
    assert.equal(g.interact(tap(r,n,14,-57)).first,true);
    assert.equal(g.state.inventory.biomass,before.inventory.biomass+5);
    assert.ok(r.labelPoint(n).y<label.y-10*r.zoom);
    if(session){
      for(const e of g.events)session.tutorial.event(e,g);
      const resumed=new TrainingSession(null,session.snapshot(g));
      assert.equal(resumed.tutorial.step,5);
      assert.equal(resumed.main,null);
    }
  }
});

test('leaf tips shift with the viewpoint and the visible sway, including reduced motion',()=>{
  const g=new Game(),n=friend(g),r=scene(g,1360,800,1);
  for(const side of [-1,1]){
    r.camera={x:n.x+side*280,y:n.y+85};
    const shape=Mossling.project(n,r.camera);
    assert.ok(shape.labelX*side < -14);
    for(const leaf of shape.leaves)assert.equal(tap(r,n,...leaf.shine),n.id);
    assert.notEqual(tap(r,n,side*22,shape.top+4),n.id);
    assert.equal(r.labelPoint(n).y,r.project(n.x,n.y+shape.top).y);
  }
  r.camera={x:n.x,y:n.y+85};
  r.immersive=true;r.intensity=1;
  const tip=Mossling.project(n,r.camera).leaves[1].tip;
  assert.equal(tap(r,n,...tip),n.id);
  r.time=3*Math.PI/5-n.phase;
  assert.notEqual(tap(r,n,...tip),n.id);
  r.intensity=0;
  assert.equal(tap(r,n,...tip),n.id);
});

test('the frontmost surface wins when a creature moves across an ore deposit',()=>{
  const g=new Game(),n=friend(g),ore=g.world().nodes.find(v=>v.type==='iron');
  g.state.player={x:n.x,y:n.y+85,angle:0};
  const r=scene(g),p=r.project(n.x,n.y-18);
  Object.assign(ore,{x:n.x,y:n.y-8,size:1.28});
  assert.equal(r.mineralAt(p.x,p.y),ore);
  assert.equal(tap(r,n,0,-18),n.id);
  ore.y=n.y+32;
  assert.equal(tap(r,n,0,-18),ore.id);
  assert.equal(tap(r,n,14,-57),n.id);
  ore.hp=0;
  assert.equal(tap(r,n,0,-18),n.id);
});

test('a distant leaf leads to the ground position and the first gift survives a reload',()=>{
  const g=new Game(),n=friend(g);
  g.state.player={x:n.x,y:n.y+220,angle:0};
  const r=scene(g,384,824,.8);
  const id=tap(r,n,...Mossling.project(n,r.camera).leaves[0].shine);
  assert.equal(id,n.id);
  assert.equal(g.interact(id).ok,false);
  assert.ok(g.approach(id));
  assert.deepEqual([g.moveTarget.x,g.moveTarget.y],[n.x,n.y]);
  for(let i=0;i<180;i++)g.tick(1/60);
  assert.equal(g.events.filter(e=>e.type==='dialogue'&&e.id===id&&e.first).length,1);
  const loaded=new Game(g.snapshot());
  assert.equal(loaded.interact(id).first,false);
  assert.equal(loaded.state.inventory.biomass,5);
});
