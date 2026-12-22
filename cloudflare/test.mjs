import test from "node:test";
import assert from "node:assert/strict";
import {BairroStore} from "../worker.mjs";
class Storage {
  constructor(){this.map=new Map();this.alarm=null;}
  async get(k){return structuredClone(this.map.get(k));}
  async put(k,v){this.map.set(k,structuredClone(v));}
  async delete(k){return this.map.delete(k);}
  async list({prefix,startAfter="",limit=100}){return new Map([...this.map].filter(([k])=>k.startsWith(prefix)&&k>startAfter).sort(([a],[b])=>a<b?-1:a>b?1:0).slice(0,limit));}
  async transaction(fn){return fn(this);}
  async getAlarm(){return this.alarm;}
  async setAlarm(t){this.alarm=t;}
}
test("gestão protegida e armazenamento persistente",async()=>{
  const storage=new Storage(),ctx={storage,blockConcurrencyWhile(fn){this.ready=fn();}};
  const env={ADMIN_PASSWORD:"senha-de-teste-123456"};
  let app=new BairroStore(ctx,env);await ctx.ready;
  const origin="https://bairro.example";
  const call=(path,method="GET",data,extra={})=>app.fetch(new Request(origin+path,{method,headers:method==="GET"?extra:{"Content-Type":"application/json",Origin:origin,...extra},body:method==="GET"?undefined:JSON.stringify(data||{})}));
  assert.equal((await call("/api/admin/offers")).status,401);
  assert.equal((await call("/api/login","POST",{password:"incorreta"})).status,401);
  assert.equal((await call("/api/login","POST",{password:env.ADMIN_PASSWORD},{Origin:"https://evil.example"})).status,403);
  const login=await call("/api/login","POST",{password:env.ADMIN_PASSWORD});
  assert.equal(login.status,200);
  const cookie=login.headers.get("Set-Cookie").split(";")[0],csrf=(await login.json()).csrf;
  const auth={Cookie:cookie,"X-CSRF-Token":csrf};
  assert.equal((await call("/api/admin/stores","POST",{name:"Loja",address:"Rua 1",category:"Mercado"},{Cookie:cookie})).status,403);
  const created=await call("/api/admin/stores","POST",{name:"Loja",address:"Rua 1",category:"Mercado"},auth);
  assert.equal(created.status,201);
  const id=(await created.json()).store.id;
  const ctx2={storage,blockConcurrencyWhile(fn){this.ready=fn();}};
  app=new BairroStore(ctx2,env);await ctx2.ready;
  assert.ok((await (await call("/api/stores")).json()).stores.some(s=>s.id===id));
  assert.equal((await call("/api/admin/stores/"+id,"DELETE",{},auth)).status,200);
  assert.equal((await call("/api/logout","POST",{},auth)).status,200);
  assert.equal((await call("/api/admin/offers","GET",undefined,{Cookie:cookie})).status,401);
});
