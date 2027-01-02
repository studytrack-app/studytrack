// Run with: node --test tests/coach-plan.test.cjs
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const engine=html.match(/<script>\s*(\/\* StudyTrack coach:[\s\S]*?)<\/script>/);
assert.ok(engine,'Coach script found');
const context={document:{getElementById:()=>null}};context.window=context;vm.createContext(context);vm.runInContext(engine[1],context);
const {STCoach:coach}=context;
const score=(subject,actual,target=80)=>({subject,date:'2027-01-01',score:actual,max:100,target});
test('all 322 permitted time and day combinations preserve the requested budget',()=>{const scores=coach.subjects.map((s,i)=>score(s,i*10));for(let budget=15;budget<=240;budget+=5)for(let days=1;days<=7;days++){const plan=coach.build(scores,{budget,days},'2027-01-02');assert.equal(plan.reduce((n,x)=>n+x.minutes,0),budget*days);const dates=new Set(plan.map(x=>x.date));assert.equal(dates.size,days);for(const date of dates){assert.ok(date>='2027-01-02'&&date<='2027-01-08');assert.equal(plan.filter(x=>x.date===date).reduce((n,x)=>n+x.minutes,0),budget);}}});
test('weak subject receives greater allocation while maintaining stronger subjects',()=>{const plan=coach.build([score('数学',40),score('英語',75)],{budget:60,days:5},'2027-01-02');const minutes=s=>plan.filter(x=>x.subject===s).reduce((n,x)=>n+x.minutes,0);assert.ok(minutes('数学')>minutes('英語'));assert.ok(minutes('英語')>0)});
test('invalid scores, missing results, budgets and dates are rejected',()=>{assert.equal(coach.validScore(score('数学',101)),false);assert.equal(coach.validScore(score('invalid',50)),false);assert.equal(coach.validScore({...score('英語',20),date:'2027-02-30'}),false);assert.equal(coach.build([],{budget:60,days:5},'2027-01-02').length,0);assert.equal(coach.build([score('英語',20)],{budget:61,days:5},'2027-01-02').length,0);assert.equal(coach.build([score('英語',20)],{budget:60,days:0},'2027-01-02').length,0);assert.equal(coach.build([score('英語',20)],{budget:60,days:5},'2027-02-30').length,0)});
