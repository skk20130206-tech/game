import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
require('../game/portraits.js');
const {Renderer,roofBounds}=require('../game/renderer-2d.js');
const Habitat=require('../game/habitat.js');

function base(){
  const g=new Game();
  g.collectStarterTools();
  g.state.player={x:440,y:540,angle:0};
  g.state.inventory={iron:12,biomass:8,crystal:3};
  assert.ok(g.build('habitat',440,420).ok);
  const house=g.world().buildings[0];
  assert.ok(g.useBuilding(house.id,'produce','iron').ok);
  g.state.time=65;
  const saved=new Game(parseMain(JSON.stringify(g.snapshot())));
  return {g:saved,b:saved.world().buildings[0]};
}
const view=(g,width,height)=>new Renderer({width,height,getContext:()=>({})},null,g);
function tap(r,x,y){
  const p=r.project(x,y);
  return r.surfaceAt(p.x,p.y);
}

test('the same production crate, door and roof open a restored house on desktop and phone',()=>{
  const {g,b}=base(),before=g.snapshot();
  for(const [w,h,zoom] of [[1360,800,1],[384,824,.8],[384,824,1.7],[844,390,.5]]){
    const r=view(g,w,h);
    r.zoom=zoom;
    for(const [x,y] of [[-47,14],[-64,25],[25,21],[38,-42],[-30,-60]]){
      assert.equal(tap(r,b.x+x,b.y+y),b);
    }
    assert.equal(tap(r,b.x+78,b.y+30),null);
  }
  assert.deepEqual(g.snapshot(),before);
  const r=view(g,384,824);
  g.state.player.y=668;r.reset();
  const target=tap(r,b.x-47,b.y+14);
  assert.ok(g.approach(target.id));
  for(let i=0;i<240&&g.pendingInteraction;i++)g.tick(1/60);
  assert.ok(g.events.some(e=>e.type==='building-menu'&&e.id===b.id));
  assert.ok(g.useBuilding(b.id,'claim').ok);
  assert.equal(g.useBuilding(b.id,'claim').ok,false);
  assert.equal(parseMain(JSON.stringify(g.snapshot())).inventory.iron,6);
  assert.equal(Habitat.hit(b,r.camera,{x:b.x-64,y:b.y+25}),false);
});

test('the roof shifts over a fixed foundation and the exhibit and its label follow the projector',()=>{
  const {g,b}=base(),r=view(g,1360,800);
  b.exhibit='verdant';
  for(const side of [-1,1]){
    r.camera={x:b.x+side*320,y:b.y};
    const shape=Habitat.project(b,r.camera),bounds=roofBounds(b,r.camera);
    assert.ok(shape.port[0]*side< -20);
    assert.ok(shape.faces.some(f=>f.points.some(([x,y])=>x===43&&y===29)));
    assert.deepEqual(r.labelPoint(b),r.project(b.x+shape.port[0],bounds.top));
    assert.equal(tap(r,b.x+shape.port[0]-side*46,bounds.top+34),b);
    assert.equal(tap(r,b.x+side*50,bounds.top+34),null);
    const ghost=Habitat.project({type:'habitat',x:b.x,y:b.y},r.camera);
    assert.deepEqual(ghost.faces,shape.faces);
    assert.equal(Habitat.project(b,r.camera),shape);
    b.lit=false;
    assert.notDeepEqual(Habitat.project(b,r.camera).faces,shape.faces);
    b.lit=true;
  }
  g.state.mode='space';r.reset();
  assert.equal(r.surfaceAt(80,90),null);
});

test('picking follows the same depth order as the house and 3D mineral drawing',()=>{
  const {g,b}=base(),r=view(g,1360,800);
  const n=g.world().nodes.find(n=>n.type==='crystal');
  Object.assign(n,{x:b.x,y:b.y+90,size:1.28});
  const overlap=r.project(b.x,b.y+26);
  assert.ok(Habitat.hit(b,r.camera,{x:b.x,y:b.y+26}));
  assert.equal(r.mineralAt(overlap.x,overlap.y),n);
  assert.equal(r.surfaceAt(overlap.x,overlap.y),n);
  b.exhibit='verdant';n.y=b.y-95;
  const behind=r.project(n.x,n.y-15);
  assert.equal(r.mineralAt(behind.x,behind.y),n);
  assert.equal(r.surfaceAt(behind.x,behind.y),b);
});

test('touch placement stays on the map and walking stops at the existing collision radius',()=>{
  const {g,b}=base(),r=view(g,384,824);
  r.camera={x:490,y:467};
  const p=r.project(b.x,b.y);
  assert.deepEqual(r.unproject(p.x,p.y),{x:b.x,y:b.y});
  for(let i=0;i<90;i++)g.tick(1/60,{up:true});
  assert.equal(dist(g.state.player,b),68);
  assert.equal(g.interact(b.id).type,'building');
});
