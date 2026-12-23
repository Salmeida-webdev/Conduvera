import {randomBytes,pbkdf2Sync} from 'node:crypto';
import {DEMO_PASSWORD,DEMO_ROLES,DEMO_TENANTS,demoEmail} from '../shared/demo-accounts.mjs';

// Emit idempotent SQL for a dedicated, synthetic environment. Never copy
// records from a customer tenant into publicly accessible accounts.
const statements=[];
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
const insert=(table,columns,values)=>statements.push('INSERT OR IGNORE INTO '+table+' ('+columns.join(',')+') VALUES ('+values.map(v=>typeof v==='number'?String(v):quote(v)).join(',')+');');
const stages=['Novo lead','Primeiro contato','Em qualificação','Qualificado','Reunião agendada','Diagnóstico realizado','Proposta enviada','Em negociação','Venda realizada','Oportunidade perdida'];
const companies=['Horizonte','Viva','Monte','Aliança','Serra','Áurea','Vale','Ponte','Clara','Nobre','Raiz','Lago'];
for(const t of DEMO_TENANTS){
 const id='cv-demo-'+t.key, prefix=id+':';
 insert('tenants',['id','name','segment','settings'],[id,t.name,t.segment,JSON.stringify({plan:'Profissional',goal:120000})]);
 for(let i=0;i<DEMO_ROLES.length;i++){
  let [key,role]=DEMO_ROLES[i],userId=id+'-user-'+key,salt=randomBytes(16);
  let hash='pbkdf2$100000$'+salt.toString('hex')+'$'+pbkdf2Sync(DEMO_PASSWORD,salt,100000,32,'sha256').toString('hex');
  insert('users',['id','tenant_id','name','role'],[userId,id,t.names[i],role]);
  insert('credentials',['user_id','email','password_hash','must_change','platform_admin'],[userId,demoEmail(t.key,key),hash,0,0]);
 }
 const add=(kind,i,title,status,data)=>{
  let date=new Date(Date.now()-((i*13+7)%150)*86400000).toISOString();
  insert('records',['id','tenant_id','kind','title','status','data','created','updated'],[prefix+kind+':'+i,id,kind,title,status,JSON.stringify(data),date,date]);
 };
 add('pipeline',0,'Novos negócios','Ativo',{stages});
 add('agent',0,'Assistente de pré-vendas','Ativo',{hours:'09:00–18:00',description:'Qualificação comercial'});
 for(let i=0;i<5;i++)add('knowledge',i,['Serviços','Condições comerciais','Prazos','Horários','Atendimento'][i],'Ativo',{body:'Informações comerciais para consulta da equipe.'});
 for(let i=0;i<12;i++){
  let title=companies[i]+' '+t.segment,email='contato'+i+'@empresa.example',owner=t.names[4];
  let data={city:['João Pessoa','Recife','Natal','Fortaleza'][i%4],segment:t.segment,contact:'Contato '+(i+1),email,owner,value:3500+i*1250,consent:true,grade:['A','B','C'][i%3],score:70+i%25};
  add('prospect',i,title,'Disponível',{...data,employees:10+i*4});
  add('lead',i,title,['Novo','Em contato','Qualificado','Acompanhamento'][i%4],data);
  add('opportunity',i,title,stages[i%8],{...data,relatedId:prefix+'lead:'+i,pipelineId:prefix+'pipeline:0',probability:15+i*6});
  add('task',i,'Retorno · '+title,'Pendente',{relatedId:prefix+'opportunity:'+i,owner,due:new Date(Date.now()+i*86400000).toISOString().slice(0,10)});
  add('appointment',i,'Diagnóstico · '+title,'Agendado',{relatedId:prefix+'opportunity:'+i,owner,date:new Date(Date.now()+i*86400000).toISOString().slice(0,10),time:'10:30'});
  add('conversation',i,'Contato '+(i+1)+' · '+title,'Em atendimento',{relatedId:prefix+'lead:'+i,unread:i%3===0});
  add('message',i,'Olá! Gostaria de conhecer os serviços.','Lida',{conversationId:prefix+'conversation:'+i,direction:'cliente'});
  add('proposal',i,'Proposta · '+title,'Rascunho',{relatedId:prefix+'opportunity:'+i,value:data.value,version:1,scope:'Consultoria comercial'});
 }
 for(let i=0;i<3;i++){
  add('product',i,['Consultoria','Implantação','Suporte'][i],'Ativo',{value:1500+i*1000});
  add('goal',i,'Meta · '+t.names[i+2],'Ativo',{owner:t.names[i+2],target:40000});
  add('template',i,['Primeiro contato','Retorno','Convite'][i],'Aprovado',{body:'Olá, {{nome}}. Podemos conversar sobre sua necessidade?'});
  add('form',i,['Qualificação inicial','Diagnóstico','Perfil de contratação'][i],'Ativo',{questions:['budget','urgency','authority','need']});
 }
}
console.log(JSON.stringify(statements));
