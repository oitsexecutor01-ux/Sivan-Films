import {createHash} from 'node:crypto';

export const MAX_IMAGE_BYTES=10*1024*1024;
const formats=new Map([['image/jpeg','jpg'],['image/png','png'],['image/webp','webp'],['image/gif','gif']]);
function fail(message,status=400){throw Object.assign(new Error(message),{status});}
function credentials(){
 let url;
 try{if(process.env.CLOUDINARY_URL)url=new URL(process.env.CLOUDINARY_URL);}catch{fail('Cloudinary configuration is invalid. Contact the site administrator.',503);}
 const cloud=process.env.CLOUDINARY_CLOUD_NAME||url?.hostname;
 const key=process.env.CLOUDINARY_API_KEY||(url&&decodeURIComponent(url.username));
 const secret=process.env.CLOUDINARY_API_SECRET||(url&&decodeURIComponent(url.password));
 if(!cloud||!key||!secret||!/^[a-zA-Z0-9_-]+$/.test(cloud))fail('Cloudinary is not configured. Set the backend Cloudinary environment variables.',503);
 return {cloud,key,secret};
}
function matchesType(bytes,type){
 if(type==='image/jpeg')return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(type==='image/png')return bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
 if(type==='image/gif')return ['GIF87a','GIF89a'].includes(bytes.subarray(0,6).toString());
 return type==='image/webp'&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
}
export async function uploadServiceImage(req,fetchUpload=fetch){
 const {cloud,key,secret}=credentials();
 const type=(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
 if(!formats.has(type))fail('Choose a JPG, PNG, WebP or GIF image.',415);
 if(Number(req.headers['content-length'])>MAX_IMAGE_BYTES){req.resume();fail('Each image must be 10 MB or smaller.',413);}
 const chunks=[];let size=0;
 for await(const chunk of req.iterator({destroyOnReturn:false})){
  size+=chunk.length;
  if(size>MAX_IMAGE_BYTES){req.resume();fail('Each image must be 10 MB or smaller.',413);}
  chunks.push(chunk);
 }
 const bytes=Buffer.concat(chunks);
 if(!bytes.length||!matchesType(bytes,type))fail('The selected file is not a valid JPG, PNG, WebP or GIF image.');
 const timestamp=String(Math.floor(Date.now()/1000));
 const folder='sivan-films/services';
 const signature=createHash('sha1').update(`folder=${folder}&timestamp=${timestamp}${secret}`).digest('hex');
 const form=new FormData();
 form.set('file',new Blob([bytes],{type}),`image.${formats.get(type)}`);
 form.set('api_key',key);form.set('timestamp',timestamp);form.set('folder',folder);form.set('signature',signature);
 let response,result;
 try{
  response=await fetchUpload(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`,{method:'POST',body:form,signal:AbortSignal.timeout(60000)});
  result=await response.json();
 }catch{fail('Cloudinary upload could not finish. Please try again.',502);}
 if(!response.ok){
  if(response.status===401||response.status===403)fail('Cloudinary rejected the credentials. Check the backend API key and secret.',502);
  fail('Cloudinary could not upload this image. Check the image and your Cloudinary account limits, then retry.',502);
 }
 if(result.resource_type!=='image'||typeof result.secure_url!=='string'||!result.secure_url.startsWith('https://res.cloudinary.com/'))fail('Cloudinary returned an invalid image response. Please try again.',502);
 return {url:result.secure_url};
}
