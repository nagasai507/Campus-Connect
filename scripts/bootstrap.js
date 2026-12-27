'use strict';
require('dotenv').config({quiet:true});
const {openStore}=require('../src/store');const {makePortal}=require('../src/portal');
(async()=>{
 if(process.env.DEMO_MODE==='true')throw Error('Use npm run demo for the synthetic environment.');
 const {ADMIN_EMAIL,ADMIN_NAME,ADMIN_PASSWORD,ADMIN_ID,MONGODB_URI}=process.env;
 if(!ADMIN_EMAIL||!ADMIN_NAME||!ADMIN_PASSWORD||!ADMIN_ID||!MONGODB_URI)throw Error('Set ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD, ADMIN_ID, MONGODB_URI locally; never commit secrets.');
 const store=await openStore({uri:MONGODB_URI});try{
   if((await store.list('users')).length)throw Error('Bootstrap is only allowed on a new V2 database. Existing admins must provision accounts.');
   const p=makePortal(store);
   await p.createAccount({role:'Admin',email:ADMIN_EMAIL},{name:ADMIN_NAME,email:ADMIN_EMAIL,password:ADMIN_PASSWORD,rollNumber:ADMIN_ID,role:'Admin',departmentId:'',classId:'',phone:''},{bootstrap:true});
   console.log('Initial administrator provisioned. Remove ADMIN_PASSWORD from your environment; first login requires a change.');
 }finally{await store.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
