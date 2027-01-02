const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const block=html.match(/\/\* StudyTrack 3\.4: resource tracker[\s\S]*?(?=STCoach\.subjects\.forEach\(subject=>)/)[0];
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]).filter(x=>!x.includes("'"));
const elements=Object.fromEntries(ids.map(id=>[id,{value:'',textContent:'',innerHTML:'',hidden:false,addEventListener(k,v){this[k]=v},focus(){}}]));
let chosen=null;
const c=vm.createContext({elements,console,document:{querySelector(){return {click(){chosen='plan'}}}},confirm:()=>true,todayValue:'2027-01-02'});
vm.runInContext(`
const $=id=>elements[id],today=()=>todayValue;
let accountId='test-account',stores={};
let sequence=0;
const load=k=>accountId?(stores[accountId+':'+k]||[]):[],save=(k,v)=>{if(accountId)stores[accountId+':'+k]=v};
const validId=x=>Number.isSafeInteger(x)&&x>0, validDate=x=>typeof x==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const validText=x=>typeof x==='string',validNum=x=>typeof x==='number'&&Number.isFinite(x);
const uid=()=>++sequence,safeText=(id,n)=>$(id).value.trim().slice(0,n);
const esc=s=>String(s).replace(/[&<>\\"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function taskFormReset(){ $('taskTitle').value=''; }
function renderMockGraph(){}
`,c);
vm.runInContext(block,c);
const run=s=>vm.runInContext(s,c),el=id=>elements[id],click=(id)=>el(id).onclick();
const event=(kind,id,action)=>el(kind+'List').click({target:{closest:()=>({dataset:{resource:String(id),resourceAction:action}})}});
test('material entry validates and edits progress, search, linked task, and delete',()=>{
 run('resetResourceUI()');el('bookTitle').value='英語 <test>';el('bookTotal').value='100';el('bookDone').value='101';click('bookSave');assert.equal(run('resources().length'),0);
 el('bookDone').value='25';click('bookSave');assert.equal(run('resources().length'),1);assert.match(el('bookList').innerHTML,/25%/);assert.match(el('bookList').innerHTML,/&lt;test&gt;/);
 const id=run('resources()[0].id');event('book',id,'edit');assert.equal(el('bookDone').value,25);el('bookDone').value='100';click('bookSave');assert.equal(run('resources().length'),1);assert.equal(run('resources()[0].done'),100);
 el('bookFilter').value='pending';el('bookFilter').onchange();assert.match(el('bookCount').textContent,/0件/);el('bookFilter').value='all';event('book',id,'task');assert.equal(chosen,'plan');assert.match(el('taskTitle').value,/英語/);
 event('book',id,'delete');assert.equal(run('resources().length'),0);
});
test('past paper score bounds, missing score, valid date, backup entry shape and account scope',()=>{
 el('paperTitle').value='中央大学';el('paperYear').value='2026年度';el('paperScore').value='';click('paperSave');assert.equal(run('resources().length'),0);
 el('paperScore').value='101';click('paperSave');assert.equal(run('resources().length'),0);
 el('paperScore').value='70';el('paperDate').value='2027-02-30';click('paperSave');assert.equal(run('resources().length'),0);
 el('paperDate').value='2027-01-02';click('paperSave');assert.equal(run('resources().length'),1);assert.match(el('paperList').innerHTML,/70.0%/);
 el('paperSearch').value='2026';el('paperSearch').input();assert.match(el('paperCount').textContent,/1件/);
 assert.ok(run('validResource(resources()[0])'));
 assert.ok(html.includes('version:5,resources:resources()'));
 assert.ok(html.includes("d.resources.every(validResource)"));
 assert.ok(html.includes('save("stResources",mergeById(current,d.resources))'));
 run("accountId='another';resetResourceUI();renderResources()");assert.equal(run('resources().length'),0);assert.doesNotMatch(el('paperList').innerHTML,/中央大学/);
 run("accountId='test-account';resetResourceUI();renderResources()");assert.equal(run('resources().length'),1);
});
test('mock comparison only compares identical named mock results in date order',()=>{
 const diff=run(`mockComparison(mockRows([{id:2,name:'A',date:'2027-01-02',score:70,max:100},{id:1,name:'A',date:'2027-01-01',score:100,max:200},{id:3,name:'B',date:'2027-01-03',score:90,max:100}],'A'))`);
 assert.ok(Math.abs(diff-20)<1e-9);
 assert.equal(run(`mockComparison([{name:'A',score:20,max:100},{name:'B',score:90,max:100}])`),null);
});
