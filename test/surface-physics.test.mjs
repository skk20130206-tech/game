import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,dist}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const {TrainingSession}=require('../game/tutorial.js');
const {Renderer}=require('../game/surface-3d.js');
const {STEP}=require('../game/surface-physics.js');
const {Camera,Terrain}=require('../game/surface-camera.js');
const {surfacePose}=require('../game/motion.js');
const {explorer}=require('../game/surface-models.js');
const tick=(g,n,input={},dt=1/60)=>{for(let i=0;i<n;i++)g.tick(dt,input);};
const reload=g=>new Game(parseMain(JSON.stringify(g.snapshot())));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b);

test('a single held jump follows each planet’s gravity at 20 and 60 Hz with no repeat jump',()=>{
  for(const planet of PLANETS)for(const dt of [1/60,.05]){
    const g=new Game();g.state.planet=planet.id;
    g.state.player={x:90,y:0,angle:0};
    let apex=0;
    for(let i=0;i<Math.round(2/dt);i++){
      g.tick(dt,{jump:true});apex=Math.max(apex,g.state.player.z);
    }
    assert.ok(Math.abs(apex-390**2/(2*900*planet.gravity))<.4,planet.id);
    assert.equal(g.events.filter(e=>e.kind==='touchdown').length,1);
    assert.equal(g.events.filter(e=>e.kind==='dive').length,0);
    assert.equal(g.state.air,undefined);assert.equal(g.velocity.z,0);
    close(g.state.player.z,0);
  }
});

test('walking follows the exact terrain triangles and touch rays still hit the floor from the elevated view',()=>{
  for(const planet of PLANETS){
    const g=new Game(),s=g.state;s.planet=planet.id;
    s.player={x:220,y:440,angle:0};g.world().nodes=[];
    const terrain=new Terrain(planet,false),p=s.player;
    let vertical=0;
    for(let i=0;i<50;i++){
      g.tick(1/60,{dx:.9,dy:-.2});
      close(terrain.height(p.x,p.y),p.z);vertical+=Math.abs(g.velocity.z);
    }
    assert.ok(vertical>0);
    assert.ok(g.jump());tick(g,18);
    const cam=new Camera({game:g,width:384,height:824,camera:p,zoom:1.4,pitch:.66,yaw:-1.23},terrain);
    const goal={x:p.x-36,y:p.y+45};
    const point=cam.project(goal.x,goal.y);
    assert.ok(dist(cam.unproject(point.x,point.y),goal)<1e-6);
    tick(g,120);
    close(p.z,terrain.height(p.x,p.y));
  }
});

test('the same first deposit stops running, can be vaulted and can be routed around from direct contact',()=>{
  for(const jump of [false,true]){
    const g=new Game(),a=g.state.player,n=g.world().nodes[0];
    a.y=n.y;
    for(let i=0;i<65;i++)g.tick(1/60,{right:true,run:true,jump:jump&&i===6});
    if(jump){
      assert.ok(a.x>n.x+39);assert.equal(g.state.air,undefined);
    }else{
      close(a.x,n.x-39);
      const point={x:240,y:n.y};
      g.walkTo(point);tick(g,180);
      assert.equal(g.moveTarget,null);assert.ok(dist(a,point)<8);
    }
    assert.equal(n.hp,n.maxHp);
  }
});

test('walking off a saved roof causes a fall, with no extra impulse when pressing jump during descent',()=>{
  const g=new Game(),s=g.state;
  s.player={x:200,y:290,angle:0};g.world().nodes=[];
  s.inventory={iron:12,biomass:8,crystal:0};
  assert.ok(g.build('habitat',300,290).ok);
  const roof=g.surface().height(300,290)+61;
  for(let i=0;i<90;i++)g.tick(1/60,{right:i<36,jump:i===0});
  close(s.player.z,roof);assert.equal(s.air,undefined);
  const h=reload(g);
  // Use an unobstructed approach out of the base.
  h.world().nodes=[];
  tick(h,2);close(h.state.player.z,roof);
  for(let i=0;i<100&&!h.state.air;i++)h.tick(1/60,{right:true});
  assert.ok(h.state.air&&h.velocity.z<0);
  assert.ok(h.jump());assert.ok(h.state.air.dive&&h.velocity.z<=-455);
  assert.equal(h.jump(),false);
  tick(h,14,{},.05);
  assert.equal(h.state.air,undefined);
  assert.ok(h.events.some(e=>e.kind==='touchdown'&&e.dive));
  close(h.state.player.z,h.surface().height(h.state.player.x,h.state.player.y));
});

test('the last pickaxe strike removes the support and awards iron only once',()=>{
  const g=new Game();g.collectStarterTools();
  const s=g.state,n=g.world().nodes[0];s.player.y=n.y;n.hp=1;
  for(let i=0;i<92;i++)g.tick(1/60,{right:i<36,jump:i===4});
  assert.ok(g.groundContact>40&&!s.air);
  assert.ok(g.interact(n.id).ok);
  tick(g,20);assert.equal(n.hp,0);assert.ok(s.air&&g.velocity.z<0);
  tick(g,50);assert.equal(s.inventory.iron,6);assert.equal(s.stats.mined,1);
  assert.equal(s.air,undefined);close(s.player.z,g.surface().height(s.player.x,s.player.y));
});

test('airborne save resumes velocity, paused input is ignored and legacy/invalid heights are safe',()=>{
  const g=new Game();g.collectStarterTools();
  g.tick(1/60,{jump:true});tick(g,17,{right:true});
  for(const dive of [false,true]){
    if(dive)g.jump();
    const h=reload(g),frozen=h.snapshot();
    h.paused=true;assert.equal(h.jump(),false);tick(h,6,{jump:true});
    assert.deepEqual(h.snapshot(),frozen);h.paused=false;
    for(let j=0;j<3;j++){
      g.tick(1/60);h.tick(1/60);
      assert.deepEqual(h.state.player,g.state.player);
      assert.deepEqual(h.velocity,g.velocity);
    }
  }
  for(const invalid of [false,true]){
    const data=g.snapshot();data.player.x=613;data.player.y=500;data.inventory.iron=13;
    if(invalid){data.player.z=300;data.air.vz=50000;}
    else{delete data.air;delete data.player.z;}
    const h=new Game(data);
    close(h.state.player.z,h.surface().height(613,500));
    assert.equal(h.state.inventory.iron,13);assert.ok(!h.state.air);
  }
});

test('reach is checked in 3D at impact, airborne construction and launch spend nothing',()=>{
  const g=new Game();g.collectStarterTools();
  const n=g.world().nodes[0],s=g.state;
  s.player={x:n.x-154,y:n.y,angle:0};
  s.inventory={iron:22,biomass:12,crystal:8};
  assert.ok(g.interact(n.id).ok);
  assert.ok(g.jump());tick(g,19);
  assert.ok(dist(s.player,n)<160&&g.rangeTo(n)>160);
  assert.equal(n.hp,n.maxHp);
  assert.equal(g.build('habitat',10,240).ok,false);assert.equal(g.launch().ok,false);
  assert.equal(s.inventory.iron,22);assert.equal(s.stats.buildings,0);
  tick(g,50);assert.ok(g.launch().ok);assert.equal(g.jump(),false);
  tick(g,175);assert.equal(s.mode,'space');assert.equal(g.jump(),false);
  tick(g,10,{ascend:true});assert.ok(s.ship.z>0);
});

test('orbiting in the academy keeps jumping poses visible and leaves the first task intact',()=>{
  const session=new TrainingSession(null,null),g=new Game(session.state);session.tutorial.sync(g);
  const view=new Renderer({width:384,height:824,getContext:()=>({})},null,g);
  const poses=new Set();
  for(const [steps,jump] of [[1,false],[12,true],[17,false],[1,true],[10,false]]){
    if(jump)g.jump();tick(g,steps);
    const pose=surfacePose(g),mesh=explorer(0,g.moving,null,null,0,pose);
    const coords=mesh.faces.flatMap(f=>f.points).flat();
    assert.ok(coords.every(Number.isFinite));poses.add(JSON.stringify(coords));
    view.orbit(-65,7);
    const scene=view.ensureScene();scene.start(view);scene.world.drawGround(scene);scene.drawActors();
    assert.ok(scene.frame.ids.includes(65535));
  }
  assert.equal(poses.size,5);
  for(const e of g.events)session.tutorial.event(e,g);
  assert.equal(session.tutorial.step,0);
  assert.ok(g.approach('training-instructor'));tick(g,150);
  assert.ok(g.events.some(e=>e.type==='instructor'));
});

test('a probe cutscene pauses the same airborne trajectory with or without a reload',()=>{
  const g=new Game();
  g.state.player={x:170,y:-65,angle:0};
  tick(g,6,{jump:true,right:true});
  const v={...g.velocity};
  assert.ok(g.startProbeQuest().ok);
  const h=reload(g);
  for(const item of [g,h]){
    tick(item,3);assert.deepEqual(item.velocity,v);
    assert.equal(item.jump(),false);
    assert.ok(item.finishProbeScene().ok);
    tick(item,7);
  }
  assert.deepEqual(h.state.player,g.state.player);
  assert.deepEqual(h.velocity,g.velocity);
});

test('landmark geometry, walking and flying use the same persistent obstacle',()=>{
  const g=new Game(),field=g.surface(),p=g.state.player;
  const tree=[...field.scenery.values()].find(a=>a.height>72);
  const solid=field.solids.find(o=>o.source===tree);
  const ground=field.height(tree.x,tree.y);
  const view=new Renderer({width:384,height:824,getContext:()=>({})},null,g);
  const world=view.ensureScene().world;
  assert.ok(world.cell(Math.floor(tree.x/STEP),Math.floor(tree.y/STEP)).landmark);
  close(solid.top,ground+tree.height*1.24);
  const walker={x:tree.x-22,y:tree.y,angle:0,species:'mossling'},flyer={...walker,species:'mistmoth'};
  for(const c of [walker,flyer])field.animal(c,tree.x,tree.y,.8,1/60);
  assert.ok(dist(walker,tree)>=solid.r+10-.001);
  assert.ok(flyer.z>=solid.top);
  Object.assign(p,{x:tree.x-22,y:tree.y});
  tick(g,10,{right:true});
  assert.ok(dist(p,tree)>=solid.r+12-.001);
  assert.equal(g.surface().scenery.get(tree.key),tree);
});
