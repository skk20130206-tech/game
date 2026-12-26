(function(root){
  'use strict';
  const {mesh,contains}=root.OrbitHabitat||require('./habitat.js');
  const {view}=root.OrbitMinerals||require('./minerals.js');
  const cache=new WeakMap();

  function project(b,camera=b){
    const {dx,dy}=camera===b?{dx:0,dy:0}:view(b,camera),upgraded=b.level===2;
    const last=cache.get(b);
    if(last&&last.dx===dx&&last.dy===dy&&last.upgraded===upgraded)return last;
    const {point,faces,face,block}=mesh(dx,dy);
    const frame=upgraded?'#ffce75':'#c3ded0',edge='#16374b';
    block(-31,9,5,62,6,5,'#4c7477','#80a39c','#345365');
    for(const x of [-29,20]){
      block(x-4,0,0,17,27,5,'#385365','#81a39b','#1c3949');
      block(x,4,5,9,11,24,'#799696',frame,'#365267');
    }
    // The indicator stays fixed on the front of the ground unit.
    block(-17,16,0,34,17,13,'#315767',frame,'#254559');
    const mark=(x,y)=>point(x,y,13);
    face([mark(0,19),mark(6,19),mark(1,26),mark(-6,26)],edge);
    face([mark(-1,24),mark(6,24),mark(-5,32)],edge);
    const bars=[];
    for(let x=-14;x<14;x+=6){
      bars.push([point(x,33,10),point(x+4,33,10),point(x+4,33,3),point(x,33,3)]);
    }
    // All cells and trim share a sloped plane. The lower rim is four
    // units beneath it, so the panel shows a different end as we pass.
    const glass=(u,v,dz=0)=>point(u,v,33-.65*v+dz);
    const pane=(x,y,w,d,dz=0)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]]
      .map(([u,v])=>glass(u,v,dz));
    const panelStart=faces.length,rim=pane(-54,-18,108,38),lower=pane(-54,-18,108,38,-4);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      face([lower[i],lower[j],rim[j],rim[i]],i===2?'#4b7882':'#33566a',edge);
    }
    face(rim,frame,edge);
    face(pane(-51,-16,102,34),'#142e4f');
    const blue=['#5b92bc','#376faa','#264a81'];
    for(let row=0;row<3;row++){
      for(let col=0;col<6;col++){
        const x=-50+col*16.8,y=-15+row*11;
        face(pane(x,y,15.4,9.6),blue[row]);
      }
    }
    const glint=8-dx*60;
    face([glass(glint,-16),glass(glint+13,-16),glass(glint-6,18),glass(glint-19,18)],'#a7f7ff40');
    face(pane(-1,-17,2,36),frame);
    const shape={dx,dy,upgraded,faces,bars,panelStart,top:rim[0][1],labelX:(rim[0][0]+rim[1][0])/2};
    cache.set(b,shape);
    return shape;
  }
  function hit(b,camera,p){
    const x=p.x-b.x,y=p.y-b.y;
    if(Math.abs(x)>80||y< -74||y>34)return false;
    return project(b,camera).faces.some(f=>contains(f.points,x,y));
  }
  root.OrbitSolarPanel={project,hit};
  if(typeof module!=='undefined')module.exports=root.OrbitSolarPanel;
})(typeof globalThis!=='undefined'?globalThis:this);
