import initialOffers from "./seed/offers.json" with { type: "json" };
import initialStores from "./seed/stores.json" with { type: "json" };
import { cleanOffer, cleanStore, CATEGORIES } from "./cloudflare/validation.mjs";

const SETUP_HASH="bae49debcf50caf9095cc18706edfe950f20db257a0f4555490354d28afbc076";
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,"0")).join("");
const unhex=s=>Uint8Array.from(s.match(/../g)||[],x=>parseInt(x,16));
async function verifySetupToken(value,expected=SETUP_HASH) {
  if(typeof value!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(value))return false;
  const actual=hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value)));
  let diff=actual.length^expected.length;
  for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^(expected.charCodeAt(i)||0);
  return diff===0;
}
async function derivePassword(password,salt) {
  const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt,iterations:100000},key,256));
}
async function makeCredential(password) {
  if(typeof password!=="string"||password.length<12||password.length>256)throw Error("Use uma senha de 12 a 256 caracteres.");
  const salt=crypto.getRandomValues(new Uint8Array(16));
  return {salt:hex(salt),hash:await derivePassword(password,salt)};
}
async function verifyCredential(password,credential) {
  if(typeof password!=="string"||password.length>256||!credential?.salt||!credential?.hash)return false;
  const actual=await derivePassword(password,unhex(credential.salt));
  let diff=actual.length^credential.hash.length;
  for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^(credential.hash.charCodeAt(i)||0);
  return diff===0;
}
function today() {
  const p=Object.fromEntries(new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return p.year+"-"+p.month+"-"+p.day;
}
const json=(status,data,headers={})=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff",...headers}});
const token=()=>crypto.randomUUID()+crypto.randomUUID();
const cookie=(value,age)=>"bairro_session="+value+"; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age="+age;
async function equalPassword(a,b) {
  if(typeof a!=="string"||a.length>1024)return false;
  const enc=new TextEncoder();
  const [x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest("SHA-256",enc.encode(v))));
  const u=new Uint8Array(x),v=new Uint8Array(y);let diff=0;
  for(let i=0;i<u.length;i++)diff|=u[i]^v[i];
  return diff===0;
}
async function body(req) {
  const length=Number(req.headers.get("Content-Length")||0);
  if(length>1800000)throw Error("Arquivo muito grande.");
  const reader=req.body?.getReader();let size=0;const chunks=[];
  if(!reader)throw Error("JSON inválido.");
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1800000){await reader.cancel();throw Error("Arquivo muito grande.");}chunks.push(value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  let data;try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{throw Error("JSON inválido.");}
  if(!data||typeof data!=="object"||Array.isArray(data))throw Error("JSON inválido.");
  return data;
}
export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith("/api/"))return env.ASSETS.fetch(request);
    if(!env.BAIRRO)return json(503,{error:"Armazenamento indisponível."});
    return env.BAIRRO.get(env.BAIRRO.idFromName("nosso-bairro")).fetch(request);
  }
};
export class BairroStore {
  constructor(ctx,env) {
    this.ctx=ctx;this.env=env;this.db=ctx.storage;
    ctx.blockConcurrencyWhile(async()=>{
      if(!await this.db.get("initialized")){
        await this.db.transaction(async tx=>{
          for(const o of initialOffers)await tx.put("offer:"+o.id,o);
          for(const s of initialStores)await tx.put("store:"+s.id,s);
          await tx.put("initialized",true);
        });
      }
    });
  }
  async list(prefix) {
    const out=[];let after;
    do {
      const page=await this.db.list({prefix,limit:100,...(after?{startAfter:after}:{})});
      for(const [key,value] of page){out.push(value);after=key;}
      if(page.size<100)break;
    }while(true);
    return out;
  }
  async schedule() {
    const next=Date.now()+900000;
    const alarm=await this.db.getAlarm();
    if(alarm===null||alarm>next)await this.db.setAlarm(next);
  }
  async alarm() {
    const now=Date.now();let next=Infinity;
    for(const prefix of ["session:","attempt:"]){
      let after;
      do{
        const page=await this.db.list({prefix,limit:100,...(after?{startAfter:after}:{})});
        for(const [key,value] of page){after=key;if(value.expires<=now)await this.db.delete(key);else next=Math.min(next,value.expires);}
        if(page.size<100)break;
      }while(true);
    }
    if(Number.isFinite(next))await this.db.setAlarm(next);
  }
  async fetch(req) {
    const url=new URL(req.url),p=url.pathname,method=req.method;
    if(!["GET","POST","PUT","DELETE"].includes(method))return json(405,{error:"Método não permitido."});
    if(method!=="GET"){
      if(!req.headers.get("Content-Type")?.startsWith("application/json"))return json(415,{error:"Envie JSON."});
      if(req.headers.get("Origin")!==url.origin)return json(403,{error:"Origem inválida."});
    }
    try {
      if(p==="/api/offers"&&method==="GET"){
        const date=today(),offers=(await this.list("offer:")).filter(o=>o.published&&o.start<=date&&o.end>=date);
        return json(200,{date,categories:CATEGORIES,offers});
      }
      if(p==="/api/stores"&&method==="GET")return json(200,{stores:await this.list("store:")});
      const key=req.headers.get("Cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith("bairro_session="))?.slice(15);
      let session=key?await this.db.get("session:"+key):null;
      if(session&&session.expires<=Date.now()){await this.db.delete("session:"+key);session=null;}
      if(p==="/api/session"&&method==="GET")return json(200,{authenticated:!!session,csrf:session?.csrf||""});
      if(p==="/api/setup"&&method==="POST"){
        const data=await body(req);
        if(!await verifySetupToken(data.token))return json(403,{error:"Link de configuração inválido."});
        if(typeof this.env.ADMIN_PASSWORD==="string"&&this.env.ADMIN_PASSWORD.length>=12)return json(409,{error:"A gestão já está configurada. Entre com sua senha."});
        const credential=await makeCredential(data.password);
        const created=await this.db.transaction(async tx=>{
          if(await tx.get("admin-credential"))return false;
          await tx.put("admin-credential",credential);return true;
        });
        if(!created)return json(409,{error:"Este link já foi utilizado. Entre com sua senha."});
        return json(201,{ok:true});
      }
      if(p==="/api/login"&&method==="POST"){
        const runtimePassword=typeof this.env.ADMIN_PASSWORD==="string"&&this.env.ADMIN_PASSWORD.length>=12?this.env.ADMIN_PASSWORD:null;
        const credential=runtimePassword?null:await this.db.get("admin-credential");
        if(!runtimePassword&&!credential)return json(503,{error:"Configure a senha de gestão na hospedagem."});
        const ip=req.headers.get("CF-Connecting-IP")||"unknown",attemptKey="attempt:"+ip;
        const now=Date.now(),old=await this.db.get(attemptKey);
        if(old&&old.expires>now&&old.count>=10)return json(429,{error:"Muitas tentativas. Tente novamente em 15 minutos."});
        const data=await body(req);
        if(!(runtimePassword?await equalPassword(data.password,runtimePassword):await verifyCredential(data.password,credential))){
          const a=old&&old.expires>now?old:{count:0,expires:now+900000};a.count++;
          await this.db.put(attemptKey,a);await this.schedule();return json(401,{error:"Senha incorreta."});
        }
        await this.db.delete(attemptKey);
        const id=token(),csrf=token();
        await this.db.put("session:"+id,{csrf,expires:now+28800000});await this.schedule();
        return json(200,{authenticated:true,csrf},{"Set-Cookie":cookie(id,28800)});
      }
      if(!session)return json(401,{error:"Entre na área de gestão."});
      if(method!=="GET"&&req.headers.get("X-CSRF-Token")!==session.csrf)return json(403,{error:"Sessão inválida. Entre novamente."});
      if(p==="/api/logout"&&method==="POST"){await this.db.delete("session:"+key);return json(200,{ok:true},{"Set-Cookie":cookie("",0)});}
      if(p==="/api/admin/offers"&&method==="GET")return json(200,{offers:await this.list("offer:")});
      if(p==="/api/admin/offers"&&method==="POST"){
        const item={id:crypto.randomUUID(),...cleanOffer(await body(req))};await this.db.put("offer:"+item.id,item);return json(201,{offer:item});
      }
      if(p==="/api/admin/stores"&&method==="POST"){
        const item={id:crypto.randomUUID(),...cleanStore(await body(req))};await this.db.put("store:"+item.id,item);return json(201,{store:item});
      }
      const match=/^\/api\/admin\/(offers|stores)\/([A-Za-z0-9-]+)$/.exec(p);
      if(match&&["PUT","DELETE"].includes(method)){
        const itemKey=(match[1]==="offers"?"offer:":"store:")+match[2];
        const old=await this.db.get(itemKey);
        if(!old)return json(404,{error:"Cadastro não encontrado."});
        if(method==="DELETE")await this.db.delete(itemKey);
        else {const data=await body(req);await this.db.put(itemKey,{id:match[2],...(match[1]==="offers"?cleanOffer(data):cleanStore(data))});}
        return json(200,{ok:true});
      }
      return json(404,{error:"Rota não encontrada."});
    }catch(err){return json(400,{error:err.message||"Não foi possível concluir."});}
  }
}

export { verifySetupToken, makeCredential, verifyCredential };
