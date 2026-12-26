import {db} from './database.js';

const schema=`CREATE TABLE IF NOT EXISTS career_applications (
 id UUID PRIMARY KEY, role TEXT NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL,
 phone TEXT NOT NULL, location TEXT NOT NULL, experience TEXT NOT NULL,
 portfolio TEXT NOT NULL, motivation TEXT NOT NULL, availability TEXT NOT NULL,
 software TEXT NOT NULL, contribution TEXT NOT NULL, resume_name TEXT NOT NULL,
 resume BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL
)`;

const columns=['id','role','name','email','phone','location','experience','portfolio','motivation','availability','software','contribution','resume_name','resume','created_at'];
const insert=`INSERT INTO career_applications (${columns.join(',')}) VALUES (${columns.map((_,index)=>'$'+(index+1)).join(',')})`;

const sqliteStore={
 async create(application){
  db.prepare(`INSERT INTO career_applications(id,role,name,email,phone,location,experience,portfolio,motivation,availability,software,contribution,resume_name,resume,created_at)
   VALUES(@id,@role,@name,@email,@phone,@location,@experience,@portfolio,@motivation,@availability,@software,@contribution,@resume_name,@resume,@created_at)`).run(application);
 },
 async list(offset){return {applications:db.prepare('SELECT id,role,name,email,location,created_at FROM career_applications ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET ?').all(offset),total:db.prepare('SELECT COUNT(*) AS count FROM career_applications').get().count};},
 async get(id){return db.prepare('SELECT id,role,name,email,phone,location,experience,portfolio,motivation,availability,software,contribution,resume_name,created_at FROM career_applications WHERE id=?').get(id);},
 async resume(id){return db.prepare('SELECT resume,resume_name FROM career_applications WHERE id=?').get(id);}
};

export function createNeonCareerStore(pool){
 let ready;
 async function query(sql,params=[]){
  if(!ready)ready=pool.query(schema).catch(error=>{ready=null;throw error;});
  await ready;
  return pool.query(sql,params);
 }
 return {
  async create(application){await query(insert,columns.map(column=>application[column]));},
  async list(offset){
   const [items,count]=await Promise.all([
    query('SELECT id,role,name,email,location,created_at FROM career_applications ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $1',[offset]),
    query('SELECT COUNT(*)::integer AS count FROM career_applications')
   ]);
   return {applications:items.rows,total:count.rows[0].count};
  },
  async get(id){const result=await query('SELECT id,role,name,email,phone,location,experience,portfolio,motivation,availability,software,contribution,resume_name,created_at FROM career_applications WHERE id=$1',[id]);return result.rows[0];},
  async resume(id){const result=await query('SELECT resume,resume_name FROM career_applications WHERE id=$1',[id]);return result.rows[0];}
 };
}

let neonUrl,neonStorePromise;
export async function careerStore(){
 const url=process.env.CAREERS_DATABASE_URL?.trim();
 const hosted=process.env.NODE_ENV==='production'||process.env.RENDER==='true';
 if(!url){
  if(hosted)throw Error('Careers storage is unavailable. Please try again later.');
  return sqliteStore;
 }
 if(url!==neonUrl){
  let parsed;
  try{parsed=new URL(url);}catch{throw Error('Careers storage is unavailable. Please try again later.');}
  if(!['postgres:','postgresql:'].includes(parsed.protocol)||
   (hosted&&!['require','verify-full'].includes(parsed.searchParams.get('sslmode'))))
   throw Error('Careers storage is unavailable. Please try again later.');
  neonStorePromise=import('pg').then(({default:pg})=>{
   const pool=new pg.Pool({connectionString:url,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:30000});
   pool.on('error',()=>console.error('Careers database connection lost.'));
   return createNeonCareerStore(pool);
  });
  neonUrl=url;
 }
 return neonStorePromise;
}
