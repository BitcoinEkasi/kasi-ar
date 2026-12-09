import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader']});
const p=await b.newPage(); p.on('console',m=>console.log('page:',m.text())); p.on('pageerror',e=>console.log('err:',e.message));
await p.goto('http://localhost:8765/compile.html');
await p.waitForFunction('window.done===true',{timeout:300000,polling:2000});
const r=await p.evaluate('window.result'); fs.writeFileSync(process.argv[2],Buffer.from(r)); console.log('bytes',r.length); await b.close();
