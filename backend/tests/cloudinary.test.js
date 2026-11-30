import test from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {createHash} from 'node:crypto';
import {uploadServiceImage,MAX_IMAGE_BYTES} from '../src/services/cloudinary.js';
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aWQAAAABJRU5ErkJggg==','base64');
function request(bytes=png,type='image/png',length=bytes.length){const req=Readable.from([bytes]);req.headers={'content-type':type,'content-length':String(length)};return req;}
const config={CLOUDINARY_CLOUD_NAME:'test-cloud',CLOUDINARY_API_KEY:'test-key',CLOUDINARY_API_SECRET:'test-secret'};
function configure(t){for(const [key,value] of Object.entries({...config,CLOUDINARY_URL:''})){const old=process.env[key];process.env[key]=value;t.after(()=>{if(old===undefined)delete process.env[key];else process.env[key]=old;});}}
test('signed upload forwards binary image and returns only the HTTPS URL',async t=>{
 configure(t);
 const result=await uploadServiceImage(request(),async(url,options)=>{
  assert.equal(url,'https://api.cloudinary.com/v1_1/test-cloud/image/upload');
  const form=options.body;
  assert.equal(form.get('api_key'),'test-key');
  assert.equal(form.get('folder'),'sivan-films/services');
  assert.equal(form.get('signature'),createHash('sha1').update(`folder=sivan-films/services&timestamp=${form.get('timestamp')}test-secret`).digest('hex'));
  assert.equal(form.has('api_secret'),false);
  assert.deepEqual(Buffer.from(await form.get('file').arrayBuffer()),png);
  return Response.json({resource_type:'image',secure_url:'https://res.cloudinary.com/test-cloud/image/upload/test.png',secret:'must not return'});
 });
 assert.deepEqual(result,{url:'https://res.cloudinary.com/test-cloud/image/upload/test.png'});
});
test('rejects unsupported, disguised, empty and oversized files before upload',async t=>{
 configure(t);
 const never=()=>assert.fail('Cloudinary must not be called');
 for(const req of [request(png,'image/svg+xml'),request(Buffer.from('not an image')),request(Buffer.alloc(0)),request(png,'image/png',MAX_IMAGE_BYTES+1)])await assert.rejects(uploadServiceImage(req,never));
 const chunked=Readable.from([Buffer.alloc(MAX_IMAGE_BYTES),Buffer.alloc(1)]);chunked.headers={'content-type':'image/png'};
 await assert.rejects(uploadServiceImage(chunked,never),{status:413});
});
test('missing configuration reports setup error',async t=>{configure(t);delete process.env.CLOUDINARY_API_SECRET;await assert.rejects(uploadServiceImage(request()),{status:503});});
test('complete CLOUDINARY_URL configuration is supported',async t=>{
 configure(t);for(const key of Object.keys(config))delete process.env[key];process.env.CLOUDINARY_URL='cloudinary://test-key:test-secret@test-cloud';
 await uploadServiceImage(request(),async url=>{assert.match(url,/test-cloud/);return Response.json({resource_type:'image',secure_url:'https://res.cloudinary.com/test-cloud/image/upload/test.png'});});
});
test('provider failures do not expose credentials or raw error details',async t=>{
 configure(t);
 await assert.rejects(uploadServiceImage(request(),async()=>Response.json({error:{message:'test-secret'}},{status:401})),{message:'Cloudinary rejected the credentials. Check the backend API key and secret.',status:502});
 await assert.rejects(uploadServiceImage(request(),async()=>{throw Error('test-secret');}),{message:'Cloudinary upload could not finish. Please try again.',status:502});
 await assert.rejects(uploadServiceImage(request(),async()=>Response.json({resource_type:'image',secure_url:'http://bad.example/image.png'})),{status:502});
});
