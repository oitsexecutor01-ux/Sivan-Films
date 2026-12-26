import test from 'node:test';
import assert from 'node:assert/strict';
import {createNeonCareerStore,careerStore} from '../src/models/careerStore.js';

test('Neon store uses one atomic parameterized insert and returns private PDF only on detail request',async()=>{
 const calls=[],resume=Buffer.from('%PDF-1.4\n%%EOF');
 const application={id:'2b6d504c-347b-4f17-8471-52a331cc5b8e',role:'Editing',name:'Candidate',email:'candidate@example.test',phone:'1234567890',location:'Chennai',experience:'2 years',portfolio:'',motivation:'Film work',availability:'Soon',software:'',contribution:'',resume_name:'resume.pdf',resume,created_at:'2026-12-26T00:00:00.000Z'};
 const pool={async query(sql,params=[]){
  calls.push({sql,params});
  if(sql.startsWith('SELECT COUNT'))return {rows:[{count:1}]};
  if(sql.startsWith('SELECT resume'))return {rows:[{resume,resume_name:'resume.pdf'}]};
  if(sql.startsWith('SELECT id,role,name,email,location'))return {rows:[{id:application.id,name:application.name}]};
  if(sql.startsWith('SELECT id,role,name,email,phone'))return {rows:[{...application,resume:undefined}]};
  return {rows:[]};
 }};
 const store=createNeonCareerStore(pool);
 await store.create(application);
 const list=await store.list(0),detail=await store.get(application.id),file=await store.resume(application.id);
 assert.equal(calls.filter(call=>call.sql.startsWith('CREATE TABLE')).length,1);
 const inserted=calls.find(call=>call.sql.startsWith('INSERT'));
 assert.equal(inserted.params.length,15);
 assert.ok(inserted.params.some(value=>value===resume));
 assert.ok(!inserted.sql.includes(application.email));
 assert.deepEqual(list,{applications:[{id:application.id,name:application.name}],total:1});
 assert.equal(detail.name,application.name);
 assert.equal(file.resume,resume);
 assert.deepEqual(calls.filter(call=>call.sql.includes('WHERE id=$1')).map(call=>call.params),[[application.id],[application.id]]);
});

test('production without Neon never selects local SQLite Careers storage',async()=>{
 const oldMode=process.env.NODE_ENV,oldRender=process.env.RENDER,oldUrl=process.env.CAREERS_DATABASE_URL;
 try{
  process.env.NODE_ENV='development';process.env.RENDER='true';delete process.env.CAREERS_DATABASE_URL;
  await assert.rejects(careerStore(),/Careers storage is unavailable/);
 }finally{
  if(oldMode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldMode;
  if(oldRender===undefined)delete process.env.RENDER;else process.env.RENDER=oldRender;
  if(oldUrl===undefined)delete process.env.CAREERS_DATABASE_URL;else process.env.CAREERS_DATABASE_URL=oldUrl;
 }
});
