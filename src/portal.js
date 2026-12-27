'use strict';
const crypto=require('node:crypto');
const {schemas,academic,own,publicish,catalog,parse,reject,safeUser,today,createUser,selfProfile,z,email,password,str}=require('./domain');
const {passwordHash}=require('./security');
const uuid=()=>crypto.randomUUID();
const key=(...x)=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
const now=()=>new Date().toISOString();
const admin=u=>u.role==='Admin', hod=u=>u.role==='HOD', faculty=u=>u.role==='Faculty', student=u=>u.role==='Student';
function makePortal(store){
  // Serialize mutations in this single-process pilot; database uniqueness remains enforced.
  let pending=Promise.resolve();
  function write(fn){const p=pending.then(fn,fn);pending=p.catch(()=>{});return p;}
  async function audit(u,action,kind,id){const rid=uuid();await store.insert('audit',rid,{id:rid,actor:u.email,action,kind,target:id,createdAt:now()});}
  async function must(kind,id){const r=await store.get(kind,id);if(!r)reject(404,kind+' record not found');return r;}
  async function subjectScope(sid){const s=await must('subjects',sid);const c=await must('classes',s.classId);return {subject:s,cls:c};}
  async function assigned(u,sid){return (await store.list('allocations')).some(a=>a.facultyId===u.email&&a.subjectId===sid);}
  async function classScope(u,c){if(admin(u))return true;if(hod(u))return c.departmentId===u.departmentId;if(student(u))return c.id===u.classId;if(faculty(u)){const subjects=await store.list('subjects');const alloc=await store.list('allocations');return subjects.some(s=>s.classId===c.id&&alloc.some(a=>a.subjectId===s.id&&a.facultyId===u.email));}return false;}
  async function subjectRead(u,sid){try{const {cls}=await subjectScope(sid);return classScope(u,cls);}catch{return false;}}
  async function subjectWrite(u,sid){if(admin(u))return true;const {cls}=await subjectScope(sid);return hod(u)?cls.departmentId===u.departmentId:faculty(u)?assigned(u,sid):false;}
  async function userView(u,target){if(admin(u)||u.email===target.email)return true;if(hod(u))return !!u.departmentId&&u.departmentId===target.departmentId;if(faculty(u)&&target.role==='Student'&&target.classId){return classScope(u,await must('classes',target.classId));}return false;}
  async function canRead(u,kind,r){
    if(admin(u))return true;
    if(kind==='audit')return hod(u)&&r.actor===u.email;
    if(kind==='departments')return true;
    if(kind==='classes')return classScope(u,r);
    if(kind==='subjects')return subjectRead(u,r.id);
    if(kind==='allocations')return hod(u)?subjectRead(u,r.subjectId):faculty(u)&&r.facultyId===u.email;
    if(kind==='notices')return !r.departmentId||r.departmentId===u.departmentId;
    if(publicish.includes(kind))return true;
    if(academic.includes(kind)){
      if(student(u)){if(!(await subjectRead(u,r.subjectId)))return false;if(kind==='attendance')return r.studentId===u.email;if(kind==='results')return r.studentId===u.email&&r.status==='Published';return true;}
      if(kind==='attendance'||kind==='results')return subjectWrite(u,r.subjectId);
      return subjectRead(u,r.subjectId);
    }
    if(own.includes(kind)){
      if(r.owner===u.email)return true;
      const ownerUser=await store.get('users',r.owner);
      if(!ownerUser)return false;
      if(hod(u))return ownerUser.departmentId===u.departmentId;
      if(faculty(u)&&kind==='submissions'){const a=await store.get('assignments',r.assignmentId);return !!a&&await assigned(u,a.subjectId);}
      return false;
    }
    return false;
  }
  async function list(u,kind){
    if(!schemas[kind])reject(404,'Unknown module');
    const all=await store.list(kind);const result=[];
    for(const r of all)if(await canRead(u,kind,r))result.push(r);
    return result.sort((a,b)=>(b.createdAt||'').localeCompare(a.createdAt||''));
  }
  async function canWrite(u,kind,d){
    if(kind==='audit')return false;
    if(catalog.includes(kind))return admin(u);
    if(academic.includes(kind))return subjectWrite(u,d.subjectId);
    if(kind==='notices')return admin(u)||(hod(u)&&d.departmentId===u.departmentId);
    if(publicish.includes(kind))return admin(u);
    if(own.includes(kind))return student(u);
    return false;
  }
  async function verifyUserScope(d){
    if(d.role==='Admin'){if(d.departmentId||d.classId)reject(400,'Admin must not be assigned to a department or class');return;}
    if(!d.departmentId)reject(400,'Department is required');
    await must('departments',d.departmentId);
    if(d.role==='Student'){if(!d.classId)reject(400,'Class is required for students');const c=await must('classes',d.classId);if(c.departmentId!==d.departmentId)reject(400,'Class does not belong to department');}
    else if(d.classId)reject(400,'Only students have a home class; allocate faculty to subjects instead');
  }
  async function createAccount(actor,raw,{bootstrap=false,demo=false}={}){
    const d=parse(createUser,raw);
    if(!bootstrap&&!admin(actor))reject(403,'Only admins can provision accounts');
    await verifyUserScope(d);
    if((await store.list('users')).some(x=>x.rollNumber.toLowerCase()===d.rollNumber.toLowerCase()))reject(409,'College ID already exists');
    const {password:plain,...details}=d;
    const record={...details,id:d.email,passwordHash:await passwordHash(plain),active:true,mustChange:!demo,authVersion:1,createdAt:now()};
    if(!(await store.insert('users',record.id,record)))reject(409,'Email already exists');
    if(!bootstrap)await audit(actor,'create','users',record.id);
    return safeUser(record);
  }
  async function updateAccount(actor,targetEmail,raw){
    if(!admin(actor))reject(403,'Only admins can manage accounts');
    const current=await must('users',targetEmail);
    const body=parse(z.object({active:z.boolean().optional(),password:password.optional(),departmentId:str().optional(),classId:z.string().max(120).optional()}).strict(),raw);
    if(actor.email===targetEmail&&(body.active===false||body.password))reject(400,'Use the profile password form for your own account');
    if(current.role==='Admin'&&body.active===false){const active=(await store.list('users')).filter(u=>u.role==='Admin'&&u.active);if(active.length<=1)reject(400,'At least one active administrator is required');}
    if(body.departmentId!==undefined||body.classId!==undefined)await verifyUserScope({...current,...body});
    const {password:plain,...fields}=body;
    const next={...current,...fields,authVersion:current.authVersion+1,updatedAt:now()};
    if(plain){next.passwordHash=await passwordHash(plain);next.mustChange=true;}
    await store.update('users',targetEmail,next);await audit(actor,'update','users',targetEmail);return safeUser(next);
  }
  async function listUsers(u){const result=[];for(const x of await store.list('users'))if(await userView(u,x)){const y=safeUser(x);if(!admin(u)&&x.email!==u.email){delete y.phone;delete y.authVersion;delete y.mustChange;}result.push(y);}return result;}
  async function checkFile(u,f){if(!f)return;const stored=await must('files',f.id);if(stored.owner!==u.email||stored.filename!==f.filename)reject(403,'File not owned by this account');}
  async function validateRelation(u,kind,d){
    if(kind==='classes')await must('departments',d.departmentId);
    if(kind==='subjects')await must('classes',d.classId);
    if(kind==='allocations'){const f=await must('users',d.facultyId);const {cls}=await subjectScope(d.subjectId);if(f.role!=='Faculty'||!f.active||f.departmentId!==cls.departmentId)reject(400,'Faculty must belong to the subject department');}
    if(academic.includes(kind)){const {subject}=await subjectScope(d.subjectId);if(kind==='attendance'||kind==='results'){const s=await must('users',d.studentId);if(!s.active||s.role!=='Student'||s.classId!==subject.classId)reject(400,'Student is not in the assigned class');}}
    if(kind==='notices'&&d.departmentId)await must('departments',d.departmentId);
    if(kind==='submissions'){const a=await must('assignments',d.assignmentId);if(!(await canRead(u,'assignments',a)))reject(403,'Assignment is outside your class');if(a.due<today())reject(409,'Assignment deadline passed');}
    if(kind==='applications'){const j=await must('jobs',d.jobId);if(j.deadline<today())reject(409,'Application deadline passed');}
    if(kind==='registrations'){const e=await must('events',d.eventId);if(e.date<today())reject(409,'Event is over');const count=(await store.list('registrations')).filter(r=>r.eventId===e.id).length;if(count>=e.capacity)reject(409,'Event registration is full');}
    await checkFile(u,d.file);
  }
  function recordId(kind,d,u){
    if(kind==='attendance')return key(kind,d.studentId,d.subjectId,d.date);
    if(kind==='results')return key(kind,d.studentId,d.subjectId,d.assessment.toLowerCase());
    if(kind==='allocations')return key(kind,d.facultyId,d.subjectId);
    if(kind==='applications')return key(kind,u.email,d.jobId);
    if(kind==='registrations')return key(kind,u.email,d.eventId);
    if(kind==='submissions')return key(kind,u.email,d.assignmentId);
    if(kind==='departments')return key(kind,d.code.toLowerCase());
    if(kind==='subjects')return key(kind,d.classId,d.code.toLowerCase());
    if(kind==='classes')return key(kind,d.departmentId,d.year,d.semester,d.section.toLowerCase());
    return uuid();
  }
  const editable=['departments','classes','subjects','notices','events','jobs','buses','timetable','assignments','notes','attendance','results'];
  async function create(u,kind,raw){
    if(!schemas[kind]||kind==='audit')reject(404,'Unknown module');
    const d=parse(schemas[kind],raw);
    if(!(await canWrite(u,kind,d)))reject(403,'You cannot create records in this module');
    await validateRelation(u,kind,d);
    const rid=recordId(kind,d,u);
    const r={...d,id:rid,owner:u.email,createdAt:now(),updatedAt:now()};
    if(kind==='results')r.status='Draft';
    if(['leave','helpdesk','certificates','applications','submissions'].includes(kind))r.status='Pending';
    if(!(await store.insert(kind,rid,r)))reject(409,'This record already exists');
    await audit(u,'create',kind,rid);return r;
  }
  async function edit(u,kind,rid,raw){
    if(!editable.includes(kind))reject(403,'Editing disabled for this record type');
    const old=await must(kind,rid);if(!(await canRead(u,kind,old))||!(await canWrite(u,kind,old)))reject(403,'Access denied');
    if(kind==='results'&&old.status==='Published')reject(409,'Published marks must be reopened by an administrator');
    const d=parse(schemas[kind],raw);if(!(await canWrite(u,kind,d)))reject(403,'Destination outside your permissions');
    for(const fld of ['studentId','subjectId','departmentId','classId','date','assessment','code','year','semester','section'])if(fld in old&&fld in d&&old[fld]!==d[fld])reject(400,'Identity fields are immutable: '+fld);
    // An unchanged attachment is already authorized; validate separately for new files.
    if(d.file?.id===old.file?.id){await validateRelation(u,kind,{...d,file:undefined});}else await validateRelation(u,kind,d);
    if(kind==='events'&&d.capacity<(await store.list('registrations')).filter(x=>x.eventId===rid).length)reject(409,'Capacity below existing registrations');
    const r={...d,id:rid,owner:old.owner,createdAt:old.createdAt,updatedAt:now(),...(old.status?{status:old.status}:{})};
    await store.update(kind,rid,r);await audit(u,'edit',kind,rid);return r;
  }
  async function remove(u,kind,rid){
    const r=await must(kind,rid);
    if(!(await canRead(u,kind,r)))reject(403,'Access denied');
    const allowed=kind==='registrations'?student(u)&&r.owner===u.email:editable.includes(kind)&&await canWrite(u,kind,r);
    if(!allowed)reject(403,'Deletion not allowed');
    if(kind==='results'&&r.status==='Published')reject(409,'Cannot delete published results');
    if(['departments','classes','subjects','events','jobs','assignments'].includes(kind)){
      const refs={departments:['classes','users','notices'],classes:['users','subjects'],subjects:['allocations','attendance','results','notes','assignments','timetable'],events:['registrations'],jobs:['applications'],assignments:['submissions']}[kind];
      const property={departments:'departmentId',classes:'classId',subjects:'subjectId',events:'eventId',jobs:'jobId',assignments:'assignmentId'}[kind];
      for(const bucket of refs)if((await store.list(bucket)).some(x=>x[property]===rid))reject(409,'Referenced records exist; remove those first');
    }
    await store.delete(kind,rid);await audit(u,'delete',kind,rid);
  }
  async function transition(u,kind,rid,raw){
    const r=await must(kind,rid);if(!(await canRead(u,kind,r)))reject(403,'Access denied');
    const b=parse(z.object({status:str(50),comment:z.string().trim().max(1000).default('')}).strict(),raw);
    let allowed=false;
    if(kind==='results'){
      if(b.status==='Submitted'&&r.status==='Draft'&&await subjectWrite(u,r.subjectId))allowed=true;
      if((admin(u)||hod(u))&&await subjectWrite(u,r.subjectId)&&r.status==='Submitted'&&['Published','Draft'].includes(b.status))allowed=true;
      if(admin(u)&&r.status==='Published'&&b.status==='Draft')allowed=true;
    }else if(['leave','helpdesk','certificates','applications'].includes(kind)&&(admin(u)||hod(u))&&['Approved','Rejected','Resolved'].includes(b.status))allowed=true;
    else if(kind==='submissions'&&(admin(u)||hod(u)||faculty(u))&&['Reviewed','Returned'].includes(b.status))allowed=true;
    if(!allowed)reject(403,'Invalid or unauthorized status transition');
    const next={...r,status:b.status,reviewComment:b.comment,reviewedBy:u.email,updatedAt:now()};
    await store.update(kind,rid,next);await audit(u,'status:'+b.status,kind,rid);return next;
  }
  async function download(u,fid){
    const f=await must('files',fid);
    if(f.owner===u.email||admin(u))return f;
    for(const kind of ['notes','assignments','submissions','applications']){
      for(const r of (await store.list(kind)).filter(r=>r.file?.id===fid))if(await canRead(u,kind,r))return f;
    }
    reject(403,'File access denied');
  }
  async function overview(u){
    const users=await listUsers(u), attendance=await list(u,'attendance'), results=await list(u,'results'), notes=await list(u,'notes'), events=await list(u,'events'), jobs=await list(u,'jobs'), notices=await list(u,'notices');
    const counted=attendance.filter(a=>a.status!=='Excused');
    return {students:users.filter(x=>x.role==='Student'&&x.active).length,faculty:users.filter(x=>x.role==='Faculty'&&x.active).length,attendance:counted.length?Math.round(100*counted.filter(x=>['Present','Late'].includes(x.status)).length/counted.length):null,attendanceRecords:attendance.length,publishedResults:results.filter(x=>x.status==='Published').length,notes:notes.length,events:events.filter(e=>e.date>=today()).length,jobs:jobs.filter(j=>j.deadline>=today()).length,notices:notices.slice(0,8),attendanceBreakdown:Object.fromEntries(['Present','Absent','Late','Excused'].map(s=>[s,attendance.filter(r=>r.status===s).length]))};
  }
  async function assistant(u,q){
    const low=q.toLowerCase(),stats=await overview(u);
    if(/attend/.test(low))return stats.attendance===null?'No attendance records are available in your permitted scope.':'Attendance is '+stats.attendance+'% across '+stats.attendanceRecords+' records in your permitted scope.';
    if(/result|mark|grade/.test(low))return 'Published results available in your permitted scope: '+stats.publishedResults+'. Open Results for details.';
    if(/job|placement|internship/.test(low))return 'There are '+stats.jobs+' open placement notices. Open Placement to review eligibility and apply.';
    if(/event/.test(low))return 'There are '+stats.events+' upcoming campus events. Open Events for dates and registration.';
    if(/note|material/.test(low))return 'There are '+stats.notes+' accessible study materials. Open Notes to download them.';
    if(/time.?table|schedule/.test(low)){const items=await list(u,'timetable');return items.length?items.map(x=>x.weekday+' '+x.start+'–'+x.end+' • '+x.room).slice(0,10).join('\n'):'There are no timetable entries in your scope.';}
    if(/notice|announcement/.test(low))return stats.notices.length?stats.notices.map(x=>x.title+': '+x.message.slice(0,350)).join('\n'):'No notices in your scope.';
    if(/bus|transport/.test(low)){const items=await list(u,'buses');return items.length?items.map(x=>x.name+' • '+x.route+' • '+x.departure).slice(0,10).join('\n'):'No published transport schedules.';}
    return 'I can check your attendance, results, study materials, placement notices, events, timetable, announcements and bus schedules. I only use records you are allowed to see. This is a rules-based campus assistant, not a generative AI service.';
  }
  return {write,audit,must,list,listUsers,createAccount,updateAccount,create,edit,remove,transition,download,overview,assistant,canRead};
}
module.exports={makePortal,uuid,now};
