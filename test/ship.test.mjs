import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,SPECIES,BUILDINGS}=require('../game/core.js');require('../game/portraits.js');
const {Renderer,ship}=require('../game/renderer-2d.js');
function canvas(width=1280,height=720){
 const ops=[];const gradient={addColorStop(){}};
 const ctx=new Proxy({},{get(_,key){return(...args)=>{for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),key+' must not receive NaN');ops.push(key);return key.startsWith('create')?gradient:undefined;};},set(){return true;}});
 return{width,height,ops,getBoundingClientRect:()=>({width,height}),getContext:type=>{assert.equal(type,'2d');return ctx;}};
}
test('Canvas renderer draws all biomes, species, ships and building previews without WebGL',()=>{
 const g=new Game(),c=canvas(),r=new Renderer(c,canvas(160,126),g);
 for(const p of PLANETS){g.state.planet=p.id;g.ensureWorld(p.id);for(const type of Object.keys(BUILDINGS))g.world().buildings.push({x:160,y:160,type,level:2});g.state.inventory={iron:100,biomass:100,crystal:100};g.selectedBuild='workbench';r.reset();r.draw(.016);}
 for(const id of Object.keys(SPECIES))globalThis.OrbitPortraits.creature(c.getContext('2d'),id,1,1,true);
 g.state.mode='space';r.draw(.016);ship(c.getContext('2d'),1,true,true);assert.ok(c.ops.includes('fill'));assert.ok(c.ops.includes('lineTo'));assert.ok(c.ops.includes('drawImage')===false);
});
test('screen and world coordinates round trip after camera pan, zoom and mode changes',()=>{
 const g=new Game(),r=new Renderer(canvas(),null,g);
 for(const mode of ['surface','space'])for(const zoom of [.5,.8,1.7]){g.state.mode=mode;r.reset();r.zoom=zoom;r.orbit(75,-40);r.draw(.016);const p=r.project(245,-78),w=r.unproject(p.x,p.y);assert.ok(Math.abs(w.x-245)<1e-7);assert.ok(Math.abs(w.y+78)<1e-7);}
 assert.deepEqual(r.input({right:true,up:true,ascend:true}),{up:true,down:false,left:false,right:true,run:false,interact:false,yaw:r.yaw,ascend:true,descend:false});
});
test('old high-altitude space saves resume on the orbital plane and can land at a nearby planet',()=>{
 const g=new Game();g.launch();for(let i=0;i<170;i++)g.tick(1/60);const saved=g.snapshot(),p=PLANETS[0];saved.ship={x:p.x,y:p.y+p.r+65,altitude:640,angle:0};saved.inventory.iron=24;saved.met=['mossling'];saved.friendship.mossling=2;
 const loaded=new Game(saved);assert.equal(loaded.state.ship.altitude,0);assert.equal(loaded.state.ship.z,0);assert.equal(loaded.state.inventory.iron,24);assert.equal(loaded.state.friendship.mossling,2);assert.ok(loaded.land(p.id).ok);
});
test('particles stop while paused and expire when resumed; effects stay bounded',()=>{
 const g=new Game(),r=new Renderer(canvas(),null,g);for(let n=0;n<30;n++)r.effect({kind:'break',x:90,y:90});assert.ok(r.particles.length<=160);g.paused=true;const n=r.particles.length;for(let i=0;i<100;i++)r.draw(.016);assert.equal(r.particles.length,n);g.paused=false;for(let i=0;i<100;i++)r.draw(.016);assert.equal(r.particles.length,0);
});

test('level fireworks queue each level, survive landing, finish during menus and respect effects settings',()=>{
 const g=new Game(),r=new Renderer(canvas(390,844),null,g);r.immersive=true;
 g.awardXp(250,'exploration');for(const e of g.events)if(e.type==='level-up')r.celebrateLevel(e.level);
 assert.deepEqual(r.celebrations.map(v=>v.level),[2,3]);assert.ok(r.celebrations[1].age<0);
 r.effect({kind:'land'});assert.equal(r.celebrations.length,2);
 g.paused=true;for(let i=0;i<301;i++)r.draw(1/60);assert.equal(r.celebrations.length,0);
 g.state.mode='space';r.celebrateLevel(4);r.draw(.016);assert.equal(r.celebrations.length,1);
 r.setImmersive(false);r.celebrateLevel(5);assert.equal(r.celebrations.length,0);
 r.setImmersive(true);r.intensity=0;r.celebrateLevel(5);assert.equal(r.celebrations.length,0);
 r.intensity=.55;for(let i=0;i<50;i++)r.celebrateLevel(5);assert.ok(r.celebrations.length<=19);
 r.reset();assert.equal(r.celebrations.length,0);
});

test('academy deck and instructor render throughout ground training',()=>{
 const {TrainingSession}=require('../game/tutorial.js');const session=new TrainingSession(null,null),g=new Game(session.state),r=new Renderer(canvas(),canvas(160,126),g);
 for(let stage=0;stage<7;stage++){g.trainingStep=stage;r.draw(.016);}
 g.state.player={x:450,y:370,angle:1};g.state.inventory={iron:12,biomass:8,crystal:0};g.trainingStep=3;g.selectedBuild='habitat';r.draw(.016);
});

test('takeoff, touchdown and three tool swings draw finite frames with effects disabled',()=>{
 const g=new Game(),r=new Renderer(canvas(),null,g);r.immersive=false;g.collectStarterTools();
 for(const [tool,resource]of [['pickaxe','iron'],['axe','biomass'],['sword','crystal']]){
   const n=g.world().nodes.find(n=>n.type===resource);g.state.player={x:n.x-65,y:n.y,angle:0};g.equipTool(tool);g.cooldown=0;assert.ok(g.interact(n.id).ok);
   for(let i=0;i<24;i++){g.tick(1/60);r.draw(1/60);}
 }
 g.state.player={x:90,y:100,angle:0};g.launch();for(let i=0;i<170;i++){g.tick(1/60);r.draw(1/60);}assert.equal(g.state.mode,'space');
 const p=PLANETS[1];g.state.ship={x:p.x,y:p.y+p.r+65,angle:0};g.land(p.id);for(let i=0;i<170;i++){g.tick(1/60);r.draw(1/60);}assert.equal(g.flight,null);assert.equal(g.state.planet,p.id);
});

test('both guide portraits and all 16 biome portraits render and balance the canvas stack',()=>{
  for(const [id,training] of [[null,true],[null,false],...Object.keys(SPECIES).map(id=>[id,false])]){
    const c=canvas(160,160);
    globalThis.OrbitPortraits.portrait(c,id,training,true);
    assert.ok(c.ops.includes('createLinearGradient'));
    assert.ok(c.ops.includes('fill'));
    assert.equal(c.ops.filter(op=>op==='save').length,c.ops.filter(op=>op==='restore').length);
  }
});

test('rotating out of sight offers a selectable return bearing in a phone viewport',()=>{
  const g=new Game();
  g.launch();g.finishFlight();
  const r=new Renderer(canvas(384,824),null,g);
  r.yaw=Math.PI;r.draw(.016);
  assert.ok(!r.spaceCamera.planets().some(q=>q.p.id==='verdant'&&q.visible));
  const tag=r.planetTags.find(t=>t.p.id==='verdant');
  assert.ok(tag);
  const p=r.planetAt(tag.x+tag.width/2,tag.y+tag.height/2);
  assert.equal(p.id,'verdant');assert.ok(g.flyToPlanet(p.id).ok);
  assert.ok(r.planetAt(-999,-999)===null);
});

test('orbital contacts, ore impacts and cabin lights render with selectable markers at phone and desktop sizes',()=>{
  const {ORE,WRECK}=require('../game/core.js');
  const {deck}=require('../game/orbital-art.js');
  for(const [width,height] of [[384,824],[844,390],[1360,840]]){
    const g=new Game();
    g.collectStarterTools();g.launch();g.finishFlight();
    const c=canvas(width,height),r=new Renderer(c,null,g);
    r.pitch=.84;r.draw(.016);
    assert.equal(r.siteAt(width/2,height/2),null);
    g.scan();
    for(const site of [ORE,WRECK]){
      g.flyToSite(site.id);
      for(let i=0;i<1200&&g.moveTarget;i++)g.tick(1/60);
      r.draw(.016);
      const tag=r.siteTags.find(t=>t.site===site);
      assert.ok(tag&&tag.x>=0&&tag.x+tag.width<=width&&tag.y>=0&&tag.y+tag.height<=height);
      assert.equal(r.siteAt(tag.x+8,tag.y+12),site);
      assert.equal(r.siteAt(tag.cx,tag.cy),site);
      if(site===ORE){
        g.interact();g.tick(.05);r.draw(.016);
        assert.equal(g.beam.site,site.id);
        for(let i=0;i<240;i++)g.tick(1/60,{interact:true});
        r.draw(.016);assert.ok(!r.siteTags.some(t=>t.site===ORE));
      }else{
        for(const id of ['radio','engine','bridge']){
          assert.ok(g.exploreWreck(id).ok);
          deck(c,g.state.salvage.rooms,id);
          r.draw(.016);
        }
      }
    }
    assert.equal(c.ops.filter(op=>op==='save').length,c.ops.filter(op=>op==='restore').length);
    g.warp('verdant');r.draw(.016);
    assert.deepEqual(r.siteTags,[]);
  }
});

test('both deflectors follow boost in a phone viewport with motion effects disabled',()=>{
  const g=new Game();
  g.launch();g.finishFlight();
  g.state.salvage={scanned:true,hp:0,minedAt:0,rooms:['engine','radio','bridge'],nebula:0,shield:1};
  const c=canvas(384,824),view=new Renderer(c,null,g);
  view.immersive=false;
  function strokes(){
    c.ops.length=0;view.draw(0);
    assert.equal(c.ops.filter(op=>op==='save').length,c.ops.filter(op=>op==='restore').length);
    return c.ops.filter(op=>op==='stroke').length;
  }
  g.tick(1/60,{right:true,ascend:true,run:true});
  assert.equal(g.boosting,true);
  const first=strokes();
  g.state.salvage.shield=2;const second=strokes();
  g.tick(1/60,{right:true,ascend:true});
  assert.equal(g.boosting,false);
  assert.ok(second>first&&first>strokes());
  g.state.fuel=0;
  g.tick(1/60,{right:true,run:true});
  assert.equal(g.boosting,false);
});
