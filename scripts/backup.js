'use strict';
require('dotenv').config({quiet:true});
const fs=require('node:fs');const path=require('node:path');
const {openStore}=require('../src/store');const {snapshot,restore}=require('../src/backup');
(async()=>{
 const [action,filename]=process.argv.slice(2);if(!['backup','restore'].includes(action)||!filename)throw Error('Usage: node scripts/backup.js backup|restore /path/file.enc');
 const demo=process.env.DEMO_MODE==='true';const store=await openStore({demo,filename:path.resolve(process.env.DEMO_DB||'data/demo.sqlite'),uri:process.env.MONGODB_URI});
 try{if(action==='backup'){const blob=await snapshot(store,process.env.BACKUP_KEY);fs.writeFileSync(filename,blob,{flag:'wx',mode:0o600});console.log('Encrypted backup written. Keep key and backup in separate secure locations.');}else {const count=await restore(store,fs.readFileSync(filename,'utf8'),process.env.BACKUP_KEY);console.log('Restored '+count+' records into empty target. Validate before switching production.');}}
 finally{await store.close();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
