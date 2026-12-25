(function(root){
  'use strict';
  const {rand,clamp,siteDistance,SITE_REACH,ORE,ORE_HP,rareVein}=root.OrbitCore;
  const tau=Math.PI*2;

  // Fixed mineral seams on a rotating, irregular polyhedron. Each hit uncovers a brighter core.
  function asteroid(){
    const random=rand(1844),faces=[],rows=[];
    for(let j=0;j<4;j++){
      rows.push(Array.from({length:10},(_,i)=>{
        const a=(i+(j%2)*.42)*tau/10,r=(j===0||j===3?24:40)*(.84+random()*.29);
        return [Math.cos(a)*r,Math.sin(a)*r*.93,(j-1.5)*18+random()*6];
      }));
    }
    const face=(a,b,c)=>{
      const shade=['#354058','#596780','#8996aa','#647088','#455269','#9faab6'][Math.floor(random()*6)];
      faces.push({v:[a,b,c],shade,seam:random()>.69});
    };
    for(let i=0;i<10;i++){
      const n=(i+1)%10;
      face(rows[0][i],[3,0,-36],rows[0][n]);
      face(rows[3][i],rows[3][n],[-3,2,36]);
      for(let j=1;j<4;j++){
        const a=rows[j-1],b=rows[j];
        face(a[i],a[n],b[i]);face(b[i],a[n],b[n]);
      }
    }
    return faces;
  }
  const facets=asteroid();
  function rock(c,point,hp,h,rare){
    const {path,line}=h,faces=[];
    for(const face of facets){
      const v=face.v.map(point),[a,b,d]=v;
      if(v.some(p=>p.depth<=8)||(b.x-a.x)*(d.y-a.y)-(d.x-a.x)*(b.y-a.y)>=0)continue;
      faces.push({...face,v,depth:(a.depth+b.depth+d.depth)/3});
    }
    c.lineJoin='round';c.lineWidth=1;
    for(const {v,shade,seam} of faces.sort((a,b)=>b.depth-a.depth)){
      const [a,b,d]=v;
      path(c,v.map(p=>[p.x,p.y]),shade,shade);
      line(c,a.x,a.y,b.x,b.y,'#e5f5fe42',.8);
      if(!seam)continue;
      const x=(a.x+b.x+d.x)/3,y=(a.y+b.y+d.y)/3;
      const inset=f=>v.map(p=>[x+(p.x-x)*f,y+(p.y-y)*f]);
      path(c,inset(.77),rare?'#312d65':'#352b32');
      path(c,inset(.62),rare?(hp<=2?'#5bffe7':'#35acff'):(hp<=2?'#ffac54':'#d57942'));
      path(c,[[x,y],...inset(.55).slice(0,2)],rare?'#caffff':'#fff2b5');
      if(rare){
        line(c,x,y,b.x,b.y,'#63fff688',1.2);
        if(hp<=2)h.glow(c,x,y,7,'#61eaff93');
      }
      if(hp<ORE_HP)line(c,x,y,d.x,d.y,rare?'#baffff':'#ffce66',1.5);
    }
  }

  // Separate hull sections, a broken solar wing and an exposed truss around the breached bay.
  function wreck(c,point,rooms,h){
    const {path,line,oval,glow}=h,faces=[];
    function panel(vertices,color){
      const v=vertices.map(point);
      if(v.some(p=>p.depth<=8))return;
      faces.push({v,color,depth:v.reduce((sum,p)=>sum+p.depth,0)/v.length});
    }
    function box(x,y,z,w,d,height,top,side='#42536b',end='#2b354d'){
      const X=x+w,Y=y+d,Z=z+height;
      panel([[x,y,z],[X,y,z],[X,Y,z],[x,Y,z]],'#222f41');
      panel([[x,y,z],[X,y,z],[X,y,Z],[x,y,Z]],side);
      panel([[x,Y,z],[X,Y,z],[X,Y,Z],[x,Y,Z]],side);
      for(const e of [x,X])panel([[e,y,z],[e,Y,z],[e,Y,Z],[e,y,Z]],end);
      panel([[x,y,Z],[X,y,Z],[X,Y,Z],[x,Y,Z]],top);
    }
    const pearl='#d4dcd6',rust='#d17b42',steel='#778a94',glass='#33556b';
    for(const side of [-1,1]){
      const y=side>0?10:-45;
      box(-14,y,-2,4,35,4,steel);
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        if(side>0&&i+j>3)continue;
        const x=-33+i*10,a=y+j*10+2,z=-2+(side>0?i*.7:0);
        box(x,a,z,9,9,1,(i+j)%2?'#467ab6':'#325f98');
      }
    }
    box(-69,-10,-10,30,20,20,steel);
    for(const y of [-14,4]){
      box(-79,y,-6,13,10,11,'#586577');
      box(-69,y,-7,4,10,13,rust);
    }
    box(-53,-12,-8,45,24,19,pearl,steel);
    box(-36,-13,-8,6,26,20,rust,'#92563f');
    box(-28,-8,11,24,16,7,steel);
    for(const x of [-24,-19,-14])box(x,-5,18,2,10,1,glass);
    for(const y of [-6,4])box(-1,y,-3,27,2,6,steel);
    box(14,-13,-11,41,26,22,pearl,steel);
    box(18,-14,-12,5,28,24,rust,'#995433');
    box(31,-9,10,20,18,9,pearl,glass);
    box(55,-10,-7,13,20,14,steel);
    box(61,-9,-1,9,18,5,glass);
    box(-5,-4,-13,11,11,14,'#393d50');
    for(const [x,y,z] of [[0,14,13],[12,20,-11],[-44,28,9],[23,39,2],[11,-25,19],[-74,22,8]]){
      box(x,y,z,5,4,4,steel);
    }
    c.lineJoin='round';c.lineWidth=.65;
    for(const face of faces.sort((a,b)=>b.depth-a.depth))
      path(c,face.v.map(p=>[p.x,p.y]),face.color,'#132233aa');
    const mast=point([34,0,19]),tip=point([34,0,34]);
    line(c,mast.x,mast.y,tip.x,tip.y,'#c9d3d7',2);
    for(const [x,y,z,room] of [[34,0,34,'radio'],[-58,10,12,'engine'],[51,7,17,'bridge']]){
      const q=point([x,y,z]),color=rooms.includes(room)?'#83ffe3':'#ff904c';
      glow(c,q.x,q.y,12,color+'ce');oval(c,q.x,q.y,2.4,2.4,color);
    }
  }

  function contact(c,cam,s,site,t,h){
    const a=site===ORE?t*.16:-.24,cs=Math.cos(a),sn=Math.sin(a);
    const point=([x,y,z])=>cam.project(site.x+x*cs-y*sn,site.y+x*sn+y*cs,site.z+z);
    c.save();
    if(site===ORE)rock(c,point,s.salvage.hp,h,rareVein(s));else wreck(c,point,s.salvage.rooms,h);
    c.restore();
  }
  function marker(c,view,cam,q,h){
    const {box,line,oval,glow}=h,{site,x,y,radius:r}=q;
    const g=view.game,s=g.state,ore=site===ORE,near=siteDistance(s.ship,site)<=SITE_REACH;
    const rare=ore&&rareVein(s);
    const color=rare?'#88deff':ore?'#ffca72':'#8bf6ee',dist=Math.round(siteDistance(s.ship,site));
    if(!q.visible)return;
    const w=142,tx=clamp(x-w/2,5,Math.max(5,cam.width-w-5)),ty=clamp(y-r*(ore?1:.53)-41,8,cam.height-46);
    const name=(rare?'성운석 광맥':site.name)+' · '+(near?(ore?'채굴':'탐사'):dist+' m');
    c.save();c.lineWidth=1.3;
    box(c,tx,ty,w,34,11,'#091b2df5',color);
    c.textAlign='center';c.fillStyle=color;c.font='bold 12px sans-serif';c.fillText(name,tx+w/2,ty+21);
    if(ore){
      const unit=(w-18)/ORE_HP;
      for(let i=0;i<ORE_HP;i++)box(c,tx+11+i*unit,ty+28,unit-4,3,1,i<s.salvage.hp?color:'#354865');
      if(g.beam?.site===site.id){
        const power=Math.sin(Math.PI*g.beam.life/g.beam.duration);
        for(const side of [-1,1]){
          const sx=cam.cx+side*cam.focal*29/cam.range;
          line(c,sx,cam.cy,x,y,'#ffad495e',7*power+.1);
          line(c,sx,cam.cy,x,y,'#fff0bc',1.3*power+.1);
        }
        glow(c,x,y,35*power+1,'#ffbf57df');
        for(let i=0;i<10;i++)oval(c,x+Math.cos(i*4)*power*26,y+Math.sin(i*4)*power*22,1.6,1.6,'#fffaba');
      }
    }
    c.restore();
    view.siteTags.push({x:tx,y:ty,width:w,height:34,site,cx:x,cy:y,r:Math.max(20,r*.8)});
  }
  // Cross-section of the wreck. Each bay lines up with its control below the canvas.
  function deck(canvas,rooms,selected){
    const c=canvas.getContext('2d');
    c.save();c.scale(canvas.width/640,canvas.height/152);
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    const line=(coords,col,width=2,fill=false)=>{
      c.beginPath();c.moveTo(coords[0],coords[1]);
      for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
      if(fill){c.fillStyle=col;c.fill();}
      else{c.strokeStyle=col;c.lineWidth=width;c.stroke();}
    };
    const disc=(x,y,r,col)=>{
      c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
    };
    const lights=['engine','radio','bridge'].map((id,i)=>rooms.includes(id)?'#81f8e2':i===2&&rooms.length<2?'#687b90':'#ffbf6d');
    const sky=c.createLinearGradient(0,0,640,152);
    sky.addColorStop(0,'#111e37');sky.addColorStop(.72,'#0b2131');sky.addColorStop(1,'#203654');
    rect(0,0,640,152,sky);
    const rng=rand(1102);
    for(let i=0;i<116;i++)disc(640*rng(),152*rng(),rng()+.25,'#b7deff96');
    for(let x=0;x<640;x+=16)rect(x,0,1,152,'#7edaf70b');
    for(let y=0;y<152;y+=16)rect(0,y,640,1,'#7edaf70b');
    const hull=[46,57,78,33,174,33,190,47,244,47,264,34,389,34,409,47,460,47,481,24,528,24,561,50,609,72,622,89,593,105,561,106,532,120,475,120,458,107,392,107,384,118,263,118,252,108,187,108,164,121,76,121,46,96,46,57];
    line(hull,'#112130',1,true);line(hull,'#7095a9',4);
    for(const y of [54,84]){
      rect(24,y,41,19,'#476377');rect(19,y-3,16,25,'#263e55');
      rect(16,y,5,19,lights[0]);rect(45,y,4,19,'#95b4c6');
    }
    for(const x of [197,414]){
      rect(x,42,29,72,'#436075');rect(x+5,44,19,68,'#0e1e30');
      for(let i=0;i<6;i++)line([x+6,45+i*11,x+23,56+i*11],'#44667a',4);
    }
    for(let i=0;i<3;i++){
      const x=108+i*212,lit=lights[i],active=selected===['engine','radio','bridge'][i];
      const halo=c.createRadialGradient(x,77,0,x,77,68);
      halo.addColorStop(0,lit+(active?'74':'36'));halo.addColorStop(1,lit+'00');
      rect(x-70,7,140,140,halo);
      for(const side of [-1,1]){
        line([x+side*31,53,x+side*40,53,x+side*40,64],lit,active?3.5:2);
        line([x+side*31,101,x+side*40,101,x+side*40,90],lit,active?3.5:2);
      }
      rect(x-20,39,40,4,lit);
      line([x,113,x,132],lit);disc(x,136,4,lit);
      if(active)line([x-25,143,x+25,143],lit,3);
    }
    for(const x of [154,248,371,457])for(let j=0;j<3;j++)rect(x,61+12*j,15,8,'#52677c');
    for(const [i,x] of [149,361].entries()){
      rect(x,73,129,8,'#142636');rect(x,75,129,3,lights[i]);
      for(let j=0;j<4;j++)rect(x+11+j*32,72,4,9,lights[i]);
    }
    disc(108,77,26,'#55768c');disc(108,77,22,'#102334');
    line([112,58,93,80,106,80,103,96,124,72,111,72],lights[0],1,true);
    line([298,92,342,92,346,99,294,99],lights[1],1,true);
    for(let i=0;i<9;i++){
      const h=[5,10,21,8,36,15,10,21,5][i];
      rect(298+i*5,72-h/2,4,h,lights[1]);
    }
    line([507,69,517,55,545,55,557,69,551,80,513,80],lights[2],1,true);
    for(const x of [520,540])rect(x,55,4,26,'#132637');
    rect(511,86,42,8,'#688498');rect(519,86,26,3,lights[2]);
    line([575,66,605,77,611,86,573,86],'#628ca2',1,true);
    c.restore();
  }
  root.OrbitSalvage={contact,marker,deck};
  if(typeof module!=='undefined'&&module.exports)module.exports=root.OrbitSalvage;
})(typeof globalThis!=='undefined'?globalThis:this);
