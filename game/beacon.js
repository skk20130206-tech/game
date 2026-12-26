(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();
  function project(b,camera=b){
    const {dx,dy}=camera===b?{dx:0,dy:0}:view(b,camera),upgraded=b.level===2;
    const last=cache.get(b);
    if(last&&last.dx===dx&&last.dy===dy&&last.upgraded===upgraded)return last;
    const {point,faces,face}=mesh(dx,dy);
    const edge='#16374b',trim=upgraded?'#ffc46a':'#bce0cf';
    const ring=(w,d,z)=>[[-.6,-1],[.6,-1],[1,-.5],[1,.5],[.6,1],[-.6,1],[-1,.5],[-1,-.5]]
      .map(([x,y])=>point(w*x,d*y,z));
    function sides(low,high,lit,front,shade){
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face([low[i],low[j],high[j],high[i]],i>4?lit:i===4?front:shade,edge);
      }
    }
    // The feet never move. Three indicator windows sit on the front fascia.
    const plinth=ring(24,18,11),cap=ring(21,15,15);
    sides(ring(24,18,0),plinth,'#52747b','#25465a','#234358');
    sides(plinth,cap,'#cfe7cb',trim,'#5e888b');
    face(cap,'#92adaa',edge);
    const lamps=[-9,0,9].map(x=>[point(x-3,18,9),point(x+3,18,9),point(x+3,18,3),point(x-3,18,3)]);
    const mastStart=faces.length;
    sides(ring(12,9,15),ring(6,5,46),'#e6f0d8','#a3c7bc','#4e7d86');
    sides(ring(11,8,25),ring(10,8,30),trim,'#38767e','#305b6b');
    const rim=ring(22,13,53);
    sides(ring(9,7,43),ring(22,13,49),'#537d87','#295a70','#1b425b');
    sides(ring(22,13,49),rim,trim,trim,'#699295');
    face(rim,'#578d96',edge);
    face(ring(18,10,53),'#103c53','#83f6e4');
    const belt=ring(10,8,64),tip=point(0,0,78);
    sides(ring(4,4,53),belt,'#5cd9c6','#49adb5','#397da2');
    for(let i=0;i<8;i++)face([belt[i],belt[(i+1)%8],tip],i>4?'#efffe1':i===4?'#b1ffdc':'#77d5eb');
    const shape={dx,dy,upgraded,faces,lamps,mastStart,pulse:point(0,0,53),labelX:tip[0],top:tip[1]};
    cache.set(b,shape);
    return shape;
  }
  function hit(b,camera,p){
    const x=p.x-b.x,y=p.y-b.y;
    if(Math.abs(x)>52||y< -99||y>18)return false;
    return project(b,camera).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitBeacon={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitBeacon;
})(typeof globalThis!=='undefined'?globalThis:this);
