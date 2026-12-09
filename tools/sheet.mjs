import puppeteer from 'puppeteer-core'; import fs from 'fs';
const svg=fs.readFileSync('token/token-front.svg').toString('base64');
const cell=`<div class="c"><img src="data:image/svg+xml;base64,${svg}"></div>`;
const html=`<html><head><style>@page{size:A4;margin:0} body{margin:0;font:10pt system-ui,sans-serif;color:#1d2a3a}
.p{width:210mm;height:297mm;position:relative;padding:12mm 15mm;box-sizing:border-box}
h1{font:bold 15pt Georgia,serif;margin:0 0 2mm} p{margin:0 0 4mm}
.g{display:grid;grid-template-columns:repeat(2,80mm);gap:8mm 12mm;justify-content:center;margin-top:4mm}
.c{width:80mm;height:80mm;display:flex;align-items:center;justify-content:center;position:relative}
.c img{width:70mm;height:70mm;display:block}
.c::after{content:"";position:absolute;width:70.6mm;height:70.6mm;border:0.2mm dashed #999;border-radius:50%}
.ruler{position:absolute;bottom:10mm;left:15mm;width:50mm;border-top:0.4mm solid #000;font-size:8pt;padding-top:1mm}
</style></head><body><div class="p"><h1>Kasi AR · Bartolomeu Dias compass token: stickers</h1>
<p>Print at <b>100% / Actual size</b> (not "fit to page") on matte sticker paper. Each sticker is 70 mm across and fits the recess in the 3D-printed token. Cut on the dashed line. Matte paper works best: glare from gloss can stop the camera from tracking the token. Check the 50 mm line below with a ruler.</p>
<div class="g">${cell.repeat(6)}</div><div class="ruler">this line should measure 50 mm</div></div></body></html>`;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']}); const p=await b.newPage();
await p.setContent(html,{waitUntil:'load'}); await p.pdf({path:'token/kasi-ar-token-stickers-A4.pdf',format:'A4',printBackground:true,preferCSSPageSize:true}); await b.close(); console.log('pdf ok');
