(function(root){
  'use strict';
  const {clamp,rand,WORLD_LIMIT}=root.OrbitCore;
  const {Terrain,STEP,FAR,TAU,shade,rgb,pack}=root.OrbitSurfaceMath;
  const {Mesh}=root.OrbitSurfaceModels;
  const climates={
    verdant:['#153655','#4c9fc0','#a4dec8','#73b968','#306f5b'],
    solara:['#382955','#ed9267','#ffe2a2','#edbd74','#a55840'],
    nix:['#192346','#5093bc','#c4edff','#cbf8fc','#5384a9'],
    ember:['#241732','#9d4856','#ffac78','#ff7341','#412c43'],
    prisma:['#24184e','#9066cc','#efbdfa','#eab6ff','#67469f']
  };
  const academy=['#040d24','#132a50','#385574','#9ff6fe','#2b5972'];
  const rooms=[
    [-705,-35,465,345,'01  루미의 접수대','#87eee2',0],
    [215,-170,500,475,'02  자원 실습실','#83d7f2',1],
    [215,350,500,290,'03  건설 실습실','#f5c87a',3],
    [-700,370,410,280,'04  생태 실습실','#bae589',4],
    [-200,-225,365,430,'05  비행 격납고','#a1bdfc',5]
  ];

  function pad(planet){
    const m=new Mesh();
    m.drum(0,0,-8,116,116,8,'#183047','#29475a',32);
    m.halo(0,0,.1,112,3,'#a2d3cc',0,32);
    m.halo(0,0,.2,90,2,planet.accent,0,32);
    m.halo(0,0,.3,73,14,'#385e71',0,32);
    for(let j=0;j<20;j++){
      const a=j*TAU/20;
      const p=(r,t)=>[Math.cos(t)*r,Math.sin(t)*r,.4];
      m.face([p(96,a),p(109,a),p(109,a+.28),p(96,a+.28)],j%5?'#638f94':'#ffb356');
      if(j%5===0)m.drum(104*Math.cos(a),104*Math.sin(a),0,4,4,2,'#226581','#dcfff9',6);
    }
    return m;
  }
  function station(stage){
    const m=new Mesh();
    m.box(10,180,-35,1570,1050,34,'#496576','#193146');
    for(let x=-730;x<=750;x+=60)m.box(x,180,-1,1.4,1000,.2,'#2a4356');
    for(let y=-300;y<=655;y+=60)m.box(10,y,-1,1510,1.4,.2,'#2a4356');
    function outline(x,y,w,d,color){
      for(const side of [-1,1]){
        m.box(x+w/2,y+(side+1)*d/2,-1,w,5,2,color);
        m.box(x+(side+1)*w/2,y+d/2,-1,5,d,2,color);
      }
    }
    for(const [x,y,w,d,,color,step] of rooms){
      const on=step===stage||(stage===2&&step===1)||(stage===6&&step===5);
      m.box(x+w/2,y+d/2,-1,w,d,1,on?'#25465b':'#20394b');
      outline(x,y,w,d,on?color:'#496276');
      for(const u of [x,x+w]){
        m.drum(u,y,0,12,12,32,'#4a667c',color,6);
        m.drum(u,y,32,7,7,on?20:5,color,color,6);
      }
      for(let i=1;i<=3;i++)m.box(x+20*i,y+20,.1,10,19,.5,color);
    }
    outline(270,410,370,175,'#ffd383');
    // A lit path from the arrival circle to the guide doesn't depend on
    // which way the camera is facing. Keep all raised props off that path.
    m.halo(-610,140,.65,44,4,'#5fabc4',0,28);
    m.halo(-610,140,.7,51,2,'#a0e7dc',0,28);
    for(let x=-537;x< -386;x+=30){
      for(const side of [-1,1]){
        m.face([[x-6,140+side*11,.8],[x+1,140+side*11,.8],[x+11,140,.8],[x+4,140,.8]],
          stage===0?'#98f8d7':'#477489');
      }
    }
    for(const [x,y] of [[-459,12],[486,-123],[-564,400]]){
      m.box(x,y,0,108,32,18,'#416680','#8eafb8');
      m.box(x,y,18,96,26,5,'#18364e');
      for(const dx of [-32,31]){
        m.box(x+dx,y-2,23,6,6,8,'#608598');
        m.box(x+dx,y-2,31,39,6,23,'#254255','#8ec3c9');
        for(const [v,l] of [[46,27],[39,18]])m.box(x+dx-12+l/2,y+1,v,l,1,3,v===46?'#86ffea':'#ffa654');
      }
    }
    for(const x of [-650,-342]){
      m.drum(x,587,0,23,21,22,'#608b95','#22374a');
      for(const s of [-1,0,1])m.rod([x,587,20],[x+24*s,588,s?46:60],9,'#91d073',0,5);
    }
    for(let x=-720;x<=760;x+=80)for(const y of [-325,682]){
      m.box(x,y,-2,78,19,19,'#345971','#8ba7b3');
      m.box(x,y,17,36,6,3,'#89e2ff');
      if(x%240===0)m.drum(x,y,16,11,11,38,'#607a94','#c8f7fa',6);
    }
    for(let y=-290;y<680;y+=75)for(const x of [-750,770]){
      m.box(x,y,-2,18,73,18,'#38576f','#7390a7');m.box(x,y,16,4,35,2,'#8feaf0');
    }
    for(const x of [-95,-56,-17,22,61,100,139]){
      for(const y of [248,280,312])m.box(x,y,0,20,4,1,'#85b7c4');
    }
    return m;
  }

  function landmark(p,size,seed){
    const m=new Mesh(),[, , ,tip,bark]=climates[p.id];
    const h=size*(60+seed*44);
    if(p.id==='verdant'){
      m.drum(0,0,-6,8,8,h*.8,'#674d49',bark,6,.52);
      for(const s of [-1,1]){
        m.rod([0,0,h*.33],[s*18,s*6,h*.67],5,'#775445',2);
        m.orb(s*17,s*8,h*(s===1?.59:.76),24*size,22*size,h*.26,s===1?'#418963':'#61a756',6,3);
      }
      m.orb(0,0,h*.9,29*size,23*size,h*.34,tip,7,4);
      m.orb(4,-4,h,14*size,16*size,h*.24,'#95ce5e',6,3);
    }else if(p.id==='solara'){
      for(const s of [0,1]){
        const w=(s?20:30)*size,x=s*31,z=s?h*.55:h;
        m.drum(x,0,-6,w,w*.8,z,bark,'#e99960',6,.72);
        m.drum(x,0,z*.52,w*.93,w*.76,z*.09,'#f3ba73',tip,6,.9);
        m.drum(x,0,z-6,w*.87,w*.65,10,'#cd7f4d',tip,6,1.1);
      }
    }else if(p.id==='ember'){
      for(const s of [-1,0,1]){
        const z=s?h*.45:h;
        m.drum(s*17,0,-6,17,18,z,bark,'#694454',6,.84);
        m.drum(s*17,0,z-6,12,12,3,tip,'#ffb34e',6);
        m.drum(s*17,0,z-3,13,13,8,bark,'#513647',6,.9);
      }
    }else{
      for(const s of [0,1,-1])m.rod([s*13,0,-5],[s*40,seed*17,s?h*.72:h],21*size,s?bark:tip,0,p.id==='nix'?4:6);
    }
    const lod=m.distant=new Mesh();
    if(p.id==='verdant'){
      lod.drum(0,0,-5,6,6,h*.68,'#674d49',bark,4);
      lod.orb(0,0,h*.76,31*size,28*size,h*.42,tip,5,3);
    }else lod.drum(0,0,-5,29,26,h,bark,tip,6,p.id==='solara'?.72:p.id==='ember'?.52:.02);
    return m;
  }

  class World extends Terrain{
    constructor(p,training){
      super(p,training);
      this.climate=training?academy:climates[p.id];
      this.pad=pad(p);
      if(training)return;
      const random=rand(p.seed+57);
      this.spires=Array.from({length:9},(_,i)=>landmark(p,.68+i*.105,random()));
      this.cells=new Map();
      // Distant mountain chains encircle the playable area. They share the
      // camera and depth buffer but cannot become movement or tap targets.
      this.range=new Mesh();
      for(const radius of [4500,3140]){
        const count=radius===4500?48:40;
        const ridge=Array.from({length:count},(_,i)=>{
          const a=i*TAU/count,r=radius+random()*360;
          const high=radius===4500?160+random()*265:45+random()*190;
          return [Math.cos(a)*r,Math.sin(a)*r,high];
        });
        const foot=([x,y])=>[x*.92,y*.92,-310];
        for(let i=0;i<count;i++){
          const a=ridge[i],b=ridge[(i+1)%count];
          this.range.face([foot(a),foot(b),a],p.dark);
          this.range.face([foot(b),b,a],radius>4000?p.light:p.color);
        }
      }
    }
    sky(frame,cam,yaw){
      const {width:w,height:h,pixels}=frame;
      const [dark,mid,light]=this.climate,top=rgb(dark),sky=rgb(mid),fog=rgb(light);
      const horizon=cam.horizon*frame.sy;
      const base=this.training?h:Math.max(1,horizon+h*.17);
      for(let j=0;j<h;j++){
        const k=Math.min(1,j/base),l=k<.48?top:sky,r=k<.48?sky:fog;
        const a=k<.48?k/.48:(k-.48)/.52;
        pixels.fill(pack(l[0]+(r[0]-l[0])*a,l[1]+(r[1]-l[1])*a,l[2]+(r[2]-l[2])*a),j*w,(j+1)*w);
      }
      if(horizon< -h*.3&&!this.training)return;
      const random=rand(this.planet.seed),span=TAU*frame.fx;
      const wrap=x=>((x-yaw*frame.fx+150)%span+span)%span-150;
      for(let j=0;j<460;j++){
        const x=Math.floor(wrap(random()*span)),y=Math.floor(random()*base);
        if(x>=0&&x<w&&y<h)pixels[y*w+x]=j%9?pack(170,209,228):pack(255,251,193);
      }
      // A lit globe and its inclined ring. Draw the near arc across the globe.
      const x=wrap(.73*w),y=this.training?h*.18:horizon-h*.032,r=Math.min(w*.108,h*.065);
      if(x< -r*2||x>w+r*2)return;
      const sun=rgb(this.planet.light);
      for(let j=Math.max(0,Math.floor(y-r));j<Math.min(h,y+r);j++){
        for(let i=Math.max(0,Math.floor(x-1.79*r));i<Math.min(w,x+1.79*r);i++){
          const u=(i-x)/r,v=(j-y)/r,q=u*u+v*v;
          const a=u*.955-v*.295,b=u*.295+v*.955,ring=a*a+32*b*b;
          if(ring<3&&ring>1.69&&(q>1||b>0)){
            if(ring<2.57||ring>2.73)pixels[j*w+i]=pack(241,241,215);
          }else if(q<=1){
            const z=Math.sqrt(1-q),k=.33+.63*Math.max(0,z*.74-u*.49-v*.48);
            const stripe=Math.sin(26*b+z*3)*6,edge=Math.pow(q,4)*35;
            pixels[j*w+i]=pack(Math.min(255,k*sun[0]+stripe+edge),Math.min(255,k*sun[1]+edge),
              Math.min(255,k*sun[2]+stripe+edge+22));
          }
        }
      }
    }
    cell(i,j){
      const key=i*1024+j;
      if(this.cells.has(key))return this.cells.get(key);
      const random=rand(this.planet.seed+key*1531),p=this.planet;
      const a=this.vertex(i,j),b=this.vertex(i+1,j),d=this.vertex(i+1,j+1),e=this.vertex(i,j+1);
      const n=clamp(Math.round(2+(a[2]+d[2])/30+(random()-.5)*1.7),1,3);
      const cell={a,b,d,e,base:p.ground[n],shade:p.ground[n+(random()<.5?1:-1)]};
      const x=a[0]+STEP*(.23+.54*random()),y=a[1]+STEP*(.23+.54*random());
      const far=Math.hypot(x,y)>420;
      if(far&&random()<.18)cell.spire={x,y,mesh:this.spires[Math.floor(random()*this.spires.length)]};
      const detail=new Mesh();
      for(let k=0;k<6;k++){
        const u=a[0]+random()*STEP,v=a[1]+random()*STEP;
        if(Math.hypot(u,v)<125)continue;
        const z=this.height(u,v),l=2+random()*10;
        if(k<2){
          const tint=k?p.ground[0]:p.flora;
          if(p.id==='verdant'){
            for(const s of [-1,0,1]){
              const h=l*(s?1:1.6);
              detail.face([[u+s*2-2,v,z-1],[u+s*3+2,v,z-1],[u+s*7,v-2,z+h]],s?tint:p.accent);
            }
          }else detail.rod([u,v,z-2],[u+3,v+3,z+l],l*.65,tint,0,4);
        }else{
          const color=k===3&&p.id==='ember'?p.water:k%2?p.ground[4]:p.ground[0];
          detail.face([[u-l,v,z+.6],[u,v-2,z+.6],[u+l,v+2,z+.6]],color);
        }
      }
      cell.detail=detail;
      this.cells.set(key,cell);return cell;
    }
    drawGround(scene){
      const {cam,frame,game:g}=scene;
      if(this.training){
        if(this.stage!==g.trainingStep||!this.deck){
          this.stage=g.trainingStep;this.deck=station(this.stage);
        }
        scene.mesh(this.deck,0,0,0);scene.mesh(this.pad,0,0,.2);
        return;
      }
      scene.mesh(this.range,0,0,0,0,1,.77);
      const p=this.planet;
      const top=cam.range+FAR,x0=Math.floor(cam.x/STEP),y0=Math.floor(cam.y/STEP);
      const total=Math.ceil((FAR+cam.range)/STEP),flora=[];
      // Cull tile centres against a padded frustum before generating detail.
      for(let i=x0-total;i<=x0+total;i++)for(let j=y0-total;j<=y0+total;j++){
        const x=(i+.5)*STEP,y=(j+.5)*STEP;
        const dx=x-cam.x,dy=y-cam.y,south=-dx*cam.s+dy*cam.c;
        const u=dx*cam.c+dy*cam.s,v=south*cam.up+cam.z*cam.back;
        const d=cam.range-south*cam.back+cam.z*cam.up;
        if(d< -80||d>top||Math.abs(u)>d*cam.cx/cam.focal+135||
           v>d*(cam.height-cam.cy)/cam.focal+145||v< -d*cam.cy/cam.focal-145)continue;
        const cell=this.cell(i,j),haze=Math.min(.98,Math.max(0,(d-cam.range-150)/(FAR-200)));
        const a=cam.view(...cell.a),b=cam.view(...cell.b),c=cam.view(...cell.d),e=cam.view(...cell.e);
        const k=1+(cell.d[2]-cell.a[2])*.008;
        frame.poly([a,b,c],shade(cell.base,k,haze,frame.fog));
        frame.poly([a,c,e],shade(cell.shade,k,haze,frame.fog));
        if(d<cam.range+390)scene.mesh(cell.detail,0,0,0,0,1,haze);
        if(cell.spire&&d<cam.range+1400)flora.push(cell.spire);
      }
      scene.mesh(this.pad,0,0,.1);
      for(const item of flora){
        const {x,y,mesh}=item;
        if(Math.hypot(x-g.state.player.x,y-g.state.player.y)<90)continue;
        if(scene.occupied.some(n=>(x-n.x)**2+(y-n.y)**2<86*86))continue;
        const far=cam.project(x,y).scale<.59;
        if(!far)scene.shadow(x,y,31);
        scene.mesh(far?mesh.distant:mesh,x,y,this.height(x,y));
      }
      for(const sign of [-1,1])for(let j=-WORLD_LIMIT;j<WORLD_LIMIT;j+=60){
        for(const [x,y,dx,dy] of [[sign*WORLD_LIMIT,j,0,38],[j,sign*WORLD_LIMIT,38,0]]){
          if(!cam.project(x,y).visible)continue;
          scene.quad(x,y,dx||4,dy||4,p.light);
        }
      }
    }
  }
  root.OrbitSurfaceWorld={World,rooms};
  if(typeof module!=='undefined')module.exports=root.OrbitSurfaceWorld;
})(typeof globalThis!=='undefined'?globalThis:this);
