(function(root){
  'use strict';
  const {Game,productionStatus,PROBE,PLANETS,STAR_GARDEN,SPECIES,BUILDINGS,RESOURCE_NAMES,WORLD_LIMIT,rand,dist,clamp}=root.OrbitCore;
  const {creature,drawPlanet}=root.OrbitPortraits,Motion=root.OrbitMotion,TAU=Math.PI*2;
  const Habitat=root.OrbitHabitat||require('./habitat.js');
  const {roofBounds}=Habitat;
  const Workbench=root.OrbitWorkbench||require('./workbench.js');
  const SolarPanel=root.OrbitSolarPanel||require('./solar-panel.js');
  const Beacon=root.OrbitBeacon||require('./beacon.js');
  const Probe=root.OrbitProbe||require('./probe.js');
  const Lumi=root.OrbitLumi||require('./lumi.js');
  const Mossling=root.OrbitMossling||require('./mossling.js');
  const Mistmoth=root.OrbitMistmoth||require('./mistmoth.js');
  const lifeModels={mossling:Mossling,mistmoth:Mistmoth};
  const Relic=root.OrbitRelic||require('./relic.js');
  const Minerals=root.OrbitMinerals||require('./minerals.js');
  const oval=(c,x,y,rx,ry,color)=>{c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fillStyle=color;c.fill();};
  const path=(c,points,fill,stroke)=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}};
  const box=(c,x,y,w,h,r,color,stroke)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(color){c.fillStyle=color;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}};
  const line=(c,x,y,a,b,color,width=2)=>{c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  const ring=(c,x,y,r,color,width=2)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.strokeStyle=color;c.lineWidth=width;c.stroke();};
  const glow=(c,x,y,r,color)=>{const g=c.createRadialGradient(x,y,0,x,y,Math.max(1,r));g.addColorStop(0,color);g.addColorStop(1,'transparent');c.fillStyle=g;c.beginPath();c.arc(x,y,Math.max(1,r),0,TAU);c.fill();};
  const gradient=(c,x1,y1,x2,y2,stops)=>{const g=c.createLinearGradient(x1,y1,x2,y2);for(const [at,color] of stops)g.addColorStop(at,color);return g;};
  const Flight=root.OrbitFlight||require('./space-flight.js');
  const Landscape=(root.OrbitLandscape||require('./landscape.js'))({oval,path,line,glow,box,gradient});
  function landingPad(c,p,time){
    c.save();c.scale(1,.78);
    oval(c,6,12,129,122,'#0c253752');
    oval(c,0,5,120,120,'#193747');
    oval(c,0,0,119,119,gradient(c,-90,-110,110,90,[[0,'#91b9b3'],[.3,'#5e8689'],[.75,'#315360'],[1,'#213c50']]));
    ring(c,0,0,116,'#c8ecdb',2);
    for(let i=0;i<12;i++){
      c.save();c.rotate(i*TAU/12);
      c.beginPath();c.arc(0,0,104,.025,.49);c.lineWidth=14;c.strokeStyle=i%3?'#40636b':'#e9ae63';c.stroke();
      line(c,86,0,118,0,'#1a3c4a',2.5);
      oval(c,108,8,2.4,2.4,'#b9e3d8');
      if(i%3===0){
        c.beginPath();c.arc(0,0,110,.14,.36);c.strokeStyle='#fff9ce';c.lineWidth=3;c.stroke();
        glow(c,107,26,22,'#ffce6a66');
      }
      c.restore();
    }
    oval(c,0,0,93,93,'#254756');ring(c,0,0,88,'#0c2535',6);ring(c,0,0,88,p.accent,2.3);
    for(const sign of [-1,1])for(let j=0;j<4;j++)line(c,sign*35,sign*30+j*7,sign*68,sign*30+j*7,'#487282',2);
    ring(c,0,0,60,'#557486',2);
    oval(c,6,22,64,40,'#0b203964');
    c.restore();
    for(const x of [-87,87])for(const y of [-61,61]){
      oval(c,x+3,y+5,10,4,'#0a1c325a');box(c,x-6,y-9,12,16,3,'#314555','#172e3f');
      box(c,x-5,y-12,10,8,3,'#71fff3');glow(c,x,y-8,15+Math.sin(time*3)*2,'#7afefb80');
    }
  }
  function starDrone(c,t,rank,planet=PLANETS[0]){
    const a=rank===4?'#ffed97':'#8ef3ff';
    c.save();c.translate(0,Math.sin(t*3)*3);
    glow(c,0,0,29,a+'44');
    for(const side of [-1,1]){
      c.save();c.scale(side,1);c.rotate(.14*Math.sin(t*4));
      path(c,[[7,-2],[21,-10],[17,-1],[10,6]],planet.light,'#203e5a');
      path(c,[[7,-2],[21,-10],[12,1]],'#faffeb');
      path(c,[[12,1],[21,-10],[17,-1],[10,6]],'#5c858b');
      line(c,12,2,17,-3,a,2);line(c,13,6,13,9,a,1.6);c.restore();
    }
    oval(c,0,0,12,12,'#193c50');oval(c,0,-1,11,10,gradient(c,-4,-10,6,9,[[0,'#fffde2'],[.7,planet.light],[1,'#557486']]));
    box(c,-10,-6,20,12,6,'#11405b');
    for(const x of [-4,4])oval(c,x,-1,1.7,2.7,a);
    line(c,-3,8,3,8,'#ed8650',2);
    for(let i=0;i<rank;i++){
      const x=(i-(rank-1)/2)*6;
      path(c,[[x,-19],[x+2,-15],[x,-12],[x-2,-15]],a);
    }
    c.restore();
  }
  // Three pieces of one solar-glass tile. Each face in the blueprint belongs to a specific site.
  function solarGlass(c,lit){
    c.save();
    glow(c,0,0,60,'#ff9e384d');
    ring(c,0,0,46,'#f6c47b70',1.4);
    for(let i=0;i<24;i++){
      c.rotate(TAU/24);
      line(c,0,-48,0,i%4?-51:-56,i%4?'#fadba470':'#fff2ce',i%4?1:2);
    }
    const tones=[['#fffbd3','#ffbc4c'],['#ffcc63','#da5729'],['#ffe596','#ec8533']];
    for(let i=0;i<3;i++){
      const edge=lit[i]?'#ffeda9':'#9db8be';
      const face=lit[i]?gradient(c,0,-40,0,-2,[[0,tones[i][0]],[1,tones[i][1]]]):'#233d4e';
      c.lineWidth=1.5;
      path(c,[[0,-40],[33,-21],[0,-2],[-33,-21]],face,edge);
      if(lit[i]){
        path(c,[[0,-38],[29,-21],[0,-25],[-29,-21]],'#ffffff69');
        line(c,-23,-21,0,-9,'#fff3bd',1.2);
      }
      c.rotate(TAU/3);
    }
    if(lit.every(Boolean)){
      glow(c,0,0,17,'#fff5cbcc');
      path(c,[[0,-13],[3,-3],[13,0],[3,3],[0,13],[-3,3],[-13,0],[-3,-3]],'#ffffeb');
    }
    c.restore();
  }
  function starRelic(c,p,t,active,done,site=p,camera=site,player=null){
    const {faces,center,top}=Relic.project(site,camera);
    const [x,y]=center,light=active?'#86fcff':done?'#bdffac':p.light;
    const behind=player&&player.y<site.y&&player.y+12>=site.y+top&&Math.abs(player.x-site.x-x)<55;
    c.save();
    oval(c,6,10,48,15,'#081b3459');
    if(behind)c.globalAlpha*=.32;
    if(active){
      // Only unresolved signals broadcast a shaft of light.
      const beam=gradient(c,x,y-128,x,y,[[0,'#a5ffff00'],[1,'#a5ffff83']]);
      path(c,[[x-29,y-128],[x+29,y-128],[x+8,y],[x-8,y]],beam);
      glow(c,x,y,80,'#80fcff64');
      c.beginPath();c.ellipse(0,3,53,24,0,0,TAU);c.strokeStyle='#bfffffcc';c.lineWidth=1.6;c.stroke();
    }
    const palette={light,color:active?'#37b9d6':done?'#58ab90':p.id==='solara'?'#feaa39':p.color,
      dark:active?'#275788':done?'#245c65':p.dark,highlight:'#fffada'};
    c.lineJoin='round';c.lineWidth=1.25;
    for(const f of faces)path(c,f.points,palette[f.color]||f.color,f.edge);
    c.translate(x,y);
    if(active){
      ring(c,0,0,34+Math.sin(t*2)*2,'#c4ffff9e',1.5);
      for(let i=0;i<4;i++){
        const a=t*.9+i*TAU/4;
        oval(c,Math.cos(a)*34,Math.sin(a)*34,3,3,'#eaffff');
      }
    }
    // The silhouettes are legible even when hue or motion cannot be distinguished.
    oval(c,0,0,12,12,'#11293e');ring(c,0,0,12,light,1.5);
    if(done){
      c.lineCap='round';
      line(c,-6,0,-2,5,light,3.5);line(c,-2,5,7,-5,light,3.5);
    }else if(active){
      for(const i of [-1,0,1])line(c,i*5,i? -4:-8,i*5,i?4:8,light,3);
    }else{
      path(c,[[0,-9],[3,-3],[8,0],[3,3],[0,9],[-3,3],[-8,0],[-3,-3]],'#fff6b0');
    }
    c.restore();
  }
  // Bake the distant gas clouds and star clusters once per viewport, then layer parallax stars above them.
  function dustBand(c,w,h){
    const random=rand(7259);
    c.save();c.translate(w*.5,h*.5);c.rotate(-.48);
    const size=Math.hypot(w,h);
    for(let i=0;i<135;i++){
      const x=(random()-.5)*size,y=size*(.07*Math.sin(x/size*8)+(random()-.5)*.22);
      const r=(.023+random()*.114)*size;
      glow(c,x,y,r,(x<0?['#275eb522','#19a8b015','#435ce71a']:['#5e44ac23','#ca629414','#3768b418'])[i%3]);
    }
    for(let i=0;i<2300;i++){
      const x=(random()-.5)*size,y=size*(.07*Math.sin(x/size*8)+(random()+random()-1)*.13);
      const r=.22+random()**4*.9;
      oval(c,x,y,r,r,i%7?'#c8d4ff63':'#fff8d3af');
      if(i%83===0){
        glow(c,x,y,10,'#71ceff69');line(c,x-4,y,x+4,y,'#a6f5ff9d',.8);
        line(c,x,y-6,x,y+6,'#deffffb5',.8);
      }
    }
    c.restore();
  }
  function drawCluster(c,view){
    const w=Math.ceil(view.width),h=Math.ceil(view.height);
    if(!root.OffscreenCanvas&&!root.document)return;
    if(view.sky?.width!==w||view.sky?.height!==h){
      const layer=root.OffscreenCanvas?new root.OffscreenCanvas(w,h):root.document.createElement('canvas');
      layer.width=w;layer.height=h;
      dustBand(layer.getContext('2d'),w,h);view.sky=layer;
    }
    c.drawImage(view.sky,0,0);
  }
  // The workbench, inventory and player share equipment art.
  function drawTool(c,id,tier){
    if(!tier){
      line(c,0,6,0,-34,id==='sword'?'#485c72':'#92704e',5);line(c,-1,4,-1,-31,'#eac38b',1.4);
      if(id==='pickaxe'){path(c,[[-23,-26],[-14,-38],[0,-41],[15,-37],[25,-25],[10,-31],[0,-32],[-11,-31]],'#cde8ec','#426879');line(c,-13,-37,12,-36,'#f5ffed',1.4);}
      else if(id==='axe'){path(c,[[-5,-37],[15,-43],[23,-35],[23,-19],[10,-20],[-4,-26]],'#d3e6e3','#426577');line(c,21,-33,21,-22,'#f6ffef',2);box(c,-4,-34,8,12,2,'#e7b461');}
      else if(id==='sword'){path(c,[[-4,-17],[-5,-48],[0,-61],[5,-48],[4,-17]],'#a4e5f1','#4c8fa8');line(c,0,-21,0,-53,'#f3ffff',2);box(c,-10,-18,20,4,2,'#f1c67b');box(c,-3,-12,6,15,2,'#31495e');oval(c,0,5,4,3,'#f1c67b');}
      return;
    }
    const alloy=tier===1,edge=alloy?'#ffd18a':'#93fafa',metal=alloy?'#c87841':'#4584c9';
    const steel=gradient(c,-15,-45,15,-20,[[0,'#fcffff'],[.35,edge],[.36,metal],[.76,'#294760'],[1,edge]]);
    const seam='#112d41';
    c.save();c.lineWidth=1.3;c.lineJoin='round';c.lineCap='round';
    if(tier===2)glow(c,0,-34,29,'#54dcff55');
    box(c,-3.4,-36,6.8,44,2,'#223d50',seam);
    line(c,-1,-30,-1,5,edge,1);
    for(let y=-11;y<6;y+=4)line(c,-3.1,y,3.1,y-1.5,'#507084',1.8);
    box(c,-4,5,8,4,1.5,metal,seam);line(c,-2,6,2,6,edge,1);
    if(id==='pickaxe'){
      path(c,[[-26,-23],[-18,-37],[-8,-42],[9,-42],[19,-37],[26,-23],[12,-31],[-12,-31]],steel,seam);
      path(c,[[-25,-24],[-17,-35],[-9,-38],[9,-38],[17,-35],[25,-24],[13,-32],[-13,-32]],'#335065');
      line(c,-15,-35,15,-35,edge,1.3);
      box(c,-5,-42,10,14,2,metal,seam);
    }else if(id==='axe'){
      path(c,[[-9,-40],[6,-40],[18,-45],[26,-31],[21,-15],[14,-18],[8,-26],[-9,-29]],steel,seam);
      path(c,[[4,-37],[16,-41],[21,-31],[18,-22],[12,-29],[4,-30]],'#294861',metal);
      line(c,16,-39,19,-31,edge,1.5);line(c,19,-31,17,-26,edge,1.5);
      box(c,-5,-41,10,14,2,metal,seam);
    }else{
      path(c,[[-5,-15],[-6,-44],[0,-62],[6,-44],[5,-15]],steel,seam);
      path(c,[[0,-59],[0,-20],[-4,-22],[-4,-44]],'#edffff93');
      line(c,1,-49,1,-19,edge,1.5);
      path(c,[[-13,-22],[-4,-19],[0,-23],[4,-19],[13,-22],[10,-15],[0,-12],[-10,-15]],metal,seam);
    }
    const y=id==='sword'?-17:-35;
    path(c,[[-5,y],[0,y-6],[5,y],[0,y+6]],'#17374a',edge);
    oval(c,0,y,2.4,2.4,edge);
    if(tier===2){
      line(c,1,-27,1,-15,edge,1.5);
      for(const x of [-1,1])line(c,x*4,-10,x*4,-14,'#75ccfb',1.3);
      oval(c,0,y,1.2,1.2,'#fff');
    }
    c.restore();
  }
  function toolPreview(canvas,id,tier){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.save();c.translate(w/2,h/2);c.scale(h/84,h/84);
    c.rotate(.68);
    c.translate(id==='axe'?-6:0,id==='sword'?26:17);
    drawTool(c,id,tier);
    c.restore();
  }
  function heldTool(c,id,pose,tier){
    if(!id)return;
    c.save();c.translate(21+pose.reach,-12-pose.reach*.65);c.rotate(pose.angle);
    drawTool(c,id,tier);
    oval(c,0,0,5,5,'#355362');c.restore();
  }
  function astronaut(c,time,moving,angle,action,equipped,tier=0,planet=PLANETS[0]){
    const walk=moving?Math.sin(time*12)*5:0,breath=Math.sin(time*2)*.8,id=action?.tool||equipped;
    const pose=Motion.toolPose(id||'pickaxe',action?.motion||Motion.DEFAULTS[id||'pickaxe'],action?1-action.life/action.duration:0);
    glow(c,0,5,34,'#07192340');c.save();
    // Planted boots and legs stay separate from the moving upper body.
    box(c,-12,-5+walk,10,16,4,'#263e50','#172f3d');box(c,3,-5-walk,10,16,4,'#263e50','#172f3d');
    box(c,-13,9+walk,12,6,2,'#1c3443');box(c,2,9-walk,12,6,2,'#1c3443');line(c,-12,12+walk,-3,12+walk,'#d4e4d8',1);line(c,4,12-walk,13,12-walk,'#d4e4d8',1);
    c.translate(0,breath+pose.crouch);c.scale(Math.cos(angle)<0?-1:1,1);c.rotate(pose.body);
    box(c,-25,-33,50,28,8,'#304b58','#193542');box(c,-20,-30,40,21,6,'#456d76');
    line(c,-17,-26,17,-26,'#81a9a2',2);line(c,-15,-19,15,-19,'#193845',2);
    box(c,-14,-35,28,34,9,gradient(c,-14,-35,14,0,[[0,'#ffffff'],[.42,'#e7f0df'],[1,'#b1c8b9']]),'#5c8987');
    box(c,-3,-31,6,24,2,'#f3ba65');line(c,-11,-5,10,-5,'#6d9990',1);line(c,-10,-1,9,-1,'#9db9ae',1);
    box(c,-22,-30,8,15,3,'#d6e4d8','#71938d');box(c,14,-30,8,15,3,'#d6e4d8','#71938d');
    box(c,-8,-21,16,7,2,'#5c8b8b','#294f5c');oval(c,0,-17,3,2,'#c7f79f');
    box(c,-16,-8,32,5,2,'#405a63');line(c,-8,-8,-8,-3,'#e8cf8e',1);line(c,8,-8,8,-3,'#e8cf8e',1);
    box(c,-23,-29-walk*.7,9,24,4,'#d2e0d6','#718c87');box(c,-22,-20-walk*.7,7,8,2,'#7ca59b');
    // Carry the head outside the visor and ease into the authored strike pose.
    const progress=action?1-action.life/action.duration:0;
    const carry=action?Math.max(0,1-Math.min(progress,1-progress)*7):1;
    pose.angle+=carry*(.86+walk*.016);
    const hx=21+pose.reach,hy=-12-pose.reach*.65,ex=27+pose.reach*.3,ey=-17+walk*.35;
    c.lineCap='round';line(c,18,-26,ex,ey,'#6b9190',11);line(c,ex,ey,hx,hy,'#6b9190',10);line(c,18,-26,ex,ey,'#d2e0d6',8);line(c,ex,ey,hx,hy,'#d2e0d6',7);oval(c,ex,ey,4,4,'#7ca59b');
    // A tinted reflection catches the local horizon inside the helmet glass.
    line(c,-18,-45,-21,-62,'#263f50',2);
    oval(c,-21,-62,2.5,2.5,'#ffaf60');glow(c,-21,-62,7,'#ffc57288');
    box(c,-23,-48,8,14,4,'#355664');box(c,-22,-46,4,10,2,planet.light);
    oval(c,0,-43,21.8,20.8,'#254452');
    oval(c,0,-43,21,20,gradient(c,-9,-62,10,-24,[[0,'#ffffeb'],[.49,'#edf6df'],[.89,'#80a3ab'],[1,planet.light]]));
    c.save();c.translate(2,-44+Math.sin(angle)*1.5);
    oval(c,0,0,17,14,'#2b5260');
    const visor=gradient(c,-5,-13,3,13,[[0,planet.light],[.34,'#3d8799'],[.56,'#255369'],[1,'#081e37']]);
    oval(c,0,0,16,13,visor);c.clip();
    path(c,[[-16,3],[-9,-1],[-5,2],[4,0],[11,3],[17,1],[16,15],[-17,15]],planet.dark+'85');
    path(c,[[-17,1],[-8,6],[4,4],[13,5],[17,2],[16,15],[-17,15]],'#0d243980');
    line(c,-10,-9,1,-11,'#f6fff2',1.7);oval(c,-9,-6,5,1.7,'#f1fff98c');
    line(c,10,-7,14,-2,'#ffffffb0',1.2);c.restore();
    box(c,-6,-24,12,6,2,'#6bcbd0');line(c,-3,-22,3,-22,'#b7fff3',1.4);
    box(c,-21,-16-walk*.7,6,3,1,'#ffc060');
    heldTool(c,id,pose,tier);c.restore();
  }
  // One illuminated cell per installed rank. Use the same art on the ground,
  // in flight and on the workbench, where the selected module is highlighted.
  function fittings(c,parts,t,focus){
    const {engine,recycler,scanner,support}=parts;
    const tint=id=>root.OrbitCore.SHIP_PARTS[id].tint;
    const mark=(id,x,y,r)=>{
      if(focus!==id)return;
      glow(c,x,y,r*1.6,tint(id)+'66');ring(c,x,y,r,tint(id),1.4);
      for(const d of [-1,1])line(c,x+d*r-3,y,x+d*r+3,y,'#f5ffff',1.7);
    };
    for(const d of [-1,1]){
      c.save();c.scale(d,1);
      if(engine){
        path(c,[[25,25],[53,25],[56,44],[51,50],[27,50],[22,44]],'#1d3b53','#699399');
        for(let i=0;i<3;i++)box(c,27+i*8,27,6,8,2,i<engine?tint('engine'):'#3c5963');
        glow(c,39,45,17,tint('engine')+'7f');oval(c,39,44,12,6,'#1c749a');
        oval(c,39,44,9,3+engine*.55,tint('engine'));oval(c,39,44,6,2,'#edfaff');
        mark('engine',39,39,21);
      }
      if(recycler){
        path(c,[[57,-23],[63,-30],[70,-23],[70,19],[57,25]],'#355266','#91a7a5');
        box(c,58,-20,11,36,5,'#db8848');box(c,60,-19,5,32,2,'#ffdd8d');
        for(let i=0;i<3;i++)box(c,56,9-i*11,15,5,2,i<recycler?tint('recycler'):'#674850','#624b3d');
        mark('recycler',63,-2,23);
      }
      c.restore();
    }
    if(scanner){
      line(c,18,-43,29,-76,'#344765',5);
      oval(c,29,-77,9,9,'#344366');oval(c,29,-77,6,6,tint('scanner'));
      oval(c,28,-79,2.8,2.8,'#fff');
      for(let i=0;i<scanner;i++){
        c.beginPath();c.arc(29,-77,13+i*5,-2.24,-.57);
        c.strokeStyle=tint('scanner');c.lineWidth=2.1;c.stroke();
      }
      mark('scanner',29,-77,26);
    }
    if(support){
      oval(c,0,4,15,14,'#23424d');ring(c,0,4,11,tint('support'),2);
      for(let i=0;i<support;i++){
        const a=i*TAU/3+t*.4;oval(c,Math.sin(a)*7,4-Math.cos(a)*7,2.5,2.5,tint('support'));
      }
      glow(c,0,4,16,tint('support')+'50');oval(c,0,4,3,3,'#edffde');mark('support',0,4,19);
    }
  }
  function ship(c,time,flying,moving,compression=0,parts=null,focus=null){
    glow(c,0,25,105,'#081c2735');c.save();c.translate(0,compression);if(flying)c.scale(.8,.8);
    if(moving){for(const x of[-38,38]){glow(c,x,56,25,'#68ddf855');path(c,[[x-10,40],[x,40+(41+Math.sin(time*31)*10)*Number(moving)],[x+10,40]],'#73ddf8aa');path(c,[[x-5,40],[x,40+23*Number(moving)],[x+5,40]],'#fff5bc');}}
    path(c,[[-61,-19],[-82,29],[-50,26],[-32,-20]],'#759790','#294b54');path(c,[[61,-19],[82,29],[50,26],[32,-20]],'#759790','#294b54');
    line(c,-63,14,-49,7,'#b8d8c4',2);line(c,63,14,49,7,'#b8d8c4',2);
    for(const x of[-39,39]){box(c,x-15,-44,30,92,10,'#344e5d','#183844');box(c,x-12,-38,24,62,8,gradient(c,x-12,-38,x+12,24,[[0,'#f4f5e5'],[.6,'#d6ddca'],[1,'#9ab4aa']]),'#6e908b');box(c,x-13,8,26,10,2,'#edaf5f');oval(c,x,40,11,7,'#172e40');oval(c,x,41,7,4,moving?'#c6f9ff':'#75d6dc');line(c,x-8,-27,x+8,-27,'#ffffff77',1);}
    path(c,[[-29,31],[-31,-28],[-15,-66],[15,-66],[31,-28],[29,31]],gradient(c,-29,-50,29,28,[[0,'#f7f6e5'],[.5,'#e3e8d5'],[1,'#a8c0b5']]),'#507576');
    line(c,-27,25,27,25,'#6d918b',2);line(c,-31,-10,-22,-10,'#d9e7d9',2);line(c,31,-10,22,-10,'#b7cdbb',2);
    path(c,[[-22,-29],[-12,-55],[12,-55],[22,-29],[16,-16],[-16,-16]],gradient(c,-18,-54,18,-17,[[0,'#4a9aa1'],[.5,'#204e63'],[1,'#102b43']]),'#88c9c6');line(c,-8,-48,8,-48,'#d6fbf3',3);line(c,-16,-23,16,-23,'#9ee4df66',1);
    box(c,-19,-6,38,21,5,'#9aada5','#607d79');box(c,-10,-2,20,12,2,'#bdcebd');line(c,-6,2,6,2,'#e9f4d5',1);box(c,-4,20,8,9,2,'#eab465');
    line(c,18,-42,27,-77,'#739a98',3);oval(c,28,-78,4,4,'#e5f8b7');line(c,28,-78,28,-66,'#efffc3',1);
    if(parts)fittings(c,parts,time,focus);
    if(!flying)for(const x of[-47,47]){line(c,x,37,x*1.23,55-compression,'#3b5760',6);box(c,x*1.23-12,52-compression,24,7,3,'#c3d3be');oval(c,x*1.23,55-compression,9,2,'#dcf6be77');}
    c.restore();
  }
  function animatedShip(c,flight,time,parts){
    const p=flight.motion||Motion.DEFAULTS[flight.kind],pose=Motion.flightPose(flight.kind,p,flight.age/flight.duration);
    c.save();c.translate(pose.jitter,-pose.height);c.scale(pose.scale,pose.scale);c.globalAlpha=pose.alpha;
    if(pose.thrust>.05)for(const x of[-39,39]){glow(c,x,57,35*pose.thrust,'#81dfff66');path(c,[[x-11,40],[x-6,68],[x,40+(55+Math.sin(time*39)*9)*pose.thrust],[x+6,68],[x+11,40]],'#9eeeffb0');}
    ship(c,time,false,pose.thrust,pose.compression,parts);c.restore();
    if(pose.dust>0){c.save();c.globalAlpha=pose.dust*.38;for(let i=0;i<10;i++){const a=i*TAU/10,r=54+pose.dust*65;oval(c,Math.cos(a)*r,35+Math.sin(a)*r*.32,16+pose.dust*11,5+pose.dust*4,'#b2d4d1');}c.restore();}
  }
  function resource(c,n,time,camera){
    const damaged=n.hp<n.maxHp;c.save();c.scale(n.size||1,n.size||1);oval(c,0,6,27,10,'#10292836');
    Minerals.draw(c,n,camera?Minerals.view(n,camera):{});
    if(damaged){box(c,-22,17,44,4,2,'#122b39');box(c,-22,17,44*n.hp/n.maxHp,4,2,'#d3f795');}
    c.restore();
  }
  // A field-note panorama. Draw only on opening the collection or changing tabs.
  // Each island lines up with its planet in the itinerary. The same scene
  // becomes the finished print in the habitat gallery.
  function gardenScene(c,met){
    const r=rand(6791);
    c.save();
    c.fillStyle=gradient(c,0,0,0,240,[[0,'#101838'],[.55,'#543775'],[1,'#101b36']]);
    c.fillRect(0,0,720,240);
    glow(c,231,16,235,'#3fe8f43b');glow(c,536,98,219,'#f98cbe42');
    for(let i=0;i<180;i++){
      const x=r()*720,y=r()*240;
      oval(c,x,y,.4+r(),.7+r(),i%3?'#f4f6ffa1':'#fff7c5');
      if(i%13===0){line(c,x-3,y,x+3,y,'#fffedcb0',1);line(c,x,y-4,x,y+4,'#fffedcb0',1);}
    }
    const orbit=i=>36+Math.abs(i-2)*10;
    for(let i=0;i<4;i++){
      const x=72+i*144;
      const lit=STAR_GARDEN.species.slice(i,i+2).every(id=>met.includes(id));
      line(c,x,orbit(i),x+144,orbit(i+1),lit?'#ffeba1':'#dce5ff54',2);
    }
    STAR_GARDEN.species.forEach((id,i)=>{
      const p=PLANETS[i],x=72+i*144,y=orbit(i),floor=y+135,known=met.includes(id);
      glow(c,x,y,62,known?'#ffe79775':p.light+'39');
      ring(c,x,y,30,known?'#ffe596':'#f0ebff52',known?2:1);
      drawPlanet(c,p,x,y,24);
      for(let j=0;j<4;j++)oval(c,x,y+37+j*8,1.5,1.5,known?'#ffe9a8':'#ffffff70');
      c.save();c.translate(x,floor);
      glow(c,0,-25,87,known?p.light+'85':'#321f5266');
      path(c,[[-60,0],[60,0],[39,20],[28,15],[7,36],[-7,24],[-21,32],[-41,12]],'#181b40');
      path(c,[[-41,6],[19,8],[7,36],[-7,24]],p.dark);
      oval(c,0,0,60,12,p.dark);oval(c,0,-3,59,10,known?p.light:'#655987');
      oval(c,0,-5,54,7,known?p.color:'#433661');
      for(const side of [-1,1]){
        for(let j=0;j<3;j++){
          const bx=side*(41+6*j),by=-8-(j===1?12:5);
          path(c,[[bx-5,-5],[bx+side*2,by],[bx+4,-5]],known?p.light:'#8273a5');
        }
      }
      if(known){
        oval(c,0,-7,32,5,'#17153c63');
        c.translate(0,-12);creature(c,id,.75*i,1.33);
      }else{
        c.translate(0,-40);
        oval(c,0,0,26,26,'#272046b3');ring(c,0,0,26,'#c2c5ff9e',1.4);
        path(c,[[0,-19],[5,-5],[15,0],[5,5],[0,19],[-5,5],[-15,0],[-5,-5]],'#e5dafe');
      }
      c.restore();
    });
    c.restore();
  }
  function exhibitScene(c,p,met){
    if(p===STAR_GARDEN)return gardenScene(c,met);
    const r=rand(p.seed+37),h=240,w=720;
    c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
    c.fillStyle=gradient(c,0,0,0,171,[[0,'#101b36'],[.49,p.dark],[.94,p.light],[1,p.accent]]);c.fillRect(0,0,w,h);
    glow(c,205,104,160,p.light+'55');
    for(let i=0;i<96;i++){
      const x=r()*w,y=r()*120,size=.35+r()*.9;
      oval(c,x,y,size,size,i%2?p.light:'#fffada');
      if(i%11===0){line(c,x-3,y,x+3,y,'#fffdeca8',1);line(c,x,y-5,x,y+5,'#fffdeccb',1);}
    }
    drawPlanet(c,p,151,58,37);oval(c,205,36,6,6,p.light);
    for(let j=0;j<2;j++){
      const points=[[0,h]];
      for(let i=0;i<=20;i++)points.push([i*36,114+j*27-r()*45+17*Math.sin(i*.8)]);
      path(c,[...points,[w,h]],j?p.dark+'cc':p.dark+'77');
    }
    c.fillStyle=gradient(c,0,142,0,h,[[0,p.water],[1,p.dark]]);c.fillRect(0,142,w,98);
    for(let i=0;i<60;i++)oval(c,r()*w,143+r()*32,r()*23,.45,p.light+'66');
    for(const [x,y,s] of [[92,159,.55],[651,151,.8],[581,147,.39]])Landscape.landmark(c,p,{x,y,s,key:x});
    oval(c,360,243,430,89,p.light);
    oval(c,360,245,434,88,gradient(c,0,154,0,h,[[0,p.color],[.5,p.ground[2]],[1,p.ground[0]]]));
    for(let i=0;i<105;i++)oval(c,r()*w,181+r()*61,1+r()*7,.5+r()*1.6,i%2?p.light+'55':p.dark+'77');
    for(const [x,y,s] of [[16,203,1.45],[691,195,1.25],[92,212,.48],[601,213,.54]])Landscape.landmark(c,p,{x,y,s,key:x});
    const family=p.species.filter(id=>!SPECIES[id].home||met.includes(id)),n=family.length;
    family.forEach((id,i)=>{
      const x=360+(i-(n-1)/2)*(n===4?116:n===3?146:190),y=(n===4?i===1||i===2:n===3&&i===1)?190:178;
      glow(c,x,y-32,95,p.light+'77');
      oval(c,x,y+14,61,10,'#1022354d');oval(c,x,y+12,53,7,p.accent+'66');
      c.save();c.translate(x,y);
      if(met.includes(id))creature(c,id,.24+i*.65,n===4?1.48:n===3?1.7:2);
      else{
        oval(c,0,-33,39,39,'#102639be');ring(c,0,-33,39,p.light,1.6);
        path(c,[[0,-53],[5,-38],[17,-33],[5,-28],[0,-13],[-5,-28],[-17,-33],[-5,-38]],p.light);
      }
      c.restore();
    });
    for(let i=0;i<44;i++){
      const x=r()*w,y=115+r()*125;
      if(y<210&&x>136&&x<584)continue;
      glow(c,x,y,10,p.accent+'9f');oval(c,x,y,1.6,1.6,'#fffce1');
    }
    c.restore();
  }
  function roofExhibit(c,p,time,met){
    c.save();
    const beam=gradient(c,0,-150,0,-54,[[0,p.light+'00'],[.65,p.color+'67'],[1,p.accent+'ce']]);
    path(c,[[-12,-55],[-68,-148],[68,-148],[12,-55]],beam);
    oval(c,0,-53,21,6,'#153341');oval(c,0,-55,17,3,p.light);
    glow(c,0,-86,69,p.color+'61');
    const y=-88+Math.sin(time*1.8)*3;
    oval(c,0,y+6,57,8,p.light+'77');oval(c,0,y+6,54,6,p.dark+'e0');
    const family=p.species.filter(id=>!SPECIES[id].home||met.includes(id)),n=family.length;
    family.forEach((id,i)=>{
      c.save();
      if(p===STAR_GARDEN){
        const x=i<2?(i-.5)*39:(i-3)*38,z=y+(i<2?-24:1)+Math.sin(i+time*2)*2;
        glow(c,x,z-8,21,SPECIES[id].color+'73');
        c.translate(x,z);creature(c,id,time+i,.48);
      }else{
        c.translate((i-(n-1)/2)*(n===4?29:n===3?36:48),y+Math.sin(i+time*2)*3);
        creature(c,id,time+i,n===4?.47:n===3?.54:.76);
      }
      c.restore();
    });
    for(let i=0;i<7;i++){
      const x=(i%2?1:-1)*(40+13*Math.cos(i+time)),z=-60-(time*14+i*19)%81;
      path(c,[[x,z-3],[x+1.5,z],[x,z+3],[x-1.5,z]],p.accent);
    }
    c.restore();
  }
  function supplyCrate(c,job){
    const color={iron:'#ffbb87',crystal:'#9be7ff',biomass:'#c4f394'}[job.resource];
    c.save();c.translate(Habitat.crate.x,Habitat.crate.y);
    oval(c,0,16,21,6,'#0d293557');
    box(c,-18,-13,36,30,5,'#1c4151','#9bbfb2');
    box(c,-19,-15,38,6,2,job.ready?'#ffdb80':'#66989c');
    if(job.ready){
      glow(c,0,1,26,'#ffe19578');
      line(c,-7,0,-2,5,'#fff4bb',3);line(c,-2,5,7,-5,'#fff4bb',3);
    }else if(job.resource==='biomass'){
      oval(c,-4,-1,5,3,color);oval(c,4,-4,4,3,color);line(c,0,-3,0,5,color);
    }else if(job.resource==='iron')path(c,[[-8,4],[-4,-4],[5,-5],[8,4]],color);
    else path(c,[[0,-7],[6,-1],[0,6],[-6,-1]],color);
    box(c,-13,9,26,4,2,'#0d2638');
    box(c,-13,9,Math.max(2,26*job.progress),4,2,color);
    c.restore();
  }
  function building(c,b,time=0,met=[],clock=time,camera=b,player=null,readout=null){
    const definition=BUILDINGS[b.type];oval(c,0,14,definition.radius||50,16,'#09283142');
    if(b.type==='habitat'){
      const {faces,port,mast}=Habitat.project(b,camera);
      c.save();c.lineJoin='round';c.lineWidth=1;
      for(const {points,color,edge} of faces)path(c,points,color,edge);
      const theme=b.exhibit===STAR_GARDEN.id?STAR_GARDEN:b.exhibit&&PLANETS.find(p=>p.id===b.exhibit);
      if(theme){
        const roof=roofBounds(b,camera);
        // A translucent exhibit keeps the explorer visible behind the building.
        if(player&&player.y<b.y&&player.y+12>=roof.top&&player.y-60<=roof.bottom&&
           player.x+20>=roof.left&&player.x-20<=roof.right)c.globalAlpha*=.2;
        c.translate(port[0],port[1]+55);roofExhibit(c,theme,time,met);
      }else{
        oval(c,...port,8,5,'#1c4051');
        line(c,...port,...mast,'#183c4c',4);line(c,...port,...mast,'#a4c8b3',2);
        glow(c,...mast,13,'#c6ff9d88');oval(c,...mast,3.5,3.5,'#e2ffb2');
      }
      c.restore();
      if(b.production)supplyCrate(c,productionStatus(b,clock));
    }else if(b.type==='solar'){
      const {faces,panelStart,bars,top,labelX}=SolarPanel.project(b,camera);
      const behind=player&&player.y<b.y&&player.y+12>=b.y+top&&Math.abs(player.x-b.x-labelX)<76;
      c.save();c.lineJoin='round';c.lineWidth=1;
      for(let i=0;i<faces.length;i++){
        if(behind&&i===panelStart)c.globalAlpha*=.28;
        const {points,color,edge}=faces[i];
        path(c,points,color,edge);
      }
      c.restore();
      const charge=readout,lit=charge===null?0:Math.floor(charge/20);
      for(let i=0;i<bars.length;i++){
        path(c,bars[i],i<lit?'#abffb3':charge!==null&&i===lit?'#ffcf66':'#173643');
      }
    }else if(b.type==='workbench'){
      const {faces,rackStart,rackEnd,top,labelX}=Workbench.project(b,camera);
      const behind=player&&player.y<b.y&&player.y+12>=b.y+top&&
        Math.abs(player.x-b.x-labelX*.7)<80;
      c.save();c.lineJoin='round';c.lineWidth=1;
      const alpha=c.globalAlpha;
      for(let i=0;i<faces.length;i++){
        if(behind&&i===rackStart)c.globalAlpha=alpha*.35;
        if(behind&&i===rackEnd)c.globalAlpha=alpha;
        const {points,color,edge}=faces[i];
        path(c,points,color,edge);
      }
      c.restore();
    }else if(b.type==='beacon'){
      const {faces,lamps,mastStart,pulse,top,labelX}=Beacon.project(b,camera);
      const behind=player&&player.y<b.y&&player.y+12>=b.y+top&&Math.abs(player.x-b.x-labelX*.7)<48;
      c.save();c.lineJoin='round';c.lineWidth=1;
      for(let i=0;i<faces.length;i++){
        if(behind&&i===mastStart)c.globalAlpha*=.3;
        const {points,color,edge}=faces[i];
        path(c,points,color,edge);
      }
      c.translate(...pulse);c.scale(1,.58);
      ring(c,0,0,27+Math.sin(time*2)*3,'#baf9e492',1.6);
      c.restore();
      lamps.forEach((points,i)=>path(c,points,i<readout?'#c4ffa3':'#112f45'));
    }
    if(b.level===2){c.fillStyle='#e2edb0';c.font='bold 10px sans-serif';c.textAlign='center';c.fillText('II',0,39);}
  }
  function drawSurfaceFriend(c,n,camera,time,player,met){
    const model=lifeModels[n.species],shape=model.project(n,camera,time);
    c.save();
    if(player.y<n.y&&model.hit(n,camera,time,{x:player.x,y:player.y-20}))c.globalAlpha=.4;
    c.lineWidth=1;c.lineJoin='round';c.lineCap='round';
    if(model===Mistmoth)drawMistmoth(c,shape);
    else drawMossling(c,shape);
    c.restore();
    if(met){c.fillStyle='#d7f2ac';c.font='11px sans-serif';c.textAlign='center';c.fillText('♥',shape.labelX,shape.top-5);}
  }
  function drawMossling(c,{faces,pose,leaves,center:[x,y],t}){
    const coat=c.createRadialGradient(x-9,y-14,1,x-4,y-7,31);
    coat.addColorStop(0,'#fffde6');coat.addColorStop(.52,SPECIES.mossling.color);
    coat.addColorStop(1,SPECIES.mossling.dark);
    for(const f of faces)path(c,f.points,f.color==='coat'?coat:f.color,f.edge);
    for(const {base,tip,shine} of leaves){
      line(c,...base,...tip,'#edffab',1);oval(c,...shine,2,1,'#feffe4b0');
    }
    oval(c,...pose(0,12,16),11,6,'#e7f5bd');
    for(const dx of [-5,0,5])oval(c,...pose(dx,2,35-Math.abs(dx)*.45),1.5,2,'#fffcc3');
    const blink=Math.sin(t*1.7+8)>.989;
    for(const side of [-1,1]){
      oval(c,...pose(side*16,9,17),4.5,5,'#a6d47c');
      oval(c,...pose(side*14,11,24),3.4,1.8,'#f2b08499');
      const [u,v]=pose(side*8,11,29);
      oval(c,u,v,2.9,blink?1:4.2,'#142e3a');
      if(!blink){oval(c,u+.5,v+2,1.5,1,'#79bfb0');oval(c,u-.8,v-1.5,1,1.3,'#fffff2');}
      line(c,...pose(0,14,24),...pose(side*3.5,14,26),'#49644d',1.5);
    }
  }
  function drawMistmoth(c,{body,wings,antennae,pose,t}){
    glow(c,...pose(0,0,0),52,'#baffee46');
    for(const {points,front,base,vein,tip,spot,axis} of wings){
      const fill=front?gradient(c,...base,...tip,[[0,'#589d99'],[.43,'#b8eedb'],[.8,'#f8ffde'],[1,'#8beacf']]):'#71c8b9';
      c.lineWidth=1.2;
      path(c,points,fill,front?'#c9ffed':'#a1f6da');
      line(c,...base,...vein,'#e7fff3',1);
      line(c,...vein,...tip,front?'#69aaa8':'#daffee',1);
      c.save();
      c.transform(axis[0]-spot[0],axis[1]-spot[1],0,1,...spot);
      if(front){
        oval(c,0,0,4.1,3.8,'#629f9cc9');
        oval(c,0,0,2.8,2.5,'#ffefad');
      }
      oval(c,0,0,1.6,1.6,'#fffff3');
      c.restore();
    }
    for(const {base,tip} of antennae){
      line(c,...base,...tip,'#a2e2ca',1.8);oval(c,...tip,2.5,2.5,'#fcffdf');
    }
    for(const side of [-1,1]){
      line(c,...pose(side*3,1,-11),...pose(side*5+Math.sin(t*4),5,-21),'#90dec5',1.8);
    }
    c.lineWidth=1.5;
    path(c,body,gradient(c,...pose(0,0,16),...pose(0,0,-17),[[0,'#feffe4'],[.6,SPECIES.mistmoth.color],[1,'#77b2a2']]),'#4b777a');
    const blink=Math.sin(t*1.7+8)>.989;
    for(const side of [-1,1]){
      const [x,y]=pose(side*3.3,7,6);
      oval(c,x,y,1.95,blink ? .8 : 3,'#142e3a');
      if(!blink)oval(c,x-.4,y-.9,.8,1,'#ffffff');
      line(c,...pose(0,8,-2),...pose(side*2,8,0),'#426e6c',1.2);
    }
  }
  function drawLumi(c,npc,camera,time,player){
    const {faces,tip,jet,smile,screen:[x,y],top}=Lumi.project(npc,camera,time);
    c.save();
    if(player.y<npc.y&&Lumi.hit(npc,camera,time,{x:player.x,y:player.y-20}))c.globalAlpha=.36;
    const palette={
      armor:gradient(c,x-12,y-10,x+9,jet[1],[[0,'#fffff1'],[.55,'#deede4'],[1,'#79a3ac']]),
      glass:gradient(c,x,y-13,x+4,y+13,[[0,'#387c8f'],[.48,'#123d54'],[1,'#071b35']])
    };
    c.lineWidth=1.2;c.lineJoin='round';c.lineCap='round';
    glow(c,...jet,19,'#7cfff599');oval(c,...jet,7,6+Math.sin(time*7),'#bafffa');
    for(const f of faces)path(c,f.points,palette[f.color]||f.color,f.edge);
    line(c,...smile[0],...smile[1],'#8dfff1',1.4);
    line(c,...smile[1],...smile[2],'#8dfff1',1.4);
    glow(c,...tip,10,'#ffc46899');oval(c,tip[0]-1,tip[1]-1,2,2,'#fffbc3');
    c.restore();
    return {x,y:top-10};
  }
  function drawProbe(c,quest,time,effects=true,camera=PROBE){
    const {pose,faces,screen,tip,lamp,fault}=Probe.project(quest,camera);
    const repair=quest.stage==='repairing',active=pose.online;
    c.save();
    oval(c,0,13,65,22,'#0a202b55');
    c.lineJoin='round';c.lineWidth=1.2;
    if(pose.sparks&&effects)c.translate(Math.sin(time*36)*2,0);
    for(const f of faces)path(c,f.points,f.color,f.edge);
    c.textAlign='center';c.font='bold 8px sans-serif';c.fillStyle=lamp;
    c.fillText(active?'SIGMA 01':repair?'REPAIR':'OFFLINE',screen[0],screen[1]+3,37);
    if(pose.damage>.25){
      const [x,y]=fault;
      line(c,x-6,y-9,x+4,y+2,'#102830',2);line(c,x+4,y+2,x-2,y+10,'#102830',2);
    }
    if(active&&effects){
      glow(c,tip[0],tip[1],17,'#baffac77');
      for(let i=0;i<3;i++)ring(c,tip[0],tip[1],14+(time*15+i*12)%36,'#c9ffc54d',1);
    }
    if(pose.sparks&&effects)for(let i=0;i<10;i++){
      const phase=(time*2+i*.17)%1,a=i*2.4,x=Math.cos(a)*phase,y=Math.sin(a)*phase;
      line(c,fault[0]+x*12,fault[1]+y*12,fault[0]+x*45,fault[1]+y*45,'#ffce7fcc',1.5);
    }
    if(pose.smoke&&effects){
      c.save();
      for(let i=0;i<6;i++){
        const f=(time*.22+i/6)%1;
        c.globalAlpha=(1-f)*pose.smoke*.55;
        oval(c,fault[0]+Math.sin(i*2+f*4)*14,fault[1]-f*105,8+f*17,9+f*14,'#29414b');
      }
      c.restore();
    }
    if(repair){const r=pose.progress;ring(c,0,-25,62,'#8aefe47a',2);for(const x of [-75,75]){line(c,x,18,x*.65,-22,'#9bbfbd',6);line(c,x*.65,-22,x*.35,-35-Math.sin(r*12)*8,'#d1dcca',5);oval(c,x*.35,-35-Math.sin(r*12)*8,5,5,'#b9fff0');}if(effects)glow(c,0,-28,60,'#80eedf22');}
    c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle=quest.stage==='complete'?'#d9ffad':'#f4d4a2';c.fillText(quest.stage==='complete'?'탐사기 복구 완료':quest.stage==='collecting'?'고장 난 탐사기':'SIGMA / 신호 탐사기',0,55);
    c.restore();
  }
  class Renderer{
    constructor(canvas,radar,game){
      this.canvas=canvas;this.ctx=canvas.getContext('2d',{alpha:false});if(!this.ctx)throw Error('Canvas 2D 화면을 사용할 수 없어요. 최신 브라우저로 열어주세요.');
      this.radar=radar;this.rctx=radar?.getContext('2d');this.game=game;this.width=1;this.height=1;this.dpr=1;this.zoom=1;this.pan={x:0,y:0};this.camera={...game.state.player};this.mode=game.state.mode;this.mouse=null;this.particles=[];this.rings=[];this.time=0;this.frameMs=16.67;this.jumpHeight=0;this.yaw=0;this.shake=0;this.radarTime=0;this.landscape=new Landscape();
      this.immersive=!(root.matchMedia?.('(prefers-reduced-motion: reduce)').matches);this.intensity=.55;this.haptics=false;
      try{const prefs=JSON.parse(root.localStorage?.getItem('justgame-2d-effects')||'null');if(prefs){this.immersive=prefs.enabled!==false;this.intensity=clamp(Number(prefs.intensity)||0,0,1);this.haptics=prefs.haptics===true;}}catch(e){}
      this.celebrations=[];this.resize();this.reset();
    }
    resize(){const rect=this.canvas.getBoundingClientRect?.()||{width:this.canvas.width,height:this.canvas.height};this.width=Math.max(1,rect.width);this.height=Math.max(1,rect.height);this.dpr=clamp(root.devicePixelRatio||1,1,2);this.canvas.width=Math.round(this.width*this.dpr);this.canvas.height=Math.round(this.height*this.dpr);this.zoom=this.width<600?.8:1;}
    reset(preserveCelebrations=false){
      this.mode=this.game.state.mode;this.yaw=0;this.pitch=.55;this.spaceCamera=null;this.planetTags=[];this.siteTags=[];
      this.camera={...(this.mode==='space'?this.game.state.ship:this.game.state.player)};this.pan={x:0,y:0};
      // Keep the first conversation tappable on narrow screens. Normal pan
      // decay hands the camera back to the player as soon as they walk.
      const guide=this.game.trainingStep===0&&this.game.trainingNpc();
      if(guide){
        const dx=guide.x-this.camera.x,room=this.width/(2*this.scale)-50;
        if(Math.abs(dx)>room&&Math.abs(dx)<=2*room&&Math.abs(guide.y-this.camera.y)<this.height/(4*this.scale)){
          this.pan.x=dx/2;this.camera.x+=this.pan.x;
        }
      }
      this.mouse=null;this.particles=[];this.rings=[];if(!preserveCelebrations)this.celebrations=[];this.shake=0;
    }
    get scale(){return this.zoom*(this.mode==='space'?.7:1);}
    project(x,y,z){
      if(this.mode==='space')return (this.spaceCamera||new Flight.Camera(this)).project(x,y,z);
      const a=(x-this.camera.x)*this.scale+this.width*.5,b=(y-this.camera.y)*this.scale+this.height*.53;return{x:a,y:b,visible:a>-100&&a<this.width+100&&b>-100&&b<this.height+100,depth:y};}
    mineralAt(x,y){
      if(this.mode!=='surface')return null;
      const point=this.unproject(x,y);
      let front=null;
      for(const node of this.game.world().nodes){
        if((!front||front.y<=node.y)&&
           Minerals.hit(node,this.camera,point.x,point.y))front=node;
      }
      return front;
    }
    get guideTime(){return this.immersive&&this.intensity>0?this.time:0;}
    surfaceAt(x,y){return this.pickSurface(x,y)?.entity||null;}
    pickSurface(x,y,pressed){
      if(this.mode!=='surface')return null;
      // Keep the visible moth under a short tap even if its wing folds before release.
      if(pressed?.species==='mistmoth'&&this.game.world().creatures.includes(pressed))return {entity:pressed};
      const point=this.unproject(x,y),ore=this.mineralAt(x,y);
      let front=ore?{entity:ore}:null;
      // Use the same back-to-front order as the surface drawing.
      for(const b of this.game.world().buildings){
        if(front&&b.y<front.entity.y)continue;
        if(b.type==='habitat'&&Habitat.hit(b,this.camera,point))front={entity:b};
        if(b.type==='solar'&&SolarPanel.hit(b,this.camera,point))front={entity:b};
        if(b.type==='beacon'&&Beacon.hit(b,this.camera,point))front={entity:b};
        if(b.type==='workbench')front=Workbench.pick(b,this.camera,point)||front;
      }
      for(const r of this.game.world().relics){
        if((!front||r.y>=front.entity.y)&&Relic.hit(r,this.camera,point))front={entity:r};
      }
      for(const n of this.game.world().creatures){
        const model=lifeModels[n.species];
        if(model&&(!front||n.y>=front.entity.y)&&model.hit(n,this.camera,this.guideTime,point))front={entity:n};
      }
      const probe=this.game.probeEntity();
      if(probe&&!this.game.probeCinematic&&(!front||probe.y>=front.entity.y)&&
         Probe.hit(this.game.state.probeQuest,this.camera,point))front={entity:probe};
      const guide=this.game.trainingNpc()||this.game.questNpc();
      if(guide&&!this.game.probeCinematic&&(!front||guide.y>=front.entity.y)&&
         Lumi.hit(guide,this.camera,this.guideTime,point))return {entity:guide};
      return front;
    }
    labelPoint(e){
      if(lifeModels[e.species]){
        const shape=lifeModels[e.species].project(e,this.camera,this.guideTime);
        return this.project(e.x+shape.labelX,e.y+shape.top-(this.game.state.met.includes(e.species)?14:0));
      }
      if(e.id===PROBE.id){
        const shape=Probe.project(this.game.state.probeQuest,this.camera);
        return this.project(e.x+shape.tip[0],e.y+shape.top);
      }
      if(e.type==='biomass'){
        const parts=Minerals.project(e,Minerals.view(e,this.camera));
        let top=0,left=Infinity,right=-Infinity;
        for(const part of parts)if(part.material==='petal'){
          for(const face of part.faces)for(const p of face.points){
            top=Math.min(top,p.y);left=Math.min(left,p.x);right=Math.max(right,p.x);
          }
        }
        return this.project(e.x+(left+right)*.5*e.size,e.y+top*e.size);
      }
      if(this.mode==='surface'&&this.game.world().relics.includes(e)){
        const shape=Relic.project(e,this.camera);
        return this.project(e.x+shape.labelX,e.y+shape.top);
      }
      if(e.type==='workbench'||e.type==='solar'||e.type==='beacon'){
        const shape=(e.type==='beacon'?Beacon:e.type==='solar'?SolarPanel:Workbench).project(e,this.camera);
        return this.project(e.x+shape.labelX,e.y+shape.top);
      }
      if(e.type!=='habitat')return this.project(e.x,e.y-65);
      const roof=roofBounds(e,this.camera);
      if(roof)return this.project((roof.left+roof.right)/2,roof.top);
      const shape=Habitat.project(e,this.camera);
      return this.project(e.x,e.y+Math.min(shape.top,shape.mast[1]-6));
    }
    siteAt(x,y){
      const tag=this.siteTags.find(t=>(x>=t.x&&x<=t.x+t.width&&y>=t.y&&y<=t.y+t.height)||Math.hypot(x-t.cx,y-t.cy)<=t.r);
      return tag?.site||null;
    }
    planetAt(x,y){
      const tag=this.planetTags.find(t=>x>=t.x&&x<=t.x+t.width&&y>=t.y&&y<=t.y+t.height);
      return tag?.p||this.spaceCamera?.pick(x,y)||null;
    }
    unproject(x,y){
      if(this.mode==='space')return (this.spaceCamera||new Flight.Camera(this)).unproject(x,y);
      return{x:(x-this.width*.5)/this.scale+this.camera.x,y:(y-this.height*.53)/this.scale+this.camera.y};}
    input(keys){
      const input={up:!!keys.up,down:!!keys.down,left:!!keys.left,right:!!keys.right,run:!!keys.run,interact:!!keys.interact};
      if(this.game.state.mode==='space')Object.assign(input,{yaw:this.yaw,ascend:!!keys.ascend,descend:!!keys.descend});
      return input;
    }
    orbit(dx,dy){
      if(this.mode==='space'){
        this.yaw=(this.yaw-dx*.007)%TAU;
        this.pitch=clamp(this.pitch+dy*.005,-1.28,1.39);
        return;
      }
      this.pan.x=clamp(this.pan.x-dx/this.scale,-650,650);this.pan.y=clamp(this.pan.y-dy/this.scale,-650,650);}
    zoomBy(delta){this.zoom=clamp(this.zoom*Math.exp(-delta*.001),.5,1.7);}
    toggleView(){this.yaw=0;this.pitch=.55;this.pan={x:0,y:0};this.zoom=this.zoom>1?.8:1.3;return this.zoom>1;}
    setImmersive(value){this.immersive=!!value;if(!this.immersive)this.celebrations=[];this.storeSettings();}
    storeSettings(){try{root.localStorage?.setItem('justgame-2d-effects',JSON.stringify({enabled:this.immersive,intensity:this.intensity,haptics:this.haptics}));}catch(e){}}
    pulse(pattern){if(this.immersive&&this.haptics)try{root.navigator?.vibrate?.(pattern);}catch(e){}}
    stopHaptics(){if(this.haptics)try{root.navigator?.vibrate?.(0);}catch(e){}}
    celebrateLevel(level){
      if(!this.immersive||this.intensity<=0||!Number.isInteger(level)||level<2||level>root.OrbitCore.MAX_LEVEL)return;
      if(this.celebrations.length>=root.OrbitCore.MAX_LEVEL-1)return;
      const last=this.celebrations.at(-1);
      this.celebrations.push({level,age:last?last.age-2.4:0});
    }
    drawFireworks(c,dt){
      if(!this.immersive||this.intensity<=0){this.celebrations=[];return;}
      const colors=['#ffcf77','#9cf5cf','#ffa9ca','#acd9ff','#e3bdff'];
      for(const celebration of this.celebrations){
        celebration.age+=dt;const age=celebration.age;if(age<0||age>=2.4)continue;
        c.save();
        for(let burst=0;burst<3;burst++){
          const t=age-burst*.23;if(t<0||t>1.6)continue;
          const x=this.width*[.28,.72,.5][burst],y=this.height*(this.width<600?[.56,.58,.48]:[.3,.28,.22])[burst],radius=Math.min(this.width*.18,120)*(1-Math.exp(-t*2.8));
          const count=16+Math.round(16*this.intensity);c.globalAlpha=Math.max(0,1-t/1.6);
          for(let i=0;i<count;i++){
            const angle=i/count*TAU+burst+.15*celebration.level,color=colors[(i+burst)%colors.length],reach=radius*(i%2?.82:1);
            const px=x+Math.cos(angle)*reach,py=y+Math.sin(angle)*reach+t*t*24;
            line(c,px-Math.cos(angle)*8,py-Math.sin(angle)*8,px,py,color,2);oval(c,px,py,2.2,2.2,color);
          }
        }
        c.globalAlpha=Math.min(1,age*5,Math.max(0,(2.4-age)*2));c.textAlign='center';c.font='bold '+(this.width<600?22:30)+'px sans-serif';c.fillStyle='#f5ffd9';c.shadowColor='#123344';c.shadowBlur=8;
        c.fillText('LEVEL UP! · Lv.'+celebration.level,this.width*.5,this.height*(this.width<600?.62:.43)-Math.min(age,1)*8);c.restore();
      }
      this.celebrations=this.celebrations.filter(v=>v.age<2.4);
    }
    effect(e){
      const s=this.game.state,a=s.mode==='surface'?s.player:s.ship,x=e.x??a.x,y=e.y??a.y;
      if(['scan','friend','build','rest','relic','land','launch'].includes(e.kind))this.rings.push({x,y,age:0,kind:e.kind,color:e.color||'#c3f379'});
      if(['mine','break','collect','build','friend','relic'].includes(e.kind))for(let i=0;i<(e.kind==='break'?20:8);i++){const angle=i*2.4+this.time;this.particles.push({x,y:y-14,vx:Math.cos(angle)*55,vy:Math.sin(angle)*45-25,age:0,color:e.color||'#ddfcb5',size:e.kind==='break'?5:3});}
      if(this.particles.length>160)this.particles.splice(0,this.particles.length-160);if(this.rings.length>16)this.rings.shift();
      if(e.kind==='break'){this.shake=3;this.pulse(25);}if(e.kind==='land'||e.kind==='launch')this.reset(true);
    }
    worldTransform(c){c.translate(this.width*.5,this.height*.53);c.scale(this.scale,this.scale);c.translate(-this.camera.x,-this.camera.y);}
    trainingStation(c){
      const stage=this.game.trainingStep??0,t=this.time;
      c.fillStyle='#081321';c.fillRect(-2900,-2900,5800,5800);
      const random=rand(527);for(let i=0;i<190;i++){const x=(random()-.5)*4400,y=(random()-.5)*3500;oval(c,x,y,i%8===0?2:1,i%8===0?2:1,i%3?'#baddea66':'#f3f4ca99');}
      glow(c,1130,-540,510,'#24759233');drawPlanet(c,PLANETS[0],1120,-500,270,t);
      // A bounded deck, outer hull, and room colors make this a separate place.
      box(c,-787,-358,1594,1080,52,'#020b16','#426074');
      box(c,-770,-340,1560,1040,44,'#162b3a','#87c6d0');
      box(c,-747,-313,1514,990,32,'#203847','#3c5c6c');
      for(let x=-720;x<750;x+=60)line(c,x,-280,x,650,'#62869514',1);
      for(let y=-280;y<650;y+=60)line(c,-720,y,740,y,'#62869514',1);
      for(let x=-695;x<=700;x+=85){box(c,x,-329,35,5,2,'#a4ece5');box(c,x,684,35,5,2,'#4d92a6');}
      const rooms=[
        {x:-705,y:-35,w:465,h:345,n:'01',name:'루미의 접수대',sub:'WELCOME / 이동 · 대화',color:'#87eee2',active:stage===0},
        {x:215,y:-170,w:500,h:475,n:'02',name:'자원 실습실',sub:'MINING / 채굴 · 스캔',color:'#83d7f2',active:stage===1||stage===2},
        {x:215,y:350,w:500,h:290,n:'03',name:'건설 실습실',sub:'BUILD / 첫 번째 보금자리',color:'#f5c87a',active:stage===3},
        {x:-700,y:370,w:410,h:280,n:'04',name:'생태 실습실',sub:'LIFE / 새로운 친구',color:'#bae589',active:stage===4},
        {x:-200,y:-225,w:365,h:430,n:'05',name:'비행 격납고',sub:'FLIGHT / 우주로 출발',color:'#a1bdfc',active:stage>=5}
      ];
      for(const r of rooms){
        box(c,r.x,r.y,r.w,r.h,22,r.active?'#243f50':'#182e3e',r.color+(r.active?'dd':'50'));
        box(c,r.x+15,r.y+15,31,28,7,r.color);c.textAlign='center';c.font='bold 13px sans-serif';c.fillStyle='#18313b';c.fillText(r.n,r.x+30,r.y+34);
        c.textAlign='left';c.fillStyle=r.color;c.font='bold 17px sans-serif';c.fillText(r.name,r.x+56,r.y+34);
        c.font='10px sans-serif';c.fillStyle='#99b6c6';c.fillText(r.sub,r.x+20,r.y+61);
        if(r.active){c.font='bold 10px sans-serif';c.textAlign='right';c.fillStyle=r.color;c.fillText('● 현재 실습',r.x+r.w-18,r.y+32);}
      }
      c.textAlign='left';c.fillStyle='#d7edf2';c.font='bold 23px sans-serif';c.fillText('SIGMA / EXPLORER ACADEMY',-690,-252);
      c.font='12px sans-serif';c.fillStyle='#87b7c8';c.fillText('시그마 탐험가 훈련 기지   ·   지상 실습 → 모의 비행 → 정식 탐험',-690,-225);
      // Glowing approach route and arrival airlock.
      box(c,-687,100,102,105,15,'#1b4553','#92e5df');c.textAlign='center';c.fillStyle='#b8efe8';c.font='10px sans-serif';c.fillText('ARRIVAL',-636,221);
      for(let x=-563;x<-390;x+=32){path(c,[[x,139],[x-7,132],[x-7,146]],'#87eee2'+(stage===0?'bd':'40'));}
      box(c,-496,35,108,32,8,'#345664','#94bcc1');box(c,-485,40,31,18,3,'#81e5e2');box(c,-447,40,42,18,3,'#1b3c4a');
      // The gold build pad is always empty of resources.
      c.setLineDash([10,7]);c.strokeStyle='#f5c87a99';c.lineWidth=2;c.strokeRect(270,410,370,175);c.setLineDash([]);
      if(!this.game.world().buildings.length){c.textAlign='center';c.fillStyle='#f5cf8a90';c.font='bold 32px sans-serif';c.fillText('⌂',450,505);c.font='11px sans-serif';c.fillText('이 안에 집을 지어보세요',450,540);}
      for(const [x,y]of[[-655,575],[-620,615],[-352,590]]){oval(c,x,y,25,14,'#74b8852a');line(c,x,y,x,y-22,'#98c39d',3);oval(c,x-7,y-17,10,5,'#92bc86');oval(c,x+6,y-26,9,5,'#bad796');}
    }
    surface(c,dt){
      const g=this.game,s=g.state,p=g.planet(),w=g.world();
      c.save();this.worldTransform(c);
      if(s.training){
        this.trainingStation(c);
        oval(c,0,15,111,72,'#203748');ring(c,0,0,155,'#80d4ff50',1.5);
      }else{
        this.landscape.draw(c,this,p,w,s.player);
        c.setLineDash([12,10]);c.strokeStyle=p.light+'66';c.lineWidth=2;c.strokeRect(-WORLD_LIMIT,-WORLD_LIMIT,WORLD_LIMIT*2,WORLD_LIMIT*2);c.setLineDash([]);
        landingPad(c,p,this.time);
      }
      if(g.moveTarget){ring(c,g.moveTarget.x,g.moveTarget.y,10+Math.sin(this.time*5)*2,'#edf7c7',1.5);}
      const nearest=g.nearest(),sample=g.surveyNode(),actors=[{kind:'ship',x:0,y:0},...w.nodes.filter(n=>n.hp>0).map(n=>({x:n.x,y:n.y,id:n.id,type:n.type,node:n,kind:'node'})),...w.buildings.map(b=>({x:b.x,y:b.y,id:b.id,building:b,kind:'building'})),...w.relics.map(r=>({x:r.x,y:r.y,id:r.id,relic:r,kind:'relic'})),...w.creatures.map(v=>({...v,source:v,kind:'creature'})),{...s.player,kind:'player'}];
      const friend=s.training&&g.trainingStep===4&&g.waypoint&&w.creatures.find(n=>n.species==='mossling');
      const solar=g.solarSource();
      const studied=g.selectedBuild==='beacon'||w.buildings.some(b=>b.type==='beacon')
        ?w.relics.filter(r=>s.relics.includes(r.id)).length:0;
      const instructor=g.trainingNpc()||g.questNpc(),probe=g.probeEntity();
      if(probe)actors.push({...probe,kind:'probe'});
      if(instructor)actors.push({...instructor,kind:'npc'});
      actors.sort((a,b)=>a.y-b.y);
      for(const a of actors){
        const pos=this.project(a.x,a.y);
        if(!pos.visible&&!((a.building||a.relic||a.kind==='probe'||a.kind==='npc'||lifeModels[a.species])&&pos.x>=-110*this.scale&&pos.x<=this.width+110*this.scale&&
            pos.y>=-50*this.scale&&pos.y<=this.height+190*this.scale))continue;
        c.save();c.translate(a.x,a.y);
        if(['player','node','creature','building','probe','npc'].includes(a.kind)){
          const scale=a.kind==='building'||a.kind==='probe'?2:1;
          oval(c,10,7,25*scale,9*scale,'#10263e46');oval(c,3,5,15*scale,6*scale,'#0e293c47');
        }
        if(a.kind==='node'&&(a.type==='crystal'||a.type==='iron'))glow(c,0,-18,a.type==='crystal'?78:45,a.type==='crystal'?p.accent+'16':p.light+'0c');
        if(a.kind==='creature')glow(c,0,-20,48,p.light+'0a');
        if(lifeModels[a.species]){
          if(a.source===friend||nearest?.entity===a.source){
            c.save();c.scale(1,.56);
            ring(c,0,4,a.source===friend?36+Math.sin(this.time*3)*4:35,p.accent,3);
            c.restore();
          }
        }else if(!a.relic&&nearest?.entity?.id===a.id&&a.id){ring(c,0,2,a.kind==='building'?66:35,p.accent+'bb',1.5);}
        if(a.kind==='ship'){if(!g.flight)ship(c,this.time,false,false,0,s.shipParts);else{const h=Motion.flightPose(g.flight.kind,g.flight.motion||Motion.DEFAULTS[g.flight.kind],g.flight.age/g.flight.duration).rise;oval(c,0,28,72-h*30,22-h*9,'#05182455');}}
        if(a.kind==='node'){
          if(sample===a.node){
            const r=42*a.node.size;
            c.save();c.scale(1,.56);c.strokeStyle='#ffe197';c.lineWidth=3;
            for(let i=0;i<4;i++){
              c.beginPath();c.arc(0,0,r,i*TAU/4-.42,i*TAU/4+.42);c.stroke();
            }
            c.restore();
          }
          resource(c,a.node,this.time,this.camera);
        }
        if(a.kind==='building'){
          const b=a.building;
          building(c,b,this.immersive&&this.intensity>0?this.time:0,s.met,s.time,this.camera,s.player,b===solar?s.fuel:b.type==='beacon'?studied:null);
        }
        if(a.kind==='probe'){
          if(g.probeCinematic){
            // Even at maximum phone zoom keep the folding receiver in frame.
            const scale=Math.min(1.65,Math.max(1,(this.height*.53-12)/this.scale-10)/145);
            c.scale(scale,scale);
          }else if(s.player.y<a.y&&Probe.hit(s.probeQuest,this.camera,{x:s.player.x,y:s.player.y-20})){
            c.globalAlpha=.38;
          }
          drawProbe(c,s.probeQuest,this.time,this.immersive&&this.intensity>0,this.camera);
        }
        if(a.kind==='creature'){
          const rare=SPECIES[a.species].home;
          if(rare){
            glow(c,0,-20,62,SPECIES[a.species].color+'55');
            for(let i=0;i<3;i++){
              const theta=i*TAU/3+(this.immersive?this.time*.8:0),x=Math.cos(theta)*41,y=Math.sin(theta)*22-28;
              path(c,[[x,y-5],[x+2.5,y],[x,y+5],[x-2.5,y]],'#fff2a8');
            }
          }
          if(lifeModels[a.species])drawSurfaceFriend(c,a.source,this.camera,this.guideTime,s.player,s.met.includes(a.species));
          else creature(c,a.species,this.time+a.phase,1,s.met.includes(a.species),p);
        }
        if(a.kind==='player'&&!g.flight)astronaut(c,this.time,g.moving,s.player.angle,g.beam,s.equippedTool,s.toolTiers[s.equippedTool],p);
        if(a.kind==='npc'){
          const label=drawLumi(c,a,this.camera,this.guideTime,s.player);
          c.translate(label.x,label.y);
          c.fillStyle='#dfffff';c.font='bold 12px sans-serif';c.textAlign='center';c.fillText(s.training?'교관 루미 · 대화':s.probeQuest.stage==='complete'?'루미 · 별빛의 메아리':'루미 · 탐사기 복구 임무',0,0);
          if(g.trainingStep===0){box(c,-93,-56,186,32,12,'#b9f3ed');c.fillStyle='#123946';c.font='bold 12px sans-serif';c.fillText('여기로 와서 인사해 주세요!',0,-35);}
        }
        if(a.kind==='relic'){
          const action=g.relicAction(a.id);
          const marked=g.waypoint?.x===a.x&&g.waypoint.y===a.y;
          if(action!=='signal'&&(marked||nearest?.entity===a.relic)){
            c.beginPath();c.ellipse(0,2,54+(marked?Math.sin(this.time*3)*3:0),26,0,0,TAU);
            c.strokeStyle=p.accent;c.lineWidth=marked?3:1.5;c.stroke();
          }
          starRelic(c,p,this.immersive&&this.intensity>0?this.time:0,action==='signal',action==='read',a.relic,this.camera,s.player);
        }
        c.restore();}
      if(!s.training&&s.signals.length&&!g.flight){
        c.save();c.translate(s.player.x-(Math.cos(s.player.angle)<0?-1:1)*43+Math.sin(this.time*1.75)*5,s.player.y-54);starDrone(c,this.time,s.signals.length,p);c.restore();
      }
      if(g.flight)animatedShip(c,g.flight,this.time,s.shipParts);
      if(g.beam&&g.beam.hit){const b=g.beam,t=clamp((1-b.life/b.duration-b.motion.impact)/(1-b.motion.impact),0,1);c.save();c.globalAlpha=(1-t)*.7;c.translate(b.x,b.y-20);c.rotate(s.player.angle);c.beginPath();c.arc(-12,0,24+t*18,-1.15,1.15);c.strokeStyle=b.tool==='sword'?'#b7efff':b.tool==='axe'?'#d2fa92':'#ffe1a5';c.lineWidth=5*(1-t)+1;c.stroke();c.restore();}
      if(g.scanRing){const t=g.scanRing.age;c.globalAlpha=Math.max(0,1-t/2);ring(c,g.scanRing.x,g.scanRing.y,t*g.scanRing.radius/2,p.accent,3);c.globalAlpha=1;}
      if(g.waypoint&&(!g.waypoint.id||g.waypoint.id!==g.signalTarget()?.id)){
        const t=friend||g.waypoint,site=w.relics.find(r=>r.x===t.x&&r.y===t.y);
        const marked=site||friend;
        if(!marked)ring(c,t.x,t.y,36+Math.sin(this.time*3)*4,p.accent,3);
        if(!(s.training&&g.trainingStep===0)&&!(marked&&nearest?.entity===marked)){
          const shape=site?Relic.project(site,this.camera):friend&&Mossling.project(friend,this.camera,this.guideTime);
          const x=t.x+(shape?shape.labelX:0),y=t.y+(shape?shape.top-8:-66);
          if(!shape)line(c,x,t.y-11,x,y-12,p.accent,2);
          path(c,[[x-8,y-10],[x+8,y-10],[x,y]],p.accent);
          c.fillStyle='#f2ffd7';c.font='bold 11px sans-serif';c.textAlign='center';c.fillText(g.waypoint.label||'목표',x,y-21);
        }
      }
      if(g.selectedBuild){const target=this.mouse||{x:s.player.x+Math.cos(s.player.angle)*105,y:s.player.y+Math.sin(s.player.angle)*105},valid=g.canPlace(g.selectedBuild,target.x,target.y).ok;c.globalAlpha=.65;c.save();c.translate(target.x,target.y);building(c,{type:g.selectedBuild,x:target.x,y:target.y},this.time,s.met,s.time,this.camera,null,g.selectedBuild==='beacon'?studied:null);ring(c,0,5,BUILDINGS[g.selectedBuild].radius+8,valid?'#d2ff99':'#ff9b8e',3);c.restore();c.globalAlpha=1;}
      this.drawEffects(c,dt);c.restore();
      if(!s.training&&this.immersive&&this.intensity>0)this.atmosphere(c,p);
      this.waypointArrow(c);
    }
    atmosphere(c,p){
      const t=this.time,wind=p.id==='solara',fall=p.id==='nix',fire=p.id==='ember',violet=p.id==='prisma';
      const random=rand(p.seed+25);
      c.save();
      const n=Math.min(120,Math.ceil(this.width*this.height/8400)+16);
      for(let i=0;i<n;i++){
        const z=.45+random(),phase=random()*TAU;
        const x=((random()*this.width+t*(wind?66:8)*z+Math.sin(t+phase)*9-this.camera.x*this.scale*z)%this.width+this.width)%this.width;
        const y=((random()*this.height+t*(fall?39:wind?6:fire?-33:-11)*z-this.camera.y*this.scale*z)%this.height+this.height)%this.height;
        c.globalAlpha=(.58+.33*Math.sin(t*1.8+phase))*this.intensity;
        if(wind){line(c,x,y,x+random()*24,y+1,'#ffe3a0',1);continue;}
        const color=fire?'#ffae58':fall?'#ffffff':violet?'#fcceff':'#eeff90';
        if(i%4===0)glow(c,x,y,10*z,color+'88');
        oval(c,x,y,z*1.45,z*1.55,color);
        if(violet&&i%5===0){line(c,x-4,y,x+4,y,color,1);line(c,x,y-5,x,y+5,color,1);}
      }
      c.restore();
    }
    space(c){
      Flight.render(c,this,{path,glow,line,oval,ring,box,drawPlanet,drawCluster});
    }
    drawEffects(c,dt){
      const step=this.game.paused?0:dt;
      for(const p of this.particles){p.age+=step;p.x+=p.vx*step;p.y+=p.vy*step;p.vy+=55*step;if(this.immersive){c.globalAlpha=Math.max(0,1-p.age/.85);box(c,p.x,p.y,p.size,p.size,1,p.color);}}c.globalAlpha=1;this.particles=this.particles.filter(p=>p.age<.85);
      for(const r of this.rings){r.age+=step;if(this.immersive){c.globalAlpha=Math.max(0,1-r.age);ring(c,r.x,r.y,20+r.age*80,r.color,2);}}c.globalAlpha=1;this.rings=this.rings.filter(r=>r.age<1);
    }
    waypointInView(p){return p.x>50&&p.x<this.width-50&&p.y>165&&p.y<this.height-145;}
    waypointArrow(c){const w=this.game.waypoint;if(!w)return;const p=this.project(w.x,w.y);if(this.waypointInView(p))return;const dx=p.x-this.width/2,dy=p.y-this.height/2,angle=Math.atan2(dy,dx),x=clamp(this.width/2+Math.cos(angle)*this.width*.39,42,this.width-42),y=clamp(this.height/2+Math.sin(angle)*this.height*.29,180,this.height-150);c.save();c.translate(x,y);c.rotate(angle);path(c,[[12,0],[-8,-7],[-4,0],[-8,7]],'#edffc4','#548976');c.restore();c.fillStyle='#ebf8de';c.font='11px sans-serif';c.textAlign='center';c.fillText(Math.round(dist(this.game.state.player,w))+'m',x,y+23);}
    screenFx(c,mode){
      // A restrained vignette and horizon bloom unify the flat illustrations.
      const horizon=c.createLinearGradient(0,0,0,this.height);horizon.addColorStop(0,mode==='space'?'#6fa4e00b':'#f4e7b30b');horizon.addColorStop(.38,'transparent');horizon.addColorStop(1,mode==='space'?'#02081716':'#071b2018');c.fillStyle=horizon;c.fillRect(0,0,this.width,this.height);
      const edge=c.createRadialGradient(this.width*.5,this.height*.46,Math.min(this.width,this.height)*.2,this.width*.5,this.height*.46,Math.max(this.width,this.height)*.75);edge.addColorStop(0,'transparent');edge.addColorStop(.7,'transparent');edge.addColorStop(1,mode==='space'?'#02071648':'#04191d30');c.fillStyle=edge;c.fillRect(0,0,this.width,this.height);
    }
    drawRadar(){if(!this.rctx)return;const c=this.rctx,w=this.radar.width,h=this.radar.height,g=this.game,s=g.state,a=s.mode==='space'?s.ship:s.player,k=s.mode==='space'?.045:.095;c.clearRect(0,0,w,h);box(c,0,0,w,h,10,'#0e252f');c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
      if(this.yaw){c.translate(w/2,h/2);c.rotate(-this.yaw);c.translate(-w/2,-h/2);}
      const point=(x,y,r,color)=>oval(c,w/2+(x-a.x)*k,h/2+(y-a.y)*k,r,r,color);if(s.mode==='space'){
        for(const p of PLANETS)point(p.x,p.y,Math.max(3,p.r*k),p.color);
        for(const site of g.orbitSites())point(site.x,site.y,3,site.id==='ore'?'#ffca72':'#8bf6ee');
      }else{point(0,0,4,'#fff4b3');for(const n of g.world().nodes)if(n.hp>0)point(n.x,n.y,1.5,n.type==='crystal'?'#b9d4f3':'#91ae99');for(const v of g.world().creatures)point(v.x,v.y,2.5,'#d5eea0');for(const b of g.world().buildings)point(b.x,b.y,3,'#84d5e1');if(g.waypoint)point(g.waypoint.x,g.waypoint.y,4,'#f5cc85');}point(a.x,a.y,3.5,'#efffda');c.restore();}
    draw(dt=.016){
      dt=clamp(Number(dt)||.016,0,.1);this.frameMs=this.frameMs*.94+dt*1000*.06;const s=this.game.state;if(this.mode!==s.mode)this.reset(true);if(!this.game.paused)this.time+=dt;
      const actor=this.game.probeCinematic?{x:PROBE.x,y:PROBE.y+10}:this.game.flight?{x:0,y:-75}:s.mode==='space'?s.ship:s.player;if(this.game.flight||this.game.probeCinematic)this.pan={x:0,y:0};if(this.game.moving){this.pan.x*=Math.exp(-dt*3);this.pan.y*=Math.exp(-dt*3);}const response=1-Math.exp(-dt*10);this.camera.x+=(actor.x+this.pan.x-this.camera.x)*response;this.camera.y+=(actor.y+this.pan.y-this.camera.y)*response;
      const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.save();if(this.immersive&&this.shake>0){c.translate(Math.sin(this.time*50)*this.shake*this.intensity,Math.cos(this.time*63)*this.shake*this.intensity);this.shake=Math.max(0,this.shake-dt*12);}
      const destination=this.game.flight?.kind==='launch'?s.planet:this.game.travel?.planet;
      if(destination)Flight.prepare(this.globes??=new Map(),PLANETS.find(p=>p.id===destination));
      if(s.mode==='surface')this.surface(c,dt);else this.space(c,dt);this.screenFx(c,s.mode);c.restore();this.drawFireworks(c,dt);this.radarTime+=dt;if(this.radarTime>.15){this.drawRadar();this.radarTime=0;}
    }
  }
  function drawPreview(canvas){const g=new Game();g.state.player={x:70,y:115,angle:0};g.world().buildings.push({type:'habitat',x:220,y:0,level:1},{type:'solar',x:270,y:120});const friend=g.world().creatures[0];friend.x=130;friend.y=150;g.state.met.push(friend.species);const r=new Renderer(canvas,null,g);r.zoom=.9;r.camera={x:80,y:60};r.time=1.2;r.draw(0);return r;}
  root.OrbitRenderer={Renderer,drawPlanet,creature,drawPreview};
  root.Orbit2D={Renderer,roofBounds,exhibitScene,starDrone,starRelic,solarGlass,toolPreview,drawProbe,ship,animatedShip,astronaut,building,resource,drawPreview};
  if(typeof module!=='undefined')module.exports=root.Orbit2D;
})(typeof globalThis!=='undefined'?globalThis:this);
