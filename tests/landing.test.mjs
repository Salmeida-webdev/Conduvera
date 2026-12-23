import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
test('landing tem conteúdo estático, navegação e rodapé',async()=>{
 let html=await readFile('web/index.html','utf8');
 for(let id of ['plataforma','recursos','jornada','cenarios','perfis','duvidas'])assert.ok(html.includes('id="'+id+'"'));
 assert.equal((html.match(/DEMO/g)||[]).length,1);
 assert.ok(html.indexOf('DEMO')>html.indexOf('<footer'));
 assert.ok(html.includes('fetchpriority="high"'));
});
