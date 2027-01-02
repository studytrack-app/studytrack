/* TrackPet sculpture viewer: original procedural colored-paper / matte-clay meshes.
   No third-party models, libraries, network requests or progression from gestures. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TrackPet3D=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const PI=Math.PI,TAU=2*PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const add=(a,b)=>a.map((n,i)=>n+b[i]),sub=(a,b)=>a.map((n,i)=>n-b[i]),mul=(a,k)=>a.map(n=>n*k);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const length=a=>Math.hypot(...a),unit=a=>mul(a,1/(length(a)||1)),dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
const rgb=h=>[parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255];
const INK='#333435',CREAM='#f6e4c9',PAPER='#fff2d8',CORAL='#d96e59',RED='#b95243',DARK='#374348',SAGE='#91a99d',GOLD='#dfae49',LILAC='#bd8caf',PLUM='#865e85',NAVY='#536a8a';
const tiltZ=(v,a)=>[v[0]*Math.cos(a)-v[1]*Math.sin(a),v[0]*Math.sin(a)+v[1]*Math.cos(a),v[2]];
const turnY=(v,a)=>[v[0]*Math.cos(a)+v[2]*Math.sin(a),v[1],-v[0]*Math.sin(a)+v[2]*Math.cos(a)];
function meshBuilder(){
 const verts=[];
 function tri(a,b,c,col,normals,perVertex=false){
  const n=unit(cross(sub(b,a),sub(c,a)));if(length(n)<.01)return;
  [a,b,c].forEach((p,i)=>{const pigment=perVertex?col[i]:typeof col==='function'?col(p):col;const color=typeof pigment==='string'?rgb(pigment):pigment;verts.push(...p,...(normals?normals[i]:n),...color);});
 }
 function sphere(center,radii,col,options={}){
  const lat=options.lat||12,lon=options.lon||20,ang=options.angle||0,flat=options.flat||false;
  const pt=(i,j)=>{const t=PI*i/lat,p=TAU*j/lon;const u=[Math.sin(t)*Math.cos(p),Math.cos(t),Math.sin(t)*Math.sin(p)];
   return {p:add(center,tiltZ(u.map((v,k)=>v*radii[k]),ang)),n:unit(tiltZ(u.map((v,k)=>v/radii[k]),ang))};};
  for(let i=0;i<lat;i++)for(let j=0;j<lon;j++){
   const a=pt(i,j),b=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);
   // Analytic outward normals even for deliberately faceted forms.
   const flatN=x=>{const n=unit(add(add(x[0].n,x[1].n),x[2].n));return [n,n,n];};
   tri(a.p,b.p,c.p,col,flat?flatN([a,b,c]):[a.n,b.n,c.n]);tri(a.p,c.p,d.p,col,flat?flatN([a,c,d]):[a.n,c.n,d.n]);
  }
 }
 function tube(a,b,r1,r2,col,sides=9){
  const d=unit(sub(b,a)),ref=Math.abs(d[1])>.9?[1,0,0]:[0,1,0],u=unit(cross(d,ref)),v=unit(cross(d,u));
  const ring=(p,r,k)=>add(p,mul(add(mul(u,Math.cos(k*TAU/sides)),mul(v,Math.sin(k*TAU/sides))),r));
  for(let k=0;k<sides;k++){const p=ring(a,r1,k),q=ring(a,r1,k+1),s=ring(b,r2,k),t=ring(b,r2,k+1);
   let n=unit(sub(p,a)),n2=unit(sub(q,a));tri(p,q,t,col,[n,n2,n2]);tri(p,t,s,col,[n,n2,n]);tri(a,q,p,col,[mul(d,-1),mul(d,-1),mul(d,-1)]);tri(b,s,t,col,[d,d,d]);
  }
 }
 function stroke(points,r,col){for(let i=1;i<points.length;i++){tube(points[i-1],points[i],r,r,col,7);if(i<points.length-1)sphere(points[i],[r,r,r],col,{lat:5,lon:8});}}
 function polygon(points,depth,centerZ,col,side=col,opts={}){
  const xy=points.map(p=>p.slice(0,2)),signed=xy.reduce((s,p,i)=>{const q=xy[(i+1)%xy.length];return s+p[0]*q[1]-q[0]*p[1];},0);
  if(signed<0)xy.reverse();
  const tris=triangulate(xy);
  const minX=Math.min(...xy.map(p=>p[0])),maxX=Math.max(...xy.map(p=>p[0])),minY=Math.min(...xy.map(p=>p[1])),maxY=Math.max(...xy.map(p=>p[1]));
  const mid=[(minX+maxX)/2,(minY+maxY)/2,centerZ],bevel=opts.bevel??.09;
  const xf=p=>{let q=sub(p,mid);if(opts.yaw)q=turnY(q,opts.yaw);if(opts.roll)q=tiltZ(q,opts.roll);return add(mid,q)};
  const xyAt=(i,scale,z)=>xf([mid[0]+(xy[i][0]-mid[0])*scale,mid[1]+(xy[i][1]-mid[1])*scale,centerZ+z]);
  const ds=depth/2,rings=[{s:1-bevel,z:ds},{s:1,z:ds*.62},{s:1,z:-ds*.62},{s:1-bevel,z:-ds}];
  const faceF=opts.front||col,faceB=opts.back||col;
  for(const [a,b,c] of tris){tri(xyAt(a,rings[0].s,ds),xyAt(b,rings[0].s,ds),xyAt(c,rings[0].s,ds),faceF);tri(xyAt(c,rings[3].s,-ds),xyAt(b,rings[3].s,-ds),xyAt(a,rings[3].s,-ds),faceB);}
  for(let r=0;r<3;r++)for(let i=0;i<xy.length;i++){
   const j=(i+1)%xy.length,a=xyAt(i,rings[r].s,rings[r].z),b=xyAt(j,rings[r].s,rings[r].z),c=xyAt(j,rings[r+1].s,rings[r+1].z),d=xyAt(i,rings[r+1].s,rings[r+1].z);
   tri(a,d,c,side);tri(a,c,b,side);
  }
 }
 function crystal(center,radii,col,angle=0){sphere(center,radii,col,{lat:5,lon:8,flat:true,angle});}
 function finish(){return new Float32Array(verts);}
 return {tri,sphere,tube,stroke,polygon,crystal,finish};
}
function triangulate(poly){
 const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
 const inside=(p,a,b,c)=>orient(a,b,p)>=-1e-8&&orient(b,c,p)>=-1e-8&&orient(c,a,p)>=-1e-8;
 const ix=poly.map((_,i)=>i),out=[];let watchdog=poly.length*poly.length;
 while(ix.length>3&&watchdog-->0){let found=false;for(let j=0;j<ix.length;j++){const a=ix[(j+ix.length-1)%ix.length],b=ix[j],c=ix[(j+1)%ix.length];if(orient(poly[a],poly[b],poly[c])<=1e-8)continue;if(ix.some(i=>i!==a&&i!==b&&i!==c&&inside(poly[i],poly[a],poly[b],poly[c])))continue;out.push([a,b,c]);ix.splice(j,1);found=true;break;}if(!found)break;}
 if(ix.length===3)out.push(ix.slice());return out;
}
// Sculpted collectible figures. All silhouettes remain original: smooth
// implicit clay volumes, softened swept forms and hand-painted face details.
const SC={coral:'#e58c70',coralDeep:'#ca6556',cream:'#fff0d6',creamShadow:'#f0d5ae',dark:'#495e60',darkLow:'#35494d',sage:'#a2c2ae',gold:'#efbd60',goldLow:'#d9a147',lilac:'#c49ac4',plum:'#9c739f',rose:'#e4a1a2',ink:'#302b33',navy:'#617c9c'};
const MIX=(a,b,t)=>{const x=typeof a==='string'?rgb(a):a,y=typeof b==='string'?rgb(b):b;return x.map((v,i)=>v+(y[i]-v)*clamp(t,0,1))};
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const ell=(p,c,r)=>{let n=0,d=0;for(let i=0;i<3;i++){const q=(p[i]-c[i])/r[i];n+=q*q;d+=(q/r[i])**2;}const k=Math.sqrt(n);return d<1e-12?-Math.min(...r):k*(k-1)/Math.sqrt(d)};
function blend(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25}
function unionField(parts,k=.15){return p=>{let d=1e5;for(const part of parts)d=blend(d,ell(p,part[0],part[1]),k);return d;};}
function implicit(m,field,min,max,col,res=25){
 // Marching tetrahedra on one regular grid; gradient normals preserve the
 // rounded sculpt instead of displaying the underlying triangles.
 const size=max.map((x,i)=>x-min[i]),step=Math.max(...size)/res;
 const nx=Math.ceil(size[0]/step),ny=Math.ceil(size[1]/step),nz=Math.ceil(size[2]/step);
 const sx=size[0]/nx,sy=size[1]/ny,sz=size[2]/nz,idx=(i,j,k)=>(k*(ny+1)+j)*(nx+1)+i;
 const vals=new Float32Array((nx+1)*(ny+1)*(nz+1));
 function pt(i,j,k){return [min[0]+sx*i,min[1]+sy*j,min[2]+sz*k]}
 for(let k=0;k<=nz;k++)for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)vals[idx(i,j,k)]=field(pt(i,j,k));
 const corners=[[0,0,0],[1,0,0],[1,1,0],[0,1,0],[0,0,1],[1,0,1],[1,1,1],[0,1,1]];
 const tets=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
 const ep=.0028;
 function norm(p){return unit([field([p[0]+ep,p[1],p[2]])-field([p[0]-ep,p[1],p[2]]),field([p[0],p[1]+ep,p[2]])-field([p[0],p[1]-ep,p[2]]),field([p[0],p[1],p[2]+ep])-field([p[0],p[1],p[2]-ep])]);}
 function emit(a,b,c){const na=norm(a),nb=norm(b),nc=norm(c);if(dot(cross(sub(b,a),sub(c,a)),add(add(na,nb),nc))<0)m.tri(a,c,b,col,[na,nc,nb]);else m.tri(a,b,c,col,[na,nb,nc]);}
 for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const ds=corners.map(([x,y,z])=>vals[idx(i+x,j+y,k+z)]);
  if(ds.every(x=>x>=0)||ds.every(x=>x<0))continue;
  const ps=corners.map(([x,y,z])=>pt(i+x,j+y,k+z));
  const ip=(a,b)=>{const t=ds[a]/(ds[a]-ds[b]);return add(ps[a],mul(sub(ps[b],ps[a]),t));};
  for(const t of tets){const a=t.filter(i=>ds[i]<0),b=t.filter(i=>ds[i]>=0);
   if(a.length===1)emit(ip(a[0],b[0]),ip(a[0],b[1]),ip(a[0],b[2]));
   else if(a.length===3)emit(ip(a[0],b[0]),ip(a[1],b[0]),ip(a[2],b[0]));
   else if(a.length===2){const p=ip(a[0],b[0]),q=ip(a[0],b[1]),r=ip(a[1],b[1]),s=ip(a[1],b[0]);emit(p,q,r);emit(p,r,s);}
  }
 }
}
const bezier=(a,b,c,d)=>t=>{const q=1-t;return a.map((x,i)=>q*q*q*x+3*q*q*t*b[i]+3*q*t*t*c[i]+t*t*t*d[i]);};
function sweep(m,path,radii,col,steps=24,sides=20){
 // Oval cross-section along a genuinely three-dimensional curved centerline.
 const eps=.0005,ring=(t,z)=>{
  const c=path(t),tan=unit(sub(path(clamp(t+eps,0,1)),path(clamp(t-eps,0,1))));
  const bin=unit(sub([0,0,1],mul(tan,tan[2]))),u=unit(cross(bin,tan)),[rx,rz]=radii(t);
  return {p:add(c,add(mul(u,rx*Math.cos(z)),mul(bin,rz*Math.sin(z)))),out:unit(add(mul(u,Math.cos(z)/Math.max(.007,rx)),mul(bin,Math.sin(z)/Math.max(.007,rz))))};
 };
 const rings=[];
 for(let i=0;i<=steps;i++){const t=i/steps,row=[];for(let j=0;j<sides;j++){
  const z=j*TAU/sides,r=ring(t,z),dt=sub(ring(clamp(t+eps,0,1),z).p,ring(clamp(t-eps,0,1),z).p),da=sub(ring(t,z+eps).p,ring(t,z-eps).p);let n=unit(cross(da,dt));
  if(dot(n,r.out)<0)n=mul(n,-1);if(length(n)<.5)n=r.out;
  row.push({...r,n,color:typeof col==='function'?col(t,r.p):col});}
  rings.push(row);
 }
 function emit(a,b,c){m.tri(a.p,b.p,c.p,[a.color,b.color,c.color],[a.n,b.n,c.n],true);}
 for(let i=0;i<steps;i++)for(let j=0;j<sides;j++){const k=(j+1)%sides,a=rings[i][j],b=rings[i+1][j],c=rings[i+1][k],d=rings[i][k];emit(a,b,c);emit(a,c,d);}
 for(const i of [0,steps]){const dir=unit(sub(path(i===0?0:1),path(i===0?.001:.999))),p={p:path(i===0?0:1),n:dir,color:typeof col==='function'?col(i===0?0:1,path(i===0?0:1)):col};for(let k=0;k<sides;k++)emit(p,rings[i][k],rings[i][(k+1)%sides]);}
}
function front(field,x,y,zmax=1.4){
 let z=zmax;for(;z>-.5;z-=.035){if(field([x,y,z])<=0){let lo=z,hi=z+.035;for(let i=0;i<10;i++){const mz=(lo+hi)/2;if(field([x,y,mz])<=0)lo=mz;else hi=mz;}return(lo+hi)/2;}}return .36;
}
function jewelEye(m,x,y,z,rx=.09,ry=.115,color=SC.ink){
 m.sphere([x,y,z],[rx,ry,.047],color,{lat:13,lon:18});
 m.sphere([x-rx*.26,y+ry*.29,z+.043],[rx*.23,ry*.21,.009],SC.cream,{lat:7,lon:10});
}
function goldEye(m,x,y,z,rx,ry){
 m.sphere([x,y,z],[rx,ry,.065],SC.gold,{lat:16,lon:22});
 m.sphere([x+rx*.05,y+.004,z+.058],[rx*.43,ry*.46,.036],SC.ink,{lat:12,lon:18});
 m.sphere([x-rx*.10,y+ry*.18,z+.091],[rx*.14,ry*.15,.008],SC.cream,{lat:6,lon:10});
}
function littleSmile(m,x,y,z,w=.085){
 const p=bezier([x-w,y+.018,z],[x-w*.38,y-.058,z+.008],[x+w*.38,y-.058,z+.008],[x+w,y+.018,z]);
 sweep(m,p,t=>[.014+.005*Math.sin(PI*t),.015],SC.ink,12,8);
}
function cheek(m,x,y,z,rx=.105,ry=.049,col=SC.rose){m.sphere([x,y,z],[rx,ry,.025],col,{lat:10,lon:16});}
function paw(m,x,y,z,col,r=.145){m.sphere([x,y,z],[r,r*.80,r*1.28],col,{lat:15,lon:22});}
function line(m,points,r,col){m.stroke(points,r,col);}
function softEar(m,side,stage,base){
 const y=base,tipY=y+.60+stage*.055,s=side;
 const p=bezier([s*.46,y,.015],[s*.56,y+.32,-.045],[s*(.70+stage*.021),tipY-.10,-.035],[s*(.73+stage*.025),tipY,-.035]);
 sweep(m,p,t=>[Math.max(.025,.30*Math.pow(1-t,.61)),Math.max(.012,.15*Math.pow(1-t,.70))],SC.coral,22,20);
 const inner=bezier([s*.48,y+.17,.126],[s*.55,y+.36,.10],[s*(.67+stage*.02),tipY-.17,.055],[s*(.70+stage*.02),tipY-.10,.011]);
 sweep(m,inner,t=>[Math.max(.012,.17*Math.pow(1-t,.76)),.022*(1-t)+.006],t=>s===-1?MIX(SC.cream,SC.navy,smooth(.32,.40,t)*smooth(.78,.70,t)*.9):SC.cream,20,16);
}
// Origami traveler: chubby sculpture with softly folded ears, cream bib and a
// tapered plush paper tail. More unfolded silhouettes at later stages.
function orika(s){
 const m=meshBuilder(),h=s*.09,headY=1.28+h,bodyY=.54+h*.32;
 const field=unionField([[[0,bodyY,-.09],[.55,.54+h,.45]],[[0,headY,.035],[.79,.63,.60]],[[-.40,headY-.09,.07],[.43,.39,.44]],[[.40,headY-.09,.07],[.43,.39,.44]]],.18);
 const bodyColor=p=>{const bib=smooth(.50,.69,1-Math.abs(p[0])/.42)*smooth(.00,.24,p[2]+.06)*smooth(.98,.66,p[1]);return MIX(SC.coral,SC.cream,bib*.99);};
 implicit(m,field,[-.90,-.08,-.66],[.90,2.15+h,.70],bodyColor,21);
 const tail=bezier([-.18,bodyY,-.31],[-1.14-s*.16,.27+h,-.51],[-1.12-s*.12,1.10+s*.08,-.23],[-.86-s*.16,1.30+s*.12,.04]);
 sweep(m,tail,t=>[.055+.29*Math.sin(PI*t)**.8,.035+.26*Math.sin(PI*t)**.85],t=>MIX(SC.coral,SC.cream,smooth(.63,.73,t)),40,24);
 const earBase=headY+.35;softEar(m,-1,s,earBase);softEar(m,1,s,earBase-.015);
 // A single cream-colored muzzle volume flows into two rounded cheek shapes.
 const muzzleY=headY-.19;
 const muzzle=unionField([[[0,muzzleY,.47],[.345,.225,.19]],[[-.24,muzzleY+.04,.42],[.25,.205,.18]],[[.24,muzzleY+.04,.42],[.25,.205,.18]]],.085);
 implicit(m,muzzle,[-.61,muzzleY-.32,.17],[.61,muzzleY+.33,.75],SC.cream,16);
 for(const x of [-.30,.30]){const y=headY+.055,z=front(field,x,y);jewelEye(m,x,y,z+.011,.103,.126);}
 const noseY=muzzleY+.065,noseZ=front(muzzle,0,noseY);
 m.sphere([0,noseY,noseZ+.023],[.093,.060,.045],SC.ink,{lat:15,lon:22});
 littleSmile(m,0,muzzleY-.055,front(muzzle,0,muzzleY-.055)+.012,.072);
 cheek(m,-.48,headY-.12,front(field,-.48,headY-.12)+.009,.095,.047,'#eb9a88');
 cheek(m,.48,headY-.12,front(field,.48,headY-.12)+.009,.095,.047,'#eb9a88');
 for(const x of [-.29,.29])paw(m,x,.115,.25,SC.coralDeep,.18);
 for(const x of [-.24,.24])paw(m,x,.095,-.27,SC.coral,.14);
 // Small folds give the sculpt its paper motif without hard primitive seams.
 line(m,[[-.51,headY+.44,.258],[-.45,headY+.50,.25],[-.39,headY+.53,.22]],.012,SC.coralDeep);
 if(s>=1){const fold=bezier([.20,.83+h,-.30],[.52,.89+h,-.47],[.82,1.17+h,-.38],[.76,1.25+h,-.19]);sweep(m,fold,t=>[.035+.11*Math.sin(PI*t),.055+.07*Math.sin(PI*t)],SC.coralDeep,20,16)}
 if(s===2){const fold=bezier([-.37,.69,-.34],[-.91,.72,-.60],[-1.22,1.23,-.46],[-1.13,1.44,-.38]);sweep(m,fold,t=>[.025+.14*Math.sin(PI*t),.03+.10*Math.sin(PI*t)],SC.coral,23,18);}
 return m.finish();
}
function moonPath(cx,cy,rx,ry,roll=0,z=0){
 return t=>{const theta=.64+(TAU-1.28)*t,v=tiltZ([rx*Math.cos(theta),ry*Math.sin(theta),0],roll);return [cx+v[0],cy+v[1],z+.025*Math.sin(TAU*t)];};
}
function moonRadius(t,r=.34){const a=Math.sin(PI*t);return [.018+r*a**.82*(.85+.15*Math.sin(PI*t)),.025+(r*1.11)*a**.87]}
function moonFaceAt(path,rad,t,dx=0,dy=0){
 const p=path(t),[r,rz]=rad(t);return [p[0]+dx,p[1]+dy,p[2]+rz*Math.sqrt(Math.max(.10,1-(dx*dx+dy*dy)/(r*r)))];
}
function softWing(m,a,b,c,d,col,scale=.2){
 const p=bezier(a,b,c,d);sweep(m,p,t=>[.018+scale*Math.sin(PI*t)**.73,.022+scale*.53*Math.sin(PI*t)**.80],col,28,22);
}
// Night-shadow creature: a rounded crescent sculpture with asymmetric eyes,
// smooth sage crest and tiny rounded feet.
function kuropo(s){
 const m=meshBuilder(),cy=1.16+s*.10,rx=.57+s*.045,ry=.69+s*.075,rad=t=>moonRadius(t,.36+s*.025),path=moonPath(.00,cy,rx,ry,-.09);
 sweep(m,path,rad,t=>MIX(SC.dark,SC.darkLow,.10+.19*smooth(.42,.90,t)),46,28);
 // Soft curled crest, related to the original sage curl motif.
 const a=path(.20),crest=bezier([a[0]+.04,a[1]+.11,-.01],[a[0]+.04,a[1]+.54+s*.04,-.04],[a[0]-.55,a[1]+.52+s*.08,.01],[a[0]-.43,a[1]+.24,.055]);
 sweep(m,crest,t=>[.024+.135*Math.sin(PI*t)**.66,.021+.11*Math.sin(PI*t)**.74],t=>MIX(SC.sage,SC.cream,smooth(.76,.92,t)),34,24);
 const e1=moonFaceAt(path,rad,.49,-.035,.015),e2=moonFaceAt(path,rad,.36,.04,.01);
 goldEye(m,e1[0],e1[1],e1[2]+.01,.145,.157);goldEye(m,e2[0],e2[1],e2[2]+.012,.098,.105);
 const smile=moonFaceAt(path,rad,.60,.025,.01);littleSmile(m,smile[0],smile[1],smile[2]+.032,.053);
 const c=moonFaceAt(path,rad,.53,-.13,-.08);cheek(m,c[0],c[1],c[2]+.007,.073,.034,'#bd8d78');
 const low=path(.80);for(const x of [-.31,-.05]){m.sphere([x,.20+s*.018,-.015],[.06,.18,.075],'#90775b',{lat:12,lon:16});paw(m,x,.072+s*.018,.035,'#927b5e',.11);}
 if(s>=1)softWing(m,[-.54,cy+.08,-.25],[-1.04-s*.08,cy+.15,-.32],[-1.03,cy-.46,-.22],[-.37,cy-.47,-.12],SC.sage,.21+s*.02);
 if(s===2)softWing(m,[-.41,cy+.13,-.38],[-1.16,cy+.45,-.48],[-1.18,cy-.43,-.38],[-.45,cy-.59,-.18],SC.dark,.24);
 return m.finish();
}
// A soft, draped cap with rounded-square perimeter, thickness, and a single
// inlaid indigo cloth swatch. Neither a flat plane nor a sharp cardboard box.
function softCloth(m,center,w,d,stage){
 const N=14,R=40;
 function pt(r,k,under=false){const a=TAU*k/R,u=Math.sign(Math.cos(a))*Math.abs(Math.cos(a))**.57*r,v=Math.sign(Math.sin(a))*Math.abs(Math.sin(a))**.57*r;
  const y=center[1]-.12*r*r+.045*u-.05*v-.045*(Math.max(0,-u)*r)**2-.18*Math.max(0,v)**2*smooth(.50,.96,r)+.030*Math.sin(v*3.1+u*.8);
  return [center[0]+w*u,y+(under?-.035:0),center[2]+d*v];}
 function normal(r,k,under=false){const dr=sub(pt(clamp(r+.004,0,1),k,under),pt(clamp(r-.004,0,1),k,under)),dt=sub(pt(r,k+.02,under),pt(r,k-.02,under));let n=unit(cross(dt,dr));if(length(n)<.01)n=[0,1,0];if(n[1]<0)n=mul(n,-1);return under?mul(n,-1):n;}
 const paint=p=>{const u=(p[0]-center[0])/w,v=(p[2]-center[2])/d;const patch=smooth(.02,.09,u)*smooth(.73,.65,u)*smooth(-.05,.06,v)*smooth(.68,.58,v);return MIX(SC.cream,SC.navy,patch);};
 for(const under of [false,true])for(let i=0;i<N;i++)for(let k=0;k<R;k++){
  const a=i/N,b=(i+1)/N,p=pt(a,k,under),q=pt(b,k,under),r=pt(b,k+1,under),s=pt(a,k+1,under),np=normal(a,k,under),nq=normal(b,k,under),nr=normal(b,k+1,under),ns=normal(a,k+1,under),col=under?SC.creamShadow:paint;
  m.tri(p,q,r,col,[np,nq,nr]);m.tri(p,r,s,col,[np,nr,ns]);
 }
 for(let k=0;k<R;k++){const a=pt(1,k),b=pt(1,k+1),c=pt(1,k+1,true),d=pt(1,k,true);m.tri(a,b,c,SC.creamShadow);m.tri(a,c,d,SC.creamShadow);}
}
function mokuru(s){
 const m=meshBuilder(),y=.88+s*.06,w=1+s*.11;
 const body=unionField([[[0,y,-.045],[.66*w,.54,.54]],[[-.56*w,y+.06,-.02],[.46,.49,.49]],[[.51*w,y+.085,-.05],[.45,.48,.48]],[[-.10,y+.35,-.05],[.51,.43,.47]],[[0,y-.20,.14],[.61*w,.34,.44]]],.14);
 const color=p=>{
  const [x,yy,z]=p,frontness=smooth(-.12,.24,z),left=Math.hypot((x+.50*w)/.40,(yy-y+.065)/.34),right=Math.hypot((x-.50*w)/.40,(yy-y+.055)/.34);
  const cheek=Math.max(smooth(1.05,.84,left),smooth(1.05,.84,right))*frontness;
  const bottom=smooth(y-.14,y-.36,yy)*smooth(.15,.37,Math.abs(x))* .76;
  const c=MIX(SC.gold,SC.cream,Math.max(cheek,bottom));return MIX(c,SC.goldLow,.13*smooth(y+.20,y-.40,yy));
 };
 implicit(m,body,[-1.19*w,.16,-.69],[1.16*w,y+.93,.69],color,28);
 for(const x of [-.22,.22]){const yy=y+.16,z=front(body,x,yy);jewelEye(m,x,yy,z+.011,.079,.107);}
 for(const sign of [-1,1]){
   const points=[];for(let k=0;k<=14;k++){const t=k/14,a=.15+t*TAU*.82,r=.13*(1-.78*t),xx=sign*(.60*w+r*Math.cos(a)),yy=y-.03+r*Math.sin(a);points.push([xx,yy,front(body,xx,yy)+.016]);}
   sweep(m,t=>{const n=clamp(t,0,1)*14,i=Math.min(13,Math.floor(n));return add(points[i],mul(sub(points[i+1],points[i]),n-i));},t=>[.011,.011],'#c99257',17,8);
 }
 const yy=y-.045;littleSmile(m,0,yy,front(body,0,yy)+.023,.085);
 for(const x of [-.37,.37]){const yy=y+.025;cheek(m,x,yy,front(body,x,yy)+.004,.075,.037,'#e8a77c');}
 for(const x of [-.43,0,.43]){const cy=y-(x===0?.54:.45);m.sphere([x*w,cy,.20],[.17,.215,.20],SC.gold,{lat:14,lon:20});}for(const x of [-.27,.27])m.sphere([x*w,y-.43,-.23],[.13,.16,.16],SC.goldLow,{lat:12,lon:16});
 const tail=bezier([.52*w,y-.09,-.28],[.96*w,y-.05,-.32],[1.00*w,y+.46,-.29],[.86*w,y+.51,-.22]);sweep(m,tail,t=>[.015+.19*Math.sin(PI*t),.025+.14*Math.sin(PI*t)],SC.navy,30,22);
 // Hat is placed against the sculpt, with the brim drooping visibly.
 softCloth(m,[-.045,y+.845,.015],.76+s*.12,.66+s*.055,s);
 return m.finish();
}
function yurane(s){
 const m=meshBuilder(),cy=1.23+s*.075,rad=t=>moonRadius(t,.31+s*.021),path=moonPath(0,cy,.59+s*.043,.64+s*.045,.55,.03);
 // Rounded fold-petal fan, visible from behind instead of a flat wedge.
 const blades=4+s;for(let i=0;i<blades;i++){
  const a=-.45+1.80*i/(blades-1),len=.91+s*.15-(i===0?.08:0);
  const root=[.15,cy-.26,-.27],end=[root[0]+len*Math.cos(a),root[1]+len*Math.sin(a),-.26-.12*Math.sin(a)];
  const mid1=add(root,mul(sub(end,root),.31)),mid2=add(root,mul(sub(end,root),.72));mid1[2]-=.12;mid2[2]+=.10;
  softWing(m,root,mid1,mid2,end,i%2===0?SC.cream:SC.plum,.18+s*.017);
 }
 sweep(m,path,rad,t=>MIX(SC.lilac,SC.plum,.09+.10*smooth(.68,1,t)),46,28);
 const p=moonFaceAt(path,rad,.39,.005,.005);
 // Sleepy curved eyes and tiny sculpted blush, a signature of Yurane.
 const eye=bezier([p[0]-.108,p[1]+.012,p[2]+.015],[p[0]-.046,p[1]-.065,p[2]+.039],[p[0]+.045,p[1]-.065,p[2]+.039],[p[0]+.108,p[1]+.012,p[2]+.015]);
 sweep(m,eye,t=>[.016+.004*Math.sin(PI*t),.016],SC.ink,16,12);
 const cheekP=moonFaceAt(path,rad,.45,-.08,-.025);cheek(m,cheekP[0],cheekP[1],cheekP[2]+.01,.095,.049,'#e2a0b9');
 const mouth=moonFaceAt(path,rad,.50,.06,.03);littleSmile(m,mouth[0],mouth[1],mouth[2]+.018,.057);
 for(const x of [-.43,-.10]){m.sphere([x,.35+s*.03,.035],[.106,.22,.14],SC.plum,{lat:14,lon:20});paw(m,x,.19+s*.03,.055,SC.plum,.13);}
 return m.finish();
}
const MAKERS={orika,kuropo,mokuru,yurane},cache=new Map();
function buildModel(id,stage){
 if(!Object.hasOwn(MAKERS,id))throw Error('invalid_species');
 stage=clamp(Math.floor(Number(stage)||0),0,2);const key=id+':'+stage;
 if(cache.has(key))return cache.get(key);
 const raw=MAKERS[id](stage);
 let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<raw.length;i+=9)for(let j=0;j<3;j++){min[j]=Math.min(min[j],raw[i+j]);max[j]=Math.max(max[j],raw[i+j]);}
 const centerX=(min[0]+max[0])/2,centerZ=(min[2]+max[2])/2,base=min[1],scale=(2.04+stage*.15)/Math.max(max[1]-min[1],(max[0]-min[0])*.91);
 for(let i=0;i<raw.length;i+=9){raw[i]=(raw[i]-centerX)*scale;raw[i+1]=(raw[i+1]-base)*scale;raw[i+2]=(raw[i+2]-centerZ)*scale;}
 const model={data:raw,triangles:raw.length/27,height:(max[1]-base)*scale};cache.set(key,model);return model;
}
const vertexSrc=`
attribute vec3 aPos; attribute vec3 aNormal; attribute vec3 aColor;
uniform float uYaw,uPitch,uHop,uSquash,uAspect,uHeight;
varying vec3 vN,vC,vP;
vec3 rotY(vec3 p,float a){float s=sin(a),c=cos(a);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
vec3 rotX(vec3 p,float a){float s=sin(a),c=cos(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
void main(){vec3 p=aPos;p.y*=uSquash;p.x/=sqrt(uSquash);p.z/=sqrt(uSquash);p.y-=.98;
p=rotX(rotY(p,uYaw),uPitch);p.y+=uHop+.02;vN=rotX(rotY(aNormal,uYaw),uPitch);vP=p;vC=aColor;
gl_Position=vec4(p.x/(uHeight*uAspect*.5),p.y/(uHeight*.5),-p.z/8.,1.);}
`;
const fragSrc=`
precision mediump float;
varying vec3 vN,vC,vP;
void main(){vec3 n=normalize(vN);vec3 light=normalize(vec3(-.48,.82,.57));
float lam=max(dot(n,light),0.);float fill=max(dot(n,normalize(vec3(.68,.17,.68))),0.);float shade=.57+.35*lam+.16*fill+.055*max(n.y,0.);float rim=pow(1.-max(n.z,0.),3.)*.035;float spec=pow(max(dot(n,normalize(light+vec3(0.,0.,1.))),0.),26.)*.09;
vec3 c=vC*shade+vec3(.035,.025,.018)*lam+vec3(spec+rim);
gl_FragColor=vec4(clamp(c,0.,1.),1.);}
`;
function webGLRenderer(canvas,model){
 const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('webgl_unavailable');
 const compile=(kind,src)=>{const shader=gl.createShader(kind);gl.shaderSource(shader,src);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader)||'shader');return shader};
 const vs=compile(gl.VERTEX_SHADER,vertexSrc),fs=compile(gl.FRAGMENT_SHADER,fragSrc),program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('program');
 gl.useProgram(program);
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,model.data,gl.STATIC_DRAW);
 for(const [name,n] of [['aPos',0],['aNormal',3],['aColor',6]]){const at=gl.getAttribLocation(program,name);gl.enableVertexAttribArray(at);gl.vertexAttribPointer(at,3,gl.FLOAT,false,36,n*4);}
 const uniforms={};for(const name of ['uYaw','uPitch','uHop','uSquash','uAspect','uHeight'])uniforms[name]=gl.getUniformLocation(program,name);
 gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
 return {draw(v){gl.viewport(0,0,canvas.width,canvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(program);const vals=[v.yaw,v.pitch,v.hop,v.squash,canvas.width/Math.max(1,canvas.height),v.height];Object.keys(uniforms).forEach((k,i)=>gl.uniform1f(uniforms[k],vals[i]));gl.drawArrays(gl.TRIANGLES,0,model.data.length/9);},dispose(){gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);}};
}
// Real triangle-projected 3D fallback on devices with WebGL disabled.
function canvasRenderer(canvas,model){
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('canvas_unavailable');
 const data=model.data,light=unit([-.48,.82,.57]);let image=null,zbuf=null;
 // Depth-tested software rendering (rather than painter sorting) keeps eyes and
 // folded surfaces correct from every angle even when hardware 3D is unavailable.
 return {draw(v){
  const w=canvas.width,h=canvas.height,k=h/v.height;if(w<2||h<2)return;
  if(!image||image.width!==w||image.height!==h){image=ctx.createImageData(w,h);zbuf=new Float32Array(w*h);}
  const pixels=image.data;pixels.fill(0);zbuf.fill(-Infinity);
  const cp=Math.cos(v.pitch),sp=Math.sin(v.pitch),cy=Math.cos(v.yaw),sy=Math.sin(v.yaw),dim=Math.sqrt(v.squash);
  function project(q){
   const x=data[q]/dim,y=data[q+1]*v.squash-.98,z=data[q+2]/dim,xx=x*cy+z*sy,zz=-x*sy+z*cy;
   const ny=data[q+4],nx=data[q+3]*cy+data[q+5]*sy,nz0=-data[q+3]*sy+data[q+5]*cy,nyp=ny*cp-nz0*sp,nzp=ny*sp+nz0*cp;
   const l=Math.max(0,nx*light[0]+nyp*light[1]+nzp*light[2]),fill=Math.max(0,nx*.696+nyp*.174+nzp*.696),f=.57+.35*l+.16*fill+.055*Math.max(nyp,0),rim=(1-Math.max(nzp,0))**3*.035,spec=Math.max(0,nx*(-.276)+nyp*.472+nzp*.837)**26*.09;
   return [w*.5+xx*k,h*.5-(y*cp-zz*sp+v.hop+.02)*k,y*sp+zz*cp,
    255*clamp(data[q+6]*f+.035*l+rim+spec,0,1),255*clamp(data[q+7]*f+.025*l+rim+spec,0,1),255*clamp(data[q+8]*f+.018*l+rim+spec,0,1)];
  }
  for(let i=0;i<data.length;i+=27){
   const a=project(i),b=project(i+9),c=project(i+18),area=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
   if(Math.abs(area)<.001)continue;
   const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   const waX=(b[1]-c[1])/area,waY=(c[0]-b[0])/area,wbX=(c[1]-a[1])/area,wbY=(a[0]-c[0])/area;
   for(let y=y0;y<=y1;y++){
    let wa=waX*(x0+.5-c[0])+waY*(y+.5-c[1]),wb=wbX*(x0+.5-c[0])+wbY*(y+.5-c[1]),idx=y*w+x0;
    for(let x=x0;x<=x1;x++,idx++,wa+=waX,wb+=wbX){
     const wc=1-wa-wb;if(wa<-.00001||wb<-.00001||wc<-.00001)continue;
     const z=wa*a[2]+wb*b[2]+wc*c[2];if(z<zbuf[idx])continue;zbuf[idx]=z;
     const p=idx*4;pixels[p]=wa*a[3]+wb*b[3]+wc*c[3];pixels[p+1]=wa*a[4]+wb*b[4]+wc*c[4];pixels[p+2]=wa*a[5]+wb*b[5]+wc*c[5];pixels[p+3]=255;
    }
   }
  }
  ctx.putImageData(image,0,0);
 },dispose(){}};
}
const active=new Set();
function prune(){for(const v of [...active])if(!v.el.isConnected)v.dispose();}
function unmount(parent){for(const v of [...active])if(v.el===parent||parent.contains?.(v.el))v.dispose();}
function mount(el){
 if(!el||el.__tp3d)return;prune();
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false;
 const model=buildModel(el.dataset.species,el.dataset.stage);
 let canvas=el.querySelector('canvas'),renderer,mode='webgl';
 try{renderer=webGLRenderer(canvas,model)}catch(e){try{const c=canvas.cloneNode(true);canvas.replaceWith(c);canvas=c;renderer=canvasRenderer(canvas,model);mode='canvas'}catch{renderer={draw(){},dispose(){}};mode='none';el.querySelector('[data-tp3d-action="toggle"]')?.setAttribute('hidden','');el.querySelector('.tp-3d-gesture')?.setAttribute('hidden','');}}
 el.dataset.mode=mode==='none'?'illustration':'model';el.dataset.renderer=mode;if(mode==='none')el.querySelector('.tp-gesture-status').textContent='イラスト表示・タップでなでる';
 const status=el.querySelector('.tp-gesture-status'),fx=el.querySelector('.tp-pet-effect');
 let yaw=-.20,pitch=.19,hop=0,squash=1,height=3.30,raf=0,last=0,anim=null,drag=null,disposed=false,effectTimer=0;
 const draw=()=>{if(disposed||el.dataset.mode!=='model'||!canvas.clientWidth||!canvas.clientHeight)return;renderer.draw({yaw,pitch,hop,squash,height});};
 function resize(){const b=canvas.getBoundingClientRect(),dpr=mode==='webgl'?Math.min(2,globalThis.devicePixelRatio||1):Math.min(globalThis.devicePixelRatio||1,1.3,620/Math.max(1,b.width,b.height));if(!b.width||!b.height)return;canvas.width=Math.max(1,Math.round(b.width*dpr));canvas.height=Math.max(1,Math.round(b.height*dpr));draw();}
 function loop(t){raf=0;if(disposed||!el.isConnected){controller.dispose();return;}last=t;if(!anim){draw();return;}
  const p=Math.min(1,(t-anim.start)/anim.duration),ease=1-Math.pow(1-p,3);
  if(anim.kind==='turn'){yaw=anim.from+(anim.to-anim.from)*ease;pitch=anim.pitchFrom+(anim.pitchTo-anim.pitchFrom)*ease;}
  else if(anim.kind==='pet'){hop=Math.max(0,Math.sin(PI*p))*.14;squash=1+Math.sin(p*TAU)*.075;}
  else{hop=Math.max(0,Math.sin(PI*p))*.46;squash=1-Math.sin(p*TAU)*.065;yaw=anim.from+Math.sin(p*TAU)*.32;}
  if(p===1){anim=null;hop=0;squash=1;}draw();if(anim)raf=requestAnimationFrame(loop);
 }
 function begin(a){if(reduced){if(a.kind==='turn'){yaw=a.to;pitch=a.pitchTo;}draw();return;}anim={...a,start:performance.now()};if(!raf)raf=requestAnimationFrame(loop);}
 function turn(to,tilt=pitch){begin({kind:'turn',from:yaw,to,pitchFrom:pitch,pitchTo:tilt,duration:260})}
 function react(kind){if(status)status.textContent=kind==='pet'?'なでなで。うれしそう！':'ぴょこん！ 小さなジャンプ。';
  if(fx){fx.classList.remove('tp-show-effect');void fx.offsetWidth;fx.textContent=kind==='pet'?'♡':'✦';fx.classList.add('tp-show-effect');clearTimeout(effectTimer);effectTimer=setTimeout(()=>fx.classList.remove('tp-show-effect'),1000);}
  if(el.dataset.mode==='model')begin({kind,from:yaw,duration:kind==='pet'?580:800});
  else if(!reduced){el.classList.remove('tp-illustration-bounce');void el.offsetWidth;el.classList.add('tp-illustration-bounce');}
 }
 function toggle(){const isModel=el.dataset.mode==='model';el.dataset.mode=isModel?'illustration':'model';const b=el.querySelector('[data-tp3d-action="toggle"]');if(b){b.textContent=isModel?'3Dで見る':'イラストで見る';b.setAttribute('aria-pressed',String(isModel));}
  if(!isModel)resize();else{if(raf)cancelAnimationFrame(raf);raf=0;anim=null;hop=0;squash=1;}
  el.querySelectorAll('[data-tp3d-action="left"],[data-tp3d-action="right"],[data-tp3d-action="reset"],[data-tp3d-action="tilt"]').forEach(b=>{b.disabled=isModel;});
  if(status)status.textContent=isModel?'イラスト表示':'ドラッグして360°回転';
 }
 function action(e){const b=e.target.closest?.('[data-tp3d-action]');if(!b||b.disabled)return;
  switch(b.dataset.tp3dAction){case 'left':turn((anim?.kind==='turn'?anim.to:yaw)-PI/4);break;case 'right':turn((anim?.kind==='turn'?anim.to:yaw)+PI/4);break;case 'tilt':turn(yaw,pitch<.28?.41:.19);break;case 'reset':turn(yaw+Math.atan2(Math.sin(-.20-yaw),Math.cos(-.20-yaw)),.19);break;case 'pet':react('pet');break;case 'play':react('play');break;case 'toggle':toggle();break;}
 }
 function down(e){if(e.button!==0&&e.pointerType==='mouse')return;if(anim){anim=null;hop=0;squash=1;}drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};try{canvas.setPointerCapture(e.pointerId)}catch{};}
 function move(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;drag.lastX=e.clientX;drag.lastY=e.clientY;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)drag.moved=true;if(drag.moved){yaw+=dx*.013;if(e.pointerType==='mouse')pitch=clamp(pitch+dy*.007,-.24,.43);draw();}
 }
 function up(e){if(!drag||drag.id!==e.pointerId)return;const tap=!drag.moved;drag=null;try{canvas.releasePointerCapture(e.pointerId)}catch{};if(tap)react('pet');}
 function cancel(){drag=null;}
 function key(e){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter','Home'].includes(e.key))return;e.preventDefault();
  if(e.key==='ArrowLeft')turn(yaw-PI/8);if(e.key==='ArrowRight')turn(yaw+PI/8);if(e.key==='ArrowUp')turn(yaw,clamp(pitch+.14,-.24,.43));if(e.key==='ArrowDown')turn(yaw,clamp(pitch-.14,-.24,.43));if(e.key==='Home')turn(-.20,.14);if(e.key===' '||e.key==='Enter')react('pet');
 }
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;ro?.observe(canvas);globalThis.addEventListener?.('resize',resize);
 el.addEventListener('click',action);canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('keydown',key);
 const fallback=el.querySelector('.tp-3d-fallback');fallback?.addEventListener('click',()=>{if(el.dataset.mode==='illustration')react('pet')});
 const controller={el,dispose(){if(disposed)return;disposed=true;ro?.disconnect();globalThis.removeEventListener?.('resize',resize);if(raf)cancelAnimationFrame(raf);clearTimeout(effectTimer);renderer.dispose();active.delete(controller);delete el.__tp3d;}};
 el.__tp3d=controller;active.add(controller);resize();requestAnimationFrame(resize);
}
return {buildModel,triangulate,mount,unmount,prune};
});
