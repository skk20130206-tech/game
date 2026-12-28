(function(root){
  'use strict';
  const {rand,clamp}=root.OrbitCore||require('./core.js');
  const cache=new WeakMap(),projections=new WeakMap();
  // Cool iron and silver tips recall the original teal ore. Crystal has a
  // distinct long, transparent-looking lilac prism with an icy crown.
  const colors={
    leaf:['#154637','#196044','#238057','#39a869','#6ed876','#afe975','#e1ffa0'],
    petal:['#cc7536','#efac52','#ffcf76','#ffe99c','#fff3c0','#fffadd','#ffffff'],
    basalt:['#243745','#394d59','#506773','#728785','#8caa9d','#b5cbb1','#d6dfc8'],
    iron:['#073044','#0a4657','#0e6771','#15848a','#37b8b0','#83eddb','#ddfff6'],
    crystal:['#383a79','#5353a2','#706dce','#869bf8','#9edafa','#bdf6ff','#f5ffff'],
    gold:['#71402e','#a06433','#bc7f3b','#e3a748','#ffc663','#ffe08d','#fff3c7']
  };

  // Each convex piece has two polygon rings and a faceted cap. Coordinates
  // are east, south and height in surface units. Geometry never enters a save.
  function model(node){
    if(cache.has(node))return cache.get(node);
    const random=rand(node.seed||1),pieces=[],variation=random()-.5;
    function piece(material,x,y,z,rx,ry,height,lean,reach,neck,top,sides){
      const metal=material==='iron',vertices=[],faces=[],offset=random()*1.3;
      const slope=(random()-.5)*.77;
      for(let i=0;i<sides;i++){
        const a=i*Math.PI*2/sides+offset,r=.91+random()*.15;
        const u=rx*r*Math.cos(a),v=ry*r*Math.sin(a);
        vertices.push([x+u,y+v,z],[x+lean*neck+u*top,y+reach*neck+v*top,z+height*neck+(metal?slope*u:0)]);
      }
      const peak=vertices.length;
      if(metal){
        // Broad sloping plates and bevels distinguish magnetite from quartz.
        for(let i=1;i<peak;i+=2){
          const [a,b]=vertices[i],u=(a-x-lean*neck)*.68,v=(b-y-reach*neck)*.68;
          vertices.push([x+lean+u,y+reach+v,z+height+slope*u-.24*v]);
        }
      }else vertices.push([x+lean,y+reach,z+height]);
      for(let i=0;i<peak;i+=2){
        const j=(i+2)%peak;
        faces.push([i,j,j+1,i+1],metal?[i+1,j+1,peak+j/2,peak+i/2]:[i+1,j+1,peak]);
      }
      if(metal)faces.push(Array.from({length:sides},(_,i)=>peak+i));
      pieces.push({material,vertices,faces,center:[x+lean*.45,y+reach*.45,z+height*.45]});
    }
    if(node.type==='biomass'){
      // A folded blade has a raised midrib and a darker underside. Use the
      // same closed shape for the petals so both sides can be picked.
      function blade(material,z,angle,length,width,rise){
        const c=Math.cos(angle),s=Math.sin(angle);
        const at=(u,v,h)=>[u*c-v*s,u*s+v*c,z+h];
        const mid=length*.56,h=rise*.6,center=at(mid,0,h);
        const vertices=[at(0,0,0),at(mid,-width,h),at(length,0,rise),at(mid,width,h),
          at(mid,0,h+width*.72),at(mid,0,h-width*.32)];
        const faces=[];
        for(let i=0;i<4;i++)faces.push([i,(i+1)%4,4],[(i+1)%4,i,5]);
        pieces.push({material,vertices,faces,center,vein:material==='leaf'});
      }
      piece('leaf',0,0,0,9,7,7,0,0,.55,.76,6);
      piece('leaf',0,0,2,3,3,49,0,0,.95,.68,5);
      blade('leaf',4,Math.PI+.2,31,9,19);
      blade('leaf',8,.12,31,9,23);
      blade('leaf',13,1.7,19,8,12);
      blade('leaf',18,Math.PI-.22,25,8,22);
      blade('leaf',24,-.38,23,7,16);
      for(let i=0;i<5;i++)blade('petal',49,i*Math.PI*2/5+variation,13,5,2);
      piece('gold',0,0,50,5,5,7,0,0,.5,1,6);
      cache.set(node,pieces);
      return pieces;
    }
    const crystal=node.type==='crystal';
    piece('basalt',0,0,0,crystal?29:35,18,14,1,-1,.61,.88,9);
    if(crystal){
      piece('crystal',-14,0,8,7,7,37,-11,1,.68,1.05,5);
      piece('crystal',15,-1,7,8,8,44,10,-1,.69,1.04,6);
      piece('crystal',-1,-3,10,11,10,63+variation*8,variation*7,-1,.67,1.06,6);
      piece('crystal',7,10,6,5,5,23,4,2,.63,1.12,5);
    }else{
      piece('iron',-3,-7,10,16,12,33+variation*8,-5,0,.73,.84,5);
      piece('iron',-18,1,7,15,10,19,-4+variation*5,0,.64,.94,5);
      piece('iron',15,-1,8,15,11,26,5,-1,.64,.92,5);
      piece('iron',0,8,8,15,10,19,3,2,.62,.84,5);
      piece('gold',-14,12,7,5,4,11,-2,1,.52,.9,5);
      piece('gold',17,11,7,6,4,10,2,1,.64,.85,5);
    }
    for(const sign of [-1,1])piece('basalt',sign*(crystal?24:31),8,0,6,5,8+random()*4,sign,1,.55,.76,5);
    cache.set(node,pieces);
    return pieces;
  }

  // Request unprojected, object-local vertices from the shared mesh builders.
  // A null dx keeps this geometry separate from every cached screen projection.
  const MODEL=Object.freeze({dx:null,dy:0});
  function view(node,camera){
    if(camera===MODEL)return MODEL;
    // Project rays back onto z=0. Keeping the ground plane registered with
    // the map avoids moving planted feet, collision circles or build sites.
    return {dx:clamp((node.x-camera.x)/820,-.45,.45),dy:clamp((node.y-camera.y)/820,-.29,.29)};
  }
  function project(node,{dx=0,dy=0,angle=0}={}){
    // Reuse the most recent projection for a still camera and for picking.
    const last=projections.get(node);
    if(last&&dx===last.dx&&dy===last.dy&&angle===last.angle)return last.parts;
    const turn=angle+Math.sin(node.rotation||0)*.32,cs=Math.cos(turn),sn=Math.sin(turn);
    const tilt=.84-dy,size=node.size||1;
    const transform=([x,y,z])=>{
      const east=cs*x-sn*y,south=sn*x+cs*y;
      const k=1/(1-z*size/820);
      return {x:(east+dx*z)*k,y:(south-tilt*z)*k,depth:-dx*east+tilt*south,east,south,z};
    };
    const parts=model(node).map((p,index)=>{
      const points=p.vertices.map(transform),visible=[];
      for(const face of p.faces){
        const a=points[face[0]],b=points[face[1]],c=points[face[2]];
        // Visible outward faces have positive signed area in this projection.
        if((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)<=.001)continue;
        const u=b.east-a.east,v=b.south-a.south,h=b.z-a.z;
        const r=c.east-a.east,s=c.south-a.south,t=c.z-a.z;
        const nx=v*t-h*s,ny=h*r-u*t,nz=u*s-v*r;
        const len=Math.hypot(nx,ny,nz)||1;
        const sun=(-.64*nx+.16*ny+.75*nz)/len;
        const specular=Math.max(0,(-(.45+dx*.45)*nx+(.45-dy*.45)*ny+.77*nz)/len);
        const shine=Math.pow(Math.min(1,specular),14);
        const shade=clamp(Math.round(1.7+sun*3.3+shine*2.3+(p.material==='crystal'?.7:0)),0,6);
        visible.push({points:face.map(i=>points[i]),fill:colors[p.material][shade],shine});
      }
      // The flower sits above the foliage. Sort overlapping petals within it.
      const layer=node.type==='biomass'?(p.material==='gold'?2:p.material==='petal'?1:0):0;
      const vein=p.vein?[points[0],points[4],points[2]]:null;
      return {index,layer,depth:transform(p.center).depth,faces:visible,material:p.material,vein};
    });
    // The substrate supports all pieces. Sort the raised pieces back to front.
    parts.sort((a,b)=>!a.index||!b.index?a.index-b.index:a.layer-b.layer||a.depth-b.depth);
    projections.set(node,{dx,dy,angle,parts});
    return parts;
  }

  function hit(node,camera,x,y){
    const size=node.size||1,u=(x-node.x)/size,v=(y-node.y)/size;
    if(u< -58||u>58||v< -105||v>24||node.hp<=0)return false;
    return project(node,view(node,camera)).some(part=>part.faces.some(({points})=>points.every((a,i)=>{
      const b=points[(i+1)%points.length];
      return (b.x-a.x)*(v-a.y)-(b.y-a.y)*(u-a.x)>=-.001;
    })));
  }

  function draw(c,node,viewpoint={}){
    const damaged=node.hp<node.maxHp;
    c.save();c.lineJoin='round';c.lineCap='round';
    if(node.type!=='biomass'){
      c.fillStyle='#071b3544';c.beginPath();c.ellipse(8,6,36,14,.11,0,Math.PI*2);c.fill();
    }
    for(const part of project(node,viewpoint)){
      for(const {points,fill,shine} of part.faces){
        const [a,b,d]=points;
        c.beginPath();c.moveTo(a.x,a.y);
        for(let i=1;i<points.length;i++)c.lineTo(points[i].x,points[i].y);
        c.closePath();c.fillStyle=fill;c.fill();
        if(viewpoint.angle!==undefined){c.strokeStyle='#051b3933';c.lineWidth=.55;c.stroke();}
        const mineral=part.material==='iron'||part.material==='crystal';
        if(mineral){
          if(shine>.28||viewpoint.angle!==undefined){
            c.strokeStyle=shine>.28?'#faffffd9':'#e1fff766';
            c.lineWidth=shine>.28?1.15:.65;c.beginPath();c.moveTo(b.x,b.y);c.lineTo(d.x,d.y);c.stroke();
          }
          if(points.length===4){
            const f=points[3],glint=part.material==='crystal';
            const edge=(from,to,t)=>c.lineTo(from.x+(to.x-from.x)*t,from.y+(to.y-from.y)*t);
            c.beginPath();edge(a,f,.41);edge(b,d,.64);edge(b,d,.73);edge(a,f,.58);c.closePath();
            c.fillStyle=glint?'#e7ffff55':'#b1ffe836';c.fill();
            if(!glint&&viewpoint.angle!==undefined){
              c.beginPath();edge(a,f,.29);edge(b,d,.51);c.strokeStyle='#0c334683';c.lineWidth=.62;c.stroke();
            }
          }
          if(points.length===4&&damaged&&part.index<=node.maxHp-node.hp){
            c.strokeStyle='#102f50bf';c.lineWidth=1.2;c.beginPath();
            c.moveTo(d.x,d.y);c.lineTo((a.x+d.x)/2,(a.y+d.y)/2);c.lineTo((a.x+b.x)/2,(a.y+b.y)/2);c.stroke();
          }
        }
      }
      if(part.vein){
        const [base,mid,tip]=part.vein;
        c.beginPath();c.moveTo(base.x,base.y);c.lineTo(mid.x,mid.y);c.lineTo(tip.x,tip.y);
        c.lineWidth=1.15;c.strokeStyle='#edffacbc';c.stroke();
      }
    }
    c.restore();
  }
  root.OrbitMinerals={model,project,draw,view,hit,MODEL,colors};
  if(typeof module!=='undefined')module.exports=root.OrbitMinerals;
})(typeof globalThis!=='undefined'?globalThis:this);
