const assert=require('node:assert/strict'),fs=require('node:fs');
const prefix=fs.existsSync('public/trackpet3d.js')?'public/':'';
const path=require('node:path');
const vm=require('node:vm'),ctx=vm.createContext({});vm.runInContext(fs.readFileSync(path.resolve(prefix+'trackpet3d.js'),'utf8'),ctx);const engine=ctx.TrackPet3D;
const names=['orika','kuropo','mokuru','yurane'];
for(const id of names){
 const stages=[];
 for(let stage=0;stage<3;stage++){
  const m=engine.buildModel(id,stage);assert.ok(m.triangles>=500&&m.triangles<20000);
  assert.equal(m.data.length,m.triangles*27);assert.ok(m.height>1.6&&m.height<2.5);
  const zs=[];for(let i=0;i<m.data.length;i+=9){const v=Array.from(m.data.slice(i,i+9));assert.ok(v.every(Number.isFinite));assert.ok(v.slice(6).every(c=>c>=0&&c<=1));zs.push(v[2]);}
  assert.ok(Math.max(...zs)-Math.min(...zs)>.18,'must have real depth, not a flat plane');
  assert.ok(fs.statSync(prefix+'pet-art/'+id+'-'+stage+'.webp').size>1000);
  stages.push(m.data);
 }
 assert.notDeepEqual(stages[0],stages[1]);assert.notDeepEqual(stages[1],stages[2]);
}
for(const name of ['meadow','paper','night','garden'])assert.ok(fs.statSync(prefix+'pet-art/room-'+name+'.webp').size>1000);
assert.throws(()=>engine.buildModel('unknown',0));
assert.equal(engine.triangulate([[0,0],[1,0],[1,1],[0,1]]).length,2);
console.log('PASS: 12 unique finite non-flat 3D meshes and all 16 illustration assets');
