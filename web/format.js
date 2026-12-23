const enc=new TextEncoder(),dec=new TextDecoder();
function download(blob,name){let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
function safe(v){let s=String(v??'');return /^[=+\-@\t\r]/.test(s)?"'"+s:s}
function xml(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
let crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function crc(b){let c=0xffffffff;for(let x of b)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zip(files){
 let chunks=[],central=[],offset=0;
 function hdr(size){let b=new Uint8Array(size),v=new DataView(b.buffer);return [b,v]}
 for(let [name,content] of Object.entries(files)){
  let n=enc.encode(name),d=enc.encode(content),c=crc(d),[h,v]=hdr(30);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint32(14,c,true);v.setUint32(18,d.length,true);v.setUint32(22,d.length,true);v.setUint16(26,n.length,true);
  let [ch,cv]=hdr(46);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint32(16,c,true);cv.setUint32(20,d.length,true);cv.setUint32(24,d.length,true);cv.setUint16(28,n.length,true);cv.setUint32(42,offset,true);
  chunks.push(h,n,d);central.push(ch,n);offset+=h.length+n.length+d.length;
 }
 let size=central.reduce((a,b)=>a+b.length,0),[end,v]=hdr(22),count=Object.keys(files).length;
 v.setUint32(0,0x06054b50,true);v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,size,true);v.setUint32(16,offset,true);
 return new Blob([...chunks,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function col(i){let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s}
export function exportRows(rows,format,name){
 let keys=['Título','Estado','Atualizado','Valor','Responsável','E-mail','Cidade','Segmento'];
 let data=rows.map(r=>[r.title,r.status,r.updated,r.data?.value,r.data?.owner,r.data?.email,r.data?.city,r.data?.segment]);
 if(format==='csv'){
  let txt=[keys,...data].map(r=>r.map(v=>'"'+safe(v).replace(/"/g,'""')+'"').join(';')).join('\r\n');
  download(new Blob(['\ufeff'+txt],{type:'text/csv;charset=utf-8'}),name+'.csv');return;
 }
 let sheet='<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+[keys,...data].map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>'<c r="'+col(j)+(i+1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(safe(v))+'</t></is></c>').join('')+'</row>').join('')+'</sheetData></worksheet>';
 let files={
  '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
  'xl/workbook.xml':'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Conduvera" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
  'xl/worksheets/sheet1.xml':sheet
 };
 download(zip(files),name+'.xlsx');
}
export function exportPDF(title,lines){
 let special={'€':128,'“':147,'”':148,'–':150,'—':151,'…':133};
 let hex=s=>Array.from(String(s),c=>{let n=special[c]??c.charCodeAt(0);return (n>=32&&n<=255?n:32).toString(16).padStart(2,'0')}).join('');
 let wrapped=[title,'Conduvera | Documento comercial','',...lines,'','DEMO · Documento ilustrativo'].flatMap(s=>String(s||'').match(/.{1,85}(?:\s|$)|.{1,85}/g)||['']);
 let pages=[];for(let i=0;i<wrapped.length;i+=46)pages.push(wrapped.slice(i,i+46));
 let objs=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids ['+pages.map((_,i)=>(4+i*2)+' 0 R').join(' ')+'] /Count '+pages.length+' >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
 pages.forEach((p,i)=>{
  let stream='BT /F1 12 Tf 50 790 Td 16 TL '+p.map((s,j)=>(j?'T* ':'')+'<'+hex(s.trim())+'> Tj').join('\n')+' ET';
  objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(5+i*2)+' 0 R >>','<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream');
 });
 let out='%PDF-1.4\n',offsets=[0];objs.forEach((o,i)=>{offsets.push(out.length);out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});let x=out.length;
 out+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF';
 download(new Blob([out],{type:'application/pdf'}),title.replace(/[^a-zA-Z0-9À-ÿ -]/g,'').slice(0,60)+'.pdf');
}
function csvParse(s){
 s=s.replace(/^\ufeff/,'');let sep=s.split(/\r?\n/)[0].includes(';')?';':',',rows=[],row=[],v='',quoted=false;
 for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quoted&&s[i+1]==='"'){v+='"';i++}else quoted=!quoted}else if(!quoted&&c===sep){row.push(v);v=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&s[i+1]==='\n')i++;row.push(v);if(row.some(Boolean))rows.push(row);row=[];v=''}else v+=c;}
 row.push(v);if(row.some(Boolean))rows.push(row);return rows;
}
async function unzip(buf){
 let b=new Uint8Array(buf),v=new DataView(buf),end=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(v.getUint32(i,true)===0x06054b50){end=i;break}
 if(end<0)throw new Error('Planilha inválida.');
 let pos=v.getUint32(end+16,true),count=v.getUint16(end+10,true),files={};
 for(let i=0;i<count;i++){
  if(v.getUint32(pos,true)!==0x02014b50)throw new Error('Arquivo ZIP inválido.');
  let method=v.getUint16(pos+10,true),size=v.getUint32(pos+20,true),uncomp=v.getUint32(pos+24,true),nl=v.getUint16(pos+28,true),el=v.getUint16(pos+30,true),cl=v.getUint16(pos+32,true),lo=v.getUint32(pos+42,true);
  let name=dec.decode(b.slice(pos+46,pos+46+nl));pos+=46+nl+el+cl;
  if(!/^xl\/(sharedStrings.xml|worksheets\/sheet1.xml)$/.test(name))continue;
  if(uncomp>5000000)throw new Error('Planilha muito grande.');
  let start=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true),raw=b.slice(start,start+size);
  if(method===8)raw=new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  else if(method!==0)throw new Error('Compressão não suportada.');
  files[name]=dec.decode(raw);
 }
 return files;
}
export async function readImport(file){
 if(file.size>5000000)throw new Error('Arquivo limitado a 5 MB.');
 let rows;
 if(file.name.toLowerCase().endsWith('.xlsx')){
  let files=await unzip(await file.arrayBuffer()),parser=new DOMParser(),parse=s=>parser.parseFromString(s||'<empty/>','application/xml');
  let strings=[...parse(files['xl/sharedStrings.xml']).querySelectorAll('si')].map(n=>n.textContent);
  rows=[...parse(files['xl/worksheets/sheet1.xml']).querySelectorAll('row')].map(row=>{
   let a=[];for(let cell of row.querySelectorAll('c')){let ref=cell.getAttribute('r')||'A1',letters=ref.match(/^[A-Z]+/)?.[0]||'A',i=0;for(let c of letters)i=i*26+c.charCodeAt(0)-64;
    let val=cell.querySelector('v')?.textContent||cell.querySelector('is')?.textContent||'';a[i-1]=cell.getAttribute('t')==='s'?strings[Number(val)]||'':val;}return a;
  });
 } else rows=csvParse(await file.text());
 if(!rows.length)return [];
 let head=rows.shift().map(x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
 return rows.filter(r=>r.some(Boolean)).slice(0,2000).map(r=>Object.fromEntries(head.map((k,i)=>[k,r[i]||''])));
}
