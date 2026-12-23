import test from "node:test";
import assert from "node:assert/strict";
import {readFile,writeFile,unlink} from "node:fs/promises";
import {createHash,randomUUID} from "node:crypto";
import {pathToFileURL,fileURLToPath} from "node:url";

class Storage {
  constructor(){this.map=new Map();this.alarm=null;}
  async get(k){return structuredClone(this.map.get(k));}
  async put(k,v){this.map.set(k,structuredClone(v));}
  async delete(k){return this.map.delete(k);}
  async transaction(fn){return fn(this);}
  async getAlarm(){return this.alarm;}
  async setAlarm(t){this.alarm=t;}
}
test("configuração única e login com senha protegida",async()=>{
  const root=new URL("../",import.meta.url),source=await readFile(new URL("worker.mjs",root),"utf8");
  const token="A".repeat(43),hash=createHash("sha256").update(token).digest("hex");
  const fixture=new URL("worker.bootstrap-test-"+randomUUID()+".mjs",root);
  const code=source.replace(/const SETUP_HASH="[a-f0-9]{64}";/,'const SETUP_HASH="'+hash+'";');
  assert.notEqual(code,source);
  await writeFile(fixture,code);
  try{
    const {BairroStore}=await import(pathToFileURL(fileURLToPath(fixture)).href);
    const storage=new Storage(),ctx={storage,blockConcurrencyWhile(fn){this.ready=fn();}};
    const app=new BairroStore(ctx,{});await ctx.ready;
    const origin="https://example.test",call=(path,data)=>app.fetch(new Request(origin+path,{method:"POST",headers:{"Content-Type":"application/json",Origin:origin},body:JSON.stringify(data)}));
    assert.equal((await call("/api/setup",{token:"wrong",password:"senha-segura-12345"})).status,403);
    assert.equal((await call("/api/setup",{token,password:"curta"})).status,400);
    assert.equal((await call("/api/setup",{token,password:"senha-segura-12345"})).status,201);
    assert.equal((await call("/api/setup",{token,password:"outra-senha-12345"})).status,409);
    assert.equal((await call("/api/login",{password:"senha-segura-12345"})).status,200);
    assert.equal((await call("/api/login",{password:"incorreta"})).status,401);
    assert.ok(!JSON.stringify(await storage.get("admin-credential")).includes("senha-segura"));
  }finally{await unlink(fixture);}
});
