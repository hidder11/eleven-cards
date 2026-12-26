import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCards} from './card-harness.mjs';

test('direct curtains are opt-in and never bypass confirmation for other controls',async()=>{
 const {create,context}=loadCards(),card=create('eleven-controls-card'),calls=[],prompts=[];
 context.window.confirm=message=>{prompts.push(message);return false;};
 const config={confirmation:true,entities:['cover.room','climate.room']};
 const attributes={device_class:'curtain',supported_features:11};
 card.setConfig(config);
 card.hass={locale:{language:'en'},states:{
  'cover.room':{state:'closed',attributes},
  'climate.room':{state:'heat',attributes:{temperature:19,current_temperature:18,supported_features:1}}
 },callService:async(domain,service,data)=>calls.push([domain,service,data.entity_id])};
 await card.activate(0,'open');
 assert.equal(prompts.length,1);
 assert.equal(calls.length,0);
 card.setConfig({...config,skip_curtain_confirmation:true});
 for(const action of ['open','stop','close'])await card.activate(0,action);
 assert.equal(prompts.length,1);
 assert.deepEqual(calls,['open_cover','stop_cover','close_cover'].map(service=>['cover',service,'cover.room']));
 await card.activate(1,'up');
 for(const device_class of ['shutter','blind',undefined]){
  attributes.device_class=device_class;
  await card.activate(0,'open');
 }
 assert.equal(prompts.length,5);
 assert.equal(calls.length,3);
});

test('curtain commands use horizontal icons with localized accessible labels and keep capability checks and targets',async()=>{
 const card=loadCards().create('eleven-controls-card'),calls=[];
 const entity='cover.window',attributes={device_class:'curtain',supported_features:11,friendly_name:'Zaal'};
 card.setConfig({entities:[entity]});
 const update=(language,state='closed')=>{card.hass={locale:{language},states:{[entity]:{state,attributes}},callService:async(...args)=>calls.push(args)};return card.shadowRoot.innerHTML;};
 for(const [language,labels] of [['nl',['Open','Stop','Dicht']],['en',['Open','Stop','Close']]]){
  const html=update(language);
  const buttons=[...html.matchAll(/<button [^>]*data-action="(\w+)"[^>]*>(.*?)<\/button>/g)];
  assert.deepEqual(buttons.map(b=>b[2]),['arrow-expand-horizontal','stop','arrow-collapse-horizontal'].map(name=>`<ha-icon icon="mdi:${name}" aria-hidden="true"></ha-icon>`));
  assert.deepEqual(buttons.map(b=>b[1]),['open','stop','close']);
  for(const [i,b] of buttons.entries())assert.ok(b[0].includes(`aria-label="Zaal: ${labels[i]}"`));
  assert.doesNotMatch(html,/mdi:arrow-(up|down)|type="range"/);
  assert.match(html,/icon="mdi:curtains-closed"/);
  assert.match(update(language,'open'),/icon="mdi:curtains"/);
 }
 for(const action of ['open','stop','close'])await card.activate(0,action);
 assert.deepEqual(JSON.parse(JSON.stringify(calls)),['open_cover','stop_cover','close_cover'].map(service=>['cover',service,{entity_id:entity}]));
 attributes.supported_features=3;
 assert.match(update('nl'),/data-action="stop"[^>]*disabled/);
 await card.activate(0,'stop');
 assert.equal(calls.length,3);
 card.setConfig({entities:[{entity,icon:'mdi:star'}]});
 assert.match(update('nl'),/icon="mdi:star"/);
 for(const device_class of ['shutter','blind',undefined]){
  attributes.device_class=device_class;
  const html=update('nl');
  assert.match(html,/mdi:arrow-up/);assert.match(html,/mdi:arrow-down/);
 }
});

test('modern Controls renders per-curtain names with friendly-name and entity fallbacks',()=>{
 const {create}=loadCards();const card=create('eleven-controls-card');
 card.hass={locale:{language:'nl'},states:{
  'cover.right':{state:'open',attributes:{friendly_name:'Rechts',supported_features:11}},
  'cover.left':{state:'closed',attributes:{friendly_name:'Links',supported_features:11}}
 }};
 card.setConfig({type:'custom:eleven-controls-card',entities:[{entity:'cover.right',name:'Gordijnen <woonkamer>'},'cover.left','cover.missing']});
 const html=card.shadowRoot.innerHTML;
 assert.match(html,/Gordijnen &lt;woonkamer&gt;/);
 assert.doesNotMatch(html,/Gordijnen <woonkamer>/);
 assert.match(html,/Links/);assert.match(html,/cover\.missing/);
 assert.match(html,/aria-label="Gordijnen &lt;woonkamer&gt;: Openen"/);
 assert.match(html,/Niet beschikbaar/);
});

test('modern cards retain their shared editor and independent mode-free stubs',async()=>{
 const {elements}=loadCards();
 for(const kind of ['actions','controls','waste']){
  const Card=elements.get(`eleven-${kind}-card`),editor=await Card.getConfigElement(),stub=Card.getStubConfig();
  assert.ok(editor instanceof elements.get('eleven-card-background-editor'));
  assert.ok(editor._nativeEditor instanceof elements.get('eleven-controls-editor'));
  assert.equal(editor._nativeEditor.kind,kind);
  assert.equal(stub.type,`custom:eleven-${kind}-card`);
  assert.equal('mode' in stub,false);
  assert.equal(typeof Card.getConfigForm,'undefined','legacy mode editor is gone');
 }
});
