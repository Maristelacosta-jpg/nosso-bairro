const CATEGORIES = ['Mercado','Padaria','Hortifruti','Farmácia','Restaurantes','Serviços','Floricultura','Outros'];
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

export {cleanOffer,cleanStore,CATEGORIES};
