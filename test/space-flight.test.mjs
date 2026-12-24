import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,SPACE_CEILING,orbitDistance}=require('../game/core.js');
const {parseMain}=require('../game/saves.js');
const {Camera}=require('../game/space-flight.js');
const step=(g,n,input={})=>{for(let i=0;i<n;i++)g.tick(1/60,input);};
const reload=g=>new Game(parseMain(JSON.stringify(g.snapshot())));
function launch(){
  const g=new Game();
  assert.ok(g.launch().ok);
  step(g,210);
  assert.equal(g.state.mode,'space');
  return g;
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' vs '+b);

test('height and camera-relative thrust work with digital or stick input and share a speed budget',()=>{
  const g=launch(),stick=launch(),level=launch(),start=g.snapshot().ship;
  step(g,60,{up:true,ascend:true,yaw:Math.PI/2});
  step(stick,60,{dx:0,dy:-1,ascend:true,yaw:Math.PI/2});
  step(level,60,{right:true});
  const {x,y,z}=g.state.ship;
  assert.deepEqual(g.state.ship,stick.state.ship);
  assert.ok(z>100);
  close(x-start.x,z);close(y,start.y);
  close(Math.hypot(x-start.x,z),level.state.ship.x-start.x);
  close(g.state.fuel,level.state.fuel);
  assert.ok(g.scan().ok);close(g.scanRing.z,z);
  step(g,300,{ascend:true});assert.equal(g.state.ship.z,SPACE_CEILING);
  step(g,400,{descend:true});assert.equal(g.state.ship.z,-SPACE_CEILING);
});

test('space saves preserve signed height, clamp invalid heights and accept v42 coordinates',()=>{
  const g=launch();
  step(g,42,{descend:true});assert.ok(g.state.ship.z<0);
  assert.deepEqual(reload(g).state.ship,g.state.ship);
  const old=g.snapshot();delete old.ship.z;
  assert.equal(new Game(old).state.ship.z,0);
  for(const [bad,expected] of [[null,0],['35',0],[Infinity,0],[-700,-SPACE_CEILING],[800,SPACE_CEILING]]){
    old.ship.z=bad;
    assert.equal(new Game(old).state.ship.z,expected);
  }
});

test('3D distance gates landing, and neither boost nor a center spawn can cross the surface',()=>{
  const g=launch(),p=PLANETS[0],s=g.state.ship;
  s.y=p.y+p.r+50;s.z=310;
  assert.equal(g.nearest(),null);assert.equal(g.land(p.id).ok,false);
  s.z=0;assert.equal(g.nearest().entity.id,p.id);
  step(g,70,{up:true,run:true});
  close(orbitDistance(s,p),24);
  assert.equal(g.state.mode,'space');
  s.x=p.x;s.y=p.y;
  step(g,1);close(orbitDistance(s,p),24);
  assert.ok(g.land().ok);step(g,210);
  assert.equal(g.state.mode,'surface');
});

test('planet selection obeys unlocks, cancels on manual input and stops within landing range',()=>{
  const g=launch(),s=g.state;
  assert.equal(g.flyToPlanet('nix').ok,false);
  assert.equal(g.moveTarget,null);
  assert.ok(g.flyToPlanet('solara').ok);
  step(g,12,{ascend:true});assert.equal(g.moveTarget,null);
  const fuel=s.fuel;
  assert.ok(g.flyToPlanet('solara').ok);
  assert.equal(s.fuel,fuel);
  step(g,440);
  assert.equal(g.moveTarget,null);assert.equal(g.nearest().entity.id,'solara');
  assert.ok(s.fuel<fuel&&s.fuel>fuel-g.shipInfo().warpCost);
  assert.equal(s.stats.travel,0);
  assert.ok(g.land().ok);
});

test('reloading during a warp from above the orbital plane charges once and returns at z=0',()=>{
  let g=launch();step(g,30,{ascend:true});
  const expected=g.state.fuel-g.shipInfo().warpCost;
  assert.ok(g.warp('solara').ok);
  assert.equal(g.flyToPlanet('verdant').ok,false);
  step(g,25);g=reload(g);
  assert.ok(g.state.ship.z>0&&g.travel);
  step(g,160);assert.equal(g.state.ship.z,0);
  close(g.state.fuel,expected);assert.equal(g.state.stats.travel,1);
  assert.ok(g.land('solara').ok);
});

test('perspective picks a visible planet and rejects sky rays on either side of the flight plane',()=>{
  const game=launch(),p=PLANETS[0];
  for(const [width,height] of [[384,824],[1360,720],[760,360]]){
    for(const pitch of [.55,-.36]){
      const cam=new Camera({width,height,game,zoom:.8,yaw:0,pitch});
      const q=cam.project(p.x,p.y,0);
      assert.ok(q.visible);assert.equal(cam.pick(q.x,q.y).id,p.id);
      const f=cam.project(p.x+120,p.y-210,0);
      assert.ok(f.depth>q.depth);
      const hit=cam.unproject(f.x,f.y);
      close(hit.x,p.x+120);close(hit.y,p.y-210);
      assert.equal(cam.unproject(cam.cx,cam.cy-cam.focal*Math.tan(pitch)),null);
      const behind=cam.project(cam.x,cam.y+1400,0);
      assert.equal(behind.visible,false);
    }
  }
});

test('planet rendering refines over multiple frames, rotates and reuses the same visible globe',t=>{
  const globe=require('../game/planet-surface.js'),cache=new Map(),p=PLANETS[0];
  const original=globalThis.OffscreenCanvas;
  t.after(()=>{if(original)globalThis.OffscreenCanvas=original;else delete globalThis.OffscreenCanvas;});
  globalThis.OffscreenCanvas=class {
    getContext(){return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:image=>{this.data=image.data.slice();}
    };}
  };
  const first=globe(cache,p,150,0,.3,0);
  for(let i=0;i<32;i++)globe.prepare(cache,p);
  const high=globe(cache,p,150,0,.3,0),still=high.data;
  assert.ok(high.width>first.width);
  assert.equal(still[3],0);
  assert.equal(still[(high.width/2*high.height+high.width/2)*4+3],255);
  assert.equal(globe(cache,p,150,0,.3,0).data,still);
  assert.equal(globe(cache,p,150,1,.3,0),high);
  assert.ok(high.data.some((v,i)=>v!==still[i]));
  assert.equal(cache.size,1);
});

test('the projected hull clears the control dock when turning or zooming in flight',()=>{
  const game=launch(),ship=game.state.ship;
  for(const [width,height,flightInset] of [[1363,755,172],[1024,546,168],[384,780,158],[844,350,0]]){
    for(const zoom of [.8,1,1.3,1.7])for(const pitch of [-.8,.55,1.1]){
      for(let i=0;i<12;i++){
        const cam=new Camera({width,height,flightInset,game,zoom,yaw:i*Math.PI/6,pitch});
        for(const [x,y,z] of [[-65,28,-3],[65,28,-3],[60,29,14],[0,-52,2],[30,40,0]]){
          const tip=cam.project(ship.x+x,ship.y+y,z);
          assert.ok(tip.y>0&&tip.y<height-flightInset,'ship must remain above the dock');
        }
      }
    }
  }
});
