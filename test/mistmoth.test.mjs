import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game}=require('../game/core.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Mistmoth=require('../game/mistmoth.js');

function scene(width=384,height=824,zoom=1.7,distance=85){
  const g=new Game(),n=g.world().creatures.find(c=>c.species==='mistmoth');
  assert.ok(g.collectStarterTools().ok);
  g.state.player={x:n.x,y:n.y+distance,angle:-Math.PI/2};
  const r=new Renderer({width,height,getContext:()=>({})},null,g);
  r.zoom=zoom;r.time=.1;
  const screen=(x,y)=>r.project(n.x+x,n.y+y);
  const tap=(x,y)=>{const p=screen(x,y);return r.surfaceAt(p.x,p.y);};
  return {g,n,r,screen,tap};
}

test('visible forewings and face select the same moth at desktop and phone zooms',()=>{
  for(const size of [[1360,800,1],[384,824,.8],[384,824,1.7]]){
    const {g,n,tap}=scene(...size),before=g.snapshot();
    for(const [x,y] of [[0,-24],[-21,-41],[21,-41]])assert.equal(tap(x,y),n);
    assert.deepEqual(g.snapshot(),before);
  }
});

test('wing markings move with the camera and wingbeat, with a steady label and reduced motion',()=>{
  const {r,n,tap}=scene(1360,800,1);
  for(const side of [-1,1]){
    r.camera={x:n.x+side*285,y:n.y+85};
    const label=r.labelPoint(n);
    for(const t of [.1,.4,.8]){
      r.time=t;
      const shape=Mistmoth.project(n,r.camera,t);
      assert.ok(shape.labelX*side < -15);
      for(const wing of shape.wings){
        assert.equal(tap(...wing.spot),n);
        assert.ok(wing.points.every(([,y])=>y>shape.top));
      }
      assert.deepEqual(r.labelPoint(n),label);
    }
  }
  r.camera.x=n.x;
  assert.notEqual(tap(21,-41),n);
  r.immersive=false;
  assert.equal(tap(21,-41),n);
});

test('a short tap keeps the visible wing as it folds, without targeting a stale creature',()=>{
  const {g,r,n,screen}=scene();
  r.time=.4;
  const p=screen(-28,-47),pressed=r.surfaceAt(p.x,p.y);
  assert.equal(pressed,n);
  r.time+=.15;
  assert.notEqual(r.surfaceAt(p.x,p.y),n);
  assert.equal(r.pickSurface(p.x,p.y,pressed).entity,n);
  g.state.planet='nix';
  assert.notEqual(r.pickSurface(p.x,p.y,pressed)?.entity,n);
});

test('a visible wing can be greeted while the covered wing still mines the foreground ore',()=>{
  const {g,n,r,tap,screen}=scene(),ore=g.world().nodes.find(v=>v.type==='iron');
  Object.assign(ore,{x:n.x+22,y:n.y-6,size:1});
  const p=screen(21,-41);
  assert.equal(r.mineralAt(p.x,p.y),ore);
  assert.equal(tap(21,-41),n);
  ore.y=n.y+10;
  assert.equal(tap(-21,-41),n);
  assert.equal(tap(21,-41),ore);
  assert.equal(g.interact(tap(21,-41).id).type,'mine');
  assert.equal(g.miningTarget,ore);
  for(let i=0;i<60;i++)g.tick(1/60);
  assert.ok(ore.hp<ore.maxHp);
  assert.equal(g.state.met.length,0);
});

test('a distant wing tap approaches the creature, with one gift and a working relic guide after reload',()=>{
  const {g,n,tap,r}=scene(384,824,.8,220);
  const id=tap(...Mistmoth.project(n,r.camera,r.time).wings[2].spot).id;
  assert.equal(id,n.id);
  assert.ok(g.approach(id));
  assert.deepEqual([g.moveTarget.x,g.moveTarget.y],[n.x,n.y]);
  for(let i=0;i<180;i++)g.tick(1/60);
  assert.equal(g.events.filter(e=>e.type==='dialogue'&&e.id===id&&e.first).length,1);
  assert.equal(g.state.inventory.biomass,4);
  assert.equal(g.state.inventory.crystal,3);
  assert.equal(g.careForCreature(id,'pet').bond,1);
  assert.equal(g.careForCreature(id,'feed').bond,2);
  const resumed=new Game(g.snapshot());
  assert.equal(resumed.interact(id).first,false);
  assert.equal(resumed.state.inventory.biomass,2);
  assert.equal(resumed.state.inventory.crystal,3);
  assert.ok(resumed.careForCreature(id,'guide').ok);
  assert.ok(resumed.world().relics.some(v=>v.name===resumed.waypoint.label));
});
