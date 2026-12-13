const source='https://cserver.learnwithchampak.live/easymandi/api/catalog.php';
let data=null,category='All',cart={
};
try{
  cart=JSON.parse(localStorage.getItem('easy-mandi-cart')||'{}')
}catch{
}const el=id=>document.getElementById(id),money=n=>'₹'+n,save=()=>localStorage.setItem('easy-mandi-cart',JSON.stringify(cart));
const t=(key,vars={})=>window.EMI18n?.t(key,vars)||key;
const productLabel=p=>window.EMI18n?.lang==='hi'?(p.hindi||p.name):p.name;
const quote=p=>window.EasyMandiPricing.quote(p,cart[p.id]||0);
const rupees=n=>'₹'+Number(n).toFixed(2);
const mandiLabel=q=>window.EMI18n?.lang==='hi'?(q.active?'मंडी भाव लागू':`मंडी भाव के लिए ${q.remaining} और जोड़ें`):(q.active?'MANDI RATE ACTIVE':`Add ${q.remaining} more for Mandi rate`);
let popularIds=[];
const favoriteKey='easy-mandi-favorites';
let favoriteIds=new Set();
try{favoriteIds=new Set(JSON.parse(localStorage.getItem(favoriteKey)||'[]').map(String));}catch{}
let favoritesOnly=false;
function toggleFavorite(id){
  const key=String(id);
  if(favoriteIds.has(key))favoriteIds.delete(key);else favoriteIds.add(key);
  try{localStorage.setItem(favoriteKey,JSON.stringify([...favoriteIds]));}catch{}
  render();
}
function productPhoto(p){
  const raw=p?.imageUrl||p?.image||'';
  if(typeof raw!=='string')return '';
  try{const url=new URL(raw);return url.protocol==='https:'&&url.hostname?raw:'';}catch{return '';}
}
function compareAt(p){
  const amount=Number(p?.compareAtPrice),price=Number(p?.price);
  return Number.isFinite(amount)&&amount>price&&amount<=1000000?amount:null;
}
// The market comparison includes the current quantity price (including Mandi).
// Market savings and the Mandi discount overlap: NEVER add the two figures.
function marketSaved(p,quantity){
  const market=compareAt(p);
  if(market===null||quantity<=0)return 0;
  return Math.max(0,Math.round((market-Number(window.EasyMandiPricing.quote(p,quantity).unitPrice))*quantity*100)/100);
}
function showArtwork(parent,p){
  parent.replaceChildren();
  const fallback=document.createElement('span');fallback.textContent=p.emoji||'🥬';fallback.className='emoji-art';
  const src=productPhoto(p);
  if(src){
    const photo=document.createElement('img');
    photo.src=src;photo.alt='';photo.loading='lazy';photo.decoding='async';photo.className='product-photo';
    photo.onerror=()=>photo.replaceWith(fallback);
    parent.append(photo);
  }else parent.append(fallback);
}
function deliveryProgress(){
  const target=el('deliveryProgress');
  if(!target||!data)return;
  const above=Number(data.store?.freeDeliveryAbove||499);
  const subtotal=totals().subtotal;
  const missing=Math.max(0,above-subtotal);
  target.textContent=missing===0?t('deliveryUnlocked'):
    subtotal===0?t('deliveryAbove',{amount:money(above)}):t('deliveryRemaining',{amount:money(missing)});
  const track=el('deliveryProgressFill');if(track)track.style.width=(above>0?Math.min(100,subtotal/above*100):100)+'%';
}

let previouslyBoughtIds=new Set();
async function loadPopularity(){
  try{
    const response=await AppHttp.fetch('https://cserver.learnwithchampak.live/easymandi/api/popular-products.php',{cache:'no-store'});
    if(!response.ok)return;
    const result=await response.json();
    popularIds=Array.isArray(result.products)?result.products.map(x=>String(x.id)):[];
    if(data)render();
  }catch(_){/* Catalog remains usable without sales statistics. */}
}
let catalogLoading=false;
let confirmationLanguageRefresh=null;
function showLocationStatus(state){
  const names={hint:'locationHint',unavailable:'locationUnavailable',finding:'locationFinding',attached:'locationAttached',denied:'locationDenied'};
  const element=el('locationStatus');
  element.dataset.locationState=state;
  element.textContent=t(names[state]||names.hint,{coords:deliveryLocation?deliveryLocation.locationLat.toFixed(5)+', '+deliveryLocation.locationLng.toFixed(5):''});
}
async function load(silent=false){
  if(catalogLoading){
    // Keep the already loaded catalogue visible when a user returns while
    // another network refresh is still in flight.
    if(data)render();
    return;
  }
  catalogLoading=true;
  if(!silent)el('status').textContent=t('loading');
  try{
    let response=await AppHttp.fetch(source+'?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)response=await AppHttp.fetch('https://raw.githubusercontent.com/Programmer-s-Picnic/easymandidata/main/catalog/products.json?t='+Date.now(),{cache:'no-store'});
    if(!response.ok)throw Error('catalog unavailable');
    const next=await response.json();
    if(!Array.isArray(next.products)||!next.store)throw Error('invalid catalog');
    data=next;
    localStorage.setItem('easy-mandi-catalog',JSON.stringify(data));
    el('status').textContent='';
  }catch(error){
    if(!data){
      try{data=JSON.parse(localStorage.getItem('easy-mandi-catalog'))}catch{}
    }
    if(!silent)el('status').textContent=data?t('offlineCatalog'):t('catalogError');
  }finally{
    catalogLoading=false;
  }
  if(data){
    render();
    if(el('basket').open)renderBasket();
    if(el('itemDetail').open)renderItemDetail();
  }
}
function change(id,delta){
  cart[id]=Math.max(0,Math.min(99,(cart[id]||0)+delta));
  if(!cart[id])delete cart[id];
  save();
  render();
  if(el('basket').open)renderBasket()
}
function totals(){
  let subtotal=window.EasyMandiPricing.subtotal(data.products.filter(p=>p.available),cart);
  let fee=subtotal===0||subtotal>=data.store.freeDeliveryAbove?0:data.store.deliveryFee;
  return{
    subtotal,fee,total:subtotal+fee
  }
}

/* One product-card renderer for the live catalog and previously ordered items.
   Reusing the same component keeps prices, language and cart controls in sync. */
function createProductCard(p,{context='catalog'}={}){
  const card=document.createElement('article');
  card.className='card'+(context==='previous'?' previously-ordered-card':'');
  card.dataset.productId=String(p.id);
  const art=document.createElement('div');
  art.className='illustration';
  showArtwork(art,p);
  art.setAttribute('aria-hidden','true');
  const favorite=document.createElement('button');
  favorite.className='favorite-button'+(favoriteIds.has(String(p.id))?' is-favorite':'');
  favorite.type='button';
  favorite.textContent=favoriteIds.has(String(p.id))?'♥':'♡';
  favorite.setAttribute('aria-label',t(favoriteIds.has(String(p.id))?'removeFavorite':'addFavorite')+' '+productLabel(p));
  favorite.onclick=event=>{event.stopPropagation();toggleFavorite(p.id);};
  art.append(favorite);
  art.classList.toggle('product-unavailable',!p.available);
  const title=document.createElement('h3');
  title.textContent=productLabel(p);
  title.className='product-name-link';
  title.tabIndex=0;
  title.setAttribute('role','button');
  title.setAttribute('aria-label',t('viewFull',{name:productLabel(p)}));
  title.onclick=()=>showItemDetail(p);
  title.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();showItemDetail(p);}};
  const unit=document.createElement('small');
  unit.textContent=(window.EMI18n?.lang==='hi'?p.name:(p.hindi||p.name))+' · '+p.unit;
  const row=document.createElement('div');
  row.className='row';
  const price=document.createElement('span');
  price.className='price';
  const tier=quote(p);
  price.textContent=rupees(tier.unitPrice);
  if(tier.enabled){
    const badge=document.createElement('small');badge.className='mandi-tag'+(tier.active?' mandi-active':'');
    badge.textContent=tier.active?'🏷 MANDI':'🏷 Mandi from '+tier.minimumQuantity+' '+p.unit;
    const hint=document.createElement('small');hint.className='mandi-hint';
    hint.textContent=tier.active?rupees(tier.retailPrice)+' → '+rupees(tier.unitPrice):
       mandiLabel(tier)+' · '+rupees(Number(p.mandi.unitPrice))+'/'+p.unit;
    price.append(badge,hint);
  }
  const market=compareAt(p);
  const strike=market??(tier.active?tier.retailPrice:null);
  if(strike){
    const compare=document.createElement('del');compare.className='compare-price';
    compare.textContent=(market!==null?(window.EMI18n?.lang==='hi'?'बाज़ार भाव ':'Market price '):'')+rupees(strike);
    const saving=document.createElement('small');saving.className='product-savings';
    saving.textContent=(market!==null
      ?(window.EMI18n?.lang==='hi'?'बाज़ार के मुकाबले बचत ':'Save vs market ')
      :(window.EMI18n?.lang==='hi'?'मंडी बचत ':'Mandi saving '))+rupees(strike-Number(tier.unitPrice));
    price.append(compare,saving);
  }
  const step=document.createElement('span');
  step.className='step';
  if(!p.available){
    step.textContent=t('soldOut');
  }else if(!cart[p.id]){
    const add=document.createElement('button');
    add.type='button';
    add.textContent='+';
    add.setAttribute('aria-label',t('add')+' '+productLabel(p));
    add.onclick=()=>change(p.id,1);
    step.append(add);
  }else{
    for(const [label,delta] of [['−',-1],['+',1]]){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      button.setAttribute('aria-label',t(delta>0?'add':'removeOne')+' '+productLabel(p));
      button.onclick=()=>change(p.id,delta);
      button.disabled=delta>0&&cart[p.id]>=99;
      if(delta>0)step.append(String(cart[p.id]));
      step.append(button);
    }
  }
  row.append(price,step);
  card.append(art,title,unit,row);
  card.onclick=event=>{if(!event.target.closest('button')&&!event.target.closest('[role="button"]'))showItemDetail(p);};
  return card;
}
window.EasyMandiCatalog=Object.freeze({
  ready:()=>!!data,
  getProduct:id=>data?.products.find(p=>String(p.id)===String(id))||null,
  createCard:createProductCard,
  // Direct entry point used by navigation; the current catalog is painted now.
  refresh:()=>{if(data)render();return load(true);},
  setPreviousIds:ids=>{
    previouslyBoughtIds=new Set((Array.isArray(ids)?ids:[]).map(String));
    if(data)render();
  }
});
function normalizedProductSearch(value){
  return String(value??'').normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,' ');
}
function productSearchScore(p, input){
  const q=normalizedProductSearch(input);if(!q)return 0;
  const compact=s=>s.replace(/[\s_-]+/g,'');
  const cq=compact(q);
  const names=[p.name,p.hindi].filter(Boolean).map(normalizedProductSearch);
  const aliases=(Array.isArray(p.searchKeywords)?p.searchKeywords:[]).filter(w=>typeof w==='string').map(normalizedProductSearch);
  const exact=w=>w===q||compact(w)===cq;
  const prefix=w=>w.startsWith(q)||compact(w).startsWith(cq);
  const has=w=>w.includes(q)||compact(w).includes(cq);
  if(names.some(exact))return 0;
  if(aliases.some(exact))return 1;
  if(names.some(prefix))return 2;
  if(aliases.some(prefix))return 3;
  if(names.some(has))return 4;
  if(aliases.some(has))return 5;
  if(has(normalizedProductSearch(p.category)))return 6;
  return null;
}
function render(){
  if(!data)return;
  const valid=new Set(data.products.filter(p=>p.available).map(p=>p.id));
  Object.keys(cart).forEach(id=>{
    if(!valid.has(id))delete cart[id]
  });
  save();
  const categoryOffset=el('filters').scrollTop||0;
  el('filters').innerHTML='';
  data.categories.forEach(c=>{
    let b=document.createElement('button');
    const name=document.createElement('span');
    name.textContent=c==='All'?t('all'):c;
    const pictureUrl=data.categoryImages?.[c];
    if(typeof pictureUrl==='string'&&/^https:\/\/[^\s]+$/i.test(pictureUrl)){
      const picture=document.createElement('img');
      picture.className='category-photo';picture.alt='';
      picture.loading='lazy';picture.src=pictureUrl;
      picture.onerror=()=>picture.remove();
      b.append(picture);
    }
    b.append(name);
    b.className=c===category?'active':'';
    b.onclick=()=>{
      category=c;
      render()
    };
    el('filters').append(b)
  });
  el('filters').scrollTop=categoryOffset;
  const q=normalizedProductSearch(el('search').value);
  let list=data.products.filter(p=>(category==='All'||p.category===category)&&(!favoritesOnly||favoriteIds.has(String(p.id)))&&productSearchScore(p,q)!==null);
  if(q)list.sort((a,b)=>productSearchScore(a,q)-productSearchScore(b,q));
  if(category==='All'&&!q&&popularIds.length){
    const ranks=new Map(popularIds.map((id,index)=>[id,index]));
    list=[...list].sort((a,b)=>(ranks.get(String(a.id))??999)-(ranks.get(String(b.id))??999));
  }
  el('count').textContent=t('productsCount',{count:list.length});
  const favoritesButton=el('favoritesFilter');
  if(favoritesButton){
    favoritesButton.textContent=favoritesOnly?t('showAllProducts'):t('showFavorites');
    favoritesButton.setAttribute('aria-pressed',String(favoritesOnly));
  }
  const container=el('products');
  const laneKey=JSON.stringify([category,list.map(p=>String(p.id))]);
  const keepPosition=container.dataset.laneKey===laneKey;
  const oldOffsets=Array.from(container.children).map(lane=>lane.scrollTop||0);
  container.dataset.laneKey=laneKey;
  container.replaceChildren();
  if(!list.length){
    const empty=document.createElement('p');
    empty.className='catalog-empty';
    empty.textContent=q?'No matching products / कोई मिलान नहीं मिला। Try another name or spelling.':t('noProducts');
    container.append(empty);
  }else{
    const lanes=Array.from({length:3},(_,index)=>{
      const lane=document.createElement('div');
      lane.className='product-scroll-column';
      lane.tabIndex=0;
      lane.setAttribute('role','region');
      lane.setAttribute('aria-label', (window.EMI18n?.lang==='hi'?'उत्पाद कॉलम ':'Product column ')+(index+1));
      container.append(lane);
      return lane;
    });
    list.forEach((p,index)=>lanes[index%3].append(createProductCard(p)));
    if(keepPosition)lanes.forEach((lane,index)=>{lane.scrollTop=oldOffsets[index]||0;});
  }
  el('basketButton').textContent=t('basket')+' · '+Object.values(cart).reduce((a,b)=>a+b,0);
  deliveryProgress();
  window.dispatchEvent(new Event('easy-mandi-catalog-rendered'));
}
function renderBasket(){
  const chosen=data.products.filter(p=>p.available&&cart[p.id]);
  el('items').innerHTML='';
  for(const p of chosen){
    const row=document.createElement('div');
    row.className='basket-line';
    const name=document.createElement('button');
    name.type='button';
    name.className='basket-name';
    name.textContent=p.emoji+' '+productLabel(p)+' · '+p.unit+' · '+t('viewDetails');
    name.setAttribute('aria-label',t('viewFull',{name:productLabel(p)}));
    name.onclick=()=>showItemDetail(p);
    const count=document.createElement('span');
    count.className='basket-quantity';
    const minus=document.createElement('button');
    minus.type='button';minus.textContent='−';
    minus.setAttribute('aria-label',t('removeOne')+' '+productLabel(p));
    minus.onclick=()=>change(p.id,-1);
    const number=document.createElement('strong');number.textContent=String(cart[p.id]);
    const plus=document.createElement('button');
    plus.type='button';plus.textContent='+';
    plus.setAttribute('aria-label',t('add')+' '+productLabel(p));
    plus.disabled=cart[p.id]>=99;
    plus.onclick=()=>change(p.id,1);
    count.append(minus,number,plus);
    const price=document.createElement('strong');
    const tier=quote(p);
    price.textContent=rupees(tier.lineTotal);
    if(tier.enabled){const badge=document.createElement('small');badge.className='mandi-tag'+(tier.active?' mandi-active':'');
      badge.textContent=mandiLabel(tier)+(tier.active?' · Save '+rupees(tier.savings):'');price.append(badge);}
    const remove=document.createElement('button');
    remove.type='button';
    remove.className='btn ghost';
    remove.textContent=t('remove');
    remove.setAttribute('aria-label',t('removeFromBasket',{name:productLabel(p)}));
    remove.onclick=()=>change(p.id,-cart[p.id]);
    row.append(name,count,price,remove);
    el('items').append(row)
  }if(!chosen.length)el('items').textContent=t('emptyBasket');
  const totalsValue=totals();
  const savings=chosen.reduce((s,p)=>s+quote(p).savings,0);
  const marketSavings=chosen.reduce((sum,p)=>sum+marketSaved(p,cart[p.id]),0);
  el('totals').innerHTML=(marketSavings?'<div class="total market-savings">'+(window.EMI18n?.lang==='hi'?'बाज़ार भाव से कुल बचत':'Total saving vs market price')+' <span>'+rupees(marketSavings)+'</span></div>':'')+(savings?'<div class="total mandi-savings">'+(window.EMI18n?.lang==='hi'?'अतिरिक्त मंडी छूट (ऊपर शामिल)':'Mandi discount (included above)')+' <span>'+rupees(savings)+'</span></div>':'')+'<div class="total">'+t('subtotal')+' <span>'+money(totalsValue.subtotal)+'</span></div><div class="total">'+t('delivery')+' <span>'+(totalsValue.fee?money(totalsValue.fee):t('free'))+'</span></div><div class="total"><strong>'+t('estimatedTotal')+'</strong><strong>'+money(totalsValue.total)+'</strong></div>';
  el('deliveryNote').textContent=t('deliveryNote',{free:money(data.store.freeDeliveryAbove),minimum:money(data.store.minimumOrder)});
  el('countryCode').textContent=data.checkout?.countryCode||'+91';
  el('addressExample').textContent=data.checkout?.addressExample||'House 12, Lanka, Varanasi, Uttar Pradesh 221005';
  el('deliveryCity').textContent=(data.store.city||'Varanasi')+', '+(data.checkout?.state||'Uttar Pradesh');
  el('mobile').placeholder=data.checkout?.mobileExample||'9876543210';
  el('pin').placeholder=data.checkout?.pinExample||'221005';
  const signedIn=!!window.CustomerAccount?.authenticated;
  el('checkoutLoginGate').hidden=!chosen.length||signedIn;
  el('orderForm').hidden=!chosen.length||!signedIn;
  const open=window.EasyMandiDeliveryWindow?.isOpen()??true;
  const hours=el('checkoutHoursStatus');if(hours)hours.textContent=open?'':window.EasyMandiDeliveryWindow.closedText();
  el('send').disabled=!chosen.length||!signedIn||!open
}
let deliveryLocation=null, detailProductId=null;
function showItemDetail(product){
  detailProductId=product.id;
  renderItemDetail();
  el('itemDetail').showModal()
}
function renderItemDetail(){
  const p=data?.products.find(item=>item.id===detailProductId),quantity=cart[detailProductId]||0;
  if(!p){
    if(el('itemDetail').open)el('itemDetail').close();
    detailProductId=null;
    return
  }el('detailTitle').textContent=productLabel(p);
  showArtwork(el('detailArt'),p);
  el('detailHindi').textContent=window.EMI18n?.lang==='hi'?p.name:(p.hindi||'');
  const tier=quote(p);
  el('detailPrice').textContent=rupees(tier.unitPrice)+' / '+p.unit+(tier.enabled?' · '+mandiLabel(tier)+' · Mandi '+rupees(p.mandi.unitPrice):'');
  el('detailDescription').textContent=p.description||'';
  el('detailQuantity').textContent=quantity;
  el('detailTotal').textContent=t('itemTotal',{amount:rupees(tier.lineTotal)})
    +(compareAt(p)!==null?(window.EMI18n?.lang==='hi'?' · बाज़ार से बचत ':' · Save vs market ')+rupees(marketSaved(p,quantity)):'')
    +(tier.active?(window.EMI18n?.lang==='hi'?' · मंडी छूट ':' · Mandi discount ')+rupees(tier.savings):'');
  el('detailMinus').setAttribute('aria-label',t('removeOne')+' '+productLabel(p));
  el('detailPlus').setAttribute('aria-label',t('add')+' '+productLabel(p));
  el('detailMinus').disabled=quantity<=0;
  el('detailPlus').disabled=!p.available||quantity>=99
}
el('detailMinus').onclick=()=>{
  if(detailProductId&&cart[detailProductId]){
    change(detailProductId,-1);
    renderItemDetail()
  }
};
el('detailPlus').onclick=()=>{
  if(detailProductId){
    change(detailProductId,1);
    renderItemDetail()
  }
};
el('detailClose').onclick=()=>el('itemDetail').close();
el('itemDetail').onclose=()=>{
  detailProductId=null
};
el('shareLocation').onclick=()=>{
  if(!navigator.geolocation){
    showLocationStatus('unavailable');
    return
  }showLocationStatus('finding');
  navigator.geolocation.getCurrentPosition(p=>{
    deliveryLocation={
      locationLat:p.coords.latitude,locationLng:p.coords.longitude
    };
    showLocationStatus('attached')
  },()=>{
    showLocationStatus('denied')
  },{
    enableHighAccuracy:true,timeout:15000,maximumAge:0
  })
};
el('basketButton').onclick=()=>{
  if(!data)return;
  el('orderConfirmation').replaceChildren();
  confirmationLanguageRefresh=null;
  el('orderError').textContent='';
  renderBasket();
  el('basket').showModal()
};
el('close').onclick=()=>el('basket').close();
el('basketCloseTop').onclick=()=>el('basket').close();
el('checkoutSignIn').onclick=()=>window.CustomerAccount?.openSignIn();
window.addEventListener('customer-account-changed',()=>{
  if(data&&el('basket').open)renderBasket();
});
window.addEventListener('customer-account-ready',()=>{
  if(data&&el('basket').open)renderBasket();
});
el('refresh').onclick=()=>load(false);
// Market is an in-page shortcut. Intercept its fallback URL so the root
// storefront's <base href="/web/"> never triggers an unwanted reload.
el('marketButton')?.addEventListener('click',event=>{
  const target=el('shopCatalog');
  if(!target)return;
  event.preventDefault();
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  target.scrollIntoView({behavior:reduced?'auto':'smooth',block:'start'});
  if(window.history?.replaceState){
    window.history.replaceState(window.history.state,'',
      location.pathname+location.search+'#shopCatalog');
  }
});
el('search').oninput=render;
el('favoritesFilter')?.addEventListener('click',()=>{favoritesOnly=!favoritesOnly;render();});
el('closeAbout')?.addEventListener('click',()=>el('aboutDialog')?.close());
el('clearSearch')?.addEventListener('click',()=>{el('search').value='';render();el('search').focus();});
el('mobile').oninput=()=>el('mobile').setCustomValidity('');
el('pin').oninput=()=>el('pin').setCustomValidity('');
el('orderForm').onsubmit=async e=>{
  e.preventDefault();
  if(window.EasyMandiDeliveryWindow&&!window.EasyMandiDeliveryWindow.isOpen()){
    el('orderError').textContent=window.EasyMandiDeliveryWindow.closedText();renderBasket();return;
  }
  if(!window.CustomerAccount?.authenticated){
    el('orderError').textContent=t('checkoutLoginRequired');
    renderBasket();
    window.CustomerAccount?.openSignIn();
    return;
  }
  const orderTotals=totals();
  if(orderTotals.subtotal<data.store.minimumOrder){
    alert(t('minimumError',{minimum:money(data.store.minimumOrder),difference:money(data.store.minimumOrder-orderTotals.subtotal)}));
    return
  }const form=new FormData(e.target);
  const phone=String(form.get('phone')||'').trim(),pin=String(form.get('pin')||'').trim(),mobileRule=new RegExp(data.checkout?.mobilePattern||'^[6-9][0-9]{9}$'),pinRule=new RegExp(data.checkout?.pinPattern||'^[1-9][0-9]{5}$');
  if(!mobileRule.test(phone)){
    el('mobile').setCustomValidity(t('mobileError'));
    el('mobile').reportValidity();
    return
  }if(pin!==''&&!pinRule.test(pin)){
    el('pin').setCustomValidity(t('pinError'));
    el('pin').reportValidity();
    return
  }const house=String(form.get('house')||'').trim(),locality=String(form.get('locality')||'').trim(),landmark=String(form.get('landmark')||'').trim();
  if(!window.EasyMandiLocalities?.valid(locality)){
    alert('Please choose a served Varanasi locality from the list. / कृपया उपलब्ध क्षेत्र चुनें।');
    el('locality').focus();return;
  }
  if(house.length<2||locality.length<2||!/[A-Za-z0-9\u0900-\u097F]/.test(house)||!/[A-Za-z0-9\u0900-\u097F]/.test(locality)){
    alert(t('addressError'));
    return
  }const chosen=data.products.filter(p=>p.available&&cart[p.id]).map(p=>({
    id:p.id,quantity:cart[p.id]
  }));
  if(!chosen.length)return;
  const button=el('send');
  button.disabled=true;
  button.textContent=t('placingOrder');
  el('orderError').textContent='';
  try{
    if(el('saveCheckoutAddress')?.checked&&window.EasyMandiCustomerData?.saveCheckoutAddress){
      try{
        await window.EasyMandiCustomerData.saveCheckoutAddress({
          name:String(form.get('name')||''),phone,house,locality,landmark,pin
        });
      }catch(_){ /* Saving an address never blocks a successfully validated order. */ }
    }
    let key=sessionStorage.getItem('easy-mandi-pending-order');
    if(!key){
      key=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
      sessionStorage.setItem('easy-mandi-pending-order',key)
    }const result=await window.CustomerAccount.request('order-create',{
      method:'POST',authorized:true,payload:{
        requestKey:key,source:'web',customerNote:String(form.get('customerNote')||'').trim(),paymentMethod:String(form.get('paymentMethod')||'cod'),name:String(form.get('name')||'').trim(),mobile:phone,house,locality,landmark,pin,...deliveryLocation,items:chosen
      }
    });
    window.dispatchEvent(new CustomEvent('customer-order-placed',{detail:{
      orderId:result.orderId,
      items:chosen.map(line=>{
        const product=data.products.find(p=>String(p.id)===String(line.id));
        return {product_id:String(line.id),name:product?.name||'',unit:product?.unit||'',quantity:line.quantity};
      })
    }}));
    // Use the confirmed server discount, never a guess from the local catalog.
    await window.EasyMandiSavings?.flash({mandiSavings:Number(result.savings||0),marketSavings:Number(result.marketSavings||0)},el('basket'));
    const paymentMethod=String(form.get('paymentMethod')||'cod');
    deliveryLocation=null;
    showLocationStatus('hint');
    const address=[house,locality,...(landmark?['Near '+landmark]:[]),(data.store.city||'Varanasi')+', '+(data.checkout?.state||'Uttar Pradesh')+(pin?' - '+pin:'')].join(', ');
    const lines=data.products.filter(p=>cart[p.id]).map(p=>'• '+p.name+' ('+p.unit+') × '+cart[p.id]).join('\n');
    const message=t('welcomeWhatsapp',{id:result.orderId})+'\n\n'+lines+'\n\nName: '+form.get('name')+'\nMobile: +91 '+phone+'\nAddress: '+address+'\n\nPlease confirm availability and delivery time.';
    const orderPlacedAt=result.createdAt||result.created_at||new Date().toISOString();
    const box=el('orderConfirmation');
    box.replaceChildren();
    const title=document.createElement('h3');
    title.textContent=t('orderPlaced',{id:result.orderId});
    const note=document.createElement('p');
    note.textContent=t('savedTotal',{total:money(result.total),method:t(paymentMethod==='upi'?'upiSelected':'codSelected')});
    box.append(title,note);
    if(window.EasyMandiDeliveryWindow)box.append(window.EasyMandiDeliveryWindow.notice({created_at:orderPlacedAt,confirmed_at:result.confirmed_at,delivery_target_at:result.delivery_target_at},'delivery-time-notice'));
    const savedSavings=Number(result.savings||0);
    const savedMarketSavings=Number(result.marketSavings||0);
    const savingsNote=document.createElement('p');savingsNote.className='order-confirmation-savings';
    const updateSavingsNote=()=>{
      savingsNote.replaceChildren();
      if(Number.isFinite(savedMarketSavings)&&savedMarketSavings>0){
        const marketLine=document.createElement('strong');
        marketLine.textContent=(window.EMI18n?.lang==='hi'?'बाज़ार भाव के मुकाबले कुल बचत: ':'Total saved vs market price: ')+rupees(savedMarketSavings);
        savingsNote.append(marketLine);
      }
      if(Number.isFinite(savedSavings)&&savedSavings>0){
        if(savingsNote.childNodes.length)savingsNote.append(document.createElement('br'));
        const mandiLine=document.createElement('span');
        mandiLine.textContent=(window.EMI18n?.lang==='hi'?'मंडी मात्रा छूट (कुल बचत में शामिल): ':'Mandi quantity discount (included above): ')+rupees(savedSavings);
        savingsNote.append(mandiLine);
      }
    };
    updateSavingsNote();
    if(savingsNote.childNodes.length)box.append(savingsNote);
    const acknowledgement=document.createElement('p');
    acknowledgement.className='note';
    acknowledgement.textContent=paymentMethod==='cod'
      ?(window.EMI18n?.lang==='hi'?'आपका COD ऑर्डर दर्ज हो गया है। डिलीवरी और उपलब्धता की पुष्टि अभी बाकी है।':'Your COD order was saved. Availability and delivery time are pending seller confirmation.')
      :(window.EMI18n?.lang==='hi'?'ऑर्डर दर्ज हो गया है। भुगतान रसीद सत्यापन के बाद ही भुगतान की पुष्टि होगी।':'Order saved. Your payment is confirmed only after receipt verification.');
    box.append(acknowledgement);
    if(paymentMethod==='upi'){
      const payWrap=document.createElement('section');
      payWrap.className='payment-panel';
      const payTitle=document.createElement('h4');payTitle.textContent=t('upiPayment');
      const payInfo=document.createElement('p');
      payInfo.textContent=t('paymentLoading');
      const qrHolder=document.createElement('div');qrHolder.className='payment-qr';
      payWrap.append(payTitle,payInfo,qrHolder);
      // Match the Flutter app: obtain the UPI payee and QR from the payment API.
      (async()=>{
        try{
          const response=await AppHttp.fetch('https://cserver.learnwithchampak.live/easymandi/api/payment.php',{
            method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},
            body:JSON.stringify({operation:'status',orderId:result.orderId,requestKey:key})
          });
          const payment=await response.json();
          if(!response.ok)throw Error(payment.error||t('paymentLoadError'));
          const uri=String(payment.upiUri||'');
          if(!uri.startsWith('upi://pay?'))throw Error(t('paymentLoadError'));
          payInfo.textContent=t('payInfo',{total:money(result.total),name:String(payment.payeeName||''),upi:String(payment.upiId||'')});
          if(typeof window.QRCode==='function')new window.QRCode(qrHolder,{text:uri,width:208,height:208,
            colorDark:'#123c30',colorLight:'#ffffff',correctLevel:window.QRCode.CorrectLevel.M});
          else qrHolder.textContent=String(payment.upiId||'');
        }catch(error){payInfo.textContent=error.message||t('paymentLoadError');}
      })();
      const ref=document.createElement('input');ref.placeholder=t('upiReference');ref.maxLength=80;
      const receipt=document.createElement('input');receipt.type='file';receipt.accept='image/jpeg,image/png,image/webp';
      const receiptStatus=document.createElement('p');receiptStatus.className='note';receiptStatus.textContent=t('receiptHint');
      const submitReceipt=document.createElement('button');submitReceipt.type='button';submitReceipt.className='btn secondary';submitReceipt.textContent=t('submitReceipt');
      submitReceipt.onclick=async()=>{
        const file=receipt.files?.[0];
        if(!file){receiptStatus.textContent=t('chooseReceipt');return;}
        if(file.size>1048576){receiptStatus.textContent=t('receiptSize');return;}
        if(!['image/jpeg','image/png','image/webp'].includes(file.type)){receiptStatus.textContent=t('receiptType');return;}
        submitReceipt.disabled=true;receiptStatus.textContent=t('uploadingReceipt');
        try{
          const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=reject;reader.readAsDataURL(file);});
          const pr=await AppHttp.fetch('https://cserver.learnwithchampak.live/easymandi/api/payment.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({operation:'submit',orderId:result.orderId,requestKey:key,upiReference:ref.value.trim(),receiptMime:file.type,receiptBase64:base64})});
          const pd=await pr.json();
          if(!pr.ok)throw Error(pd.error||'Could not submit receipt.');
          receiptStatus.textContent=t('receiptSubmitted');
          submitReceipt.textContent=t('receiptSubmittedButton');
          sessionStorage.removeItem('easy-mandi-pending-order');
        }catch(error){receiptStatus.textContent=error.message||'Could not submit receipt.';submitReceipt.disabled=false;}
      };
      payWrap.append(ref,receipt,submitReceipt,receiptStatus);
      box.append(payWrap);
    }else{
      sessionStorage.removeItem('easy-mandi-pending-order');
    }
    const link=document.createElement('a');
    link.className='btn';
    let supportNumber=String(data.store.supportPhone||'').replace(/[^0-9]/g,'');
    if(supportNumber.length===10)supportNumber='91'+supportNumber;
    link.href='https://wa.me/'+supportNumber+'?text='+encodeURIComponent(message);
    link.target='_blank';
    link.rel='noopener noreferrer';
    link.textContent=t('sendWhatsapp');
    box.append(link);
    confirmationLanguageRefresh=()=>{
      title.textContent=t('orderPlaced',{id:result.orderId});
      note.textContent=t('savedTotal',{total:money(result.total),method:t(paymentMethod==='upi'?'upiSelected':'codSelected')});
      acknowledgement.textContent=paymentMethod==='cod'
        ?(window.EMI18n?.lang==='hi'?'आपका COD ऑर्डर दर्ज हो गया है। डिलीवरी की पुष्टि अभी बाकी है।':'Your COD order was saved. Delivery confirmation is pending.')
        :(window.EMI18n?.lang==='hi'?'रसीद सत्यापन के बाद भुगतान की पुष्टि होगी।':'Payment confirmation follows receipt verification.');
      link.textContent=t('sendWhatsapp');
      const target=box.querySelector('.delivery-time-notice');
      if(target&&window.EasyMandiDeliveryWindow)target.textContent=window.EasyMandiDeliveryWindow.message({created_at:orderPlacedAt,confirmed_at:result.confirmed_at,delivery_target_at:result.delivery_target_at},window.EMI18n?.lang);
      updateSavingsNote();
      const panel=box.querySelector('.payment-panel');
      if(panel){
        panel.querySelector('h4').textContent=t('upiPayment');
        // Dynamic UPI payee information comes from the authenticated payment status API.
        panel.querySelector('input').placeholder=t('upiReference');
      }
    };
    e.target.hidden=true;
    for(const id of Object.keys(cart))delete cart[id];
    save();
    render()
  }catch(error){
    if(error.statusCode===409&&error.message?.startsWith('Order request already used')){
      sessionStorage.removeItem('easy-mandi-pending-order');
    }
    el('orderError').textContent=error.message||t('orderFailure');
    if(error.statusCode===401)renderBasket();
  }finally{
    button.disabled=false;
    button.textContent=t('placeOrder')
  }
};
// Navigation invokes EasyMandiCatalog.refresh directly; avoid duplicate network requests.
window.addEventListener('languagechange',()=>{
  if(data){render();if(el('basket').open)renderBasket();if(el('itemDetail').open)renderItemDetail();}
  showLocationStatus(el('locationStatus').dataset.locationState||'hint');
  if(confirmationLanguageRefresh)confirmationLanguageRefresh();
});


setInterval(()=>{if(!document.hidden){load(true);if(el('basket').open)renderBasket();}},120000);
loadPopularity();
load();
