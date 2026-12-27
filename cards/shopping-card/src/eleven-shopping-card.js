(() => {
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Store order is independent of the order in which the provider supplies rows.
const departments = [
  ['produce','Groente & fruit','Fruit & vegetables', 'aardappel|aardappelen|aardappels|aardbei|aardbeien|andijvie|ananas|appel|appelen|appels|aubergine|avocado|banaan|bananen|biet|bieten|bleekselderij|bloemkool|bosbessen|bosui|broccoli|champignon|champignons|cherrytomaat|cherrytomaten|citroen|courgette|druiven|frambozen|gember|ijsbergsla|kiwi|knoflook|komkommer|limoen|mandarijn|mandarijnen|mango|meloen|paprika|peer|peren|prei|rode kool|sinaasappel|sinaasappels|sla|sperziebonen|spinazie|spruiten|taugé|tomaat|tomaten|ui|uien|watermeloen|witlof|wortel|wortelen|wortels|apple|apples|banana|bananas|bell pepper|carrot|carrots|cauliflower|cucumber|garlic|grapes|lemon|lettuce|mushrooms|onion|onions|orange|oranges|pear|potatoes|strawberries|tomato|tomatoes|watermelon'],
  ['bakery','Brood & gebak','Bakery', 'bagel|bagels|bolletje|bolletjes|brood|broodje|broodjes|brioche|cake|ciabatta|croissant|croissants|krentenbol|krentenbollen|pistolet|pistolets|roggebrood|stokbrood|taart|volkorenbrood|zuurdesembrood|baguette|bread|bread rolls|sourdough'],
  ['protein','Vlees, vis & vega','Meat, fish & alternatives', 'bacon|biefstuk|garnalen|gehakt|ham|hamburger|hamburgers|kabeljauw|kip|kipfilet|kippenfilet|kippendij|kippendijen|kipdijfilet|makreel|rundergehakt|salami|spek|tempeh|tofu|tonijn|vegetarische burger|vegaburger|vegaburgers|vleesvervanger|worst|worsten|zalm|beef|chicken|cod|ground beef|minced meat|salmon|sausage|sausages|shrimp|tuna|veggie burger'],
  ['dairy','Zuivel & eieren','Dairy & eggs', 'amandelmelk|boter|brie|cheddar|crème fraîche|ei|eieren|feta|geitenkaas|havermelk|kaas|karnemelk|kookroom|kwark|margarine|melk|mozzarella|parmezaan|pudding|roomkaas|slagroom|sojamelk|vla|yoghurt|yogurt|zuivel|butter|cheese|cream|egg|eggs|milk|oat milk|whipping cream'],
  ['pantry','Voorraadkast','Pantry', 'azijn|bakmeel|beschuit|bliktonijn|bloem|bouillon|chips|chocola|chocolade|conserven|couscous|crackers|hagelslag|havermout|honing|jam|ketchup|kikkererwten|koek|koekjes|kokosmelk|koffie|koffiebonen|koffiefilters|koffiemelk|kruiden|linzen|macaroni|mayonaise|meel|muesli|noedels|noten|olie|olijfolie|paneermeel|pasta|pastasaus|peper|pindakaas|pindas|rijst|sambal|saus|snacks|soep|sojasaus|spaghetti|suiker|thee|tomatenpuree|wrap|wraps|zout|canned beans|canned tomatoes|canned tuna|chocolate|coffee|cookies|flour|oats|olive oil|peanut butter|rice|salt|sugar|tea|vinegar'],
  ['drinks','Dranken','Drinks', 'appelsap|bier|cola|frisdrank|ijskoffie|ijsthee|limonade|mineraalwater|sinaasappelsap|spa rood|vruchtensap|water|wijn|apple juice|beer|iced coffee|iced tea|juice|orange juice|sparkling water|soda|wine'],
  ['frozen','Diepvries','Frozen', 'diepvries|diepgevroren|bevroren|ijs|ijsjes|roomijs|sorbetijs|frozen|ice cream'],
  ['care','Verzorging','Personal care', 'deodorant|douchegel|maandverband|shampoo|tampons|tandborstel|tandpasta|conditioner|shower gel|toothbrush|toothpaste'],
  ['household','Huishouden','Household', 'afwasmiddel|aluminiumfolie|bakpapier|keukenpapier|schoonmaakmiddel|toiletpapier|vaatwastabletten|vuilniszak|vuilniszakken|wasmiddel|wc papier|dish soap|laundry detergent|paper towels|toilet paper|trash bags'],
  ['pets','Huisdieren','Pets', 'hondenbrokken|hondenvoer|kattenbakvulling|kattenbrokken|kattenvoer|cat food|cat litter|dog food'],
  ['other','Overig','Other',''],
];
const normalizeProduct = name => String(name ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').match(/[\p{L}\p{N}]+/gu)?.join(' ') || '';
const productAliases = new Map();
let maxAliasWords = 1;
for (const [key,,,aliases] of departments) {
  for (const alias of aliases.split('|').filter(Boolean)) {
    const phrase = normalizeProduct(alias);
    productAliases.set(phrase,key);
    maxAliasWords = Math.max(maxAliasWords,phrase.split(' ').length);
  }
}
// Match compound products before interpreting a word as an ingredient.
for (const phrase of ['tomato ketchup','apple cider vinegar','milk chocolate','cream crackers','melk chocolade','appel cider azijn']) {
  productAliases.set(phrase,'pantry');
  maxAliasWords = Math.max(maxAliasWords,phrase.split(' ').length);
}
const frozenQualifier = /\b(diepvries|diepgevroren|bevroren|frozen)\b/g;
const shelfQualifier = /\b(in blik|uit blik|in pot|uit pot|canned|tinned)\b/;
const foodDepartments = new Set(['produce','bakery','protein','dairy','pantry','drinks','frozen']);
function departmentFor(title) {
  const name = normalizeProduct(title);
  // These names are also brands; keep genuine apples and bread rolls recognizable.
  if (/\bapple (airtag|airpods|iphone|ipad|macbook|watch)\b/.test(name)) return 'other';
  const frozen = name.replace(frozenQualifier,' ');
  const hasFrozenQualifier = frozen!==name;
  const words = frozen.trim().split(/\s+/);
  for (let start=0; start<words.length; start++) {
    for (let size=Math.min(maxAliasWords,words.length-start); size>0; size--) {
      const phrase = words.slice(start,start+size).join(' ');
      if (phrase==='bolletje' && words[start+1] && productAliases.has(words[start+1])) continue;
      const key = productAliases.get(phrase);
      if (key) {
        // A storage qualifier is not a product by itself.
        if (foodDepartments.has(key)) {
          if (hasFrozenQualifier) return 'frozen';
          if (shelfQualifier.test(name)) return 'pantry';
        }
        return key;
      }
    }
  }
  // Products sold in multiple departments only match here when explicitly frozen.
  if (hasFrozenQualifier && /\b(pizza|pizza's|pizzas|patat|frieten|fries|doperwten|peas|groente|vegetables|fruit)\b/.test(frozen)) return 'frozen';
  return 'other';
}
const svg = name => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${({plus:'M12 5v14M5 12h14',done:'m5 12 4 4L19 6',reorder:'M8 6h12M8 12h12M8 18h12M3 6h1M3 12h1M3 18h1',edit:'m16 4 4 4-12 12H4v-4Z',saving:'M20 12a8 8 0 1 1-8-8M12 8v4l3 2',warning:'m12 3 10 18H2ZM12 9v4M12 17h.01',up:'m6 14 6-6 6 6',down:'m6 10 6 6 6-6'})[name]||'M5 12h14'}"/></svg>`;
const styles=`:host{display:block;color:var(--primary-text-color,#202124);font-family:var(--paper-font-body1_-_font-family,inherit)}*{box-sizing:border-box}ha-card{display:block;background:var(--ha-card-background,var(--card-background-color,#fff));border-radius:var(--ha-card-border-radius,12px)}:host{container-type:inline-size}.move-actions{display:flex;flex:none}@container(max-width:340px){.row.reordering{flex-wrap:wrap}.row.reordering .summary{flex-basis:calc(100% - 48px)}.move-actions{flex-basis:100%;justify-content:flex-end}}.content{padding:var(--eleven-card-padding,16px)}@container(min-width:480px){.content{padding:var(--eleven-card-padding,16px)}}header{display:flex;align-items:center;gap:10px;min-height:44px;margin-bottom:12px}h2{margin:0;font-size:16px;font-weight:600;line-height:1.4;flex:1;min-width:0;overflow-wrap:anywhere}button.summary,input,textarea,select{font:inherit;color:inherit}input::placeholder,textarea::placeholder{color:var(--secondary-text-color,#666);opacity:1}button.summary{border:0;border-radius:8px;background:transparent;min-height:44px;min-width:44px;cursor:pointer;padding:8px}button.summary:hover{background:var(--secondary-background-color,#f1f2f4)}button.summary:disabled{opacity:.45;cursor:default}button.summary:focus-visible,input:focus-visible,textarea:focus-visible{outline:2px solid var(--primary-color,#1976d2);outline-offset:1px}svg{width:20px;height:20px;stroke:currentColor;stroke-width:2;fill:none;stroke-linecap:round;stroke-linejoin:round;vertical-align:middle}.add{display:flex;gap:4px;border-bottom:1px solid var(--divider-color,#ddd);margin-bottom:8px}.add input{border:0;background:transparent;min-width:0;flex:1;min-height:44px;font-size:14px}.row{display:flex;align-items:center;min-height:48px;gap:4px;font-size:14px}.check{display:flex;align-items:center;justify-content:center;min-width:44px;min-height:44px}.check input{width:18px;height:18px;accent-color:var(--primary-color,#1976d2);cursor:pointer}.summary{flex:1;min-width:0;text-align:start;overflow-wrap:anywhere;line-height:1.45}.metadata{display:block;font-size:12px;line-height:1.45;color:var(--secondary-text-color,#666);margin-top:3px;white-space:pre-wrap;overflow-wrap:anywhere}.add-job .summary{padding:8px}.add-job .check{color:var(--secondary-text-color,#666)}.add-job .check svg{width:18px;height:18px}.add-job.failed .check{color:var(--error-color,#b71c1c)}.done{color:var(--secondary-text-color,#666);text-decoration:line-through}.feedback{font-size:13px;line-height:1.5;color:var(--error-color,#b71c1c);overflow-wrap:anywhere}.feedback:empty{display:none}.completed{border-top:1px solid var(--divider-color,#ddd);margin-top:12px;padding-top:8px}.section-heading{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.section-heading h3{flex:1;margin:0;font-size:12px;font-weight:600;color:var(--secondary-text-color,#666)}.edit-form{border-top:1px solid var(--divider-color,#ddd);padding-top:16px;margin-top:12px}.edit-form label{display:block;font-size:13px;line-height:1.5;margin-bottom:12px}.edit-form input,.edit-form textarea,.edit-form select{display:block;min-width:0;width:100%;min-height:44px;border:1px solid var(--divider-color,#aaa);border-radius:8px;background:var(--secondary-background-color,#f4f5f7);padding:10px;font-size:16px}.edit-actions,.confirm{display:flex;gap:4px;flex-wrap:wrap}.confirm p{flex-basis:100%}p{font-size:14px;color:var(--secondary-text-color,#666)}
/* Flat list rows; explicit inputs and utility actions own theme depth roles. */
button.summary:hover:disabled{background:transparent}
button.summary:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline-color:var(--accent-color,var(--primary-color,#1976d2))}
.check input{accent-color:var(--accent-color,var(--primary-color,#1976d2))}
.add{align-items:center;gap:8px;border:0;margin-bottom:12px}.add button{flex:none}
.add input{min-width:44px;width:0;padding:8px 12px;font-size:16px;line-height:1.5;background:var(--secondary-background-color,transparent)}
.check{flex:none;margin:0}
.summary{line-height:1.5}.summary[data-edit]{display:grid;grid-template-columns:minmax(0,1fr) 20px;align-items:center;gap:8px}
.row-copy{display:block;min-width:0}.summary-text{display:block}
.edit-hint{display:flex;align-items:center;justify-content:center;color:var(--secondary-text-color,#666)}.edit-hint svg{width:16px;height:16px}
.summary:not(button){padding:8px}
.row [data-delete]{flex:none;margin-inline-start:auto}
.row:has([data-delete]){flex-wrap:wrap}.row:has([data-delete]) .summary{flex-basis:calc(100% - 48px)}
.section-heading h3{font-size:13px}
.department + .department{border-top:1px solid var(--divider-color,#ddd);margin-top:4px;padding-top:6px}
.department h3{margin:0;padding:4px 8px;font-size:13px;font-weight:600;line-height:1.4;color:var(--secondary-text-color,#666)}
.edit-form{padding-top:12px}.edit-form label{margin-bottom:8px}
.edit-actions button,.confirm button{overflow-wrap:anywhere;max-width:100%}
`;
class ShoppingCard extends HTMLElement {
  static getConfigElement(){return document.createElement('eleven-shopping-card-editor');}
  static getStubConfig(hass){return {type:'custom:eleven-shopping-card',entity:Object.keys(hass?.states||{}).find(id=>id.startsWith('todo.'))||''};}
  getCardSize(){const groups=this._config?.group_by_department===true?this.shadowRoot.querySelectorAll('.department').length:0;return Math.max(3,Math.ceil(((this._items?.length||0)*48+groups*36+160)/50));}
  getGridOptions(){return {columns:12,rows:'auto',min_columns:6};}
  constructor() { super(); this.attachShadow({mode:'open'}); this._generation=0; this._items=null; }
  setConfig(c) { if(!/^todo\.[a-z0-9_]+$/.test(c.entity||'')) throw Error('Choose a todo entity'); const changed=this._config?.entity!==c.entity; this._config={...c}; if(changed)this._stop(true); this._render(); this._subscribe(); }
  set hass(h) { const changed=this._hass?.connection!==h.connection,id=this._config?.entity,signature=JSON.stringify([h.states?.[id],h.locale?.language,h.language,h.connected,h.connection?.connected]); this._hass=h; if(changed)this._stop(); if(changed||signature!==this._hassSignature){this._hassSignature=signature;this._render();} this._subscribe(); }
  get hass(){ return this._hass; }
  connectedCallback(){ this._render(); this._subscribe(); }
  disconnectedCallback(){ this._stop(); }
  _stop(clearDraft=false){ this._generation++; stopSubscription(this._unsubscribe); this._unsubscribe=null; this._subscribed=false; this._items=null;this._adds=[];this._addQueue=null;this._pending=false;this._subscriptionError=false;this._error='';if(clearDraft){this._draft='';this._edit=null;this._confirmClear=false;this._reorder=false;} }
  _subscribe(){
    if(!this.isConnected||!this._config||!this._hass?.connection||!this.state||this._subscribed||this._subscriptionError)return;
    this._subscribed=true; const generation=this._generation,connection=this._hass.connection,entity_id=this._config.entity;
    Promise.resolve().then(()=>{
      if(generation!==this._generation)return null;
      return connection.subscribeMessage(update=>{if(generation!==this._generation)return;this._subscriptionError=false;this._items=update.items;this._render();},{type:'todo/item/subscribe',entity_id});
    }).then(unsub=>{if(!unsub)return;if(generation!==this._generation)stopSubscription(unsub);else this._unsubscribe=unsub;}).catch(e=>{if(generation===this._generation){this._subscribed=false;this._subscriptionError=true;this._error=e.message;this._render();}});
  }
  t(n,e){return (this._hass?.locale?.language||this._hass?.language||'en').startsWith('nl')?n:e;}
  get state(){return this._hass?.states?.[this._config?.entity];}
  supports(bit){return !!(Number(this.state?.attributes?.supported_features)&bit);}
  get available(){return !!this.state&&!['unknown','unavailable'].includes(this.state.state);}
  async _mutate(service,data,success){
    if(this._pending||!this.available)return;
    const generation=this._generation,focusKey=this.shadowRoot.activeElement?.dataset.key;this._pending=true;this._error='';this._render();
    try{if(service==='__move')await this._hass.callWS({type:'todo/item/move',entity_id:this._config.entity,...data});else await this._hass.callService('todo',service,data,{entity_id:this._config.entity});if(generation===this._generation)success?.();}
    catch(e){if(generation===this._generation)this._error=e.message||String(e);}
    finally{if(generation===this._generation){this._pending=false;this._render();const restoreKey=this._returnFocusKey||focusKey;this._returnFocusKey=null;if(restoreKey&&(!document.activeElement||document.activeElement===document.body||document.activeElement===this)){const target=[...this.shadowRoot.querySelectorAll('[data-key]')].find(e=>e.dataset.key===restoreKey)||this.shadowRoot.querySelector('[data-key="add"]');target?.focus();}}}
  }
  _add(item,job){
    if(!this.available||!this.supports(1))return;
    const generation=this._generation,hass=this._hass,entity_id=this._config.entity;
    this._adds=this._adds||[];
    if(!job){job={id:(this._addId=(this._addId||0)+1),item};this._adds.push(job);this._draft='';}
    job.error='';job.pending=true;this._render();
    // Serialize writes without locking the input or clearing a newer draft.
    this._addQueue=(this._addQueue||Promise.resolve()).then(async()=>{
      try{await hass.callService('todo','add_item',{item},{entity_id});if(generation===this._generation)this._adds=this._adds.filter(j=>j!==job);}
      catch(e){if(generation===this._generation){job.pending=false;job.error=e.message||String(e);}}
      finally{if(generation===this._generation)this._render();}
    });
  }
  _formatDue(due){const datetime=due.includes('T'),date=new Date(datetime?due:due+'T12:00:00');if(isNaN(date))return due;return new Intl.DateTimeFormat(this._hass?.locale?.language||'en',{dateStyle:'medium',...(datetime?{timeStyle:'short'}:{})}).format(date);}
  _button(key,label,body,disabled='',options={}){return uiButton({variant:['delete','confirm-clear'].includes(key)?'action-danger':body?'action-icon':'action',label,title:label,content:body||esc(label),disabled:!!disabled,attrs:{'data-key':key},...options});}
  _row(i,disabled){
    const editable=this.supports(4),remove=this.supports(2),label=this.t('Bewerk ','Edit ')+i.summary;
    const summary=`<span class="summary-text ${i.status==='completed'?'done':''}">${esc(i.summary)}</span>${i.description?`<span class="metadata description">${esc(i.description)}</span>`:''}${i.due?`<time class="metadata" datetime="${esc(i.due)}">${esc(this._formatDue(i.due))}</time>`:''}`;
    const reorder=this._reorder&&this.supports(8)&&i.status!=='completed'?`<div class="move-actions">${[-1,1].map(direction=>{const list=this._items.filter(i=>i.status!=='completed'),index=list.findIndex(e=>e.uid===i.uid),blocked=direction<0?index===0:index===list.length-1;return this._button(`move-${i.uid}-${direction}`,this.t(direction<0?'Omhoog: ':'Omlaag: ',direction<0?'Move up: ':'Move down: ')+i.summary,svg(direction<0?'up':'down'),disabled||blocked,{attrs:{'data-move':direction,'data-move-uid':i.uid,'data-key':`move-${i.uid}-${direction}`}});}).join('')}</div>`:'';
    return `<div data-row="${esc(i.uid)}" class="row ${reorder?'reordering':''}"><label class="check"><input type="checkbox" data-uid="${esc(i.uid)}" data-key="check-${esc(i.uid)}" aria-label="${esc(i.summary)}" ${i.status==='completed'?'checked':''} ${disabled||!editable?'disabled':''}></label>${editable?`<button type="button" class="summary" data-edit="${esc(i.uid)}" data-key="edit-${esc(i.uid)}" aria-label="${esc(label)}" ${disabled}><span class="row-copy">${summary}</span><span class="edit-hint" aria-hidden="true">${svg('edit')}</span></button>`:`<span class="summary">${summary}</span>`}${!editable&&remove?this._button(`delete-${i.uid}`,this.t('Verwijderen','Delete'),'',disabled,{variant:'action-danger',attrs:{'data-delete':i.uid,'data-key':`delete-${i.uid}`}}):''}${reorder}</div>`;
  }
  _addRow(job){
    const status=job.pending?this.t('Opslaan…','Saving…'):this.t('Niet opgeslagen · ','Not saved · ')+job.error;
    const retry=job.pending?'':this._button(`retry-add-${job.id}`,this.t('Opnieuw proberen: ','Retry: ')+job.item,'',!this.available,{className:'retry-add',text:this.t('Opnieuw','Retry'),content:undefined});
    return `<div class="row add-job${job.pending?'':' failed'}" data-key="add-job-${job.id}"><span class="check" aria-hidden="true">${svg(job.pending?'saving':'warning')}</span><span class="summary"><span class="summary-text">${esc(job.item)}</span><span class="metadata">${esc(status)}</span></span>${retry}</div>`;
  }
  _activeRows(items,disabled){
    const renderRows=list=>list.map(i=>this._row(i,disabled)).join('');
    // Reorder controls operate on provider order, not on the order of the sections.
    if(this._config.group_by_department!==true||(this._reorder&&this.supports(8)))return renderRows(items);
    const groups=new Map();
    for(const item of items){
      const key=departmentFor(item.summary);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(item);
    }
    return departments.map(([key,nl,en])=>groups.has(key)?`<section class="department" data-key="department-${key}" aria-labelledby="department-${key}"><h3 id="department-${key}">${esc(this.t(nl,en))}</h3>${renderRows(groups.get(key))}</section>`:'').join('');
  }
  _editing(disabled){
    if(!this._edit||!this.supports(4))return '';
    const field=(name,label,type='text')=>`<label>${label}<input type="${type}" data-field="${name}" data-key="field-${name}" aria-label="${label}" value="${esc(this._edit[name])}" ${disabled}></label>`;
    const due=(this.supports(16)||this.supports(32))?`${this.supports(16)&&this.supports(32)?`<label>${this.t('Soort deadline','Due type')}<select data-key="due-kind" aria-label="${this.t('Soort deadline','Due type')}" ${disabled}><option value="date" ${this._edit.dueKind==='date'?'selected':''}>${this.t('Datum','Date')}</option><option value="datetime" ${this._edit.dueKind==='datetime'?'selected':''}>${this.t('Datum en tijd','Date and time')}</option></select></label>`:''}${field('dueValue',this._edit.dueKind==='date'?this.t('Datum','Date'):this.t('Datum en tijd','Date and time'),this._edit.dueKind==='date'?'date':'datetime-local')}`:'';
    return `<form class="edit-form"><label>${this.t('Product','Item')}<input data-field="summary" data-key="name" aria-label="${this.t('Product','Item')}" value="${esc(this._edit.summary)}" required ${disabled}></label>${this.supports(64)?`<label>${this.t('Beschrijving','Description')}<textarea data-field="description" data-key="description" aria-label="${this.t('Beschrijving','Description')}" ${disabled}>${esc(this._edit.description)}</textarea></label>`:''}${due}<div class="edit-actions">${this._button('save',this.t('Opslaan','Save'),'',disabled)}${this._button('cancel',this.t('Annuleren','Cancel'),'',disabled)}${this.supports(2)?this._button('delete',this.t('Verwijderen','Delete'),'',disabled):''}</div></form>`;
  }
  _closeEdit(){const uid=this._edit?.uid;if(this._pending)this._returnFocusKey='edit-'+uid;this._edit=null;this._render();[...this.shadowRoot.querySelectorAll('[data-edit]')].find(e=>e.dataset.edit===uid)?.focus();}
  _save(){
    if(!this._edit?.summary.trim()||!this.supports(4)||!this.shadowRoot.querySelector('.edit-form')?.reportValidity())return;
    const e=this._edit,data={item:e.uid,rename:e.summary.trim()};
    if(this.supports(64)&&this._dirty.has('description'))data.description=e.description||'';
    if(this._dirty.has('dueValue')||this._dirty.has('dueKind')){
      if(e.dueKind==='datetime'&&this.supports(32))data.due_datetime=e.dueValue?new Date(e.dueValue).toISOString():null;
      else if(e.dueKind==='date'&&this.supports(16))data.due_date=e.dueValue||null;
    }
    this._mutate('update_item',data,()=>this._closeEdit());
  }
  _openEdit(uid){
    const item=this._items.find(i=>i.uid===uid);this._edit={...item,dueKind:item.due?.includes('T')||(!this.supports(16)&&this.supports(32))?'datetime':'date',dueValue:item.due||''};
    if(this._edit.dueKind==='datetime'&&item.due){const d=new Date(item.due);if(!isNaN(d))this._edit.dueValue=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
    this._dirty=new Set();this._error='';this._render();this.shadowRoot.querySelector('[data-key="name"]')?.focus();
  }
  _updateDOM(markup){
    // Keep focused controls attached: replacing them closes mobile keyboards.
    const template=document.createElement('template');template.innerHTML=markup;
    const identity=n=>n.nodeType===1?`${n.localName}:${n.dataset.key??n.dataset.row??n.getAttribute('class')??''}`:`#${n.nodeType}`;
    const patch=(parent,fresh)=>{
      let cursor=parent.firstChild;
      const incoming=[...fresh.childNodes];
      for(let index=0;index<incoming.length;index++){
        const next=incoming[index];
        // Remove obsolete siblings rather than moving a focused form over them.
        while(cursor&&identity(cursor)!==identity(next)&&!incoming.slice(index).some(n=>identity(n)===identity(cursor))){const obsolete=cursor;cursor=cursor.nextSibling;obsolete.remove();}
        let current=cursor;
        if(!current||identity(current)!==identity(next)){
          current=null;
          for(let candidate=cursor?.nextSibling;candidate;candidate=candidate.nextSibling){if(identity(candidate)===identity(next)){current=candidate;break;}}
          if(current)parent.insertBefore(current,cursor);
          else{current=next.cloneNode(true);parent.insertBefore(current,cursor);cursor=current.nextSibling;continue;}
        }
        if(current.nodeType===1){
          for(const attr of [...current.attributes])if(!next.hasAttribute(attr.name))current.removeAttribute(attr.name);
          for(const attr of next.attributes)if(current.getAttribute(attr.name)!==attr.value)current.setAttribute(attr.name,attr.value);
          if(current.localName==='input'){
            if(current.value!==next.value)current.value=next.value;
            current.checked=next.checked;
          }else if(current.localName==='textarea'){
            if(current.value!==next.value)current.value=next.value;
          }else patch(current,next);
        }else if(current.nodeValue!==next.nodeValue)current.nodeValue=next.nodeValue;
        cursor=current.nextSibling;
      }
      while(cursor){const next=cursor.nextSibling;cursor.remove();cursor=next;}
    };
    patch(this.shadowRoot,template.content);
  }
  _render(){
    if(!this._config)return;
    const root=this.shadowRoot,active=root.activeElement,key=active?.dataset.key,start=active?.selectionStart,end=active?.selectionEnd;
    const disabled=this._pending||!this.available?'disabled':'';
    const activeItems=(this._items||[]).filter(i=>i.status!=='completed'),completed=(this._items||[]).filter(i=>i.status==='completed');
    const rows=this._activeRows(activeItems,disabled);
    const clear=this._confirmClear?`<div class="confirm"><p>${this.t('Afgevinkte producten definitief wissen?','Permanently delete completed items?')}</p>${this._button('confirm-clear',this.t('Definitief wissen','Delete permanently'),'',disabled)}${this._button('cancel-clear',this.t('Annuleren','Cancel'),'',disabled)}</div>`:'';
    this._updateDOM(`<style>${styles}${uiActionButtonStyles()}${cardThemeStyles({wells:'.add input,.edit-form input,.edit-form textarea,.edit-form select',})}</style><ha-card><div class="content"><header><h2>${esc(this._config.title??this.state?.attributes?.friendly_name??this.t('Boodschappen','Shopping'))}</h2>${this.supports(8)?this._button('reorder',this._reorder?this.t('Klaar met volgorde','Finish reordering'):this.t('Volgorde wijzigen','Reorder items'),svg(this._reorder?'done':'reorder'),disabled):''}</header>${this.supports(1)?`<form class="add"><input data-key="add" aria-label="${this.t('Nieuw product','New item')}" placeholder="${this.t('Product toevoegen…','Add an item…')}" value="${esc(this._draft)}" ${disabled}>${this._button('add-submit',this.t('Toevoegen','Add'),svg('plus'),disabled,{type:'submit'})}</form>`:''}${`<div class="add-jobs" aria-live="polite" aria-relevant="additions text">${(this._adds||[]).map(j=>this._addRow(j)).join('')}</div>`}${!this.available?`<p>${this.t('Lijst niet beschikbaar','List unavailable')}</p>`:this._items===null&&!this._subscriptionError?`<p>${this.t('Laden…','Loading…')}</p>`:''}${rows}${this._items&&!activeItems.length&&!this._adds?.length?`<p>${this.t('Alles afgevinkt.','All done.')}</p>`:''}${completed.length?`<section class="completed"><div class="section-heading"><h3>${this.t('Afgevinkt','Completed')} · ${completed.length}</h3>${this.supports(2)?this._button('clear',this.t('Afgevinkt wissen','Clear completed'),'',disabled):''}</div>${completed.map(i=>this._row(i,disabled)).join('')}</section>`:''}${clear}${this._editing(disabled)}<div class="feedback" role="status">${esc(this._error||'')}</div>${this._subscriptionError?this._button('retry',this.t('Opnieuw proberen','Retry')):''}</div></ha-card>`);
    const input=root.querySelector('[data-key="add"]');if(input)input.oninput=()=>this._draft=input.value;
    const addForm=root.querySelector('.add');if(addForm)addForm.onsubmit=e=>{e.preventDefault();const item=this._draft?.trim();if(item&&this.supports(1)){this._add(item);input?.focus();}};
    root.querySelectorAll('[data-uid]').forEach(c=>c.onchange=()=>{const i=this._items.find(i=>i.uid===c.dataset.uid);c.checked=i.status==='completed';if(this.supports(4))this._mutate('update_item',{item:i.uid,status:i.status==='completed'?'needs_action':'completed'});});
    root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>this._openEdit(b.dataset.edit));
    root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{if(this.supports(2))this._mutate('remove_item',{item:[b.dataset.delete]});});
    root.querySelectorAll('[data-field]').forEach(el=>el.oninput=()=>{this._edit[el.dataset.field]=el.value;this._dirty.add(el.dataset.field);});
    const dueKind=root.querySelector('[data-key="due-kind"]');if(dueKind)dueKind.onchange=()=>{this._edit.dueKind=dueKind.value;this._edit.dueValue='';this._dirty.add('dueKind');this._render();};
    const editForm=root.querySelector('.edit-form');if(editForm)editForm.onsubmit=e=>{e.preventDefault();this._save();};
    if(editForm)editForm.onkeydown=e=>{if(e.key==='Escape'&&!this._pending){e.preventDefault();this._closeEdit();}};
    const on=(key,fn)=>{const b=[...root.querySelectorAll('[data-key]')].find(e=>e.dataset.key===key);if(b)b.onclick=fn;};
    root.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{
      if(!this.supports(8))return;const list=(this._items||[]).filter(i=>i.status!=='completed'),index=list.findIndex(i=>i.uid===b.dataset.moveUid),target=index+Number(b.dataset.move);
      if(index<0||target<0||target>=list.length)return;const [item]=list.splice(index,1);list.splice(target,0,item);const previous=list[target-1];
      this._mutate('__move',{uid:item.uid,...(previous?{previous_uid:previous.uid}:{})});
    });
    for(const job of this._adds||[])if(!job.pending)on('retry-add-'+job.id,()=>{this._add(job.item,job);input?.focus();});
    on('retry',()=>{this._stop();this._render();this._subscribe();});
    on('reorder',()=>{this._reorder=!this._reorder;this._render();});
    on('save',()=>this._save());on('cancel',()=>this._closeEdit());
    on('delete',()=>{if(this.supports(2))this._mutate('remove_item',{item:[this._edit.uid]},()=>this._closeEdit());});
    on('clear',()=>{this._confirmClear=true;this._render();root.querySelector('[data-key="cancel-clear"]')?.focus();});
    on('cancel-clear',()=>{this._confirmClear=false;this._render();root.querySelector('[data-key="clear"]')?.focus();});
    on('confirm-clear',()=>{if(this.supports(2))this._mutate('remove_item',{item:completed.map(i=>i.uid)},()=>{this._confirmClear=false;});});
    if(key){const next=[...root.querySelectorAll('[data-key]')].find(e=>e.dataset.key===key);next?.focus();if(start!=null&&next?.setSelectionRange)next.setSelectionRange(start,end);}
  }
}
class ShoppingEditor extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});}
  setConfig(config){this._config={...config};this._render();}
  set hass(hass){this._hass=hass;this._render();}
  get hass(){return this._hass;}
  _render(){
    if(!this._config)return;
    let form=this.shadowRoot.querySelector('ha-form');
    if(!form){form=document.createElement('ha-form');this.shadowRoot.append(form);form.addEventListener('value-changed',event=>{event.stopPropagation();this._config={...this._config,...event.detail.value};this.dispatchEvent(new CustomEvent('config-changed',{detail:{config:{...this._config}},bubbles:true,composed:true}));});}
    form.hass=this._hass;form.data=this._config;form.schema=[{name:'entity',required:true,selector:{entity:{domain:'todo'}}},{name:'title',selector:{text:{}}},{name:'group_by_department',selector:{boolean:{}}}];
    const nl=(this._hass?.locale?.language||this._hass?.language||'en').startsWith('nl');
    form.computeLabel=s=>(nl?{entity:'Boodschappenlijst',title:'Titel (optioneel)',group_by_department:'Automatisch indelen per winkelafdeling'}:{entity:'To-do list',title:'Title (optional)',group_by_department:'Automatically group by store department'})[s.name];
  }
}
if(!customElements.get('eleven-shopping-card-editor'))customElements.define('eleven-shopping-card-editor',ShoppingEditor);
if(!customElements.get('eleven-shopping-card'))customElements.define('eleven-shopping-card',withCardBackground(ShoppingCard));
window.customCards=window.customCards||[];
if(!window.customCards.some(c=>c.type==='eleven-shopping-card'))window.customCards.push({type:'eleven-shopping-card',name:'Eleven Shopping Card',description:'A calm, compact shopping list for any todo entity.',preview:true});
})();
