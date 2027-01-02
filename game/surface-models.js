(function(root){
  'use strict';
  const {SPECIES,STAR_GARDEN,PLANETS,productionStatus}=root.OrbitCore;
  const {MODEL,model,colors}=root.OrbitMinerals;
  const Motion=root.OrbitMotion,TAU=2*Math.PI;
  const ink='#162c46',steel='#41657a',ice='#e9faf0',orange='#ffa647',mint='#74fff0';
  const sides=[-1,1];
  const circle=n=>Array.from({length:n},(_,i)=>[Math.cos(i*TAU/n),Math.sin(i*TAU/n)]);
  const rings=new Map();
  const ring=n=>{if(!rings.has(n))rings.set(n,circle(n));return rings.get(n);};

  // All models use local (right, front, up) coordinates. Retain faces, not
  // screen-space paths: camera rotation reveals the backs and undersides.
  class Mesh{
    constructor(){this.faces=[];}
    face(points,color,recipe){this.faces.push({points,color,recipe});}
    join(a,b,color){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        this.face([a[i],a[j],b[j],b[i]],color);
      }
    }
    box(x,y,z,w,d,h,color,top=color){
      const at=v=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+w*a/2,y+d*b/2,v]);
      const low=at(z),high=at(z+h);
      this.join(low,high,color);this.face(high,top);this.face(low.reverse(),color);
    }
    drum(x,y,z,rx,ry,h,color,top=color,n=12,ratio=1){
      const at=(k,v)=>ring(n).map(([u,w])=>[x+u*rx*k,y+w*ry*k,v]);
      const low=at(1,z),high=at(ratio,z+h);
      this.join(low,high,color);this.face(high,top);this.face(low.reverse(),color);
    }
    orb(x,y,z,rx,ry,rz,color,n=8,bands=4){
      let last;
      for(let i=0;i<=bands;i++){
        const a=(i/bands-.5)*Math.PI,r=Math.cos(a),h=z+rz*Math.sin(a);
        const row=ring(n).map(([u,v])=>[x+u*r*rx,y+v*r*ry,h]);
        if(last)this.join(last,row,color);
        last=row;
      }
    }
    rod(a,b,r,color,end=r,n=5){
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const l=Math.hypot(dx,dy),len=Math.hypot(l,dz);
      if(!len)return;
      const c=l?dx/l:1,s=l?dy/l:0;
      const at=(p,k)=>ring(n).map(([u,v])=>[
        p[0]+k*(-s*u-c*v*dz/len),p[1]+k*(c*u-s*v*dz/len),p[2]+k*v*l/len]);
      const low=at(a,r),high=at(b,end);
      this.join(low,high,color);this.face(low.reverse(),color);
      if(end)this.face(high,color);
    }
    halo(x,y,z,r,t,color,tilt=0,n=18){
      const row=k=>ring(n).map(([u,v])=>[x+u*k,y+v*k,z+u*k*tilt]);
      this.join(row(r),row(r+t),color);
    }
    include(source,palette={}){
      for(const f of source.faces){
        this.face(f.points,palette[f.color]||f.color,f.recipe);
      }
    }
  }

  const ores=new WeakMap();
  function ore(node){
    if(ores.has(node))return ores.get(node);
    const m=new Mesh();
    for(const p of model(node)){
      const palette=colors[p.material];
      for(const indices of p.faces){
        const points=indices.map(i=>p.vertices[i]);
        const peak=indices.includes(p.vertices.length-1);
        const light=p.material==='petal'||p.material==='gold';
        const shade=light?5:peak?4:2;
        m.face(points,palette[shade]);
        m.faces.at(-1).palette=palette;
      }
    }
    const lod=m.distant=new Mesh();
    if(node.type==='biomass'){
      lod.rod([0,0,0],[0,0,47],5,'#65b355',2);
      for(const s of sides)lod.rod([0,0,9],[s*25,0,29],8,'#99d85c',0,4);
      lod.drum(0,0,47,12,12,7,'#ffcd72','#fffdae',5,.6);
    }else{
      const ore=node.type==='iron';
      lod.drum(0,0,0,30,21,14,'#40596a','#89a7a1',6,.9);
      for(const s of [-1,0,1])lod.rod([s*13,0,9],[s*22,0,(s?.73:1)*(ore?43:70)],ore?14:8,ore?'#32a89e':'#a6bfff',ore?9:0,5);
    }
    ores.set(node,m);return m;
  }
  const hulls=new Map();
  function ship(parts={},flight){
    const key=[parts.engine,parts.recycler,parts.scanner,parts.support].join('.');
    if(!hulls.has(key)){
      const m=new Mesh();
      for(const f of root.OrbitHull.buildHull(parts)){
        m.face(f.points.map(([x,y,z])=>[x*1.22,-y*1.22,26+z*1.22]),f.color);
      }
      for(const x of [-33,33])for(const y of [-17,30]){
        m.rod([x,y,18],[x*1.16,y,2],3.5,steel,2.5);
        m.box(x*1.16,y,0,14,12,4,ink,'#a6cac3');
      }
      hulls.set(key,m);
    }
    if(!flight)return hulls.get(key);
    const m=new Mesh();m.include(hulls.get(key));
    for(const x of [-35,35]){
      const size=flight.thrust;
      m.rod([x,27,18],[x,33,-55*size],9,'#44ccf6',0,8);
      m.rod([x,30,16],[x,36,-38*size],6,'#ecfff6',0,6);
    }
    return m;
  }

  function explorer(time,moving,action,tool,tier=0,body){
    const {rise=0,fall=0,dive=0,run=0,scan=0,build=0,land=0}=body||{};
    const m=new Mesh(),walk=body?.swing??(moving?Math.sin(time*12):0);
    const pose=Motion.toolPose(tool||'pickaxe',action?.motion||Motion.DEFAULTS[tool||'pickaxe'],action?1-action.life/action.duration:0);
    const z=Math.abs(walk)*(2+run)-pose.crouch-(body?.compress||0);
    const lean=pose.body*26+(body?.lean||0);
    const step=body?.step??(moving?Math.cos(time*12):0);
    for(const s of sides){
      const x=s*(8+land*2+fall*2),y=s*walk*(9+run*3)+s*(rise*9+fall*5)-rise*6;
      const lift=Math.max(0,s*step)*(5+run*3)+rise*(s>0?9:5)+fall*(s>0?3:1);
      const knee=[x,y*.5+5+4*land+5*rise,13+z*.5+lift*.45];
      m.rod([s*8,0,22+z],knee,6.1,steel,5.6);
      m.rod(knee,[x,y,6+lift],5.6,'#96b2bd',5);
      m.box(x,y+2,lift,12,17,8,ink,steel);
      m.box(x,y+7,lift+4,12,7,3,'#bed7d4');
      const reach=s<0?scan+build:0,spread=(rise*.48+fall)*(1-dive);
      const grip=tool&&s===1;
      const hand=[s*(21+spread*14+land*5-reach*9),
        (grip?12+pose.reach:3-y)+reach*23-dive*7,
        24+z+(grip?6:0)+spread*12+rise*(s<0?20:2)+reach*17+run*4];
      const elbow=[s*(21+spread*4),hand[1]*.48-4,30+z+spread*6+reach*3];
      m.rod([s*14,0,38+z],elbow,6,ice,5.2,7);
      m.rod(elbow,hand,5.2,ice,4.8,7);
      if(reach>.05)m.orb(hand[0],hand[1]+5,hand[2],3,3,3,scan?mint:orange);
      m.orb(s*17,0,36+z,6.5,7,6,orange);
      m.orb(...hand,5.2,5.5,5.5,steel);
      if(s===1&&tool){
        const a=pose.angle+.42,sn=Math.sin(a),cs=Math.cos(a);
        const point=(d,o=0)=>[hand[0]+d*.08,hand[1]+d*sn+o*cs,hand[2]+d*cs-o*sn];
        const blade=['#bfd8de','#ffd57d','#80ffff'][tier];
        m.rod(point(-11),point(28),2.2,ink);
        m.rod(point(4),point(26),1.6,orange);
        if(tool==='sword'){
          m.rod(point(7,-9),point(7,9),2.3,orange);
          m.rod(point(9),point(43),5,blade,0,4);
        }else if(tool==='axe'){
          m.rod(point(24,-3),point(24,14),6,blade,10,5);
        }else for(const side of sides)m.rod(point(28),point(22,side*15),4,blade,.6);
      }
    }
    m.box(0,-11,20+z,26,12,24,steel,'#8eb4b6');
    m.box(0,-17,23+z,17,3,17,ink);m.box(0,-19,29+z,10,2,4,mint);
    for(const s of sides){
      const jet=rise+dive;
      m.drum(s*9,-13,17+z,4,4,6,ink,steel,6);
      if(jet>.08){
        const length=jet*(17+3*Math.sin(time*38)),dir=dive?1:-1;
        const start=[s*9,-15,19+z];
        m.rod(start,[s*13,-24,start[2]+length*dir],4,'#44c9ff',0,6);
        m.rod(start,[s*11,-21,start[2]+length*.65*dir],2.8,mint,0,5);
      }
    }
    m.drum(0,0,16+z,15,11,24,ice,ice,10,.92);
    m.drum(0,0,20+z,15.4,11.5,5,steel);
    m.box(0,11,29+z,12,3,8,steel);m.box(0,13,31+z,6,1,3,mint);
    m.drum(0,0,38+z,15,14,5,ink);
    const h=56+z;
    m.orb(0,lean,h,21,19,21,ice,16,10);
    m.orb(0,lean+10,h,19.4,13,16,ink,14,8);
    m.orb(0,lean+12,h+1,17.6,12,14.2,'#146080',14,8);
    m.orb(-4,lean+19,h+7,8,3,4,'#3eb7c9');
    m.rod([-10,lean+20,h+8],[-3,lean+21,h+10],1.2,ice);
    for(const s of sides){
      m.orb(s*19,lean,h-1,4.3,7,9,steel);
      m.orb(s*22,lean,h-1,2.2,4.5,5.5,orange);
    }
    m.rod([-18,-6,h],[-24,-4,h+24],1.3,ink);
    m.orb(-24,-4,h+24,2.8,2.8,2.8,orange);
    return m;
  }

  function friend(n,time){
    const m=new Mesh(),id=n.species,d=SPECIES[id],t=time+(n.phase||0);
    const {color,dark}=d,wave=Math.sin(t*3),flap=Math.sin(t*5);
    const flying=root.OrbitPhysics.flying.has(id);
    const z=flying?28+wave*3:19+Math.abs(wave)*1.8;
    const w=id==='mistmoth'?9:id==='dunecrab'?24:20;
    const r=id==='sailray'?9:id==='lavaback'?13:17;
    m.orb(0,0,z,w,16,r,color,10,6);
    if(!flying)for(const s of sides)m.orb(s*10,5,5,7,8,5,dark);
    // Eye and cheek geometry is fixed to the head, including in profile.
    for(const s of sides){
      const x=s*w*.39;
      m.orb(x,14.6,z+2,2.6,2.5,3.8,ink,6);
      m.orb(x-.4,16.5,z+3,1,1,1,ice,5,3);
      m.orb(s*w*.63,12,z-2,2.8,1.9,1.5,'#ffad84',5,3);
    }
    switch(id){
      case 'mossling':{
        const tip=[wave*3,0,z+31];
        m.rod([0,0,z+10],tip,2,dark);
        for(const s of sides){
          m.rod([s*13,1,z+6],[s*23,1,z+22],8,'#78bd66',0);
          const center=[tip[0]+s*12,1,tip[2]+s*2+4];
          m.rod(tip,center,1,'#80ce56',6,4);
          m.rod(center,[tip[0]+s*24,1,tip[2]+s*2+9],6,'#b2fa62',0,4);
        }
        break;
      }
      case 'mistmoth':{
        const shape=root.OrbitMistmoth.project(n,MODEL,time);
        for(const wing of shape.wings){
          m.face(wing.points,wing.front?'#87ead6':'#9bb6fa');
          m.rod(wing.base,wing.tip,1.4,ice,.7);
          m.orb(...wing.spot,4,3,2.4,'#fff4a4',6);
        }
        for(const a of shape.antennae){m.rod(a.base,a.tip,1.3,dark);m.orb(...a.tip,2,2,2,orange);}
        break;
      }
      case 'lumi':
        m.halo(0,0,z+21,12,3,mint,.22);
        for(const s of sides)m.orb(s*19,-5,z+5,8,5,12,ice);
        break;
      case 'leafspine':
        for(let j=0;j<9;j++){
          const a=j*TAU/9,x=Math.cos(a),y=Math.sin(a);
          m.rod([11*x,8*y-5,z+8],[28*x,21*y-8,z+23+4*(j%2)],8,j%2?'#75b842':dark,0,4);
        }
        m.orb(0,-3,z+21,6,6,8,'#79faff');break;
      case 'dunecrab':
        for(const s of sides){
          for(const y of [-13,0,13])m.rod([s*16,y*.6,z],[s*32,y,3],4,dark,1.5);
          m.rod([s*18,10,z],[s*29,20,z+5],4,dark);
          m.orb(s*29,20,z+9,8,7,9,'#fc8956');
          m.rod([s*25,20,z+12],[s*19,20,z+21],4,orange,0);
        }
        break;
      case 'sunwhorl':
      case 'cinderwisp':
        for(const s of sides)m.halo(0,0,z,26+s*4,2.6,id==='sunwhorl'?'#ffe382':'#ff9251',s*.42);
        for(let j=0;j<5;j++){
          const a=t+j*TAU/5;
          m.orb(Math.cos(a)*29,Math.sin(a)*24,z+12*Math.cos(a),3,3,4,'#ffe8a5',5,3);
        }
        if(id==='cinderwisp')m.rod([0,-3,z+10],[wave*6,-10,z+33],9,'#ff7944',0);
        break;
      case 'sailray':
        for(const s of sides)m.rod([s*9,0,z],[s*49,-13,z+flap*13],12,dark,0,4);
        m.rod([0,-10,z],[wave*7,-55,z+6],4,orange,.6);
        m.halo(wave*7,-55,z+6,6,2,ice);break;
      case 'snowpuff':
        for(const s of sides){
          m.orb(s*11,0,z+17,7,7,14,ice);
          m.orb(s*11,5,z+20,3,3,8,'#ffa8bd');
          m.orb(s*17,2,z-1,8,10,11,ice);
        }
        break;
      case 'aurorayne':
        for(const s of sides){
          m.rod([s*9,-3,z+10],[s*17,-6,z+40],5,'#74e5fc',0);
          m.rod([s*13,-5,z+22],[s*29,-3,z+33],4,'#caa6ff',0);
          m.rod([s*12,0,z+5],[s*28,0,z+15],7,dark,0);
        }
        break;
      case 'floefin':
        m.orb(0,10,z-4,14,9,12,ice);
        m.rod([0,15,z+1],[0,26,z],4,orange,0,4);
        for(const s of sides)m.rod([s*16,0,z+8],[s*29,-3,z-9],7,dark,2);
        break;
      case 'emberling':
        for(const s of [-1,0,1])m.rod([s*9,-3,z+6],[s*15+wave*4,-6,z+35-12*Math.abs(s)],9,s?'#fc7848':'#ffe160',0);
        break;
      case 'lavaback':
        m.drum(0,-6,z+4,25,20,18,dark,'#ff6537',8,.56);
        m.drum(0,-6,z+22,8,7,4+wave*2,'#ffbb32','#ffe9a0');
        for(const s of sides)m.orb(s*17,-11,7,7,8,7,dark);
        break;
      case 'prismite':
        for(const s of [-1,0,1])m.rod([s*9,0,z+8],[s*22,0,z+35-8*Math.abs(s)],9,s?dark:'#92ecff',0,5);
        m.halo(0,0,z-5,22,3,'#f6dbff');break;
      case 'veilfox':
        for(const s of sides)m.rod([s*10,0,z+7],[s*16,0,z+27],9,dark,0,4);
        for(const s of [-1,0,1])m.rod([0,-12,z],[s*28+wave*5,-31,z+20],5,s?'#b596fa':ice,10);
        break;
      case 'bellnova':
        m.drum(0,0,z-4,24,20,5,dark,'#ffc9ff',12,.9);
        for(let j=0;j<6;j++){
          const a=j*TAU/6,x=Math.cos(a)*17,y=Math.sin(a)*14;
          m.rod([x,y,z-4],[x+4*flap,y,4+4*Math.cos(t+a)],2.2,'#92eeff',1.2);
        }
        break;
    }
    if(d.home)for(let j=0;j<3;j++){
      const a=t*.7+TAU*j/3;
      m.orb(Math.cos(a)*38,Math.sin(a)*38,z+8*Math.sin(a),3,3,6,'#fff7ab',4,2);
    }
    return m;
  }

  function installation(b,readout,clock){
    const m=new Mesh();
    if(b.type==='workbench')m.include(root.OrbitWorkbench.project(b,MODEL));
    if(b.type==='habitat'){
      m.include(root.OrbitHabitat.project(b,MODEL));
      const theme=b.exhibit===STAR_GARDEN.id?STAR_GARDEN:PLANETS.find(p=>p.id===b.exhibit);
      if(theme){
        m.drum(0,0,61,11,11,5,ink,theme.light);
        m.orb(0,0,103,29,29,29,theme.color,16,9);
        m.halo(0,0,103,34,4,theme.accent,.32,30);
        for(let i=0;i<theme.species.length;i++){
          const a=clock*.65+i*TAU/theme.species.length;
          m.orb(Math.cos(a)*38,Math.sin(a)*38,103+12*Math.cos(a),5,5,5,SPECIES[theme.species[i]].color);
        }
      }else{
        m.drum(0,0,61,6,6,6,steel);
        m.rod([0,0,65],[0,0,85],2,ice);
        m.orb(0,0,85,4,4,4,'#c8ff77');
      }
      if(b.production){
        const job=productionStatus(b,clock);
        m.box(-45,25,1,34,24,26,steel,job.ready?'#ffde7a':ice);
        m.box(-45,37,6,28,2,6,ink);
        m.box(-59+14*job.progress,38,6,28*job.progress,2,6,mint);
        // A roof beacon is readable from every yaw, above the exhibit if present.
        const h=theme?151:105,lit=Math.floor(job.progress*8);
        for(let i=0;i<8;i++){
          const a=i*TAU/8,color=job.ready?'#ffde7a':i<lit?mint:steel;
          m.box(Math.cos(a)*20,Math.sin(a)*20,h,8,8,5,color);
        }
        // The ring describes progress; the resource silhouette describes the batch.
        const z=h+8+(job.ready?3*Math.sin(clock*2):0);
        m.box(0,0,z,24,24,7,job.ready?orange:steel,job.ready?'#fff4a0':ice);
        if(job.resource==='iron'){
          m.drum(-7,0,z+7,9,10,13,'#317c81','#8ce8e0',5,.7);
          m.drum(8,3,z+7,8,8,10,'#38616b','#6cd2c9',5,.65);
        }else if(job.resource==='biomass'){
          m.rod([0,0,z+7],[0,0,z+32],2.4,'#69b551',1.5);
          for(const a of [0,TAU/3,TAU*2/3]){
            m.rod([0,0,z+14],[Math.cos(a)*14,Math.sin(a)*14,z+25],5,'#a5eb60',0,4);
          }
          m.drum(0,0,z+30,5,5,5,'#ffcd72','#fffdae',5,.5);
        }else if(job.resource==='crystal'){
          m.drum(0,0,z+7,8,8,17,'#8c9fe5','#c8dcff',5);
          m.drum(0,0,z+24,8,8,11,'#bccbff','#e7f5ff',5,0);
        }
      }
    }
    if(b.type==='solar'){
      const a=root.OrbitSolarPanel.project(b,MODEL);m.include(a,{'#a7f7ff40':'#6fabd3'});
      a.bars.forEach((v,i)=>m.face(v,readout==null?ink:i<Math.floor(readout/20)?'#abffb3':i===Math.floor(readout/20)?orange:ink));
    }
    if(b.type==='beacon'){
      const a=root.OrbitBeacon.project(b,MODEL);m.include(a);
      a.lamps.forEach((v,i)=>m.face(v,i<readout?'#c4ffa3':ink));
      m.halo(0,0,55,24+3*Math.sin(clock*2),2,mint);
    }
    return m;
  }
  function relic(n,planet,action,t){
    const m=new Mesh(),active=action==='signal',done=action==='read';
    m.include(root.OrbitRelic.project(n,MODEL),{
      light:done?mint:active?'#ffcf6a':planet.light,color:done?'#63a8b2':active?orange:planet.color,
      dark:planet.dark,highlight:ice
    });
    if(active)m.halo(0,0,52,26+3*Math.sin(t*2),3,'#ffd879',.24);
    if(done){m.rod([-7,15,52],[0,15,46],2,ice);m.rod([0,15,46],[8,15,59],2,ice);}
    return m;
  }
  function guide(n,t){
    const m=new Mesh(),shape=root.OrbitLumi.project(n,MODEL,t);
    m.include(shape,{armor:ice,glass:'#154259','#70cec94a':'#287082'});
    m.rod(shape.smile[0],shape.smile[1],.9,mint);m.rod(shape.smile[1],shape.smile[2],.9,mint);
    m.orb(...shape.tip,4.8,4.8,4.8,orange);
    m.rod(shape.jet,[0,0,0],4,mint,0);
    return m;
  }
  function probe(quest,t){
    const m=new Mesh(),shape=root.OrbitProbe.project(quest,MODEL);
    m.include(shape);m.orb(...shape.tip,5,5,5,shape.lamp);
    if(shape.pose.online)m.halo(...shape.tip,13+5*Math.sin(t*2),1.6,'#beffa6');
    if(shape.pose.sparks)for(let j=0;j<5;j++){
      const a=j*1.23+t*4;
      m.rod(shape.fault,[-22+Math.sin(a)*25,28,46+Math.cos(a)*21],1,orange,0);
    }
    if(quest.stage==='repairing')for(const s of sides){
      const a=[s*49,38,45],b=[s*24,29,55+8*Math.sin(12*shape.pose.progress)];
      m.rod([s*77,36,0],a,5,steel);m.rod(a,b,4,ice);
      m.orb(...b,5,5,5,mint);
    }
    return m;
  }
  function drone(count){
    const m=new Mesh();
    m.orb(0,0,0,12,10,11,ice);
    m.box(0,9,-5,16,4,10,ink);
    for(const s of sides){
      m.box(s*4,11,-1,2,2,5,mint);m.rod([s*7,0,0],[s*23,-5,6],6,steel,1);
    }
    for(let j=0;j<count;j++)m.orb((j-1.5)*5,-4,11,2,2,2,orange);
    return m;
  }
  root.OrbitSurfaceModels={Mesh,ore,ship,explorer,friend,installation,guide,probe,relic,drone};
  if(typeof module!=='undefined')module.exports=root.OrbitSurfaceModels;
})(typeof globalThis!=='undefined'?globalThis:this);
