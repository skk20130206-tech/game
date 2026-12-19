(function(root){
  'use strict';
  const{PLANETS,SPECIES,BUILDINGS,rand,dist,clamp}=root.OrbitCore,TAU=Math.PI*2;
  function polygon(c,points,fill,stroke){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
  function ellipse(c,x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);c.fillStyle=color;c.fill();}
  function line(c,points,color,width=1){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1]));c.strokeStyle=color;c.lineWidth=width;c.stroke();}
  function rounded(c,x,y,w,h,r,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}}
  function glow(c,x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,'transparent');ellipse(c,x,y,r,r,g);}
  function creature(c,id,t=0,scale=1,met=false){
    const sp=SPECIES[id];if(!sp)return;c.save();c.scale(scale,scale);
    const bob=Math.sin(t*2.6)*2,blink=Math.sin(t*1.7+id.length)>.92;
    const eye=(x,y,w=2.6,h=4)=>{ellipse(c,x,y,w,blink?1.1:h,'#1d3b3e');if(!blink)ellipse(c,x-.6,y-1,1,1.3,'#fffff2');};
    const cheek=(x,y,col='#efac8c55')=>ellipse(c,x,y,4,2,col);
    ellipse(c,2,5,22,8,'#15252530');c.translate(0,-Math.abs(bob));
    if(id==='mossling'){
      ellipse(c,0,-12,24,25,sp.dark);ellipse(c,-2,-17,22,23,sp.color);ellipse(c,-8,-23,10,13,'#f7ffef1f');
      ellipse(c,-13,5,7,4,sp.dark);ellipse(c,12,5,7,4,sp.dark);ellipse(c,0,-2,12,8,'#d9efb9');
      line(c,[[0,-34],[0,-52]],'#699b73',3.2);ellipse(c,-9,-48,10,6,'#7dbc6b');ellipse(c,10,-54,12,7,'#c5ef86');
      ellipse(c,-15,-33,5,7,'#8cd08d');ellipse(c,17,-30,6,8,'#9be29c');
      for(const x of[-8,-2,4,10])ellipse(c,x,-9,1.5,1.2,'#6c8b59aa');
      eye(-8,-18);eye(9,-18);line(c,[[-4,-9],[0,-6],[5,-9]],'#4a6656',1.5);cheek(-15,-11,'#f3d59c44');cheek(14,-11,'#f3d59c44');
    }else if(id==='lumi'){
      c.translate(0,-15-bob*2.3);glow(c,0,-18,52,'#b1f7fd1f');
      ellipse(c,0,-13,18,22,'#4e8b97');ellipse(c,0,-18,17,20,sp.color);ellipse(c,-5,-25,7,9,'#ffffff26');
      ellipse(c,0,-10,8,9,'#dfffff88');polygon(c,[[-7,-35],[0,-43],[7,-35],[0,-29]],'#eaffff88');
      for(const side of[-1,1])line(c,[[side*8,0],[side*13,12+Math.sin(t*3+side)*3]],'#b9f2e8aa',2.8);
      for(let i=0;i<2;i++)line(c,[[-2+i*5,2],[-4+i*6,15+Math.sin(t*4+i)*4]],'#b9f2e8aa',2.6);
      polygon(c,[[-19,-18],[-14,-15],[-16,-10],[-22,-12]],'#fff2a4cc');polygon(c,[[18,-29],[23,-26],[21,-20],[15,-22]],'#fff2a4bb');
      eye(-6,-18,2.2,3.6);eye(6,-18,2.2,3.6);line(c,[[-3,-8],[0,-6],[3,-8]],'#48737b',1.4);
    }else if(id==='mistmoth'){
      c.translate(0,-5-bob*.6);glow(c,0,-18,58,'#d8fff425');
      for(const side of[-1,1]){ellipse(c,side*13,-20,16,12,'#7fa8a2');ellipse(c,side*11,-20,14,10,sp.color);ellipse(c,side*18,-12,11,8,'#bdf5debb');ellipse(c,side*6,-11,9,7,'#f7fff5aa');}
      ellipse(c,0,-16,10,20,'#5c7f7d');ellipse(c,0,-17,8,18,'#e8fff5');
      line(c,[[-2,-28],[-8,-36]],'#8fcdb6',2);line(c,[[2,-28],[8,-36]],'#8fcdb6',2);ellipse(c,-9,-37,3,2,'#f7fff5');ellipse(c,9,-37,3,2,'#f7fff5');
      for(const side of[-1,1]){line(c,[[side*3,-7],[side*6,6+Math.sin(t*3+side)]],'#7fa8a2',2);line(c,[[side*2,-2],[side*5,12+Math.sin(t*4+side)]],'#7fa8a2',2);}
      eye(-3,-18,1.9,3.1);eye(3,-18,1.9,3.1);line(c,[[-2,-9],[0,-7],[2,-9]],'#658b86',1.2);
      for(const p of[[-22,-18],[-15,-26],[21,-15],[16,-27]])ellipse(c,p[0],p[1],1.8,1.8,'#f9ffd9aa');
    }else if(id==='dunecrab'){
      for(const side of[-1,1])for(let j=0;j<3;j++)line(c,[[side*12,-4+j*3],[side*(24+j*2),-5+j*6],[side*(31+j*2),2+j*4+Math.sin(t*3+j)]],sp.dark,4);
      ellipse(c,0,-12,24,17,sp.dark);ellipse(c,0,-18,22,14,sp.color);ellipse(c,0,-17,13,7,'#ffd8a8');
      for(const side of[-1,1]){line(c,[[side*8,-21],[side*10,-33]],sp.dark,3);ellipse(c,side*11,-35,4,6,'#f7dfb4');eye(side*11,-36,1.5,2.4);}
      for(const side of[-1,1]){line(c,[[side*17,-15],[side*28,-25]],sp.dark,4);polygon(c,[[side*28,-25],[side*38,-29],[side*36,-18],[side*24,-14]],sp.color);polygon(c,[[side*33,-25],[side*42,-30],[side*36,-34]],'#ffe2b5');}
      for(const x of[-10,-4,3,10])ellipse(c,x,-18,1.6,1.2,'#c98c67');
      line(c,[[-6,-8],[0,-5],[6,-8]],'#7d5a45',1.6);
    }else if(id==='sunwhorl'){
      c.translate(0,-10-bob*1.4);glow(c,0,-20,54,'#ffd78924');
      ellipse(c,0,-18,18,19,sp.dark);ellipse(c,0,-20,15,16,sp.color);ellipse(c,0,-20,7,8,'#fff2be88');
      ellipse(c,0,-20,28,10,'#f3bf6d22');line(c,[[-22,-20],[-15,-20]],'#f9df9e88',2);line(c,[[15,-20],[22,-20]],'#f9df9e88',2);
      for(const side of[-1,1])line(c,[[side*10,-8],[side*16,6+Math.sin(t*2+side)*3]],'#e8bf72aa',3);
      for(const side of[-1,1])line(c,[[side*4,-3],[side*7,14+Math.sin(t*3+side)*4]],'#e8bf72aa',2.5);
      polygon(c,[[-11,-34],[-5,-38],[1,-33],[-4,-28]],'#fff4c7cc');polygon(c,[[11,-34],[5,-38],[-1,-33],[4,-28]],'#fff4c7cc');
      for(const a of[-16,-8,8,16])ellipse(c,a,-20,1.4,1.4,'#c98c47aa');
      eye(-5,-20,2.1,3.2);eye(5,-20,2.1,3.2);line(c,[[-3,-12],[0,-10],[3,-12]],'#976942',1.3);
    }else if(id==='snowpuff'){
      glow(c,0,-14,45,'#d8f4ff18');
      for(const x of[-15,-5,5,15])ellipse(c,x,-10-Math.abs(x)/6,10,9,sp.color);
      ellipse(c,0,-12,25,21,sp.dark);ellipse(c,0,-16,23,20,sp.color);ellipse(c,-8,-23,10,11,'#ffffff30');
      ellipse(c,-14,-33,8,21,sp.dark);ellipse(c,13,-34,8,22,sp.color);ellipse(c,-15,-39,5,10,'#eef7ff');ellipse(c,14,-40,5,10,'#eef7ff');
      ellipse(c,-12,4,7,4,sp.dark);ellipse(c,11,4,7,4,sp.dark);polygon(c,[[0,-12],[-3,-6],[0,-2],[3,-6]],'#b6dfff');
      eye(-8,-18);eye(8,-18);line(c,[[-3,-9],[0,-6],[3,-9]],'#516e85',1.4);cheek(-14,-11,'#d3ecff77');cheek(14,-11,'#d3ecff77');
    }else if(id==='aurorayne'){
      glow(c,0,-16,58,'#b7f8ff1d');
      ellipse(c,0,-12,23,24,sp.dark);ellipse(c,0,-16,21,22,sp.color);ellipse(c,0,-2,10,7,'#eaffff88');
      for(const side of[-1,1]){ellipse(c,side*14,-32,7,20,sp.dark);polygon(c,[[side*10,-39],[side*15,-55],[side*20,-39]],'#dffeffaa');}
      polygon(c,[[-6,-46],[-2,-60],[3,-48],[7,-61],[12,-45],[4,-43]],'#aaf5ff88');
      line(c,[[-10,-44],[-14,-58]],'#bffaffaa',2);line(c,[[10,-44],[14,-58]],'#bffaffaa',2);
      ellipse(c,-12,4,7,4,sp.dark);ellipse(c,11,4,7,4,sp.dark);line(c,[[-4,0],[-11,10]],'#99c8de',2);line(c,[[4,0],[11,10]],'#99c8de',2);
      for(const p of[[-18,-24],[18,-24],[-23,-10],[23,-11]])ellipse(c,p[0],p[1],2,2,'#dfffffaa');
      eye(-7,-18,2.4,3.8);eye(7,-18,2.4,3.8);line(c,[[-3,-9],[0,-6],[3,-9]],'#62839d',1.4);
    }else if(id==='emberling'){
      glow(c,0,-15,48,'#ff9f6d25');ellipse(c,0,-12,23,25,sp.dark);ellipse(c,-2,-17,21,22,sp.color);
      polygon(c,[[-13,-26],[-10,-47],[-2,-36],[5,-57],[11,-40],[16,-26],[8,-29],[2,-21],[-4,-29]],'#ff934f');polygon(c,[[-4,-27],[2,-43],[8,-25]],'#ffe6a3');
      ellipse(c,0,-11,7,10,'#ffd08caa');ellipse(c,-13,5,7,4,sp.dark);ellipse(c,12,5,7,4,sp.dark);
      line(c,[[14,-3],[22,4],[18,12]],'#d46a4d',3);polygon(c,[[18,12],[24,14],[20,18]],'#ffb066');
      for(const p of[[-16,-30],[-20,-24],[18,-33]])ellipse(c,p[0]+Math.sin(t*4+p[0])*1.5,p[1],2.4,2.4,'#ffd37fbb');
      eye(-8,-18);eye(8,-18);line(c,[[-4,-9],[0,-4],[5,-9]],'#7f514c',1.5);cheek(-14,-11,'#ffb39a55');cheek(13,-11,'#ffb39a55');
    }else if(id==='cinderwisp'){
      c.translate(0,-14-bob*2.1);glow(c,0,-18,56,'#ffbb7a2a');
      ellipse(c,0,-15,16,18,sp.dark);ellipse(c,0,-18,14,16,sp.color);polygon(c,[[-8,-22],[-2,-38],[4,-24],[9,-40],[14,-18],[4,-13],[-4,-11]],'#ffb16c');
      ellipse(c,0,-14,6,7,'#ffe0b0aa');
      for(const ring of[-24,-18,-12])ellipse(c,0,ring,20+(ring+24),6,'#ffd39322');
      for(const side of[-1,1])line(c,[[side*7,-5],[side*11,7+Math.sin(t*3+side)*2]],'#d87a54aa',2.8);
      for(const side of[-1,1])line(c,[[side*3,-1],[side*5,14+Math.sin(t*4+side)*4]],'#d87a54aa',2.4);
      for(const p of[[-18,-29],[-20,-15],[18,-31],[23,-19],[-2,-42]])ellipse(c,p[0],p[1],2.2,2.2,'#ffd47eaa');
      eye(-5,-18,2,3.1);eye(5,-18,2,3.1);line(c,[[-3,-10],[0,-7],[3,-10]],'#87504a',1.3);
    }else if(id==='prismite'){
      glow(c,0,-18,54,'#e7b6fd1f');
      polygon(c,[[-23,-15],[-12,-37],[1,-44],[21,-27],[23,-4],[8,7],[-17,3]],sp.color);polygon(c,[[1,-44],[21,-27],[23,-4],[6,-13]],sp.dark);
      polygon(c,[[-8,-20],[2,-30],[10,-20],[0,-8]],'#ffffff26');
      for(const shard of[[-28,-28,-20,-20],[24,-35,31,-26],[-24,4,-15,12]]){polygon(c,[[shard[0],shard[1]],[shard[2],shard[3]],[shard[2]-4,shard[3]+7],[shard[0]-5,shard[1]+5]],'#f0d7ff88');}
      line(c,[[-5,4],[-9,14]],'#8a70ac',3);line(c,[[8,5],[11,14]],'#8a70ac',3);line(c,[[0,6],[0,18]],'#8a70ac',3);
      line(c,[[-10,-5],[8,-25]],'#fff4ff55',1.2);line(c,[[-5,8],[12,-10]],'#fff4ff44',1.2);
      eye(-7,-17,2.2,3.6);eye(7,-17,2.2,3.6);line(c,[[-3,-8],[0,-5],[3,-8]],'#635173',1.4);
    }else if(id==='veilfox'){
      glow(c,0,-18,60,'#efe4ff1f');
      ellipse(c,0,-12,24,18,sp.dark);ellipse(c,0,-16,22,17,sp.color);ellipse(c,-8,-21,7,8,'#ffffff2a');
      polygon(c,[[-15,-24],[-10,-43],[-2,-28]],sp.dark);polygon(c,[[15,-24],[10,-43],[2,-28]],sp.dark);polygon(c,[[-12,-29],[-9,-39],[-4,-30]],'#f8f0ff');polygon(c,[[12,-29],[9,-39],[4,-30]],'#f8f0ff');
      ellipse(c,-12,1,7,4,sp.dark);ellipse(c,12,1,7,4,sp.dark);
      for(const tail of[-16,-6,6,16]){line(c,[[tail>0?10:-10,-5],[tail,-18],[tail+(tail>0?4:-4),-31+Math.sin(t*2+tail)*2]],'#bda8e4aa',3);ellipse(c,tail+(tail>0?4:-4),-33+Math.sin(t*2+tail)*2,8,5,'#f7f0ff88');}
      line(c,[[-9,-6],[-15,8]],'#a48ad8',2);line(c,[[9,-6],[15,8]],'#a48ad8',2);
      polygon(c,[[0,-15],[-3,-10],[0,-7],[3,-10]],'#e8d7ff');
      eye(-7,-19,2.4,3.5);eye(7,-19,2.4,3.5);line(c,[[-3,-9],[0,-6],[3,-9]],'#6a5a88',1.4);
    }else if(id==='leafspine'){
      // A fan of folding leaves, with a dew bead that follows each tip.
      for(let j=-3;j<=3;j++){
        c.save();c.translate(0,-20);c.rotate(j*.39+.05*Math.sin(t*2+j));
        const h=31+(j%2===0?2:6);
        polygon(c,[[-10,-14],[0,-h],[11,-14],[0,0]],sp.dark);
        polygon(c,[[-8,-15],[0,3],[0,1-h]],j%2?'#8dd745':'#bde858');
        polygon(c,[[0,-h+1],[0,2],[9,-15]],'#5daa5e');
        if(j%2){ellipse(c,0,-h,2.9,3.4,'#91eaf4');ellipse(c,-.8,-h-1,1,1,'#fff');}c.restore();
      }
      ellipse(c,0,-14,28,21,sp.dark);
      for(const d of [-1,1]){
        ellipse(c,14*d,4,6,5,'#7a614d');ellipse(c,18*d,-27,7,7,'#edd77d');
        ellipse(c,18*d,-27,4,4,'#ed9a67');
      }
      ellipse(c,0,-13,23,18,'#ffe7ae');
      for(const d of [-1,1]){ellipse(c,d*9,-14,11,13,'#fff6d3');eye(10*d,-16);cheek(15*d,-9,'#ff997e99');}
      ellipse(c,0,-9,4,3,'#593a39');line(c,[[0,-7],[0,-5],[3,-4]],'#935742',1.5);
      for(let j=0;j<5;j++){const a=j*TAU/5;ellipse(c,Math.cos(a)*5,-37+Math.sin(a)*5,4,4,'#fff7ec');}ellipse(c,0,-37,3.5,3.5,'#ffc657');
    }else if(id==='sailray'){
      const wing=Math.sin(t*3.2)*8,tail=Math.sin(t*2)*5;
      line(c,[[4,-24],[21,-36],[22+tail,-51],[16+tail,-56]],sp.dark,3);
      ellipse(c,16+tail,-55,5,5,'#ffdc80');ellipse(c,16+tail,-55,2.7,2.7,sp.dark);
      c.translate(0,-5-bob);
      for(const d of [-1,1]){
        c.save();c.scale(d,1);
        polygon(c,[[8,-27],[25,-33],[40,-36+wing],[31,-10+wing*.4],[14,0]],sp.dark);
        polygon(c,[[10,-25],[26,-30],[39,-35+wing],[29,-13+wing*.4],[15,-7]],'#ee8561');
        polygon(c,[[13,-23],[38,-34+wing],[22,-17+wing*.2],[14,-13]],'#ffdf89');
        line(c,[[18,-13],[27,-15],[34,-23+wing*.6]],'#fff2bd',2);c.restore();
      }
      ellipse(c,0,-18,20,20,sp.dark);ellipse(c,0,-20,19,18,sp.color);
      ellipse(c,0,-12,15,11,'#fff0c6');polygon(c,[[0,-35],[6,-29],[0,-24],[-6,-29]],'#fff8cf');
      for(const d of [-1,1]){eye(9*d,-17);cheek(13*d,-11);ellipse(c,d*9,-30,1.8,1.8,'#c46954');}
      line(c,[[-4,-10],[0,-7],[4,-10]],sp.dark,1.7);
    }else if(id==='floefin'){
      for(const d of [-1,1]){
        ellipse(c,d*11,5,9,4,'#ffb454');c.save();c.translate(d*19,-18);c.rotate(-d*(.45+.26*Math.sin(t*4)));ellipse(c,0,4,6,15,sp.dark);c.restore();
      }
      ellipse(c,0,-18,22,25,sp.dark);ellipse(c,0,-29,20,20,sp.dark);
      ellipse(c,0,-12,17,18,'#daeefc');
      for(const d of [-1,1]){
        ellipse(c,d*7,-26,11,13,'#f4fcff');
        polygon(c,[[d*6,-41],[d*11,-56],[d*16,-41]],sp.color);
        polygon(c,[[d*11,-56],[d*12,-42],[d*16,-41]],'#ddffff');
        eye(d*10,-26,2.5,3.6);cheek(d*14,-20);
      }
      polygon(c,[[-6,-21],[0,-24],[6,-21],[0,-16]],'#f99d46');
      line(c,[[-19,-13],[0,-9],[19,-13]],'#308d9e',5);
      line(c,[[-19,-14],[0,-10],[19,-14]],'#66efd2',3);
      polygon(c,[[-10,-11],[-18,0],[-10,2],[-6,-10]],'#40bea8');
    }else if(id==='lavaback'){
      for(let j=0;j<6;j++){
        const k=(j/6+t*.5)%1,x=Math.sin(j*9+t)*k*17;
        glow(c,x,-42-k*19,6,'#ff9b4877');ellipse(c,x,-42-k*19,2-k,2-k,'#ffe182');
      }
      ellipse(c,0,-15,30,21,sp.dark);polygon(c,[[-26,-21],[-12,-45],[11,-45],[26,-21]],'#71384a');
      ellipse(c,0,-45,12,4.5,'#e56042');ellipse(c,0,-45,9,2.8,'#ffde6c');
      for(const d of [-1,1]){
        line(c,[[d*7,-44],[d*5,-36],[d*18,-28],[d*22,-12]],'#ff8852',3);
        line(c,[[d*18,-28],[d*26,-25],[d*29,-19]],'#ffc460',2);
        ellipse(c,22*d,1,8,6,'#8f4d52');ellipse(c,22*d,0,6,4,sp.color);
      }
      ellipse(c,0,-10,19,16,'#e86d43');ellipse(c,0,-10,17,14,sp.color);
      ellipse(c,0,-4,13,8,'#ffda88');eye(-10,-12);eye(10,-12);
      line(c,[[-5,-5],[0,-3],[5,-5]],sp.dark,1.5);glow(c,0,-40,19,'#ff8f3e55');
    }else if(id==='bellnova'){
      glow(c,0,-26,49,'#db8bff5e');
      for(let j=0;j<6;j++){
        const x=j*7-17.5,tip=x+Math.cos(t*3+j)*5,y=4+Math.sin(j*3+t*2)*5;
        line(c,[[x,-23],[x+Math.sin(t*3+j)*4,-7],[tip,y]],j%2?'#fbccfc':'#8ff6f8',2);
        polygon(c,[[tip,y-4],[tip+2.5,y],[tip,y+4],[tip-2.5,y]],'#fff3c2');
      }
      ellipse(c,0,-27,24,21,sp.dark);ellipse(c,0,-30,24,21,sp.color);
      ellipse(c,0,-22,22,14,'#f8e6ff');ellipse(c,-9,-43,6,3,'#fff8fcbb');
      for(const d of [-1,1]){eye(d*9,-24);cheek(d*13,-18,'#fe96bb88');}
      line(c,[[-3,-17],[0,-15],[3,-17]],sp.dark,1.6);
      for(let i=-3;i<=3;i++)ellipse(c,7*i,-12-i*i*.63,5,4,i%2?'#cabadf':'#93f1fa');
      polygon(c,[[0,-61],[6,-52],[0,-45],[-6,-52]],'#96faff');polygon(c,[[0,-61],[0,-46],[-6,-52]],'#fffbd5');
    }else{
      const floating=sp.shape==='float';if(floating)c.translate(0,-13-bob*2);
      ellipse(c,0,-13,23,25,sp.dark);ellipse(c,-2,-17,22,23,sp.color);ellipse(c,-10,-23,9,12,'#ffffff14');
      if(sp.shape==='sprout'){line(c,[[0,-34],[0,-51]],'#699b73',3);ellipse(c,-7,-48,9,5,'#89c57b');ellipse(c,8,-54,11,6,'#c3ec83');}
      if(!floating){ellipse(c,-13,5,7,4,sp.dark);ellipse(c,12,5,7,4,sp.dark);}else{for(let i=0;i<3;i++)line(c,[[-10+i*10,4],[-11+i*10,15+Math.sin(t*3+i)*4]],'#b9f2e899',3);glow(c,0,-15,47,'#b1f7fd17');}
      eye(-9,-19);eye(8,-19);line(c,[[-3,-9],[0,-7],[3,-9]],'#415c58',1.5);cheek(-15,-11);cheek(13,-11);
    }
    if(met){c.fillStyle='#d7f2ac';c.font='11px sans-serif';c.textAlign='center';c.fillText('♥',0,-68-bob);}
    c.restore();
  }
  function drawPlanet(c,p,x,y,r,time=0){
    c.save();glow(c,x,y,r*1.32,p.color+'20');
    c.beginPath();c.arc(x,y,r,0,TAU);c.clip();
    const g=c.createRadialGradient(x-r*.35,y-r*.35,r*.05,x+r*.25,y+r*.2,r*1.3);g.addColorStop(0,p.light);g.addColorStop(.45,p.color);g.addColorStop(1,p.dark);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
    const random=rand(p.seed);
    for(let i=0;i<22;i++){
      const px=x+(random()-.5)*r*2,py=y+(random()-.5)*r*2,s=r*(.08+random()*.29);c.globalAlpha=.12+random()*.12;
      if(p.id==='nix'||p.id==='solara'){c.save();c.translate(px,py);c.rotate(-.25);ellipse(c,0,0,s*2.5,s*.4,i%2?p.dark:p.light);c.restore();}
      else polygon(c,[[px-s,py],[px-s*.3,py-s*.6],[px+s*.7,py-s*.4],[px+s,py+s*.4],[px,py+s*.6]],i%2?p.dark:p.light);
    }
    c.globalAlpha=1;const shade=c.createLinearGradient(x-r,y-r,x+r,y+r);shade.addColorStop(0,'#ffffff08');shade.addColorStop(.5,'#10203000');shade.addColorStop(1,'#09172ab0');c.fillStyle=shade;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
    c.strokeStyle=p.light+'40';c.lineWidth=1;c.beginPath();c.arc(x,y,r,0,TAU);c.stroke();
    if(p.id==='prisma'){c.save();c.translate(x,y);c.rotate(-.3);c.strokeStyle='#cfb9e267';c.lineWidth=r*.11;c.beginPath();c.ellipse(0,0,r*1.6,r*.4,0,0,Math.PI);c.stroke();c.restore();}
  }

  root.OrbitPortraits={drawPlanet,creature};
})(typeof globalThis!=='undefined'?globalThis:this);
