const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
for(const [,attrs,source] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){if(!attrs.includes('application/ld+json'))new vm.Script(source)}
const part=html.slice(html.indexOf('function shiftStudyMonth('),html.indexOf('function renderStudyCalendar('));
assert.ok(part.includes('function subjectRangeRows'));
const ctx=vm.createContext({});
vm.runInContext(part,ctx);
function run(s){return vm.runInContext(s,ctx)}
const samples=[{id:1,date:'2028-02-29',subject:'数学',minutes:30,memo:'演習'},{id:2,date:'2028-02-29',subject:'英語',minutes:15,memo:''},{id:3,date:'2028-02-01',subject:'英語',minutes:10,memo:'長文'},{id:4,date:'2028-01-31',subject:'数学',minutes:20},{id:5,date:'2028-03-01',subject:'英語',minutes:80}];
ctx.samples=samples;
assert.equal(run('studyMonthCells("2028-02",samples).filter(Boolean).length'),29);
assert.equal(run('studyMonthCells("2028-02",samples).filter(Boolean).at(-1).minutes'),45);
assert.equal(run('studyMonthCells("2028-02",samples).filter(Boolean)[0].minutes'),10);
assert.equal(run('studyMonthCells("2028-02",samples)[0]'),null);
assert.equal(run('shiftStudyMonth("2027-12",1)'),'2028-01');
assert.equal(run('shiftStudyMonth("2028-01",-1)'),'2027-12');
assert.equal(run('studyHistoryRows(samples,"数学","2028-02-01","2028-02-29").length'),1);
assert.equal(run('studyHistoryRows(samples,"","2028-02-29","2028-02-01").length'),0);
assert.equal(run('studyHistoryRows(samples,"","2028-02-29","2028-02-29")[0].id'),2);
assert.equal(run('subjectRangeRows(samples,"month","2028-02-29").length'),3);
assert.equal(run('subjectRangeRows(samples,"7","2028-02-29").length'),2);
assert.equal(run('subjectRangeRows(samples,"all","2028-02-29").length'),5);
assert.match(html,/id="studyMonthGrid"/);assert.match(html,/id="homeQuickRecord"/);
console.log('PASS: calendar leap date, monthly totals, local day boundaries, date range and subject filters; all inline scripts parse');
