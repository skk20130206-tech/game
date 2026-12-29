(function(root){
  'use strict';
  const STEP=96,GRAVITY=900,IMPULSE=390,RADIUS=12;
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  // A single triangulation for the ground, foot placement and pointer rays.
  // A level landing pad blends into low ridges. No data is added to a save.
  class Terrain{
    constructor(planet,training){
      this.planet=planet;this.training=training;
      this.grid=new Map();
    }
    vertex(i,j){
      const key=i*1024+j;
      let v=this.grid.get(key);
      if(!v){
        const x=i*STEP,y=j*STEP,t=this.planet.seed;
        const ridge=18*Math.sin(i*.55+t)*Math.cos(j*.49-t)+11*Math.sin((i+j)*.53+t);
        const z=this.training?0:ridge*clamp((Math.hypot(x,y)-240)/480,0,1);
        v=[x,y,z];this.grid.set(key,v);
      }
      return v;
    }
    height(x,y){
      if(this.training)return 0;
      const i=Math.floor(x/STEP),j=Math.floor(y/STEP),u=x/STEP-i,v=y/STEP-j;
      const a=this.vertex(i,j)[2],d=this.vertex(i+1,j+1)[2];
      return u>v?a*(1-u)+this.vertex(i+1,j)[2]*(u-v)+d*v:
        a*(1-v)+this.vertex(i,j+1)[2]*(v-u)+d*u;
    }
  }
  // Playable surfaces use finite cylinders, not infinitely tall map disks.
  // Radii keep the original walking clearances. Heights are in mesh units.
  const buildings={habitat:[56,61],solar:[30,34],beacon:[30,78],workbench:[30,45]};
  const flying=new Set(['mistmoth','lumi','sunwhorl','cinderwisp','sailray','bellnova']);
  const desks=[[-459,12],[486,-123],[-564,400]];
  const bucket=(x,y)=>Math.floor(x/128)*1024+Math.floor(y/128);
  const empty=[];
  const active=o=>o.source.hp!==0;

  // Scenery is deterministic and independent of the camera and of wandering
  // animals. The same entries are used by drawing, walking and pathfinding.
  function landmarkSite(i,j,r){
    const x=(i+.23+.54*r())*STEP,y=(j+.23+.54*r())*STEP;
    if(Math.hypot(x,y)<=420||r()>=.18)return null;
    return {x,y,index:Math.floor(r()*9)};
  }
  function landmarks(planet,rand,limit){
    const random=rand(planet.seed+57);
    const heights=Array.from({length:9},(_,i)=>(.68+i*.105)*(60+random()*44));
    const count=Math.ceil(limit/STEP),items=[];
    for(let i=-count;i<count;i++)for(let j=-count;j<count;j++){
      const key=i*1024+j,r=rand(planet.seed+key*1531);
      r();r(); // Existing terrain base colour and shade.
      const site=landmarkSite(i,j,r);
      // Keep a clearance around the landing area for the first few routes.
      if(!site||Math.hypot(site.x,site.y)<800)continue;
      items.push({...site,key,height:heights[site.index]});
    }
    return items;
  }
  const landscapes=new WeakMap();
  class Field extends Terrain{
    constructor(game,rand,limit){
      super(game.planet(),!!game.state.training);
      const w=this.world=game.world();
      this.mode=game.state.mode;
      this.nodes=w.nodes;this.buildings=w.buildings;this.relics=w.relics;
      this.count=w.nodes.length+w.buildings.length+w.relics.length;
      this.solids=[];this.gridCells=new Map();this.scenery=new Map();
      const add=(source,r,h)=>{
        const {x,y}=source,top=this.height(x,y)+h;
        const o={x,y,r,top,source};
        this.solids.push(o);
        // Pre-expand by the largest moving radius, for one lookup per step.
        const extent=r+22;
        for(let i=Math.floor((x-extent)/128);i<=Math.floor((x+extent)/128);i++)
          for(let j=Math.floor((y-extent)/128);j<=Math.floor((y+extent)/128);j++){
            const k=i*1024+j;
            if(!this.gridCells.has(k))this.gridCells.set(k,[]);
            this.gridCells.get(k).push(o);
          }
      };
      add({x:0,y:0,id:'ship'},65,50);
      for(const b of w.buildings)add(b,...buildings[b.type]);
      for(const n of w.nodes){
        if(n.type==='biomass')continue; // Flexible leaves never block a path.
        const iron=n.type==='iron',variation=rand(n.seed||1)()-.5;
        add(n,iron?27:24,(n.size||1)*((iron?44:73)+variation*8));
      }
      for(const r of w.relics)add(r,29,80);
      if(this.training){
        const guide=game.trainingNpc();
        if(guide)add(guide,20,75);
        for(const [x,y] of desks){
          for(const dx of [-36,0,36])add({x:x+dx,y},18,dx?54:23);
        }
        for(const x of [-650,-342])add({x,y:587},23,22);
      }else{
        for(const e of game.questEntities())add(e,e.id==='lumi-field'?20:44,e.id==='lumi-field'?75:68);
        if(!landscapes.has(this.planet))landscapes.set(this.planet,landmarks(this.planet,rand,limit));
        const occupied=[...w.nodes,...w.buildings,...w.relics,...w.creatures];
        for(const item of landscapes.get(this.planet)){
          if(occupied.some(n=>(item.x-(n.homeX??n.x))**2+(item.y-(n.homeY??n.y))**2<86*86))continue;
          this.scenery.set(item.key,item);
          const tree=this.planet.id==='verdant';
          add(item,tree?10:24,item.height*(tree?1.24:1));
        }
      }
    }
    matches(game,w){
      return this.world===w&&this.mode===game.state.mode&&this.planet===game.planet()&&this.training===!!game.state.training&&
        this.nodes===w.nodes&&this.buildings===w.buildings&&this.relics===w.relics&&
        this.count===w.nodes.length+w.buildings.length+w.relics.length;
    }
    near(p){return this.gridCells.get(bucket(p.x,p.y))||empty;}
    // Highest support below the boots. A roof is lost as soon as the last
    // part of the foot leaves it. This also handles mining the rock underfoot.
    floor(p,maxZ=Infinity,radius=RADIUS){
      let z=this.height(p.x,p.y);
      for(const o of this.near(p)){
        if(o.top>z&&o.top<=maxZ+.001&&active(o)&&(p.x-o.x)**2+(p.y-o.y)**2<(o.r+radius)**2-.001)z=o.top;
      }
      return z;
    }
    slide(p,feet,radius,v){
      // Resolve the side normal without losing the tangential velocity.
      for(let pass=0;pass<3;pass++){
        let again=false;
        for(const o of this.near(p)){
          const r=o.r+radius,dx=p.x-o.x,dy=p.y-o.y,d2=dx*dx+dy*dy;
          if(d2>=r*r-.00001||feet>=o.top-.001||!active(o))continue;
          const d=Math.sqrt(d2),nx=d?dx/d:0,ny=d?dy/d:1;
          p.x=o.x+r*nx;p.y=o.y+r*ny;
          if(v){
            const inward=Math.min(0,nx*v.x+ny*v.y);
            v.x-=inward*nx;v.y-=inward*ny;
          }
          again=true;
        }
        if(!again)break;
      }
    }
    // Wanderers share the terrain and solids. Airborne species climb over
    // obstacles, then ease down again. Ground species slide around them.
    animal(c,tx,ty,f,dt){
      const x=c.x,y=c.y;
      c.x+=(tx-x)*f;c.y+=(ty-y)*f;
      if(flying.has(c.species)){
        const ground=this.height(c.x,c.y),top=this.floor(c,Infinity,20);
        c.z=Math.max(ground,this.floor(c,Infinity,9), (c.z??ground)+(top-(c.z??ground))*(1-Math.exp(-dt*12)));
      }else{
        this.slide(c,this.height(c.x,c.y),10);
        c.z=this.height(c.x,c.y);
      }
      const travel=Math.hypot(c.x-x,c.y-y);
      if(travel>.001){
        const yaw=Math.atan2(c.y-y,c.x-x)-Math.PI/2-c.angle;
        c.angle+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-dt*6));
      }
    }
  }

  function restore(s,input,planet){
    const ground=new Terrain(planet,s.training).height(s.player.x,s.player.y);
    const air=input.air,z=input.player.z;
    s.player.z=ground;
    if(s.mode!=='surface'||s.flight||!Number.isFinite(z)||z<ground||z>ground+360)return;
    if(air!=null){
      if(![air.vx,air.vy,air.vz].every(Number.isFinite)||Math.hypot(air.vx,air.vy)>370||
          air.vz>IMPULSE||air.vz< -1100)return;
      s.air={vx:air.vx,vy:air.vy,vz:air.vz,dive:air.dive===true};
    }
    s.player.z=z; // A grounded height is checked against the loaded world below.
  }
  function reset(game){
    const s=game.state,p=s.player;
    game.stride=0;game.landing=0;game.jumpHeld=false;game.groundContact=null;
    if(s.mode!=='surface')return;
    const field=game.surface();
    if(s.air){
      Object.assign(game.velocity,{x:s.air.vx,y:s.air.vy,z:s.air.vz});
    }else{
      p.z=field.floor(p,p.z??-Infinity);
      game.groundContact=p.z>field.height(p.x,p.y)+.001?p.z:null;
    }
  }
  function jump(game){
    const s=game.state,p=s.player,v=game.velocity;
    if(s.mode!=='surface'||game.paused||game.travel||game.flight||game.probeCinematic)return false;
    if(s.air){
      if(s.air.dive)return false;
      v.z=Math.min(v.z,-455);
      s.air.dive=true;s.air.vz=v.z;
    }else{
      const field=game.surface();
      const support=field.floor(p,p.z??-Infinity);
      if(game.groundContact!=null&&support<game.groundContact-.001)return false;
      p.z=support;
      v.z=IMPULSE;
      s.air={vx:v.x,vy:v.y,vz:v.z,dive:false};
      game.landing=0;game.groundContact=null;
    }
    game.emit('effect',{kind:s.air.dive?'dive':'jump',x:p.x,y:p.y,z:p.z});
    return true;
  }

  function move(game,dt,limit){
    const s=game.state,p=s.player,v=game.velocity,field=game.surface();
    const gravity=GRAVITY*field.planet.gravity;
    if(!s.air)p.z=game.groundContact??field.height(p.x,p.y);
    const x=p.x,y=p.y;
    game.landing=Math.max(0,game.landing-dt);
    // Bound travel per substep even on Prisma at the maximum 50 ms tick.
    const n=Math.max(1,Math.ceil(dt*60)),h=dt/n;
    for(let i=0;i<n;i++){
      const start=p.z,grounded=!s.air;
      p.x+=v.x*h;p.y+=v.y*h;
      field.slide(p,start,RADIUS,v);
      p.x=clamp(p.x,s.training?-720:-limit,s.training?740:limit);
      p.y=clamp(p.y,s.training?-270:-limit,s.training?660:limit);
      const soil=field.height(p.x,p.y),floor=field.floor(p,start);
      if(grounded&&(game.groundContact===null||floor>=start-.001)){
        // Preserve each planet's horizontal walking speed while following
        // the exact triangle tangent. Never magnetise a falling body.
        p.z=floor;v.z=h?(p.z-start)/h:0;
      }else{
        if(grounded){v.z=0;s.air={dive:false};game.groundContact=null;}
        p.z=start+v.z*h-.5*gravity*h*h;
        v.z-=gravity*h;
        if(p.z<=floor&&v.z<=0){
          const impact=-v.z;
          p.z=floor;v.z=0;
          game.groundContact=floor>soil+.001?floor:null;
          if(impact>55){
            game.landing=.24;
            game.emit('effect',{kind:'touchdown',x:p.x,y:p.y,z:floor,dive:s.air.dive,impact});
          }
          delete s.air;
        }
      }
    }
    if(s.air)Object.assign(s.air,{vx:v.x,vy:v.y,vz:v.z});
    else game.stride=(game.stride+Math.hypot(p.x-x,p.y-y)*.081)%(Math.PI*2);
  }
  const api={Terrain,Field,STEP,GRAVITY,active,restore,reset,jump,move,desks,flying,landmarkSite};
  root.OrbitPhysics=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
