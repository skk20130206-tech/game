import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Renderer}=require('../game/surface-3d.js');
const {Game,PLANETS,SPECIES,BUILDINGS,dist}=require('../game/core.js');
const {Camera,Terrain,Frame,pack}=require('../game/surface-camera.js');
const {TrainingSession}=require('../game/tutorial.js');
const models=require('../game/surface-models.js');

function view(g,width=384,height=824){
  const r=new Renderer({width,height,getContext:()=>({})},null,g);
  r.immersive=true;
  return r;
}
function render(r){
  const scene=r.ensureScene();scene.start(r);
  scene.world.drawGround(scene);scene.drawActors();return scene.frame;
}
function hit(r,e,z){
  const p=r.project(e.x,e.y,z);
  return r.pickSurface(p.x,p.y);
}

test('camera rays land on the same triangulated slope across planets, aspect ratios, tilt and yaw',()=>{
  for(const p of PLANETS){
    const terrain=new Terrain(p,false);
    assert.notEqual(terrain.height(501,712),terrain.height(501,716));
    for(const [width,height,zoom] of [[384,824,.8],[1360,800,1.3],[825,390,1.7]]){
      for(const yaw of [0,-1.3,Math.PI])for(const pitch of [.31,.65,1.32]){
        const c=new Camera({width,height,zoom,pitch,yaw,camera:{x:500,y:710}},terrain);
        for(const [x,y] of [[501,716],[453,628],[542,707],[520,804]]){
          const q=c.project(x,y),back=c.unproject(q.x,q.y);
          assert.ok(back&&Math.hypot(back.x-x,back.y-y)<1e-6);
        }
        assert.equal(c.unproject(100,c.horizon-5),null);
      }
    }
  }
});

test('near clipping, per-pixel depth and picks agree even when draw order is reversed',()=>{
  const f=new Frame(128,128);
  const cam=new Camera({width:128,height:128,camera:{x:0,y:0},zoom:1,pitch:.5,yaw:0},new Terrain(PLANETS[0]));
  const near={id:'near'},far={id:'far'};
  for(const order of [[near,far],[far,near]]){
    f.start(cam,'#ffffff');
    for(const e of order){
      const d=e===near?50:100;
      f.select(e);f.poly([[-10,-10,d],[10,-10,d],[0,10,d]],d);
    }
    assert.equal(f.pick(64,64).entity,near);
    assert.equal(f.pixels[64*128+64],50);
    f.select(far);f.poly([[-10,-10,-10],[10,-10,15],[0,10,10]],7);
    assert.equal(f.pick(64,64).entity,near);
  }
});

test('academy frames Lumi on a phone, rotates the deck and retains exact build bounds',()=>{
  const session=new TrainingSession(null,null),g=new Game(session.state);
  session.tutorial.sync(g);
  const r=view(g),npc=g.trainingNpc(),before=g.snapshot();
  render(r);
  assert.equal(hit(r,npc,47)?.entity.id,npc.id);
  assert.ok(r.project(g.state.player.x,g.state.player.y).visible);
  assert.equal(r.unproject(20,5),null);
  assert.deepEqual(g.snapshot(),before);
  g.trainingStep=3;g.state.inventory.iron=12;g.state.inventory.biomass=8;
  Object.assign(g.state.player,{x:450,y:370});
  r.reset();r.orbit(-137,32);g.selectedBuild='habitat';render(r);
  const point=r.project(450,480),site=r.unproject(point.x,point.y);
  assert.ok(dist(site,{x:450,y:480})<1e-6);
  assert.ok(g.build('habitat',site.x,site.y).ok);
  assert.equal(g.world().buildings.length,1);
  assert.ok(new Game(session.snapshot(g).game).state.training);
});

test('screen-relative stick and keyboard use the same collision and mining targets after turning',()=>{
  for(const input of [{right:true},{dx:1,dy:0}]){
    const g=new Game(),s=g.state,n=g.world().nodes[0];
    g.collectStarterTools();
    Object.assign(s.player,{x:n.x,y:n.y-88});
    const r=view(g);
    r.orbit(-Math.PI/.014,0);
    for(let j=0;j<80;j++)g.tick(1/60,{...r.input(input),...input});
    assert.ok(Math.abs(dist(s.player,n)-39)<1e-6);
    assert.ok(Math.abs(s.player.x-n.x)<1e-6);
    assert.equal(g.canPlace('habitat',n.x,n.y).ok,false);
    r.camera={...s.player};render(r);
    const picked=hit(r,n,19)?.entity;
    assert.equal(picked,n);g.interact(picked.id);
    for(let j=0;j<60;j++)g.tick(1/60);
    assert.equal(n.hp,n.maxHp-1);
    const old=g.snapshot(),reload=new Game(old);
    assert.equal(reload.world().nodes[0].hp,n.hp);
    assert.deepEqual(reload.state.player,s.player);
    assert.equal('camera' in old,false);
  }
});

test('turning around overlapping ore changes which visible face receives a tap',()=>{
  const g=new Game(),w=g.world(),a=w.nodes[0],b=w.nodes[1];
  Object.assign(a,{x:300,y:89,size:1.2});Object.assign(b,{x:300,y:122,size:1.2});
  Object.assign(g.state.player,{x:398,y:105});const r=view(g);
  r.camera={x:300,y:105};r.pitch=.32;
  for(const [yaw,front] of [[0,b],[Math.PI,a]]){
    r.yaw=yaw;render(r);
    const p=r.project(300,105,22);
    assert.equal(r.surfaceAt(p.x,p.y),front);
  }
});

test('the workbench recipe plates are selectable in front and covered from behind',()=>{
  const g=new Game(),w=g.world();
  const b={type:'workbench',id:'workshop',x:640,y:620};
  w.buildings.push(b);
  Object.assign(g.state.player,{x:640,y:726});
  const r=view(g);r.zoom=1.3;r.pitch=.44;r.camera={x:b.x,y:b.y};
  for(const yaw of [0,.27,Math.PI]){
    r.yaw=yaw;render(r);
    for(const [dx,recipe] of [[-34,'pickaxe'],[0,'axe'],[34,'sword']]){
      const height=r.scene.world.height(b.x,b.y)+49-r.scene.world.height(b.x+dx,b.y-9);
      const p=r.project(b.x+dx,b.y-9,height),tag=r.pickSurface(p.x,p.y);
      assert.equal(tag?.entity,b);assert.equal(tag.recipe,yaw===Math.PI?undefined:recipe);
    }
  }
});

test('all 16 species have finite solid geometry, and short taps retain a folding wing',()=>{
  const signatures=new Set();
  for(const species of Object.keys(SPECIES)){
    const m=models.friend({species,x:0,y:0,phase:.2},.2);
    const pts=m.faces.flatMap(f=>f.points);
    assert.ok(pts.every(v=>v.length===3&&v.every(Number.isFinite)),species);
    const spans=[0,1,2].map(i=>Math.max(...pts.map(p=>p[i]))-Math.min(...pts.map(p=>p[i])));
    assert.ok(spans.every(d=>d>12));
    signatures.add(JSON.stringify([m.faces.length,spans]));
  }
  assert.equal(signatures.size,16);
  const g=new Game(),m=g.world().creatures.find(n=>n.species==='mistmoth');
  g.state.player={x:m.x,y:m.y+85,angle:0};
  const r=view(g);r.zoom=1.7;r.time=.38;render(r);
  const wing=globalThis.OrbitMistmoth.project(m,globalThis.OrbitMinerals.MODEL,r.time).wings.at(-1);
  const [u,v,z]=wing.spot;
  const p=r.project(m.x+u,m.y+v,z+r.scene.world.height(m.x,m.y)-r.scene.world.height(m.x+u,m.y+v));
  const pressed=r.surfaceAt(p.x,p.y);
  assert.equal(pressed,m);r.time+=.23;render(r);
  assert.equal(r.pickSurface(p.x,p.y,pressed)?.entity,m);
});

test('all five planet scenes, probe stages, upgrades and flight transitions preserve the game state on draw',()=>{
  const g=new Game(),s=g.state,r=view(g,620,400);
  for(const planet of PLANETS){
    s.planet=planet.id;g.ensureWorld(s.planet);r.reset();
    for(const [j,type] of ['habitat','solar','workbench','beacon'].entries()){
      g.world().buildings.push({id:type,type,x:-178+j*124,y:2,level:2,exhibit:'star-garden'});
    }
    for(const stage of planet.id==='verdant'?['available','malfunction','repairing','complete']:['complete']){
      s.probeQuest={stage,age:2};const before=g.snapshot();
      const f=render(r);
      assert.ok(f.pixels.some(v=>v!==0));
      assert.ok(f.depth.every(Number.isFinite));
      assert.deepEqual(g.snapshot(),before);
    }
  }
  const fresh=new Game(),v=view(fresh);
  assert.ok(fresh.launch().ok);render(v);
  for(let j=0;j<172;j++)fresh.tick(1/60);
  v.reset();assert.equal(v.mode,'space');assert.equal(v.scene,null);
  assert.equal(fresh.land('verdant').ok,false);
  assert.ok(fresh.flyToPlanet('verdant').ok);
  for(let j=0;j<100;j++)fresh.tick(1/60);
  assert.ok(fresh.land('verdant').ok);
  for(let j=0;j<172;j++)fresh.tick(1/60);
  v.reset();assert.equal(v.mode,'surface');render(v);
});

test('the first conversation stays above the tool rack during a desktop orbit',()=>{
  const session=new TrainingSession(null,null),g=new Game(session.state);
  session.tutorial.sync(g);
  const r=view(g,1363,755),guide=g.trainingNpc();
  r.surfaceFloor=427;
  for(const [yaw,pitch] of [[0,.64],[.64,.86],[-.64,.86],[1.57,.64],[-1.57,.64]]){
    r.yaw=yaw;r.pitch=pitch;render(r);
    for(const e of [guide,g.state.player]){
      assert.ok(r.project(e.x,e.y).y<r.surfaceFloor-15);
      assert.ok(r.project(e.x,e.y,78).y>0);
    }
    if(Math.abs(yaw)<1)assert.equal(hit(r,guide,47)?.entity.id,guide.id);
  }
});

test('planet fog follows visible depth, preserves picks and stays clear at any zoom',()=>{
  const frame=new Frame(6,1);
  const c={width:6,height:1,cx:3,cy:0,focal:420};
  const object={id:'rock'};
  let first;
  for(const range of [240,910]){
    frame.start({...c,range},'#cc8844');
    frame.pixels.fill(pack(0,0,0));
    frame.ids.fill(frame.select(object));
    // Sky, player, interaction range, background and the distant skyline.
    frame.depth.set([0,...[0,160,360,730,2300].map(d=>1/(range+d))]);
    const depth=frame.depth.slice(),ids=frame.ids.slice();
    frame.distanceFog(475);
    const red=Array.from(frame.bytes.filter((_,i)=>i%4===0));
    assert.deepEqual(red.slice(0,3),[0,0,0]);
    assert.ok(0<red[3]&&red[3]<red[4]&&red[4]<red[5]&&red[5]<204);
    assert.deepEqual(frame.depth,depth);assert.deepEqual(frame.ids,ids);
    assert.equal(frame.pick(4,0).entity,object);
    if(first)assert.deepEqual(frame.pixels,first);
    first=frame.pixels.slice();
    // The first presentation rebinds the backing store for subsequent frames.
    frame.present({canvas:{width:6,height:1},createImageData:()=>({data:new Uint8ClampedArray(24)}),putImageData(){}},true);
  }
});

test('only outdoor worlds apply fog and close ore stays selectable on phones',()=>{
  for(const planet of PLANETS){
    const g=new Game();g.state.planet=planet.id;g.ensureWorld(planet.id);
    const r=view(g),scene=r.ensureScene();
    r.pitch=.34;r.zoom=1;
    assert.ok(scene.world.fogDistance>0);
    scene.start(r);
    const frame=scene.frame;
    scene.world.sky(frame,scene.cam,r.yaw);
    scene.world.drawGround(scene);scene.drawActors();
    const pixels=frame.pixels.slice(),ids=frame.ids.slice();
    // Exercise the normal render path, stopping before the canvas and HUD.
    frame.present=()=>{};scene.overlay=()=>{};
    scene.render(r,null,0);
    let changed=0;
    for(let i=0;i<ids.length;i++){
      if(frame.pixels[i]===pixels[i])continue;
      assert.ok(frame.depth[i]>0&&1/frame.depth[i]>scene.cam.range+190);
      changed++;
    }
    assert.ok(changed>100,planet.id);
    assert.deepEqual(frame.ids,ids);
    if(planet.id==='verdant'){
      const ore=g.world().nodes[0];
      assert.equal(hit(r,ore,20)?.entity.id,ore.id);
    }
  }
  const session=new TrainingSession(null,null);
  assert.equal(view(new Game(session.state)).ensureScene().world.fogDistance,0);
});

test('a distant route hands off between the edge arrow and a depth-tested surface pin',()=>{
  const g=new Game(),site=g.world().relics[1],player=g.state.player;
  g.waypoint={x:site.x,y:site.y,label:site.name};
  const meters=Math.round(dist(player,site))+'m';
  for(const [width,height] of [[384,824],[1056,664],[844,390]]){
    const r=view(g,width,height),scene=r.ensureScene(),labels=[];
    r.pitch=.31;r.yaw=Math.atan2(site.x-player.x,player.y-site.y);
    scene.start(r);
    const frame=scene.frame,ground=r.project(site.x,site.y);
    assert.ok(ground.scale<.45);
    const fog=frame.distanceFog.bind(frame);
    let before,ids;
    frame.distanceFog=d=>{fog(d);before=frame.pixels.slice();ids=frame.ids.slice();};
    frame.present=()=>{};
    const c=new Proxy({
      measureText:t=>({width:t.length*7}),fillText:t=>labels.push(t)
    },{get:(obj,key)=>obj[key]??(()=>{})});
    scene.render(r,c,0);r.waypointArrow(c);
    const edge=height===390;
    assert.deepEqual(labels.filter(t=>t.includes(meters)),[edge?meters:site.name+' · '+meters]);
    const changed=frame.pixels.some((pixel,i)=>pixel!==before[i]);
    assert.equal(changed,!edge);
    assert.deepEqual(frame.ids,ids);
    assert.equal(scene.distantWaypoint(player),null);
    g.waypoint=null;
    scene.start(r);scene.drawActors();
    assert.equal(scene.pin,null);
    g.waypoint={x:site.x,y:site.y,label:site.name};
  }
});

test('a habitat hides mining cells until the ore is exposed, without changing tap targets',()=>{
  const g=new Game(),n=g.world().nodes[1];
  g.collectStarterTools();
  Object.assign(g.state.player,{x:n.x+83,y:n.y});
  Object.assign(g.state.inventory,{iron:20,biomass:20});
  g.interact(n.id);
  for(let i=0;i<60;i++)g.tick(1/60);
  assert.equal(n.hp,3);
  assert.ok(g.build('habitat',n.x,n.y+86).ok);
  const house=g.world().buildings[0],before=g.snapshot();
  for(const [width,height] of [[384,824],[1056,664]]){
    const r=view(g,width,height),scene=r.ensureScene();
    r.camera={x:n.x+12,y:n.y};r.pitch=.31;
    for(const [yaw,target] of [[0,house],[Math.PI,n]]){
      r.yaw=yaw;
      const f=render(r),ids=f.ids.slice(),pixels=f.pixels.slice();
      scene.drawMiningGauges();
      assert.equal(hit(r,n,19)?.entity,target);
      assert.deepEqual(f.ids,ids);
      const changed=f.pixels.findIndex((v,i)=>v!==pixels[i]);
      if(target===house)assert.equal(changed,-1);
      else{
        assert.ok(changed>=0);
        assert.ok(Math.floor(changed/f.width)<scene.labels.get(n.id).y*f.sy);
      }
    }
  }
  assert.deepEqual(g.snapshot(),before);
});

test('switching to construction during a relic approach cannot spend materials on arrival',()=>{
  const g=new Game(),site=g.world().relics[0];
  Object.assign(g.state.player,{x:site.x-180,y:site.y});
  Object.assign(g.state.inventory,{iron:30,biomass:30});
  const inventory={...g.state.inventory};
  assert.ok(g.approach(site.id));
  g.selectedBuild='habitat';
  for(let i=0;i<130;i++)g.tick(1/60);
  assert.equal(g.pendingInteraction,null);
  assert.equal(g.moveTarget,null);
  assert.equal(g.interact(site.id).ok,false);
  assert.deepEqual(g.state.inventory,inventory);
  assert.equal(g.world().buildings.length,0);
  assert.equal(g.selectedBuild,'habitat');
});

test('E and touch confirm the projected construction site, including rejection of blocked previews',()=>{
  for(const [width,height] of [[384,824],[844,390],[1056,664]]){
    const g=new Game(),r=view(g,width,height);
    Object.assign(g.state.player,{x:540,y:540,angle:0});
    Object.assign(g.state.inventory,{iron:24,biomass:16});
    r.camera={...g.state.player};r.yaw=.5;r.pitch=.5;
    g.selectedBuild='habitat';
    assert.deepEqual(g.buildSite,{x:645,y:540});
    const screen=r.project(540,435);
    assert.ok(screen.visible);
    const site=g.buildAim=r.unproject(screen.x,screen.y);
    assert.ok(dist(site,{x:540,y:435})<1e-6);
    const scene=r.ensureScene(),band=scene.band.bind(scene);
    let ring;
    scene.band=(x,y,radius,...rest)=>{
      if(radius===BUILDINGS.habitat.radius+8)ring={x,y};
      band(x,y,radius,...rest);
    };
    render(r);
    assert.deepEqual(ring,site);
    assert.equal(new Game(g.snapshot()).buildAim,null);
    r.camera.x+=15; // The camera can continue settling between touch and release.
    assert.ok((width===844?g.placeSelected():g.interact()).ok);
    assert.equal(dist(g.world().buildings[0],site),0);
    assert.equal(g.buildAim,null);
    g.selectedBuild='habitat';g.buildAim=site;
    g.state.player.angle=Math.PI/2;
    assert.ok(g.canPlace('habitat',540,645).ok); // A forward fallback would spend materials.
    assert.equal(g.interact().ok,false);
    assert.equal(g.world().buildings.length,1);
    assert.equal(g.state.inventory.iron,12);
    assert.equal(g.state.inventory.biomass,8);
  }
});

test('habitat production beacon follows the batch clock and remains pickable from both sides on phones',()=>{
  const g=new Game(),s=g.state;
  g.collectStarterTools();
  Object.assign(s.player,{x:335,y:420,angle:0});
  Object.assign(s.inventory,{iron:12,biomass:8});
  assert.ok(g.build('habitat',440,420).ok);
  const b=g.world().buildings[0];
  assert.ok(g.equipTool('pickaxe').ok);
  assert.ok(g.useBuilding(b.id,'produce','iron').ok);
  const faces=(time,color)=>models.installation(b,null,time).faces.filter(f=>f.color===color&&f.points.every(p=>p[2]>=105)).length;
  assert.ok(faces(30,'#ffde7a')===0);
  assert.equal(faces(30,'#74fff0')-faces(0,'#74fff0'),24);
  assert.ok(faces(60,'#ffde7a')>=48);
  for(let i=0;i<1200;i++)g.tick(.05);
  const before=g.snapshot(),r=view(g);
  r.camera={x:b.x,y:b.y};r.pitch=.48;
  for(const yaw of [0,Math.PI/2,Math.PI]){
    r.yaw=yaw;render(r);
    const h=113+3*Math.sin(s.time*2)+6;
    assert.equal(hit(r,b,h)?.entity,b);
    assert.ok(r.scene.notes.some(n=>n.e===b&&n.text.includes('수령 가능')));
  }
  assert.deepEqual(g.snapshot(),before);
  b.exhibit='star-garden';
  render(r);
  assert.equal(hit(r,b,119+46+3*Math.sin(s.time*2))?.entity,b);
  delete b.exhibit;
  assert.ok(g.useBuilding(b.id,'claim').ok);
  render(r);
  assert.equal(b.production,undefined);
  assert.ok(!r.scene.notes.some(n=>n.e===b&&n.text.includes('수령 가능')));
  assert.equal(s.inventory.iron,6);
});

test('a production roof shows the actual resource on a phone without changing the batch or pick target',()=>{
  for(const [resource,tool,color,name] of [
    ['iron','pickaxe','#317c81','철광석'],
    ['biomass','axe','#a5eb60','식물'],
    ['crystal','sword','#bccbff','수정']
  ]){
    const g=new Game(),s=g.state;
    g.collectStarterTools();
    Object.assign(s.player,{x:335,y:420,angle:0});
    Object.assign(s.inventory,{iron:12,biomass:8});
    assert.ok(g.build('habitat',440,420).ok);
    const b=g.world().buildings[0];
    assert.ok(g.equipTool(tool).ok);
    assert.ok(g.useBuilding(b.id,'produce',resource).ok);
    const pending=models.installation(b,null,s.time);
    assert.ok(pending.faces.some(f=>f.color===color&&f.points.every(p=>p[2]>=112)));
    for(let i=0;i<1200;i++)g.tick(.05);
    const ready=models.installation(b,null,s.time);
    assert.ok(ready.faces.some(f=>f.color===color&&f.points.every(p=>p[2]>=112)));
    const before=g.snapshot(),r=view(g);
    r.camera={x:b.x,y:b.y};r.pitch=.65;
    for(const yaw of [0,Math.PI/2,Math.PI]){
      r.yaw=yaw;render(r);
      assert.equal(hit(r,b,116+3*Math.sin(s.time*2))?.entity,b);
      assert.ok(r.scene.notes.some(n=>n.e===b&&n.text.includes(name)&&n.text.includes('수령 가능')));
    }
    assert.deepEqual(g.snapshot(),before);
    assert.ok(g.useBuilding(b.id,'claim').ok);
    assert.ok(!models.installation(b,null,s.time).faces.some(f=>f.color===color&&f.points.every(p=>p[2]>=112)));
  }
});
