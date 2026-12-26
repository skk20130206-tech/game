import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Solar=require('../game/solar-panel.js');

function station(reverse=false){
  const game=new Game(),s=game.state;
  s.player={x:440,y:540,angle:0};
  s.inventory={iron:22,crystal:16,biomass:0};
  s.fuel=20;
  const sites=[[590,540],[440,420]];
  if(reverse)sites.reverse();
  for(const [x,y] of sites)assert.ok(game.build('solar',x,y).ok);
  const panel=game.world().buildings.find(b=>b.x===440);
  assert.ok(game.useBuilding(panel.id,'upgrade').ok);
  const g=new Game(parseMain(JSON.stringify(game.snapshot())));
  return {g,b:g.world().buildings.find(b=>b.level===2)};
}
function frame(g,dt){
  const budget=g.frameTime(dt);
  for(let i=0;i<Math.round(budget*60);i++)g.tick(1/60);
}
const view=(g,width=1360,height=800)=>new Renderer({width,height,getContext:()=>({})},null,g);
function tap(r,b,x,y){
  const p=r.project(b.x+x,b.y+y);
  return r.surfaceAt(p.x,p.y);
}

test('overlapping panels use only the strongest in either build order and keep the exploration target',()=>{
  for(const reverse of [false,true]){
    const {g,b}=station(reverse),s=g.state;
    s.player.x=530; // closer to the standard charger
    assert.equal(g.solarSource(),b);
    const target=g.waypoint={x:1200,y:740,label:'별빛 신호'};
    for(const panel of g.world().buildings){
      assert.ok(g.useBuilding(panel.id,'charge').ok);
      assert.match(g.events.findLast(e=>e.type==='message').text,/7%.*12초/);
      assert.equal(g.waypoint,target);
    }
    for(let i=0;i<60;i++)g.tick(1/60);
    assert.ok(Math.abs(s.fuel-27)<1e-8);
    s.player={x:440,y:620,angle:0}; // exactly 200 from the upgraded charger
    assert.equal(g.solarSource().level,1);
    assert.match(g.solarReadout(),/3%/);
    for(let i=0;i<60;i++)g.tick(1/60);
    assert.ok(Math.abs(s.fuel-30)<1e-8);
    s.player.y=850;
    assert.equal(g.solarSource(),null);
    frame(g,.25);
    assert.ok(Math.abs(s.fuel-30)<1e-8);
  }
});

test('panel charging counts active time once even on slow frames, pauses in menus and caps at full',()=>{
  for(const dt of [1/60,.1,.16,.25]){
    const {g}=station(),s=g.state;
    g.paused=true;
    frame(g,3600);g.tick(.05);
    assert.equal(s.fuel,20);
    g.paused=false;
    for(let i=0;i<Math.round(4/dt);i++)frame(g,dt);
    assert.ok(Math.abs(s.fuel-48)<1e-8);
    s.fuel=93;
    for(let i=0;i<60;i++)g.tick(1/60);
    assert.equal(s.fuel,100);
    assert.match(g.solarReadout(),/완료/);
    assert.equal(parseMain(JSON.stringify(g.snapshot())).fuel,100);
    s.fuel=20;s.mode='space';
    frame(g,.25);
    assert.equal(s.fuel,20);
  }
});

test('the cell edges and ground meter select the same saved panel at touch and desktop scales',()=>{
  const {g,b}=station(),before=g.snapshot();
  for(const [w,h,z] of [[1360,800,1],[384,824,.8],[384,824,1.7],[825,390,.5]]){
    const r=view(g,w,h);r.zoom=z;
    for(const [x,y] of [[-47,-37],[47,-37],[0,-20],[0,28]])assert.equal(tap(r,b,x,y),b);
    assert.equal(tap(r,b,65,25),null);
    const p=r.project(b.x,b.y);
    assert.deepEqual(r.unproject(p.x,p.y),{x:b.x,y:b.y});
  }
  assert.deepEqual(g.snapshot(),before);
  g.state.player.y=668;
  const chosen=tap(view(g,384,824),b,47,-37);
  assert.ok(g.approach(chosen.id));
  for(let i=0;i<240&&g.pendingInteraction;i++)g.tick(1/60);
  assert.ok(g.events.some(e=>e.type==='building-menu'&&e.id===b.id));
  // Automatic approach arrives slightly off-centre. A held direction then
  // slides along the obstacle and exits on the opposite side.
  let closest=Infinity;
  for(let i=0;i<90;i++){
    g.tick(1/60,{up:true});
    closest=Math.min(closest,dist(g.state.player,b));
  }
  assert.ok(Math.abs(closest-42)<1e-8);
  assert.ok(g.state.player.y<b.y);
});

test('a tilted panel moves over fixed feet, shares preview geometry and respects foreground crystal depth',()=>{
  const {g,b}=station(),r=view(g);
  for(const side of [-1,1]){
    r.camera={x:b.x+side*320,y:b.y};
    const shape=Solar.project(b,r.camera);
    assert.equal(Solar.project(b,r.camera),shape);
    assert.ok(shape.labelX*side< -17);
    assert.deepEqual(r.labelPoint(b),r.project(b.x+shape.labelX,b.y+shape.top));
    assert.ok(shape.faces.some(f=>f.points.some(([x,y])=>x===-33&&y===27)));
    assert.equal(tap(r,b,-side*62,-43),b);
    assert.equal(tap(r,b,side*62,-43),null);
    b.level=1;
    const preview=Solar.project({x:b.x,y:b.y,type:'solar'},r.camera);
    assert.deepEqual(Solar.project(b,r.camera).faces,preview.faces);
    assert.notDeepEqual(shape.faces,preview.faces);
    b.level=2;
  }
  r.reset();
  const n=g.world().nodes.find(v=>v.type==='crystal');
  Object.assign(n,{x:b.x,y:b.y+75,size:1.28});
  assert.ok(Solar.hit(b,r.camera,{x:b.x,y:b.y-15}));
  assert.equal(tap(r,b,0,-15),n);
  n.hp=0;
  assert.equal(tap(r,b,0,-15),b);
});
