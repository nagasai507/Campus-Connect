'use strict';
const crypto=require('node:crypto');
const bcrypt=require('bcryptjs');
const {reject}=require('./domain');
const COOKIE='campus_session';
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const token=()=>crypto.randomBytes(32).toString('base64url');
const passwordHash=p=>bcrypt.hash(p,12);
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split('=')).filter(a=>a.length===2));}
function wrap(fn){return (req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);}
function makeSecurity(store,{secure=false,origin}) {
  const ttl=8*60*60*1000;
  const cookieOpts={httpOnly:true,secure,sameSite:'strict',path:'/',maxAge:ttl};
  async function session(req,res,next) {
    const raw=cookies(req)[COOKIE];
    if(!raw||!/^[-_A-Za-z0-9]{43}$/.test(raw))return next();
    const hash=sha(raw);const s=await store.get('sessions',hash);
    if(!s||s.expiresAt<Date.now()){if(s)await store.delete('sessions',hash);return next();}
    const u=await store.get('users',s.email);
    if(!u?.active||u.authVersion!==s.version){await store.delete('sessions',hash);return next();}
    req.user=u;req.session=s;req.sessionHash=hash;next();
  }
  async function start(req,res,user){
    if(req.sessionHash)await store.delete('sessions',req.sessionHash);
    // Keep only current sessions; the expiry is also enforced on read.
    for(const s of (await store.list('sessions')).filter(s=>s.expiresAt<Date.now()||s.email===user.email))await store.delete('sessions',s.id);
    const raw=token(), id=sha(raw), csrf=token();
    await store.insert('sessions',id,{id,email:user.email,version:user.authVersion,csrf,expiresAt:Date.now()+ttl});
    res.cookie(COOKIE,raw,cookieOpts);
    return csrf;
  }
  async function end(req,res){if(req.sessionHash)await store.delete('sessions',req.sessionHash);res.clearCookie(COOKIE,{httpOnly:true,secure,sameSite:'strict',path:'/'});}
  function originCheck(req,res,next){
    if(['GET','HEAD','OPTIONS'].includes(req.method))return next();
    const actual=req.get('origin'), expected=origin||req.protocol+'://'+req.get('host');
    if(actual&&actual!==expected)return next(Object.assign(new Error('Cross-origin write blocked'),{status:403}));
    if(req.get('sec-fetch-site')==='cross-site')return next(Object.assign(new Error('Cross-site write blocked'),{status:403}));
    next();
  }
  function auth(req,res,next){if(!req.user)return next(Object.assign(new Error('Sign in required'),{status:401}));if(req.user.mustChange&&!['/me','/password','/logout'].includes(req.path))return next(Object.assign(new Error('Change your temporary password first.'),{status:403}));next();}
  function csrf(req,res,next){if(['GET','HEAD','OPTIONS'].includes(req.method))return next();if(!req.session||req.get('x-csrf-token')!==req.session.csrf)return next(Object.assign(new Error('Invalid session token'),{status:403}));next();}
  function allow(...roles){return (req,res,next)=>roles.includes(req.user?.role)?next():next(Object.assign(new Error('Access denied'),{status:403}));}
  return {session:wrap(session),start,end,originCheck,auth,csrf,allow};
}
module.exports={makeSecurity,passwordHash,sha,token,wrap,bcrypt};
