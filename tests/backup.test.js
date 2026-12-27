'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const os=require('node:os');const crypto=require('node:crypto');
const {openStore}=require('../src/store');const {snapshot,restore}=require('../src/backup');
test('encrypted backup and restore; no sessions, wrong key and nonempty target rejected',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'campus-backup-'));const a=await openStore({demo:true,filename:path.join(dir,'a.sqlite')}),b=await openStore({demo:true,filename:path.join(dir,'b.sqlite')});const k=crypto.randomBytes(32).toString('hex');
 try{await a.insert('users','dummy',{id:'dummy',name:'Private synthetic secret'});await a.insert('sessions','auth',{id:'auth'});const s=await snapshot(a,k);assert.ok(!s.includes('Private synthetic secret'));await assert.rejects(restore(b,s,crypto.randomBytes(32).toString('hex')));assert.equal(await restore(b,s,k),1);assert.equal((await b.get('users','dummy')).name,'Private synthetic secret');assert.equal(await b.get('sessions','auth'),null);await assert.rejects(restore(b,s,k));}finally{await a.close();await b.close();fs.rmSync(dir,{recursive:true,force:true});}
});
