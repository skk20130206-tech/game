(function(root){
  'use strict';
  const {clamp}=root.OrbitCore;
  // Ship-local axes: starboard, nose, dorsal. Each loft joins bevelled cross sections.
  function buildHull(parts){
    const faces=[];
    const plate=(points,color)=>faces.push({points,color});
    const ivory='#e8efdb',mint='#8ebeb5',metal='#567588',navy='#1c334e',gold='#ffac4f';
    function loft(x,rows){
      let last;
      for(const [y,w,h,z,color] of rows){
        const loop=[[-.62,1],[.62,1],[1,.38],[1,-.44],[.55,-1],[-.55,-1],[-1,-.44],[-1,.38]]
          .map(([a,b])=>[x+a*w,y,z+b*h]);
        if(last){
          for(let i=0;i<8;i++){
            const n=(i+1)%8;
            plate([last[i],last[n],loop[n],loop[i]],color);
          }
        }else plate([...loop].reverse(),color);
        last=loop;
      }
      plate(last,rows.at(-1)[4]);
    }
    // Swept delta wings, raised fins, nose strip and recessed engine bells.
    for(const side of [-1,1]){
      function panel(points,color){
        const v=points.map(([x,y,z])=>[x*side,y,z]);
        plate(v,color);plate([...v].reverse(),color);
      }
      panel([[10,22,1],[37,8,0],[65,-28,-3],[12,-21,0]],mint);
      panel([[15,15,2],[36,5,1],[58,-23,-1],[15,-18,1]],ivory);
      panel([[14,-19,.5],[63,-27,-2],[62,-28,-6],[12,-23,-4]],metal);
      panel([[40,-1,1],[46,-8,0],[28,-11,1],[26,-5,1]],gold);
      panel([[45,-23,0],[53,-16,0],[60,-29,14],[54,-30,15]],navy);
      panel([[53,-21,6],[59,-29,14],[55,-30,15],[50,-22,7]],gold);
      const x=side*30;
      loft(x,[[-39,8,8,0,navy],[-35,10,10,0,metal],[-29,11,11,0,navy],
        [-25,12,12,0,metal],[-20,12,12,0,ivory],[-13,12,12,0,gold],
        [11,11,11,0,ivory],[26,8,8,0,mint],[31,5,5,0,metal]]);
      loft(x,[[-40,5.9,5.9,0,'#84f9ff'],[-39.5,6.3,6.3,0,'#32cde9']]);
      panel([[28,7,11.6],[32,7,11.6],[32,-9,11.95],[28,-9,11.95]],metal);
      for(let i=0;i<(parts.engine||0);i++){
        const y=-23+3*i;
        panel([[24,y,12.5],[36,y,12.5],[36,y+1.6,12.5],[24,y+1.6,12.5]],'#9effff');
      }
      for(let i=0;i<(parts.recycler||0);i++){
        const x=39+4*i;
        panel([[x,-20,1],[x+2,-20,1],[x+1,-13,1],[x-1,-13,1]],'#297e76');
      }
    }
    loft(0,[[-30,15,9,0,navy],[-24,20,13,0,metal],[-15,22,14,0,mint],
      [13,21,13,1,ivory],[34,15,10,2,ivory],[48,8,6,1,mint],[54,6,4,1,ivory]]);
    loft(0,[[1,10,3,14,metal],[8,13,6,14,navy],[21,12,7,13,'#164366'],
      [32,8,4,12,'#288496'],[36,6,1,11,'#9cfff7']]);
    loft(0,[[-25,9,3,12,metal],[-20,11,3,14,ivory],[-4,11,3,14,ivory],[-1,9,2,14,mint]]);
    for(let j=0;j<4;j++){
      const y=-19+4*j;
      plate([[-7,y,17.25],[7,y,17.25],[7,y+2,17.25],[-7,y+2,17.25]],j<(parts.support||0)?'#adffac':navy);
    }
    for(let i=0;i<(parts.scanner||0);i++){
      const y=38+3*i,z=12-(y-34)*.36;
      plate([[-5,y,z],[5,y,z],[5,y+1.5,z-.5],[-5,y+1.5,z-.5]],'#ffbf48');
    }
    return faces;
  }
  // The bow deflector banks and pitches with the same local axes as the wing tips.
  const shieldBands=[.02,.46,.92,1.24,1.48].map(angle=>
    Array.from({length:18},(_,i)=>{
      const a=i*Math.PI/9,r=Math.sin(angle);
      return [Math.cos(a)*r*73,Math.cos(angle)*83,Math.sin(a)*r*47];
    }));
  function deflector(c,point,rank,t,helpers){
    const {path,line,glow}=helpers;
    const bands=shieldBands.map(band=>band.map(point));
    const color=rank===2?'#b5a1ff':'#67eaff';
    c.save();c.lineJoin='round';c.lineWidth=.8;
    for(let j=1;j<bands.length;j++){
      const outer=bands[j],inner=bands[j-1];
      for(let i=0;i<outer.length;i++){
        const next=(i+1)%outer.length;
        const a=outer[i],b=outer[next],d=inner[i],e=inner[next];
        const pulse=Math.sin(i*Math.PI/3+t*3+j);
        const rim=j===3||rank===2&&j===4;
        path(c,[[a.x,a.y],[b.x,b.y],[e.x,e.y],[d.x,d.y]],color+(pulse>.55?'20':'0a'),color+'39');
        if(rim&&i%3!==2)line(c,a.x,a.y,b.x,b.y,rank===2&&j===3?'#73faff':color,1.7);
        if(j===3&&i%3===0)glow(c,a.x,a.y,8+2*pulse,color+'bb');
      }
    }
    c.restore();
  }
  function drawHull(c,view,cam,helpers){
    const {path,glow,oval}=helpers;
    const g=view.game,s=g.state,a=s.ship,v=g.velocity,parts=s.shipParts;
    const rank=[parts.engine,parts.recycler,parts.scanner,parts.support].join('');
    if(view.mesh?.rank!==rank)view.mesh={rank,faces:buildHull(parts)};
    const sin=Math.sin(a.angle),cos=Math.cos(a.angle);
    const pitch=clamp(Math.atan2(v.z,Math.hypot(v.x,v.y)+68),-1.22,1.22);
    const roll=clamp((v.y*cos-v.x*sin)*.002,-.48,.48);
    const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
    const point=([x,y,z])=>{
      const across=x*cr-z*sr,up=z*cr+x*sr,forward=y*cp-up*sp;
      return cam.project(a.x+cos*forward-sin*across,a.y+sin*forward+cos*across,(a.z||0)+up*cp+y*sp);
    };
    const visible=[];
    for(const face of view.mesh.faces){
      const p=face.points.map(point),b=p[0],d=p[1],e=p[2];
      const area=(d.x-b.x)*(e.y-b.y)-(d.y-b.y)*(e.x-b.x);
      if(area>=0)continue;
      const depth=p.reduce((sum,k)=>sum+k.depth,0)/p.length;
      // Flat lighting per facet, with cool bounce light beneath the hull.
      const u=face.points[0],v=face.points[1],w=face.points[2];
      const ax=v[0]-u[0],ay=v[1]-u[1],az=v[2]-u[2],bx=w[0]-u[0],by=w[1]-u[1],bz=w[2]-u[2];
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      const azimuth=a.angle-cam.yaw;
      const light=(.64*(nx*Math.sin(azimuth)-ny*Math.cos(azimuth))+.76*nz)/(Math.hypot(nx,ny,nz)||1);
      const f=.69+.43*light;
      const code=parseInt(face.color.slice(1),16);
      const color='rgb('+Math.round((code>>16)*f)+','+Math.round((code>>8&255)*f+5)+','+Math.round((code&255)*f+15)+')';
      visible.push({p:p.map(k=>[k.x,k.y]),depth,color});
    }
    const effects=view.immersive&&view.intensity>0,t=effects?view.time:0;
    if(g.boosting&&!g.travel&&!s.training&&s.salvage.shield)deflector(c,point,s.salvage.shield,t,helpers);
    const power=g.travel?1:g.boosting?.85:g.moving?.55:.09;
    const length=power*(43+Math.sin(t*39)*3);
    // The plumes use the same transformed engine sockets as the mesh.
    for(const side of [-1,1]){
      const engine=point([side*30,-40,0]),tip=point([side*30,-40-length,0]);
      const size=cam.focal/engine.depth;
      const a=Math.atan2(tip.y-engine.y,tip.x-engine.x);
      c.save();c.translate(engine.x,engine.y);c.rotate(a);
      const h=Math.hypot(tip.x-engine.x,tip.y-engine.y);
      if(effects)glow(c,h*.3,0,17*size,'#42ceff91');
      path(c,[[0,-6*size],[h*.65,-3*size],[h,0],[h*.65,3*size],[0,6*size]],'#45d7ffab');
      path(c,[[0,-3.6*size],[h*.78,0],[0,3.6*size]],'#eaffff');
      c.restore();
    }
    c.save();c.lineWidth=.8;c.lineJoin='round';
    visible.sort((a,b)=>b.depth-a.depth);
    for(const face of visible)path(c,face.p,face.color,face.color);
    for(const side of [-1,1]){
      const tip=point([side*60,-29,14]),color=side===1?'#8effcc':'#ff9c74';
      glow(c,tip.x,tip.y,9,color+'bb');oval(c,tip.x,tip.y,1.8,1.8,color);
      const engine=point([side*30,-40,0]);
      if(engine.depth<point([side*30,-23,0]).depth){
        const size=cam.focal/engine.depth;
        glow(c,engine.x,engine.y,(11+power*9)*size,'#5aeaffbd');
        oval(c,engine.x,engine.y,3.9*size,2.8*size,'#eaffff');
      }
    }
    c.restore();
  }
  drawHull.buildHull=buildHull;
  root.OrbitHull=drawHull;
  if(typeof module!=='undefined'&&module.exports)module.exports=drawHull;
})(typeof globalThis!=='undefined'?globalThis:this);
