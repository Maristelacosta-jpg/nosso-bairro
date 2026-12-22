'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const CATEGORIES = ['Mercado','Padaria','Hortifruti','Farmácia','Restaurantes','Serviços','Floricultura','Outros'];
const ROOT = path.join(__dirname, 'public');
const today = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone:'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
};
function addDays(date, days) { const d = new Date(date+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+days); return d.toISOString().slice(0,10); }
function examples() {
  const start=today();
  return [
    ['Café da manhã especial','Padaria São Lucas','Padaria',19.9,26.9,'Pão francês, café e dois pães de queijo.'],
    ['Cesta de frutas da estação','Horta da Esquina','Hortifruti',24.9,34.9,'Uma seleção de frutas frescas para a semana.'],
    ['Kit da despensa','Mercadinho da Praça','Mercado',39.9,49.9,'Arroz, feijão e óleo em uma oferta para a família.'],
    ['Combo almoço da casa','Sabor do Bairro','Restaurantes',29.9,36.9,'Prato do dia com bebida. Consulte a disponibilidade.'],
    ['Higiene em casa','Farmácia Bem Cuidar','Farmácia',17.5,22.5,'Kit de sabonetes e creme dental.'],
    ['Limpeza de estofados','Oficina do Lar','Serviços',89,110,'Valor demonstrativo para uma limpeza de sofá de dois lugares.']
  ].map((x,i)=>({id:'demo-'+i,title:x[0],store:x[1],category:x[2],price:x[3],oldPrice:x[4],description:x[5],neighborhood:'Bairro Exemplo',address:'Rua da Praça, '+(10+i*12),phone:'',start,end:addDays(start,7+i),published:true,demo:true,image:''}));
}
function validDate(s) {
  if (typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d=new Date(s+'T12:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10)===s && s>='2000-01-01' && s<='2100-12-31';
}
function cleanOffer(body) {
  const str=(key,max,required=false)=>{
    if (typeof body[key]!=='string') { if(required) throw Error('Preencha '+key+'.'); return ''; }
    const s=body[key].trim(); if((required&&!s)||s.length>max) throw Error('Campo inválido: '+key+'.'); return s;
  };
  const title=str('title',90,true), store=str('store',80,true), neighborhood=str('neighborhood',80);
  const address=str('address',160), description=str('description',600), phone=str('phone',25).replace(/\D/g,'');
  const category=str('category',30,true);
  if(!CATEGORIES.includes(category)) throw Error('Categoria inválida.');
  const price=body.price, oldPrice=body.oldPrice===null||body.oldPrice===''||body.oldPrice===undefined ? null : body.oldPrice;
  if(typeof price!=='number'||!Number.isFinite(price)||price<=0||price>1000000) throw Error('Informe um preço válido.');
  if(oldPrice!==null&&(typeof oldPrice!=='number'||!Number.isFinite(oldPrice)||oldPrice<price||oldPrice>1000000)) throw Error('O preço anterior deve ser igual ou maior que o promocional.');
  if(phone && !/^(?:55)?\d{10,11}$/.test(phone)) throw Error('Informe DDD e telefone válidos.');
  if(!validDate(body.start)||!validDate(body.end)||body.end<body.start) throw Error('Confira as datas de início e término.');
  const image=typeof body.image==='string'?body.image:'';
  if(image && (image.length>1500000 || !/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))) throw Error('Foto inválida ou muito grande.');
  return {title,store,neighborhood,address,description,phone,category,price,oldPrice,start:body.start,end:body.end,image,published:body.published===true,demo:false};
}
function cleanStore(body) {
  const field=(key,max,required=false)=>{
    const v=typeof body[key]==='string'?body[key].trim():'';
    if((required&&!v)||v.length>max)throw Error('Campo inválido: '+key+'.');
    return v;
  };
  const name=field('name',80,true),address=field('address',160,true),neighborhood=field('neighborhood',80);
  const category=field('category',30,true),phone=field('phone',25).replace(/\D/g,'');
  if(!CATEGORIES.includes(category))throw Error('Categoria inválida.');
  if(phone&&!/^(?:55)?\d{10,11}$/.test(phone))throw Error('Informe DDD e telefone válidos.');
  return {name,address,neighborhood,category,phone};
}
function readSeed(name) {
  const file=path.join(__dirname,'seed',name+'.json');
  return fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):[];
}
function createApp({dataDir,password,secureCookies=false,useSeed=false}) {
  if(typeof password!=='string'||password.length<12) throw Error('A senha administrativa precisa ter pelo menos 12 caracteres.');
  fs.mkdirSync(dataDir,{recursive:true});
  const db=path.join(dataDir,'offers.json');
  const save=items=>{ const tmp=db+'.tmp'; fs.writeFileSync(tmp,JSON.stringify(items,null,2),{mode:0o600}); fs.renameSync(tmp,db); };
  if(!fs.existsSync(db)) save(useSeed?[...readSeed('offers'),...examples()]:examples());
  const storeDb=path.join(dataDir,'stores.json');
  const saveStores=items=>{const tmp=storeDb+'.tmp';fs.writeFileSync(tmp,JSON.stringify(items,null,2),{mode:0o600});fs.renameSync(tmp,storeDb);};
  if(!fs.existsSync(storeDb))saveStores(useSeed?readSeed('stores'):[]);
  let stores=JSON.parse(fs.readFileSync(storeDb,'utf8'));
  if(!Array.isArray(stores))throw Error('Arquivo de estabelecimentos inválido.');
  let offers=JSON.parse(fs.readFileSync(db,'utf8'));
  if(!Array.isArray(offers)) throw Error('Arquivo de ofertas inválido.');
  const sessions=new Map(), attempts=new Map();
  const digest=s=>crypto.createHash('sha256').update(s).digest();
  const expected=digest(password);
  const random=()=>crypto.randomBytes(32).toString('base64url');
  function session(req) {
    const cookie=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('bairro_session='));
    const token=cookie?.slice('bairro_session='.length), s=sessions.get(token);
    if(!s||s.expires<Date.now()) { if(token) sessions.delete(token); return null; }
    return {...s,token};
  }
  function json(res,status,data,headers={}) {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});
    res.end(JSON.stringify(data));
  }
  function readBody(req) {
    return new Promise((resolve,reject)=>{
      let size=0, chunks=[];
      req.on('data',chunk=>{size+=chunk.length;if(size>1800000){reject(Error('Arquivo muito grande.'));req.destroy();}else chunks.push(chunk);});
      req.on('end',()=>{try { const b=JSON.parse(Buffer.concat(chunks).toString('utf8')); if(!b||typeof b!=='object'||Array.isArray(b)) throw Error(); resolve(b); } catch { reject(Error('JSON inválido.')); }});
      req.on('error',reject);
    });
  }
  const cookie=(token,age)=>'bairro_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secureCookies?'; Secure':'');
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
    let url;
    try { url=new URL(req.url,'http://'+req.headers.host); } catch { return json(res,400,{error:'Endereço inválido.'}); }
    const p=url.pathname;
    if(p.startsWith('/api/')) {
      if(!['GET','POST','PUT','DELETE'].includes(req.method)) return json(res,405,{error:'Método não permitido.'});
      if(req.method!=='GET') {
        if(!String(req.headers['content-type']||'').startsWith('application/json')) return json(res,415,{error:'Envie JSON.'});
        if(req.headers.origin) {
          try { if(new URL(req.headers.origin).host!==req.headers.host) return json(res,403,{error:'Origem inválida.'}); }
          catch { return json(res,403,{error:'Origem inválida.'}); }
        }
      }
      try {
        if(p==='/api/offers'&&req.method==='GET') {
          const day=today();
          return json(res,200,{date:day,categories:CATEGORIES,offers:offers.filter(o=>o.published&&o.start<=day&&o.end>=day)});
        }
        if(p==='/api/stores'&&req.method==='GET')return json(res,200,{stores});
        if(p==='/api/login'&&req.method==='POST') {
          const ip=req.socket.remoteAddress, now=Date.now(), a=attempts.get(ip);
          if(a&&a.until>now&&a.count>=10) return json(res,429,{error:'Muitas tentativas. Tente novamente em 15 minutos.'});
          const b=await readBody(req);
          if(typeof b.password!=='string'||!crypto.timingSafeEqual(digest(b.password),expected)) {
            const current=a&&a.until>now?a:{count:0,until:now+900000}; current.count++; attempts.set(ip,current);
            return json(res,401,{error:'Senha incorreta.'});
          }
          attempts.delete(ip); const token=random(), csrf=random();
          sessions.set(token,{csrf,expires:now+28800000});
          return json(res,200,{authenticated:true,csrf},{'Set-Cookie':cookie(token,28800)});
        }
        const s=session(req);
        if(p==='/api/session'&&req.method==='GET') return json(res,200,{authenticated:!!s,csrf:s?.csrf||''});
        if(!s) return json(res,401,{error:'Entre na área de gestão.'});
        if(req.method!=='GET' && req.headers['x-csrf-token']!==s.csrf) return json(res,403,{error:'Sessão inválida. Entre novamente.'});
        if(p==='/api/logout'&&req.method==='POST') { sessions.delete(s.token); return json(res,200,{ok:true},{'Set-Cookie':cookie('',0)}); }
        if(p==='/api/admin/stores'&&req.method==='POST'){
          const data=cleanStore(await readBody(req)),item={id:crypto.randomUUID(),...data};
          const next=[item,...stores];saveStores(next);stores=next;return json(res,201,{store:item});
        }
        const storeMatch=/^\/api\/admin\/stores\/([A-Za-z0-9-]+)$/.exec(p);
        if(storeMatch&&['PUT','DELETE'].includes(req.method)){
          const data=req.method==='PUT'?cleanStore(await readBody(req)):null;
          const index=stores.findIndex(x=>x.id===storeMatch[1]);
          if(index<0)return json(res,404,{error:'Estabelecimento não encontrado.'});
          const next=[...stores];
          if(data)next[index]={id:storeMatch[1],...data};else next.splice(index,1);
          saveStores(next);stores=next;return json(res,200,{ok:true});
        }
        if(p==='/api/admin/offers'&&req.method==='GET') return json(res,200,{offers});
        if(p==='/api/admin/offers'&&req.method==='POST') {
          const data=cleanOffer(await readBody(req)), item={id:crypto.randomUUID(),...data};
          const next=[item,...offers]; save(next); offers=next; return json(res,201,{offer:item});
        }
        const match=/^\/api\/admin\/offers\/([A-Za-z0-9-]+)$/.exec(p);
        if(match&&['PUT','DELETE'].includes(req.method)) {
          const index=offers.findIndex(o=>o.id===match[1]); if(index<0) return json(res,404,{error:'Oferta não encontrada.'});
          const next=[...offers];
          if(req.method==='PUT') next[index]={id:match[1],...cleanOffer(await readBody(req))};
          else next.splice(index,1);
          save(next); offers=next; return json(res,200,{ok:true});
        }
        return json(res,404,{error:'Rota não encontrada.'});
      } catch(err) { return json(res,400,{error:err.message||'Não foi possível concluir.'}); }
    }
    if(!['GET','HEAD'].includes(req.method)) {res.writeHead(405);return res.end();}
    const name=p==='/'?'index.html':p.slice(1);
    if(!/^[a-zA-Z0-9_.-]+$/.test(name)||name.startsWith('.')) {res.writeHead(404);return res.end();}
    const file=path.join(ROOT,name);
    const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png'};
    try {
      const data=fs.readFileSync(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':name==='sw.js'?'no-cache':'no-cache'});
      res.end(req.method==='HEAD'?undefined:data);
    } catch {res.writeHead(404);res.end('Não encontrado.');}
  });
  return server;
}
if(require.main===module) {
  const dataDir=path.resolve(process.env.DATA_DIR||path.join(__dirname,'data'));
  fs.mkdirSync(dataDir,{recursive:true});
  let password=process.env.ADMIN_PASSWORD;
  if(!password) {
    const key=path.join(dataDir,'admin-password.txt');
    if(!fs.existsSync(key)) fs.writeFileSync(key,crypto.randomBytes(18).toString('base64url'),{mode:0o600});
    password=fs.readFileSync(key,'utf8').trim();
  }
  const host=process.env.HOST||'127.0.0.1';
  const requestedPort=Number(process.env.PORT||3000);
  const server=createApp({dataDir,password,useSeed:true,secureCookies:process.env.SECURE_COOKIES==='true'});
  let port=requestedPort, retries=0;
  server.on('error',err=>{
    if(err.code==='EADDRINUSE'&&process.env.OPEN_BROWSER==='true'&&retries<10&&port<65535){
      retries++;port++;server.listen(port,host);return;
    }
    console.error('Não foi possível iniciar o Nosso Bairro:',err.message);
    process.exitCode=1;
  });
  server.listen(port,host,()=>{
    const actualPort=server.address().port;
    const url='http://127.0.0.1:'+actualPort;
    console.log('\nNosso Bairro disponível em '+url);
    console.log(process.env.ADMIN_PASSWORD?'Senha de gestão configurada por ambiente.':'Senha da área de gestão: '+password);
    console.log('Dados salvos em '+dataDir+'\n');
    if(process.env.OPEN_BROWSER==='true'&&process.platform==='win32'){
      require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},err=>{
        if(err)console.log('Abra este endereço no navegador: '+url);
      });
    }
  });
}
module.exports={createApp,cleanOffer,today,CATEGORIES};


