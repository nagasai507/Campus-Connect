'use strict';
require('dotenv').config({quiet:true});
const express=require('express');
const helmet=require('helmet');
const rateLimit=require('express-rate-limit').rateLimit;
const multer=require('multer');
const path=require('node:path');
const fs=require('node:fs');
const {openStore}=require('./src/store');
const {makePortal,uuid,now}=require('./src/portal');
const {makeSecurity,passwordHash,bcrypt,wrap}=require('./src/security');
const {parse,reject,login,password,safeUser,selfProfile,z,str,email}=require('./src/domain');
const {seed}=require('./src/seed');
const practice=require('./src/practice');
const ROOT=path.join(__dirname,'public');
const limit=(max,windowMs)=>rateLimit({windowMs,max,standardHeaders:'draft-7',legacyHeaders:false,message:{message:'Too many requests. Try again later.'}});
const dummyHash=bcrypt.hashSync('not-a-real-user-password',12);
async function makeApp(opts={}){
  const demo=opts.demo??process.env.DEMO_MODE==='true';
  const production=opts.production??process.env.NODE_ENV==='production';
  if(demo&&production)throw new Error('Demo mode cannot be run in production.');
  const origin=opts.origin||process.env.PUBLIC_ORIGIN;
  if(production&&(!origin||!origin.startsWith('https://')))throw new Error('Production requires an HTTPS PUBLIC_ORIGIN.');
  const store=await openStore({demo,filename:opts.filename||path.resolve(process.env.DEMO_DB||'data/demo.sqlite'),uri:opts.uri||process.env.MONGODB_URI});
  const portal=makePortal(store);
  if(demo&&opts.seed!==false)await seed(store,portal);
  const app=express();app.disable('x-powered-by');
  if(production&&process.env.TRUST_PROXY==='1')app.set('trust proxy',1);
  const sec=makeSecurity(store,{secure:production,origin});
  app.use(helmet({
    contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'","https://fonts.googleapis.com","https://cdnjs.cloudflare.com","https://unpkg.com"],fontSrc:["'self'","https://fonts.gstatic.com","https://cdnjs.cloudflare.com"],imgSrc:["'self'","data:"],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:production?[]:null}},
    strictTransportSecurity:production?undefined:false,crossOriginEmbedderPolicy:false
  }));
  app.use('/api',express.json({limit:'256kb'}));
  app.use('/api',sec.originCheck,sec.session);
  app.get('/api/health',wrap(async(req,res)=>{await store.get('meta','health');res.json({status:'ok',mode:demo?'demo':'production',storage:store.mode});}));
  app.get('/api/public-config',(req,res)=>res.json({demo,registration:'college-provisioned'}));
  const authLimiter=limit(12,15*60*1000);
  app.post('/api/login',authLimiter,wrap(async(req,res)=>{
    const d=parse(login,req.body),u=await store.get('users',d.email);
    const ok=await bcrypt.compare(d.password,u?.passwordHash||dummyHash);
    if(!ok||!u?.active)reject(401,'Invalid email or password');
    const csrf=await sec.start(req,res,u);res.json({user:safeUser(u),csrf});
  }));
  app.post('/api/register',authLimiter,(req,res)=>res.status(403).json({message:'College accounts must be provisioned by an authorized administrator.'}));
  app.use('/api',sec.auth,sec.csrf,limit(200,60*1000),(req,res,next)=>{res.set('Cache-Control','no-store');next();});
  app.get('/api/me',(req,res)=>res.json({user:safeUser(req.user),csrf:req.session.csrf,demo}));
  app.post('/api/logout',wrap(async(req,res)=>{await sec.end(req,res);res.json({success:true});}));
  app.post('/api/password',authLimiter,wrap(async(req,res)=>{
    const d=parse(z.object({current:z.string().min(1).max(200),password}).strict(),req.body);
    if(!await bcrypt.compare(d.current,req.user.passwordHash))reject(400,'Current password is incorrect');
    if(await bcrypt.compare(d.password,req.user.passwordHash))reject(400,'Choose a different password');
    await portal.write(async()=>{const current=await portal.must('users',req.user.email);if(current.authVersion!==req.user.authVersion)reject(409,'Session changed; sign in again');const u={...current,passwordHash:await passwordHash(d.password),mustChange:false,authVersion:current.authVersion+1};await store.update('users',u.email,u);await portal.audit(u,'change-password','users',u.email);await sec.end(req,res);});
    res.json({success:true,message:'Password changed. Sign in again.'});
  }));
  app.patch('/api/profile',wrap(async(req,res)=>{const d=parse(selfProfile,req.body);const u=await portal.write(async()=>{const current=await portal.must('users',req.user.email);if(current.authVersion!==req.user.authVersion)reject(409,'Session changed');const next={...current,...d};await store.update('users',next.email,next);await portal.audit(next,'profile','users',next.email);return next;});res.json({user:safeUser(u)});}));
  app.get('/api/users',wrap(async(req,res)=>res.json({users:await portal.listUsers(req.user)})));
  app.post('/api/users',sec.allow('Admin'),wrap(async(req,res)=>res.status(201).json({user:await portal.write(()=>portal.createAccount(req.user,req.body))})));
  app.patch('/api/users/:email',sec.allow('Admin'),wrap(async(req,res)=>res.json({user:await portal.write(()=>portal.updateAccount(req.user,parse(email,req.params.email),req.body))})));
  app.get('/api/practice',wrap(async(req,res)=>res.json({questions:practice.publicQuestions(),prompts:practice.prompts,history:(await store.list('practice')).filter(x=>x.owner===req.user.email).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).slice(0,20)})));
  app.post('/api/practice',limit(15,60000),wrap(async(req,res)=>{
    const answers=parse(z.record(z.string().regex(/^q[1-8]$/),z.number().int().min(0).max(3)),req.body);
    const results=practice.grade(answers);const id=uuid(),score=results.filter(r=>r.correct).length;
    await store.insert('practice',id,{id,owner:req.user.email,score,total:results.length,createdAt:now()});
    res.json({score,total:results.length,results});
  }));
  app.get('/api/overview',wrap(async(req,res)=>res.json(await portal.overview(req.user))));
  app.post('/api/assistant',limit(30,60000),wrap(async(req,res)=>{const q=parse(z.object({question:str(1000)}).strict(),req.body);res.json({answer:await portal.assistant(req.user,q.question),mode:'rules-based'});}));
  const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:0,parts:1}});
  app.post('/api/files',limit(15,60000),upload.single('file'),wrap(async(req,res)=>{
    if(!req.file)reject(400,'Select a file');const f=req.file;
    const name=path.basename(f.originalname.replace(/\\/g,'/')).replace(/[^A-Za-z0-9._ -]/g,'_').slice(0,120);
    const ext=path.extname(name).toLowerCase(),b=f.buffer;
    const validPdf=ext==='.pdf'&&b.subarray(0,5).toString()==='%PDF-';
    const validText=['.txt','.csv'].includes(ext)&&!b.includes(0)&&!b.toString('utf8').includes('\u0000');
    if(!validPdf&&!validText)reject(400,'Allowed files: PDF, TXT or CSV (5 MB maximum)');
    if((await store.list('files')).filter(x=>x.owner===req.user.email).reduce((n,x)=>n+x.size,0)+b.length>50*1024*1024)reject(413,'Account file limit reached (50 MB).');
    const id=uuid();await store.insert('files',id,{id,owner:req.user.email,filename:name,size:b.length,data:b.toString('base64'),createdAt:now()});await portal.audit(req.user,'upload','files',id);res.status(201).json({file:{id,filename:name}});
  }));
  app.get('/api/files/:id',wrap(async(req,res)=>{
    const f=await portal.download(req.user,req.params.id);res.set('Content-Type','application/octet-stream');res.set('Content-Disposition','attachment; filename="'+f.filename+'"');res.send(Buffer.from(f.data,'base64'));
  }));
  app.get('/api/records/:kind',wrap(async(req,res)=>res.json({records:await portal.list(req.user,req.params.kind)})));
  app.post('/api/records/:kind',wrap(async(req,res)=>res.status(201).json({record:await portal.write(()=>portal.create(req.user,req.params.kind,req.body))})));
  app.patch('/api/records/:kind/:id',wrap(async(req,res)=>res.json({record:await portal.write(()=>portal.edit(req.user,req.params.kind,req.params.id,req.body))})));
  app.delete('/api/records/:kind/:id',wrap(async(req,res)=>{await portal.write(()=>portal.remove(req.user,req.params.kind,req.params.id));res.json({success:true});}));
  app.post('/api/records/:kind/:id/status',wrap(async(req,res)=>res.json({record:await portal.write(()=>portal.transition(req.user,req.params.kind,req.params.id,req.body))})));
  app.use('/api',(req,res)=>res.status(404).json({message:'API endpoint not found'}));
  // Serve only an explicit public directory, never .env, source, Git, data or uploads.
  app.get(['/dashboard.html','/attendance.html','/results.html','/notes.html','/events.html','/bus.html','/chatbot.html','/placement.html','/analytics.html','/profile.html'],(req,res)=>res.sendFile(path.join(ROOT,'portal.html')));
  app.use(express.static(ROOT,{dotfiles:'deny',index:'index.html',fallthrough:true}));
  app.use((req,res)=>res.status(404).send('Not found'));
  app.use((err,req,res,next)=>{
    if(res.headersSent)return next(err);
    const status=err.code==='LIMIT_FILE_SIZE'?413:err instanceof multer.MulterError?400:err.status||500;
    if(status>=500)console.error('Request failed:',err.message);
    res.status(status).json({message:status>=500?'Something went wrong. Try again or contact the administrator.':err.code==='LIMIT_FILE_SIZE'?'File exceeds 5 MB.':err.message});
  });
  return {app,store,portal,demo};
}
async function main(){
  const {app,store,demo}=await makeApp();
  const port=Number(process.env.PORT||5000),host=process.env.HOST||(demo?'127.0.0.1':'127.0.0.1');
  if(demo&&!['127.0.0.1','localhost','::1'].includes(host)){await store.close();throw new Error('Demo can only listen on loopback.');}
  const server=app.listen(port,host,()=>console.log('Campus Connect '+(demo?'DEMO with synthetic records':'MongoDB portal')+' running at http://'+host+':'+port));
  const stop=()=>server.close(async()=>{await store.close();process.exit(0);});
  process.once('SIGTERM',stop);process.once('SIGINT',stop);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={makeApp};
