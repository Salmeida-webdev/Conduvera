const KINDS = new Set(['prospect','lead','opportunity','conversation','message','campaign','template','form','automation','appointment','product','proposal','contract','goal','pipeline','task','agent','knowledge','team','attachment']);
const ROLES = ['Proprietário','Administrador','Gestor','SDR','Vendedor','Cliente'];
const isPublicDemo = tenantId => /^cv-demo-(aurora|vertice|nativa)$/.test(tenantId||'');
const STAGES = ['Novo lead','Primeiro contato','Em qualificação','Qualificado','Reunião agendada','Diagnóstico realizado','Proposta enviada','Em negociação','Venda realizada','Oportunidade perdida'];
const ALLOW = {
  'Proprietário': ['*'], 'Administrador':['*'], 'Gestor':['*'],
  'SDR':['prospect','lead','opportunity','conversation','message','form','appointment','task'],
  'Vendedor':['lead','opportunity','conversation','message','appointment','task','proposal','contract'],
  'Cliente':[]
};
const iso = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const json = (v,s=200,h={}) => Response.json(v,{status:s,headers:{'Cache-Control':'no-store',...h}});
const fail = (message,status=400) => { throw Object.assign(new Error(message),{status}); };
const parse = v => { try{return JSON.parse(v||'{}')}catch{return {}} };
const q = (db,sql,...args) => db.prepare(sql).bind(...args);
const all = async (db,sql,...args) => (await q(db,sql,...args).all()).results || [];
const one = async (db,sql,...args) => (await q(db,sql,...args).first()) || null;
const run = (db,sql,...args) => q(db,sql,...args).run();
const publicUser = u => ({id:u.id,name:u.name,role:u.role,tenantId:u.tenant_id,permissions:parse(u.permissions)});
async function hash(s) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
function safePermissions(p){
  if(!p||typeof p!=='object') return {};
  return Object.fromEntries(Object.entries(p).filter(([k,v])=>KINDS.has(k)&&typeof v==='boolean'));
}
function canWrite(u,k) {
  if(u.role==='Cliente') return false;
  const p=parse(u.permissions);
  if (Object.prototype.hasOwnProperty.call(p,k)) return p[k]===true;
  return (ALLOW[u.role]||[]).some(v=>v==='*'||v===k);
}
const encoder=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const unhex=s=>Uint8Array.from(s.match(/.{2}/g)||[],v=>parseInt(v,16));
async function passwordKey(password,salt){
  let key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveBits']);
  return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:100000},key,256));
}
async function passwordHash(password){
  if(typeof password!=='string'||password.length<12||password.length>128) fail('A senha deve ter de 12 a 128 caracteres.');
  let salt=crypto.getRandomValues(new Uint8Array(16));
  return 'pbkdf2$100000$'+hex(salt)+'$'+await passwordKey(password,salt);
}
async function verifyPassword(password,stored){
  let parts=String(stored||'').split('$');
  let valid=parts.length===4&&parts[0]==='pbkdf2'&&parts[1]==='100000'&&/^[a-f0-9]{32}$/.test(parts[2])&&/^[a-f0-9]{64}$/.test(parts[3]);
  let actual=await passwordKey(String(password||'').slice(0,128),unhex(valid?parts[2]:'00000000000000000000000000000000'));
  let expected=valid?parts[3]:'0'.repeat(64),diff=0;
  for(let i=0;i<64;i++) diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
  return valid&&diff===0&&typeof password==='string'&&password.length<=128;
}
function emailOf(v){
  let email=String(v||'').trim().toLowerCase();
  if(email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Informe um e-mail válido.');
  return email;
}
async function rateLimit(db,req,scope,limit=10){
  let key=await hash(scope+':'+(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')||'local').split(',')[0].trim());
  let now=Date.now();
  await run(db,'INSERT INTO login_attempts(key,attempts,reset_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END,reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END',key,now+900000,now,now);
  let row=await one(db,'SELECT attempts FROM login_attempts WHERE key=?',key);
  if(row.attempts>limit) fail('Muitas tentativas. Tente novamente em 15 minutos.',429);
}
async function sessionResponse(db,req,u,extra={}){
  let token=hex(crypto.getRandomValues(new Uint8Array(32))),expires=Date.now()+8*3600000;
  await run(db,'INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)',await hash(token),u.id,expires);
  let secure=new URL(req.url).protocol==='https:'?'; Secure':'';
  return json({user:publicUser(u),tenant:await one(db,'SELECT * FROM tenants WHERE id=?',u.tenant_id),...extra},200,{'Set-Cookie':'cv_session='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=28800'+secure});
}
async function auth(request,db) {
  let token=(request.headers.get('cookie')||'').match(/(?:^|;\s*)cv_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if(!token) fail('Entre para acessar a plataforma.',401);
  let u=await one(db,'SELECT u.*,c.must_change,c.platform_admin FROM sessions s JOIN users u ON u.id=s.user_id JOIN credentials c ON c.user_id=u.id WHERE s.token_hash=? AND s.expires>?',await hash(token),Date.now());
  if(!u) fail('Sessão expirada. Entre novamente.',401);
  return u;
}
function canRead(u,k){
  if(['pipeline','team'].includes(k)) return u.role!=='Cliente';
  return canWrite(u,k);
}
function requireRead(u,k){if(!canRead(u,k)) fail('Sem permissão para consultar este módulo.',403);}
async function getRecord(db,u,id) {
  let r=await one(db,'SELECT * FROM records WHERE id=? AND tenant_id=?',id,u.tenant_id);
  if(!r) fail('Registro não encontrado.',404);
  return {...r,data:parse(r.data)};
}
function scopedRecord(r) { return {...r,data:typeof r.data==='string'?parse(r.data):r.data}; }
function cleanData(value,depth=0) {
  if(depth>5) return null;
  if(typeof value==='string') return value.slice(0,12000);
  if(typeof value==='number') return Number.isFinite(value)?value:0;
  if(typeof value==='boolean'||value===null) return value;
  if(Array.isArray(value)) return value.slice(0,300).map(v=>cleanData(v,depth+1));
  if(typeof value==='object') return Object.fromEntries(Object.entries(value).slice(0,80).filter(([k])=>/^[a-zA-Z0-9_À-ÿ-]{1,60}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)).map(([k,v])=>[k,cleanData(v,depth+1)]));
  return null;
}
function eventStmt(db,u,action,id,detail,eventId=uid()) {
  return q(db,'INSERT OR IGNORE INTO events(id,tenant_id,actor,action,record_id,detail,created) VALUES(?,?,?,?,?,?,?)',u.tenant_id+':'+eventId,u.tenant_id,u.id,action,id,JSON.stringify(detail),iso());
}
function recordStmt(db,r) {
  return q(db,'INSERT OR IGNORE INTO records(id,tenant_id,kind,title,status,data,created,updated) VALUES(?,?,?,?,?,?,?,?)',r.id,r.tenant_id,r.kind,r.title,r.status,JSON.stringify(r.data),r.created,r.updated);
}
async function audit(db,u,action,id,detail) { await eventStmt(db,u,action,id,detail).run(); }
function normalized(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function foldSql(expr){
  let pairs=[['áàâãäÁÀÂÃÄ','a'],['éèêëÉÈÊË','e'],['íìîïÍÌÎÏ','i'],['óòôõöÓÒÔÕÖ','o'],['úùûüÚÙÛÜ','u'],['çÇ','c']];
  let out='lower('+expr+')';
  for(let [chars,to] of pairs) for(let c of chars) out="replace("+out+",'"+c+"','"+to+"')";
  return out;
}
function grade(answers={}) {
  let score=0, factors=[];
  for(let [key,weight,label] of [['budget',30,'Orçamento'],['urgency',30,'Prazo'],['authority',25,'Decisão'],['need',15,'Necessidade']]){
    let n=Math.max(0,Math.min(1,Number(answers[key]||0)));
    score+=n*weight; factors.push({label,points:Math.round(n*weight),max:weight});
  }
  return {score:Math.round(score),grade:score>=85?'A':score>=70?'B':score>=50?'C':score>=30?'D':score>=15?'E':'F',factors};
}
async function automate(db,u,trigger,recordId,eventId) {
  const rules=await all(db,"SELECT * FROM records WHERE tenant_id=? AND kind='automation' AND status='Ativa'",u.tenant_id);
  for(let rule of rules){
    let d=parse(rule.data);
    if(d.trigger!==trigger) continue;
    let key='rule:'+rule.id+':'+eventId;
    let task={id:u.tenant_id+':'+key,tenant_id:u.tenant_id,kind:'task',title:d.action||'Acompanhamento automático',status:'Pendente',data:{relatedId:recordId,ruleId:rule.id,owner:u.name,due:iso().slice(0,10)},created:iso(),updated:iso()};
    let action=normalized(d.action),stm=[];
    if(action.includes('designar')){
      let sdr=await one(db,"SELECT name FROM users WHERE tenant_id=? AND role='SDR' ORDER BY id LIMIT 1",u.tenant_id);
      if(sdr) stm.push(q(db,"UPDATE records SET data=json_set(data,'$.owner',?),updated=? WHERE id=? AND tenant_id=?",sdr.name,iso(),recordId,u.tenant_id));
    }else if(action.includes('funil')||action.includes('negociacao')){
      stm.push(q(db,"UPDATE records SET status='Em negociação',updated=? WHERE id=? AND tenant_id=? AND kind='opportunity'",iso(),recordId,u.tenant_id));
    }else stm.push(recordStmt(db,task));
    stm.push(eventStmt(db,u,'Automação executada',recordId,{ruleId:rule.id,action:d.action},key));
    await db.batch(stm);
  }
}
async function saveRecord(db,u,b,id) {
  let existing=id?await getRecord(db,u,id):null;
  let kind=existing?.kind||b.kind;
  if(!KINDS.has(kind)||!canWrite(u,kind)) fail('Sem permissão para alterar este módulo.',403);
  let title=String(b.title??existing?.title??'').trim().slice(0,180);
  if(!title) fail('Informe um título.');
  let data=cleanData(b.data??existing?.data??{});
  if(kind==='proposal'&&existing) data.version=Number(existing.data.version||1)+1;
  let status=String(b.status??existing?.status??'Ativo').slice(0,60);
  if(kind==='opportunity'){
    let pipelineId=data.pipelineId||existing?.data?.pipelineId;
    if(!pipelineId&&!existing){
      let first=await one(db,"SELECT id FROM records WHERE tenant_id=? AND kind='pipeline' ORDER BY id LIMIT 1",u.tenant_id);
      if(first){pipelineId=first.id;data.pipelineId=first.id;}
    }
    let pipeline=pipelineId?await getRecord(db,u,pipelineId):null;
    if(pipeline&&pipeline.kind!=='pipeline') fail('Funil inválido.');
    let allowed=pipeline?.data?.stages||STAGES;
    if(!allowed.includes(status)) fail('Etapa inválida para este funil.');
  }
  if((kind==='contract'&&status==='Assinado')||(kind==='proposal'&&['Aceita','Recusada'].includes(status))) fail('Use o link de aceite do cliente para concluir o documento.');
  if(data.relatedId) await getRecord(db,u,String(data.relatedId));
  if(data.conversationId) {
    let conversation=await getRecord(db,u,String(data.conversationId));
    if(conversation.kind!=='conversation') fail('Conversa inválida.');
  }
  if(data.email) data.email=String(data.email).trim().toLowerCase().slice(0,254);
  if(['lead','prospect'].includes(kind)&&data.email){
    let dup=await one(db,"SELECT id FROM records WHERE tenant_id=? AND kind=? AND lower(json_extract(data,'$.email'))=? AND id<>? LIMIT 1",u.tenant_id,kind,data.email,id||'');
    if(dup) fail('Contato já cadastrado.',409);
  }
  let key=existing?.id||u.tenant_id+':'+uid(), now=iso();
  if(existing?.kind==='contract'&&existing.status==='Assinado') fail('Contrato assinado é imutável.',409);
  if(existing?.kind==='proposal'&&['Aceita','Recusada'].includes(existing.status)) fail('Proposta encerrada. Crie uma nova versão.',409);
  const r={id:key,tenant_id:u.tenant_id,kind,title,status,data,created:existing?.created||now,updated:now};
  let eventId=uid();
  let stmt=existing?q(db,'UPDATE records SET title=?,status=?,data=?,updated=? WHERE id=? AND tenant_id=?',title,status,JSON.stringify(data),now,key,u.tenant_id):recordStmt(db,r);
  await db.batch([stmt,eventStmt(db,u,existing?'Registro atualizado':'Registro criado',key,{kind,status},eventId)]);
  let trigger=!existing&&kind==='lead'?'Novo lead':kind==='lead'&&status==='Descadastrado'&&existing?.status!==status?'Cliente descadastrado':kind==='lead'&&status==='Qualificado'&&existing?.status!==status?'Lead qualificado':kind==='opportunity'&&status==='Venda realizada'&&existing?.status!==status?'Venda concluída':kind==='appointment'&&!existing?'Reunião agendada':null;
  if(trigger==='Cliente descadastrado'){
    r.data.consent=false;
    await run(db,"UPDATE records SET data=json_set(data,'$.consent',json('false')) WHERE id=? AND tenant_id=?",key,u.tenant_id);
  }
  if(trigger) await automate(db,u,trigger,key,eventId);
  return r;
}
async function dashboard(db,u,period=12) {
  let monthsBack=[3,6,12].includes(Number(period))?Number(period):12;
  let since=new Date();since.setUTCDate(1);since.setUTCHours(0,0,0,0);since.setUTCMonth(since.getUTCMonth()-monthsBack+1);
  let start=since.toISOString();
  let rows=await all(db,'SELECT kind,status,count(*) n,coalesce(sum(CAST(json_extract(data,\'$.value\') AS REAL)),0) value FROM records WHERE tenant_id=? AND created>=? GROUP BY kind,status',u.tenant_id,start);
  rows=rows.filter(r=>canRead(u,r.kind));
  let stats={};for(let r of rows){stats[r.kind]??={count:0,value:0,status:{}};stats[r.kind].count+=r.n;stats[r.kind].value+=r.value;stats[r.kind].status[r.status]=r.n;}
  let months=await all(db,"SELECT substr(created,1,7) month,count(*) n,coalesce(sum(CAST(json_extract(data,'$.value') AS REAL)),0) value FROM records WHERE tenant_id=? AND kind='opportunity' AND created>=? GROUP BY month ORDER BY month",u.tenant_id,start);
  let owners=await all(db,"SELECT json_extract(data,'$.owner') name,count(*) n,coalesce(sum(CAST(json_extract(data,'$.value') AS REAL)),0) value FROM records WHERE tenant_id=? AND kind='opportunity' AND created>=? GROUP BY name ORDER BY value DESC LIMIT 8",u.tenant_id,start);
  let recent=await all(db,"SELECT * FROM records WHERE tenant_id=? AND kind='opportunity' AND created>=? ORDER BY updated DESC LIMIT 6",u.tenant_id,start);
  let series=await all(db,"SELECT kind,status,substr(created,1,7) month,count(*) n,coalesce(sum(CAST(json_extract(data,'$.value') AS REAL)),0) value FROM records WHERE tenant_id=? AND created>=? AND kind IN ('lead','opportunity') GROUP BY kind,status,month ORDER BY month",u.tenant_id,start);
  return {stats,months:canRead(u,'opportunity')?months:[],owners:canRead(u,'opportunity')?owners:[],series:series.filter(r=>canRead(u,r.kind)),recent:canRead(u,'opportunity')?recent.map(scopedRecord):[],stages:STAGES};
}
async function assistant(db,u,body) {
  let text=normalized(body.text).slice(0,1000), related=body.recordId?await getRecord(db,u,body.recordId):null;
  if(related) requireRead(u,related.kind);
  if(body.mode==='sdr'){
    if(!canWrite(u,'conversation')) fail('Sem permissão.',403);
    let cid=body.conversationId, conv=cid?await getRecord(db,u,cid):null;
    if(conv&&conv.kind!=='conversation') fail('Conversa inválida.');
    let now=iso(), id=conv?.id||u.tenant_id+':'+uid();
    let history=conv?.data?.answers||{}, step=Number(conv?.data?.step||0);
    let keys=['need','budget','urgency','authority'], prompts=['Qual é a principal necessidade da sua empresa?','Qual é a faixa de orçamento disponível?','Em quanto tempo pretende contratar?','Você participa da decisão de contratação?'];
    let reply='Olá! Vou ajudar a entender sua necessidade. '+prompts[0];
    if(conv){
      if(text.includes('humano')||text.includes('atendente')){reply='Vou transferir seu atendimento para um vendedor.';conv.status='Aguardando humano';}
      else if(/preco|valor|horario|condico|servico|funcionamento/.test(text)){
        let knowledge=await all(db,"SELECT title,data FROM records WHERE tenant_id=? AND kind='knowledge'",u.tenant_id);
        let words=text.split(/\W+/).filter(w=>w.length>3);
        let ranked=knowledge.map(k=>({k,n:words.filter(w=>normalized(k.title+' '+parse(k.data).body).includes(w)).length})).sort((a,b)=>b.n-a.n);
        reply=ranked[0]?.n?String(parse(ranked[0].k.data).body||'Informação indisponível.'):'Ainda não tenho essa informação cadastrada. Posso encaminhar ao vendedor.';
      }
      else if(step<4){
        let value=String(body.text||'').trim();
        history[keys[step]]=step===0?(value.length>5?1:0.5):(/nao|sem|nenhum|indefinido/.test(text)?0.2:1);
        step++;
        reply=step<4?prompts[step]:'Obrigado! Sua qualificação foi registrada e um vendedor poderá acompanhar.';
        if(step===4) conv.status='Aguardando humano';
      } else reply='Sua qualificação está registrada. Um vendedor dará continuidade ao atendimento.';
    }
    let g=grade(history);
    let data={...(conv?.data||{}),answers:history,step,qualification:g,unread:true};
    let record={id,tenant_id:u.tenant_id,kind:'conversation',title:conv?.title||'Simulação de atendimento '+now.slice(11,16),status:conv?.status||'Em atendimento',data,created:conv?.created||now,updated:now};
    let stm=[conv?q(db,'UPDATE records SET status=?,data=?,updated=? WHERE id=? AND tenant_id=?',record.status,JSON.stringify(data),now,id,u.tenant_id):recordStmt(db,record)];
    for(let [msg,direction] of [[String(body.text||'Início do atendimento'),'cliente'],[reply,'agente']]){
      stm.push(recordStmt(db,{id:u.tenant_id+':'+uid(),tenant_id:u.tenant_id,kind:'message',title:msg.slice(0,1000),status:'Lida',data:{conversationId:id,direction},created:now,updated:now}));
    }
    stm.push(eventStmt(db,u,'Atendimento simulado',id,{step,grade:g.grade}));
    let qualified=step===4&&Number(conv?.data?.step||0)<4;
    if(qualified){
      let leadId=u.tenant_id+':qualified:'+id;
      stm.push(recordStmt(db,{id:leadId,tenant_id:u.tenant_id,kind:'lead',title:'Lead do atendimento '+now.slice(11,16),status:'Qualificado',data:{grade:g.grade,score:g.score,consent:false,origin:'Simulação SDR',relatedId:id},created:now,updated:now}));
      data.leadId=leadId;
      stm.push(q(db,'UPDATE records SET data=? WHERE id=? AND tenant_id=?',JSON.stringify(data),id,u.tenant_id));
      if(g.score>=70) stm.push(recordStmt(db,{id:u.tenant_id+':op:'+id,tenant_id:u.tenant_id,kind:'opportunity',title:'Oportunidade do atendimento',status:'Qualificado',data:{relatedId:leadId,probability:g.score,value:0},created:now,updated:now}));
    }
    await db.batch(stm);
    if(qualified) await automate(db,u,g.grade==='A'?'Lead qualificado':'Novo lead',data.leadId,id+':qualified');
    return {reply,conversationId:id,qualification:g,step};
  }
  if(body.mode==='confirm'){
    if(!body.recordId) fail('Selecione uma oportunidade.');
    return saveRecord(db,u,{status:'Em negociação',data:related.data},related.id);
  }
  let sql="SELECT * FROM records WHERE tenant_id=? AND kind='opportunity'",args=[u.tenant_id],label='Oportunidades comerciais';
  if(/criar|prepar|agendar/.test(text)&&/proposta|reuniao|retorno/.test(text)){
    let action=/proposta/.test(text)?'proposal':'appointment';
    if(!related||related.kind!=='opportunity')return {reply:'Selecione uma oportunidade para preparar a ação.',records:[]};
    return {reply:'Posso preparar '+(action==='proposal'?'uma proposta':'um compromisso')+' para '+related.title+'. Confirme antes de salvar.',suggestion:{action,recordId:related.id},records:[related]};
  }
  if(/sem atendimento|parad|atrasad/.test(text)){sql+=" AND updated < datetime('now','-3 days')";label='Oportunidades sem atualização há três dias';}
  else if(/proposta|venc/.test(text)){sql="SELECT * FROM records WHERE tenant_id=? AND kind='proposal'";label='Propostas registradas';}
  else if(/resum|abordagem/.test(text)&&related){return {reply:related.title+' está em '+related.status+'. Responsável: '+(related.data.owner||'não informado')+'. Valor estimado: R$ '+(related.data.value||0)+'.',records:[related]};}
  else if(/meta|vendedor/.test(text)){sql="SELECT * FROM records WHERE tenant_id=? AND kind='goal'";label='Metas por responsável';}
  else sql+=" AND status NOT IN ('Venda realizada','Oportunidade perdida')";
  sql+=" ORDER BY CAST(json_extract(data,'$.value') AS REAL) DESC LIMIT 8";
  let queriedKind=sql.includes("kind='proposal'")?'proposal':sql.includes("kind='goal'")?'goal':'opportunity';
  requireRead(u,queriedKind);
  let records=(await all(db,sql,...args)).map(scopedRecord);
  return {reply:records.length?label+': encontrei '+records.length+' registros. Confira os registros utilizados abaixo.':'Não encontrei dados suficientes para essa consulta.',records};
}
async function bodyOf(req) {
  let length=Number(req.headers.get('content-length')||0);
  if(length>1500000) fail('Arquivo muito grande.',413);
  let txt=await req.text();
  if(txt.length>1500000) fail('Arquivo muito grande.',413);
  try{return JSON.parse(txt||'{}')}catch{fail('JSON inválido.');}
}
async function listRecords(db,u,url) {
  let kind=url.searchParams.get('kind');
  if(!KINDS.has(kind)) fail('Módulo inválido.');
  requireRead(u,kind);
  if(kind==='attachment') fail('Use a área de anexos.');
  let limit=Math.min(200,Math.max(1,Number(url.searchParams.get('limit'))||40)), offset=Math.max(0,Number(url.searchParams.get('offset'))||0);
  let search=normalized(url.searchParams.get('q')||'').slice(0,200);
  let status=url.searchParams.get('status')||'';
  let where='tenant_id=? AND kind=?',args=[u.tenant_id,kind];
  if(search) {where+=' AND ('+foldSql('title')+' LIKE ? OR '+foldSql('data')+' LIKE ?)';args.push('%'+search+'%','%'+search+'%');}
  if(status) {where+=' AND status=?';args.push(status);}
  let pipeline=url.searchParams.get('pipeline');
  if(pipeline){where+=" AND json_extract(data,'$.pipelineId')=?";args.push(pipeline);}
  let total=(await one(db,'SELECT count(*) n FROM records WHERE '+where,...args)).n;
  let rows=await all(db,'SELECT * FROM records WHERE '+where+' ORDER BY updated DESC,id LIMIT ? OFFSET ?',...args,limit,offset);
  return {records:rows.map(scopedRecord),total,offset,limit};
}
async function prospectSearch(db,u,b) {
  requireRead(u,'prospect');
  let text=normalized(b.text||''), segments=['Odontologia','Engenharia','Educação','Saúde','Tecnologia','Varejo'], cities=['João Pessoa','Campina Grande','Recife','Natal','Fortaleza','Salvador'];
  let seg=b.segment||segments.find(x=>text.includes(normalized(x))||text.includes(normalized(x).slice(0,6)));
  if(text.includes('odontolog')) seg='Odontologia';
  let city=b.city||cities.find(x=>text.includes(normalized(x)));
  let nums=text.match(/(\d+)\s*(?:a|ate|–|-)\s*(\d+)\s*funcion/);
  let min=Number(b.min||nums?.[1]||0),max=Number(b.max||nums?.[2]||99999);
  let sql="SELECT * FROM records WHERE tenant_id=? AND kind='prospect'",args=[u.tenant_id];
  if(seg){sql+=" AND json_extract(data,'$.segment')=?";args.push(seg);}
  if(city){sql+=" AND json_extract(data,'$.city')=?";args.push(city);}
  sql+=" AND CAST(json_extract(data,'$.employees') AS INTEGER) BETWEEN ? AND ?";args.push(min,max);
  let count=(await one(db,'SELECT count(*) n FROM ('+sql+')',...args)).n;
  let rows=await all(db,sql+' ORDER BY CAST(json_extract(data,\'$.score\') AS REAL) DESC LIMIT 80',...args);
  return {records:rows.map(scopedRecord),total:count,filters:{segment:seg||'',city:city||'',min,max},note:'Pesquisa na base da empresa. Resultados limitados a 80.'};
}
async function campaignRun(db,u,id) {
  if(!canWrite(u,'campaign')) fail('Sem permissão.',403);
  let r=await getRecord(db,u,id);
  if(r.kind!=='campaign') fail('Campanha inválida.');
  if(r.status==='Concluída') return r;
  if(r.status==='Cancelada') fail('Campanha cancelada.',409);
  if(r.status==='Pausada') await run(db,"UPDATE records SET status='Em processamento' WHERE id=? AND tenant_id=?",id,u.tenant_id);
  let d={...r.data},cursor=String(d.cursor||''),args=[u.tenant_id,cursor];
  let sql="SELECT * FROM records WHERE tenant_id=? AND kind='lead' AND id>? AND json_extract(data,'$.consent')=1";
  if(d.segment){sql+=" AND json_extract(data,'$.segment')=?";args.push(d.segment);}
  let leads=await all(db,sql+' ORDER BY id LIMIT 20',...args),now=iso(),stm=[];
  let counts={sent:Number(d.sent||0),delivered:Number(d.delivered||0),read:Number(d.read||0),responses:Number(d.responses||0),blocked:Number(d.blocked||0)};
  // Counters of a new simulation start at zero.
  if(!d.cursor&&!d.started){for(let k of Object.keys(counts))counts[k]=0;}
  for(let l of leads){
    let ld=parse(l.data);
    if(!ld.consent||l.status==='Descadastrado'){counts.blocked++;continue;}
    let key=u.tenant_id+':campaign:'+id+':'+l.id,n=counts.sent++;
    let state=n%5===0?'Respondida':n%3===0?'Lida':'Entregue';
    counts.delivered++;if(state!=='Entregue')counts.read++;if(state==='Respondida')counts.responses++;
    let message=String(d.body||'Olá, {{nome}}. Podemos conversar sobre sua necessidade?').replace(/\{\{nome\}\}/gi,l.title).slice(0,1000);
    stm.push(recordStmt(db,{id:key,tenant_id:u.tenant_id,kind:'conversation',title:l.title,status:state==='Respondida'?'Aguardando humano':'Aguardando',data:{relatedId:l.id,campaignId:id,unread:state==='Respondida'},created:now,updated:now}));
    stm.push(recordStmt(db,{id:key+':msg',tenant_id:u.tenant_id,kind:'message',title:message,status:state,data:{conversationId:key,direction:'agente'},created:now,updated:now}));
    if(state==='Respondida')stm.push(recordStmt(db,{id:key+':reply',tenant_id:u.tenant_id,kind:'message',title:'Tenho interesse em conhecer a solução.',status:'Respondida',data:{conversationId:key,direction:'cliente'},created:now,updated:now}));
  }
  let finished=leads.length<20;
  d={...d,...counts,cursor:leads.at(-1)?.id||cursor,started:true,simulated:true};
  let status=finished?'Concluída':'Em processamento';
  stm.push(q(db,"UPDATE records SET status=?,data=?,updated=? WHERE id=? AND tenant_id=? AND status NOT IN ('Pausada','Cancelada')",status,JSON.stringify(d),now,id,u.tenant_id));
  stm.push(eventStmt(db,u,'Campanha simulada',id,{status,...counts},'campaign:'+id+':'+cursor));
  await db.batch(stm);
  return await getRecord(db,u,id);
}
async function processTenant(db,u){
  let due=await all(db,"SELECT id FROM records WHERE tenant_id=? AND kind='campaign' AND status IN ('Agendada','Em processamento') AND coalesce(nullif(json_extract(data,'$.date'),''),'9999')<=? LIMIT 3",u.tenant_id,iso().slice(0,10));
  for(let c of due) await campaignRun(db,u,c.id);
  let rule=await one(db,"SELECT id FROM records WHERE tenant_id=? AND kind='automation' AND status='Ativa' AND json_extract(data,'$.trigger')='Lead sem resposta por 48 horas' LIMIT 1",u.tenant_id);
  if(rule){
    let stale=await all(db,"SELECT id FROM records r WHERE tenant_id=? AND kind='lead' AND status IN ('Novo','Em contato','Acompanhamento') AND updated<? AND NOT EXISTS (SELECT 1 FROM events e WHERE e.id=r.tenant_id||':stale-checked:'||r.id) LIMIT 3",u.tenant_id,new Date(Date.now()-48*3600000).toISOString());
    for(let l of stale){
      await automate(db,u,'Lead sem resposta por 48 horas',l.id,'stale:'+l.id);
      await eventStmt(db,u,'Acompanhamento verificado',l.id,{},'stale-checked:'+l.id).run();
    }
  }
  return {processed:due.length};
}
async function shareCreate(db,u,id) {
  let r=await getRecord(db,u,id);
  if(!['proposal','contract','form'].includes(r.kind)||!canWrite(u,r.kind)) fail('Sem permissão.',403);
  let token=uid().replace(/-/g,'')+uid().replace(/-/g,'');
  let expires=new Date(Date.now()+7*86400000).toISOString();
  let version=Number(r.data.version||1);
  let fields=r.kind==='form'?['questions']:['scope','value','validUntil','payment','version'];
  let data=Object.fromEntries(fields.filter(k=>Object.hasOwn(r.data,k)).map(k=>[k,r.data[k]]));
  let snapshot={title:r.title,data,kind:r.kind,version};
  await db.batch([q(db,'INSERT INTO shares(token,tenant_id,record_id,kind,version,snapshot,created,expires) VALUES(?,?,?,?,?,?,?,?)',token,u.tenant_id,id,r.kind,version,JSON.stringify(snapshot),iso(),expires),eventStmt(db,u,'Link de documento criado',id,{version})]);
  return {token,expires};
}
async function shareAccess(db,token,method,b) {
  if(!/^[a-f0-9]{64}$/.test(token)) fail('Link inválido.',404);
  let s=await one(db,'SELECT * FROM shares WHERE token=?',token);
  if(!s||s.expires<iso()) fail('Link inválido ou expirado.',404);
  let snap=parse(s.snapshot), actor={id:'cliente-externo',tenant_id:s.tenant_id,role:'Cliente'};
  if(method==='GET'){
    await audit(db,actor,'Documento visualizado',s.record_id,{version:s.version});
    if(s.kind==='proposal') await automate(db,actor,'Proposta visualizada',s.record_id,'view:'+token);
    return {document:snap,state:s.state};
  }
  if(s.kind==='form'){
    let name=String(b.name||'').trim().slice(0,120);
    if(!name||b.consent!==true) fail('Informe o nome e autorize o registro.');
    let questions=Array.isArray(snap.data.questions)?snap.data.questions:[];
    let answers=cleanData(b.answers||{}),score=0,max=0,factors=[];
    for(let i=0;i<questions.length;i++){
      let item=questions[i],q=typeof item==='string'?{label:item,weight:25}:item;
      if(q.showIf!==undefined&&q.showIf!==''&&Number(answers['q'+(i-1)]||0)<Number(q.showIf))continue;
      let w=Math.max(0,Math.min(100,Number(q.weight||25))),value=Math.max(0,Math.min(1,Number(answers['q'+i]||0)));
      max+=w;score+=w*value;factors.push({label:q.label,points:Math.round(w*value),max:w});
    }
    score=max?Math.round(score/max*100):0;
    let grade=score>=85?'A':score>=70?'B':score>=50?'C':score>=30?'D':score>=15?'E':'F';
    let id=s.tenant_id+':form:'+uid(),now=iso();
    await db.batch([recordStmt(db,{id,tenant_id:s.tenant_id,kind:'lead',title:name,status:'Qualificado',data:{email:String(b.email||'').slice(0,254),consent:true,origin:'Formulário público',grade,score,factors,answers},created:now,updated:now}),
      eventStmt(db,actor,'Qualificação recebida',id,{grade,score})]);
    await automate(db,actor,grade==='A'?'Lead qualificado':'Novo lead',id,id);
    return {state:'Recebido',grade,score};
  }
  if(s.state!=='Disponível') fail('Este documento já foi respondido.',409);
  let action=b.action, name=String(b.name||'').trim().slice(0,120);
  if(!['aceitar','recusar','alterar','assinar'].includes(action)||!name) fail('Informe nome e ação.');
  if(s.kind==='contract'&&action!=='assinar') fail('Use a assinatura demonstrativa.');
  if(s.kind==='proposal'&&action==='assinar') fail('Ação inválida.');
  if(action==='assinar'&&(!Array.isArray(b.signature)||b.signature.length<2)) fail('Desenhe sua assinatura.');
  let state={aceitar:'Aceita',recusar:'Recusada',alterar:'Alteração solicitada',assinar:'Assinado'}[action];
  let record=await one(db,'SELECT * FROM records WHERE id=? AND tenant_id=?',s.record_id,s.tenant_id);
  if(!record) fail('Documento indisponível.',404);
  if(['Aceita','Recusada','Assinado'].includes(record.status)) fail('Documento já concluído.',409);
  if(Number(parse(record.data).version||1)!==Number(s.version)) fail('Uma nova versão foi criada. Solicite um link atualizado.',409);
  let d=parse(record.data),now=iso(),receipt=JSON.stringify({id:uid(),name,at:now,signature:cleanData(b.signature||[])});
  let result=await db.batch([
    q(db,"UPDATE shares SET state=?,signature=? WHERE token=? AND state='Disponível' AND EXISTS (SELECT 1 FROM records WHERE id=? AND tenant_id=? AND status NOT IN ('Aceita','Recusada','Assinado','Alteração solicitada') AND coalesce(json_extract(data,'$.version'),1)=?)",state,receipt,token,s.record_id,s.tenant_id,s.version),
    q(db,"UPDATE records SET status=?,updated=? WHERE id=? AND tenant_id=? AND EXISTS (SELECT 1 FROM shares WHERE token=? AND signature=?)",state,now,s.record_id,s.tenant_id,token,receipt),
    q(db,"UPDATE shares SET state='Substituído' WHERE tenant_id=? AND record_id=? AND token<>? AND state='Disponível' AND EXISTS (SELECT 1 FROM shares WHERE token=? AND signature=?)",s.tenant_id,s.record_id,token,token,receipt)
  ]);
  if(!result[0].meta.changes) fail('Documento já respondido ou atualizado.',409);
  await audit(db,actor,'Documento '+state,s.record_id,{version:s.version,name});
  if(action==='aceitar'){
    let cid=s.tenant_id+':contract:'+s.record_id+':v'+s.version;
    await recordStmt(db,{id:cid,tenant_id:s.tenant_id,kind:'contract',title:'Contrato · '+snap.title,status:'Aguardando',data:{...snap.data,relatedId:d.relatedId,proposalId:s.record_id,version:s.version},created:now,updated:now}).run();
  }
  if(action==='assinar'&&d.relatedId){
    let op=await one(db,"SELECT id FROM records WHERE id=? AND tenant_id=? AND kind='opportunity'",d.relatedId,s.tenant_id);
    if(op) await saveRecord(db,actor,{status:'Venda realizada'},op.id).catch(async()=>{
      await run(db,'UPDATE records SET status=?,updated=? WHERE id=? AND tenant_id=?','Venda realizada',now,op.id,s.tenant_id);
      await audit(db,actor,'Venda realizada',op.id,{contract:s.record_id});
    });
  }
  if(action==='aceitar') await automate(db,actor,'Proposta aceita',s.record_id,'share:'+token);
  return {state};
}
async function api(req,env,url) {
  let db=env.DB;
  if(!db) fail('Banco D1 indisponível.',503);
  let path=url.pathname,method=req.method;
  if(method!=='GET'&&method!=='HEAD'){
    let origin=req.headers.get('origin');
    let allowed=env.APP_ORIGIN||url.origin;
    if(!origin||origin!==allowed) fail('Origem inválida.',403);
    if(!req.headers.get('content-type')?.includes('application/json')) fail('Use JSON.',415);
  }
  if(path==='/api/login'&&method==='POST'){
    await rateLimit(db,req,'login',60);
    let b=await bodyOf(req),email=String(b.email||'').trim().toLowerCase().slice(0,254);
    let c=await one(db,'SELECT u.*,c.password_hash,c.must_change,c.platform_admin FROM credentials c JOIN users u ON u.id=c.user_id WHERE c.email=?',email);
    let ok=await verifyPassword(b.password,c?.password_hash);
    if(!c||!ok) fail('E-mail ou senha inválidos.',401);
    if(isPublicDemo(c.tenant_id)) c.platform_admin=0;
    return sessionResponse(db,req,c,{mustChangePassword:!!c.must_change,platformAdmin:!!c.platform_admin});
  }
  if(path.startsWith('/api/share/')){
    let token=path.slice('/api/share/'.length);
    if(method==='POST') await rateLimit(db,req,'share',30);
    if(method==='GET'||method==='POST')return json(await shareAccess(db,token,method,method==='POST'?await bodyOf(req):{}));
    fail('Método inválido.',405);
  }
  let u=await auth(req,db);
  if(isPublicDemo(u.tenant_id)){
    u.platform_admin=0;
    if(method!=='GET'&&method!=='HEAD'&&path!=='/api/logout'){
      if(['/api/password','/api/settings','/api/tenants','/api/share','/api/attachments','/api/import'].includes(path)||path.startsWith('/api/tenants/'))
        fail('Esta ação exige uma conta da empresa.',403);
      await rateLimit(db,req,'demo-write',120);
    }
  }
  if(path==='/api/me'&&method==='GET') return json({user:publicUser(u),tenant:await one(db,'SELECT * FROM tenants WHERE id=?',u.tenant_id),mustChangePassword:!!u.must_change,platformAdmin:!!u.platform_admin});
  if(path==='/api/password'&&method==='POST'){
    let b=await bodyOf(req),c=await one(db,'SELECT password_hash FROM credentials WHERE user_id=?',u.id);
    await rateLimit(db,req,'password',30);
    if(!await verifyPassword(b.currentPassword,c.password_hash)) fail('Senha atual inválida.',401);
    let next=await passwordHash(b.newPassword);
    await db.batch([q(db,'UPDATE credentials SET password_hash=?,must_change=0 WHERE user_id=?',next,u.id),q(db,'DELETE FROM sessions WHERE user_id=?',u.id),eventStmt(db,u,'Senha alterada',null,{})]);
    return sessionResponse(db,req,u,{mustChangePassword:false,platformAdmin:!!u.platform_admin});
  }
  if(u.must_change && path!=='/api/logout') fail('Altere sua senha para continuar.',403);
  if(path==='/api/logout'&&method==='POST'){
    let token=(req.headers.get('cookie')||'').match(/(?:^|;\s*)cv_session=([^;]+)/)?.[1];
    if(token) await run(db,'DELETE FROM sessions WHERE token_hash=?',await hash(token));
    return json({ok:true},200,{'Set-Cookie':'cv_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'});
  }
  if(path==='/api/dashboard'&&method==='GET') return json(await dashboard(db,u,url.searchParams.get('months')));
  if(path==='/api/records'&&method==='GET') return json(await listRecords(db,u,url));
  if(path==='/api/records'&&method==='POST') return json(await saveRecord(db,u,await bodyOf(req)),201);
  if(path.startsWith('/api/records/')&&(method==='GET'||method==='PATCH')){
    let id=decodeURIComponent(path.slice('/api/records/'.length));
    if(method==='GET'){let r=await getRecord(db,u,id);requireRead(u,r.kind);return json(r);}
    return json(await saveRecord(db,u,await bodyOf(req),id));
  }
  if(path==='/api/prospect'&&method==='POST') return json(await prospectSearch(db,u,await bodyOf(req)));
  if(path==='/api/attachments'&&method==='POST'){
    let b=await bodyOf(req),parent=await getRecord(db,u,String(b.relatedId||''));
    if(!canWrite(u,parent.kind)) fail('Sem permissão.',403);
    let content=String(b.content||'');
    if(content.length>1400000||!/^[A-Za-z0-9+/]*={0,2}$/.test(content)) fail('Arquivo inválido ou maior que 1 MB.');
    let now=iso(),id=u.tenant_id+':'+uid(),name=String(b.name||'arquivo').replace(/[\\/]/g,'_').slice(0,180);
    await db.batch([recordStmt(db,{id,tenant_id:u.tenant_id,kind:'attachment',title:name,status:'Disponível',data:{relatedId:parent.id,content},created:now,updated:now}),eventStmt(db,u,'Anexo incluído',parent.id,{attachmentId:id,name})]);
    return json({id,name},201);
  }
  if(path==='/api/attachments'&&method==='GET'){
    let id=url.searchParams.get('related');let parent=await getRecord(db,u,id);requireRead(u,parent.kind);
    let rows=await all(db,"SELECT id,title,created FROM records WHERE tenant_id=? AND kind='attachment' AND json_extract(data,'$.relatedId')=?",u.tenant_id,id);
    return json({records:rows});
  }
  if(path.startsWith('/api/attachments/')&&method==='GET'){
    let r=await getRecord(db,u,decodeURIComponent(path.slice('/api/attachments/'.length)));
    if(r.kind!=='attachment') fail('Anexo inválido.',404);
    let parent=await getRecord(db,u,r.data.relatedId);requireRead(u,parent.kind);
    return json({name:r.title,content:r.data.content});
  }
  if(path==='/api/analytics'&&method==='GET'){
    if(!['Proprietário','Administrador','Gestor'].includes(u.role)) fail('Sem permissão.',403);
    let campaign=await all(db,"SELECT title,status,data FROM records WHERE tenant_id=? AND kind='campaign'",u.tenant_id);
    let totals={sent:0,delivered:0,read:0,responses:0,blocked:0};
    for(let r of campaign){let d=parse(r.data);for(let k of Object.keys(totals))totals[k]+=Number(d[k]||0);}
    let ai=await all(db,"SELECT status,count(*) n FROM records WHERE tenant_id=? AND kind='conversation' GROUP BY status",u.tenant_id);
    let events=await one(db,"SELECT count(*) n FROM events WHERE tenant_id=? AND action='Atendimento simulado'",u.tenant_id);
    let goals=await all(db,"SELECT * FROM records WHERE tenant_id=? AND kind='goal'",u.tenant_id);
    let sales=await all(db,"SELECT json_extract(data,'$.owner') owner,count(*) n,coalesce(sum(CAST(json_extract(data,'$.value') AS REAL)),0) value FROM records WHERE tenant_id=? AND kind='opportunity' AND status='Venda realizada' GROUP BY owner",u.tenant_id);
    return json({campaign:totals,conversations:ai,aiEvents:events.n,goals:goals.map(scopedRecord),sales});
  }
  if(path==='/api/import'&&method==='POST'){
    let b=await bodyOf(req);
    if(!['lead','prospect'].includes(b.kind)||!Array.isArray(b.rows)||b.rows.length>100) fail('Importação inválida.');
    let result={created:0,duplicates:0,errors:[]};
    for(let row of b.rows){
      try{await saveRecord(db,u,{kind:b.kind,title:row.title||row.nome||row.name,status:'Novo',data:{email:row.email||'',city:row.city||row.cidade||'',segment:row.segment||row.segmento||'',origin:'Importação',consent:row.consent===true||normalized(row.consentimento)==='sim'}});result.created++;}
      catch(e){if(e.status===409)result.duplicates++;else result.errors.push(e.message);}
    }
    return json(result);
  }
  if(path==='/api/assistant'&&method==='POST') return json(await assistant(db,u,await bodyOf(req)));
  if(path==='/api/copilot/execute'&&method==='POST'){
    let b=await bodyOf(req);
    if(b.confirmed!==true||!['proposal','appointment'].includes(b.action)) fail('Confirmação inválida.');
    let op=await getRecord(db,u,b.recordId);
    if(op.kind!=='opportunity') fail('Selecione uma oportunidade.');
    let r=await saveRecord(db,u,b.action==='proposal'?
      {kind:'proposal',title:'Proposta · '+op.title,status:'Rascunho',data:{relatedId:op.id,value:op.data.value||0,scope:op.data.notes||'Serviços comerciais',version:1}}:
      {kind:'appointment',title:'Retorno · '+op.title,status:'Agendado',data:{relatedId:op.id,date:b.date||iso().slice(0,10),time:b.time||'10:00',owner:op.data.owner||u.name}});
    await audit(db,u,'Ação do copiloto confirmada',r.id,{action:b.action,relatedId:op.id});
    return json(r,201);
  }
  if(path==='/api/grade'&&method==='POST'){
    if(!canWrite(u,'lead')) fail('Sem permissão.',403);
    let b=await bodyOf(req),g=grade(b.answers);
    if(b.id){let r=await getRecord(db,u,b.id);await saveRecord(db,u,{status:'Qualificado',data:{...r.data,grade:g.grade,score:g.score,factors:g.factors}},r.id);}
    return json(g);
  }
  if(path==='/api/campaign/run'&&method==='POST') return json(await campaignRun(db,u,(await bodyOf(req)).id));
  if(path==='/api/process'&&method==='POST'){
    if(!canWrite(u,'campaign')) return json({processed:0});
    return json(await processTenant(db,u));
  }
  if(path==='/api/share'&&method==='POST') return json(await shareCreate(db,u,(await bodyOf(req)).id));
  if(path==='/api/events'&&method==='GET'){
    if(!['Proprietário','Administrador','Gestor'].includes(u.role)) fail('Sem permissão.',403);
    let rows=await all(db,'SELECT * FROM events WHERE tenant_id=? ORDER BY created DESC LIMIT 100',u.tenant_id);
    return json({records:rows.map(r=>({...r,detail:parse(r.detail)}))});
  }
  if(path==='/api/settings'&&!['Proprietário','Administrador'].includes(u.role)) fail('Sem permissão.',403);
  if(path==='/api/settings'&&method==='GET') return json({tenant:await one(db,'SELECT * FROM tenants WHERE id=?',u.tenant_id),users:await all(db,'SELECT u.id,u.name,u.role,u.permissions,c.email FROM users u LEFT JOIN credentials c ON c.user_id=u.id WHERE u.tenant_id=?',u.tenant_id)});
  if(path==='/api/tenants'&&method==='GET'){
    if(!u.platform_admin) fail('Sem permissão de plataforma.',403);
    return json({tenants:await all(db,'SELECT id,name,segment FROM tenants ORDER BY name')});
  }
  let ownerRoute=path.match(/^\/api\/tenants\/([^/]+)\/owner$/);
  if(ownerRoute&&method==='POST'){
    if(!u.platform_admin) fail('Sem permissão de plataforma.',403);
    let b=await bodyOf(req),tenantId=decodeURIComponent(ownerRoute[1]);
    if(!await one(db,'SELECT id FROM tenants WHERE id=?',tenantId)) fail('Empresa não encontrada.',404);
    let email=emailOf(b.email),name=String(b.name||'').trim().slice(0,100),pw=await passwordHash(b.password);
    if(!name) fail('Informe o nome.');
    if(await one(db,'SELECT user_id FROM credentials WHERE email=?',email)) fail('E-mail já cadastrado.',409);
    let id=tenantId+'-'+uid();
    await db.batch([q(db,'INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)',id,tenantId,name,'Proprietário'),
      q(db,'INSERT INTO credentials(user_id,email,password_hash,must_change) VALUES(?,?,?,1)',id,email,pw),
      eventStmt(db,u,'Responsável de empresa provisionado',null,{tenantId,userId:id})]);
    return json({id},201);
  }
  if(path==='/api/tenants'&&method==='POST'){
    if(!u.platform_admin) fail('Sem permissão de plataforma.',403);
    let b=await bodyOf(req),name=String(b.name||'').trim().slice(0,100),segment=String(b.segment||'').trim().slice(0,80);
    if(!name||!segment||!String(b.admin||'').trim()) fail('Informe empresa, segmento e responsável.');
    let email=emailOf(b.email),pw=await passwordHash(b.password),id='t-'+uid(),userId=id+'-owner';
    if(await one(db,'SELECT user_id FROM credentials WHERE email=?',email)) fail('E-mail já cadastrado.',409);
    await db.batch([q(db,'INSERT INTO tenants(id,name,segment,settings) VALUES(?,?,?,?)',id,name,segment,JSON.stringify({plan:'Essencial'})),
      q(db,'INSERT INTO users(id,tenant_id,name,role) VALUES(?,?,?,?)',userId,id,String(b.admin).trim().slice(0,100),'Proprietário'),
      q(db,'INSERT INTO credentials(user_id,email,password_hash,must_change) VALUES(?,?,?,1)',userId,email,pw),
      eventStmt(db,u,'Empresa criada',null,{tenantId:id,name})]);
    return json({id,name},201);
  }
  if(path==='/api/settings'&&method==='POST'){
    if(!['Proprietário','Administrador'].includes(u.role)) fail('Sem permissão.',403);
    let b=await bodyOf(req);
    if(b.createUser){
      let name=String(b.name||'').trim().slice(0,100),role=b.role,email=emailOf(b.email);
      if(!name||!ROLES.slice(1).includes(role)||(role==='Administrador'&&u.role!=='Proprietário')) fail('Nome ou perfil inválido.');
      if(await one(db,'SELECT user_id FROM credentials WHERE email=?',email)) fail('E-mail já cadastrado.',409);
      let id=u.tenant_id+'-'+uid(),pw=await passwordHash(b.password);
      await db.batch([q(db,'INSERT INTO users(id,tenant_id,name,role,permissions) VALUES(?,?,?,?,?)',id,u.tenant_id,name,role,JSON.stringify(safePermissions(b.permissions))),
        q(db,'INSERT INTO credentials(user_id,email,password_hash,must_change) VALUES(?,?,?,1)',id,email,pw),
        eventStmt(db,u,'Usuário criado',null,{userId:id,role})]);
    }else if(b.userId){
      let target=await one(db,'SELECT * FROM users WHERE id=? AND tenant_id=?',b.userId,u.tenant_id);
      if(!target||!ROLES.slice(1).includes(b.role)||target.role==='Proprietário'||(u.role!=='Proprietário'&&(target.role==='Administrador'||b.role==='Administrador'))) fail('Perfil inválido.',403);
      let credentialStatements=[];
      if(b.password){
        let email=emailOf(b.email),pw=await passwordHash(b.password);
        let taken=await one(db,'SELECT user_id FROM credentials WHERE email=?',email);
        if(taken&&taken.user_id!==b.userId) fail('E-mail já cadastrado.',409);
        credentialStatements.push(q(db,'INSERT INTO credentials(user_id,email,password_hash,must_change) VALUES(?,?,?,1) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,password_hash=excluded.password_hash,must_change=1',b.userId,email,pw));
      }
      await db.batch([...credentialStatements,q(db,'UPDATE users SET role=?,permissions=? WHERE id=? AND tenant_id=?',b.role,JSON.stringify(safePermissions(b.permissions)),b.userId,u.tenant_id),
        q(db,'DELETE FROM sessions WHERE user_id=?',b.userId),eventStmt(db,u,'Perfil atualizado',null,{userId:b.userId,role:b.role})]);
    }else{
      let settings={plan:String(b.plan||'Profissional').slice(0,40),goal:Math.max(0,Number(b.goal)||0)};
      await run(db,'UPDATE tenants SET settings=? WHERE id=?',JSON.stringify(settings),u.tenant_id);
      await audit(db,u,'Configuração atualizada',null,{});
    }
    return json({ok:true});
  }
  fail('Rota não encontrada.',404);
}
export default {
  async scheduled(controller,env,ctx) {
    if(!env.DB)return;
    let tenants=await all(env.DB,'SELECT id FROM tenants');
    for(let t of tenants){
      let u={id:'sistema',name:'Sistema',tenant_id:t.id,role:'Proprietário',permissions:'{}'};
      await processTenant(env.DB,u);
    }
  },
  async fetch(request,env,ctx) {
    let url=new URL(request.url);
    try{
      if(url.pathname.startsWith('/api/')) return await api(request,env,url);
      return new Response('Not found',{status:404});
    }catch(e){return json({error:e.status?e.message:'Falha interna ao processar a solicitação.'},e.status||500);}
  }
};
