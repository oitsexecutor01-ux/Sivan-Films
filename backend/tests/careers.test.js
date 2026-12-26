import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {api} from '../src/routes/api.js';
import {db} from '../src/models/database.js';
import {hash} from '../src/middleware/auth.js';

async function call(method,path,body,headers={}){
 const input=body instanceof FormData?new Request('http://localhost',{method:'POST',body}):null;
 const bytes=input?Buffer.from(await input.arrayBuffer()):body?Buffer.from(JSON.stringify(body)):Buffer.alloc(0);
 const req=Readable.from([bytes]);req.method=method;req.headers={host:'localhost',origin:'http://localhost',...(input?{'content-type':input.headers.get('content-type')}:body?{'content-type':'application/json'}:{}),...headers};req.socket={remoteAddress:'127.0.0.1'};
 const res={headers:{},status:200,data:Buffer.alloc(0),setHeader(k,v){this.headers[k.toLowerCase()]=v;},writeHead(status,headers){this.status=status;for(const [k,v] of Object.entries(headers))this.headers[k.toLowerCase()]=v;},end(data){this.data=data?Buffer.from(data):Buffer.alloc(0);}};
 await api(req,res,new URL(path,'http://localhost'));
 return {status:res.status,headers:res.headers,body:res.data,json(){return JSON.parse(res.data.toString())}};
}

test('career application is stored and only an admin can review answers and download its PDF',async()=>{
 process.env.ADMIN_EMAIL='careers-test@example.test';process.env.ADMIN_PASSWORD='test-password-123';
 const form=new FormData();
 for(const [key,value] of Object.entries({role:'Video editing',name:'Test Candidate',email:'candidate@example.test',phone:'+91 9876543210',location:'Chennai',experience:'2 years',portfolio:'https://example.test/work',motivation:'I enjoy film work.',availability:'In 30 days',software:'Premiere Pro',contribution:'Edited the final cut.'}))form.set(key,value);
 form.set('resume',new File([Buffer.from('%PDF-1.4\nTest resume\n%%EOF')],'resume.pdf',{type:'application/pdf'}));
 let id,token;
 try{
  const submitted=await call('POST','/api/careers',form);assert.equal(submitted.status,201);id=submitted.json().id;
  assert.equal((await call('GET','/api/careers')).status,403);
  assert.equal((await call('GET','/api/careers/'+id)).status,403);
  assert.equal((await call('GET','/api/careers/'+id+'/resume')).status,403);
  const signedIn=await call('POST','/api/auth/login',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});assert.equal(signedIn.status,200);
  const cookie=signedIn.headers['set-cookie'].split(';')[0];token=cookie.slice('sf_session='.length);
  const headers={cookie};
  const list=await call('GET','/api/careers',undefined,headers);assert.equal(list.status,200);assert.ok(list.json().applications.some(item=>item.id===id));assert.ok(!list.json().applications.find(item=>item.id===id).motivation);
  const detail=await call('GET','/api/careers/'+id,undefined,headers);assert.equal(detail.status,200);assert.equal(detail.json().contribution,'Edited the final cut.');assert.equal(detail.json().software,'Premiere Pro');assert.ok(!detail.json().resume);
  const resume=await call('GET','/api/careers/'+id+'/resume',undefined,headers);assert.equal(resume.status,200);assert.equal(resume.headers['content-type'],'application/pdf');assert.equal(resume.headers['content-disposition'],'attachment; filename="resume.pdf"');assert.equal(resume.body.subarray(0,5).toString(),'%PDF-');
  const invalid=new FormData();for(const [key,value] of form)invalid.set(key,value);invalid.set('resume',new File(['not a pdf'],'fake.pdf',{type:'application/pdf'}));assert.equal((await call('POST','/api/careers',invalid)).status,400);
 }finally{if(id)db.prepare('DELETE FROM career_applications WHERE id=?').run(id);if(token)db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token));}
});

test('production submission without Neon returns 503 and does not write to SQLite',async()=>{
 const oldMode=process.env.NODE_ENV,oldUrl=process.env.CAREERS_DATABASE_URL;
 const before=db.prepare('SELECT COUNT(*) AS count FROM career_applications').get().count;
 const form=new FormData();
 for(const [key,value] of Object.entries({role:'Editing',name:'Test Candidate',email:'candidate@example.test',phone:'1234567890',location:'Chennai',experience:'2 years',motivation:'Film work',availability:'Soon'}))form.set(key,value);
 form.set('resume',new File([Buffer.from('%PDF-1.4\n%%EOF')],'resume.pdf',{type:'application/pdf'}));
 try{
  process.env.NODE_ENV='production';delete process.env.CAREERS_DATABASE_URL;
  const response=await call('POST','/api/careers',form);
  assert.equal(response.status,503);
  assert.match(response.json().error,/Careers storage is unavailable/);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM career_applications').get().count,before);
 }finally{
  if(oldMode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldMode;
  if(oldUrl===undefined)delete process.env.CAREERS_DATABASE_URL;else process.env.CAREERS_DATABASE_URL=oldUrl;
 }
});
