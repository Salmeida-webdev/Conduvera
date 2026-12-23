import {exportRows,exportPDF,readImport} from "/format.js?v=3";
import {DEMO_PASSWORD,DEMO_ROLES,DEMO_TENANTS,demoEmail} from "../shared/demo-accounts.mjs";
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>[...el.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=n=>Number(n||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});
const num=n=>Number(n||0).toLocaleString('pt-BR');
const date=v=>v?new Date(v.length===10?v+'T12:00:00':v).toLocaleDateString('pt-BR'):'Sem data';
const initials=s=>String(s||'').split(' ').filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const paths={
 home:'<path d="M3 10l9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
 grid:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0112 0v2M16 5a3 3 0 010 6m2 3a5 5 0 013 5v1"/>',
 funnel:'<path d="M3 4h18l-7 8v6l-4 3v-9z"/>',
 chat:'<path d="M21 11a8 8 0 01-8 8H8l-5 3V6a3 3 0 013-3h7a8 8 0 018 8z"/>',
 send:'<path d="M22 2L9 15m13-13-8 20-5-7-7-5z"/>',
 bolt:'<path d="M13 2L4 14h7l-1 8 10-13h-7z"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v5m10-5v5M3 10h18"/>',
 spark:'<path d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/>',
 file:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8m-8 4h8"/>',
 pen:'<path d="M4 20l4-1 12-12-4-4L4 15zM13 6l4 4"/>',
 chart:'<path d="M3 21h18M6 17v-5m6 5V7m6 10V3"/>',
 settings:'<path d="M12 3l2 3 4-.2.7 3.8 3 2.4-2.2 3.1.2 3.7-3.9.8L12 22l-3.1-2.4-3.9-.8.2-3.7L3 12l3-2.4.7-3.8L10 6z"/><circle cx="12" cy="12" r="3"/>',
 search:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/>',
 plus:'<path d="M12 4v16M4 12h16"/>',
 close:'<path d="M5 5l14 14M19 5L5 19"/>',
 menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 down:'<path d="M6 9l6 6 6-6"/>',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',
 check:'<path d="M4 12l5 5L20 6"/>',
 building:'<path d="M4 21V4h12v17M16 10h5v11M2 21h20M8 8h4m-4 4h4m-4 4h4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
 download:'<path d="M12 3v13m-5-5 5 5 5-5M4 18v3h16v-3"/>',
 shield:'<path d="M12 2l9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z"/><path d="M8 12l3 3 5-6"/>',
 layers:'<path d="M12 3L2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5"/>',
 bell:'<path d="M5 17h14l-2-4V9a5 5 0 00-10 0v4zM10 20h4"/>',
 logout:'<path d="M10 4H4v16h6m5-12 5 4-5 4m-7-4h12"/>',
 filter:'<path d="M3 6h18M6 12h12M9 18h6"/>'
};
const icon=n=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+(paths[n]||paths.layers)+'</svg>';
const mark='<span class="brandmark"><svg viewBox="0 0 40 40" aria-hidden="true"><path fill="#b52145" d="M3 19 15 5h17l6 9-35 9z"/><path fill="#f28c79" d="m3 21 35 8-6 7H15z"/></svg></span>';
const brand=()=>'<span class="brand">'+mark+'Conduvera</span>';
const button=(label,action,ico='',cls='secondary',attrs='')=>'<button type="button" class="btn '+cls+'" data-act="'+action+'" '+attrs+'>'+(ico?icon(ico):'')+esc(label)+'</button>';
const pill=s=>'<span class="pill '+(/Conclu|Aceita|Assinado|Venda realizada|Aprovado|Qualificado|Ativa/.test(s)?'good':/Paus|Aguard|Pendente|Revisão/.test(s)?'warn':/Cancel|Perdida|Recus/.test(s)?'neutral':'')+'">'+esc(s)+'</span>';
const modules={
 dashboard:['Visão comercial','grid','Indicadores e acompanhamento da operação'],
 prospect:['Prospecção','target','Encontre empresas na base de prospecção'],
 lead:['Leads','users','Organize contatos e acompanhe a qualificação'],
 form:['Qualificação','filter','Construa perguntas e avalie o potencial dos leads'],
 opportunity:['Funil de vendas','funnel','Acompanhe as oportunidades em cada etapa'],
 conversation:['Atendimento','chat','Central compartilhada de conversas'],
 agent:['Agente SDR','spark','Configure e simule o atendimento de pré-vendas'],
 campaign:['Campanhas','send','Simule mensagens e acompanhe as respostas'],
 template:['Modelos de mensagem','file','Revise os modelos utilizados nas campanhas'],
 automation:['Automações','bolt','Configure gatilhos e ações comerciais'],
 appointment:['Agenda','calendar','Reuniões, retornos e acompanhamento'],
 task:['Tarefas','check','Acompanhe as próximas ações'],
 copilot:['Copiloto','spark','Consulte a operação com assistência comercial'],
 proposal:['Propostas','file','Prepare, revise e compartilhe propostas'],
 contract:['Contratos','pen','Acompanhe o aceite e a assinatura'],
 product:['Catálogo','layers','Produtos e serviços comerciais'],
 goal:['Metas e comissões','chart','Acompanhe objetivos e resultados da equipe'],
 team:['Equipes','users','Organize os times comerciais'],
 pipeline:['Funis','layers','Configure etapas dos seus funis'],
 knowledge:['Base de conhecimento','file','Informações disponíveis ao agente'],
 audit:['Auditoria','shield','Histórico das ações da empresa'],
 settings:['Configurações','settings','Empresa, plano e permissões']
};
const groups=[
 ['Acompanhamento',['dashboard','copilot']],
 ['Aquisição',['prospect','lead','form','campaign','template']],
 ['Operação',['opportunity','conversation','agent','appointment','task','automation']],
 ['Formalização',['proposal','contract','product']],
 ['Gestão',['goal','team','pipeline','knowledge','audit','settings']]
];
const stages=['Novo lead','Primeiro contato','Em qualificação','Qualificado','Reunião agendada','Diagnóstico realizado','Proposta enviada','Em negociação','Venda realizada','Oportunidade perdida'];
const state={user:null,tenant:null,profiles:null,view:'dashboard',records:[],total:0,offset:0,q:'',status:'',selected:null,chat:null,searchResults:null,period:'12',nav:false};
let toastTimer;
function toast(msg){let t=$('#toast');t.className='toast-show';t.textContent=msg;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.className='';t.textContent=''},3500)}
async function api(path,body,method){
 let r=await fetch('/api'+path,{method:method||(body===undefined?'GET':'POST'),headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 let data=await r.json();if(!r.ok)throw new Error(data.error||'Falha na solicitação.');return data;
}
function footer(){return '<footer class="footer"><span>Desenvolvido por LMX Soluções Digitais/Segundo Almeida</span><span class="demo">DEMO · Dados e operações ilustrativos</span></footer>'}
function closeOverlay(){ $('#overlay').innerHTML=''; }
function overlay(title,body,modal=false){
 $('#overlay').innerHTML='<div class="overlay-back '+(modal?'modal-back':'')+'"><section class="drawer '+(modal?'modal':'')+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="drawer-head"><h2>'+esc(title)+'</h2><button class="iconbtn" data-act="close" aria-label="Fechar">'+icon('close')+'</button></div>'+body+'</section></div>';
 $('.drawer button')?.focus();
}
let landingMarkup=$('#root').innerHTML;
function land(){
 history.replaceState(null,'','/');state.user=null;state.tenant=null;
 document.documentElement.classList.remove('app-route');
 $('#root').innerHTML=landingMarkup;
}
document.addEventListener('click',e=>{
 const link=e.target.closest('.mobile-nav a');if(link)link.closest('details').open=false;
});
async function loginDialog(){
 overlay('Acessar plataforma','<p class="muted">Escolha uma empresa e um perfil para preencher o acesso, ou informe suas credenciais.</p><div class="login-choices"><button type="button" class="btn secondary" id="profileMode" aria-pressed="true">Explorar por perfil</button><button type="button" class="btn secondary" id="manualMode" aria-pressed="false">Conta da empresa</button></div><div id="profileChoices"><label>Empresa<select id="loginTenant" class="field">'+DEMO_TENANTS.map(t=>'<option value="'+t.key+'">'+esc(t.name)+' · '+esc(t.segment)+'</option>').join('')+'</select></label><div id="loginRoles" class="login-roles" aria-label="Perfis de acesso"></div></div><form class="form" id="loginForm"><label>E-mail<input class="field" type="email" name="email" autocomplete="username" required></label><label>Senha<input class="field" type="password" name="password" autocomplete="current-password" required></label><button class="btn primary">Entrar</button><p id="loginError" role="alert"></p></form>',true);
 let form=$('#loginForm'),tenant=$('#loginTenant'),roles=$('#loginRoles');
 function clear(){form.elements.email.value='';form.elements.password.value='';$('#loginError').textContent='';}
 function renderRoles(){
  clear();
  let t=DEMO_TENANTS.find(x=>x.key===tenant.value);
  roles.innerHTML=DEMO_ROLES.map(([key,role],i)=>'<button type="button" class="btn secondary login-role" data-role="'+key+'" aria-pressed="false"><span class="avatar">'+esc(initials(t.names[i]))+'</span><span><b>'+esc(role)+'</b><small>'+esc(t.names[i])+'</small></span></button>').join('');
 }
 roles.onclick=e=>{
  let b=e.target.closest('[data-role]');if(!b)return;
  $$('.login-role',roles).forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  form.elements.email.value=demoEmail(tenant.value,b.dataset.role);
  form.elements.password.value=DEMO_PASSWORD;$('#loginError').textContent='';
 };
 tenant.onchange=renderRoles;
 function mode(profiles){
  $('#profileChoices').hidden=!profiles;
  $('#profileMode').setAttribute('aria-pressed',String(profiles));
  $('#manualMode').setAttribute('aria-pressed',String(!profiles));
  clear();if(profiles)renderRoles();else form.elements.email.focus();
 }
 $('#profileMode').onclick=()=>mode(true);
 $('#manualMode').onclick=()=>mode(false);
 renderRoles();
 $('#profileMode').focus();
 $('#loginForm').onsubmit=async e=>{
  e.preventDefault();let f=new FormData(e.currentTarget),button=e.currentTarget.querySelector('button');button.disabled=true;
  try{
   let d=await api('/login',Object.fromEntries(f));state.user=d.user;state.tenant=d.tenant;state.platformAdmin=!!d.platformAdmin;state.view='dashboard';
   if(d.mustChangePassword){passwordDialog(true);return}
   closeOverlay();history.replaceState(null,'','/app');document.documentElement.classList.remove('app-route');await renderApp();
  }catch(err){$('#loginError').textContent=err.message}finally{button.disabled=false}
 };
}
function passwordDialog(required=false){
 overlay('Alterar senha','<form class="form" id="passwordForm"><p class="muted">'+(required?'Defina uma nova senha para continuar.':'Confirme sua senha atual e informe a nova.')+'</p><label>Senha atual<input class="field" type="password" name="currentPassword" autocomplete="current-password" required></label><label>Nova senha (12 a 128 caracteres)<input class="field" type="password" name="newPassword" autocomplete="new-password" minlength="12" maxlength="128" required></label><button class="btn primary">Salvar senha</button><p id="passwordError" role="alert"></p></form>',true);
 if(required){$('.drawer-head button').remove();$('.overlay-back').dataset.required='true'}
 $('#passwordForm').onsubmit=async e=>{
  e.preventDefault();let b=e.currentTarget.querySelector('button');b.disabled=true;
  try{let d=await api('/password',Object.fromEntries(new FormData(e.currentTarget)));state.user=d.user;state.tenant=d.tenant;state.platformAdmin=!!d.platformAdmin;closeOverlay();history.replaceState(null,'','/app');document.documentElement.classList.remove('app-route');await renderApp();}
  catch(err){$('#passwordError').textContent=err.message}finally{b.disabled=false}
 };
}
function shell(){
 let nav=groups.map(([label,items])=>'<div class="nav-group"><div class="nav-label">'+label+'</div>'+items.map(k=>'<button class="nav-item '+(state.view===k?'active':'')+'" data-act="nav" data-view="'+k+'">'+icon(modules[k][1])+esc(modules[k][0])+'</button>').join('')+'</div>').join('');
 $('#root').innerHTML='<div class="shell">'+(state.nav?'<div class="nav-shade" data-act="menu"></div>':'')+'<aside class="sidebar '+(state.nav?'open':'')+'"><div class="side-brand">'+brand()+'<small>Inteligência comercial</small></div><nav class="side-nav">'+nav+'</nav><div class="side-footer">Conduvera</div></aside><div class="maincol"><header class="topbar"><button class="iconbtn mobile-menu" data-act="menu" aria-label="Abrir menu">'+icon('menu')+'</button><div class="crumb">'+icon(modules[state.view][1])+'<span>'+esc(state.tenant?.name)+'</span><span> / '+esc(modules[state.view][0])+'</span></div><div class="top-actions"><button class="profile" data-act="profile"><span class="avatar">'+esc(initials(state.user.name))+'</span><span><b>'+esc(state.user.name)+'</b><small>'+esc(state.user.role)+'</small></span>'+icon('down')+'</button></div></header><main class="content" id="content"></main>'+footer()+'</div></div>';
}
function title(view,actions=''){let m=modules[view];return '<div class="page-title"><div><span class="eyebrow">'+esc(state.tenant?.name)+'</span><h1>'+esc(m[0])+'</h1><p>'+esc(m[2])+'</p></div><div class="actions">'+actions+'</div></div>'}
async function renderApp(){
 shell();let c=$('#content');c.innerHTML='<div class="content-loading" role="status" aria-label="Carregando dados"><div class="skeleton-title"></div><div class="metrics">'+Array.from({length:4},()=>'<div class="card skeleton-card"></div>').join('')+'</div></div>';
 try{
  if(state.view==='dashboard')await dashboard();
  else if(state.view==='copilot')copilot();
  else if(state.view==='settings')await settings();
  else if(state.view==='audit')await auditView();
  else if(state.view==='prospect')await prospect();
  else if(state.view==='conversation')await inbox();
  else await listView();
 }catch(e){c.innerHTML='<div class="notice">'+esc(e.message)+'</div>'+button('Tentar novamente','refresh');}
}
async function navigate(v){state.view=v;if(v!=='copilot')state.contextId=null;state.q='';state.status='';state.offset=0;state.chat=null;state.nav=false;state.searchResults=null;closeOverlay();await renderApp();window.scrollTo(0,0)}
function spark(values){let max=Math.max(1,...values),pts=values.map((v,i)=>[i*72/Math.max(1,values.length-1),25-22*v/max].join(',')).join(' ');return '<svg class="spark" viewBox="0 0 74 28"><polyline points="'+pts+'" fill="none" stroke="#b52145" stroke-width="2" stroke-linejoin="round"/></svg>'}
function chart(months){
 let m=months.slice(-Number(state.period)),max=Math.max(1,...m.map(x=>x.value)),w=600,h=220,x0=57,y0=180,step=(w-x0-15)/Math.max(1,m.length-1);
 let pts=m.map((x,i)=>[x0+i*step,y0-145*x.value/max]);
 let line=pts.map(p=>p.join(',')).join(' '),area=pts.length?'M'+pts[0].join(' ')+' L'+pts.slice(1).map(p=>p.join(' ')).join(' L')+' L'+pts.at(-1)[0]+' '+y0+' L'+x0+' '+y0+' Z':'';
 let grid=[0,.25,.5,.75,1].map(t=>'<line x1="'+x0+'" x2="585" y1="'+(y0-t*145)+'" y2="'+(y0-t*145)+'" stroke="#e8d8d5" stroke-dasharray="4 4"/><text x="49" y="'+(y0-t*145+4)+'" text-anchor="end">'+(t*max/1000).toFixed(0)+'k</text>').join('');
 let labels=m.map((x,i)=>i%Math.ceil(m.length/6)===0?'<text x="'+pts[i][0]+'" y="205" text-anchor="middle">'+esc(new Date(x.month+'-15T12:00:00').toLocaleDateString('pt-BR',{month:'short'}).replace('.',''))+'</text>':'').join('');
 return '<svg class="chart" viewBox="0 0 600 220" role="img" aria-label="Valor das oportunidades por mês"><defs><linearGradient id="area" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d93656" stop-opacity=".28"/><stop offset="1" stop-color="#d93656" stop-opacity=".02"/></linearGradient></defs>'+grid+'<path d="'+area+'" fill="url(#area)"/><polyline points="'+line+'" fill="none" stroke="#b52145" stroke-width="3" stroke-linejoin="round"/>'+pts.map((p,i)=>'<circle cx="'+p[0]+'" cy="'+p[1]+'" r="3.5" fill="#b52145"><title>'+esc(m[i].month+' · '+money(m[i].value))+'</title></circle>').join('')+labels+'</svg>';
}
async function dashboard(){
 let d=await api('/dashboard?months='+state.period),s=d.stats,op=s.opportunity||{count:0,value:0,status:{}},lead=s.lead||{count:0};
 let months=d.months.map(x=>x.month);
 let series=i=>months.map(m=>d.series.filter(x=>x.month===m).filter(x=>i===0?x.kind==='lead':x.kind==='opportunity'&&(i!==3||x.status==='Venda realizada')).reduce((a,x)=>a+(i===2?x.value:x.n),0));
 let metrics=[['Leads cadastrados',num(lead.count),'users','lead'],['Oportunidades',num(op.count),'funnel','opportunity'],['Valor do funil',money(op.value),'chart','opportunity'],['Vendas realizadas',num(op.status['Venda realizada']||0),'check','opportunity']];
 let max=Math.max(1,...Object.values(op.status));
 $('#content').innerHTML=title('dashboard','<select id="period" aria-label="Período"><option value="12">Últimos 12 meses</option><option value="6">Últimos 6 meses</option><option value="3">Últimos 3 meses</option></select>')+
 '<div class="metrics">'+metrics.map((m,i)=>'<button class="card metric" data-act="nav" data-view="'+m[3]+'"><div class="metric-top">'+esc(m[0])+'<span class="metric-icon">'+icon(m[2])+'</span></div><strong>'+esc(m[1])+'</strong><div class="metric-foot">Ver registros '+spark(series(i))+'</div></button>').join('')+'</div>'+
 '<div class="dash-grid"><section class="panel"><div class="panel-head"><div><span class="eyebrow">Evolução</span><h2>Valor das oportunidades</h2></div><span class="chart-legend"><i class="swatch"></i> Valor mensal</span></div>'+chart(d.months)+'</section><section class="panel"><div class="panel-head"><div><span class="eyebrow">Distribuição</span><h2>Funil por etapa</h2></div></div>'+stages.map((st,i)=>'<button class="bar-row" data-act="stage" data-status="'+esc(st)+'"><span>'+esc(st)+'</span><span class="track"><span class="fill" style="display:block;width:'+(100*(op.status[st]||0)/max)+'%;background:'+['#b52145','#c52c4e','#d93656','#e25a64','#e77771','#bf5c65','#99506a','#79465c','#593347','#a37d88'][i]+'"></span></span><b>'+num(op.status[st]||0)+'</b></button>').join('')+'</section></div>'+
 '<div class="section-head"><div><span class="eyebrow">Acompanhamento</span><h2>Oportunidades recentes</h2></div>'+button('Abrir funil','open-funnel','funnel','secondary')+'</div><div class="cards-grid">'+d.recent.map(recordCard).join('')+'</div>'+
 '<div class="dash-grid section-gap"><section class="panel"><div class="panel-head"><h2>Desempenho por responsável</h2></div>'+d.owners.map(x=>'<div class="bar-row"><span>'+esc(x.name||'Sem responsável')+'</span><span class="track"><span class="fill" style="display:block;width:'+Math.min(100,x.n/Math.max(1,...d.owners.map(y=>y.n))*100)+'%"></span></span><b>'+num(x.n)+'</b></div>').join('')+'</section><section class="panel"><div class="panel-head"><h2>Campanhas e atendimento</h2></div>'+[['Campanhas','campaign','send'],['Conversas','conversation','chat'],['Propostas','proposal','file']].map(([l,k,i])=>'<button class="bar-row" data-act="nav" data-view="'+k+'">'+icon(i)+'<span>'+l+'</span><b>'+num(s[k]?.count)+'</b></button>').join('')+'</section></div>';
 $('#period').value=state.period;
}
function recordCard(r){
 let d=r.data||{};
 return '<button class="card click-card" data-act="detail" data-id="'+esc(r.id)+'"><div class="card-top">'+pill(r.status)+'<span class="metric-icon">'+icon(modules[r.kind]?.[1]||'file')+'</span></div><h3>'+esc(r.title)+'</h3><span class="card-meta">'+esc(d.segment||d.owner||d.city||date(r.updated))+'</span>'+(d.value?'<span class="card-value">'+money(d.value)+'</span>':'')+'</button>';
}
const statuses={
 lead:['Novo','Em contato','Qualificado','Acompanhamento','Descadastrado'],prospect:['Disponível','Selecionado'],
 opportunity:stages,conversation:['Aguardando','Em atendimento','Aguardando humano','Encerrado'],
 campaign:['Rascunho','Agendada','Pausada','Cancelada','Concluída'],template:['Rascunho','Em revisão','Aprovado'],
 automation:['Ativa','Pausada'],appointment:['Agendado','Concluído','Cancelado'],task:['Pendente','Concluída'],
 proposal:['Rascunho','Em revisão','Enviada','Aceita','Recusada'],contract:['Aguardando','Assinado'],
 form:['Ativo','Pausado'],agent:['Ativo','Pausado'],goal:['Ativo','Concluído']
};
const fields={
 lead:[['email','E-mail','email'],['city','Cidade'],['segment','Segmento'],['owner','Responsável'],['value','Valor estimado','number'],['origin','Origem'],['consent','Consentimento','checkbox'],['notes','Anotações','textarea']],
 prospect:[['email','E-mail','email'],['city','Cidade'],['segment','Segmento'],['employees','Funcionários','number'],['revenue','Faturamento estimado','number'],['contact','Responsável comercial'],['consent','Consentimento','checkbox']],
 opportunity:[['owner','Responsável'],['value','Valor da oportunidade','number'],['probability','Probabilidade (%)','number'],['relatedId','ID do lead'],['notes','Diagnóstico e notas','textarea']],
 campaign:[['body','Mensagem','textarea'],['segment','Segmento'],['date','Agendamento','date']],
 template:[['body','Texto do modelo','textarea']],
 automation:[['trigger','Gatilho','select',['Novo lead','Lead qualificado','Venda concluída','Reunião agendada','Proposta visualizada','Proposta aceita','Cliente descadastrado','Lead sem resposta por 48 horas']],['action','Ação automática','select',['Designar SDR','Notificar vendedor','Criar tarefa de acompanhamento','Criar lembrete','Atualizar funil','Criar tarefa de pós-venda']]],
 appointment:[['date','Data','date'],['time','Horário','time'],['owner','Responsável'],['relatedId','ID da oportunidade'],['notes','Resultado / observações','textarea']],
 task:[['due','Vencimento','date'],['owner','Responsável'],['notes','Descrição','textarea']],
 proposal:[['relatedId','ID da oportunidade'],['scope','Escopo dos serviços','textarea'],['value','Valor total','number'],['validUntil','Validade','date'],['payment','Condições de pagamento'],['version','Versão','number']],
 contract:[['scope','Objeto do contrato','textarea'],['value','Valor','number'],['relatedId','ID da oportunidade']],
 product:[['value','Preço','number'],['description','Descrição','textarea']],
 goal:[['owner','Responsável'],['target','Meta financeira','number'],['commission','Comissão (%)','number']],
 team:[['owner','Gestor'],['description','Descrição','textarea']],
 pipeline:[['stages','Etapas (separadas por vírgula)','stages']],
 form:[['questions','Perguntas (separadas por vírgula)','stages'],['description','Descrição','textarea']],
 agent:[['description','Instruções do agente','textarea'],['hours','Horário de atendimento']],
 knowledge:[['body','Conteúdo da base','textarea']]
};
function fieldHTML(f,value){
 let [key,label,type='text',opts]=f;
 let v=Array.isArray(value)?value.join(', '):value??'';
 let control=type==='textarea'?'<textarea class="field" name="'+key+'">'+esc(v)+'</textarea>':
 type==='select'?'<select name="'+key+'">'+opts.map(o=>'<option '+(o===v?'selected':'')+'>'+esc(o)+'</option>').join('')+'</select>':
 type==='checkbox'?'<input name="'+key+'" type="checkbox" '+(v?'checked':'')+'>':
 '<input class="field" name="'+key+'" type="'+(type==='stages'?'text':type)+'" '+(type==='number'?'min="0" step="any"':'')+' value="'+esc(v)+'">';
 return '<label>'+esc(label)+control+'</label>';
}
function editDialog(kind,r=null,preset={}){
 if(kind==='form'){formBuilder(r);return}
 let d=r?.data||preset;
 let sts=(statuses[kind]||['Ativo','Pausado']).filter(s=>!(kind==='proposal'&&['Aceita','Recusada'].includes(s))&&!(kind==='contract'&&s==='Assinado'));
 if(kind==='opportunity'&&state.pipeline?.data?.stages) sts=state.pipeline.data.stages;
 overlay((r?'Editar ':'Criar ')+(modules[kind]?.[0]||kind),'<form id="recordForm" class="form"><label>Título<input class="field" name="title" required maxlength="180" value="'+esc(r?.title||'')+'"></label><label>Estado<select name="status">'+sts.map(s=>'<option '+(s===r?.status?'selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label>'+
 (fields[kind]||[]).map(f=>fieldHTML(f,d[f[0]])).join('')+'<div class="actions"><button class="btn primary" type="submit">Salvar</button>'+button('Cancelar','close')+'</div></form>',true);
 $('#recordForm').onsubmit=async e=>{
  e.preventDefault();let form=e.currentTarget,fd=new FormData(form),data={...d};
  for(let [k,l,t] of fields[kind]||[]){let v=fd.get(k);data[k]=t==='number'?Number(v):t==='checkbox'?fd.has(k):t==='stages'?String(v).split(',').map(s=>s.trim()).filter(Boolean):v;}
  let body={kind,title:fd.get('title'),status:fd.get('status'),data};
  if(kind==='opportunity'&&state.pipeline&&!data.pipelineId)data.pipelineId=state.pipeline.id;
  await guard(async()=>{await api(r?'/records/'+encodeURIComponent(r.id):'/records',body,r?'PATCH':'POST');closeOverlay();toast('Registro salvo.');await renderApp()});
 };
}
async function guard(fn){try{await fn()}catch(e){toast(e.message)}}
function toolbar(kind){
 return '<div class="toolbar"><label class="search">'+icon('search')+'<input id="listSearch" placeholder="Buscar registros" value="'+esc(state.q)+'"></label><select id="statusFilter" aria-label="Filtrar por estado"><option value="">Todos os estados</option>'+(statuses[kind]||[]).map(x=>'<option '+(x===state.status?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>'+button('Exportar','export','download','secondary')+
 (['lead','prospect'].includes(kind)?button('Importar','import','file','secondary'):'')+
 button('Novo registro','new','plus','primary')+'</div>';
}
async function listView(){
 let k=state.view;
 if(k==='opportunity'&&!state.status){await kanban();return}
 if(k==='appointment'){await calendarView();return}
 let d=await api('/records?kind='+k+'&q='+encodeURIComponent(state.q)+'&status='+encodeURIComponent(state.status)+'&offset='+state.offset+'&limit=36');
 state.records=d.records;state.total=d.total;
 let note=k==='campaign'?'<div class="notice">Simulador interno de WhatsApp. Nenhuma mensagem é enviada à Meta.</div>':k==='contract'?'<div class="notice">A assinatura não possui certificação externa ou garantia de validade jurídica.</div>':k==='agent'?'<div class="notice">O agente usa um motor local de regras e qualificação. Teste o atendimento pelo simulador.</div>':'';
 let analytics=['campaign','agent','goal'].includes(k)?await moduleAnalytics(k):'';
 $('#content').innerHTML=title(k)+note+analytics+toolbar(k)+'<div class="cards-grid">'+(d.records.map(recordCard).join('')||'<div class="empty">Nenhum registro encontrado.</div>')+'</div><div class="toolbar section-gap"><span class="muted">'+num(d.total)+' registros</span>'+button('Anterior','prev','','secondary small',state.offset===0?'disabled':'')+button('Próxima página','next','','secondary small',state.offset+36>=d.total?'disabled':'')+'</div>';
}
async function kanban(){
 let pipes=(await api('/records?kind=pipeline&limit=40')).records;
 state.pipeline=pipes.find(p=>p.id===state.pipelineId)||pipes[0]||null;
 let active=state.pipeline?.data?.stages||stages;
 let lanes=await Promise.all(active.map(s=>api('/records?kind=opportunity&limit=25&status='+encodeURIComponent(s)+(state.pipeline?'&pipeline='+encodeURIComponent(state.pipeline.id):''))));
 $('#content').innerHTML=title('opportunity',button('Nova oportunidade','new','plus','primary')+button('Exportar','export','download'))+
 '<div class="toolbar"><label>Funil <select id="pipelineSelect">'+pipes.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===state.pipeline?.id?'selected':'')+'>'+esc(p.title)+'</option>').join('')+'</select></label></div><p class="muted" style="margin-bottom:15px">Arraste os cartões entre etapas ou abra um cartão para editar. Até 25 por etapa.</p><div class="kanban">'+active.map((s,i)=>'<section class="lane" data-stage="'+esc(s)+'"><div class="lane-head"><span>'+esc(s)+'</span><span class="pill neutral">'+num(lanes[i].total)+'</span></div>'+lanes[i].records.map(r=>'<div draggable="true" data-drag="'+esc(r.id)+'">'+recordCard(r)+'</div>').join('')+'</section>').join('')+'</div>';
 $$('.lane').forEach(l=>{l.ondragover=e=>e.preventDefault();l.ondrop=e=>{e.preventDefault();let id=e.dataTransfer.getData('text/plain');guard(async()=>{await api('/records/'+encodeURIComponent(id),{status:l.dataset.stage},'PATCH');toast('Etapa atualizada.');await renderApp()})}});
 $$('[data-drag]').forEach(el=>el.ondragstart=e=>e.dataTransfer.setData('text/plain',el.dataset.drag));
}
let calDate=new Date();
async function calendarView(){
 let d=await api('/records?kind=appointment&limit=200'),y=calDate.getFullYear(),m=calDate.getMonth();
 let first=new Date(y,m,1).getDay(),days=new Date(y,m+1,0).getDate();
 let cells=Array.from({length:first},()=>'<div class="cal-cell blank"></div>');
 for(let n=1;n<=days;n++){
  let key=y+'-'+String(m+1).padStart(2,'0')+'-'+String(n).padStart(2,'0');
  let items=d.records.filter(r=>r.data.date===key);
  cells.push('<button class="cal-cell" data-act="day" data-date="'+key+'"><b>'+n+'</b>'+(items.length?'<span class="pill">'+items.length+' evento(s)</span>':'')+'</button>');
 }
 $('#content').innerHTML=title('appointment',button('Agendar reunião','new','plus','primary'))+
 '<section class="panel"><div class="panel-head"><h2>'+esc(calDate.toLocaleDateString('pt-BR',{month:'long',year:'numeric'}))+'</h2><div class="actions">'+button('Anterior','month-prev','','secondary small')+button('Próximo','month-next','','secondary small')+'</div></div><div class="calendar">'+['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'].map(x=>'<b class="cal-day">'+x+'</b>').join('')+cells.join('')+'</div></section><div class="section-head section-gap"><h2>Compromissos</h2></div><div class="cards-grid">'+d.records.filter(r=>r.data.date?.startsWith(y+'-'+String(m+1).padStart(2,'0'))).map(recordCard).join('')+'</div>';
}
async function prospect(){
 $('#content').innerHTML=title('prospect',button('Importar','import','file')+button('Cadastrar empresa','new','plus','primary'))+
 '<section class="panel"><div class="panel-head"><div><span class="eyebrow">Pesquisa inteligente</span><h2>Descreva seu cliente ideal</h2></div><span class="metric-icon">'+icon('spark')+'</span></div>'+
 '<form id="prospectForm" class="form"><textarea class="field" name="text" rows="3" placeholder="Ex. Empresas de odontologia em João Pessoa com 5 a 30 funcionários"></textarea><div class="toolbar"><select name="segment"><option value="">Todos os segmentos</option>'+['Odontologia','Engenharia','Educação','Saúde','Tecnologia','Varejo'].map(x=>'<option>'+x+'</option>').join('')+'</select><select name="city"><option value="">Todas as cidades</option>'+['João Pessoa','Campina Grande','Recife','Natal','Fortaleza','Salvador'].map(x=>'<option>'+x+'</option>').join('')+'</select><button class="btn primary" type="submit">'+icon('search')+'Pesquisar</button></div></form></section><div id="prospectResults" class="section-gap"></div>';
 $('#prospectForm').onsubmit=e=>{e.preventDefault();guard(async()=>{let b=Object.fromEntries(new FormData(e.currentTarget));let r=await api('/prospect',b);showProspects(r)})};
 if(state.searchResults)showProspects(state.searchResults);
}
function showProspects(r){
 state.searchResults=r;
 $('#prospectResults').innerHTML='<div class="section-head"><h2>'+num(r.total)+' empresas encontradas</h2><span class="muted">Base de prospecção</span></div><div class="cards-grid">'+r.records.map(x=>'<article class="card click-card"><div class="card-top">'+pill('Potencial '+x.data.grade)+icon('building')+'</div><h3>'+esc(x.title)+'</h3><p class="card-meta">'+esc(x.data.city)+' · '+esc(x.data.segment)+' · '+num(x.data.employees)+' pessoas</p><div class="actions">'+button('Detalhes','detail','','secondary small','data-id="'+esc(x.id)+'"')+button('Enviar ao CRM','to-crm','plus','primary small','data-id="'+esc(x.id)+'"')+'</div></article>').join('')+'</div>';
}
async function inbox(){
 let d=await api('/records?kind=conversation&limit=50');state.records=d.records;
 let selected=state.chat||d.records[0]?.id;state.chat=selected;
 let messages=selected?await api('/records?kind=message&q='+encodeURIComponent(selected)+'&limit=200'):{records:[]};
 $('#content').innerHTML=title('conversation',button('Simular cliente','sdr','spark','primary'))+
 '<div class="split"><section class="panel"><div class="panel-head"><h2>Conversas</h2></div><div class="chat-list">'+d.records.map(r=>'<button class="card '+(selected===r.id?'selected':'')+'" data-act="chat-select" data-id="'+esc(r.id)+'"><b>'+esc(r.title)+'</b><br>'+pill(r.status)+'</button>').join('')+'</div></section>'+
 '<section class="panel chat-box"><div class="panel-head"><h2>'+esc(d.records.find(r=>r.id===selected)?.title||'Atendimento')+'</h2>'+button('Transferir','transfer','','secondary small')+'</div><div class="messages">'+messages.records.slice().reverse().map(m=>'<div class="bubble '+(m.data.direction==='agente'?'mine':'')+'">'+esc(m.title)+'</div>').join('')+'</div><form id="compose" class="compose"><input class="field" name="message" required placeholder="Escrever mensagem"><button class="btn primary" type="submit">'+icon('send')+'</button></form></section></div>';
 $('#compose').onsubmit=e=>{e.preventDefault();let text=new FormData(e.currentTarget).get('message');guard(async()=>{if(!selected)throw new Error('Selecione uma conversa.');await api('/records',{kind:'message',title:text,status:'Lida',data:{conversationId:selected,direction:'agente'}});await inbox()})};
}
function copilot(){
 $('#content').innerHTML=title('copilot')+'<section class="panel chat-box"><div class="panel-head"><div><span class="eyebrow">Assistência comercial</span><h2>Converse com a operação</h2></div><span class="metric-icon">'+icon('spark')+'</span></div><p class="muted">Consultas locais com base nos registros da empresa. Ações exigem confirmação.</p><div class="actions">'+['Quais oportunidades estão paradas?','Quais propostas vencem?','Como estão as metas?'].map(t=>'<button class="btn ghost small" data-act="ask" data-text="'+esc(t)+'">'+esc(t)+'</button>').join('')+'</div><div class="messages" id="copilotMessages"></div><form id="askForm" class="compose"><input class="field" name="text" required placeholder="Faça uma pergunta comercial"><button class="btn primary" type="submit">Consultar</button></form></section>';
 $('#askForm').onsubmit=e=>{e.preventDefault();guard(()=>ask(new FormData(e.currentTarget).get('text')))};
}
async function ask(t){
 let el=$('#copilotMessages');el.insertAdjacentHTML('beforeend','<div class="bubble mine">'+esc(t)+'</div>');
 let r=await api('/assistant',{text:t,recordId:state.contextId||undefined});
 el.insertAdjacentHTML('beforeend','<div class="bubble">'+esc(r.reply)+'</div>'+(r.records||[]).map(x=>'<button class="card click-card" data-act="detail" data-id="'+esc(x.id)+'"><b>'+esc(x.title)+'</b>'+pill(x.status)+'</button>').join(''));
 $('#askForm')?.reset();
 if(r.suggestion)el.insertAdjacentHTML('beforeend',button('Revisar ação','copilot-confirm','check','primary','data-action="'+esc(r.suggestion.action)+'" data-id="'+esc(r.suggestion.recordId)+'"'));
}
async function sdrDialog(){
 overlay('Simulador de pré-vendas','<p class="muted">Converse como cliente. O motor local registra as respostas e calcula a qualificação.</p><div id="sdrMessages" class="messages"></div><form id="sdrForm" class="compose"><input class="field" name="text" required placeholder="Sua resposta"><button class="btn primary" type="submit">Enviar</button></form>',true);
 let r=await api('/assistant',{mode:'sdr',text:'Iniciar atendimento'}),id=r.conversationId;
 $('#sdrMessages').innerHTML='<div class="bubble">'+esc(r.reply)+'</div>';
 $('#sdrForm').onsubmit=e=>{e.preventDefault();let t=new FormData(e.currentTarget).get('text');guard(async()=>{let out=await api('/assistant',{mode:'sdr',conversationId:id,text:t});$('#sdrMessages').insertAdjacentHTML('beforeend','<div class="bubble mine">'+esc(t)+'</div><div class="bubble">'+esc(out.reply)+'</div>'+(out.step===4?'<div class="notice">Classificação '+esc(out.qualification.grade)+' · '+out.qualification.score+'/100</div>':''));$('#sdrForm').reset();if(out.step===4)$('#sdrForm').classList.add('hide')})};
}
async function settings(){
 let d=await api('/settings'),s=JSON.parse(d.tenant.settings||'{}');
 state.users=d.users;
 $('#content').innerHTML=title('settings')+'<div class="dash-grid"><section class="panel"><h2>Empresa</h2><p class="muted">'+esc(d.tenant.name)+' · '+esc(d.tenant.segment)+'</p><form class="form section-gap" id="settingsForm"><label>Plano<select name="plan">'+['Essencial','Profissional','Empresarial'].map(x=>'<option '+(x===s.plan?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>Meta mensal<input class="field" type="number" min="0" name="goal" value="'+esc(s.goal||0)+'"></label><button class="btn primary">Salvar configurações</button></form></section><section class="panel"><h2>Equipe e permissões</h2><div class="cards-grid section-gap">'+d.users.map(u=>'<button class="card click-card" data-act="user-edit" data-id="'+esc(u.id)+'" data-role="'+esc(u.role)+'"><span class="avatar">'+esc(initials(u.name))+'</span><b>'+esc(u.name)+'</b>'+pill(u.role)+'</button>').join('')+'</div></section></div>';
 $('#settingsForm').onsubmit=e=>{e.preventDefault();guard(async()=>{await api('/settings',Object.fromEntries(new FormData(e.currentTarget)));toast('Configurações salvas.')})};
 $('#content .page-title .actions').innerHTML=['Proprietário','Administrador'].includes(state.user.role)?button('Adicionar usuário','user-new','plus','primary')+(state.platformAdmin?button('Cadastrar empresa','tenant-new','building')+button('Empresas','tenant-list','building'):''):'';
}
async function auditView(){
 let d=await api('/events');$('#content').innerHTML=title('audit')+'<div class="cards-grid">'+(d.records.map(r=>'<article class="card click-card"><span class="eyebrow">'+date(r.created)+'</span><h3>'+esc(r.action)+'</h3><span class="card-meta">'+esc(r.actor)+'</span><pre style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(JSON.stringify(r.detail,null,2))+'</pre></article>').join('')||'<div class="empty">As ações realizadas aparecerão aqui.</div>')+'</div>';
}
async function detail(id){
 let r=await api('/records/'+encodeURIComponent(id)),d=r.data;state.selected=r;
 let actions=button('Editar','edit','pen','primary');
 if(['proposal','contract'].includes(r.kind)){
  actions+=button('Compartilhar link','share','file')+button('Baixar PDF','pdf','download');
 }
 if(r.kind==='form')actions+=button('Gerar link público','share','file');
 if(r.kind==='lead')actions+=button('Adicionar anexo','attach','file');
 if(r.kind==='opportunity')actions+=button('Preparar proposta','proposal-from','file')+button('Consultar resumo','summary','spark')+button('Abrir no copiloto','context-copilot','spark');
 if(r.kind==='lead')actions+=button('Qualificar','qualify','target')+button('Criar oportunidade','lead-op','funnel');
 if(r.kind==='prospect')actions+=button('Enviar ao CRM','to-crm','plus');
 if(r.kind==='campaign')actions+=button('Executar simulação','run-campaign','send','primary')+button('Pausar','pause-campaign','clock')+button('Cancelar campanha','cancel-campaign','close');
 if(r.kind==='template')actions+=button('Aprovar modelo','approve-template','check');
 if(r.kind==='conversation')actions+=button('Abrir atendimento','open-chat','chat');
 if(r.kind==='agent')actions+=button('Testar agente','sdr','spark');
 let labels={email:'E-mail',city:'Cidade',segment:'Segmento',owner:'Responsável',value:'Valor',score:'Pontuação',grade:'Classificação',consent:'Consentimento',origin:'Origem',scope:'Escopo',validUntil:'Validade',notes:'Notas',body:'Conteúdo',date:'Data',time:'Horário',relatedId:'Registro vinculado',probability:'Probabilidade',employees:'Funcionários',revenue:'Faturamento',trigger:'Gatilho',action:'Ação',target:'Meta',commission:'Comissão',sent:'Enviadas',delivered:'Entregues',read:'Lidas',responses:'Respondidas',payment:'Pagamento',version:'Versão'};
 let rows=Object.entries(d).filter(([k,v])=>labels[k]&&v!==''&&v!==null).map(([k,v])=>'<div class="detail-row"><small>'+esc(labels[k])+'</small><b>'+esc(k==='value'||k==='revenue'||k==='target'?money(v):typeof v==='boolean'?(v?'Sim':'Não'):String(v))+'</b></div>').join('');
 overlay(r.title,'<div>'+pill(r.status)+' <span class="muted">'+date(r.updated)+'</span></div><div class="detail">'+rows+'</div><div class="actions">'+actions+'</div>');
 if(r.kind==='lead'){
  let a=await api('/attachments?related='+encodeURIComponent(r.id));
  if(a.records.length)$('.drawer .detail').insertAdjacentHTML('beforeend','<div class="detail-row"><small>Anexos</small>'+a.records.map(x=>button(x.title,'download-attachment','download','secondary small','data-id="'+esc(x.id)+'"')).join(' ')+'</div>');
 }
}
async function qualifyDialog(id){
 overlay('Qualificação comercial','<p class="muted">Avalie os critérios de 0 a 100%. A classificação é calculada no servidor.</p><form id="gradeForm" class="form">'+[['need','Necessidade'],['budget','Orçamento'],['urgency','Prazo'],['authority','Poder de decisão']].map(([k,l])=>'<label>'+l+'<select name="'+k+'"><option value="0">Ausente</option><option value="0.5">Parcial</option><option value="1" selected>Confirmado</option></select></label>').join('')+'<button class="btn primary">Calcular e salvar</button></form><div id="gradeResult"></div>',true);
 $('#gradeForm').onsubmit=e=>{e.preventDefault();guard(async()=>{let answers=Object.fromEntries(new FormData(e.currentTarget));let r=await api('/grade',{id,answers});$('#gradeResult').innerHTML='<div class="notice">Classificação '+r.grade+' · '+r.score+'/100<br>'+r.factors.map(f=>esc(f.label)+' '+f.points+'/'+f.max).join(' · ')+'</div>';toast('Qualificação salva.')})};
}
async function shareDialog(r){
 let out=await api('/share',{id:r.id}),url=location.origin+'/s/'+out.token;
 overlay('Link do documento','<p class="muted">Link válido até '+date(out.expires)+'. O acesso também depende da disponibilidade deste Site.</p><input class="field" id="shareUrl" readonly value="'+esc(url)+'"><div class="actions">'+button('Copiar link','copy-share','file','primary')+'<a class="btn secondary" target="_blank" rel="noopener" href="'+esc(url)+'">Abrir documento</a></div>',true);
}
async function exportDialog(kind){
 overlay('Exportar registros','<p class="muted">Escolha o formato da exportação do módulo.</p><div class="actions">'+['csv','xlsx','pdf'].map(f=>button(f.toUpperCase(),'do-export','download','secondary','data-format="'+f+'" data-kind="'+kind+'"')).join('')+'</div>',true);
}
async function doExport(kind,format){
 let rows=[],offset=0,total=Infinity;
 while(offset<total&&offset<5000){let d=await api('/records?kind='+kind+'&limit=200&offset='+offset);rows.push(...d.records);total=d.total;offset+=d.records.length;if(!d.records.length)break;}
 if(format==='pdf')exportPDF(modules[kind][0],rows.map(r=>r.title+' | '+r.status));else exportRows(rows,format,'Conduvera-'+kind);
 closeOverlay();toast('Exportação preparada.');
}
function importDialog(kind){
 overlay('Importar contatos','<p class="muted">CSV ou XLSX com cabeçalhos nome, email, cidade, segmento e consentimento. Até 2.000 linhas e 5 MB.</p><form id="importForm" class="form"><input type="file" class="field" accept=".csv,.xlsx" required name="file"><button class="btn primary">Validar e importar</button></form><div id="importResult"></div>',true);
 $('#importForm').onsubmit=e=>{e.preventDefault();guard(async()=>{let file=new FormData(e.currentTarget).get('file'),rows=await readImport(file),res={created:0,duplicates:0,errors:[]};
 for(let i=0;i<rows.length;i+=50){let r=await api('/import',{kind,rows:rows.slice(i,i+50)});res.created+=r.created;res.duplicates+=r.duplicates;res.errors.push(...r.errors)}
 $('#importResult').innerHTML='<div class="notice">'+res.created+' criados · '+res.duplicates+' duplicados · '+res.errors.length+' erros.</div>';toast('Importação concluída.')})};
}
async function toCRM(id){
 let r=await api('/records/'+encodeURIComponent(id));
 let body={kind:'lead',title:r.title,status:'Novo',data:{...r.data,origin:'Prospecção'}};
 await api('/records',body);toast('Lead enviado ao CRM.');closeOverlay();
}
function profileDialog(){
 overlay('Perfil de acesso','<div class="profile"><span class="avatar">'+esc(initials(state.user.name))+'</span><span><b>'+esc(state.user.name)+'</b><small>'+esc(state.user.role)+'</small></span></div><p class="muted">'+esc(state.tenant.name)+'</p><div class="actions">'+button('Alterar senha','password','users','primary')+button('Sair','logout','logout')+'</div>',true);
}
async function userEdit(id,role){
 let roles=['Administrador','Gestor','SDR','Vendedor'];
 overlay('Permissões do usuário','<form id="userForm" class="form"><label>Perfil<select name="role">'+roles.map(r=>'<option '+(r===role?'selected':'')+'>'+r+'</option>').join('')+'</select></label><p class="muted">As permissões padrão do perfil serão aplicadas.</p><button class="btn primary">Salvar perfil</button></form>',true);
 $('#userForm').onsubmit=e=>{e.preventDefault();guard(async()=>{await api('/settings',{userId:id,role:new FormData(e.currentTarget).get('role')});closeOverlay();toast('Perfil atualizado.');await settings()})};
}
async function sharedPage(token){
 let r=await api('/share/'+token),doc=r.document,d=doc.data;
 if(doc.kind==='form'){publicForm(token,doc);return}
 $('#root').innerHTML='<header class="landnav">'+brand()+'<span>Documento comercial</span></header><main class="landing-section" style="max-width:760px;margin:auto"><section class="panel"><span class="eyebrow">Conduvera · Versão '+esc(doc.version)+'</span><h1 style="margin:12px 0">'+esc(doc.title)+'</h1>'+pill(r.state)+'<div class="detail section-gap">'+[['Escopo',d.scope],['Valor',d.value?money(d.value):''],['Validade',d.validUntil?date(d.validUntil):''],['Pagamento',d.payment]].filter(x=>x[1]).map(([k,v])=>'<div class="detail-row"><small>'+k+'</small><b>'+esc(v)+'</b></div>').join('')+'</div>'+
 (r.state==='Disponível'?'<form id="shareForm" class="form section-gap"><label>Nome do responsável<input class="field" name="name" required></label><label><span><input type="checkbox" required> Li e concordo com os termos apresentados.</span></label>'+(doc.kind==='contract'?'<label>Assinatura</label><canvas class="signature" id="signature"></canvas><button type="button" class="btn secondary" id="clearSignature">Limpar assinatura</button>':'')+'<div class="actions">'+(doc.kind==='contract'?'<button class="btn primary" value="assinar">Assinar</button>':'<button class="btn primary" value="aceitar">Aceitar proposta</button><button class="btn secondary" value="alterar">Solicitar alteração</button><button class="btn ghost" value="recusar">Recusar</button>')+'</div></form>':'')+
 '<div class="actions section-gap"><button class="btn secondary" id="sharePdf">Baixar PDF</button></div></section></main>'+footer();
 $('#sharePdf').onclick=()=>exportPDF(doc.title,[d.scope||'',d.value?money(d.value):'',d.payment||'']);
 let points=[],canvas=$('#signature');
 if(canvas){let ctx=canvas.getContext('2d'),drawing=false;canvas.width=canvas.clientWidth*devicePixelRatio;canvas.height=150*devicePixelRatio;ctx.scale(devicePixelRatio,devicePixelRatio);ctx.lineWidth=2;ctx.strokeStyle='#2b1923';
 let pos=e=>{let b=canvas.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top]};
 canvas.onpointerdown=e=>{drawing=true;canvas.setPointerCapture(e.pointerId);let p=pos(e);points.push(p);ctx.beginPath();ctx.moveTo(...p)};
 canvas.onpointermove=e=>{if(!drawing)return;let p=pos(e);points.push(p);ctx.lineTo(...p);ctx.stroke()};
 canvas.onpointerup=()=>drawing=false;$('#clearSignature').onclick=()=>{points=[];ctx.clearRect(0,0,canvas.width,canvas.height)};
 }
 if($('#shareForm'))$('#shareForm').onsubmit=e=>{e.preventDefault();let name=new FormData(e.currentTarget).get('name'),action=e.submitter.value;guard(async()=>{await api('/share/'+token,{name,action,signature:points.slice(0,300)});toast('Resposta registrada.');await sharedPage(token)})};
}
document.addEventListener('click',e=>{
 let el=e.target.closest('[data-act]');if(!el)return;
 let a=el.dataset.act,id=el.dataset.id; if(el.tagName==='A')e.preventDefault();
 guard(async()=>{
  if(a==='home'){land();return}
  if(a==='close'){closeOverlay();return}
  if(a==='login'){await loginDialog();return}
  if(a==='password'){passwordDialog();return}
  if(a==='nav'){await navigate(el.dataset.view);return}
  if(a==='menu'){state.nav=!state.nav;$('.sidebar')?.classList.toggle('open',state.nav);$('.nav-shade')?.remove();if(state.nav){let shade=document.createElement('div');shade.className='nav-shade';shade.dataset.act='menu';$('.shell').append(shade)}return}
  if(a==='profile'){profileDialog();return}
  if(a==='logout'){await api('/logout',{});closeOverlay();land();return}
  if(a==='refresh'){await renderApp();return}
  if(a==='open-funnel'){await navigate('opportunity');return}
  if(a==='stage'){await navigate('opportunity');state.status=el.dataset.status;await listView();return}
  if(a==='detail'){await detail(id);return}
  if(a==='new'){editDialog(state.view);return}
  if(a==='edit'){editDialog(state.selected.kind,state.selected);return}
  if(a==='prev'||a==='next'){state.offset=Math.max(0,state.offset+(a==='next'?36:-36));await listView();return}
  if(a==='month-prev'||a==='month-next'){calDate=new Date(calDate.getFullYear(),calDate.getMonth()+(a==='month-next'?1:-1),1);await calendarView();return}
  if(a==='day'){let d=await api('/records?kind=appointment&limit=200');overlay(date(el.dataset.date),'<div class="detail">'+d.records.filter(r=>r.data.date===el.dataset.date).map(recordCard).join('')+'</div>'+button('Agendar nesta data','day-new','plus','primary','data-date="'+el.dataset.date+'"'),true);return}
  if(a==='day-new'){editDialog('appointment',null,{date:el.dataset.date});return}
  if(a==='to-crm'){await toCRM(id||state.selected.id);return}
  if(a==='lead-op'){let r=state.selected;editDialog('opportunity',null,{relatedId:r.id,owner:r.data.owner,value:r.data.value});return}
  if(a==='proposal-from'){let r=state.selected;editDialog('proposal',null,{relatedId:r.id,value:r.data.value,version:1,scope:r.data.notes||'Prestação de serviços comerciais'});return}
  if(a==='qualify'){await qualifyDialog(state.selected.id);return}
  if(a==='share'){await shareDialog(state.selected);return}
  if(a==='attach'){attachDialog(state.selected.id);return}
  if(a==='download-attachment'){let f=await api('/attachments/'+encodeURIComponent(id)),bytes=Uint8Array.from(atob(f.content),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download=f.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);return}
  if(a==='copy-share'){await navigator.clipboard.writeText($('#shareUrl').value);toast('Link copiado.');return}
  if(a==='pdf'){let r=state.selected;exportPDF(r.title,[r.data.scope||'',r.data.value?money(r.data.value):'',r.data.payment||'']);return}
  if(a==='export'){await exportDialog(state.view);return}
  if(a==='do-export'){await doExport(el.dataset.kind,el.dataset.format);return}
  if(a==='import'){importDialog(state.view);return}
  if(a==='sdr'){await sdrDialog();return}
  if(a==='chat-select'){state.chat=id;await inbox();return}
  if(a==='open-chat'){let selected=state.selected.id;await navigate('conversation');state.chat=selected;await inbox();return}
  if(a==='transfer'){
   if(!state.chat)throw new Error('Selecione uma conversa.');
   await api('/records/'+encodeURIComponent(state.chat),{status:'Aguardando humano'},'PATCH');toast('Atendimento transferido para a fila humana.');await inbox();return;
  }
  if(a==='run-campaign'){
   let id=state.selected.id;overlay('Simulação de campanha','<p class="muted" id="campaignProgress">Processando a fila autorizada…</p><div class="progress"><div style="width:25%"></div></div>',true);
   for(let i=0;i<150;i++){let r=await api('/campaign/run',{id});if($('#campaignProgress'))$('#campaignProgress').textContent=num(r.data.sent||0)+' mensagens processadas.';if(r.status!=='Em processamento')break;}
   closeOverlay();toast('Simulação atualizada.');await renderApp();return
  }
  if(a==='pause-campaign'||a==='cancel-campaign'||a==='approve-template'){
   await api('/records/'+encodeURIComponent(state.selected.id),{status:a==='pause-campaign'?'Pausada':a==='cancel-campaign'?'Cancelada':'Aprovado'},'PATCH');closeOverlay();toast('Estado atualizado.');await renderApp();return;
  }
  if(a==='ask'){await ask(el.dataset.text);return}
  if(a==='context-copilot'){state.contextId=state.selected.id;await navigate('copilot');await ask('Resuma esta oportunidade');return}
  if(a==='copilot-confirm'){confirmCopilot(el.dataset.action,id);return}
  if(a==='summary'){let r=await api('/assistant',{text:'Resuma este registro',recordId:state.selected.id});overlay('Resumo comercial','<p>'+esc(r.reply)+'</p>',true);return}
  if(a==='user-edit'){if(el.dataset.role==='Proprietário'){toast('O perfil proprietário é reservado.');return}userAdminDialog(id,el.dataset.role);return}
  if(a==='user-new'){userAdminDialog();return}
  if(a==='tenant-new'){tenantDialog();return}
  if(a==='tenant-list'){await tenantList();return}
  if(a==='tenant-owner'){ownerDialog(id);return}
 });
});
let searchTimer;
document.addEventListener('input',e=>{
 if(e.target.id==='listSearch'){let v=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>guard(async()=>{state.q=v;state.offset=0;let pos=v.length;await listView();let i=$('#listSearch');i?.focus();i?.setSelectionRange(pos,pos)}),350)}
});
document.addEventListener('change',e=>guard(async()=>{
 if(e.target.id==='statusFilter'){state.status=e.target.value;state.offset=0;await listView()}
 if(e.target.id==='period'){state.period=e.target.value;await dashboard()}
 if(e.target.id==='pipelineSelect'){state.pipelineId=e.target.value;await kanban()}
}));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('.overlay-back[data-required=true]')){closeOverlay();if(state.nav){state.nav=false;renderApp()}}});
document.addEventListener('click',e=>{if(e.target.classList.contains('overlay-back')&&!e.target.dataset.required)closeOverlay()});
async function start(){
 let m=location.pathname.match(/^\/s\/([a-f0-9]{64})$/);
 if(m){try{await sharedPage(m[1])}catch(e){$('#root').innerHTML='<main class="landing-section"><h1>Documento indisponível</h1><p>'+esc(e.message)+'</p></main>'+footer()}finally{document.documentElement.classList.remove('app-route')}return}
 if(location.pathname.startsWith('/app')){
  try{let d=await api('/me');state.user=d.user;state.tenant=d.tenant;state.platformAdmin=!!d.platformAdmin;
   if(d.mustChangePassword){document.documentElement.classList.remove('app-route');passwordDialog(true);return}
   await renderApp();document.documentElement.classList.remove('app-route');return
  }catch{land();return}
 }
 document.documentElement.classList.remove('app-route');
}
start();
function attachDialog(id){
 overlay('Adicionar anexo','<form id="attachForm" class="form"><label>Arquivo (até 1 MB)<input class="field" type="file" required name="file"></label><button class="btn primary">Salvar anexo</button></form>',true);
 $('#attachForm').onsubmit=e=>{e.preventDefault();guard(async()=>{
  let f=new FormData(e.currentTarget).get('file');if(f.size>1048576)throw new Error('Arquivo maior que 1 MB.');
  let content=await new Promise((res,rej)=>{let reader=new FileReader();reader.onload=()=>res(String(reader.result).split(',')[1]);reader.onerror=rej;reader.readAsDataURL(f)});
  await api('/attachments',{relatedId:id,name:f.name,content});toast('Anexo salvo.');await detail(id);
 })};
}
function formBuilder(r){
 let qs=(r?.data?.questions||[{label:'Qual é sua necessidade?',weight:25,type:'text'},{label:'Seu orçamento está definido?',weight:30,type:'choice'},{label:'Pretende contratar em breve?',weight:25,type:'choice'},{label:'Você participa da decisão?',weight:20,type:'choice'}]).map(q=>typeof q==='string'?{label:q,weight:25,type:'choice'}:{...q});
 overlay(r?'Editar formulário':'Criar formulário','<form id="builder" class="form"><label>Nome<input class="field" name="title" required value="'+esc(r?.title||'')+'"></label><div id="questions" class="form"></div>'+button('Adicionar pergunta','add-question','plus','secondary')+'<button class="btn primary" type="submit">Salvar formulário</button></form>',true);
 function collect(){
  return $$('.question').map(el=>({label:$('[name=label]',el).value,weight:Number($('[name=weight]',el).value),type:$('[name=type]',el).value,showIf:$('[name=condition]',el).value}));
 }
 function draw(){
  $('#questions').innerHTML=qs.map((q,i)=>'<section class="panel question form"><div class="panel-head"><b>Pergunta '+(i+1)+'</b><button type="button" class="btn secondary small remove-q" data-index="'+i+'">Remover</button></div><label>Texto<input class="field" name="label" required value="'+esc(q.label)+'"></label><label>Tipo<select name="type"><option value="choice" '+(q.type==='choice'?'selected':'')+'>Escolha</option><option value="text" '+(q.type==='text'?'selected':'')+'>Texto livre</option></select></label><label>Peso<input class="field" name="weight" type="number" min="0" max="100" value="'+esc(q.weight||25)+'"></label><label>Exibir quando<select name="condition" '+(i===0?'disabled':'')+'><option value="">Sempre</option><option value="0.5" '+(q.showIf==='0.5'?'selected':'')+'>Resposta anterior parcial ou maior</option><option value="1" '+(q.showIf==='1'?'selected':'')+'>Resposta anterior confirmada</option></select></label></section>').join('');
  $$('.remove-q').forEach(b=>b.onclick=()=>{qs=collect();qs.splice(Number(b.dataset.index),1);draw()});
 }
 draw();
 $('[data-act=add-question]').onclick=e=>{e.stopPropagation();qs=collect();if(qs.length<20){qs.push({label:'',weight:25,type:'choice'});draw()}};
 $('#builder').onsubmit=e=>{e.preventDefault();guard(async()=>{
  qs=collect();if(!qs.length)throw new Error('Adicione uma pergunta.');
  let title=new FormData(e.currentTarget).get('title');
  await api(r?'/records/'+encodeURIComponent(r.id):'/records',{kind:'form',title,status:'Ativo',data:{questions:qs}},r?'PATCH':'POST');closeOverlay();toast('Formulário salvo.');await renderApp();
 })};
}
function publicForm(token,doc){
 let qs=(doc.data.questions||[]).map(q=>typeof q==='string'?{label:q,type:'choice'}:q);
 $('#root').innerHTML='<header class="landnav">'+brand()+'<span>Qualificação</span></header><main class="landing-section" style="max-width:720px;margin:auto"><section class="panel"><span class="eyebrow">Formulário comercial</span><h1>'+esc(doc.title)+'</h1><form id="publicForm" class="form section-gap"><label>Nome<input class="field" name="name" required></label><label>E-mail<input class="field" type="email" name="email"></label>'+
 qs.map((q,i)=>'<label class="public-q" data-index="'+i+'">'+esc(q.label)+(q.type==='text'?'<textarea class="field" name="q'+i+'"></textarea>':'<select name="q'+i+'"><option value="">Selecione</option><option value="0">Não</option><option value="0.5">Parcialmente</option><option value="1">Sim</option></select>')+'</label>').join('')+
 '<label><span><input type="checkbox" name="consent" required> Autorizo o registro das respostas.</span></label><button class="btn primary">Enviar respostas</button></form><div id="formResult"></div></section></main>'+footer();
 let form=$('#publicForm');
 function conditions(){qs.forEach((q,i)=>{let prior=i?Number(form.elements['q'+(i-1)]?.value||0):0;let hidden=q.showIf!==undefined&&q.showIf!==''&&prior<Number(q.showIf);$('.public-q[data-index="'+i+'"]').classList.toggle('hide',hidden);if(hidden)form.elements['q'+i].value='';})}
 form.onchange=conditions;conditions();
 form.onsubmit=e=>{e.preventDefault();guard(async()=>{let f=new FormData(form),answers={};qs.forEach((q,i)=>answers['q'+i]=f.get('q'+i)||'');let out=await api('/share/'+token,{name:f.get('name'),email:f.get('email'),consent:f.has('consent'),answers});form.classList.add('hide');$('#formResult').innerHTML='<div class="notice">Respostas recebidas. Obrigado.</div>'})};
}
async function moduleAnalytics(kind){
 let d=await api('/analytics'),items=[];
 if(kind==='campaign'){
  let c=d.campaign;
  items=[['Processadas',num(c.sent),'send'],['Entrega',c.sent?Math.round(c.delivered/c.sent*100)+'%':'0%','check'],['Leitura',c.delivered?Math.round(c.read/c.delivered*100)+'%':'0%','file'],['Respostas',num(c.responses),'chat']];
 }else if(kind==='agent'){
  items=[['Conversas',num(d.conversations.reduce((a,x)=>a+x.n,0)),'chat'],['Atendimentos simulados',num(d.aiEvents),'spark'],['Fila humana',num(d.conversations.filter(x=>x.status==='Aguardando humano').reduce((a,x)=>a+x.n,0)),'users']];
 }else{
  let total=d.sales.reduce((a,x)=>a+x.value,0),target=d.goals.reduce((a,x)=>a+Number(x.data.target||0),0),commission=d.goals.reduce((a,g)=>a+(d.sales.find(s=>s.owner===g.data.owner)?.value||0)*Number(g.data.commission||0)/100,0);
  items=[['Receita realizada',money(total),'chart'],['Meta total',money(target),'target'],['Atingimento',target?Math.round(total/target*100)+'%':'0%','check'],['Comissões previstas',money(commission),'users']];
 }
 return '<div class="metrics">'+items.map(([l,v,i])=>'<div class="card metric"><div class="metric-top">'+esc(l)+'<span class="metric-icon">'+icon(i)+'</span></div><strong>'+esc(v)+'</strong></div>').join('')+'</div>';
}
function confirmCopilot(action,id){
 overlay('Revisar ação do copiloto','<p class="muted">Confira os dados antes de confirmar o registro.</p><form class="form" id="confirmAction">'+(action==='appointment'?'<label>Data<input class="field" type="date" name="date" required></label><label>Horário<input class="field" type="time" name="time" value="10:00" required></label>':'<p>Será criado um rascunho de proposta vinculado à oportunidade.</p>')+'<div class="actions"><button class="btn primary">Confirmar e salvar</button>'+button('Cancelar','close')+'</div></form>',true);
 if($('#confirmAction [name=date]')){let d=new Date();$('#confirmAction [name=date]').value=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
 $('#confirmAction').onsubmit=e=>{e.preventDefault();guard(async()=>{let f=Object.fromEntries(new FormData(e.currentTarget));let r=await api('/copilot/execute',{...f,action,recordId:id,confirmed:true});closeOverlay();toast('Ação salva.');await detail(r.id)})};
}
function userAdminDialog(id=null,role='Vendedor'){
 let roles=state.user.role==='Proprietário'?['Administrador','Gestor','SDR','Vendedor','Cliente']:['Gestor','SDR','Vendedor','Cliente'],rights=['lead','opportunity','conversation','campaign','proposal','appointment','automation','form'];
 overlay(id?'Editar permissões':'Adicionar usuário','<form class="form" id="adminUserForm">'+(id?'':'<label>Nome<input class="field" name="name" required></label><label>E-mail<input class="field" name="email" type="email" required></label><label>Senha temporária<input class="field" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label>')+
 (id?'<label>E-mail para redefinir acesso<input class="field" name="email" type="email"></label><label>Nova senha temporária (opcional)<input class="field" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password"></label>':'')+
 '<label>Perfil<select name="role">'+roles.map(r=>'<option '+(role===r?'selected':'')+'>'+r+'</option>').join('')+'</select></label><label><span><input type="checkbox" id="customRights"> Personalizar permissões de edição</span></label><div id="rights" class="hide form">'+rights.map(k=>'<label><span><input type="checkbox" name="right" value="'+k+'" checked> '+esc(modules[k]?.[0]||k)+'</span></label>').join('')+'</div><button class="btn primary">Salvar</button></form>',true);
 $('#customRights').onchange=e=>$('#rights').classList.toggle('hide',!e.target.checked);
 let current=state.users?.find(u=>u.id===id),perms=JSON.parse(current?.permissions||'{}');
 if(Object.keys(perms).length){$('#customRights').checked=true;$('#rights').classList.remove('hide');$$('[name=right]').forEach(el=>el.checked=perms[el.value]!==false);}
 $('#adminUserForm').onsubmit=e=>{e.preventDefault();guard(async()=>{
  let f=new FormData(e.currentTarget),custom=$('#customRights').checked,permissions=custom?Object.fromEntries(rights.map(k=>[k,f.getAll('right').includes(k)])):{};
  await api('/settings',{...(id?{userId:id,email:f.get('email'),password:f.get('password')}:{createUser:true,name:f.get('name'),email:f.get('email'),password:f.get('password')}),role:f.get('role'),permissions});closeOverlay();toast('Usuário salvo.');await settings();
 })};
}
async function tenantList(){
 let d=await api('/tenants');
 overlay('Empresas cadastradas','<div class="cards-grid">'+d.tenants.map(t=>'<button class="card click-card" data-act="tenant-owner" data-id="'+esc(t.id)+'"><b>'+esc(t.name)+'</b><small>'+esc(t.segment)+' · Cadastrar responsável</small></button>').join('')+'</div>',true);
}
function ownerDialog(id){
 overlay('Cadastrar responsável','<form class="form" id="ownerForm"><label>Nome<input class="field" name="name" required></label><label>E-mail<input class="field" name="email" type="email" required></label><label>Senha temporária<input class="field" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button class="btn primary">Cadastrar</button></form>',true);
 $('#ownerForm').onsubmit=e=>{e.preventDefault();guard(async()=>{await api('/tenants/'+encodeURIComponent(id)+'/owner',Object.fromEntries(new FormData(e.currentTarget)));closeOverlay();toast('Responsável cadastrado.')})};
}
function tenantDialog(){
 overlay('Cadastrar empresa','<form class="form" id="tenantForm"><label>Nome da empresa<input class="field" name="name" required></label><label>Segmento<input class="field" name="segment" required></label><label>Responsável inicial<input class="field" name="admin" required></label><label>E-mail do responsável<input class="field" name="email" type="email" required></label><label>Senha temporária<input class="field" name="password" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></label><button class="btn primary">Criar empresa</button></form>',true);
 $('#tenantForm').onsubmit=e=>{e.preventDefault();guard(async()=>{await api('/tenants',Object.fromEntries(new FormData(e.currentTarget)));closeOverlay();toast('Empresa criada. O responsável pode entrar com as credenciais informadas.')})};
}
let processingQueue=false;
setInterval(async()=>{
 if(!state.user||!['Proprietário','Administrador','Gestor'].includes(state.user.role)||processingQueue||document.hidden)return;
 processingQueue=true;
 try{await api('/process',{});}catch{}finally{processingQueue=false;}
},60000);
