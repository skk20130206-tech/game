(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();
  // Convex outlines in each wing's own plane, measured from the hinge.
  const fore=[[0,1],[1,-4],[5,-10],[11,-15],[18,-18],[25,-19],[30,-18],[29,-12],[26,-6],[21,-2],[14,1],[6,2]];
  const hind=[[0,0],[6,-3],[16,-4],[23,-2],[24,1],[21,6],[15,10],[10,11],[5,10],[2,7]];

  function project(n,camera=n,time=0){
    const {dx,dy}=view(n,camera),t=time+(n.phase||0),old=cache.get(n);
    if(old&&old.dx===dx&&old.dy===dy&&old.t===t)return old;
    const {point,ellipsoid}=mesh(dx,dy);
    const height=24+1.6*Math.sin(t*2.6),pose=(x,y,z)=>point(x,y,height+z);
    const body=ellipsoid(height,9,8,17),wings=[],antennae=[];
    // Rotate around the fore-aft axis. The smaller hindwings trail the beat.
    for(const front of [false,true]){
      const angle=front ? .54+.44*Math.sin(t*6) : .28+.32*Math.sin(t*6-.45);
      const span=Math.cos(angle),rise=Math.sin(angle);
      for(const side of [-1,1]){
        const wing=(u,v)=>pose(side*(4+u*span),v+(front?-1:2),u*rise+(front?0:-2));
        const points=(front?fore:hind).map(([u,v])=>wing(u,v));
        if(side<0)points.reverse();
        const u=front?19:16,v=front?-11:6;
        wings.push({front,points,base:wing(0,0),tip:front?wing(30,-18):wing(23,1),
          vein:front?wing(12,-5):wing(12,4),spot:wing(u,v),axis:wing(u+1,v)});
      }
    }
    for(const side of [-1,1])antennae.push({base:pose(side*3,3,13),tip:pose(side*9,2,21)});
    // Reserve the peak of the upstroke, keeping the name still between beats.
    const [labelX,top]=point(0,-20,51);
    const shape={dx,dy,t,body,wings,antennae,pose,labelX,top};
    cache.set(n,shape);
    return shape;
  }
  function hit(n,camera,time,p){
    const x=p.x-n.x,y=p.y-n.y;
    if(Math.abs(x)>62||y< -85||y>15)return false;
    const {body,wings,antennae}=project(n,camera,time);
    return contains(body,x,y)||wings.some(w=>contains(w.points,x,y))||
      antennae.some(({tip})=>Math.hypot(x-tip[0],y-tip[1])<=2.5);
  }
  root.OrbitMistmoth={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitMistmoth;
})(typeof globalThis!=='undefined'?globalThis:this);
