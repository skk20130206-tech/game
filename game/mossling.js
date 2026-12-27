(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();
  const circle=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);

  function project(n,camera=n,time=0){
    const {dx,dy}=view(n,camera),old=cache.get(n);
    if(old&&old.dx===dx&&old.dy===dy&&old.time===time)return old;
    const {point,face,faces}=mesh(dx,dy);
    const t=time+(n.phase||0),bob=1.7*Math.abs(Math.sin(t*2.6)),sway=2.6*Math.sin(t*2.5);
    const pose=(x,y,h)=>point(x,y,h+bob);
    // Scale the body to a unit sphere. Its visible rim is the circle of
    // tangencies from the camera, perpendicular to the viewing direction.
    const cx=-dx*820/24,cy=(.84-dy)*820/16,cz=(820-20-bob)/19;
    const len=Math.hypot(cx,cy,cz),flat=Math.hypot(cx,cy);
    const u=cy/flat,v=cx/flat,r=Math.sqrt(1-1/(len*len));
    const rim=circle.map(([cos,sin])=>pose(
      24*(cx/(len*len)+r*(u*cos+v*cz/len*sin)),
      16*(cy/(len*len)+r*(-v*cos+u*cz/len*sin)),
      20+19*(cz/(len*len)-r*flat/len*sin)
    ));
    const sides=[-1,1];
    for(const side of sides){
      const ear=[pose(side*7,-2,29),pose(side*23,-1,42),pose(side*21,4,28),pose(side*14,5,22)];
      face(side===1?ear:ear.reverse(),'#7ac879','#427c58');
    }
    face(rim,'coat','#497960');
    for(const side of sides){
      face(circle.map(([x,y])=>pose(side*11+6.5*x,7+5*y,4)),'#76a474','#497960');
    }
    face([pose(-1.8,0,35),pose(sway-1.8,0,51),pose(sway+1.8,0,51),pose(1.8,0,35)],'#467959');
    // The two sides of each leaf meet along a raised vein.
    const leaves=sides.map(side=>{
      const leaf=(x,y,h)=>pose(sway+side*x,y,(side===1?50:45)+h);
      const base=leaf(0,0,0),tip=leaf(23,0,10);
      const upper=[base,leaf(4,-2,6),leaf(10,-4,10),leaf(17,-3,11),tip];
      const lower=[tip,leaf(18,2,3),leaf(12,3,0),leaf(5,2,-1),base];
      face(side===1?upper:upper.reverse(),side===1?'#bff272':'#94de63');
      face(side===1?lower:lower.reverse(),side===1?'#78bc55':'#53a260');
      return {base,tip,shine:leaf(10,-2,7),top:Math.min(...upper.map(p=>p[1]))};
    });
    const shape={dx,dy,time,faces,leaves,pose,t,center:pose(0,0,20),
      labelX:leaves[1].base[0],top:Math.min(leaves[0].top,leaves[1].top)};
    cache.set(n,shape);
    return shape;
  }
  function hit(n,camera,time,p){
    const x=p.x-n.x,y=p.y-n.y;
    if(Math.abs(x)>62||y< -90||y>16)return false;
    return project(n,camera,time).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitMossling={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitMossling;
})(typeof globalThis!=='undefined'?globalThis:this);
