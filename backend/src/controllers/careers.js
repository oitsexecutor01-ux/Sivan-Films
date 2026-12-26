import {randomUUID} from 'node:crypto';
import {careerStore} from '../models/careerStore.js';

const MAX_RESUME_BYTES=5*1024*1024;
const MAX_REQUEST_BYTES=MAX_RESUME_BYTES+100000;
const unavailable=()=>Object.assign(Error('Careers storage is unavailable. Please try again later.'),{status:503});
async function store(action){try{return await action(await careerStore());}catch{throw unavailable();}}

export async function createCareerApplication(req){
 const type=req.headers['content-type']||'';
 if(!/^multipart\/form-data;\s*boundary=/i.test(type))throw Object.assign(Error('Submit the application form with a PDF resume.'),{status:415});
 const length=Number(req.headers['content-length']);
 if(Number.isFinite(length)&&length>MAX_REQUEST_BYTES)throw Object.assign(Error('Application is too large. Use a PDF up to 5 MB.'),{status:413});
 const chunks=[];let size=0;
 for await(const chunk of req){size+=chunk.length;if(size>MAX_REQUEST_BYTES)throw Object.assign(Error('Application is too large. Use a PDF up to 5 MB.'),{status:413});chunks.push(chunk);}
 const request=new Request('http://localhost/',{method:'POST',headers:{'content-type':type},body:Buffer.concat(chunks)});
 let form;try{form=await request.formData();}catch{throw Error('Unable to read the application form.');}
 const fields={};
 for(const [key,max,required] of [
  ['role',100,true],['name',100,true],['email',160,true],['phone',30,true],
  ['location',120,true],['experience',120,true],['portfolio',500,false],
  ['motivation',2000,true],['availability',120,true],['software',1000,false],['contribution',2000,false]
 ]){
  const value=form.get(key);
  if(value!==null&&typeof value!=='string')throw Error('Invalid '+key);
  const clean=(value||'').trim();
  if((required&&!clean)||clean.length>max)throw Error('Please check '+key);
  fields[key]=clean;
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email))throw Error('Enter a valid email address.');
 if(!/^[+()\d\s.-]{7,30}$/.test(fields.phone)||fields.phone.replace(/\D/g,'').length<7)throw Error('Enter a valid phone number.');
 if(fields.portfolio){let url;try{url=new URL(fields.portfolio);}catch{throw Error('Enter a valid portfolio URL.');}if(!['https:','http:'].includes(url.protocol))throw Error('Enter an HTTP or HTTPS portfolio URL.');}
 const resume=form.get('resume');
 if(!(resume instanceof File)||!resume.size||resume.size>MAX_RESUME_BYTES||resume.type!=='application/pdf')throw Error('Choose a PDF resume up to 5 MB.');
 const bytes=Buffer.from(await resume.arrayBuffer());
 if(bytes.subarray(0,5).toString('ascii')!=='%PDF-')throw Error('Resume must be a valid PDF file.');
 const resumeName=(resume.name||'resume.pdf').replace(/[^\w. -]/g,'_').slice(0,120);
 const id=randomUUID(),created_at=new Date().toISOString();
 await store(database=>database.create({...fields,id,resume_name:resumeName,resume:bytes,created_at}));
 return {ok:true,id};
}

export async function listCareerApplications(offset){return store(database=>database.list(offset));}
export async function getCareerApplication(id){return store(database=>database.get(id));}
export async function getCareerResume(id){return store(database=>database.resume(id));}
