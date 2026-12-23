import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile} from 'node:fs/promises';
import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {DEMO_PASSWORD,DEMO_ROLES,DEMO_TENANTS,demoEmail} from '../shared/demo-accounts.mjs';
import worker from '../worker/index.js';
async function database(){
 let sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(let f of ['drizzle/0000_initial.sql','drizzle/0001_auth.sql'])sql.exec(await readFile(f,'utf8'));
 function Statement(s,args=[]){this.bind=(...a)=>new Statement(s,a);this.first=async()=>sql.prepare(s).get(...args)||null;this.all=async()=>({results:sql.prepare(s).all(...args)});this.run=async()=>({meta:{changes:Number(sql.prepare(s).run(...args).changes)}})}
 let db={prepare:s=>new Statement(s),async batch(stmts){sql.exec('BEGIN');try{let out=[];for(let s of stmts)out.push(await s.run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};
 let pw='test-password-12345',salt=randomBytes(16),hash='pbkdf2$100000$'+salt.toString('hex')+'$'+pbkdf2Sync(pw,salt,100000,32,'sha256').toString('hex');
 for(let [id,role,change,admin] of [['a','Proprietário',0,1],['b','Proprietário',0,0],['s','SDR',0,0],['n','Vendedor',1,0]]){
  let tenant=id==='b'?'tb':'ta';
  sql.prepare('INSERT OR IGNORE INTO tenants(id,name,segment) VALUES(?,?,?)').run(tenant,tenant,'Teste');
  sql.prepare('INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)').run(id,tenant,id,role);
  sql.prepare('INSERT INTO credentials(user_id,email,password_hash,must_change,platform_admin) VALUES(?,?,?,?,?)').run(id,id+'@example.test',hash,change,admin);
 }
 return {db,pw,sql};
}
test('autenticação, isolamento, permissões e documentos',async()=>{
 let {db,pw}=await database();
 async function call(path,body,cookie,origin='https://test.example',method){
  let r=await worker.fetch(new Request('https://test.example/api'+path,{method:method||(body===undefined?'GET':'POST'),headers:{...(body===undefined?{}:{'Content-Type':'application/json',origin}),...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)}),{DB:db,APP_ORIGIN:'https://test.example'},{});
  return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()};
 }
 assert.equal((await call('/profiles')).status,401);
 assert.equal((await call('/login',{userId:'a'})).status,401);
 assert.equal((await call('/login',{email:'a@example.test',password:pw},null,'https://evil.test')).status,403);
 let login=id=>call('/login',{email:id+'@example.test',password:pw});
 let a=await login('a'),b=await login('b'),s=await login('s'),n=await login('n');
 assert.equal(a.status,200);assert.equal(a.data.platformAdmin,true);
 assert.equal((await call('/dashboard',undefined,n.cookie)).status,403);
 let changed=await call('/password',{currentPassword:pw,newPassword:'new-password-12345'},n.cookie);assert.equal(changed.status,200);
 assert.equal((await call('/me',undefined,n.cookie)).status,401);
 let lead=await call('/records',{kind:'lead',title:'Lead',status:'Novo',data:{email:'lead@example.test',consent:true}},a.cookie);
 assert.equal(lead.status,201);
 assert.equal((await call('/records/'+encodeURIComponent(lead.data.id),undefined,b.cookie)).status,404);
 assert.equal((await call('/records?kind=campaign',undefined,s.cookie)).status,403);
 assert.equal((await call('/records',{kind:'campaign',title:'Sem permissão'},s.cookie)).status,403);
 assert.equal((await call('/tenants',{name:'Outra',segment:'Teste'},b.cookie)).status,403);
 assert.equal((await call('/settings',{createUser:true,name:'X',role:'Proprietário',email:'x@example.test',password:pw},a.cookie)).status,400);
 let op=await call('/records',{kind:'opportunity',title:'Venda',status:'Novo lead',data:{relatedId:lead.data.id,value:5000}},a.cookie);assert.equal(op.status,201);
 assert.equal((await call('/copilot/execute',{action:'proposal',recordId:op.data.id},a.cookie)).status,400);
 let prop=await call('/copilot/execute',{action:'proposal',recordId:op.data.id,confirmed:true},a.cookie);assert.equal(prop.status,201);
 let share=await call('/share',{id:prop.data.id},a.cookie),share2=await call('/share',{id:prop.data.id},a.cookie);
 assert.equal((await call('/share/'+share.data.token,{name:'Cliente',action:'aceitar'})).data.state,'Aceita');
 assert.equal((await call('/share/'+share2.data.token,{name:'Cliente',action:'aceitar'})).status,409);
 let contracts=await call('/records?kind=contract',undefined,a.cookie);assert.equal(contracts.data.total,1);
 let cs=await call('/share',{id:contracts.data.records[0].id},a.cookie);
 assert.equal((await call('/share/'+cs.data.token,{name:'Cliente',action:'assinar',signature:[[1,1],[2,2]]})).data.state,'Assinado');
 assert.equal((await call('/records/'+encodeURIComponent(op.data.id),undefined,a.cookie)).data.status,'Venda realizada');
 let form=await call('/records',{kind:'form',title:'Formulário',data:{questions:[{label:'Orçamento',weight:100}]}},a.cookie);
 let fs=await call('/share',{id:form.data.id},a.cookie);
 assert.equal((await call('/share/'+fs.data.token,{name:'Contato',consent:true,answers:{q0:1}})).data.grade,'A');
});
test('perfis públicos acessam somente seus dados e não alteram credenciais',async()=>{
 let {db,sql}=await database();
 let statements=JSON.parse(execFileSync(process.execPath,['scripts/seed-demo.mjs'],{encoding:'utf8',maxBuffer:4*1024*1024}));
 for(let s of statements)sql.exec(s);
 async function call(path,body,cookie){
  let origin='https://test.example';
  let r=await worker.fetch(new Request(origin+'/api'+path,{method:body===undefined?'GET':'POST',headers:{...(body===undefined?{}:{'Content-Type':'application/json',origin}),...(cookie?{cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)}),{DB:db,APP_ORIGIN:origin},{});
  return {status:r.status,cookie:r.headers.get('set-cookie')?.split(';')[0],data:await r.json()};
 }
 for(let t of DEMO_TENANTS)for(let [key,role] of DEMO_ROLES){
  let result=await call('/login',{email:demoEmail(t.key,key),password:DEMO_PASSWORD});
  assert.equal(result.status,200);assert.equal(result.data.user.role,role);
  assert.equal(result.data.tenant.id,'cv-demo-'+t.key);assert.equal(result.data.platformAdmin,false);
  assert.equal(result.data.mustChangePassword,false);
 }
 let a=await call('/login',{email:demoEmail('aurora','proprietario'),password:DEMO_PASSWORD});
 assert.equal((await call('/password',{currentPassword:DEMO_PASSWORD,newPassword:'new-password-12345'},a.cookie)).status,403);
 assert.equal((await call('/settings',{createUser:true},a.cookie)).status,403);
 assert.equal((await call('/tenants',undefined,a.cookie)).status,403);
 let b=await call('/login',{email:demoEmail('vertice','gestor'),password:DEMO_PASSWORD});
 assert.equal((await call('/records/'+encodeURIComponent('cv-demo-aurora:lead:0'),undefined,b.cookie)).status,404);
 assert.equal((await call('/records/'+encodeURIComponent('a'),undefined,a.cookie)).status,404);
 sql.close();
});
