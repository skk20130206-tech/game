(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const ink='#17374a',ivory='#f3fff1',mint='#8dfff1';
  // Clockwise arcs around a rounded panel, starting at its top right.
  const corners=Array.from({length:16},(_,i)=>{
    const corner=Math.floor(i/4),a=(corner-1)*Math.PI/2+(i%4)*Math.PI/6;
    return [corner<2?1:-1,corner===0||corner===3?1:-1,Math.cos(a),-Math.sin(a)];
  });
  // The academy and field guide are never on screen together. Reuse the
  // displayed pose for picking even though the game returns fresh NPC objects.
  let last;
  function project(npc,camera=npc,time=0){
    const {dx,dy}=view(npc,camera);
    if(last&&last.dx===dx&&last.dy===dy&&last.time===time)return last;
    const {point,face,faces,block}=mesh(dx,dy);
    const lift=1.6*Math.sin(time*2.2);
    const at=(x,y,z)=>point(x,y,z+lift);
    const panel=(plane,w,h,r)=>corners.map(([sx,sz,u,v])=>
      plane(sx*(w-r)+u*r,sz*(h-r)+v*r));
    // Extrude the casing towards the viewer. The mesh culls hidden facets.
    function shell(back,front,paint){
      if(dx===null)face(back.slice().reverse(),'#799fa7');
      for(let i=0;i<back.length;i++){
        const j=(i+1)%back.length;
        face([back[i],back[j],front[j],front[i]],i<4?'#72a3aa':i<8?'#456779':i<12?'#bed5cc':ivory);
      }
      face(front,paint,ink);
    }
    function rod(x,z,u,v,width,color,y=0){
      const k=width*.5/Math.hypot(u-x,v-z),a=(v-z)*k,b=(x-u)*k;
      const points=[at(x-a,y,z-b),at(u-a,y,v-b),at(u+a,y,v+b),at(x+a,y,z+b)];
      face(points,color,ink);
    }
    // Hover jet, articulated arms and two-finger grippers.
    block(-9,-4,7+lift,18,8,7,ink,'#5a8997',ink);
    for(const side of [-1,1]){
      const x=side*27,z=side>0?33+5*Math.sin(time*3):14+2*Math.cos(time*3);
      rod(side*11,24,x,z,7,'#cfe4da');
      face(panel((u,v)=>at(x+u,2,z+v),4.5,4.5,4),'#41687a',ink);
      for(const d of [-1,1])rod(x,z+d*2,x+side*6,z+side*4+d*4,3,ivory,3);
    }
    const body=y=>panel((x,z)=>at(x,y,22+z),14,12,7);
    shell(body(-6),body(4),'armor');
    face(panel((x,z)=>at(x,5,21+z),7,6,3),ink);
    face([[0,5],[2,0],[0,-5],[-2,0]].map(([x,z])=>at(x,5,21+z)),mint);
    face([[-5,0],[0,2],[5,0],[0,-2]].map(([x,z])=>at(x,5,21+z)),ivory);
    face([at(-12,5,32),at(-6,5,30),at(-14,5,16),at(-19,5,18)],'#ea8a39',ink);
    block(-16,-6,29+lift,32,12,6,'#ffbd52','#ffe3a1','#c57837');

    // The visor tilts upward and turns slightly towards the camera.
    const sn=dx*.6,cs=Math.sqrt(1-sn*sn);
    const head=(x,y,z)=>at(x*cs-y*sn,y*cs+x*sn,z);
    const visor=(x,z,depth=4)=>head(x,depth-z*.2,48+z);
    for(const side of [-1,1]){
      face(panel((x,z)=>head(side*25+x,0,47+z),4,8,3),ink);
      face(panel((x,z)=>head(side*27+x,0,47+z),1.8,5,1.5),mint);
    }
    const helmet=y=>panel((x,z)=>visor(x,z,y),24,14,11);
    const crown=helmet(-5);
    shell(crown,helmet(3),'armor');
    rod(6,62,10,72,3,ivory);
    const tip=at(10,0,72);
    face(panel((x,z)=>at(10+x,0,72+z),4.5,4.5,4),'#ffbd52',ink);
    face(panel(visor,21,11,9),'glass',ink);
    face([visor(-19,4),visor(-13,10),visor(7,10),visor(-8,4)],'#70cec94a');
    const blink=Math.sin(time*1.72)>.985;
    for(const side of [-1,1]){
      face(panel((x,z)=>visor(side*10+x,z+1),2.8,blink?1:3.7,blink?0.8:2.6),mint);
      face(panel((x,z)=>visor(side*14+x,z-3),2,.8,.6),'#ffac83');
    }
    const smile=[visor(-3,-2),visor(0,-4),visor(3,-2)];
    const top=Math.min(tip[1]-6,...crown.map(p=>p[1]));
    last={dx,dy,time,faces,tip,jet:at(0,0,5),smile,screen:visor(0,0),top};
    return last;
  }
  function hit(npc,camera,time,p){
    const x=p.x-npc.x,y=p.y-npc.y;
    if(Math.abs(x)>65||y< -105||y>8)return false;
    return project(npc,camera,time).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitLumi={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitLumi;
})(typeof globalThis!=='undefined'?globalThis:this);
