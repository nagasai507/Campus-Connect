'use strict';
const crypto=require('node:crypto');
const {schemas}=require('./domain');
const kinds=['users',...Object.keys(schemas),'files','practice','meta'];
function backupKey(hex){if(!/^[0-9a-fA-F]{64}$/.test(hex||''))throw Error('BACKUP_KEY must be 64 hex characters (32 random bytes).');return Buffer.from(hex,'hex');}
async function snapshot(store,hex){
 const all={version:2,createdAt:new Date().toISOString(),records:{}};
 for(const kind of kinds)all.records[kind]=await store.list(kind);
 const key=backupKey(hex),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from('CampusConnect backup v2'));
 const enc=Buffer.concat([cipher.update(JSON.stringify(all),'utf8'),cipher.final()]);
 return JSON.stringify({format:'campusconnect-v2-aes256-gcm',iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:enc.toString('base64')});
}
async function restore(store,serialized,hex){
 const envelope=JSON.parse(serialized);if(envelope.format!=='campusconnect-v2-aes256-gcm')throw Error('Unknown backup format');
 const decipher=crypto.createDecipheriv('aes-256-gcm',backupKey(hex),Buffer.from(envelope.iv,'base64'));decipher.setAAD(Buffer.from('CampusConnect backup v2'));decipher.setAuthTag(Buffer.from(envelope.tag,'base64'));
 const data=JSON.parse(Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext,'base64')),decipher.final()]).toString('utf8'));
 if(data.version!==2)throw Error('Unsupported backup version');
 for(const kind of kinds)if((await store.list(kind)).length)throw Error('Restore target is not empty. Choose a new database.');
 // Sessions are intentionally not exported. Force fresh sign-in after recovery.
 for(const kind of kinds){const records=data.records[kind];if(!Array.isArray(records))throw Error('Invalid backup records: '+kind);for(const r of records){const id=kind==='meta'&&r.ready?'demo-seed-v2':r.id;if(typeof id!=='string'||!id.length)throw Error('Invalid record identity');}}
 for(const kind of kinds)for(const r of data.records[kind]){const id=kind==='meta'&&r.ready?'demo-seed-v2':r.id;if(!await store.insert(kind,id,r))throw Error('Duplicate when restoring '+kind);}
 return Object.values(data.records).reduce((n,v)=>n+v.length,0);
}
module.exports={snapshot,restore};
