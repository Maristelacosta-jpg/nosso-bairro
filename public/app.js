'use strict';
const $=id=>document.getElementById(id);
const icons={
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  heart:'<path d="M20.8 8.7c0 4.1-5 7.8-8.8 10.6-3.8-2.8-8.8-6.5-8.8-10.6a4.9 4.9 0 0 1 8.8-3 4.9 4.9 0 0 1 8.8 3z"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3 1 2h4l1-2 3 2-1 2 2 3 2 1v3l-2 1-2 3 1 2-3 2-1-2h-4l-1 2-3-2 1-2-2-3-2-1v-3l2-1 2-3-1-2z"/>',
  pin:'<path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2.5"/>',
  store:'<path d="M3 9h18l-2-5H5L3 9zm2 3v8h14v-8M9 20v-6h6v6M3 9v2c0 3 4 3 4 0 0 3 5 3 5 0 0 3 5 3 5 0 0 3 4 3 4 0V9"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
  arrow:'<path d="M5 12h14m-6-6 6 6-6 6"/>',
  grid:'<rect x="3" y="3" width="8" height="8" rx="2"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2"/>',
  Mercado:'<path d="M3 4h3l2 12h11l2-9H7"/><circle cx="10" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
  Padaria:'<path d="M4 16c-3-3 0-8 4-8 1-5 8-5 9 0 5-1 8 5 4 8l-5 3H8zM9 9l3 4m2-6 3 4"/>',
  Hortifruti:'<path d="M12 8c-5-5-10 0-8 6 2 6 6 7 8 5 3 2 7 0 9-6 2-6-5-9-9-5zm0 0c0-4 3-6 7-6-1 4-4 6-7 6z"/>',
  'Farmácia':'<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>',
  Restaurantes:'<path d="M5 3v7c0 2 2 3 4 3V3m-2 0v18m12 0V3c-4 3-5 8-5 11h5"/>',
  'Serviços':'<path d="m14 5 4-3-1 5 3 3 3-1c-1 5-5 7-9 5l-7 7-4-4 8-8c-1-2 0-5 3-7z"/>',
  Floricultura:'<path d="M12 9c-5-8-10 1-4 4-8 3-1 11 4 5 5 6 12-2 4-5 6-3 1-12-4-4z"/><circle cx="12" cy="13" r="2.5"/>',
  Outros:'<circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/>'
};
function icon(name){return '<svg viewBox="0 0 24 24" aria-hidden="true" class="icon-svg">'+(icons[name]||icons.Outros)+'</svg>';}
function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const money=n=>Number(n).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const dateBR=s=>s?s.split('-').reverse().join('/'):'';
const plusDays=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const normalized=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
let offers=[],adminOffers=[],categories=[],day='',csrf='',authenticated=false,view='public',category='Todas',onlySaved=false,editing=null,photoData='',photoTask=Promise.resolve(),toastTimer;
let saved=new Set();
try{saved=new Set(JSON.parse(localStorage.getItem('bairro-favorites')||'[]'));}catch{}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3300);}
async function api(url,method='GET',body){
  const headers={};
  if(method!=='GET'){headers['Content-Type']='application/json';if(csrf)headers['X-CSRF-Token']=csrf;}
  const res=await fetch(url,{method,headers,credentials:'same-origin',body:method==='GET'?undefined:JSON.stringify(body||{})});
  const data=await res.json();
  if(res.headers.get("X-Offline-Cache"))data.offline=true;
  if(!res.ok){if(res.status===401&&url!=='/api/login'){authenticated=false;csrf='';}throw Error(data.error||'Não foi possível concluir.');}
  return data;
}
const palette={
  Floricultura:['#f3dce2','#e2aabc','#a35470'],
  Mercado:['#e5eacb','#a7c28c','#44765d'],
  Padaria:['#f4dfbd','#e6b777','#a75a35'],
  Hortifruti:['#dce9c9','#a9ca8e','#52834c'],
  'Farmácia':['#d7e9e3','#a9d1c3','#438477'],
  Restaurantes:['#f2dbca','#e9ad8e','#b25d48'],
  'Serviços':['#e0e4ee','#b0bbd3','#65789f'],
  Outros:['#e8e2cf','#cbc09c','#81734b']
};
function art(cat){
  const [bg,mid,dark]=palette[cat]||palette.Outros;
  const images={
    Floricultura:'<g stroke="#4d8052" stroke-width="3" stroke-linecap="round"><path d="M180 130V65m0 50c-18-1-25-11-29-22 18-1 28 7 29 22m0-11c12-16 24-18 35-14-4 13-16 20-35 14" fill="#79a65d"/></g><g fill="#d77667" stroke="#a55047" stroke-width="2"><ellipse cx="180" cy="47" rx="12" ry="20"/><ellipse cx="180" cy="75" rx="12" ry="20"/><ellipse cx="164" cy="61" rx="20" ry="12"/><ellipse cx="196" cy="61" rx="20" ry="12"/></g><circle cx="180" cy="61" r="11" fill="#efbd59"/>' ,
    Padaria:'<g transform="translate(101 36) rotate(-12 75 44)"><path d="M8 56C-3 43 10 22 32 14 65-1 111 4 137 20c24 15 19 35-3 42-36 13-98 18-126-6z" fill="#c4773b" stroke="#97542e" stroke-width="3"/><path d="M10 46c12-26 56-38 94-30 21 4 36 13 41 24-30-17-91-12-135 6z" fill="#e6a553"/><path d="m45 19 13 28m15-34 15 28m17-25 12 22" stroke="#f6c783" stroke-width="8" stroke-linecap="round"/></g><g transform="translate(230 68)"><path d="M0 23c1-19 19-30 39-23 18 5 27 18 21 32-6 14-43 15-56 3z" fill="#c98242" stroke="#97542e" stroke-width="3"/><path d="M13 9c6 6 10 13 12 22m8-28c8 6 12 14 15 23" stroke="#f3be76" stroke-width="5" stroke-linecap="round"/></g>',
    Hortifruti:'<g stroke="#567744" stroke-width="3"><path d="M137 71c-19-26-42-15-47 8-7 27 14 47 34 44 19 6 45-18 44-41-1-25-18-34-31-11z" fill="#d65f47"/><path d="M128 67c-4-17-2-28 7-36m-2 22c7-13 19-16 29-13-5 11-15 16-29 13z" fill="#548b49"/></g><g transform="translate(160 43) rotate(13 40 40)" stroke="#6d773e" stroke-width="3"><path d="M20 14c-8 29 10 54 45 59 13 2 17-5 10-11-24-11-35-32-35-55z" fill="#f0c354"/><path d="M35 5c-3 26 16 52 43 57 10 2 14-5 7-11C63 36 53 20 50 0z" fill="#f6d269"/></g><g fill="#80a753" stroke="#567744" stroke-width="2"><circle cx="231" cy="91" r="12"/><circle cx="249" cy="87" r="12"/><circle cx="241" cy="105" r="12"/><circle cx="259" cy="102" r="11"/></g>',
    Mercado:'<g stroke="#6b794a" stroke-width="3"><path d="m106 62 20-24h52l15 24v65h-87z" fill="#e9bd6c"/><path d="M106 62h87m-67-24 9 24m43-24-8 24" fill="none"/><path d="M113 78h71v33h-71z" fill="#f6d99a"/><path d="M192 55h45v70h-45z" fill="#e6a361"/><path d="M200 40h28v15h-28z" fill="#668b55"/><path d="M198 76h34v30h-34z" fill="#f6df9c"/></g><path d="M135 94h27m-19-9 6 18" stroke="#a36d39" stroke-width="3" stroke-linecap="round"/>',
    'Farmácia':'<g transform="translate(115 37) rotate(-9 45 47)" stroke="#39776a" stroke-width="3"><rect x="0" y="13" width="81" height="89" rx="13" fill="#f7f3df"/><rect x="6" y="0" width="69" height="20" rx="5" fill="#69a897"/><path d="M34 37h15v13h14v15H49v15H34V65H20V50h14z" fill="#69a897"/></g><g transform="translate(208 88) rotate(-25)"><rect width="54" height="24" rx="12" fill="#f2e8bd" stroke="#39776a" stroke-width="3"/><path d="M27 0h15a12 12 0 0 1 0 24H27z" fill="#d17859" stroke="#39776a" stroke-width="2"/></g>',
    Restaurantes:'<g stroke="#a45842" stroke-width="3"><ellipse cx="184" cy="90" rx="71" ry="37" fill="#f4e6c5"/><ellipse cx="184" cy="86" rx="54" ry="27" fill="#eac59e"/><path d="M142 84c10-14 23-21 39-19 18 2 25 9 40 16-8 17-25 27-41 25-16-2-29-9-38-22z" fill="#d5844d"/></g><g fill="#719450"><ellipse cx="160" cy="79" rx="11" ry="5" transform="rotate(-25 160 79)"/><ellipse cx="190" cy="87" rx="13" ry="6" transform="rotate(25 190 87)"/><ellipse cx="207" cy="77" rx="10" ry="5"/></g>',
    'Serviços':'<g transform="translate(119 33) rotate(22 50 45)" stroke="#596e96" stroke-width="4"><path d="M50 9c-20 0-29 23-17 37L8 91c-5 10 8 19 15 9l32-46c20 0 32-21 21-39l-14 17-14-7z" fill="#a8b9d1"/><circle cx="17" cy="92" r="4" fill="#e1e6ed"/></g><g transform="translate(220 48) rotate(-13)"><path d="M0 19h38v55H0z" fill="#d19160" stroke="#596e96" stroke-width="3"/><path d="M-5 0h48v22H-5z" fill="#f0c47e" stroke="#596e96" stroke-width="3"/></g>'
  };
  return '<svg class="cover-art" viewBox="0 0 360 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="360" height="160" fill="'+bg+'"/><circle cx="180" cy="75" r="67" fill="'+mid+'" opacity=".48"/><g fill="'+dark+'" opacity=".18"><circle cx="24" cy="25" r="3"/><circle cx="38" cy="25" r="3"/><circle cx="24" cy="39" r="3"/><circle cx="38" cy="39" r="3"/><circle cx="320" cy="120" r="3"/><circle cx="334" cy="120" r="3"/><circle cx="320" cy="134" r="3"/><circle cx="334" cy="134" r="3"/></g><ellipse cx="185" cy="136" rx="91" ry="9" fill="'+dark+'" opacity=".18"/>'+(images[cat]||'<path d="m139 48 41-15 41 15v66l-41 16-41-16z" fill="'+mid+'" stroke="'+dark+'" stroke-width="4"/>')+'</svg>';
}
function cover(o){return '<div class="cover">'+(o.image?'<img src="'+esc(o.image)+'" alt="">':art(o.category))+'</div>';}
function line(name,value,cls){return '<div class="'+cls+'">'+icon(name)+'<span>'+esc(value)+'</span></div>';}
function price(o){return '<div class="price-row"><span class="price">'+money(o.price)+'</span>'+(o.oldPrice&&o.oldPrice>o.price?'<span class="old-price">'+money(o.oldPrice)+'</span>':'')+'</div>';}
function card(o){
  const discount=o.oldPrice>o.price?Math.round((1-o.price/o.oldPrice)*100):0;
  return '<article class="offer-card"><div style="position:relative">'+cover(o)+(discount?'<span class="discount">−'+discount+'%</span>':'')+
    '<button class="favorite '+(saved.has(o.id)?'saved':'')+'" data-action="save" data-id="'+esc(o.id)+'" aria-label="'+(saved.has(o.id)?'Remover das salvas':'Salvar oferta')+'" aria-pressed="'+saved.has(o.id)+'">'+icon('heart')+'</button></div>'+
    '<div class="card-body"><div class="category-label">'+esc(o.category)+(o.demo?' · Exemplo':'')+'</div><h3>'+esc(o.title)+'</h3>'+
    line('store',o.store,'store-line')+line('pin',o.neighborhood||o.address,'location-line')+price(o)+line('clock','Até '+dateBR(o.end),'valid-line')+
    '<div class="card-action"><button data-action="detail" data-id="'+esc(o.id)+'">Ver oferta '+icon('arrow')+'</button></div></div></article>';
}
function renderCategories(){
  $('categories').innerHTML=['Todas',...categories].map(c=>'<button class="category '+(category===c?'active':'')+'" data-action="category" data-category="'+esc(c)+'" aria-pressed="'+(category===c)+'">'+icon(c==='Todas'?'grid':c)+' '+esc(c)+'</button>').join('');
}
function renderPublic(){
  renderCategories();
  const q=normalized($('search').value.trim());
  const list=offers.filter(o=>(category==='Todas'||o.category===category)&&(!onlySaved||saved.has(o.id))&&(!q||normalized([o.title,o.store,o.neighborhood,o.category,o.address].join(' ')).includes(q)));
  const sort=$('sort').value;
  if(sort==='price')list.sort((a,b)=>a.price-b.price);
  else if(sort==='ending')list.sort((a,b)=>a.end.localeCompare(b.end));
  $('offers-grid').innerHTML=list.map(card).join('');
  $('results-count').textContent=list.length+' '+(list.length===1?'oferta encontrada':'ofertas encontradas')+(onlySaved?' nas salvas':'');
  $('offers-title').textContent=onlySaved?'Ofertas salvas':'Ofertas do bairro';
  $('demo-label').hidden=!list.some(o=>o.demo);
  $('empty').hidden=list.length>0;
  $('favorite-count').textContent=saved.size;$('favorite-count').hidden=!saved.size;
}
let stores=[];
async function loadStores(){
  try{const data=await api('/api/stores');stores=data.stores;renderStores();}catch{}
}
async function loadPublic(){
  try{const data=await api('/api/offers');const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    const current=parts.year+'-'+parts.month+'-'+parts.day;
    offers=data.offline?data.offers.filter(o=>o.start<=current&&o.end>=current):data.offers;
    categories=data.categories;day=data.offline?current:data.date;
    $('offline-banner').hidden=!data.offline&&navigator.onLine;$('error-banner').hidden=true;renderPublic();await loadStores();}
  catch(e){$('error-banner').textContent='Não foi possível carregar as ofertas. Verifique se o servidor está aberto.';$('error-banner').hidden=false;}
}
function showPublic(){
  view='public';$('public-view').hidden=false;$('admin-view').hidden=true;
  $('manage-nav').querySelector('span:last-child').textContent='Área de gestão';
  renderPublic();window.scrollTo({top:0,behavior:'smooth'});
}
function showDetail(id){
  const o=offers.find(x=>x.id===id);if(!o)return;
  const phone=o.phone?(o.phone.length<=11?'55'+o.phone:o.phone):'';
  const contact=phone?'<a class="primary" href="https://wa.me/'+phone+'" target="_blank" rel="noopener noreferrer">Falar com a loja no WhatsApp</a>':'';
  $('offer-detail').innerHTML=cover(o)+'<div class="detail-body"><div class="category-label">'+esc(o.category)+(o.demo?' · Exemplo fictício':'')+'</div><h2>'+esc(o.title)+'</h2>'+
    line('store',o.store,'store-line')+line('pin',[o.address,o.neighborhood].filter(Boolean).join(' · '),'location-line')+price(o)+
    '<p>'+esc(o.description||'Consulte as condições no estabelecimento.')+'</p>'+line('clock','De '+dateBR(o.start)+' até '+dateBR(o.end),'valid-line')+contact+'</div>';
  $('offer-dialog').showModal();
}
function toggleSaved(id){
  if(saved.has(id))saved.delete(id);else saved.add(id);
  try{localStorage.setItem('bairro-favorites',JSON.stringify([...saved]));}catch{}
  renderPublic();toast(saved.has(id)?'Oferta salva.':'Oferta removida das salvas.');
}
function statusOf(o){
  if(!o.published)return 'Rascunho';
  if(o.end<day)return 'Encerrada';
  if(o.start>day)return 'Agendada';
  return 'Ativa';
}
function renderAdmin(){
  const active=adminOffers.filter(o=>statusOf(o)==='Ativa').length;
  $('admin-stats').innerHTML=[['Ofertas ativas',active],['Estabelecimentos',new Set(adminOffers.map(o=>o.store)).size],['Total cadastrado',adminOffers.length]].map(([l,n])=>'<div class="stat"><b>'+n+'</b><span>'+l+'</span></div>').join('');
  $('admin-list').innerHTML=adminOffers.length?adminOffers.map(o=>'<article class="admin-item"><div><span class="status '+(statusOf(o)==='Ativa'?'':'off')+'">'+statusOf(o)+(o.demo?' · Exemplo':'')+'</span><h3>'+esc(o.title)+'</h3><p>'+esc(o.store)+' · '+money(o.price)+' · Até '+dateBR(o.end)+'</p></div>'+
    '<div class="actions"><button class="secondary" data-action="edit" data-id="'+esc(o.id)+'">Editar</button><button class="secondary danger" data-action="delete" data-id="'+esc(o.id)+'">Excluir</button></div></article>').join(''):'<div class="empty">Nenhuma oferta cadastrada. Clique em Nova oferta.</div>';
}
async function loadAdmin(){
  const data=await api('/api/admin/offers');adminOffers=data.offers;
  view='admin';$('public-view').hidden=true;$('admin-view').hidden=false;$('manage-nav').querySelector('span:last-child').textContent='Gestão';
  renderAdmin();renderStores();window.scrollTo({top:0,behavior:'smooth'});
}
function openEditor(o=null,store=null){
  editing=o?.id||null;photoData=o?.image||'';photoTask=Promise.resolve();
  const form=$('edit-form');form.reset();$('photo').value='';
  form.elements.category.innerHTML=categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
  const values=o||{start:day,end:plusDays(day,7),published:true,...(store?{store:store.name,category:store.category,neighborhood:store.neighborhood,address:store.address,phone:store.phone}:{})};
  for(const key of ['title','store','category','neighborhood','address','price','oldPrice','start','end','phone','description']){
    if(values[key]!==undefined&&values[key]!==null)form.elements[key].value=values[key];
  }
  form.elements.published.checked=values.published!==false;
  $('edit-title').textContent=o?'Editar oferta':'Nova oferta';$('edit-error').hidden=true;updatePhoto();$('edit-dialog').showModal();
}
function updatePhoto(){
  $('photo-preview').hidden=!photoData;
  if(photoData)$('preview-image').src=photoData;else $('preview-image').removeAttribute('src');
}
function readPhoto(file){
  return new Promise((resolve,reject)=>{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024*1024)return reject(Error('Escolha uma foto JPG, PNG ou WebP de até 8 MB.'));
    const url=URL.createObjectURL(file),img=new Image();
    img.onload=()=>{
      try{
        const scale=Math.min(1,900/img.width,700/img.height),canvas=document.createElement('canvas');
        canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
        canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
        const data=canvas.toDataURL('image/jpeg',.78);
        if(data.length>1500000)throw Error('Foto muito grande. Escolha uma imagem menor.');
        resolve(data);
      }catch(e){reject(e);}finally{URL.revokeObjectURL(url);}
    };
    img.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Não foi possível abrir a foto.'));};img.src=url;
  });
}
$('photo').addEventListener('change',()=>{
  const file=$('photo').files[0];if(!file)return;
  $('edit-error').hidden=true;
  photoTask=readPhoto(file).then(data=>{photoData=data;updatePhoto();}).catch(e=>{$('edit-error').textContent=e.message;$('edit-error').hidden=false;$('photo').value='';throw e;});
  photoTask.catch(()=>{});
});
$('remove-photo').onclick=()=>{photoData='';$('photo').value='';photoTask=Promise.resolve();updatePhoto();};
$('edit-form').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type=submit]');button.disabled=true;$('edit-error').hidden=true;
  try{
    await photoTask;
    const values=Object.fromEntries(new FormData(form));
    values.price=Number(values.price);values.oldPrice=values.oldPrice?Number(values.oldPrice):null;
    values.published=form.elements.published.checked;values.image=photoData;
    await api('/api/admin/offers'+(editing?'/'+editing:''),editing?'PUT':'POST',values);
    $('edit-dialog').close();await loadPublic();await loadAdmin();toast('Oferta salva.');
  }catch(err){$('edit-error').textContent=err.message;$('edit-error').hidden=false;}
  finally{button.disabled=false;}
});
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();$('login-error').hidden=true;
  try{const s=await api('/api/login','POST',{password:$('password').value});authenticated=true;csrf=s.csrf;$('password').value='';$('login-dialog').close();await loadAdmin();}
  catch(err){$('login-error').textContent=err.message;$('login-error').hidden=false;}
});
$('manage-nav').onclick=async()=>{
  if(authenticated){try{await loadAdmin();}catch{authenticated=false;csrf='';$('login-dialog').showModal();}}
  else{$('login-error').hidden=true;$('login-dialog').showModal();}
};
$('logout').onclick=async()=>{
  try{await api('/api/logout','POST');}catch{}
  authenticated=false;csrf='';showPublic();toast('Sessão encerrada.');
};
$('admin-public').onclick=showPublic;
$('new-offer').onclick=()=>{if(day)openEditor();};
$('home-brand').onclick=()=>{onlySaved=false;category='Todas';$('search').value='';showPublic();};
$('favorites-nav').onclick=()=>{onlySaved=!onlySaved;category='Todas';$('search').value='';showPublic();document.querySelector('.offers-section').scrollIntoView({behavior:'smooth'});};
$('search').addEventListener('input',renderPublic);
$('sort').addEventListener('change',renderPublic);
$('clear-filters').onclick=()=>{onlySaved=false;category='Todas';$('search').value='';renderPublic();};
document.addEventListener('click',async e=>{
  const close=e.target.closest('[data-close]');if(close){$(close.dataset.close).close();return;}
  const b=e.target.closest('[data-action]');if(!b)return;
  const action=b.dataset.action,id=b.dataset.id;
  if(action==='store-offers'){
    const store=stores.find(x=>x.id===id);if(store){onlySaved=false;category='Todas';$('search').value=store.name;showPublic();document.querySelector('.offers-section').scrollIntoView({behavior:'smooth'});}
  }
  if(action==='store-edit'){const store=stores.find(x=>x.id===id);if(store)openStore(store);}
  if(action==='store-offer'){const store=stores.find(x=>x.id===id);if(store)openEditor(null,store);}
  if(action==='store-delete'&&confirm('Excluir este estabelecimento da lista? As ofertas existentes serão mantidas.')){
    try{await api('/api/admin/stores/'+id,'DELETE');await loadStores();toast('Estabelecimento excluído.');}catch(err){toast(err.message);}
  }
  if(action==='category'){category=b.dataset.category;renderPublic();}
  if(action==='save')toggleSaved(id);
  if(action==='detail')showDetail(id);
  if(action==='edit'){const o=adminOffers.find(x=>x.id===id);if(o)openEditor(o);}
  if(action==='delete'&&confirm('Excluir esta oferta? Esta ação não pode ser desfeita.')){
    try{await api('/api/admin/offers/'+id,'DELETE');await loadPublic();await loadAdmin();toast('Oferta excluída.');}catch(err){toast(err.message);}
  }
});
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
(async()=>{
  await loadPublic();
  try{const s=await api('/api/session');authenticated=s.authenticated;csrf=s.csrf;}catch{}
})();


let editingStore=null;
function renderStores(){
  $('store-grid').innerHTML=stores.length?stores.map(s=>{
    const active=offers.filter(o=>normalized(o.store)===normalized(s.name)).length;
    return '<article class="store-card"><div class="store-symbol">'+icon(s.category)+'</div><div class="category-label">'+esc(s.category)+'</div><h3>'+esc(s.name)+'</h3>'+
      line('pin',[s.address,s.neighborhood].filter(Boolean).join(' · '),'location-line')+
      (active?'<button class="secondary" data-action="store-offers" data-id="'+esc(s.id)+'">Ver '+active+' oferta'+(active===1?'':'s')+'</button>':'<span class="store-note">Sem ofertas ativas no momento</span>')+'</article>';
  }).join(''):'<p class="admin-note">Nenhum estabelecimento cadastrado ainda.</p>';
  $('admin-stores').innerHTML=stores.map(s=>'<article class="admin-item"><div><span class="status">'+esc(s.category)+'</span><h3>'+esc(s.name)+'</h3><p>'+esc([s.address,s.neighborhood].filter(Boolean).join(' · '))+'</p></div><div class="actions">'+
    '<button class="secondary" data-action="store-offer" data-id="'+esc(s.id)+'">Criar oferta</button><button class="secondary" data-action="store-edit" data-id="'+esc(s.id)+'">Editar</button>'+
    '<button class="secondary danger" data-action="store-delete" data-id="'+esc(s.id)+'">Excluir</button></div></article>').join('');
}
function openStore(s=null){
  editingStore=s?.id||null;
  const form=$('store-form');form.reset();
  form.elements.category.innerHTML=categories.map(c=>'<option value="'+esc(c)+'">'+esc(c)+'</option>').join('');
  for(const key of ['name','category','address','neighborhood','phone'])if(s?.[key]!==undefined)form.elements[key].value=s[key];
  $('store-title').textContent=s?'Editar estabelecimento':'Novo estabelecimento';$('store-error').hidden=true;$('store-dialog').showModal();
}
$('new-store').onclick=()=>openStore();
$('store-form').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,button=form.querySelector('[type=submit]');button.disabled=true;$('store-error').hidden=true;
  try{
    const values=Object.fromEntries(new FormData(form));
    await api('/api/admin/stores'+(editingStore?'/'+editingStore:''),editingStore?'PUT':'POST',values);
    $('store-dialog').close();await loadStores();toast('Estabelecimento salvo.');
  }catch(err){$('store-error').textContent=err.message;$('store-error').hidden=false;}
  finally{button.disabled=false;}
});

let installPrompt=null;
const standalone=()=>window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function updateInstallButton(){$('install-nav').hidden=standalone();}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;updateInstallButton();});
$('install-nav').onclick=async()=>{
  if(installPrompt){
    const prompt=installPrompt;installPrompt=null;
    try{await prompt.prompt();await prompt.userChoice;return;}catch{}
  }
  $('install-dialog').showModal();
};
window.addEventListener('appinstalled',()=>{installPrompt=null;updateInstallButton();});
updateInstallButton();
window.addEventListener('offline',()=>{$('offline-banner').hidden=false;});
window.addEventListener('online',()=>{loadPublic();});
if('serviceWorker' in navigator && (location.protocol==='https:'||location.hostname==='localhost'||location.hostname==='127.0.0.1')){
  window.addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}));
}



let setupToken=null;
function openSetupLink(){
  const incoming=new URLSearchParams(location.hash.slice(1)).get('configurar');
  if(!incoming)return;
  setupToken=incoming;
  history.replaceState(null,'',location.pathname+location.search);
  for(const id of ['login-dialog','offer-dialog','edit-dialog','store-dialog','install-dialog']){
    if($(id)?.open)$(id).close();
  }
  if(!$('setup-dialog').open)$('setup-dialog').showModal();
}
window.addEventListener('hashchange',openSetupLink);
openSetupLink();
$('setup-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.currentTarget,button=form.querySelector('[type=submit]'),error=$('setup-error');
  error.hidden=true;
  if(form.elements.password.value!==form.elements.confirm.value){error.textContent='As senhas precisam ser iguais.';error.hidden=false;return;}
  button.disabled=true;
  try{
    const password=form.elements.password.value;
    await api('/api/setup','POST',{token:setupToken,password});
    setupToken=null;form.reset();$('setup-dialog').close();
    const s=await api('/api/login','POST',{password});authenticated=true;csrf=s.csrf;
    await loadAdmin();toast('Senha criada. Gestão aberta.');
  }catch(err){error.textContent=err.message;error.hidden=false;}
  finally{button.disabled=false;}
});
