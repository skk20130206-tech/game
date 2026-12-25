(function(root){
  'use strict';
  const {PLANETS,rand,clamp,orbitDistance}=root.OrbitCore;
  const globe=root.OrbitGlobe||require('./planet-surface.js');
  const drawHull=root.OrbitHull||require('./flight-model.js');
  const salvage=root.OrbitSalvage||require('./orbital-art.js');
  const TAU=Math.PI*2;
  // Horizontal coordinates match the original star chart. +Z is above its orbital plane.
  class Camera{
    constructor(view){
      const {width:w,height:h,yaw,pitch,zoom}=view;
      const ship=view.game.state.ship;
      this.x=ship.x;this.y=ship.y;this.z=ship.z||0;
      this.width=w;this.height=h;this.yaw=yaw;this.pitch=pitch;
      this.s=Math.sin(yaw);this.c=Math.cos(yaw);
      this.sp=Math.sin(pitch);this.cp=Math.cos(pitch);
      // The 72 m hull envelope includes the swept wing tips at any yaw or bank.
      const clearHeight=Math.max(h*.5,h-(view.flightInset||0));
      this.range=315/zoom;
      this.focal=Math.min(clearHeight*1.08,w*1.24);
      const hullRadius=this.focal*72/Math.sqrt(this.range*this.range-72*72);
      this.cx=w*.5;
      this.cy=Math.min(h*.61,h>w?h*.61:clearHeight*.67,clearHeight-hullRadius);
    }
    project(x,y,z=this.z){
      const dx=x-this.x,dy=y-this.y,dz=z-this.z;
      const right=dx*this.c+dy*this.s,forward=dx*this.s-dy*this.c;
      const depth=this.range+forward*this.cp-dz*this.sp;
      const k=this.focal/(depth||.001);
      const px=this.cx+right*k,py=this.cy-(forward*this.sp+dz*this.cp)*k;
      return {x:px,y:py,depth,visible:depth>12&&px>=0&&px<=this.width&&py>=0&&py<=this.height};
    }
    unproject(x,y){
      // Intersect the pointer ray with the ship's horizontal plane. The sky has no intersection.
      const v=(this.cy-y)/this.focal,d=this.sp-v*this.cp;
      if(Math.abs(d)<.001||this.sp*this.range/d<=12)return null;
      const forward=v*this.range/d,right=(x-this.cx)*(this.range+forward*this.cp)/this.focal;
      return {x:this.x+right*this.c+forward*this.s,y:this.y+right*this.s-forward*this.c,z:this.z};
    }
    planets(){
      return PLANETS.map(p=>{
        const q=this.project(p.x,p.y,0);
        const radius=p.r*this.focal/Math.sqrt(Math.max(1,q.depth*q.depth-p.r*p.r));
        return {...q,p,radius};
      }).filter(q=>q.depth>q.p.r+8&&q.x+q.radius>=0&&q.x-q.radius<=this.width&&q.y+q.radius>=0&&q.y-q.radius<=this.height)
        .sort((a,b)=>b.depth-a.depth);
    }
    pick(x,y){
      for(const q of this.planets().reverse()){
        if(Math.hypot(x-q.x,y-q.y)<=Math.max(20,q.radius))return q.p;
      }
      return null;
    }
    bearing(p){
      const dx=p.x-this.x,dy=p.y-this.y;
      const across=dx*this.c+dy*this.s,forward=dx*this.s-dy*this.c;
      const down=this.z*this.cp-forward*this.sp;
      return Math.atan2(down||1e-6,across);
    }
  }
  const rng=rand(37227);
  const stars=Array.from({length:900},()=>{
    const a=rng()*TAU,z=rng()*2-1,d=Math.sqrt(1-z*z);
    return [Math.sin(a)*d,Math.cos(a)*d,z,rng()];
  });
  const belt=Array.from({length:310},()=>{
    const a=rng()*TAU,d=690+(rng()+rng()-1)*105;
    return {x:Math.cos(a)*d,y:Math.sin(a)*d,z:Math.sin(a*3)*64+(rng()-.5)*70,r:1+rng()**3*6};
  });
  function starscape(c,view,cam,helpers){
    const {drawCluster,oval,glow,line}=helpers,w=cam.width,h=cam.height;
    const sky=c.createLinearGradient(0,0,w*.35,h);
    sky.addColorStop(0,'#050e22');sky.addColorStop(.42,'#141835');sky.addColorStop(1,'#040b1c');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const offset=Math.sin(cam.yaw)*.1*w;
    glow(c,w*.16-offset,h*.77,w*.67,'#0e767e49');glow(c,w*.86-offset,h*.2,w*.56,'#6140b445');
    c.save();c.translate(w*.5,h*.5);c.rotate(.24*Math.sin(cam.yaw));c.translate(-w*.5,-h*.5);drawCluster(c,view);c.restore();
    const warp=view.game.travel&&view.immersive?Math.sin(Math.PI*view.game.travel.age/2.4)*view.intensity:0;
    for(const [x,y,z,size] of stars){
      const q=cam.project(x*12000,y*12000,z*12000);
      if(!q.visible)continue;
      const r=.45+size**4*1.4;
      if(warp>0)line(c,q.x,q.y,q.x+(q.x-cam.cx)*warp,q.y+(q.y-h*.42)*warp,'#9ddaffb5',r);
      if(size>.93){glow(c,q.x,q.y,11,'#93c6ff77');line(c,q.x,q.y-4,q.x,q.y+4,'#ccf5ff77',.8);}
      oval(c,q.x,q.y,r,r,size>.7?'#fff9d5':'#c5e4ff9e');
    }
    // Short-range motes make translations and climbing visible even between planets.
    const local=(n,a)=>((n*1500-a+5500)%1000)-500;
    for(let i=0;i<145;i++){
      const [x,y,z]=stars[i];
      const q=cam.project(cam.x+local(x,cam.x),cam.y+local(y,cam.y),cam.z+local(z,cam.z));
      if(!q.visible||q.depth<40)continue;
      const r=clamp(cam.focal/q.depth*.45,.25,1.6);
      oval(c,q.x,q.y,r,r,'#e3fcff92');
    }
  }
  function orbit(c,cam,p,r,front,color,width,tilt=0){
    // Split the ring into the far and near arcs to occlude it correctly at the limb.
    const middle=cam.project(p.x,p.y,p.z||0);
    c.beginPath();let drawing=false;
    for(let i=0;i<=80;i++){
      const a=i/80*TAU,x=Math.cos(a)*r,y=Math.sin(a)*r;
      const q=cam.project(p.x+x*Math.cos(tilt),p.y+y,(p.z||0)+x*Math.sin(tilt));
      if(q.depth<20||front!==(q.depth<=middle.depth)){drawing=false;continue;}
      if(drawing)c.lineTo(q.x,q.y);else c.moveTo(q.x,q.y);
      drawing=true;
    }
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function planet(c,view,cam,q,helpers){
    const {glow,ring,drawPlanet}=helpers,{x,y,radius:r,p}=q;
    const near=orbitDistance(view.game.state.ship,p)<=105;
    const tilt=-.23;
    const rings=front=>{
      if(p.id==='prisma'){
        for(const [k,width,color] of [[1.43,.18,'#cbabff60'],[1.58,.06,'#fff3cf92'],[1.7,.024,'#bba3f7ab']])
          orbit(c,cam,p,k*p.r,front,color,Math.max(1,r*width),tilt);
      }
    };
    c.save();
    if(q.depth<cam.range&&Math.hypot(x-cam.cx,y-cam.cy)<r+50)c.globalAlpha=.28;
    glow(c,x,y,r*1.47,p.color+'82');glow(c,x,y,r*1.2,p.light+'ad');
    rings(false);
    const eyeX=cam.x-cam.s*cam.cp*cam.range-p.x,eyeY=cam.y+cam.c*cam.cp*cam.range-p.y;
    const elevation=Math.atan2(cam.z+cam.sp*cam.range,Math.hypot(eyeX,eyeY));
    const tex=globe(view.globes,p,r,Math.atan2(eyeX,eyeY),elevation,view.immersive&&view.intensity?view.time:0);
    if(tex)c.drawImage(tex,x-r,y-r,r*2,r*2);else drawPlanet(c,p,x,y,r,view.time);
    ring(c,x,y,r,p.light+'92',Math.min(2,r*.014));rings(true);
    if(near||view.game.moveTarget?.planet===p.id){
      c.setLineDash([4,9]);ring(c,x,y,r+7,near?'#d8ffa6af':'#bbf3ffb0',1.35);c.setLineDash([]);
    }
    c.restore();
  }
  function label(c,view,cam,q,helpers){
    const {box,line,oval}=helpers,{x,y,radius:r,p}=q;
    const g=view.game,d=Math.round(orbitDistance(g.state.ship,p)),access=g.planetAccess(p.id);
    if(!q.visible||q.depth<cam.range&&Math.hypot(x-cam.cx,y-cam.cy)<r+50)return;
    const target=g.moveTarget?.planet===p.id;
    const text=p.name+'  ·  '+(!access.ok?'잠김':d<=105?'착륙':d+' m');
    const width=116,right=x+r+width+25<cam.width;
    const tx=clamp(right?x+r+24:x-r-width-24,6,Math.max(6,cam.width-width-6));
    const ty=clamp(y-r*.32,32,cam.height-34);
    const sx=x+(right?1:-1)*r*.9,sy=y-r*.42;
    c.save();
    line(c,sx,sy,right?tx:tx+width,ty,p.light+'aa',1.25);oval(c,sx,sy,2.7,2.7,p.light);
    box(c,tx,ty-13,width,26,9,'#06152bdb',target?'#f4ffaa':p.light+'8c');
    c.font='bold 12px sans-serif';c.textAlign='center';c.fillStyle=access.ok?'#ecffff':'#bac4d3';
    c.fillText(text,tx+width/2,ty+4);
    c.restore();
    view.planetTags.push({x:tx,y:ty-13,width,height:26,p});
  }
  function bearingMarker(c,view,cam,helpers){
    const {box,path}=helpers,g=view.game,ship=g.state.ship,id=g.moveTarget?.planet;
    if(g.travel||g.moveTarget?.site||view.planetTags.some(tag=>id?tag.p.id===id:g.planetAccess(tag.p.id).ok))return;
    // A mobile pilot has no radar. Always leave a reachable destination in view.
    const p=PLANETS.filter(p=>id?p.id===id:g.planetAccess(p.id).ok)
      .sort((a,b)=>orbitDistance(ship,a)-orbitDistance(ship,b))[0];
    if(!p)return;
    const angle=cam.bearing(p),dx=Math.cos(angle),dy=Math.sin(angle);
    const w=116,h=34;
    const x=cam.cx+dx*Math.max(0,cam.cx-w/2-18);
    const y=cam.height*(.47+dy*.21);
    c.save();c.translate(x,y);
    box(c,-w/2,-h/2,w,h,12,'#06152bea',p.light);
    c.translate(-41,0);c.rotate(angle);
    path(c,[[9,0],[-6,7],[-3,0],[-6,-7]],p.accent);
    c.rotate(-angle);
    c.textAlign='center';c.font='bold 12px sans-serif';c.fillStyle='#efffff';
    c.fillText(p.name+' 접근',53,4);
    c.restore();
    view.planetTags.push({x:x-w/2,y:y-h/2,width:w,height:h,p});
  }
  function render(c,view,helpers){
    const {path,ring}=helpers,g=view.game,s=g.state;
    const cam=view.spaceCamera=new Camera(view);
    view.planetTags=[];view.siteTags=[];view.globes??=new Map();
    starscape(c,view,cam,helpers);
    const planets=cam.planets(),objects=[...planets];
    const sites=[];
    for(const site of g.orbitSites()){
      const q=cam.project(site.x,site.y,site.z),size=site.id==='ore'?42:80;
      if(q.depth<size+12)continue;
      const radius=cam.focal*size/q.depth;
      if(q.x+radius<0||q.y+radius<0||q.x-radius>cam.width||q.y-radius>cam.height)continue;
      const obj={...q,site,radius};
      objects.push(obj);
      if(!planets.some(p=>p.depth<q.depth&&Math.hypot(q.x-p.x,q.y-p.y)<p.radius))sites.push(obj);
    }
    for(const rock of belt){
      const q=cam.project(rock.x,rock.y,rock.z);
      if(q.visible&&q.depth>65)objects.push({...q,rock});
    }
    objects.sort((a,b)=>b.depth-a.depth);
    for(const q of objects){
      if(q.site){salvage.contact(c,cam,s,q.site,view.immersive&&view.intensity?view.time:0,helpers);continue;}
      if(q.p){planet(c,view,cam,q,helpers);continue;}
      const {x,y,depth,rock}=q,r=Math.min(20,rock.r*cam.focal/depth);
      if(r<.7)continue;
      path(c,[[x-r,y],[x-.3*r,y-r],[x+r,y-.55*r],[x+r*.72,y+r*.54],[x-r*.36,y+r]],'#45506b');
      path(c,[[x-r,y],[x-.3*r,y-r],[x+r,y-.55*r],[x+r*.26,y-.22*r]],'#9aa4b7');
    }
    const scan=g.scanRing;
    if(scan&&view.immersive)for(const front of [false,true]){
      c.save();c.globalAlpha=Math.max(0,1-scan.age/2);
      orbit(c,cam,scan,scan.radius*scan.age/2,front,'#95feef',2);c.restore();
    }
    const target=g.moveTarget;
    if(target&&!target.planet&&!target.site){
      const q=cam.project(target.x,target.y,target.z);
      if(q.visible)ring(c,q.x,q.y,10,'#d9ffb0',1.6);
    }
    for(const q of sites)salvage.marker(c,view,cam,q,helpers);
    drawHull(c,view,cam,helpers);
    for(const q of planets)label(c,view,cam,q,helpers);
    bearingMarker(c,view,cam,helpers);
    if(g.travel){
      const t=g.travel.age/2.4,planet=PLANETS.find(p=>p.id===g.travel.planet);
      c.save();c.fillStyle='#91ebff';c.globalAlpha=Math.sin(t*Math.PI)*.35*(view.immersive?view.intensity:0);
      c.fillRect(0,0,cam.width,cam.height);c.globalAlpha=1;c.textAlign='center';c.fillStyle='#efffff';
      c.font='bold 16px sans-serif';c.fillText(planet.name+' 궤도로 이동 중',cam.cx,cam.height*.44);
      c.fillRect(cam.cx-84,cam.height*.46,168*t,3);c.restore();
    }
  }
  root.OrbitFlight={Camera,render,prepare:globe.prepare};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.OrbitFlight;
})(typeof globalThis!=='undefined'?globalThis:this);
