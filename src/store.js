'use strict';
const mongoose=require('mongoose');
const {DatabaseSync}=require('node:sqlite');
const fs=require('node:fs');
const path=require('node:path');
// The demo database is explicit; in production there is never a local fallback.
async function openStore({demo=false,filename,uri}) {
  if(demo) {
    fs.mkdirSync(path.dirname(filename),{recursive:true});
    const db=new DatabaseSync(filename);
    db.exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; CREATE TABLE IF NOT EXISTS documents (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(kind,id));');
    const get=db.prepare('SELECT data FROM documents WHERE kind=? AND id=?');
    const list=db.prepare('SELECT data FROM documents WHERE kind=?');
    const insert=db.prepare('INSERT INTO documents (kind,id,data) VALUES (?,?,?)');
    const put=db.prepare('UPDATE documents SET data=? WHERE kind=? AND id=?');
    const del=db.prepare('DELETE FROM documents WHERE kind=? AND id=?');
    return {
      mode:'SQLite demo',
      async get(kind,id){const row=get.get(kind,id);return row?JSON.parse(row.data):null;},
      async list(kind){return list.all(kind).map(r=>JSON.parse(r.data));},
      async insert(kind,id,value){try{insert.run(kind,id,JSON.stringify(value));return true;}catch(e){if(String(e.message).includes('UNIQUE'))return false;throw e;}},
      async update(kind,id,value){return put.run(JSON.stringify(value),kind,id).changes===1;},
      async delete(kind,id){return del.run(kind,id).changes===1;},
      async close(){db.close();}
    };
  }
  if(!uri)throw new Error('MONGODB_URI is required outside demo mode.');
  const connection=await mongoose.createConnection(uri,{serverSelectionTimeoutMS:10000}).asPromise();
  const schema=new mongoose.Schema({kind:{type:String,required:true},key:{type:String,required:true},value:{type:mongoose.Schema.Types.Mixed,required:true}},{collection:'campus_v2_documents',minimize:false,versionKey:false});
  schema.index({kind:1,key:1},{unique:true});
  const Doc=connection.model('CampusDocument',schema);
  await Doc.init();
  return {
    mode:'MongoDB',
    async get(kind,id){return (await Doc.findOne({kind,key:id}).lean())?.value||null;},
    async list(kind){return (await Doc.find({kind}).lean()).map(r=>r.value);},
    async insert(kind,id,value){try{await Doc.create({kind,key:id,value});return true;}catch(e){if(e.code===11000)return false;throw e;}},
    async update(kind,id,value){return (await Doc.updateOne({kind,key:id},{$set:{value}})).matchedCount===1;},
    async delete(kind,id){return (await Doc.deleteOne({kind,key:id})).deletedCount===1;},
    async close(){await connection.close();}
  };
}
module.exports={openStore};
