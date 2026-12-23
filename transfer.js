/* Isibindi workout client exchange v1. Original export columns remain first. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.IsibindiTransfer=api})(globalThis,()=>{
'use strict';
const headers=['Type','Date','Session','Exercise / Test','Set','Weight kg','Reps','Distance / Result','Time / Pace','RPE','Notes','Format','Client code','Record ID','Block','ISO date','Session RPE','Test structure'];
const format='isibindi-client-v1', maxSize=5*1024*1024;
const codeRE=/^[A-HJ-NP-Z2-9]{10}$/;
const ident=/^[a-zA-Z0-9_-]{1,100}$/;
const txt=v=>String(v??'');
const assert=(ok,message)=>{if(!ok)throw new Error(message)};
const code=v=>txt(v).toUpperCase().replace(/[-\s]/g,'');
const display=v=>v.slice(0,5)+'-'+v.slice(5);
function csvCell(value, numeric=false){
 let s=txt(value);
 // Reversible and safe when a text column is opened in a spreadsheet.
 if(!numeric && (s.startsWith("'") || /^\s*[='@+\-\t\r\n]/.test(s)))s="'"+s;
 return /[",\r\n]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
}
const decode=v=>v.startsWith("'")?v.slice(1):v;
function parse(raw){
 assert(typeof raw==='string'&&raw.length<=maxSize,'File is too large (5 MB maximum). Export one session instead.');
 raw=raw.replace(/^\uFEFF/,'');
 let rows=[],row=[],cell='',quoted=false,ended=false;
 function push(){row.push(cell);cell='';ended=false}
 function line(){push();if(row.some(Boolean))rows.push(row);row=[];assert(rows.length<=30001,'Too many rows. Export fewer sessions.')}
 for(let i=0;i<raw.length;i++){
  const c=raw[i];
  if(quoted){if(c!=='"')cell+=c;else if(raw[i+1]==='"'){cell+='"';i++}else{quoted=false;ended=true}continue}
  if(c===','){push();continue}
  if(c==='\r'||c==='\n'){if(c==='\r'&&raw[i+1]==='\n')i++;line();continue}
  assert(!ended,'Invalid CSV after closing quote.');
  if(c==='"'){assert(!cell,'Invalid CSV quote.');quoted=true}else cell+=c;
 }
 assert(!quoted,'Unclosed quoted CSV field.');
 if(cell||row.length||ended)line();
 return rows;
}
const numeric=(v,min,max,integer=false)=>v===''||(/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)&&Number(v)>=min&&Number(v)<=max&&(!integer||Number.isInteger(Number(v))));
const validIso=x=>/^\d{4}-\d\d-\d\d(?:T\d\d:\d\d:\d\d\.\d{3}Z)?$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,x.length)===x;
function exportCsv(client,sessions,tests,isRecorded){
 client=code(client);assert(codeRE.test(client),'Enter your coach’s client code first.');
 let rows=[];
 function push(type,h,exercise,set,w,r,a,t,rpe,block,structure=''){
  rows.push([type,h.date,type==='Test'?'':h.name,exercise,set,w,r,a,t,rpe,h.notes,format,client,h.id,block,h.iso||h.day,type==='Test'?'':h.rpe,structure]);
 }
 for(const h of sessions){
  (h.work||[]).forEach((w,bi)=>(w.done||[]).forEach((s,si)=>{if(isRecorded(s,w))push('Strength',h,w.name,si+1,s.w,s.r,'','',h.rpe,bi+1)}));
  (h.cond||[]).forEach((c,bi)=>push('Conditioning',h,c.type,'','','',c.a,c.t,c.r,bi+1));
 }
 for(const t of tests)push('Test',t,t.name,'','','',t.result,'',t.rpe,1,t.structure);
 assert(rows.length,'No completed sets, conditioning or tests to export. Enter the reps for bodyweight sets.');
 const raw=[headers,...rows].map((r,idx)=>r.map((v,i)=>csvCell(v,idx!==0&&[4,5,6,9,14,16].includes(i))).join(',')).join('\r\n');
 // Validate what we actually hand to the client before downloading.
 readCsv(raw,client);
 return '\uFEFF'+raw;
}
function readCsv(raw,expected){
 const rows=parse(raw);
 assert(rows.length>1,'The CSV has no training records.');
 assert(headers.every((v,i)=>rows[0][i]===v)&&rows[0].length===headers.length,'Use a CSV exported by Isibindi Client, not a legacy export or Excel workbook.');
 const workouts=new Map(),tests=new Map();let sender='';
 for(let i=1;i<rows.length;i++){
  const row=rows[i];assert(row.length===headers.length,'Wrong number of fields in record '+i+'.');
  const [type,date,session,exercise,set,w,r,a,t,rpe,notes,fmt,c,id,block,iso,sessionRpe,structure]=row.map((v,j)=>[4,5,6,9,14,16].includes(j)?v:decode(v));
  assert(fmt===format&&codeRE.test(c)&&ident.test(id),'Invalid client code or record ID.');
  assert(!sender||c===sender,'This file contains records from more than one client.');sender=c;
  if(expected)assert(c===code(expected),'This CSV is for '+display(c)+', not the selected client. Nothing imported.');
  assert(validIso(iso)&&exercise.trim()&&exercise.length<=160&&date.length<=100&&session.length<=160&&notes.length<=20000&&structure.length<=20000&&a.length<=1000&&t.length<=1000,'Invalid date or text field in record '+i+'.');
  assert(numeric(block,1,1000,true)&&block!==''&&numeric(rpe,1,10)&&numeric(sessionRpe,1,10),'Invalid block or RPE in record '+i+'.');
  if(type==='Test'){
   assert(!tests.has(id)&&!workouts.has(id),'Duplicate test ID inside file.');
   tests.set(id,{id,date,iso,day:iso.slice(0,10),name:exercise,result:a,rpe,notes,structure});
   continue;
  }
  assert((type==='Strength'||type==='Conditioning')&&session.trim()&&!tests.has(id),'Unknown row type or missing session name.');
  if(!workouts.has(id))workouts.set(id,{id,date,iso,day:iso.slice(0,10),name:session,rpe:sessionRpe,notes,strength:new Map(),conditioning:new Map()});
  const h=workouts.get(id);
  assert(h.date===date&&h.iso===iso&&h.name===session&&h.notes===notes&&h.rpe===sessionRpe,'A workout has inconsistent information across rows.');
  if(type==='Conditioning'){
   assert(!h.conditioning.has(+block),'Duplicate conditioning row inside a workout.');
   h.conditioning.set(+block,{type:exercise,a,t,r:rpe});
  }else{
   assert(set!==''&&numeric(set,1,1000,true)&&r!==''&&numeric(r,1,10000,true)&&numeric(w,0,100000),'Invalid weight, reps or set in record '+i+'.');
   if(!h.strength.has(+block))h.strength.set(+block,{name:exercise,sets:new Map()});
   const e=h.strength.get(+block);
   assert(e.name===exercise&&!e.sets.has(+set),'Duplicate or inconsistent strength set.');
   e.sets.set(+set,{w,r,logged:true,n:+set});
  }
 }
 const sorted=m=>[...m].sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
 const sessions=[...workouts.values()].map(({strength,conditioning,...h})=>{
  const work=sorted(strength).map(x=>{const done=sorted(x.sets);return {name:x.name,s:done.length,r:done[0].r,done}});
  const volume=work.reduce((a,e)=>a+e.done.reduce((s,x)=>s+Number(x.w)*Number(x.r),0),0);
  return {...h,work,cond:sorted(conditioning),volume};
 });
 return {client:sender,sessions,tests:[...tests.values()]};
}
return {headers,code,display,codeRE,exportCsv,readCsv,maxSize};
});
