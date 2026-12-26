import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,BUILDINGS,XP_REWARDS,xpForLevel,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const Workbench=require('../game/workbench.js');
const prepared=()=>{const g=new Game();g.state.player={x:600,y:600,angle:0};g.world().nodes=[];g.state.inventory={...BUILDINGS.workbench.cost};return g;};

function restoredBench(){
  const game=new Game();
  game.collectStarterTools();
  game.state.player={x:440,y:540,angle:0};
  game.state.inventory={iron:24,crystal:6,biomass:11};
  assert.ok(game.build('workbench',440,420).ok);
  game.state.progression.xp=xpForLevel(2);
  const g=new Game(parseMain(JSON.stringify(game.snapshot())));
  return {g,b:g.world().buildings[0]};
}
const view=(g,width=1360,height=800)=>new Renderer({width,height,getContext:()=>({})},null,g);
function tap(r,b,x,y){
  const p=r.project(b.x+x,b.y+y);
  return r.pickSurface(p.x,p.y);
}

test('the full worktop and each tool plate can be picked after loading at desktop and touch zooms',()=>{
  const {g,b}=restoredBench(),before=g.snapshot();
  for(const [w,h,zoom] of [[1360,800,1],[384,824,.8],[384,824,1.7],[825,390,.5]]){
    const r=view(g,w,h);
    r.zoom=zoom;
    for(const [x,recipe] of [[-35,'pickaxe'],[0,'axe'],[35,'sword']]){
      const hit=tap(r,b,x,-58);
      assert.equal(hit.entity,b);
      assert.equal(hit.recipe,recipe);
    }
    for(const x of [-53,0,53]){
      const hit=tap(r,b,x,-16);
      assert.equal(hit.entity,b);
      assert.equal(hit.recipe,undefined);
    }
    assert.equal(tap(r,b,80,12),null);
  }
  assert.deepEqual(g.snapshot(),before);
});

test('camera parallax moves the tool and nameplate together without moving the build or collision point',()=>{
  const {g,b}=restoredBench(),r=view(g);
  for(const side of [-1,1]){
    r.camera={x:b.x+side*320,y:b.y};
    const shape=Workbench.project(b,r.camera);
    assert.equal(Workbench.project(b,r.camera),shape);
    assert.deepEqual(Workbench.project({type:b.type,x:b.x,y:b.y},r.camera).faces,shape.faces);
    assert.ok(shape.labelX*side< -28);
    assert.deepEqual(r.labelPoint(b),r.project(b.x+shape.labelX,b.y+shape.top));
    assert.equal(tap(r,b,-side*57,-60).recipe,side===1?'pickaxe':'sword');
    assert.equal(tap(r,b,side*57,-60),null);
    assert.ok(shape.faces.some(f=>f.points.some(([x,y])=>x===-49&&y===23)));
    const p=r.project(b.x,b.y);
    assert.deepEqual(r.unproject(p.x,p.y),{x:440,y:420});
  }
  for(let i=0;i<90;i++)g.tick(1/60,{up:true});
  assert.equal(dist(g.state.player,b),42);
  g.state.mode='space';r.reset();
  assert.equal(r.pickSurface(200,300),null);
});

test('the visible front object wins when a crystal overlaps a tool plate or the tabletop',()=>{
  const {g,b}=restoredBench(),r=view(g);
  const n=g.world().nodes.find(o=>o.type==='crystal');
  Object.assign(n,{x:b.x,y:b.y-75,size:1.28});
  const p=r.project(b.x,b.y-58);
  assert.equal(r.mineralAt(p.x,p.y),n);
  assert.equal(tap(r,b,0,-58).recipe,'axe');
  n.y=b.y+75;
  assert.ok(Workbench.pick(b,r.camera,{x:b.x,y:b.y-15}));
  assert.equal(tap(r,b,0,-15).entity,n);
});

test('a distant recipe choice follows only that walk and never crafts before confirmation',()=>{
  const {g,b}=restoredBench();
  g.state.player.y=668;
  const hit=tap(view(g,384,824),b,35,-58);
  const before=g.snapshot();
  assert.ok(g.approach(hit.entity.id,hit.recipe));
  assert.deepEqual(g.snapshot(),before);
  g.tick(1/60,{right:true});
  assert.equal(g.pendingInteraction,null);
  assert.equal(g.moveTarget,null);
  const walk=recipe=>{
    g.events=[];
    assert.ok(g.approach(b.id,recipe));
    for(let i=0;i<240&&g.pendingInteraction;i++)g.tick(1/60);
    return g.events.find(e=>e.type==='building-menu');
  };
  assert.equal(walk().recipe,undefined);
  g.state.player.y=668;
  const menu=walk(hit.recipe);
  assert.equal(menu.recipe,'sword');
  assert.deepEqual(g.state.inventory,before.inventory);
  assert.equal(g.state.equippedTool,before.equippedTool);
  assert.ok(g.craftTool(menu.id,menu.recipe,1).ok);
  const saved=parseMain(JSON.stringify(g.snapshot()));
  assert.equal(saved.toolTiers.sword,1);
  assert.equal(saved.equippedTool,'sword');
  assert.equal(saved.inventory.iron,0);
});

test('workbench construction charges once, awards building XP and survives save reload with other buildings',()=>{
 const g=prepared();g.world().buildings.push({id:'old-home',type:'habitat',x:-600,y:-600});
 assert.ok(g.build('workbench',650,600).ok);assert.deepEqual(g.state.inventory,{iron:0,crystal:0,biomass:0});assert.equal(g.levelInfo().xp,XP_REWARDS.build);
 assert.equal(g.build('workbench',650,600).ok,false);assert.equal(g.levelInfo().xp,XP_REWARDS.build);
 const restored=new Game(g.snapshot()),b=restored.world().buildings.find(v=>v.type==='workbench');
 assert.deepEqual(restored.world().buildings.map(v=>v.type),['habitat','workbench']);assert.equal(b.x,650);
 assert.ok(restored.interact(b.id).ok);assert.ok(restored.events.some(e=>e.type==='building-menu'&&e.id===b.id));
 restored.state.inventory={iron:30,crystal:30,biomass:30};const materials={...restored.state.inventory};
 assert.equal(restored.useBuilding(b.id,'upgrade').ok,false);assert.deepEqual(restored.state.inventory,materials);
});

test('workbench rejects insufficient materials, invalid locations, busy state and training without spending',()=>{
 for(const reason of ['materials','far','ship','overlap','paused','space','cinematic','training']){
  const g=prepared();let x=650,y=600;
  if(reason==='materials')g.state.inventory.crystal--;
  if(reason==='far')x=1200;
  if(reason==='ship'){g.state.player={x:90,y:100,angle:0};x=80;y=80;}
  if(reason==='overlap')g.world().buildings.push({type:'habitat',x,y});
  if(reason==='paused')g.paused=true;
  if(reason==='space')g.state.mode='space';
  if(reason==='cinematic')g.state.probeQuest.stage='malfunction';
  if(reason==='training'){g.state.training=true;g.trainingStep=3;x=450;y=500;}
  const materials={...g.state.inventory},count=g.world().buildings.length;
  assert.equal(g.build('workbench',x,y).ok,false,reason);assert.deepEqual(g.state.inventory,materials,reason);assert.equal(g.world().buildings.length,count,reason);assert.equal(g.levelInfo().xp,0,reason);
 }
});
