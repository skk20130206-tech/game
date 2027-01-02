(function(root){
  'use strict';
  const {Game,BUILDINGS,clamp,dist,SPECIES,productionStatus,RESOURCE_NAMES}=root.OrbitCore||require('./core.js');
  if(!root.OrbitPortraits)require('./portraits.js');
  const Classic=root.Orbit2D||require('./renderer-2d.js');
  const {Frame,Camera,shade,FAR,NEAR,TAU}=root.OrbitSurfaceMath||require('./surface-camera.js');
  const Model=root.OrbitSurfaceModels||require('./surface-models.js');
  const {World,rooms}=root.OrbitSurfaceWorld||require('./surface-world.js');
  const Motion=root.OrbitMotion;
  const names={iron:54,biomass:60,crystal:78,solar:52,beacon:82,workbench:79,habitat:90};

  // A shared octahedron. Its lower tip points to the ground ring.
  const waypointPin=new Model.Mesh();
  const rim=[[.65,0,.85],[0,.65,.85],[-.65,0,.85],[0,-.65,.85]];
  for(let i=0;i<4;i++){
    const a=rim[i],b=rim[(i+1)%4];
    waypointPin.face([a,b,[0,0,1.45]],'#fffba8');
    waypointPin.face([b,a,[0,0,0]],'#ffbc39');
  }

  // One cell per remaining durability point. Tool upgrades can clear several at once.
  const gauges=new Map();
  function miningGauge(hp,maxHp){
    const key=maxHp+':'+Math.ceil(hp);
    if(!gauges.has(key)){
      const m=new Model.Mesh(),step=40/maxHp;
      m.box(0,0,-4,43,7,7,'#173448');
      for(let i=0;i<maxHp;i++){
        const lit=i<hp;
        m.box((i+.5)*step-20,1,-2,step-2,7,6,lit?'#b3fc70':'#41657a',lit?'#e1ff9e':'#577888');
      }
      gauges.set(key,m);
    }
    return gauges.get(key);
  }

  const stake=new Model.Mesh();
  stake.box(0,0,0,4,4,15,'#ffffff');
  stake.box(0,0,15,7,7,3,'#ffffff');
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];

  class Painter{
    constructor(cam,frame){this.cam=cam;this.frame=frame;}
    mesh(model,x,y,z,angle=0,size=1,entity=null){
      const {cam,frame}=this,c=Math.cos(angle),s=Math.sin(angle);
      const point=([u,v,h])=>cam.view(x+(u*c-v*s)*size,y+(v*c+u*s)*size,z+h*size);
      const haze=this.world?.fogDistance?0:clamp((cam.view(x,y,z)[2]-cam.range-200)/(FAR-240),0,.96);
      let recipe,top=Infinity;
      const id=frame.id;
      for(const face of model.faces){
        const pts=face.points;
        if(recipe!==face.recipe){
          recipe=face.recipe;
          if(recipe)frame.select(entity,recipe);else frame.id=id;
        }
        const [a,b,d]=pts;
        const i=b[0]-a[0],j=b[1]-a[1],k=b[2]-a[2],u=d[0]-a[0],v=d[1]-a[1],w=d[2]-a[2];
        const nx=j*w-k*v,ny=k*u-i*w,nz=i*v-j*u;
        const strength=Math.sqrt(nx*nx+ny*ny+nz*nz);
        const sun=(-(nx*c-ny*s)*.49+(nx*s+ny*c)*.35+nz*.79)/(strength||1);
        const light=.76+.42*Math.max(0,sun)-.13*Math.max(0,-sun);
        const color=face.palette?face.palette[clamp(Math.round(2.3+sun*3.8),1,6)]:face.color;
        const projected=pts.map(point);
        frame.poly(projected,shade(this.tint||color,light,haze,frame.fog));
        if(entity)for(const p of projected)if(p[2]>NEAR)top=Math.min(top,cam.cy+cam.focal*p[1]/p[2]);
      }
      frame.id=id;
      if(entity&&Number.isFinite(top)){
        const p=cam.project(x,y);
        this.labels.set(entity.id,{...p,y:top});
      }
    }
  }

  class Scene extends Painter{
    constructor(game){
      super();
      this.game=game;
      this.world=new World(game.planet(),game.state.training);
    }
    start(view){
      this.view=view;this.cam=new Camera(view,this.world);
      const w=view.width,h=view.height;
      // Bound both pixel work and memory on phones and high-DPI monitors.
      const ratio=Math.min(1.5,Math.max(1,view.dpr),Math.sqrt(1050000/(w*h)));
      const width=Math.ceil(w*ratio),height=Math.ceil(h*ratio);
      if(this.frame?.width!==width||this.frame.height!==height)this.frame=new Frame(width,height);
      this.frame.start(this.cam,this.world.climate[2]);
      this.labels=new Map();
      this.notes=[];this.damaged=[];this.tint=null;
      this.field=this.game.surface();
    }
    visible(e,r=95){
      const {cam}=this,p=cam.project(e.x,e.y);
      if(p.depth<NEAR-r||p.depth>cam.range+FAR)return false;
      const margin=p.scale*r;
      return p.x> -margin&&p.x<cam.width+margin&&p.y> -margin&&p.y<cam.height+margin*1.7;
    }
    quad(x,y,w,d,color){
      const point=(u,v)=>this.cam.view(u,v,this.world.height(u,v)+1);
      this.frame.poly([point(x,y),point(x+w,y),point(x+w,y+d),point(x,y+d)],shade(color));
    }
    band(x,y,r,thickness,color,height=1,stretch=1){
      const n=r>100?60:r>30?30:16;
      const at=(i,l)=>{
        const u=x+Math.cos(i*TAU/n)*l,v=y+Math.sin(i*TAU/n)*l*stretch;
        return this.cam.view(u,v,this.world.height(u,v)+height);
      };
      let a=at(0,r),b=at(0,r-thickness);
      const fill=shade(color,1,this.world.fogDistance?0:clamp((this.cam.view(x,y,0)[2]-this.cam.range-150)/(FAR-200),0,.96),this.frame.fog);
      for(let j=1;j<=n;j++){
        const c=at(j,r),d=at(j,r-thickness);
        this.frame.poly([a,c,d,b],fill);a=c;b=d;
      }
    }
    shadow(x,y,r){
      this.band(x+r*.22,y-r*.15,r,r,this.world.training?'#102434':this.world.planet.dark,.68,.62);
    }
    actor(e,model,r,angle=0,size=1,lift=0){
      const {frame,world}=this;
      if(r)this.shadow(e.x,e.y,r);
      frame.select(e);
      this.mesh(model,e.x,e.y,world.height(e.x,e.y)+lift,angle,size,e);
      frame.select(null);
    }
    note(e,text,color='#ecffff',h=0){
      this.notes.push({e,text,color,h});
    }
    distantWaypoint(target){
      const {game:g,cam}=this;
      if(!target||g.state.training||g.flight)return null;
      const {x,y}=target,distance=dist(g.state.player,target),ground=cam.project(x,y);
      if(distance<160||ground.depth<NEAR||!this.view.waypointInView(ground))return null;
      const h=96+Math.sin(this.view.guideTime*3)*3,size=clamp(11/ground.scale,7,40);
      // Keep the route readable even when the pin itself passes behind a ridge.
      const anchor=cam.project(x,y,h+size*1.45);
      const point=anchor.visible&&anchor.y>=34?anchor:ground;
      this.notes.push({point,text:(target.label||'목표')+' · '+Math.round(distance)+'m',color:'#fff6a6'});
      return {x,y,h,size};
    }
    drawActors(){
      const g=this.game,s=g.state,w=g.world(),p=g.planet(),view=this.view;
      const t=view.guideTime,nearest=g.nearest()?.entity,sample=g.surveyNode(),solar=g.solarSource();
      const read=w.relics.filter(r=>s.relics.includes(r.id)).length;
      const guide=g.trainingNpc()||g.questNpc(),probe=g.probeEntity(),a=s.player;
      const friend=s.training&&g.trainingStep===4&&w.creatures.find(n=>n.species==='mossling');
      const target=friend||g.waypoint;
      this.pin=this.distantWaypoint(target);
      if(nearest&&this.visible(nearest))this.band(nearest.x,nearest.y,(BUILDINGS[nearest.type]?.radius||31)+7,2.6,p.accent,2);
      if(g.moveTarget)this.band(g.moveTarget.x,g.moveTarget.y,12+2*Math.sin(t*4),2,'#fff9af',2);
      if(target&&this.visible(target)){
        this.band(target.x,target.y,44+Math.sin(t*3)*4,3,'#fcff95',2);
        if(!this.pin&&g.trainingStep!==0&&nearest?.id!==target.id)this.note(target,g.waypoint?.label||'목표','#fff6a6',69);
      }
      if(g.scanRing)this.band(g.scanRing.x,g.scanRing.y,g.scanRing.radius*g.scanRing.age/2+3,3,p.accent,3);
      if(this.visible({x:0,y:0},150)||g.flight){
        const f=g.flight,pose=f&&Motion.flightPose(f.kind,f.motion||Motion.DEFAULTS[f.kind],f.age/f.duration);
        this.shadow(0,1,72-28*(pose?.rise||0));
        this.mesh(Model.ship(s.shipParts,pose),pose?.jitter||0,0,1+(pose?pose.height-pose.compression:0),-.8);
      }
      for(const n of w.nodes){
        if(n.hp<=0||!this.visible(n))continue;
        if(n.hp<n.maxHp)this.damaged.push(n);
        if(sample===n)this.band(n.x,n.y,43*n.size,4,'#ffd879',2);
        const ore=Model.ore(n),far=this.cam.project(n.x,n.y).scale<.6;
        this.actor(n,far?ore.distant:ore,far?0:27*n.size,Math.sin(n.rotation||0)*.32,n.size);
      }
      for(const b of w.buildings){
        if(!this.visible(b,155))continue;
        this.actor(b,Model.installation(b,b===solar?s.fuel:b.type==='beacon'?read:null,s.time),BUILDINGS[b.type].radius);
        const job=b.type==='habitat'&&productionStatus(b,s.time);
        if(job?.ready)this.note(b,(b.level===2?'Ⅱ · ':'')+RESOURCE_NAMES[job.resource]+' '+job.amount+'개 · 수령 가능','#ffde8f');
        else if(b.level===2)this.note(b,'Ⅱ','#ffdc8e');
      }
      for(const r of w.relics){
        if(!this.visible(r))continue;
        const action=g.relicAction(r.id);
        this.actor(r,Model.relic(r,p,action,t),45);
        if(action==='signal'&&!(this.pin&&target.id===r.id))this.note(r,'✦ 별빛 신호','#ffde8f');
      }
      for(const n of w.creatures){
        if(!this.visible(n))continue;
        const near=g.rangeTo(n)<160;
        const angle=near?Math.atan2(a.y-n.y,a.x-n.x)-Math.PI/2:n.angle;
        this.actor(n,Model.friend(n,t),23,angle,1,Number.isFinite(n.z)?n.z-this.world.height(n.x,n.y):0);
        if(s.met.includes(n.species))this.note(n,'♥','#ffd68a');
      }
      if(guide&&this.visible(guide)){
        this.actor(guide,Model.guide(guide,t),20);
        if(nearest?.id!==guide.id)this.note(guide,s.training?'교관 루미 · 대화':s.probeQuest.stage==='complete'?'루미 · 별빛의 메아리':'루미 · 탐사기 복구 임무');
      }
      if(probe&&this.visible(probe,145)){
        this.actor(probe,Model.probe(s.probeQuest,t),65);
        if(nearest?.id!==probe.id)this.note(probe,s.probeQuest.stage==='complete'?'탐사기 복구 완료':s.probeQuest.stage==='collecting'?'고장 난 탐사기':'신호 탐사기','#ffe1aa');
      }
      if(g.selectedBuild){
        const e=g.buildSite,radius=BUILDINGS[g.selectedBuild].radius+8;
        this.tint=g.canPlace(g.selectedBuild,e.x,e.y).ok?'#9fffc4':'#ff777b';
        this.band(e.x,e.y,radius,4,this.tint,2);
        // Keep the footprint legible on sloping ground at a low camera angle.
        for(const [dx,dy] of corners){
          const x=e.x+dx*radius*Math.SQRT1_2,y=e.y+dy*radius*Math.SQRT1_2;
          this.mesh(stake,x,y,this.world.height(x,y));
        }
        this.mesh(Model.installation({...e,type:g.selectedBuild},read,t),e.x,e.y,this.world.height(e.x,e.y));
        this.tint=null;
      }
      if(!g.flight&&this.visible(a,s.air||g.groundContact!=null?430:125)){
        const ground=this.world.height(a.x,a.y);
        const feet=s.air||g.groundContact!=null?a.z:ground;
        const surface=this.field.floor(a,feet);
        const height=Math.max(0,feet-surface);
        const pose=Motion.surfacePose(g);
        if(!s.training&&s.signals.length){
          const x=a.x-Math.cos(a.angle)*43,y=a.y-Math.sin(a.angle)*43;
          this.mesh(Model.drone(s.signals.length),x,y,Math.max(feet,this.field.floor({x,y}))+70+4*Math.sin(t*3));
        }
        if(surface>ground+.5||s.air){
          // The landing ring remains on the actual surface below the player.
          const marker=new Model.Mesh(),r=clamp(23-height*.06,10,23);
          marker.drum(0,0,0,r,r*.78,.45,'#19384a');
          if(s.air)marker.halo(0,0,.7,22,2.2,s.air.dive?'#ffc672':'#92faff');
          this.mesh(marker,a.x,a.y,surface+1.2);
        }else this.shadow(a.x,a.y,24);
        if(g.assembly&&view.immersive){
          const fx=g.assembly,beam=new Model.Mesh();
          const z=this.world.height(fx.x,fx.y)+fx.age*118;
          const start=[a.x,a.y,feet+40],end=[fx.x,fx.y,z];
          beam.rod(start,end,1.1,'#88fff1',.5);
          beam.halo(fx.x,fx.y,z,47,2,'#bffff3');
          this.mesh(beam,0,0,0);
        }
        // Reserve a non-interactive ID for visible player pixels. The depth
        // test can then distinguish self-occlusion from scenery and the ship.
        this.frame.player=true;this.frame.id=65535;
        this.mesh(Model.explorer(view.time,g.moving,g.beam,s.equippedTool,s.toolTiers[s.equippedTool],pose),
          a.x,a.y,feet+1,a.angle-Math.PI/2);
        this.frame.player=false;this.frame.id=0;
      }
    }
    effects(dt){
      const v=this.view,step=this.game.paused?0:dt;
      for(const fx of v.rings){
        fx.age+=step;
        if(fx.kind==='touchdown'){
          const q=fx.age/.38;
          if(v.immersive&&q<1){
            const pulse=new Model.Mesh();
            pulse.halo(0,0,0,16+(fx.dive?63:32)*Math.sqrt(q),4*(1-q),fx.dive?'#ffcb76':'#9bf2ec');
            this.mesh(pulse,fx.x,fx.y,fx.z+1.5);
          }
        }else if(v.immersive&&fx.age<1)this.band(fx.x,fx.y,20+fx.age*80,2.5*(1-fx.age),fx.color,2);
      }
      v.rings=v.rings.filter(f=>f.age<1);
      for(const fx of v.particles){
        fx.age+=step;fx.x+=fx.vx*step;fx.y+=fx.vy*step;
        if(!v.immersive||fx.age>=.85)continue;
        const m=new Model.Mesh(),r=fx.size*(1-fx.age);
        m.orb(0,0,0,r,r,r,fx.color,4,2);
        const ground=this.world.height(fx.x,fx.y);
        if(fx.z==null){fx.z=ground+24;fx.vz=105;}
        const gravity=root.OrbitPhysics.GRAVITY*this.world.planet.gravity;
        fx.z+=fx.vz*step-gravity*step*step*.5;
        fx.vz-=gravity*step;
        if(fx.z<ground+r){
          if(fx.bounced){fx.age=1;continue;}
          fx.z=ground+r;fx.vz=-fx.vz*.36;fx.bounced=true;
        }
        this.mesh(m,fx.x,fx.y,fx.z);
      }
      v.particles=v.particles.filter(f=>f.age<.85);
    }
    drawMiningGauges(){
      const {cam,frame}=this;
      for(const n of this.damaged){
        const top=this.labels.get(n.id),body=cam.project(n.x,n.y,19*n.size);
        if(!top||!body.visible)continue;
        // Sample the same visible faces used for taps, including the two sides
        // of a split crystal. A roof or wall covering the ore hides its gauge.
        const dx=10*n.size*body.scale;
        if(![0,-dx,dx].some(x=>frame.pick(body.x+x,body.y)?.entity===n))continue;
        // Shift along camera-up from the base to just above the projected mesh.
        const base=cam.project(n.x,n.y),size=clamp(1/base.scale,.65,1.5);
        const lift=(base.y-top.y)/base.scale+10*size;
        const x=n.x+cam.s*cam.up*lift,y=n.y-cam.c*cam.up*lift;
        const z=this.world.height(n.x,n.y)+cam.back*lift;
        frame.id=-1; // Preserve underlying tap IDs, as for the waypoint.
        this.mesh(miningGauge(n.hp,n.maxHp),x,y,z,this.view.yaw,size);
        frame.id=0;
      }
    }
    overlay(c){
      const {cam,game:g}=this;
      c.save();c.textAlign='center';c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#10243dd9';
      if(this.world.training){
        for(const [x,y,w,,name,color] of rooms){
          const p=cam.project(x+w*.5,y+44,3);
          if(p.visible&&p.scale>.59){
            c.font='bold 12px sans-serif';c.fillStyle=color;
            c.strokeText(name,p.x,p.y);c.fillText(name,p.x,p.y);
          }
        }
      }
      c.font='bold 12px sans-serif';
      const taken=[];
      for(const {e,text,color,h,point} of this.notes){
        const p=point||this.labels.get(e.id)||cam.project(e.x,e.y,h);
        if(p.depth<NEAR||(!point&&p.scale<.45)||p.y<22||p.y>cam.height||p.x<0||p.x>cam.width)continue;
        const w=c.measureText(text).width*.5+6,x=clamp(p.x,w,cam.width-w);
        let y=p.y-10;
        for(const a of taken)if(Math.abs(x-a.x)<w+a.w&&Math.abs(y-a.y)<17)y=a.y-18;
        taken.push({x,y,w});c.fillStyle=color;
        c.strokeText(text,x,y);c.fillText(text,x,y);
      }
      if(g.state.air){
        const a=g.state.player,h=a.z-this.world.height(a.x,a.y);
        const p=cam.project(a.x,a.y,h+108);
        const value=Math.max(0,Math.round(a.z-this.field.floor(a,a.z)));
        const text=(g.velocity.z>0?'↑ ':'↓ ')+value+' m';
        const y=clamp(p.y,22,cam.height-12);
        c.strokeText(text,p.x,y);c.fillStyle=g.state.air.dive?'#ffd48c':'#affcff';
        c.fillText(text,p.x,y);
      }
      c.restore();
    }
    render(view,c,dt){
      this.start(view);
      this.world.sky(this.frame,this.cam,view.yaw);
      this.world.drawGround(this);this.drawActors();this.effects(dt);
      this.drawMiningGauges();
      if(this.world.fogDistance)this.frame.distanceFog(this.world.fogDistance);
      if(this.pin){
        const {x,y,h,size}=this.pin;
        // Navigation is drawn after fog but still depth-tested against the scene.
        this.frame.id=-1;
        this.mesh(waypointPin,x,y,this.world.height(x,y)+h,view.guideTime*.9,size);
        this.frame.id=0;
      }
      this.frame.present(c,!view.shake);this.overlay(c);
    }
  }

  // The flight renderer, game clock, HUD, effects controls and radar use the
  // same lifecycle. Only the surface projection and its input mapping change.
  class Renderer extends Classic.Renderer{
    reset(keep){
      super.reset(keep);
      this.scene=null;
      if(this.mode==='surface'){
        this.pitch=this.game.state.training ? .64 : .48;
        if(this.game.trainingStep===0){
          const npc=this.game.trainingNpc();
          if(npc&&dist(npc,this.camera)<400){
            this.pan.x=(npc.x-this.game.state.player.x)/2;
            this.camera.x=this.game.state.player.x+this.pan.x;
          }
        }
      }
    }
    ensureScene(){
      if(!this.scene||this.scene.world.planet!==this.game.planet()||this.scene.game!==this.game)
        this.scene=new Scene(this.game);
      return this.scene;
    }
    surfaceCamera(){
      const scene=this.ensureScene();
      return scene.cam||new Camera(this,scene.world);
    }
    project(x,y,z){
      return this.mode==='space'?super.project(x,y,z):this.surfaceCamera().project(x,y,z);
    }
    unproject(x,y){
      return this.mode==='space'?super.unproject(x,y):this.surfaceCamera().unproject(x,y);
    }
    labelPoint(e){
      const label=this.scene?.labels?.get(e.id);
      return label||this.project(e.x,e.y,(names[e.type]||60)*(e.size||1));
    }
    pickSurface(x,y,pressed){
      if(this.mode!=='surface')return null;
      if(pressed?.species==='mistmoth'&&this.game.world().creatures.includes(pressed))return {entity:pressed};
      const hit=this.scene?.frame?.pick(x,y,this.width<600?9:4);
      return hit?.entity.hp===0?null:hit||null;
    }
    mineralAt(x,y){
      const n=this.pickSurface(x,y)?.entity;
      return n?.hp>0?n:null;
    }
    input(keys){return {...super.input(keys),yaw:this.yaw,jump:!!keys.jump};}
    effect(e){
      super.effect(e);
      if(e.kind!=='touchdown'||!this.immersive||!this.intensity)return;
      this.rings.push({...e,age:0});
      if(e.dive){this.shake=2;this.pulse(16);}
      const count=e.dive?12:6;
      for(let i=0;i<count&&this.particles.length<160;i++){
        const a=i*TAU/count,r=e.dive?110:65;
        this.particles.push({x:e.x+12*Math.cos(a),y:e.y+12*Math.sin(a),z:e.z+4,
          vx:r*Math.cos(a),vy:r*Math.sin(a),vz:55+e.impact*.1,age:0,size:2.5,
          color:e.dive?'#ffe0a5':'#acfff1'});
      }
    }
    orbit(dx,dy){
      if(this.mode==='space')return super.orbit(dx,dy);
      this.yaw=(this.yaw-dx*.007)%TAU;
      this.pitch=clamp(this.pitch+dy*.005,.31,1.32);
    }
    toggleView(){
      const close=super.toggleView();
      if(this.mode==='surface')this.pitch=close ? .44 : .79;
      return close;
    }
    surface(c,dt){
      const scene=this.ensureScene();
      scene.render(this,c,dt);
      if(this.immersive&&this.intensity&&!this.game.state.training)this.atmosphere(c,this.game.planet());
      this.waypointArrow(c);
    }
  }
  function drawPreview(canvas){
    const g=new Game(),w=g.world();
    g.state.player={x:80,y:108,angle:1.21};
    w.buildings.push({id:'base',type:'habitat',x:245,y:-6,level:1},{id:'solar',type:'solar',x:331,y:76});
    const n=w.creatures[0];n.x=124;n.y=50;n.angle=1.75;g.state.met.push(n.species);
    w.nodes=w.nodes.filter(n=>Math.hypot(n.x-190,n.y-115)>30);
    const r=new Renderer(canvas,null,g);
    r.camera={x:115,y:70};r.yaw=-.1;r.pitch=.43;r.time=1.2;
    r.zoom=clamp(r.width/675,.58,1.3);r.draw(0);return r;
  }
  // Studio, dialogue and module previews reuse the meshes from gameplay.
  // The transparent buffer composites over the respective panel artwork.
  const stages=new WeakMap();
  function studio(c,width,height,scale,pitch,cy){
    let frame=stages.get(c);
    if(!frame||frame.width!==width||frame.height!==height){
      frame=new Frame(width,height);stages.set(c,frame);
    }
    const cam=new Camera({width,height,yaw:0,pitch,zoom:1,camera:{x:0,y:0}},{height:()=>0});
    cam.focal=1400;cam.range=cam.focal/scale;cam.cy=cy;cam.z=0;
    frame.start(cam,'#ffffff');frame.pixels.fill(0);
    return new Painter(cam,frame);
  }
  function portraitModel(c,id){
    const n={species:id,x:0,y:0,phase:0};
    const panel=studio(c,160,160,id?(SPECIES[id].home?1.38:1.65):1.3,.19,127);
    panel.mesh(id?Model.friend(n,.32):Model.guide(n,.55),0,0,0,.22);
    panel.frame.present(c);
  }
  function fittedShip(canvas,parts,focus){
    const {width,height}=canvas,c=canvas.getContext('2d');
    const panel=studio(c,width,height,height/185,1.05,height*.57);
    panel.mesh(Model.ship(parts),0,0,0,-.34);
    panel.frame.present(c,true);
    if(!focus)return;
    const marks={engine:[36,30,39],scanner:[0,-47,40],support:[0,13,48],recycler:[52,22,30]};
    const [x,y,z]=marks[focus],turn=-.34;
    c.save();c.lineWidth=3;c.strokeStyle=root.OrbitCore.SHIP_PARTS[focus].tint;
    for(const u of x?[-x,x]:[0]){
      const p=panel.cam.project(u*Math.cos(turn)-y*Math.sin(turn),u*Math.sin(turn)+y*Math.cos(turn),z);
      c.beginPath();c.arc(p.x,p.y,16*p.scale,0,TAU);c.stroke();
    }
    c.restore();
  }
  const samples={pickaxe:{type:'iron'},axe:{type:'biomass'},sword:{type:'crystal'}};
  function motionPreview(c,id,motion,t,pose){
    const flight='mark' in motion;
    const panel=studio(c,640,420,flight?Math.min(1.18,276/(motion.height+55)):2.85,.38,flight?339:301);
    if(flight){
      const pad=new Model.Mesh();
      pad.halo(0,0,0,111,4,'#59979c',0,36);
      panel.mesh(pad,0,0,0);
      panel.mesh(Model.ship({},pose),pose.jitter,0,pose.height-pose.compression,-.8);
    }else{
      const action={tool:id,motion,duration:motion.duration,life:(1-t)*motion.duration};
      panel.mesh(Model.ore(samples[id]),40+Math.sin(t*90)*pose.pulse*2,0,0,0,.76);
      panel.mesh(Model.explorer(t*motion.duration,false,action,id),-32,0,0,-Math.PI/2);
    }
    panel.frame.present(c);
  }
  root.OrbitRenderer={...root.OrbitRenderer,Renderer,drawPreview,Scene,portraitModel,fittedShip,motionPreview};
  if(typeof module!=='undefined')module.exports=root.OrbitRenderer;
})(typeof globalThis!=='undefined'?globalThis:this);
