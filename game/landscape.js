(function(root){
  'use strict';
  const {rand,dist,WORLD_LIMIT}=root.OrbitCore, TAU=Math.PI*2;
  // Each palette has its own topsoil, ledge, highlight and undergrowth.
  const palettes={
    verdant:['#387b64','#428e69','#56a36a','#83bc68','#163f46','#236055','#9be59b','#ffcd70'],
    solara: ['#ca7950','#dd9056','#f4ad61','#ffcf82','#673449','#974848','#ffdfa2','#fa9351'],
    nix:    ['#537ea4','#639cc2','#89c6dd','#b0e6ed','#243966','#325782','#e4fffc','#75e6ef'],
    ember:  ['#533746','#693e4b','#854647','#ac5c4d','#2d2039','#412939','#ffaf59','#f5743c'],
    prisma: ['#45386b','#51477c','#695593','#8862a5','#231d44','#38295b','#b1f3ff','#ffa5e3']
  };
  function scenery({oval,path,line,glow,box,gradient}){
    const stroke=(c,pts,color,w=1)=>{
      c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);
      c.lineWidth=w;c.strokeStyle=color;c.stroke();
    };
    const seed=(p,x,y)=>rand(p.seed+Math.imul(x,94939)+Math.imul(y,327673));
    // Soft-edged contours use the same control points on both sides of a tile.
    function contour(c,pts,x,y,scale,color,outline){
      c.save();c.translate(x,y);c.scale(scale,scale);c.beginPath();
      const last=pts.at(-1);c.moveTo((last[0]+pts[0][0])/2,(last[1]+pts[0][1])/2);
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length];
        c.quadraticCurveTo(a[0],a[1],(a[0]+b[0])*.5,(a[1]+b[1])*.5);
      }
      c.closePath();c.fillStyle=color;c.fill();
      if(outline){c.lineWidth=1.6;c.strokeStyle=outline;c.stroke();}
      c.restore();
    }
    function basin(c,id,a,r){
      const [base,soil,mid,light,dark,low,shine,gem]=a;
      const pts=[];
      for(let i=0;i<18;i++){const t=TAU*i/18,d=.6+r()*.55;pts.push([Math.cos(t)*d*174,Math.sin(t)*d*91]);}
      c.save();c.rotate((r()-.5)*.68);
      contour(c,pts,11,15,1.09,low+'54');
      contour(c,pts,0,7,1.06,low);
      contour(c,pts,0,-3,1.06,mid,light+'cc');
      contour(c,pts,-3,-8,.91,light+'b3');
      if(id==='verdant'||id==='prisma'){
        contour(c,pts,-1,-3,.78,dark);
        const water=id==='verdant'?['#145863','#16878b','#5dc1a1']:['#383770','#5b73b2','#70c6e9'];
        contour(c,pts,0,1,.74,gradient(c,-30,-60,20,60,[[0,water[0]],[.6,water[1]],[1,water[2]]]),water[1]);
        for(let j=0;j<23;j++){
          const x=(r()-.5)*144,y=(r()-.5)*59;
          if(id==='verdant'&&j%6===0){
            oval(c,x,y+2,8,4,'#163f4688');oval(c,x,y,8,4,'#70b674');
            path(c,[[x,y],[x+7,y-2],[x+7,y+1]],water[1]);oval(c,x-2,y-2,3,1,'#cfefa1');
          }else oval(c,x,y,2+r()*8,.6,shine+'88');
        }
      }else if(id==='solara'){
        contour(c,pts,-5,-5,.63,mid);
        for(let k=-2;k<=2;k++){
          c.beginPath();c.moveTo(-70,k*13);
          c.bezierCurveTo(-30,k*13-20,24,k*13+21,78,k*13-8);c.strokeStyle='#ffe49a80';c.lineWidth=2.5;c.stroke();
        }
      }else if(id==='nix'){
        contour(c,pts,1,0,.74,'#488fbc');
        contour(c,pts,0,3,.67,'#65b7dc');
        stroke(c,[[-78,12],[-28,-3],[-4,8],[43,-17],[72,-15]],'#bcf6ff',2.2);
        stroke(c,[[-4,8],[15,16],[23,31]],'#c6faff',1);
        stroke(c,[[28,-9],[14,-25],[14,-35]],'#bcf6ff');
      }else{
        contour(c,pts,-5,-7,.83,dark);
        contour(c,pts,-2,-6,.68,'#bc3931');
        contour(c,pts,-4,-4,.56,'#f86b32','#ffb640');
        contour(c,pts,0,0,.42,'#653345');
        glow(c,0,0,135,'#ff702139');
      }
      for(let k=0;k<12;k++){
        const v=pts[Math.floor(r()*pts.length)],x=v[0]*1.06,y=v[1],z=2+r()*5;
        oval(c,x,y,z,z*.52,low+'a6');oval(c,x-1,y-2,z*.8,z*.43,k%2?mid:gem);
      }
      c.restore();
    }
    function terrain(c,p,left,top,w,h){
      const a=palettes[p.id], [base,soil,mid,light,dark,low,shine,gem]=a;
      c.fillStyle=base;c.fillRect(left,top,w,h);
      const cells=(sx,sy,margin,paint)=>{
        for(let row=Math.floor((top-margin)/sy);row<=Math.floor((top+h+margin)/sy);row++)
          for(let col=Math.floor((left-margin)/sx);col<=Math.floor((left+w+margin)/sx);col++){
            const r=seed(p,col+sx,row-sy),x=(col+r())*sx,y=(row+r())*sy;
            if(x<left-margin||x>left+w+margin||y<top-margin||y>top+h+margin)continue;
            c.save();c.translate(x,y);paint(r,x,y);c.restore();
          }
      };
      cells(217,175,345,r=>{
        const v=r(),pts=[];
        for(let j=0;j<20;j++){
          const t=j*TAU/20,k=.56+r()*.59;pts.push([Math.cos(t)*k*236,Math.sin(t)*k*147]);
        }
        c.rotate((r()-.5)*1.3);
        contour(c,pts,0,0,1.14,v<.3?low+'52':soil+'a9');
        contour(c,pts,-3,-7,.93,v<.3?low+'40':v<.55?soil+'de':mid+'84');
        if(v>.55)contour(c,pts,-16,-8,.68,light+'48');
      });
      cells(510,391,255,(r,x,y)=>{
        if(Math.hypot(x,y)>315&&r()>.22)basin(c,p.id,a,r);
      });
      // Fixed features frame the initial landing without covering the ship.
      for(const [x,y] of [[-285,220],[345,-285],[325,474]]){
        if(x<left-255||x>left+w+255||y<top-255||y>top+h+255)continue;
        c.save();c.translate(x,y);basin(c,p.id,a,seed(p,x,y));c.restore();
      }
      cells(82,58,105,r=>{
        const n=3+Math.floor(r()*6);
        for(let i=0;i<n;i++){
          const x=(r()-.5)*85,y=(r()-.5)*58;
          oval(c,x,y,r()*10+.9,r()*2+.5,r()<.5?light+'48':dark+'26');
        }
        if(p.id==='solara'){
          for(let i=0;i<3;i++){
            c.beginPath();c.moveTo(-42,4*i+1);c.quadraticCurveTo(-3,4*i-11,42-i*8,i*4-2);
            c.strokeStyle=i===1?dark+'38':shine+'58';c.lineWidth=1;c.stroke();
          }
        }else if(p.id==='ember'||p.id==='nix'){
          if(r()>.4)return;
          const pts=[[-35,8],[-19,6],[-9,-6],[7,1],[31,-7],[54,-3]];
          stroke(c,pts,dark+'66',4);stroke(c,pts,shine+'aa',1.2);
          stroke(c,[[7,1],[13,13],[29,19]],gem+'ae');
        }else{
          oval(c,0,1,20,6,low+'51');
          for(let i=0;i<n;i++){
            const x=(r()-.5)*35,y=r()*7,d=(r()-.5)*15,h=4+r()*9;
            path(c,[[x-3,y],[x+d,y-h],[x+2,y-1]],r()>.55?light:low);
            if(i%4===1&&r()>.45)oval(c,x+d,y-h,2.4,1.9,r()>.5?gem:shine);
          }
        }
      });
      cells(116,98,50,r=>{
        if(r()<.34)return;
        for(let k=0;k<4;k++){
          const x=(r()-.5)*48,y=(r()-.5)*30,v=1.5+r()*6;
          oval(c,x+1,y+1,v*1.5,v*.67,dark+'58');
          oval(c,x,y,v,v*.7,k%2?low:soil);
          oval(c,x-1,y-v*.43,v*.72,v*.42,k%2?mid:light);
        }
      });
    }
    function tuft(c,x,y,scale,a){
      c.save();c.translate(x,y);c.scale(scale,scale);
      for(let i=-2;i<=2;i++){
        const h=20-Math.abs(i)*3;
        c.beginPath();c.moveTo(0,1);c.quadraticCurveTo(i*5,-h*.9,i*10,-h);
        c.quadraticCurveTo(i*7,-h*.2,0,1);c.fillStyle=i%2?a[2]:a[3];c.fill();
      }
      c.restore();
    }
    function canopy(c,x,y,z,r,colors){
      c.save();c.translate(x,y);c.scale(z,z);
      for(const [x,y,v] of [[-24,6,25],[21,4,30],[0,-10,35],[-9,13,25]]){
        oval(c,x+1,y+7,v+1,v*.82,colors[0]);
        oval(c,x,y,v,v*.82,colors[1]);
        oval(c,x-5,y-5,v*.83,v*.65,colors[2]);
        oval(c,x-10,y-9,v*.52,v*.43,colors[3]);
      }
      for(let i=0;i<16;i++){
        const x=(r()-.5)*65,y=(r()-.5)*40;
        oval(c,x,y,2+r()*3,2.2,i%4===0?colors[4]:colors[2]);
      }
      c.restore();
    }
    function landmark(c,p,item){
      const {x,y,s,key}=item,a=palettes[p.id],r=seed(p,key,25);
      c.save();c.translate(x,y);c.scale(s,s);oval(c,20,8,68,18,a[4]+'55');
      if(p.id==='verdant'){
        for(const dir of [-1,1])path(c,[[0,-51],[dir*9,-33],[dir*11,-11],[dir*29,2],[0,0]],dir===1?'#293e3f':'#6a5840');
        line(c,-4,-28,-28,-53,'#5c5544',7);
        const colors=key%3===0?['#144346','#176255','#268071','#52ab7f','#bcf29c']:['#194b43','#1f694d','#408f4e','#79bd53','#ffe785'];
        canopy(c,28,-60,.67,r,colors);canopy(c,-22,-50,.73,r,colors);canopy(c,0,-92,.94,r,colors);
        tuft(c,-21,7,1,a);tuft(c,17,2,.75,a);
      }else if(p.id==='solara'||p.id==='ember'){
        const hot=p.id==='ember';
        for(const [x,y,z] of [[-34,-3,.65],[0,2,1],[29,8,.48],[-24,13,.33]]){
          c.save();c.translate(x,y);c.scale(z,z);
          path(c,[[-40,0],[-25,-30],[-20,-84],[11,-91],[22,-68],[28,-24],[42,-1],[24,8],[-17,9]],hot?'#422539':'#a04632');
          path(c,[[-38,0],[-20,-84],[-5,-88],[-10,-37],[-15,6]],hot?'#8b4648':'#d7793e');
          path(c,[[-21,-85],[-8,-96],[15,-95],[24,-84],[8,-77],[-8,-77]],hot?'#aa5a45':'#ffbc69');
          for(const h of [-66,-35,-15])stroke(c,[[-23,h-2],[-8,h],[9,h+1],[22,h-5]],hot?'#d66342':'#f7a65a',3);
          if(hot){stroke(c,[[-4,-82],[1,-67],[-4,-54],[1,-33]],'#ffb648',2);glow(c,0,-75,48,'#f44b283d');}
          c.restore();
        }
      }else if(p.id==='nix'){
        for(const [x,y,z] of [[-28,0,.66],[8,2,1],[34,9,.54]]){
          c.save();c.translate(x,y);c.scale(z,z);
          box(c,-6,-36,12,40,3,'#264862');
          for(let j=0;j<3;j++){
            const w=42-j*7,h=-10-j*27;
            path(c,[[-w,h],[0,h-62],[w,h],[11,h+7],[-12,h+5]],'#285170');
            path(c,[[-w,h-5],[0,h-62],[w,h-4],[10,h+1],[0,h-5],[-17,h]],'#7daccb');
            path(c,[[-w,h-5],[0,h-62],[6,h-22],[-4,h-12],[-10,h-15],[-22,h-4]],'#d2f1f5');
            path(c,[[-w*.52,h-27],[0,h-62],[w*.68,h-20],[2,h-29],[-7,h-25]],'#edfaff');
          }
          c.restore();
        }
      }else{
        for(const [x,y,z] of [[-30,1,.68],[7,4,1],[28,11,.5],[-19,13,.33]]){
          c.save();c.translate(x,y);c.scale(z,z);
          path(c,[[-12,0],[-4,-55],[6,-55],[12,0],[0,6]],'#93b7da');
          oval(c,0,-50,37,12,'#552765');oval(c,0,-51,31,9,'#ffafdc');
          c.beginPath();c.ellipse(0,-53,38,33,0,Math.PI,TAU);c.closePath();
          c.fillStyle=gradient(c,0,-86,0,-53,[[0,'#ebbefc'],[.4,'#ae67d7'],[1,'#6943ac']]);c.fill();
          for(const [x,y] of [[-17,-68],[3,-77],[18,-63],[-6,-60]])oval(c,x,y,4,3,'#edccff');
          glow(c,0,-45,48,'#ff93e648');c.restore();
        }
      }
      c.restore();
    }
    function tileCanvas(size){
      if(typeof root.OffscreenCanvas==='function')return new root.OffscreenCanvas(size,size);
      if(root.document){const el=root.document.createElement('canvas');el.width=el.height=size;return el;}
      return null;
    }
    class Landscape{
      static landmark(c,p,item){landmark(c,p,item);}
      constructor(){this.tiles=new Map();this.items=[];}
      prepare(p,w){
        if(this.world===w)return;
        this.world=w;this.tiles.clear();this.items=[];
        const avoid=[...w.nodes,...w.relics,...(p.id==='verdant'?[{x:170,y:-150},{x:320,y:-175}]:[])];
        const add=(x,y,s)=>{
          if(Math.hypot(x,y)<195||avoid.some(o=>Math.hypot(o.x-x,(o.y-y+42*s)*.8)<65*s+25))return;
          this.items.push({x,y,s,key:this.items.length+1});
        };
        add(-229,-152,.96);add(-87,257,.81);add(371,135,.93);add(-368,65,.83);
        const r=rand(p.seed+101);
        for(let i=0;i<355;i++){
          const x=(r()-.5)*2.1*WORLD_LIMIT,y=(r()-.5)*2.1*WORLD_LIMIT,s=.56+r()*.65;
          if(!this.items.some(o=>Math.hypot(x-o.x,y-o.y)<128*s))add(x,y,s);
        }
        this.items.sort((a,b)=>a.y-b.y);
      }
      draw(c,r,p,w,player){
        this.prepare(p,w);
        const extentX=r.width/r.scale*.5,extentY=r.height/r.scale;
        const left=r.camera.x-extentX,right=r.camera.x+extentX,top=r.camera.y-.53*extentY,bottom=top+extentY;
        const size=512,pad=2;
        // The static ground is cached at world resolution. Each tile has a bleed for fractional zoom.
        if(root.OffscreenCanvas||root.document){
          for(let j=Math.floor(top/size);j<=Math.floor(bottom/size);j++)for(let i=Math.floor(left/size);i<=Math.floor(right/size);i++){
            const x=i*size,y=j*size,key=i+','+j;
            let tile=this.tiles.get(key);
            if(!tile){
              tile=tileCanvas(size+2*pad);
              const ctx=tile.getContext('2d');
              ctx.translate(pad-x,pad-y);
              terrain(ctx,p,x-pad,y-pad,size+2*pad,size+2*pad);
            }else this.tiles.delete(key);
            this.tiles.set(key,tile);
            c.drawImage(tile,x-pad,y-pad);
          }
          const count=(Math.floor(right/size)-Math.floor(left/size)+1)*(Math.floor(bottom/size)-Math.floor(top/size)+1);
          while(this.tiles.size>Math.max(16,count))this.tiles.delete(this.tiles.keys().next().value);
        }else{
          terrain(c,p,left,top,right-left,bottom-top);
        }
        for(const item of this.items){
          if(item.x<left-100||item.x>right+100||item.y<top-40||item.y>bottom+180)continue;
          if(w.buildings.some(b=>dist(item,b)<110))continue;
          c.save();if(dist(item,player)<74)c.globalAlpha=.52;landmark(c,p,item);c.restore();
        }
      }
    }
    return Landscape;
  }
  root.OrbitLandscape=scenery;
  if(typeof module!=='undefined')module.exports=scenery;
})(typeof globalThis!=='undefined'?globalThis:this);
