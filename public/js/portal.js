'use strict';
const $=s=>document.querySelector(s), el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const append=(node,...children)=>{for(const c of children.flat())if(c)node.append(c);return node;};
let me,csrf,demo,modules={},rows=[],page=1,section='dashboard',formHandler=null;
const cache={}; const pageSize=15;
const field=(key,label,type='text',options)=>({key,label,type,options});
const F=field, ref=(key,label,source)=>F(key,label,'ref',source), choice=(key,label,options)=>F(key,label,'select',options);
const S={
 departments:{label:'Departments',icon:'building-columns',group:'Administration',fields:[F('name','Department name'),F('code','Code')],cols:['name','code']},
 classes:{label:'Classes & semesters',icon:'layer-group',group:'Administration',fields:[F('name','Class name'),ref('departmentId','Department','departments'),F('year','Year','number'),F('semester','Semester','number'),F('section','Section')],cols:['name','departmentId','year','semester','section']},
 subjects:{label:'Subjects & credits',icon:'book',group:'Administration',fields:[F('name','Subject'),F('code','Subject code'),ref('classId','Class','classes'),F('credits','Credits','number')],cols:['name','code','classId','credits']},
 allocations:{label:'Faculty allocations',icon:'chalkboard-user',group:'Administration',fields:[ref('facultyId','Faculty','faculty'),ref('subjectId','Subject','subjects')],cols:['facultyId','subjectId']},
 users:{label:'Account management',icon:'users-gear',group:'Administration',fields:[F('name','Full name'),F('email','College email','email'),F('rollNumber','College ID'),choice('role','Role',['Student','Faculty','HOD','Admin']),ref('departmentId','Department (not for Admin)','departments'),ref('classId','Home class (Students only)','classes'),F('phone','Phone (optional)'),F('password','Temporary password (12+ characters)','password')],cols:['name','email','role','rollNumber','departmentId','classId','active']},
 attendance:{label:'Attendance',icon:'calendar-check',group:'Academics',fields:[ref('studentId','Student','students'),ref('subjectId','Subject','subjects'),F('date','Date','date'),choice('status','Status',['Present','Absent','Late','Excused'])],cols:['studentId','subjectId','date','status']},
 results:{label:'Results & marks',icon:'graduation-cap',group:'Academics',fields:[ref('studentId','Student','students'),ref('subjectId','Subject','subjects'),F('assessment','Assessment'),F('marks','Marks','number'),F('maximum','Maximum marks','number')],cols:['studentId','subjectId','assessment','marks','maximum','status']},
 notes:{label:'Notes & materials',icon:'book-open',group:'Academics',fields:[F('title','Title'),ref('subjectId','Subject','subjects'),F('description','Description','textarea'),F('file','Upload PDF, TXT or CSV','file')],cols:['title','subjectId','description','file']},
 timetable:{label:'Timetable',icon:'calendar-days',group:'Academics',fields:[ref('subjectId','Subject','subjects'),choice('weekday','Day',['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']),F('start','Start time','time'),F('end','End time','time'),F('room','Room')],cols:['subjectId','weekday','start','end','room']},
 assignments:{label:'Assignments',icon:'clipboard-list',group:'Academics',fields:[F('title','Title'),ref('subjectId','Subject','subjects'),F('instructions','Instructions','textarea'),F('due','Due date','date'),F('file','Optional attachment','file')],cols:['title','subjectId','instructions','due','file']},
 submissions:{label:'Submissions',icon:'file-circle-check',group:'Academics',fields:[ref('assignmentId','Assignment','assignments'),F('answer','Response','textarea'),F('file','Optional attachment','file')],cols:['assignmentId','owner','answer','file','status','reviewComment']},
 notices:{label:'Notices',icon:'bullhorn',group:'Campus',fields:[F('title','Title'),F('message','Message','textarea'),ref('departmentId','Department (blank = all)','departments'),F('date','Date','date')],cols:['title','message','departmentId','date']},
 events:{label:'Events',icon:'calendar-days',group:'Campus',fields:[F('title','Event'),F('description','Details','textarea'),F('date','Date','date'),F('time','Time (IST)','time'),F('location','Venue'),F('capacity','Capacity','number')],cols:['title','description','date','time','location','capacity']},
 registrations:{label:'Event registrations',icon:'clipboard-check',group:'Campus',fields:[ref('eventId','Event','events')],cols:['eventId','owner','createdAt']},
 jobs:{label:'Placement',icon:'briefcase',group:'Career',fields:[F('company','Company'),F('title','Role'),F('description','Description','textarea'),F('deadline','Deadline','date'),F('location','Location'),F('eligibility','Eligibility','textarea')],cols:['company','title','description','deadline','location','eligibility']},
 applications:{label:'Applications',icon:'file-lines',group:'Career',fields:[ref('jobId','Job','jobs'),F('coverLetter','Cover letter','textarea'),F('file','Resume PDF','file')],cols:['jobId','owner','coverLetter','file','status','reviewComment']},
 buses:{label:'Bus routes',icon:'bus',group:'Campus',fields:[F('name','Bus'),F('route','Route & stops','textarea'),F('departure','Departure (IST)','time'),F('contact','Office contact')],cols:['name','route','departure','contact'],description:'Published route information only, not live GPS tracking.'},
 leave:{label:'Leave requests',icon:'calendar-minus',group:'Requests',fields:[F('from','Start date','date'),F('to','End date','date'),F('reason','Reason','textarea')],cols:['owner','from','to','reason','status','reviewComment']},
 helpdesk:{label:'Helpdesk',icon:'headset',group:'Requests',fields:[F('title','Issue'),F('message','Details','textarea'),choice('category','Category',['Academic','Technical','Administrative','Other'])],cols:['owner','title','message','category','status','reviewComment']},
 certificates:{label:'Certificate requests',icon:'certificate',group:'Requests',fields:[choice('type','Certificate type',['Bonafide','Transcript','Course Completion','Other']),F('reason','Reason','textarea')],cols:['owner','type','reason','status','reviewComment']},
 audit:{label:'Audit log',icon:'shield-halved',group:'Administration',cols:['actor','action','kind','target','createdAt']}
};
const references={departmentId:'departments',classId:'classes',subjectId:'subjects',facultyId:'faculty',studentId:'students',assignmentId:'assignments',jobId:'jobs',eventId:'events',owner:'users'};
const pathMap={dashboard:'dashboard',attendance:'attendance',results:'results',notes:'notes',events:'events',bus:'buses',chatbot:'assistant',placement:'jobs',analytics:'analytics',profile:'profile'};
const human=s=>s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/Id$/,'').replace(/^./,x=>x.toUpperCase());
function info(t){const x=$('#toast');x.textContent=t;x.style.display='block';clearTimeout(info.timer);info.timer=setTimeout(()=>x.style.display='none',5000);}
async function api(path,method='GET',body){
  let options={method,headers:{}};if(method!=='GET')options.headers['x-csrf-token']=csrf;
  if(body instanceof FormData)options.body=body;else if(body!==undefined){options.headers['Content-Type']='application/json';options.body=JSON.stringify(body);}
  const r=await fetch('/api'+path,options);let json;try{json=await r.json();}catch{throw Error('Unexpected server response');}
  if(r.status===401){location.href='/login.html';throw Error('Session expired');}if(!r.ok)throw Error(json.message||'Request failed');return json;
}
const isAdmin=()=>me.role==='Admin',isHod=()=>me.role==='HOD',isFaculty=()=>me.role==='Faculty',isStudent=()=>me.role==='Student';
const academy=['attendance','results','notes','timetable','assignments'];
function visible(k){if(['departments','classes','subjects','allocations','users'].includes(k))return isAdmin()||isHod()||(isFaculty()&&['allocations','users','subjects','classes'].includes(k));if(k==='audit')return isAdmin()||isHod();if(isFaculty()&&['leave','certificates','helpdesk','applications','registrations'].includes(k))return false;return true;}
function canCreate(k){if(k==='audit')return false;if(['departments','classes','subjects','allocations','users','events','jobs','buses'].includes(k))return isAdmin();if(k==='notices')return isAdmin()||isHod();if(academy.includes(k))return isAdmin()||isHod()||isFaculty();return isStudent()&&['submissions','leave','helpdesk','certificates','applications','registrations'].includes(k);}
function action(label,fn,style='secondary'){let b=el('button',label,style);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn();}catch(e){info(e.message);}finally{b.disabled=false;}});return b;}
async function getList(k,force=false){
  if(k==='faculty'||k==='students'){const a=await getList('users',force);return a.filter(x=>x.role===(k==='faculty'?'Faculty':'Student')&&x.active);}
  if(!force&&cache[k])return cache[k];const q=k==='users'?await api('/users'):await api('/records/'+k);return cache[k]=q.users||q.records;
}
function nameOf(v,source){const r=(source==='students'||source==='faculty'?cache.users:cache[source]||[])?.find(x=>x.id===v||x.email===v);return r?(r.name||r.title||r.code||r.company||v):v||'All';}
function linkFor(file){if(!file?.id)return el('span','—');let a=el('a',file.filename,'file');a.href='/api/files/'+encodeURIComponent(file.id);a.download=file.filename;return a;}
function display(k,v){if(v===null||v===undefined||v==='')return el('span','—','muted');if(k==='file')return linkFor(v);if(k==='status')return el('span',v,'badge');if(references[k])return el('span',nameOf(v,references[k]));return el('span',typeof v==='boolean'?(v?'Active':'Inactive'):String(v));}
function intro(title,desc,btn){const h=el('div',undefined,'page-head');append(h,append(el('div',undefined,'page-intro'),el('h1',title),el('p',desc||'')),btn);return h;}
function nav(){
  const root=$('#nav');root.replaceChildren();const menu=(k,label,icon)=>{const a=el('a');a.href=k==='dashboard'?'/dashboard.html':k==='profile'?'/profile.html':'/portal.html#'+k;a.classList.toggle('active',section===k);const glyphs={'chart-simple':'▤','calendar-check':'✓','graduation-cap':'◇','book-open':'▣','calendar-days':'▦','clipboard-list':'☷','file-circle-check':'▱','bullhorn':'◌','clipboard-check':'☑','bus':'⇄','briefcase':'▰','file-lines':'▧','calendar-minus':'−','headset':'◉','certificate':'☆','building-columns':'▥','layer-group':'▱','book':'▤','chalkboard-user':'◈','users-gear':'⚙','shield-halved':'◩','chart-line':'↗','robot':'✧','user':'●'};const i=el('span',glyphs[icon]||'•');i.setAttribute('aria-hidden','true');append(a,i,el('span',label));root.append(append(el('li'),a));};
  menu('dashboard','Dashboard','chart-simple');if(!me.mustChange){let group='';for(const [k,c] of Object.entries(S).sort((a,b)=>['Academics','Campus','Career','Requests','Administration'].indexOf(a[1].group)-['Academics','Campus','Career','Requests','Administration'].indexOf(b[1].group))){if(!visible(k))continue;if(c.group!==group){group=c.group;root.append(el('li',group,'side-group'));}menu(k,c.label,c.icon);}menu('practice','Placement practice','book');menu('analytics','Analytics','chart-line');menu('assistant','Campus assistant','robot');}menu('profile','Profile & security','user');
}
function route(){const name=location.pathname.split('/').pop()?.replace('.html','');return location.hash.slice(1)||pathMap[name]||'dashboard';}
function go(k){location.href='/portal.html#'+k;}
async function change(){section=me.mustChange?'profile':route();if(!S[section]&&!['dashboard','profile','analytics','assistant','practice'].includes(section))section='dashboard';if(S[section]&&!visible(section))section='dashboard';page=1;$('#search').value='';nav();$('#sidebar').classList.remove('open');await render();}
function exportCsv(){const cfg=S[section];const quote=v=>{let s=typeof v==='object'&&v!==null?(v.filename||JSON.stringify(v)):String(v??'');if(/^[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};const csv=[cfg.cols.map(human).map(quote).join(','),...rows.map(r=>cfg.cols.map(k=>quote(references[k]?nameOf(r[k],references[k]):r[k])).join(','))].join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=el('a');a.href=url;a.download='campus-'+section+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
function renderTable(){
  const panel=$('#recordPanel');if(!panel)return;panel.replaceChildren();
  const c=S[section],query=$('#search').value.toLowerCase();const filtered=rows.filter(r=>Object.values(r).map(x=>typeof x==='object'?JSON.stringify(x):String(x)).join(' ').toLowerCase().includes(query)||c.cols.some(k=>references[k]&&nameOf(r[k],references[k]).toLowerCase().includes(query)));
  const max=Math.max(1,Math.ceil(filtered.length/pageSize));page=Math.min(page,max);
  if(!filtered.length){panel.append(el('p','No records found.','empty'));return;}
  const table=el('table'),head=el('tr');for(const k of c.cols)head.append(el('th',human(k)));head.append(el('th','Actions'));append(table,append(el('thead'),head));const body=el('tbody');
  for(const record of filtered.slice((page-1)*pageSize,page*pageSize)){const tr=el('tr');for(const k of c.cols)tr.append(append(el('td'),display(k,record[k])));const b=el('div',undefined,'buttons');
    const status=async(s)=>{await api('/records/'+section+'/'+record.id+'/status','POST',{status:s});info('Status updated');await refresh();};
    if(section==='users'&&isAdmin()&&record.email!==me.email){b.append(action(record.active?'Deactivate':'Activate',async()=>{if(!confirm((record.active?'Deactivate':'Activate')+' this account?'))return;await api('/users/'+encodeURIComponent(record.email),'PATCH',{active:!record.active});await refresh();}));b.append(action('Reset password',()=>openForm('Set temporary password',[F('password','Temporary password','password')],{},async payload=>{await api('/users/'+encodeURIComponent(record.email),'PATCH',payload);await refresh();}))); }
    const editable=['departments','classes','subjects','notices','events','jobs','buses','timetable','assignments','notes','attendance','results'];
    if(editable.includes(section)&&canCreate(section)&&!(section==='results'&&record.status==='Published')){b.append(action('Edit',()=>openRecord(record)));b.append(action('Delete',async()=>{if(confirm('Delete this record?')){await api('/records/'+section+'/'+record.id,'DELETE');await refresh();}},'danger'));}
    if(section==='results'&&canCreate(section)){if(record.status==='Draft')b.append(action('Submit',()=>status('Submitted')));if((isAdmin()||isHod())&&record.status==='Submitted')b.append(action('Publish',()=>status('Published'),'primary'),action('Return draft',()=>status('Draft')));if(isAdmin()&&record.status==='Published')b.append(action('Reopen',()=>status('Draft')));}
    if(isStudent()&&section==='events')b.append(action('Register',async()=>{await api('/records/registrations','POST',{eventId:record.id});info('Registration saved');},'primary'));
    if(isStudent()&&section==='registrations')b.append(action('Withdraw',async()=>{if(confirm('Withdraw registration?')){await api('/records/registrations/'+record.id,'DELETE');await refresh();}},'danger'));
    if(isStudent()&&section==='jobs')b.append(action('Apply',()=>openForm('Apply to '+record.company,S.applications.fields.filter(x=>x.key!=='jobId'),{},async d=>{await api('/records/applications','POST',{...d,jobId:record.id});info('Application saved');}),'primary'));
    if(isStudent()&&section==='assignments')b.append(action('Submit work',()=>openForm('Submit assignment',S.submissions.fields.filter(x=>x.key!=='assignmentId'),{},async d=>{await api('/records/submissions','POST',{...d,assignmentId:record.id});info('Submission saved');}),'primary'));
    if((isAdmin()||isHod())&&['leave','helpdesk','certificates','applications'].includes(section))for(const s of (section==='helpdesk'?['Resolved','Rejected']:['Approved','Rejected']))b.append(action(s,()=>openForm('Review request',[F('comment','Review note','textarea')],{},async d=>{await api('/records/'+section+'/'+record.id+'/status','POST',{status:s,comment:d.comment});await refresh();})));
    if(!isStudent()&&section==='submissions')for(const s of ['Reviewed','Returned'])b.append(action(s,()=>openForm('Review submission',[F('comment','Feedback','textarea')],{},async d=>{await api('/records/submissions/'+record.id+'/status','POST',{status:s,comment:d.comment});await refresh();})));
    tr.append(append(el('td'),b.childNodes.length?b:el('span','—','muted')));body.append(tr);
  }append(table,body);panel.append(append(el('div',undefined,'table-wrap'),table));const controls=el('div',undefined,'page-controls');let prev=action('Previous',()=>{page--;renderTable();}),next=action('Next',()=>{page++;renderTable();});prev.disabled=page<=1;next.disabled=page>=max;append(controls,el('span',filtered.length+' record(s) • Page '+page+' / '+max,'muted'),append(el('div',undefined,'buttons'),prev,next));panel.append(controls);
}
async function openForm(title,fields,record,handler){
  formHandler={fields,record,handler};$('#editorTitle').textContent=title;$('#editorError').textContent='';const area=$('#editorFields');area.replaceChildren();
  for(const f of fields){const wrap=el('div',undefined,'field'),label=el('label',f.label);label.htmlFor='fld-'+f.key;let input;
    if(f.type==='ref'||f.type==='select'){input=el('select');input.append(new Option('Select…',''));const data=f.type==='select'?f.options:(await getList(f.options)).map(x=>({value:x.id||x.email,label:(x.name||x.title||x.company||x.email||x.id)+(x.rollNumber?' · '+x.rollNumber:'')}));for(const option of data){const v=typeof option==='string'?option:option.value;input.append(new Option(typeof option==='string'?option:option.label,v));}input.value=record[f.key]||'';}
    else if(f.type==='textarea'){input=el('textarea');input.value=record[f.key]||'';}else{input=el('input');input.type=f.type;if(f.type==='number'){input.step='any';input.min='0';}if(f.type==='file')input.accept='.pdf,.txt,.csv';else input.value=record[f.key]??'';}
    input.name=f.key;input.id='fld-'+f.key;if(f.type==='file'&&record[f.key])wrap.append(el('p','Existing: '+record[f.key].filename,'muted'));append(wrap,label,input);area.append(wrap);
  }
  $('#editor').showModal();
}
async function openRecord(record={}){
  const cfg=S[section],kind=section;let initial=record;
  if(kind==='notices'&&isHod())initial={...record,departmentId:me.departmentId};
  const fields=cfg.fields.filter(f=>!(kind==='notices'&&isHod()&&f.key==='departmentId'));
  await openForm((record.id?'Edit ':'Add ')+cfg.label,fields,initial,async payload=>{
    if(kind==='notices'&&isHod())payload.departmentId=me.departmentId;
    if(kind==='users')await api('/users','POST',payload);else await api('/records/'+kind+(record.id?'/'+record.id:''),record.id?'PATCH':'POST',payload);await refresh();info('Saved successfully');
  });
}
async function refresh(){for(const k of Object.keys(cache))delete cache[k];await render();}
async function showModule(content){
  const c=S[section];const button=append(el('div',undefined,'buttons'),action('Export CSV',()=>exportCsv()),canCreate(section)?action('＋ Add record',()=>openRecord(),'primary'):null);
  content.append(intro(c.label,c.description||'Records are filtered by your college role and assigned academic scope.',button));
  rows=await getList(section,true);
  for(const k of c.cols){if(references[k])await getList(references[k]);}
  content.append(el('div',undefined,'panel'));content.lastChild.id='recordPanel';renderTable();
}
async function showDashboard(content,analytics=false){
  const s=await api('/overview');content.append(intro(analytics?'Analytics':'Welcome, '+me.name,me.role+' view · Live data within your permitted scope'));
  const grid=el('div',undefined,'card-grid');for(const [label,value] of [...(isStudent()?[]:[['Students in scope',s.students],['Faculty in scope',s.faculty]]),['Attendance',s.attendance===null?'—':s.attendance+'%'],['Study materials',s.notes],['Open placements',s.jobs],['Upcoming events',s.events],['Published results',s.publishedResults]]){grid.append(append(el('div',undefined,'metric'),el('strong',value),el('p',label)));}content.append(grid);
  const chart=el('div',undefined,'panel');chart.append(el('h2','Attendance breakdown'));const total=Object.values(s.attendanceBreakdown).reduce((a,b)=>a+b,0);for(const [label,count] of Object.entries(s.attendanceBreakdown)){const bar=el('span');bar.style.width=(total?count*100/total:0)+'%';chart.append(append(el('div',undefined,'chart-row'),el('span',label),append(el('div',undefined,'bar'),bar),el('span',count)));}content.append(chart);
  const notice=append(el('div',undefined,'panel'),el('h2','Latest notices'));for(const n of s.notices)notice.append(append(el('article',undefined,'notice-item'),el('h3',n.title),el('p',n.message),el('small',n.date,'muted')));if(!s.notices.length)notice.append(el('p','No announcements.','muted'));content.append(notice);
  if(!analytics){const quick=append(el('div',undefined,'panel'),el('h2','Quick actions'));const b=el('div',undefined,'buttons');for(const k of ['attendance','results','notes','timetable','events','jobs','assistant'])b.append(action(S[k]?.label||'Campus assistant',()=>go(k)));quick.append(b);content.append(quick);}
}
async function showProfile(content){
  content.append(intro('Profile & security',me.mustChange?'Change your temporary password to continue.':'College account details and password management'));
  const p=el('div',undefined,'panel');if(!me.mustChange){await getList('departments');await getList('classes');}p.append(el('h2',me.name));for(const k of ['email','role','rollNumber','phone','departmentId','classId'])if(me[k])p.append(append(el('p',undefined,'notice-item'),el('strong',human(k)+': '),el('span',references[k]?nameOf(me[k],references[k]):me[k])));
  if(!me.mustChange)p.append(action('Edit personal details',()=>openForm('Edit profile',[F('name','Name'),F('phone','Phone')],me,async d=>{const v=await api('/profile','PATCH',d);me=v.user;await render();})));
  p.append(action('Change password',()=>openForm('Change password',[F('current','Current password','password'),F('password','New password (12+ characters)','password')],{},async d=>{await api('/password','POST',d);location.href='/login.html';}),'primary'));content.append(p);
}
async function showAssistant(content){
  content.append(intro('Campus assistant','Ask about your permitted campus records. Local rules-based lookup; no external AI or private data sharing.'));
  const p=append(el('div',undefined,'panel'),el('h2','Ask a campus question'));const chat=el('div'),input=el('input',undefined,'ask-input');input.placeholder='How is my attendance?';const form=el('form');const b=el('button','Ask','primary');b.type='submit';form.append(input,b);form.addEventListener('submit',async e=>{e.preventDefault();if(!input.value.trim())return;const q=input.value.trim();chat.append(append(el('div',undefined,'chat-line'),el('strong','You'),el('p',q)));input.value='';b.disabled=true;try{const r=await api('/assistant','POST',{question:q});chat.append(append(el('div',undefined,'chat-line'),el('strong','Campus Connect'),el('p',r.answer)));}catch(e){info(e.message);}finally{b.disabled=false;}});append(p,chat,form);content.append(p);
}
async function showPractice(content){
  const data=await api('/practice');content.append(intro('Placement practice','Original practice questions, self-guided coding and interview prompts. Not a live employer assessment.'));
  const panel=append(el('div',undefined,'panel'),el('h2','Aptitude & technical practice'));const form=el('form');const answer={};
  data.questions.forEach((q,i)=>{const block=append(el('div',undefined,'notice-item'),el('h3',(i+1)+'. '+q.question),el('small',q.category,'muted'));q.options.forEach((text,j)=>{const label=el('label',undefined,'practice-option'),radio=el('input');radio.type='radio';radio.name=q.id;radio.value=j;radio.required=true;radio.addEventListener('change',()=>answer[q.id]=j);append(label,radio,el('span',text));block.append(label);});form.append(block);});
  const submit=el('button','Check my answers','primary');submit.type='submit';const feedback=el('div');append(form,submit,feedback);form.addEventListener('submit',async e=>{e.preventDefault();submit.disabled=true;try{const r=await api('/practice','POST',answer);feedback.replaceChildren(el('h2','Score: '+r.score+' / '+r.total));r.results.forEach((x,i)=>feedback.append(append(el('div',undefined,'notice-item'),el('strong','Question '+(i+1)+' • '+(x.correct?'Correct':'Incorrect')),el('p',x.answer+' — '+x.explanation))));}catch(e){info(e.message);}finally{submit.disabled=false;}});panel.append(form);content.append(panel);
  const tips=append(el('div',undefined,'panel'),el('h2','Coding and interview practice'));for(const prompt of data.prompts){const d=append(el('div',undefined,'notice-item'),el('h3',prompt.title),el('p',prompt.question));const details=el('details');append(details,el('summary','Show guidance'),el('p',prompt.guidance));d.append(details);tips.append(d);}content.append(tips);
  if(data.history.length){const history=append(el('div',undefined,'panel'),el('h2','Previous results'));for(const h of data.history)history.append(el('p',h.createdAt.slice(0,10)+' • '+h.score+' / '+h.total));content.append(history);}
}
async function render(){const c=$('#content');c.replaceChildren(el('p','Loading…'));try{c.replaceChildren();if(section==='dashboard'||section==='analytics')await showDashboard(c,section==='analytics');else if(section==='profile')await showProfile(c);else if(section==='assistant')await showAssistant(c);else if(section==='practice')await showPractice(c);else await showModule(c);}catch(e){c.replaceChildren(intro('Unable to load page',e.message));}}
$('#editorForm').addEventListener('submit',async e=>{e.preventDefault();if(!formHandler)return;const {fields,record,handler}=formHandler;const target=$('#saveEditor');target.disabled=true;$('#editorError').textContent='';try{const d={};for(const f of fields){const input=document.getElementById('fld-'+f.key);if(f.type==='file'){if(input.files.length){const data=new FormData();data.append('file',input.files[0]);d[f.key]=(await api('/files','POST',data)).file;}else if(record[f.key])d[f.key]=record[f.key];}else d[f.key]=input.value;}await handler(d);$('#editor').close();}catch(err){$('#editorError').textContent=err.message;}finally{target.disabled=false;}});
$('#closeEditor').onclick=$('#cancelEditor').onclick=()=>$('#editor').close();$('#search').addEventListener('input',()=>{page=1;renderTable();});$('#logout').onclick=async()=>{try{await api('/logout','POST');location.href='/login.html';}catch(e){info(e.message);}};
$('#menuToggle').onclick=()=>$('#sidebar').classList.toggle('open');$('#darkMode').onclick=()=>{document.body.classList.toggle('light');localStorage.setItem('campusTheme',document.body.classList.contains('light')?'light':'dark');};
document.body.classList.toggle('light',localStorage.getItem('campusTheme')==='light');window.addEventListener('hashchange',()=>change());
(async()=>{try{const v=await api('/me');me=v.user;csrf=v.csrf;demo=v.demo;$('#username').textContent=me.name;$('#userRole').textContent=me.role;$('#avatarCircle').textContent=me.name[0].toUpperCase();$('#scope').textContent=me.role+' portal • '+me.rollNumber;if(demo){$('#banner').hidden=false;$('#banner').textContent='DEMONSTRATION MODE • Synthetic records only. Do not enter real college data.';}await change();}catch(e){$('#content').textContent=e.message;}})();
