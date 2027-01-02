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
 function tri(a,b,c,col,normals){
  const n=unit(cross(sub(b,a),sub(c,a)));if(length(n)<.01)return;
  const color=typeof col==='string'?rgb(col):col;
  [a,b,c].forEach((p,i)=>verts.push(...p,...(normals?normals[i]:n),...color));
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
function crescent(cx,cy,rx,ry,inner=.44){
 // Closed C silhouette: outer ellipse and a concave inner curve.
 const poly=[];const a=.63,b=TAU-.63;
 for(let i=0;i<=27;i++){const t=a+(b-a)*i/27;poly.push([cx+rx*Math.cos(t),cy+ry*Math.sin(t)]);}
 const end=poly[poly.length-1],start=poly[0];
 for(let i=1;i<18;i++){const t=i/18,k=1-t;const x=k*k*k*end[0]+3*k*k*t*(cx-rx*inner)+3*k*t*t*(cx-rx*inner)+t*t*t*start[0];const y=k*k*k*end[1]+3*k*k*t*(cy-ry*.34)+3*k*t*t*(cy+ry*.34)+t*t*t*start[1];poly.push([x,y]);}
 return poly;
}
function eye(m,x,y,z,r,col=INK,sleep=false){
 if(sleep){m.stroke([[x-r,y+.015,z],[x,y-r*.23,z+.01],[x+r,y+.022,z]],.027,col);return;}
 m.sphere([x,y,z],[r,r*1.05,r*.26],col,{lat:8,lon:12});
}
function feet(m,positions,col=INK){for(const [x,y,z] of positions){m.tube([x,y+.21,z],[x,y+.08,z],.06,.045,col,7);m.sphere([x,y+.05,z+.045],[.11,.063,.13],col,{lat:6,lon:10});}}
function orika(s){
 const m=meshBuilder(),h=1+s*.12,bodyY=.64+s*.062,headY=1.42+s*.15;
 // Folded body, paper-tail prism, asymmetrical triangular ears and cream face planes.
 const tailScale=1+s*.20;
 m.polygon([[-.40,.54],[-.89*tailScale,.53],[-1.06*tailScale,.89+s*.13],[-.86*tailScale,1.20+s*.11],[-.64*tailScale,.81+s*.07],[-.32,.77]],.31,-.31,RED,CORAL,{yaw:-.2,bevel:.02});
 m.polygon([[-.93*tailScale,.73],[-1.05*tailScale,.89+s*.13],[-.86*tailScale,1.20+s*.11],[-.74*tailScale,.93]],.045,-.115,CREAM,CREAM,{bevel:.005});
 if(s===2){m.polygon([[-.48,.54],[-1.30,.36],[-1.38,1.02],[-.88,1.41],[-1.00,.82]],.19,-.48,CORAL,RED,{yaw:.22,bevel:.02});}
 m.crystal([.02,bodyY,0],[.63,.59*h,.48],CORAL,.06);
 m.polygon([[-.32,.45],[.34,.45],[.16,1.05],[-.13,.95]],.07,.42,CREAM,CREAM,{bevel:.01});
 feet(m,[[-.35,.12,.30],[.34,.12,.30],[-.28,.13,-.27],[.29,.13,-.27]],RED);
 m.polygon([[-.73,headY-.35],[-.7,headY+.25],[-.37,headY+.46],[.34,headY+.43],[.74,headY+.13],[.55,headY-.4],[-.15,headY-.48]],.82,.08,CORAL,RED,{bevel:.06});
 m.polygon([[-.65,headY+.15],[-.78,headY+.88+s*.10],[-.20,headY+.39]],.3,-.02,CORAL,RED,{bevel:.03});
 m.polygon([[-.66,headY+.28],[-.70,headY+.73+s*.10],[-.31,headY+.39]],.036,.15,CREAM,CREAM,{bevel:.01});
 m.polygon([[.23,headY+.39],[.65,headY+.75+s*.10],[.66,headY+.08]],.29,-.02,CORAL,RED,{bevel:.035});
 m.polygon([[.36,headY+.35],[.59,headY+.61+s*.1],[.58,headY+.15]],.038,.15,CREAM,CREAM,{bevel:.01});
 // The broad tapered nose is a true wedge, not a billboard.
 m.polygon([[-.53,headY-.10],[-.29,headY+.03],[.57,headY+.08],[.39,headY-.29],[-.04,headY-.4]],.22,.53,CREAM,'#e6c9a5',{bevel:.04});
 eye(m,-.31,headY+.04,.66,.070);eye(m,.33,headY+.05,.66,.064);
 m.crystal([.045,headY-.17,.68],[.12,.082,.08],INK);
 m.stroke([[-.63,headY+.22,.50],[-.36,headY+.18,.51],[-.08,headY+.39,.49]],.018,RED);
 m.stroke([[.60,headY+.21,.48],[.28,headY+.16,.51]],.017,RED);
 return m.finish();
}
function kuropo(s){
 const m=meshBuilder(),cy=1.14+s*.13,rx=.84+s*.07,ry=.86+s*.13;
 m.polygon(crescent(.0,cy,rx,ry,.52),.73,-.02,DARK,'#485658',{bevel:.13});
 if(s>=1){
  m.polygon([[-.67,cy-.02],[-1.02-s*.08,cy+.13],[-.90,cy-.50],[-.20,cy-.56],[.05,cy-.32]],.25,-.32,SAGE,'#688580',{yaw:.2,bevel:.07});
  if(s===2)m.polygon([[-.70,cy+.27],[-1.28,cy+.28],[-1.00,cy-.36],[-.63,cy-.62],[-.18,cy-.48]],.24,-.42,DARK,SAGE,{bevel:.04,yaw:.15});
 }
 const crestPts=[[.04,cy+ry-.07,0],[-.01,cy+ry+.13,-.01],[-.16,cy+ry+.28,-.015],[-.36,cy+ry+.27,-.02],[-.46,cy+ry+.15,.01],[-.39,cy+ry+.05,.055]];
 for(let i=0;i<crestPts.length-1;i++){const r=.115-(i*.005);m.tube(crestPts[i],crestPts[i+1],r,r-.006,i>=3?CREAM:SAGE,12);m.sphere(crestPts[i], [r,r,r],i>=4?CREAM:SAGE,{lat:8,lon:12});}
 m.sphere(crestPts.at(-1),[.085,.085,.085],CREAM,{lat:8,lon:12});
 eye(m,-.43,cy+.10,.396,.155,GOLD);eye(m,-.18,cy+.38,.398,.092,GOLD);
 eye(m,-.43,cy+.10,.440,.054,INK);eye(m,-.18,cy+.38,.432,.035,INK);
 const legY=cy-ry+.01;
 feet(m,s===0?[[-.12,Math.max(.08,legY-.15),0]]:[[-.31,Math.max(.06,legY-.19),.05],[.06,Math.max(.06,legY-.19),-.03]],'#69584a');
 return m.finish();
}
function cloth(m,cx,y,z,w,d){
 // A gently draped, folded paper cloth, visible from front and rear.
 const N=12,M=8;
 function pos(i,j){const u=i/N*2-1,v=j/M*2-1;return [cx+u*w,y-.21*Math.abs(u)+.05*Math.sin(v*PI*1.3+u*2)-.07*Math.abs(v),z+v*d];}
 for(let i=0;i<N;i++)for(let j=0;j<M;j++){
  const a=pos(i,j),b=pos(i+1,j),c=pos(i+1,j+1),d1=pos(i,j+1),col=(i>=3&&i<=6&&j>=2&&j<=4)?NAVY:CREAM;
  m.tri(a,d1,c,col);m.tri(a,c,b,col);const back=[0,-.025,0];m.tri(add(a,back),add(c,back),add(d1,back),'#d7bd95');m.tri(add(a,back),add(b,back),add(c,back),'#d7bd95');
 }
 for(let j=0;j<M;j++)for(const i of [0,N]){const a=pos(i,j),b=pos(i,j+1);m.tube(a,b,.014,.014,'#bfa785',5)}
}
function mokuru(s){
 const m=meshBuilder(),w=1+s*.13,y=.86+s*.09;
 m.sphere([0,y,.0],[.84*w,.66,.59],GOLD);
 m.sphere([-.57*w,y+.22,0],[.46,.52,.47],GOLD);m.sphere([.50*w,y+.23,-.04],[.48,.49,.49],GOLD);m.sphere([.01,y+.41,-.05],[.48,.44,.49],GOLD);
 // Cloud-puff cheeks have hand-drawn, rounded visual weight on both sides.
 m.sphere([-.61*w,y-.05,.32],[.41,.34,.34],CREAM);m.sphere([.58*w,y-.03,.31],[.41,.35,.35],CREAM);
 m.sphere([-.40*w,y-.29,.42],[.35,.22,.28],CREAM);m.sphere([.38*w,y-.29,.42],[.35,.23,.25],CREAM);
 m.sphere([0,y-.25,.48],[.37,.25,.23],GOLD);
 eye(m,-.21,y+.19,.587,.060);eye(m,.19,y+.19,.590,.056);
 m.stroke([[-.07,y-.016,.707],[0,y-.05,.713],[.075,y-.018,.707]],.018,'#7c5e34');
 feet(m,[[-.43,.11,.28],[.04,.11,.35],[.45,.11,.14]],'#c5943d');
 // Little back curl and a crooked patch cloth cap.
 m.sphere([.76*w,y+.01,-.28],[.43,.27,.35],NAVY,{angle:.38});
 m.tube([.02,y+.60,-.02],[-.06,y+.97-s*.02,-.02],.11,.055,GOLD,9);
 cloth(m,-.03,y+1.00+s*.05,-.06,.64+s*.19,.48+s*.065);
 if(s===2){m.sphere([-.87,y+.08,-.22],[.39,.32,.34],GOLD);m.sphere([.89,y+.20,-.28],[.35,.28,.29],CREAM);}
 return m.finish();
}
function fan(m,cx,cy,cz,r,leaves){
 const start=-.64,end=1.18;
 for(let i=0;i<leaves;i++){const a=start+(end-start)*i/leaves,b=start+(end-start)*(i+1)/leaves,mid=(a+b)/2;
  const u=[cx+r*Math.cos(a),cy+r*Math.sin(a),cz+.06],v=[cx+r*1.05*Math.cos(mid),cy+r*1.05*Math.sin(mid),cz+.22],w=[cx+r*Math.cos(b),cy+r*Math.sin(b),cz+.06],o=[cx,cy,cz-.08],col=i%2===0?CREAM:LILAC;
  m.tri(o,u,v,col);m.tri(o,v,w,i%2===0?'#ead3b5':PLUM);
  const q=[0,0,-.045];m.tri(add(o,q),add(v,q),add(u,q),col);m.tri(add(o,q),add(w,q),add(v,q),col);
  m.tube(u,v,.013,.013,PLUM,5);m.tube(v,w,.013,.013,PLUM,5);
 }
}
function yurane(s){
 const m=meshBuilder(),cy=1.14+s*.095,rx=.82+s*.06,ry=.83+s*.08;
 // Rotated crescent: the left horn sweeps upward, a real fan sits behind.
 const pts=crescent(0,cy,rx,ry,.42).map(([x,y])=>{const v=tiltZ([x,y-cy,0],.67);return [v[0],v[1]+cy]});
 fan(m,.22,cy-.21,-.34,1.05+s*.23,3+s);
 m.polygon(pts,.58,.055,LILAC,PLUM,{bevel:.075});
 m.sphere([-.44,cy-.12,.364],[.17,.095,.035],'#d892a8',{lat:7,lon:12});
 eye(m,-.34,cy+.07,.389,.12,INK,true);
 m.stroke([[-.18,cy-.12,.397],[-.12,cy-.15,.399],[-.06,cy-.11,.397]],.019,PLUM);
 feet(m,[[-.38,.15,.07],[.06,.14,.05]],PLUM);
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
float lam=max(dot(n,light),0.);float shade=.69+.35*lam;float rim=pow(1.-max(n.z,0.),2.)*.035;
vec3 c=vC*shade+vec3(.045,.035,.025)*lam+rim;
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
   const l=Math.max(0,nx*light[0]+nyp*light[1]+nzp*light[2]),f=.69+.35*l,rim=(1-Math.max(nzp,0))**2*.035;
   return [w*.5+xx*k,h*.5-(y*cp-zz*sp+v.hop+.02)*k,y*sp+zz*cp,
    255*clamp(data[q+6]*f+.045*l+rim,0,1),255*clamp(data[q+7]*f+.035*l+rim,0,1),255*clamp(data[q+8]*f+.025*l+rim,0,1)];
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
 let yaw=-.22,pitch=.04,hop=0,squash=1,height=3.30,raf=0,last=0,anim=null,drag=null,disposed=false,effectTimer=0;
 const draw=()=>{if(disposed||el.dataset.mode!=='model'||!canvas.clientWidth||!canvas.clientHeight)return;renderer.draw({yaw,pitch,hop,squash,height});};
 function resize(){const b=canvas.getBoundingClientRect(),dpr=mode==='webgl'?Math.min(2,globalThis.devicePixelRatio||1):Math.min(globalThis.devicePixelRatio||1,1.3,480/Math.max(1,b.width,b.height));if(!b.width||!b.height)return;canvas.width=Math.max(1,Math.round(b.width*dpr));canvas.height=Math.max(1,Math.round(b.height*dpr));draw();}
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
  switch(b.dataset.tp3dAction){case 'left':turn((anim?.kind==='turn'?anim.to:yaw)-PI/4);break;case 'right':turn((anim?.kind==='turn'?anim.to:yaw)+PI/4);break;case 'tilt':turn(yaw,pitch<.24?.38:.04);break;case 'reset':turn(yaw+Math.atan2(Math.sin(-.22-yaw),Math.cos(-.22-yaw)),.04);break;case 'pet':react('pet');break;case 'play':react('play');break;case 'toggle':toggle();break;}
 }
 function down(e){if(e.button!==0&&e.pointerType==='mouse')return;if(anim){anim=null;hop=0;squash=1;}drag={id:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,moved:false};try{canvas.setPointerCapture(e.pointerId)}catch{};}
 function move(e){if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY;drag.lastX=e.clientX;drag.lastY=e.clientY;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>7)drag.moved=true;if(drag.moved){yaw+=dx*.013;if(e.pointerType==='mouse')pitch=clamp(pitch+dy*.007,-.24,.43);draw();}
 }
 function up(e){if(!drag||drag.id!==e.pointerId)return;const tap=!drag.moved;drag=null;try{canvas.releasePointerCapture(e.pointerId)}catch{};if(tap)react('pet');}
 function cancel(){drag=null;}
 function key(e){if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' ','Enter','Home'].includes(e.key))return;e.preventDefault();
  if(e.key==='ArrowLeft')turn(yaw-PI/8);if(e.key==='ArrowRight')turn(yaw+PI/8);if(e.key==='ArrowUp')turn(yaw,clamp(pitch+.14,-.24,.43));if(e.key==='ArrowDown')turn(yaw,clamp(pitch-.14,-.24,.43));if(e.key==='Home')turn(-.22,.04);if(e.key===' '||e.key==='Enter')react('pet');
 }
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;ro?.observe(canvas);globalThis.addEventListener?.('resize',resize);
 el.addEventListener('click',action);canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',cancel);canvas.addEventListener('keydown',key);
 const fallback=el.querySelector('.tp-3d-fallback');fallback?.addEventListener('click',()=>{if(el.dataset.mode==='illustration')react('pet')});
 const controller={el,dispose(){if(disposed)return;disposed=true;ro?.disconnect();globalThis.removeEventListener?.('resize',resize);if(raf)cancelAnimationFrame(raf);clearTimeout(effectTimer);renderer.dispose();active.delete(controller);delete el.__tp3d;}};
 el.__tp3d=controller;active.add(controller);resize();requestAnimationFrame(resize);
}
return {buildModel,triangulate,mount,unmount,prune};
});
