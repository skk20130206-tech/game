(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();

  // Ground coordinates stay fixed. Drawing and picking share the visible faces.
  function project(site,camera=site){
    const {dx,dy}=camera===site?{dx:0,dy:0}:view(site,camera),last=cache.get(site);
    if(last&&last.dx===dx&&last.dy===dy)return last;
    const {point,faces,face}=mesh(dx,dy);
    const edge='#12263d',stone='#334d68',shade='#1d364d';
    const rim=(w,d,h)=>[[-w+9,-d],[w-9,-d],[w,-d+7],[w,d-7],[w-9,d],[-w+9,d],[-w,d-7],[-w,-d+7]]
      .map(([x,y])=>point(x,y,h));
    function walls(a,b,front,side){
      for(let i=0;i<a.length;i++){
        const j=(i+1)%a.length;
        face([a[i],a[j],b[j],b[i]],i===a.length/2?front:side,edge);
      }
    }
    const base=rim(42,18,0),ledge=rim(42,18,8),deck=rim(38,15,13);
    walls(base,ledge,shade,edge);
    walls(ledge,deck,'color',stone);
    face(deck,stone,edge);
    face(rim(18,11,14),edge,'light');
    // Two broken obelisks frame the suspended record crystal.
    for(const side of [-1,1]){
      const section=(x,w,d,h)=>[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>point(side*x+u,v-3,h));
      const foot=section(25,10,10,13),neck=section(26,7,7,56),peak=point(side*32,-6,76);
      walls(foot,neck,stone,shade);
      for(let i=0;i<4;i++)face([neck[i],neck[(i+1)%4],peak],i===2?'color':'dark',edge);
      face([foot[2],foot[3],neck[2]],'dark');
      face([point(side*25+2,7,18),point(side*25-2,7,18),point(side*26-1,4,51),point(side*26+1,4,51)],'light');
    }
    const tip=point(0,1,80),tail=point(0,1,22);
    const belt=[[-17,1],[0,-12],[17,1],[0,14]].map(([x,y])=>point(x,y,52));
    for(let i=0;i<4;i++){
      const a=belt[i],b=belt[(i+1)%4];
      face([a,b,tip],i===3?'highlight':i===2?'light':'color',edge);
      face([b,a,tail],i===3?'color':'dark',edge);
    }
    const shape={dx,dy,faces,center:point(0,1,52),labelX:tip[0],top:Math.min(tip[1],point(0,-6,76)[1])};
    cache.set(site,shape);
    return shape;
  }

  function hit(site,camera,p){
    const x=p.x-site.x,y=p.y-site.y;
    if(Math.abs(x)>76||y< -103||y>18)return false;
    return project(site,camera).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitRelic={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitRelic;
})(typeof globalThis!=='undefined'?globalThis:this);
