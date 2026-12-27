'use strict';
const {z}=require('zod');
const str=(max=120)=>z.string().trim().min(1).max(max);
const opt=(max=120)=>z.string().trim().max(max).default('');
const id=str(120);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return !isNaN(+d)&&d.toISOString().slice(0,10)===s;},'Invalid date');
const time=z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const email=z.email().max(254).transform(s=>s.toLowerCase());
const roles=['Student','Faculty','HOD','Admin']; const role=z.enum(roles);
const password=z.string().min(12).max(72).refine(s=>Buffer.byteLength(s)<=72,'Password must be at most 72 UTF-8 bytes');
const file=z.object({id,filename:str(120)}).strict();
const optionalFile=file.optional();
const schemas={
  departments:z.object({name:str(),code:str(15)}).strict(),
  classes:z.object({name:str(),departmentId:id,year:z.coerce.number().int().min(1).max(6),semester:z.coerce.number().int().min(1).max(12),section:str(20)}).strict(),
  subjects:z.object({name:str(),code:str(20),classId:id,credits:z.coerce.number().min(0).max(20)}).strict(),
  allocations:z.object({facultyId:email,subjectId:id}).strict(),
  attendance:z.object({studentId:email,subjectId:id,date:day,status:z.enum(['Present','Absent','Late','Excused'])}).strict(),
  results:z.object({studentId:email,subjectId:id,assessment:str(80),marks:z.coerce.number().min(0).max(10000),maximum:z.coerce.number().positive().max(10000)}).strict().refine(v=>v.marks<=v.maximum,'Marks cannot exceed maximum'),
  notes:z.object({title:str(),subjectId:id,description:opt(2000),file}).strict(),
  notices:z.object({title:str(),message:str(4000),departmentId:opt(),date:day}).strict(),
  events:z.object({title:str(),description:str(2000),date:day,time,location:str(),capacity:z.coerce.number().int().positive().max(100000)}).strict(),
  jobs:z.object({company:str(),title:str(),description:str(4000),deadline:day,location:str(),eligibility:opt(500)}).strict(),
  buses:z.object({name:str(),route:str(500),departure:time,contact:opt(80)}).strict(),
  timetable:z.object({subjectId:id,weekday:z.enum(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']),start:time,end:time,room:str(80)}).strict().refine(v=>v.start<v.end,'End must be after start'),
  assignments:z.object({title:str(),subjectId:id,instructions:str(4000),due:day,file:optionalFile}).strict(),
  submissions:z.object({assignmentId:id,answer:opt(8000),file:optionalFile}).strict().refine(v=>v.answer||v.file,'Add a response or file'),
  leave:z.object({from:day,to:day,reason:str(1000)}).strict().refine(v=>v.from<=v.to,'End date must not precede start date'),
  helpdesk:z.object({title:str(),message:str(3000),category:z.enum(['Academic','Technical','Administrative','Other'])}).strict(),
  certificates:z.object({type:z.enum(['Bonafide','Transcript','Course Completion','Other']),reason:str(1000)}).strict(),
  applications:z.object({jobId:id,coverLetter:str(3000),file}).strict(),
  registrations:z.object({eventId:id}).strict(),
  audit:z.never()
};
const academic=['attendance','results','notes','assignments','timetable'];
const own=['submissions','leave','helpdesk','certificates','applications','registrations'];
const publicish=['notices','events','jobs','buses'];
const catalog=['departments','classes','subjects','allocations'];
const createUser=z.object({email,name:str(),password,role,rollNumber:str(40),departmentId:opt(),classId:opt(),phone:opt(30)}).strict();
const selfProfile=z.object({name:str(),phone:opt(30)}).strict();
const login=z.object({email,password:z.string().min(1).max(200)}).strict();
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function parse(schema,value){const p=schema.safeParse(value);if(!p.success){const e=new Error(p.error.issues.map(i=>[i.path.join('.'),i.message].filter(Boolean).join(': ')).join('; '));e.status=400;throw e;}return p.data;}
function reject(status,message){const e=new Error(message);e.status=status;throw e;}
function safeUser(u){if(!u)return null;const {passwordHash,...rest}=u;return rest;}
module.exports={schemas,roles,role,password,createUser,selfProfile,login,academic,own,publicish,catalog,parse,reject,safeUser,today,email,str,opt,z};
