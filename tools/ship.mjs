import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import fs from 'fs';

// minimal FileReader polyfill for GLTFExporter binary output in Node
globalThis.FileReader = class { readAsArrayBuffer(b){ b.arrayBuffer().then(r=>{this.result=r; this.onloadend&&this.onloadend();}); } readAsDataURL(b){ b.arrayBuffer().then(r=>{this.result='data:application/octet-stream;base64,'+Buffer.from(r).toString('base64'); this.onloadend&&this.onloadend();}); } };

// Units: metres. X = length (stern -> bow, +X is bow), Y = up, Z = beam.
const L = 22, B = 3.4, keelY = 0, waterY = 1.9;
const sheer = t => 3.3 + 1.6*Math.pow(1-t,3) + 0.6*Math.pow(t,4);   // deck edge height: high stern, slight bow rise
const halfBeam = t => B * Math.pow(Math.sin(Math.PI*Math.min(1,Math.max(0, 0.08 + t*0.95))) ,0.55) * (t>0.85? 1-(t-0.85)*2.2 : 1);
const keelAt = t => keelY + 0.9*Math.pow(Math.max(0,t-0.8)/0.2,2) + 0.6*Math.pow(Math.max(0,0.12-t)/0.12,2);

const C = {
  hullWood: new THREE.Color(0x6b4527), wale: new THREE.Color(0x3a2414), tar: new THREE.Color(0x231a14),
};
function hullBands(){ // {tar,wood,wale} geometries on one vertex grid; rows split exactly at the waterline so bands are smooth
  const NS=80, NL=14, NU=36, NV=NL+NU; const pos=[]; const idx={tar:[],wood:[],wale:[]};
  const wale=u=> (u>0.28&&u<0.36)||(u>0.66&&u<0.74)||u>0.94;
  for(const side of [1,-1]){
    const base=pos.length/3;
    for(let i=0;i<=NS;i++){ const t=i/NS, x=t*L - L/2, top=sheer(t), k=keelAt(t), hb=halfBeam(t);
      for(let j=0;j<=NV;j++){ const y = j<=NL ? k+(waterY-k)*(j/NL) : waterY+(top-waterY)*((j-NL)/NU); const s=(y-k)/(top-k);
        const w = hb*Math.pow(Math.max(0,1-Math.pow(1-s,2.6)),0.5)*(1-0.06*s*s);
        pos.push(x,y,side*Math.max(0.05,w)); } }
    for(let i=0;i<NS;i++) for(let j=0;j<NV;j++){ const a=base+i*(NV+1)+j, b=a+NV+1;
      const band = j<NL ? 'tar' : (wale((j-NL+0.5)/NU) ? 'wale':'wood');
      if(side>0) idx[band].push(a,b,a+1, b,b+1,a+1); else idx[band].push(a,a+1,b, b,a+1,b+1); }
  }
  const P=new THREE.Float32BufferAttribute(pos,3); const out={};
  for(const k in idx){ const g=new THREE.BufferGeometry(); g.setAttribute('position',P.clone()); g.setIndex(idx[k]); g.computeVertexNormals(); out[k]=g; }
  return out;
}
function transom(){ const t=0, x=-L/2, top=sheer(t), k=keelAt(t), hb=halfBeam(t); const sh=new THREE.Shape();
  const NV=18; const pts=[]; for(let j=0;j<=NV;j++){const s=j/NV; pts.push([hb*Math.pow(1-Math.pow(1-s,2.6),0.5)*(1-0.06*s*s), k+(top-k)*s]);}
  sh.moveTo(0,k); pts.forEach(p=>sh.lineTo(p[0],p[1])); for(let j=NV;j>=0;j--) sh.lineTo(-pts[j][0],pts[j][1]);
  const g=new THREE.ShapeGeometry(sh); g.rotateY(-Math.PI/2); g.translate(x,0,0); return g; }
function deck(y0, x0, x1, inset=0.05){ // deck plank surface following hull width
  const sh=new THREE.Shape(); const N=30; const pts=[];
  for(let i=0;i<=N;i++){ const x=x0+(x1-x0)*i/N, t=(x+L/2)/L; pts.push([x, Math.max(0.05,halfBeam(t)*0.97-inset)]); }
  sh.moveTo(pts[0][0],pts[0][1]); pts.forEach(p=>sh.lineTo(p[0],p[1])); for(let i=N;i>=0;i--) sh.lineTo(pts[i][0],-pts[i][1]);
  const g=new THREE.ExtrudeGeometry(sh,{depth:0.08,bevelEnabled:false}); g.rotateX(Math.PI/2); g.translate(0,y0,0); return g; }
const box=(w,h,d,x,y,z)=>{const g=new THREE.BoxGeometry(w,h,d); g.translate(x,y,z); return g;};
const cyl=(r0,r1,h,x,y,z,rx=0,rz=0,seg=10)=>{const g=new THREE.CylinderGeometry(r0,r1,h,seg); g.rotateX(rx); g.rotateZ(rz); g.translate(x,y,z); return g;};
function line(a,b,r=0.018){ const A=new THREE.Vector3(...a),Bv=new THREE.Vector3(...b); const d=Bv.clone().sub(A); const g=new THREE.CylinderGeometry(r,r,d.length(),4);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize())); const m=A.clone().add(Bv).multiplyScalar(0.5); g.translate(m.x,m.y,m.z); return g; }

// Lateen sail: triangle hung from an angled yard. tack low forward, peak high aft.
function lateen(mx, mastTop, yardLen, scale=1){
  const yard=[], sail=[], cross=[], whites=[]; const tackX=mx+yardLen*0.55, tackY=mastTop-yardLen*0.62, peakX=mx-yardLen*0.45, peakY=mastTop+yardLen*0.22;
  const T=new THREE.Vector3(tackX,tackY,0), P=new THREE.Vector3(peakX,peakY,0); const clew=new THREE.Vector3(mx-yardLen*0.25, tackY-0.2,0);
  yard.push(line([T.x,T.y,0.25],[P.x,P.y,0.25],0.09*scale));
  // sail with belly, subdivided
  const N=14, pos=[], idx=[]; const belly=0.7*scale;
  for(let i=0;i<=N;i++) for(let j=0;j<=N-i;j++){ const u=i/N, v=j/N, w=1-u-v; const p=T.clone().multiplyScalar(w).add(P.clone().multiplyScalar(u)).add(clew.clone().multiplyScalar(v));
    p.z=0.32+belly*4*w*u*0+belly*Math.sin(Math.PI*v)*Math.min(1,(w+u)) *0.9* (1-Math.abs(w-u)); pos.push(p.x,p.y,p.z); }
  const id=(i,j)=>{let o=0; for(let k=0;k<i;k++) o+=N-k+1; return o+j;};
  for(let i=0;i<N;i++) for(let j=0;j<N-i;j++){ idx.push(id(i,j),id(i+1,j),id(i,j+1)); if(j<N-i-1) idx.push(id(i+1,j),id(i+1,j+1),id(i,j+1)); }
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); sg.setIndex(idx); sg.computeVertexNormals(); sail.push(sg);
  // Cross of the Order of Christ, on both faces of the sail, centred on its centroid
  const c=T.clone().add(P).add(clew).multiplyScalar(1/3); const sz=yardLen*0.105;
  const zc=(x,y)=>{ // approximate sail z at point by nearest vertex
    let best=1e9,z=0; for(let k=0;k<pos.length;k+=3){const d=(pos[k]-x)**2+(pos[k+1]-y)**2; if(d<best){best=d;z=pos[k+2];}} return z; };
  const pattee=(a,w0,w1)=>{const sh=new THREE.Shape([[-w1,a],[w1,a],[w0,w0],[a,w1],[a,-w1],[w0,-w0],[w1,-a],[-w1,-a],[-w0,-w0],[-a,-w1],[-a,w1],[-w0,w0]].map(p=>new THREE.Vector2(...p))); return new THREE.ShapeGeometry(sh);};
  for(const off of [0.06,-0.06]){ const z=zc(c.x,c.y)+off;
    cross.push(pattee(sz*1.5,sz*0.22,sz*0.62).translate(c.x,c.y,z));
    const wz=z+Math.sign(off)*0.02; whites.push(new THREE.PlaneGeometry(sz*0.12,sz*2.3).translate(c.x,c.y,wz), new THREE.PlaneGeometry(sz*2.3,sz*0.12).translate(c.x,c.y,wz)); }
  const ropes=[line([mx,mastTop,0],[T.x,T.y,0.25]), line([clew.x,clew.y,clew.z+0.3],[clew.x-0.6,sheer((clew.x-0.6+L/2)/L),halfBeam((clew.x+L/2)/L)*0.9])];
  return {yard,sail,cross,whites,ropes};
}

const parts={wood:[],deck:[],dark:[],sail:[],red:[],rope:[],iron:[],flag:[]};
parts.deck.push(deck(sheer(0.55)-0.25,-L/2+0.4,L/2-1.2));
// stern castle (tolda) with rail
const scX0=-L/2+0.1, scX1=-L/2+5.2, scY=sheer(0.12)+0.1;
parts.deck.push(deck(scY,scX0,scX1,0.12));
parts.wood.push(box(0.12,1.6,halfBeam(0.2)*2-0.2,scX1,scY-0.8,0));
for(let x=scX0+0.3;x<scX1;x+=0.55) for(const s of [1,-1]) parts.dark.push(cyl(0.04,0.04,0.7,x,scY+0.35,s*(halfBeam((x+L/2)/L)*0.95-0.15)));
for(const s of [1,-1]) parts.wood.push(line([scX0+0.2,scY+0.7,s*(halfBeam(0.02)*0.9)],[scX1,scY+0.7,s*(halfBeam(0.24)*0.95-0.15)],0.06));
// door into the captain's cabin
parts.dark.push(box(0.05,1.1,0.8,scX1+0.07,scY-0.55,0));
// rails along the waist
for(let i=0;i<=40;i++){ const t=0.24+i*0.017; if(t>0.95) break; const x=t*L-L/2; for(const s of [1,-1]) parts.dark.push(cyl(0.035,0.035,0.45,x,sheer(t)+0.2,s*halfBeam(t)*0.93)); }
for(const s of [1,-1]){ const pts=[]; for(let i=0;i<=20;i++){const t=0.24+i*0.035; pts.push(new THREE.Vector3(t*L-L/2,sheer(t)+0.45,s*halfBeam(t)*0.93));}
  parts.wood.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),40,0.05,5)); }
// keel, stem post, sternpost, rudder, tiller
parts.dark.push(box(L*0.86,0.25,0.25,-0.5,keelY+0.05,0));
{ const pts=[[L/2-1.2,0.75],[L/2-0.2,0.95],[L/2+0.15,2.2],[L/2+0.35,3.6],[L/2+0.55,4.6]].map(([x,y])=>new THREE.Vector3(x,y,0));
  parts.dark.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),24,0.14,6)); }
parts.dark.push(box(0.25,sheer(0)-keelAt(0)+0.4,0.25,-L/2-0.05,(sheer(0)+keelAt(0))/2,0));
parts.wood.push(box(0.9,3.4,0.18,-L/2-0.55,keelAt(0)+1.75,0));
parts.iron.push(box(0.2,0.08,0.3,-L/2-0.1,1.2,0),box(0.2,0.08,0.3,-L/2-0.1,2.6,0));
// anchor at bow + capstan + water barrels + ship's boat on deck
parts.iron.push(cyl(0.06,0.06,2.0,L/2-2.6,sheer(0.88)-0.2,halfBeam(0.88)*0.98,0,0.2));
parts.iron.push(new THREE.TorusGeometry(0.5,0.05,6,16,Math.PI).rotateY(Math.PI/2).translate(L/2-2.4,sheer(0.88)-1.25,halfBeam(0.88)*0.99));
const dY=sheer(0.55)-0.17;
parts.wood.push(cyl(0.3,0.3,0.7,-1.5,dY+0.35,0,0,0,12));
for(const [x,z] of [[2.0,0.7],[2.0,-0.7],[2.7,0.7],[2.7,-0.7],[-3.2,1.0]]) { parts.wood.push(cyl(0.3,0.25,0.75,x,dY+0.38,z,0,0,12)); parts.iron.push(cyl(0.31,0.31,0.05,x,dY+0.55,z,0,0,12),cyl(0.31,0.31,0.05,x,dY+0.2,z,0,0,12)); }
{ const bt=new THREE.SphereGeometry(1,16,8,0,Math.PI*2,Math.PI/2,Math.PI/2); bt.scale(2.0,0.45,0.7); bt.translate(5.4,dY+0.5,0); parts.wood.push(bt); }
// small swivel guns (berços) on the rails
for(const [t,s] of [[0.35,1],[0.35,-1],[0.62,1],[0.62,-1]]) parts.iron.push(cyl(0.07,0.09,0.8,t*L-L/2,sheer(t)+0.5,s*(halfBeam(t)+0.15),Math.PI/2,0,8));
// masts: three lateen masts (caravela latina): fore tallest
const masts=[{x:3.6,h:17,yard:20},{x:-1.4,h:14,yard:16},{x:-6.3,h:11,yard:11}];
for(const m of masts){ const t=(m.x+L/2)/L, base=keelAt(t)+0.4;
  parts.wood.push(cyl(0.13,0.24,m.h,m.x,base+m.h/2,0,0,0,12));
  const s=lateen(m.x,base+m.h-0.6,m.yard,m.yard/20);
  parts.wood.push(...s.yard); parts.sail.push(...s.sail); parts.red.push(...s.cross); parts.flag.push(...s.whites); parts.rope.push(...s.ropes);
  // shrouds
  for(const side of [1,-1]) for(const dx of [-0.9,0,0.9]) parts.rope.push(line([m.x,base+m.h-1.2,0],[m.x+dx-0.8,sheer(t)+0.4,side*halfBeam(t)*0.95]));
  // masthead + pennant
  parts.dark.push(cyl(0.22,0.18,0.4,m.x,base+m.h+0.1,0,0,0,10));
}
// pennants and stern flag (red cross on white, Order of Christ)
function pennant(x,y,len,h){ const g=new THREE.BufferGeometry(); const N=8,pos=[],idx=[];
  for(let i=0;i<=N;i++){const u=i/N; const w=h*(1-u)*0.5; const z=Math.sin(u*Math.PI*1.5)*0.25*u; pos.push(x-u*len,y+w,z, x-u*len,y-w,z);}  
  for(let i=0;i<N;i++){const a=i*2; idx.push(a,a+1,a+2, a+1,a+3,a+2);} g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
masts.forEach(m=>{ const top=keelAt((m.x+L/2)/L)+0.4+m.h; parts.dark.push(cyl(0.03,0.03,1.4,m.x,top+0.8,0)); parts.red.push(pennant(m.x,top+1.3,m.h*0.35,0.5)); });
parts.dark.push(cyl(0.04,0.04,2.4,-L/2-0.2,scY+1.2,0,0,0.25));
{ const fx=-L/2-0.6, fy=scY+1.8; parts.flag.push(box(1.6,1.1,0.03,fx-0.8,fy,0)); parts.red.push(box(0.3,0.9,0.06,fx-0.8,fy,0),box(1.2,0.3,0.06,fx-0.8,fy,0)); }

const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,roughness:0.85,metalness:0,...o});
const mats={ wood:mat(0x7a5232), deck:mat(0xa98252), dark:mat(0x3b2618), sail:mat(0xefe3c6,{side:THREE.DoubleSide,roughness:0.95}), red:mat(0xb3121b,{side:THREE.DoubleSide}), rope:mat(0xb89a6a), iron:mat(0x2c2c2c,{metalness:0.6,roughness:0.5}), flag:mat(0xf4f0e6,{side:THREE.DoubleSide}) };
mats.wood.name='Oak'; mats.deck.name='Deck planks'; mats.dark.name='Tarred timber'; mats.sail.name='Canvas'; mats.red.name='Cross of the Order of Christ'; mats.rope.name='Hemp rope'; mats.iron.name='Iron'; mats.flag.name='Flag';

function build(scale){
  const root=new THREE.Group(); root.name='Caravel_1488';
  const hb=hullBands(); const hmats={tar:mat(0x2a1f17,{side:THREE.DoubleSide}),wood:mat(0x744a28,{side:THREE.DoubleSide}),wale:mat(0x3a2414,{side:THREE.DoubleSide})};
  hmats.tar.name='Tarred hull'; hmats.wood.name='Hull planking'; hmats.wale.name='Wales';
  for(const k in hb){ const m=new THREE.Mesh(hb[k],hmats[k]); m.name='hull_'+k; root.add(m); }
  root.add(new THREE.Mesh(transom(), mats.wood));
  for(const k in parts){ const gs=parts[k].map(g=>{ g=g.index?g.toNonIndexed():g; for(const a of Object.keys(g.attributes)) if(!['position','normal'].includes(a)) g.deleteAttribute(a); if(!g.attributes.normal) g.computeVertexNormals(); return g; });
    const m=new THREE.Mesh(mergeGeometries(gs), mats[k]); m.name=k; root.add(m); }
  // sit the waterline at y=0 so the ship "floats" on the floor/ground in AR
  root.position.y=-waterY; root.scale.setScalar(1);
  const outer=new THREE.Group(); outer.add(root); outer.scale.setScalar(scale);
  // face the viewer side-on-ish: rotate so bow points to +X (already)
  const scene=new THREE.Scene(); scene.add(outer); return scene;
}
async function save(scene,file){ const ex=new GLTFExporter(); const buf=await ex.parseAsync(scene,{binary:true}); fs.writeFileSync(file,Buffer.from(buf)); console.log(file,(buf.byteLength/1024).toFixed(0)+' KB'); }
const out=process.argv[2];
await save(build(1), out+'/caravel-fullsize.glb');
await save(build(1/30), out+'/caravel-tabletop.glb');
