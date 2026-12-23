/* Coach-to-client prescription format. No session history, assessment, photo or client name travels with it. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.IsibindiPrescription=api})(globalThis,()=>{
'use strict';
const format='isibindi-prescription-v1',maxBytes=512*1024;
const codeRE=/^[A-HJ-NP-Z2-9]{10}$/;
const assert=(ok,m)=>{if(!ok)throw Error(m)};
const text=(v,max,label,required=false)=>{assert(typeof v==='string'&&v.length<=max&&(!required||v.trim()),'Invalid '+label+'.');return v.trim()};
const num=(v,min,max,label,integer=false,optional=false)=>{
 if(optional&&(v===''||v===null||v===undefined))return '';
 assert((typeof v==='number'||typeof v==='string'&&/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(v))&&Number.isFinite(+v)&&+v>=min&&+v<=max&&(!integer||Number.isInteger(+v)),'Invalid '+label+'.');
 return +v;
};
function normalize(p,expected){
 assert(p&&typeof p==='object'&&p.format===format,'Choose a workout plan exported by Isibindi Coach, not a workout CSV or backup.');
 assert(codeRE.test(p.clientCode)&&(!expected||p.clientCode===expected),'This workout is for a different client code. Nothing imported.');
 assert(typeof p.id==='string'&&/^[a-f0-9]{32}$/.test(p.id),'Invalid plan ID.');
 assert(typeof p.createdAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(p.createdAt)&&Number.isFinite(Date.parse(p.createdAt))&&new Date(p.createdAt).toISOString()===p.createdAt,'Invalid plan date.');
 const name=text(p.name,120,'workout name',true),notes=text(p.notes??'',4000,'plan notes');
 assert(Array.isArray(p.blocks)&&p.blocks.length>=1&&p.blocks.length<=100,'A workout must contain 1–100 blocks.');
 let actual=0,totalSets=0;
 const blocks=p.blocks.map((b,i)=>{
  assert(b&&typeof b==='object','Invalid block '+(i+1)+'.');
  if(b.kind==='strength'){actual++;const sets=num(b.sets,1,30,'sets',true);totalSets+=sets;
   return {kind:'strength',exerciseName:text(b.exerciseName,160,'exercise',true),sets,reps:num(b.reps,1,200,'reps',true),weight:num(b.weight,0,100000,'target weight',false,true),rest:num(b.rest??90,0,3600,'rest seconds',true)}}
  if(b.kind==='conditioning'){actual++;return {kind:'conditioning',movement:text(b.movement,160,'movement',true),amount:text(String(b.amount??''),1000,'target amount'),time:text(String(b.time??''),1000,'target time'),rpe:num(b.rpe,1,10,'target effort',false,true),rest:num(b.rest??60,0,3600,'rest seconds',true)}}
  if(b.kind==='rounds')return {kind:'rounds',rounds:num(b.rounds,2,20,'rounds',true),notes:text(b.notes??'',1000,'round instructions')};
  throw Error('Unknown block '+(i+1)+'.');
 });
 assert(actual>0&&totalSets<=500,'Plan must include a strength or conditioning block (maximum 500 sets).');
 return {format,clientCode:p.clientCode,id:p.id,createdAt:p.createdAt,name,notes,blocks};
}
function fromBuilder(p,c,lib,id,createdAt){
 assert(c&&codeRE.test(c.code),'Select the intended client first.');
 const draft={format,clientCode:c.code,id,createdAt,name:p.name,notes:p.notes||'',blocks:(p.blocks||[]).map(b=>b.kind==='strength'?{...b,exerciseName:b.exerciseName||lib[b.exercise]?.[0]}:b)};
 return normalize(draft,c.code);
}
function fingerprint(p){return JSON.stringify([p.clientCode,p.name,p.notes,p.blocks])}
return {format,maxBytes,normalize,fromBuilder,fingerprint};
});
