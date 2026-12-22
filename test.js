'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {createApp,today}=require('./server');
test('vitrine e gestão protegida',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nosso-bairro-test-'));
  const password='senha-de-teste-12345',server=createApp({dataDir:dir,password});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));fs.rmSync(dir,{recursive:true,force:true});});
  const base='http://127.0.0.1:'+server.address().port;
  async function call(p,method='GET',body,headers={}){
    return fetch(base+p,{method,headers:{...(method==='GET'?{}:{'Content-Type':'application/json'}),...headers},body:method==='GET'?undefined:JSON.stringify(body||{})});
  }
  assert.equal((await call('/')).status,200);
  const publicData=await (await call('/api/offers')).json();
  assert.equal(publicData.offers.length,6);assert.ok(publicData.offers.every(o=>o.demo));
  assert.equal((await call('/api/admin/offers')).status,401);
  assert.equal((await call('/api/login','POST',{password:'errada'})).status,401);
  assert.equal((await call('/api/login','POST',{password},{Origin:'https://evil.example'})).status,403);
  const login=await call('/api/login','POST',{password}),session=await login.json();
  assert.equal(login.status,200);
  const cookie=login.headers.get('set-cookie').split(';')[0];
  const auth={Cookie:cookie,'X-CSRF-Token':session.csrf};
  const offer={title:'Oferta de teste',store:'Loja Teste',category:'Mercado',neighborhood:'Centro',address:'Rua 10',phone:'41999999999',description:'Oferta válida',price:12.5,oldPrice:15,start:today(),end:today(),published:true,image:''};
  assert.equal((await call('/api/admin/offers','POST',offer,{Cookie:cookie})).status,403);
  assert.equal((await call('/api/admin/offers','POST',{...offer,price:-1},auth)).status,400);
  const created=await call('/api/admin/offers','POST',offer,auth);
  assert.equal(created.status,201);
  const id=(await created.json()).offer.id;
  assert.ok((await (await call('/api/offers')).json()).offers.some(o=>o.id===id));
  assert.equal((await call('/api/admin/offers/'+id,'PUT',{...offer,published:false},auth)).status,200);
  assert.ok(!(await (await call('/api/offers')).json()).offers.some(o=>o.id===id));
  assert.equal((await call('/api/admin/offers/'+id,'DELETE',{},auth)).status,200);
  assert.deepEqual((await (await call('/api/stores')).json()).stores,[]);
  const store={name:'Floricultura de teste',category:'Floricultura',address:'Rua Teste, 10',neighborhood:'',phone:''};
  assert.equal((await call('/api/admin/stores','POST',store)).status,401);
  const savedStore=await call('/api/admin/stores','POST',store,auth);
  assert.equal(savedStore.status,201);
  const storeId=(await savedStore.json()).store.id;
  assert.equal((await (await call('/api/stores')).json()).stores[0].name,store.name);
  assert.equal((await call('/api/admin/stores/'+storeId,'PUT',{...store,address:'Rua Teste, 20'},auth)).status,200);
  assert.equal((await call('/api/admin/stores/'+storeId,'DELETE',{},auth)).status,200);
  assert.equal((await call('/api/logout','POST',{},auth)).status,200);
  assert.equal((await call('/api/admin/offers','GET',undefined,auth)).status,401);
  assert.ok(fs.existsSync(path.join(dir,'offers.json')));
});


