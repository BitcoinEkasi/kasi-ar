import * as THREE from 'three'; import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js'; import fs from 'fs';
// Token: Ø76 x 5 mm disc, flat bottom (prints with no supports or bridges).
// Top: Ø71 x 0.6 mm recess for the 70 mm art sticker; in its floor a Ø30.5 x 0.4 mm pocket for a 30 mm round NFC sticker, hidden under the art.
const prof=[[0,0],[37.4,0],[38,0.6],[38,4.4],[37.4,5],[35.5,5],[35.5,4.4],[15.25,4.4],[15.25,4.0],[0,4.0]].map(([r,z])=>new THREE.Vector2(r,z));
const g=new THREE.LatheGeometry(prof,180); g.rotateX(Math.PI/2); // Y-up lathe -> Z-up for slicers
const m=new THREE.Mesh(g); const stl=new STLExporter().parse(m,{binary:true});
fs.writeFileSync(process.argv[2],Buffer.from(stl.buffer)); console.log('ok',stl.byteLength);
