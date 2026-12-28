(function(root){
  'use strict';
  const {PROBE,probePose}=root.OrbitCore||require('./core.js');
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  // There is one survey probe. Its quest state already determines the pose.
  let last;
  function project(quest,camera=PROBE){
    const {dx,dy}=view(PROBE,camera),{stage,age}=quest;
    if(last&&last.dx===dx&&last.dy===dy&&last.stage===stage&&last.age===age)return last;
    const pose=probePose(stage,age),{damage,online,tilt}=pose;
    const {point,faces,face,block}=mesh(dx,dy);
    const edge='#18374b',trim='#d6e7d6',teal='#539292',lamp=online?'#baffac':stage==='repairing'?'#79efff':'#ffad56';
    function walls(low,high,front,side){
      for(let i=0;i<low.length;i++){
        const j=(i+1)%low.length;
        face([low[i],low[j],high[j],high[i]],i<low.length/2?front:side,edge);
      }
    }
    // The detached left array lands flat beside the probe. Its cells and
    // picking surface stay on the same plane throughout the repair.
    function panel(side,fall){
      const cell=(u,v,h=0)=>point(side*(59+fall*7)+u,fall*30+v,
        38-33*fall-(.42-.36*fall)*v+h);
      const rect=(x,y,w,d,h)=>[cell(x,y,h),cell(x+w,y,h),cell(x+w,y+d,h),cell(x,y+d,h)];
      const top=rect(-19,-17,38,34,0);
      walls(rect(-19,-17,38,34,-3),top,'#456476',edge);
      face(top,'#97c9cf',edge);
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)
        face(rect(-17+i*11.7,-15+j*10.4,10.4,9),['#478aad','#316692','#23476a'][j]);
    }
    for(const x of [-32,32]){
      block(x-12,0,0,24,24,6,'#516d76',trim,edge);
      block(x-6,2,6,12,13,13,teal,'#799da3',edge);
    }
    panel(-1,damage);panel(1,0);
    block(-36,-13,11,72,29,6,edge,teal,edge);
    block(-40,-16,16,80,34,40,'#a5c3b8',trim,'#48737b');
    block(-34,-13,56,68,26,4,'#4d777a','#99b4aa','#365967');
    const front=(x,z)=>point(x,18,z);
    const strip=(x,z,w,h,color)=>face([front(x,z),front(x+w,z),front(x+w,z-h),front(x,z-h)],color);
    strip(-34,51,68,27,edge);
    strip(-30,48,41,21,online?'#246863':'#102939');
    strip(-30,21,60,3,'#ffa258');
    for(let i=0;i<3;i++)strip(17,47-i*8,12,4,online||i===0?lamp:'#536b79');
    // Rotate the whole receiver about its hinge, including its concave dish.
    const co=Math.cos(tilt),si=Math.sin(tilt);
    const mast=(x,y,h)=>point(x*co+h*si,y,60+h*co-x*si);
    const ring=(w,d,h,count=10)=>Array.from({length:count},(_,i)=>{
      const a=i*2*Math.PI/count;
      return mast(Math.cos(a)*w,Math.sin(a)*d,h);
    });
    walls(ring(6,6,0,6),ring(4,4,32,6),'#9ebfbd','#38546c');
    const rim=ring(26,17,46),inner=ring(23,14,46),hub=ring(6,5,38);
    walls(ring(7,6,30),rim,'#8fadae','#567989');
    face(rim,trim,edge);
    face(inner,'#275362',edge);
    walls(inner,hub,'#477681','#5e959a');
    face(hub,edge);
    walls(ring(2,2,38,4),ring(2,2,61,4),trim,edge);
    const tip=mast(0,0,62);
    if(dx===null)face([[0,-5],[5,0],[0,5],[-5,0]].map(([x,h])=>mast(x,0,62+h)),lamp,edge);
    else face([[0,-5],[5,0],[0,5],[-5,0]].map(([x,y])=>[tip[0]+x,tip[1]+y]),lamp,edge);
    const top=Math.min(tip[1]-5,...rim.map(p=>p[1]));
    last={dx,dy,stage,age,pose,faces,tip,top,lamp,screen:front(-10,37),fault:front(-22,46)};
    return last;
  }
  function hit(quest,camera,p){
    const x=p.x-PROBE.x,y=p.y-PROBE.y;
    if(Math.abs(x)>115||y< -190||y>50)return false;
    return project(quest,camera).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitProbe={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitProbe;
})(typeof globalThis!=='undefined'?globalThis:this);
