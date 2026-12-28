(function(root){
  'use strict';
  const Minerals=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();
  const crate={x:-47,y:14,halfWidth:19,halfHeight:17};
  const circle=Array.from({length:24},(_,i)=>[Math.cos(i*Math.PI/12),Math.sin(i*Math.PI/12)]);
  // Shared surface projection. The floor stays fixed at z=0.
  function mesh(dx,dy){
    const spatial=dx===Minerals.MODEL.dx;
    const point=(x,y,z)=>{
      if(spatial)return [x,y,z];
      const k=1/(1-z/820);
      return [(x+dx*z)*k,(y+z*(dy-.84))*k];
    };
    const faces=[];
    function face(points,color,edge,recipe){
      const [a,b,c]=points;
      if(!spatial&&(b[0]-a[0])*(c[1]-a[1])<=(c[0]-a[0])*(b[1]-a[1]))return;
      faces.push({points,color,edge,recipe});
    }
    // The camera always looks from above and south. The visible end
    // of each solid switches sides as the camera moves.
    const seam='#193849';
    function block(x,y,z,w,d,h,front,top,side){
      const ring=height=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([u,v])=>point(u,v,height));
      const low=ring(z),high=ring(z+h);
      if(spatial)face(low.slice().reverse(),side);
      for(let i=spatial?0:1;i<4;i++){
        const j=(i+1)%4;
        face([low[i],low[j],high[j],high[i]],i===2?front:side,seam);
      }
      face(high,top,seam);
    }
    // Scale the body to a unit sphere. Its visible rim is the circle of
    // tangencies from the camera, perpendicular to the viewing direction.
    function ellipsoid(z,rx,ry,rz){
      const cx=-dx*820/rx,cy=(.84-dy)*820/ry,cz=(820-z)/rz;
      const len=Math.hypot(cx,cy,cz),flat=Math.hypot(cx,cy);
      const u=cy/flat,v=cx/flat,r=Math.sqrt(1-1/(len*len));
      return circle.map(([cos,sin])=>point(
        rx*(cx/(len*len)+r*(u*cos+v*cz/len*sin)),
        ry*(cy/(len*len)+r*(-v*cos+u*cz/len*sin)),
        z+rz*(cz/(len*len)-r*flat/len*sin)
      ));
    }
    return {point,faces,face,block,ellipsoid};
  }
  function contains(points,x,y){
    return points.every(([u,v],i)=>{
      const [a,d]=points[(i+1)%points.length];
      return (a-u)*(y-v)>=(d-v)*(x-u)-.001;
    });
  }
  function project(b,camera=b){
    const {dx,dy}=camera===b?{dx:0,dy:0}:Minerals.view(b,camera);
    const old=cache.get(b);
    if(old&&old.dx===dx&&old.dy===dy&&old.lit===b.lit&&old.level===b.level)return old;
    const {point,faces,face}=mesh(dx,dy);
    const seam='#244857';
    function ring(w,d,cut,z){
      return [[cut-w,-d],[w-cut,-d],[w,cut-d],[w,d-cut],[w-cut,d],[cut-w,d],[-w,d-cut],[-w,cut-d]]
        .map(([x,y])=>point(x,y,z));
    }
    function walls(low,high,front,left,right,corner){
      for(let i=0;i<8;i++){
        const j=(i+1)%8;
        face([low[i],low[j],high[j],high[i]],i%2?corner:i===4?front:i===6?left:right,seam);
      }
    }
    const panel=(x,y,w,d,z,fill,edge)=>face([point(x,y,z),point(x+w,y,z),point(x+w,y+d,z),point(x,y+d,z)],fill,edge);
    const front=(x,z,w,h,fill,edge)=>face([point(x+w,25,z),point(x,25,z),point(x,25,z+h),point(x+w,25,z+h)],fill,edge);
    const base=ring(54,29,11,6);
    walls(ring(54,29,11,0),base,'#355766','#557377','#234156','#2b4951');
    face(base,'#92aea6',seam);
    panel(10,25,30,11,2,'#a0bbb5',seam);
    panel(11,25,28,7,5,'#d4dfc8',seam);
    // Faceted corner posts and recessed front panels.
    walls(ring(49,25,10,6),ring(49,25,10,50),'#dce4cd','#a9c7bc','#799b9d','#4f7779');
    front(-39,7,78,4,'#7a9b95');
    front(-35,17,39,23,'#234555',seam);
    for(const x of [-32,-15]){
      front(x,20,15,17,b.lit===false?'#396278':'#f6bc69');
      front(x,26,15,11,b.lit===false?'#507e8a':'#ffe8a2');
      front(x,34,15,2,b.lit===false?'#719698':'#fffae0');
    }
    front(11,6,26,35,'#203d50');
    front(14,6,20,32,'#456674');
    front(16,23,16,11,'#193349');
    front(18,29,12,3,'#77c6c2');
    front(29,14,3,5,'#faca75');
    const rim=ring(56,29,11,55),deck=ring(50,24,10,61);
    walls(ring(56,29,11,48),rim,'#375666','#51747c','#294a58','#203948');
    walls(rim,deck,'#87aa9d','#b6d7bc','#63948c','#accfb3');
    face(deck,'#52887f',seam);
    // Two arrays on the upper deck frame the central projector.
    for(const x of [-43,15]){
      panel(x,-15,28,30,61,'#254c62','#b6d3bd');
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){
        panel(x+2+j*13,-13+i*9,11,8,61,i===0?'#568aa5':i===1?'#406b88':'#335a76');
      }
    }
    panel(-9,-18,18,35,61,'#78a699');
    for(const x of [-36,23])front(x,42,13,2,b.level===2?'#ffd674':'#77deda');
    const shape={dx,dy,lit:b.lit,level:b.level,faces,port:point(0,0,61),mast:point(0,0,82),
      top:Math.min(...rim.concat(deck).map(p=>p[1]))};
    cache.set(b,shape);
    return shape;
  }
  function roofBounds(b,camera){
    if(b.type!=='habitat'||!b.exhibit)return null;
    const [x,y]=project(b,camera).port;
    return {left:b.x+x-57,right:b.x+x+57,top:b.y+y-93,bottom:b.y+y-8};
  }
  function hit(b,camera,p){
    const x=p.x-b.x,y=p.y-b.y;
    if(Math.abs(x)>100||y< -185||y>38)return false;
    if(b.production&&Math.abs(x-crate.x)<=crate.halfWidth&&Math.abs(y-crate.y)<=crate.halfHeight)return true;
    const {faces,mast}=project(b,camera),roof=roofBounds(b,camera);
    if(roof&&p.x>=roof.left&&p.x<=roof.right&&p.y>=roof.top&&p.y<=roof.bottom)return true;
    if(!b.exhibit&&Math.hypot(x-mast[0],y-mast[1])<=7)return true;
    return faces.some(({points})=>contains(points,x,y));
  }
  root.OrbitHabitat={project,hit,crate,roofBounds,mesh,contains};
  if(typeof module!=='undefined')module.exports=root.OrbitHabitat;
})(typeof globalThis!=='undefined'?globalThis:this);
