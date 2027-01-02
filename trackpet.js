/* まいにちの庭 — shared, local-only creature logic for StudyTrack and FitTrack.
   One stamp per local calendar day with an eligible record, regardless of duration or amount.
   No lost progress, reminders, spending, random draws, or network calls. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.TrackPet=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const SPECIES=Object.freeze([
 {id:'orika',name:'オリカ',sub:'おりがみの旅人',story:'折り目の中に、小さな冒険をしまっている。',color:'#edb5a3'},
 {id:'kuropo',name:'クロポ',sub:'よるの小さな影',story:'暗いところで、まんまるの目を光らせる。',color:'#a3bbb7'},
 {id:'mokuru',name:'モクル',sub:'くもと布の生き物',story:'風に乗るのが得意な、のんびり屋。',color:'#efcf7a'},
 {id:'yurane',name:'ユラネ',sub:'月のかけらの住人',story:'ひらいた羽で、静かな風を集める。',color:'#d4b0d2'}
]);
const ROOMS=Object.freeze([
 {id:'meadow',name:'はじまりの草原',threshold:0,sub:'草の香りがする、静かな場所'},
 {id:'paper',name:'紙のアトリエ',threshold:3,sub:'折り紙とスケッチの部屋'},
 {id:'night',name:'月夜の丘',threshold:10,sub:'星を見渡す、やさしい夜'},
 {id:'garden',name:'花の庭',threshold:20,sub:'小さな花が咲く場所'}
]);
const STAGES=['幼体','成長期','成体'];
const THRESHOLDS=[0,3,10];
const MAX_DAYS=4096;
const validId=id=>SPECIES.some(x=>x.id===id);
const dateKey=(d=new Date())=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d>='2000-01-01'&&!isNaN(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const cleanName=s=>typeof s==='string'?Array.from(s.trim().replace(/[\u0000-\u001f\u007f]/g,'')).slice(0,16).join(''):'';
const species=id=>SPECIES.find(s=>s.id===id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function roomAllowed(id,count){const room=ROOMS.find(x=>x.id===id);return !!room&&count>=room.threshold}
function normalize(raw,today=dateKey()){
 if(!raw||raw.v!==1||!validId(raw.species)||!Array.isArray(raw.days)||raw.days.length>MAX_DAYS)throw Error('invalid_profile');
 if(!raw.days.every(d=>validDate(d)))throw Error('invalid_days');
 const days=[...new Set(raw.days)].sort();
 return {v:1,species:raw.species,nickname:cleanName(raw.nickname),days,room:roomAllowed(raw.room,days.length)?raw.room:'meadow'};
}
function create(id){return normalize({v:1,species:id,nickname:'',days:[],room:'meadow'})}
function earned(p){return p?p.days.length:0}
function stage(p){const n=earned(p);return n>=THRESHOLDS[2]?2:n>=THRESHOLDS[1]?1:0}
function advance(p,today,qualifies){
 if(!p||qualifies!==true||!validDate(today)||p.days.includes(today)||p.days.length>=MAX_DAYS)return p;
 return {...p,days:[...p.days,today].sort()};
}
function serialize(p){return 'TP1:'+encodeURIComponent(JSON.stringify({v:1,species:p.species,nickname:p.nickname,days:p.days,room:p.room}))}
function deserialize(text,today=dateKey()){
 if(typeof text!=='string'||text.length>100000||!text.trim().startsWith('TP1:'))throw Error('invalid_code');
 return normalize(JSON.parse(decodeURIComponent(text.trim().slice(4))),today);
}
function merge(current,incoming,today=dateKey()){
 const p=normalize(incoming,today);
 if(!current)return p;
 const days=[...new Set([...current.days,...p.days])].sort();
 if(days.length>MAX_DAYS)throw Error('too_many_days');
 return normalize({...p,days},today);
}
function read(storage,key,today){
 if(!key)return null;
 try{const raw=storage.getItem(key);return raw?normalize(JSON.parse(raw),today):null}catch{return null}
}
function write(storage,key,p){if(!key)return false;try{storage.setItem(key,JSON.stringify(p));return true}catch{return false}}
function clear(storage,key){try{if(key)storage.removeItem(key)}catch{}}
function advanceSaved(storage,key,today,eligible){
 const p=read(storage,key,today),next=advance(p,today,eligible);
 if(next!==p&&write(storage,key,next))return {profile:next,changed:true,failed:false};
 return {profile:p,changed:false,failed:next!==p};
}
function picture(id,n,base,extra=''){
 const safe=species(id);
 if(!safe)return '';
 return '<img class="tp-sprite '+extra+'" src="'+esc(base+id+'-'+n+'.webp')+'" width="300" height="300" alt="'+esc(safe.name+' '+STAGES[n])+'" draggable="false">';
}
function button(label,action,value='',classes=''){
 return '<button type="button" class="tp-btn '+classes+'" data-trackpet-action="'+action+'"'+(value?' data-trackpet-value="'+esc(value)+'"':'')+'>'+esc(label)+'</button>';
}
function stageMeter(p){
 const n=earned(p),s=stage(p),next=s===2?null:THRESHOLDS[s+1],from=THRESHOLDS[s],ratio=next?Math.min(100,100*(n-from)/(next-from)):100;
 return '<div class="tp-level"><div class="tp-level-head"><strong>'+STAGES[s]+'</strong><span>'+n+' 日の記録</span></div><div class="tp-progress" role="progressbar" aria-label="成長段階" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(ratio)+'"><span style="width:'+ratio+'%"></span></div><p class="tp-small">'+(next?'次の成長まで、あと '+(next-n)+' 日分の記録':'成体になりました。これからも自分のペースで。')+'</p></div>';
}
const description='記録した日に1つ、成長のしるしが増えます。時間や量で差はつきません。休んでも、今までの成長はそのまま。';
function roomStage(p,base,opts,mini=false){
 const s=species(p.species),n=stage(p),room=ROOMS.find(x=>x.id===p.room)||ROOMS[0];
 if(mini)return '<div class="tp-scene tp-room-'+room.id+' tp-scene-mini"><div class="tp-art-stage tp-art-stage-'+n+'">'+picture(s.id,n,base)+'</div></div>';
 return '<div class="tp-3d-view" data-species="'+s.id+'" data-stage="'+n+'" data-mode="illustration">'+
  '<div class="tp-scene tp-room-'+room.id+' tp-scene-large"><span class="tp-room-caption">'+esc(room.name)+'</span><div class="tp-scene-shadow" aria-hidden="true"></div>'+
  '<div class="tp-art-stage tp-art-stage-'+n+' tp-3d-fallback">'+picture(s.id,n,base)+'</div>'+
  '<canvas class="tp-model-canvas" tabindex="0" role="img" aria-label="'+esc(s.name+'の立体モデル。左右キーで回転、上下キーで角度を変更、Enterキーでなでる')+'"></canvas>'+
  '<span class="tp-pet-effect" aria-hidden="true"></span></div>'+
  '<div class="tp-view-toolbar"><span class="tp-gesture-status" role="status" aria-live="polite">左右にドラッグで回転・タップでなでる</span><button type="button" class="tp-text-button" data-tp3d-action="toggle" aria-pressed="false">イラストで見る</button></div>'+
  '<div class="tp-3d-gesture" aria-label="立体モデルの操作"><button type="button" class="tp-btn" data-tp3d-action="left">左に回す</button><button type="button" class="tp-btn" data-tp3d-action="right">右に回す</button><button type="button" class="tp-btn" data-tp3d-action="tilt">角度</button><button type="button" class="tp-btn" data-tp3d-action="reset">正面</button></div>'+
  '<div class="tp-pet-actions" aria-label="生き物と遊ぶ"><button type="button" class="tp-btn tp-primary" data-tp3d-action="pet"><span aria-hidden="true">♡</span> なでる</button><button type="button" class="tp-btn" data-tp3d-action="play"><span aria-hidden="true">✦</span> あそぶ</button></div></div>';
}
function currentText(p,day){
 return p.days.includes(day)?'今日の成長のしるしを獲得しました。':'記録はいつでも、自分のペースで。';
}
function compact(p,opts){
 const base=opts.assetBase||'./pet-art/';
 if(!p)return '<section class="tp-card tp-home tp-invite"><div class="tp-invite-copy"><h3>まいにちの庭</h3><p>記録とともに、小さな生き物が育つ。</p>'+button('育成をはじめる','open','','tp-primary')+'</div><div class="tp-invite-art tp-room-meadow">'+picture('orika',0,base)+picture('mokuru',0,base)+'</div></section>';
 const s=species(p.species);
 return '<section class="tp-card tp-home">'+roomStage(p,base,opts,true)+'<div class="tp-home-copy"><div class="tp-kicker">まいにちの庭</div><h3>'+esc(p.nickname||s.name)+'</h3><p class="tp-small">'+STAGES[stage(p)]+' · '+earned(p)+' 日の記録</p><p class="tp-small">'+esc(currentText(p,opts.day))+'</p>'+button('庭をひらく','open','','tp-primary')+'</div></section>';
}
function chooseCards(p,base){
 return '<div class="tp-species-grid">'+SPECIES.map(s=>{
  const active=p?.species===s.id;return '<button type="button" data-trackpet-action="choose" data-trackpet-value="'+s.id+'" class="tp-species '+(active?'tp-active':'')+'" aria-pressed="'+(!!active)+'"><span class="tp-species-art" style="--tp-creature-bg:'+s.color+'">'+picture(s.id,p?stage(p):0,base)+'</span><strong>'+esc(s.name)+'</strong><span>'+esc(s.sub)+'</span>'+(active?'<small class="tp-selected-label">選択中</small>':'')+'</button>';
 }).join('')+'</div>';
}
function transferSection(p){
 return '<details class="tp-details" data-trackpet-section="transfer"><summary>引き継ぎ・バックアップ</summary><p class="tp-small">StudyTrackとFitTrackの間や別端末で、同じ生き物を引き継げます。コードに含まれるのは種類・名前・部屋・成長のしるしを獲得した日だけ。学習・運動・睡眠などの記録内容は含まれません。自分の端末間だけで使用してください。</p>'+
 (p?'<label class="tp-label">あなたの引き継ぎコード<textarea class="tp-code" data-trackpet-field="export" readonly rows="2">'+esc(serialize(p))+'</textarea></label>'+button('コードをコピー','copy'):'')+
 '<label class="tp-label">受け取ったコード<textarea class="tp-code" data-trackpet-field="import" rows="3" maxlength="100000" placeholder="TP1: から始まるコードを貼り付け"></textarea></label><p class="tp-small">引き継ぐと種類・名前・部屋がコードの設定になり、獲得日が重複しないよう成長を合算します。</p>'+button('引き継ぐ','import','','tp-primary')+'</details>';
}
function full(p,opts){
 const base=opts.assetBase||'./pet-art/';
 if(!p)return '<section class="tp-card tp-full"><div class="tp-intro"><div><h2>最初の生き物を選ぶ</h2><p class="tp-small">'+description+'</p></div></div>'+chooseCards(null,base)+transferSection(null)+'<p class="tp-local">育成データはこの端末のアカウント別に保存されます。</p></section>';
 const s=species(p.species),n=stage(p);
 return '<div class="tp-full"><section class="tp-card tp-feature"><div class="tp-feature-art">'+roomStage(p,base,opts)+'</div><div class="tp-profile"><div class="tp-kicker">まいにちの庭</div><h2>'+esc(p.nickname||s.name)+'</h2><p class="tp-story">'+esc(s.story)+'</p>'+stageMeter(p)+'<p class="tp-today">'+esc(currentText(p,opts.day))+'</p><details class="tp-details tp-name-details" data-trackpet-section="name"><summary>名前を変更</summary><label class="tp-label">生き物の名前 <input type="text" maxlength="16" data-trackpet-field="nickname" value="'+esc(p.nickname)+'" placeholder="'+esc(s.name)+'"></label><p class="tp-small">本名や連絡先は使わず、好きな名前を。</p>'+button('名前を保存','rename','','tp-primary')+'</details></div></section>'+
 '<section class="tp-card"><h3>成長のすがた</h3><div class="tp-evolution">'+STAGES.map((label,i)=>'<div class="tp-evolution-cell '+(i===n?'tp-active':'')+'">'+(i<=n?picture(s.id,i,base):'<div class="tp-locked-shape" aria-hidden="true">'+picture(s.id,i,base)+'<span>?</span></div>')+'<strong>'+label+'</strong><small>'+(i<=n?'到達済み':THRESHOLDS[i]+' 日の記録で解放')+'</small></div>').join('')+'</div><p class="tp-small tp-growth-note">'+description+'</p></section>'+
 '<section class="tp-card tp-customize"><details class="tp-details" data-trackpet-section="rooms"><summary>庭の着せ替え</summary><div class="tp-room-grid">'+ROOMS.map(room=>{const unlocked=roomAllowed(room.id,earned(p)),selected=room.id===p.room;return '<button type="button" class="tp-room-choice '+(selected?'tp-active':'')+'" data-trackpet-action="room" data-trackpet-value="'+room.id+'" aria-pressed="'+selected+'" '+(unlocked?'':'disabled')+'><span class="tp-room-sample tp-room-'+room.id+'"></span><strong>'+esc(room.name)+'</strong><small>'+(unlocked?selected?'使用中':esc(room.sub):room.threshold+' 日の記録で解放')+'</small></button>'}).join('')+'</div></details></section>'+
 '<section class="tp-card tp-customize"><details class="tp-details" data-trackpet-section="species"><summary>生き物図鑑</summary><p class="tp-small">いつでも別の生き物に変更できます。成長のしるしは引き継ぎ、名前は種類ごとに選び直せます。</p>'+chooseCards(p,base)+'</details></section><section class="tp-card tp-customize">'+transferSection(p)+'<p class="tp-local">育成データはこの端末のアカウント別に保存。クラウド自動同期は未対応です。</p></section></div>';
}
function mount(el,opts){
 if(!el)return;
 if(!opts.key){globalThis.TrackPet3D?.unmount(el);el.innerHTML='<section class="tp-card"><h3>まいにちの庭</h3><p>ログイン後に育成できます。</p></section>';el.onclick=null;el.__tpSig='locked';el.__tpKey=null;return;}
 const storage=opts.storage||globalThis.localStorage;
 const state=advanceSaved(storage,opts.key,opts.day,opts.eligible===true);
 let p=state.profile;
 const sig=opts.key+'|'+opts.mode+'|'+opts.day+'|'+JSON.stringify(p);
 let notice=opts.notice||(state.failed?'育成のしるしを保存できませんでした。':state.changed?'成長のしるしが増えました。':'');
 if(el.__tpSig!==sig||notice||!el.innerHTML){
  const priorKey=el.__tpKey===opts.key;
  const open=priorKey?Array.from(el.querySelectorAll?.('details[data-trackpet-section][open]')||[],d=>d.dataset.trackpetSection):[];
  const active=globalThis.document?.activeElement;
  const focused=priorKey&&el.contains?.(active)?{action:active?.dataset?.trackpetAction,value:active?.dataset?.trackpetValue,section:active?.closest?.('details')?.dataset?.trackpetSection}:null;
  globalThis.TrackPet3D?.unmount(el);
  el.innerHTML=(opts.mode==='home'?compact(p,opts):full(p,opts))+'<p class="tp-status" role="status">'+esc(notice)+'</p>';el.__tpSig=sig;el.__tpKey=opts.key;
  for(const d of el.querySelectorAll?.('details[data-trackpet-section]')||[])if(open.includes(d.dataset.trackpetSection))d.open=true;
  const viewer=el.querySelector?.('.tp-3d-view');if(viewer)globalThis.TrackPet3D?.mount(viewer);
  if(focused){
   const next=Array.from(el.querySelectorAll?.('[data-trackpet-action]')||[]).find(b=>b.dataset.trackpetAction===focused.action&&b.dataset.trackpetValue===focused.value);
   if(next&&!next.disabled)next.focus({preventScroll:true});
   else if(focused.section)Array.from(el.querySelectorAll?.('details[data-trackpet-section]')||[]).find(d=>d.dataset.trackpetSection===focused.section)?.querySelector('summary')?.focus({preventScroll:true});
   else if(viewer){const title=el.querySelector('.tp-profile h2');title?.setAttribute('tabindex','-1');title?.focus({preventScroll:true});}
  }
 }
 const status=msg=>{const n=el.querySelector('.tp-status');if(n)n.textContent=msg;};
 const commit=(next,msg)=>{
  next=advance(next,opts.day,opts.eligible===true);
  if(!write(storage,opts.key,next)){status('育成データを保存できませんでした。');return}
  p=next;
  if(typeof opts.onChange==='function')opts.onChange(msg);
  else mount(el,{...opts,notice:msg});
 };
 el.onclick=async ev=>{
  const b=ev.target.closest?.('[data-trackpet-action]');if(!b||b.disabled)return;
  const action=b.dataset.trackpetAction,v=b.dataset.trackpetValue;
  if(action==='open'){opts.onOpen?.();return;}
  if(action==='choose'&&validId(v)){if(p?.species===v)return;commit(p?{...p,species:v,nickname:''}:create(v),'生き物を選びました。');return;}
  if(action==='rename'&&p){const f=el.querySelector('[data-trackpet-field="nickname"]');commit({...p,nickname:cleanName(f?.value)},'名前を保存しました。');return;}
  if(action==='room'&&p&&roomAllowed(v,earned(p))){commit({...p,room:v},'庭を変更しました。');return;}
  if(action==='copy'&&p){
    const f=el.querySelector('[data-trackpet-field="export"]');
    try{if(!globalThis.navigator?.clipboard?.writeText)throw Error('no_clipboard');await globalThis.navigator.clipboard.writeText(serialize(p));status('引き継ぎコードをコピーしました。')}
    catch{f?.focus();f?.select();status('引き継ぎコードを選択しました。手動でコピーしてください。')}return;
  }
  if(action==='import'){
   const f=el.querySelector('[data-trackpet-field="import"]');
   try{const incoming=deserialize(f?.value,opts.day);commit(merge(p,incoming,opts.day),'引き継ぎが完了しました。');}catch{status('引き継ぎコードを確認してください。')}return;
  }
 };
}
return {SPECIES,ROOMS,STAGES,THRESHOLDS,validDate,cleanName,normalize,create,advance,earned,stage,serialize,deserialize,merge,read,write,clear,advanceSaved,roomAllowed,mount};
});
