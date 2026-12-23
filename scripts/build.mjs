import {readFile,writeFile,mkdir,rm,readdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const digest=s=>createHash('sha256').update(s).digest('base64');
await rm('dist',{recursive:true,force:true});
await mkdir('dist/assets',{recursive:true});
for(const n of await readdir('web')) await copyFile('web/'+n,'dist/'+n);
for(const n of await readdir('public/assets')) await copyFile('public/assets/'+n,'dist/assets/'+n);
await copyFile('web/landing.css','dist/landing-v5.css');
// Bundle the only local module so strict-dynamic browsers never need to
// authorize a separate static module import.
let format=await readFile('web/format.js','utf8');
let demo=await readFile('shared/demo-accounts.mjs','utf8');
let app=await readFile('web/app.js','utf8');
let entry='const {exportRows,exportPDF,readImport}=(()=>{\n'+format.replace(/\bexport (?=(?:async )?function)/g,'')+'\nreturn {exportRows,exportPDF,readImport};\n})();\n'+
  'const {DEMO_PASSWORD,DEMO_ROLES,DEMO_TENANTS,demoEmail}=(()=>{\n'+demo.replace(/\bexport /g,'')+'\nreturn {DEMO_PASSWORD,DEMO_ROLES,DEMO_TENANTS,demoEmail};\n})();\n'+
  app.replace(/^import .* from [^\n]+\n/gm,'');
await writeFile('dist/app-v5.js',entry);
let html=await readFile('web/index.html','utf8'),js=Buffer.from(entry);
let inline=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+digest(m[1])+"'");
let appHash=digest(js);
html=html.replace('src="/app-v5.js"','src="/app-v5.js" integrity="sha256-'+appHash+'" crossorigin="anonymous"');
await writeFile('dist/index.html',html);
let csp="default-src 'self'; script-src "+[...inline,"'sha256-"+appHash+"'","'strict-dynamic'","'self'"].join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
await writeFile('dist/_headers','/*\n  Content-Security-Policy: '+csp+'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n  Permissions-Policy: camera=(), microphone=(), geolocation=()\n  Strict-Transport-Security: max-age=31536000\n/assets/*\n  Cache-Control: public, max-age=86400\n/index.html\n  Cache-Control: no-cache\n');
await writeFile('dist/_redirects','/api/* https://conduvera-api.segundolmx.workers.dev/api/:splat 200!\n/app /index.html 200\n/app/* /index.html 200\n/s/* /index.html 200\n');
console.log('Static site built in dist/');
