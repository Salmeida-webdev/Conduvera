import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import worker from '../worker/index.js';
execFileSync(process.execPath,['scripts/build.mjs'],{stdio:'inherit'});
await mkdir('.local',{recursive:true});
let sql=new DatabaseSync('.local/conduvera.sqlite');sql.exec('PRAGMA foreign_keys=ON');
if(!sql.prepare("SELECT name FROM sqlite_master WHERE name='tenants'").get()){
 for(let f of ['drizzle/0000_initial.sql','drizzle/0001_auth.sql'])sql.exec(await readFile(f,'utf8'));
 let password=randomBytes(24).toString('base64url'),salt=randomBytes(16);
 let hash='pbkdf2$100000$'+salt.toString('hex')+'$'+pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex');
 sql.prepare('INSERT INTO tenants(id,name,segment) VALUES(?,?,?)').run('local','Conduvera local','Teste');
 sql.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run('local-owner','local','Administrador local','Proprietário');
 sql.prepare('INSERT INTO credentials(user_id,email,password_hash,must_change,platform_admin) VALUES(?,?,?,1,1)').run('local-owner','admin@localhost.test',hash);
 console.log('Acesso local temporário: admin@localhost.test / '+password);
}
function Statement(s,args=[]){this.bind=(...a)=>new Statement(s,a);this.first=async()=>sql.prepare(s).get(...args)||null;this.all=async()=>({results:sql.prepare(s).all(...args)});this.run=async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})}
let db={prepare:s=>new Statement(s),async batch(stmts){sql.exec('BEGIN');try{let out=[];for(let s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
let port=Number(process.env.PORT||(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:3000)),origin='http://localhost:'+port;
let types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain'};
createServer(async(req,res)=>{
 try{
  let url=new URL(req.url,origin);
  if(url.pathname.startsWith('/api/')){
   let chunks=[];for await(let c of req)chunks.push(c);
   let request=new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
   let response=await worker.fetch(request,{DB:db,APP_ORIGIN:origin},{});
   res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));return;
  }
  let path=decodeURIComponent(url.pathname),root=resolve('dist'),file=resolve(root,'.'+path);
  if(!file.startsWith(root+sep)&&file!==root){res.writeHead(403);res.end();return}
  if(path==='/'||/^\/(app(?:\/.*)?|s\/[a-f0-9]{64})$/.test(path))file=resolve(root,'index.html');
  let body=await readFile(file);
  let headers={'Content-Type':types[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'};
  if(extname(file)==='.html'){
   let h=await readFile('dist/_headers','utf8');
   for(let line of h.split('\n')){let m=line.match(/^  ([\w-]+): (.+)$/);if(m)headers[m[1]]=m[2]}
  }
  res.writeHead(200,headers);res.end(body);
 }catch(e){res.writeHead(e.code==='ENOENT'?404:500);res.end('Solicitação indisponível.')}
}).listen(port,'127.0.0.1',()=>console.log('Conduvera local em '+origin));
