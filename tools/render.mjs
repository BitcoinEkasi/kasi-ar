import puppeteer from 'puppeteer-core'; import fs from 'fs'; import path from 'path';
const [svg,png,size]=process.argv.slice(2); const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage(); await p.setViewport({width:+size,height:+size});
await p.setContent(`<html><body style="margin:0;background:#fff"><img src="data:image/svg+xml;base64,${fs.readFileSync(svg).toString('base64')}" width="${size}" height="${size}"></body></html>`);
await new Promise(r=>setTimeout(r,500)); await p.screenshot({path:png}); await b.close();
