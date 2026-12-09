// Front-face art for the token: 70 mm round sticker, 8-point compass rose with the QR code at its hub.
// The whole image is also the AR image target.  usage: node token-art.mjs out.svg URL
import fs from 'fs'; import QRCode from 'qrcode';
const [out,url]=process.argv.slice(2);
const S=1200, c=S/2, R=S/2-4, ink='#1d2a3a', red='#a3121a', paper='#f3e6c4', sea='#2c4f6b';
const P=(r,deg)=>[c+r*Math.sin(deg*Math.PI/180), c-r*Math.cos(deg*Math.PI/180)]; // 0deg = North (up)
let s=`<svg xmlns="http://www.w3.org/2000/svg" width="${S}" height="${S}" viewBox="0 0 ${S} ${S}">
<defs><path id="ring" d="M ${c} ${c} m -${R-104} 0 a ${R-104} ${R-104} 0 1 1 ${2*(R-104)} 0 a ${R-104} ${R-104} 0 1 1 -${2*(R-104)} 0"/>
<clipPath id="seaclip"><rect x="0" y="${c+90}" width="${c-60}" height="${S}"/></clipPath><clipPath id="inner"><circle cx="${c}" cy="${c}" r="${R-150}"/></clipPath></defs>
<circle cx="${c}" cy="${c}" r="${R}" fill="${paper}"/>
<circle cx="${c}" cy="${c}" r="${R-8}" fill="none" stroke="${ink}" stroke-width="14"/>`;
for(let i=0;i<72;i++){ const a=i*5, l=(i%18==0)?30:(i%2?10:18); const [x1,y1]=P(R-22,a),[x2,y2]=P(R-22-l,a);
  s+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${i%18==0?red:ink}" stroke-width="6"/>`; }
s+=`<text font-family="Georgia,serif" font-weight="bold" font-size="46" letter-spacing="5" fill="${ink}"><textPath href="#ring" startOffset="2%">BARTOLOMEU DIAS ✠ AGUADA DE SÃO BRÁS ✠ 3 FEVEREIRO 1488 ✠ MOSSEL BAY ✠</textPath></text>`;
s+=`<circle cx="${c}" cy="${c}" r="${R-150}" fill="#efe0b8" stroke="${ink}" stroke-width="8"/><g clip-path="url(#inner)">`;
// sea in the lower-left quadrant, coast + padrão in the lower-right: breaks the rose's symmetry
s+=`<g clip-path="url(#seaclip)"><rect x="0" y="0" width="${S}" height="${S}" fill="${sea}"/>`;
for(let row=0;row<8;row++){ let d=`M ${-20-row*21} ${c+130+row*42}`; for(let x=0;x<c-80;x+=60) d+=` q 15 -16 30 0 t 30 0`; s+=`<path d="${d}" fill="none" stroke="${row%2?'#e8dcc0':'#9fc0d6'}" stroke-width="6"/>`; }
s+=`</g>`;
s+=`<path d="M ${S} ${c+60} C ${c+330} ${c+90}, ${c+300} ${c+250}, ${c+180} ${c+330} L ${c+180} ${S} L ${S} ${S} Z" fill="#8a7448" stroke="${ink}" stroke-width="7"/>`;
s+=`<g transform="translate(${c+300} ${c+230})" fill="${ink}"><rect x="-9" y="0" width="18" height="80"/><rect x="-26" y="-28" width="52" height="32"/><rect x="-7" y="-54" width="14" height="28"/></g>`;
s+=`<text x="${c+330}" y="${c+380}" font-family="Georgia,serif" font-style="italic" font-size="34" text-anchor="middle" fill="${paper}">padrão</text>`;
// rhumb lines (portolan style) radiating from the hub, 32 winds
for(let i=0;i<32;i++){ const [x,y]=P(560,i*11.25); s+=`<line x1="${c}" y1="${c}" x2="${x}" y2="${y}" stroke="${i%4?'#7d6b48':red}" stroke-width="${i%4?2.5:4}" opacity="0.85"/>`; }
// small caravel in the upper-left gap (between NW and N... W side)
s+=`<g transform="translate(${c-330} ${c+190}) scale(0.25)" stroke="${ink}" stroke-linejoin="round" stroke-width="14">
<path d="M -260 -40 L -230 -90 L -150 -80 L -140 -40 L 230 -40 Q 290 -60 300 -110 L 310 -100 Q 290 0 200 40 L -190 40 Q -250 20 -260 -40 Z" fill="#5a3a20"/>
<line x1="80" y1="-40" x2="80" y2="-560"/><line x1="-60" y1="-40" x2="-60" y2="-460"/><line x1="-190" y1="-80" x2="-190" y2="-360"/>
<path d="M 300 -150 L -120 -620 L 30 -110 Z" fill="#f7f0dc"/><path d="M 130 -120 L -220 -520 L -90 -100 Z" fill="#f7f0dc"/><path d="M -120 -110 L -330 -420 L -220 -110 Z" fill="#f7f0dc"/>
<g fill="${red}" stroke="none"><path d="M 45 -350 h 30 v -55 h 40 v 55 h 30 v 40 h -30 v 55 h -40 v -55 h -30 z"/><path d="M -110 -300 h 22 v -40 h 30 v 40 h 22 v 30 h -22 v 40 h -30 v -40 h -22 z"/></g></g>`;
// the 8-point rose: two-tone kite for each point
const arm=(deg,len,w,dark,light)=>{ const [tx,ty]=P(len,deg),[lx,ly]=P(w,deg-45),[rx,ry]=P(w,deg+45);
  return `<path d="M ${c} ${c} L ${lx} ${ly} L ${tx} ${ty} Z" fill="${light}" stroke="${ink}" stroke-width="5"/><path d="M ${c} ${c} L ${rx} ${ry} L ${tx} ${ty} Z" fill="${dark}" stroke="${ink}" stroke-width="5"/>`; };
for(const d of [45,135,225,315]) s+=arm(d,300,85,'#6b5b3e',paper);
for(const d of [0,90,180,270]) s+=arm(d,385,110,d===0?red:ink,'#fbf4e2');
// labels
const lab=(t,deg,r,fs)=>{const [x,y]=P(r,deg); return `<text x="${x}" y="${y}" dy="${fs*0.35}" font-family="Georgia,serif" font-weight="bold" font-size="${fs}" text-anchor="middle" fill="${deg===0?red:ink}" stroke="#efe0b8" stroke-width="10" paint-order="stroke">${t}</text>`;};
[['N',0],['E',90],['S',180],['W',270]].forEach(([t,d])=>s+=lab(t,d,420,64));
[['NE',45],['SE',135],['SW',225],['NW',315]].forEach(([t,d])=>s+=lab(t,d,338,46));
// Cross of the Order of Christ above the N tip... placed on the E arm as on Portuguese roses
s+=`</g>`;
// hub with QR code
const qr=QRCode.create(url,{errorCorrectionLevel:'M'}); const n=qr.modules.size, q=290, m=q/(n+2), x0=c-q/2, y0=c-q/2;
s+=`<circle cx="${c}" cy="${c}" r="${q*0.74}" fill="#fff" stroke="${ink}" stroke-width="10"/><rect x="${x0}" y="${y0}" width="${q}" height="${q}" fill="#fff"/>`;
for(let r=0;r<n;r++) for(let k=0;k<n;k++) if(qr.modules.get(r,k)) s+=`<rect x="${(x0+m*(k+1)).toFixed(2)}" y="${(y0+m*(r+1)).toFixed(2)}" width="${(m+0.4).toFixed(2)}" height="${(m+0.4).toFixed(2)}" fill="#000"/>`;
s+=`</svg>`; fs.writeFileSync(out,s); console.log('QR version modules',n);
