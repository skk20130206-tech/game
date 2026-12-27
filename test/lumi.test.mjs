import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game}=require('../game/core.js');
const {TrainingSession}=require('../game/tutorial.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Lumi=require('../game/lumi.js');

function scene(g,width=384,height=824){
  return new Renderer({width,height,getContext:()=>({})},null,g);
}
function tap(r,n,x,y){
  const p=r.project(n.x+x,n.y+y);
  return r.surfaceAt(p.x,p.y)?.id;
}

test('the first academy view fits both the pilot and the visible instructor on a phone',()=>{
  const session=new TrainingSession(null,null),g=new Game(session.state);
  session.tutorial.sync(g);
  const n=g.trainingNpc(),pilot={...g.state.player};
  for(const width of [320,384,430,825]){
    const r=scene(g,width,width===825?398:824);
    r.reset();
    const shape=Lumi.project(n,r.camera);
    for(const f of shape.faces)for(const [x,y] of f.points){
      const p=r.project(n.x+x,n.y+y);
      assert.ok(p.x>=0&&p.x<width&&p.y>=0&&p.y<r.height);
    }
    assert.ok(r.project(pilot.x,pilot.y).x>30);
    assert.equal(tap(r,n,...shape.tip),n.id);
    if(width===825)assert.equal(r.pan.x,0);
  }
  assert.deepEqual(g.state.player,pilot);
  g.trainingStep=1;
  assert.equal(scene(g).pan.x,0);
});

test('Lumi’s visor and lamp open the correct dialogue in training and on Verdant at desktop and phone zoom levels',()=>{
  for(const training of [true,false]){
    const session=training?new TrainingSession(null,null):null;
    const g=new Game(session?.state),n=g.trainingNpc()||g.questNpc();
    g.state.player={x:n.x,y:n.y+85,angle:0};
    const before=g.snapshot();
    for(const [width,height,zoom] of [[1360,800,1],[384,824,.8],[384,824,1.7]]){
      const r=scene(g,width,height);r.zoom=zoom;
      for(const [x,y] of [[0,-20],[0,-47],[10,-73]])assert.equal(tap(r,n,x,y),n.id);
    }
    assert.deepEqual(g.snapshot(),before);
    assert.ok(g.interact(tap(scene(g),n,10,-73)).ok);
    assert.equal(g.events.filter(e=>e.type===(training?'instructor':'probe-menu')).length,1);
    assert.equal(g.state.tools.length,3);
    if(training){
      for(const e of g.events)session.tutorial.event(e,g);
      const resumed=new TrainingSession(null,session.snapshot(g));
      assert.equal(resumed.tutorial.step,1);
      assert.equal(resumed.main,null);
    }else{
      assert.equal(g.state.probeQuest.stage,'available');
      g.state.planet='nix';
      assert.notEqual(tap(scene(g),n,0,-47),n.id);
    }
  }
});

test('picking follows the camera and waving hand, and respects reduced motion',()=>{
  const g=new Game(),n=g.questNpc(),r=scene(g,1360,800);
  for(const side of [-1,1]){
    r.camera={x:n.x+side*280,y:n.y+85};
    const shape=Lumi.project(n,r.camera);
    assert.ok((shape.tip[0]-10)*side < -20);
    assert.equal(tap(r,n,...shape.tip),n.id);
    assert.notEqual(tap(r,n,10,shape.tip[1]),n.id);
    assert.ok(shape.top<shape.tip[1]);
  }
  r.camera={...n};r.immersive=true;r.intensity=1;
  r.time=Math.PI/6;
  assert.equal(tap(r,n,33,-37),n.id);
  r.time=Math.PI/2;
  assert.notEqual(tap(r,n,33,-37),n.id);
  assert.equal(tap(r,n,28,-21),n.id);
  r.immersive=false;
  assert.notEqual(tap(r,n,28,-21),n.id);
  assert.equal(tap(r,n,...Lumi.project(n).tip),n.id);
});

test('a nearer crystal takes precedence and a distant visor tap walks to the guide only once',()=>{
  const g=new Game(),n=g.questNpc();
  g.state.player={x:n.x-220,y:n.y,angle:0};
  const r=scene(g,1360,800),ore=g.world().nodes.find(v=>v.type==='crystal');
  Object.assign(ore,{x:n.x,y:n.y+32,size:1.28});
  assert.equal(tap(r,n,12,-20),ore.id);
  ore.hp=0;ore.respawnAt=120;
  assert.equal(tap(r,n,12,-20),n.id);
  const id=tap(r,n,...Lumi.project(n,r.camera).screen);
  assert.equal(id,n.id);
  assert.equal(g.interact(id).ok,false);
  assert.ok(g.approach(id));
  assert.deepEqual([g.moveTarget.x,g.moveTarget.y],[n.x,n.y]);
  for(let i=0;i<180;i++)g.tick(1/60);
  assert.equal(g.events.filter(e=>e.type==='probe-menu').length,1);
  assert.equal(g.pendingInteraction,null);
});
