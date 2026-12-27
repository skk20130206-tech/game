import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {Game,PLANETS,dist}=require('../game/core.js');
const Minerals=require('../game/minerals.js');
require('../game/portraits.js');
const {Renderer}=require('../game/renderer-2d.js');
const points=parts=>parts.flatMap(p=>p.faces.flatMap(f=>f.points));
function view(game,width,height){
  return new Renderer({width,height,getContext:()=>({})},null,game);
}

test('projected minerals keep their footprint, expose different faces and reverse overlap when turned',()=>{
  const g=new Game();
  for(const node of g.world().nodes.filter(n=>['iron','crystal'].includes(n.type)).slice(0,4)){
    const mesh=Minerals.model(node);
    assert.equal(Minerals.model(node),mesh);
    const left=Minerals.project(node,{dx:-.38}),right=Minerals.project(node,{dx:.38});
    const peak=p=>points(p).sort((a,b)=>b.z-a.z)[0];
    assert.ok(peak(left).z>35);
    assert.ok(peak(right).x-peak(left).x>25);
    for(const p of points(right).filter(p=>p.z===0)){
      assert.equal(p.x,p.east);assert.equal(p.y,p.south);
    }
    const visible=p=>new Set(points(p).map(v=>v.east+','+v.south));
    assert.notDeepEqual(visible(left),visible(right));
    const front=Minerals.project(node),back=Minerals.project(node,{angle:Math.PI});
    const order=parts=>parts.slice(1).map(p=>p.index);
    assert.deepEqual(order(front),order(back).reverse());
    for(const {faces} of front)for(const {points:[a,b,c]} of faces){
      assert.ok((b.x-a.x)*(c.y-a.y)>(b.y-a.y)*(c.x-a.x));
    }
  }
});

test('touching a projected crown at phone and desktop zoom picks the right resource and excludes depleted nodes',()=>{
  for(const [width,height] of [[384,824],[844,390],[1360,840]]){
    const g=new Game(),v=view(g,width,height);
    for(const index of [0,3,4,15]){
      const node=g.world().nodes[index];
      for(const zoom of [.5,.8,1,1.7])for(const offset of [-85,65]){
        v.zoom=zoom;v.camera={x:node.x+offset,y:node.y-65};
        const shape=Minerals.project(node,Minerals.view(node,v.camera));
        const peak=points(shape).sort((a,b)=>a.y-b.y)[0];
        const tap=v.project(node.x+peak.x*node.size,node.y+peak.y*node.size);
        assert.equal(v.mineralAt(tap.x,tap.y),node);
        node.hp=0;
        assert.equal(v.mineralAt(tap.x,tap.y),null);
        node.hp=node.maxHp;
      }
    }
    g.state.mode='space';v.reset();
    assert.equal(v.mineralAt(0,0),null);
  }
});

test('field hit bounds and rotating specimen fit on all five planets without changing the save',()=>{
  const g=new Game();
  for(const planet of PLANETS){
    const nodes=g.ensureWorld(planet.id).nodes;
    const before=JSON.stringify(g.snapshot());
    for(const n of nodes){
      for(const dx of [-.45,.45])for(const dy of [-.29,.29]){
        const p=points(Minerals.project(n,{dx,dy}));
        assert.ok(p.every(v=>Math.abs(v.x)<58&&v.y> -105&&v.y<24));
      }
    }
    for(const n of [nodes[0],nodes.find(n=>n.type==='crystal')])for(let i=0;i<12;i++){
      for(const p of points(Minerals.project(n,{angle:i*Math.PI/6}))){
        assert.ok(Math.abs(p.x*1.9)<210&&157+p.y*1.9>0&&157+p.y*1.9<240);
      }
    }
    assert.equal(JSON.stringify(g.snapshot()),before);
  }
});

test('Verdant petals and folded leaves move with perspective while the roots stay fixed',()=>{
  const g=new Game(),v=view(g,384,824),n=g.world().nodes[15],before=g.snapshot();
  assert.equal(n.type,'biomass');
  for(const side of [-1,1]){
    v.camera={x:n.x+side*280,y:n.y+85};
    const mesh=Minerals.project(n,Minerals.view(n,v.camera));
    const petals=points(mesh.filter(p=>p.material==='petal'));
    const label=v.labelPoint(n),root=v.project(n.x,n.y);
    assert.ok((label.x-root.x)*side< -15);
    assert.equal(label.y,v.project(n.x,n.y+Math.min(...petals.map(p=>p.y))*n.size).y);
    const base=points(mesh).filter(p=>!p.z);
    assert.ok(base.length&&base.every(p=>p.x===p.east&&p.y===p.south));
    for(const part of mesh.filter(p=>p.vein||p.material==='petal')){
      const [a,b,c]=part.faces[0].points;
      const tap=v.project(n.x+n.size*(a.x+b.x+c.x)/3,n.y+n.size*(a.y+b.y+c.y)/3);
      assert.equal(v.surfaceAt(tap.x,tap.y),n);
    }
  }
  assert.deepEqual(g.snapshot(),before);
});

test('a zoomed blossom targets the root, requires an axe and regrows after a saved harvest',()=>{
  const g=new Game(),s=g.state,n=g.world().nodes[15];
  g.collectStarterTools();
  s.player={x:n.x,y:n.y+85,angle:-1.57};
  s.inventory.iron=12;s.inventory.biomass=8;
  function pick(game){
    const v=view(game,384,824);
    v.zoom=1.7;
    const p=v.project(n.x,n.y-49*n.size);
    return v.surfaceAt(p.x,p.y);
  }
  assert.equal(g.interact(pick(g).id).requiredTool,'axe');
  assert.equal(n.hp,n.maxHp);
  assert.equal(g.canPlace('habitat',n.x,n.y).ok,false);
  g.equipTool('axe');
  s.player.y=n.y+165;
  assert.ok(g.approach(pick(g).id));
  assert.equal(g.moveTarget.x,n.x);assert.equal(g.moveTarget.y,n.y);
  for(let i=0;i<230;i++)g.tick(1/60,{interact:true});
  assert.equal(s.inventory.biomass,13);
  assert.equal(s.stats.mined,1);
  assert.equal(g.canPlace('habitat',n.x,n.y).ok,true);
  const loaded=new Game(g.snapshot()),plant=loaded.world().nodes[15];
  assert.equal(pick(loaded),null);
  loaded.state.time=plant.respawnAt;loaded.tick(1/60);
  assert.equal(pick(loaded),plant);
  assert.equal(loaded.state.inventory.biomass,13);
});

test('3D rendering leaves ground collision, building positions and approach to a vein intact',()=>{
  const g=new Game(),s=g.state,v=view(g,384,824),n=g.world().nodes[0];
  g.collectStarterTools();s.inventory.iron=12;s.inventory.biomass=8;
  s.player={x:110,y:n.y,angle:0};
  for(let i=0;i<80;i++)g.tick(1/60,{right:true});
  assert.equal(dist(s.player,n),39);
  assert.equal(g.canPlace('habitat',n.x,n.y).ok,false);
  v.camera={x:n.x-10,y:n.y+17};
  const point=v.project(275,205),site=v.unproject(point.x,point.y);
  assert.ok(g.canPlace('habitat',site.x,site.y).ok);
  assert.ok(g.approach(n.id));
  for(let i=0;i<230;i++)g.tick(1/60,{interact:true});
  assert.equal(n.hp,0);
  assert.ok(g.build('habitat',n.x,n.y).ok);
  const [house]=g.world().buildings;
  assert.equal(house.x,n.x);assert.equal(house.y,n.y);
});
