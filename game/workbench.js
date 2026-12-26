(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();
  function project(b,camera=b){
    const {dx,dy}=camera===b?{dx:0,dy:0}:view(b,camera),last=cache.get(b);
    if(last&&last.dx===dx&&last.dy===dy)return last;
    const {point,faces,face}=mesh(dx,dy),seam='#193849';
    // The camera always looks from above and south. The visible end
    // of each solid switches sides as the camera passes the bench.
    function block(x,y,z,w,d,h,front,top,side){
      const ring=height=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(([u,v])=>point(u,v,height));
      const low=ring(z),high=ring(z+h);
      for(let i=1;i<4;i++){
        const j=(i+1)%4;
        face([low[i],low[j],high[j],high[i]],i===2?front:side,seam);
      }
      face(high,top,seam);
    }
    const strip=(x,y,z,w,d,fill)=>face([point(x,y,z),point(x+w,y,z),point(x+w,y+d,z),point(x,y+d,z)],fill);
    const steel=['#709895','#c7ddd0','#375863'];
    block(-43,7,5,86,5,5,...steel);
    for(const x of [-47,36]){
      block(x,-14,0,11,34,20,...steel);
      block(x-2,13,0,15,10,5,'#294c5a','#699193',seam);
    }
    block(-57,-20,19,114,40,8,'#a56343','#e8ba80','#905538');
    strip(-56,17,27,112,2,'#ffe5ac');
    strip(-55,-9,27,110,6,'#9c6742');
    strip(-51,0,27,18,13,'#895439');
    for(const y of [2,6,10])strip(-48,y,27,12,1.5,'#eabd86');
    block(-27,-4,27,54,19,1,'#477873','#347475','#295761');
    for(let x=-20;x<=20;x+=5)strip(x,10+(x%10?2:0),28,1.5,x%10?2:4,'#91dad1');
    const rackStart=faces.length;
    block(-52,-18,27,104,9,47,'#305767','#719b98','#274458');
    strip(-51,-12,74,102,2,'#c0dfc8');
    strip(-27,-17,74,54,4,'#214751');
    strip(-22,-16,74,44,2,'#baffdb');
    for(const x of [-48,-42,39,45])strip(x,-17,74,3,5,'#345964');
    // Each recessed plate is one convex touch target. Project the tool
    // silhouettes in the same vertical plane, including the grips and bevels.
    for(const [x,id,fill,edge] of [[-34,'pickaxe','#163e4a','#7ce3da'],[0,'axe','#244947','#c4ee9a'],[34,'sword','#303d62','#bdbbff']]){
      const plate=(u,z)=>point(x+u,-9,z);
      const points=[plate(-16,72),plate(16,72),plate(16,29),plate(-16,29)];
      face(points,fill,edge,id);
      const detail=(color,...corners)=>face(corners.map(([u,z])=>plate(u,z)),color,null,id);
      const grip=id==='axe'?-5:0;
      detail('#efb168',[grip-2,61],[grip+2,61],[grip+2,34],[grip-2,34]);
      detail('#aa6747',[grip,61],[grip+2,61],[grip+2,34],[grip,34]);
      if(id==='pickaxe'){
        detail('#dbf9ea',[-8,64],[0,67],[0,61],[-7,59]);
        detail('#c2ede5',[0,67],[8,64],[7,59],[0,61]);
        detail(edge,[-8,64],[-7,59],[-14,53]);
        detail(edge,[8,64],[14,53],[7,59]);
        detail('#fada8b',[-2,65],[2,65],[2,59],[-2,59]);
      }else if(id==='axe'){
        detail('#effadb',[-10,63],[7,67],[12,58],[9,49],[-10,55]);
        detail(edge,[7,67],[12,58],[9,49],[5,54]);
        detail('#df9f56',[-7,63],[-3,63],[-3,56],[-7,56]);
      }else{
        detail('#ecf8ff',[0,69],[4,61],[3,43],[-3,43],[-4,61]);
        detail(edge,[0,69],[4,61],[3,43],[0,43]);
        detail('#ffda89',[-9,46],[9,46],[7,42],[-7,42]);
      }
    }
    const rackEnd=faces.length;
    block(29,-2,27,18,16,5,...steel);
    for(const y of [-2,9])block(28,y,32,20,5,5,...steel);
    const [labelX,top]=point(0,-18,74);
    const shape={dx,dy,faces,rackStart,rackEnd,labelX,top};
    cache.set(b,shape);
    return shape;
  }
  function pick(b,camera,p){
    const x=p.x-b.x,y=p.y-b.y;
    if(Math.abs(x)>96||y< -115||y>24)return null;
    const {faces}=project(b,camera);
    for(let i=faces.length-1;i>=0;i--){
      const f=faces[i];
      if(contains(f.points,x,y))return {entity:b,recipe:f.recipe};
    }
    return null;
  }
  root.OrbitWorkbench={project,pick};
  if(typeof module!=='undefined')module.exports=root.OrbitWorkbench;
})(typeof globalThis!=='undefined'?globalThis:this);
