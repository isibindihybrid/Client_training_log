(() => {
'use strict';
const P=IsibindiPrescription;
let pending=null,token=0;
const code=()=>X.code(localStorage.getItem(CLIENT_CODE_KEY)||'');
const assigned=()=>Array.isArray(state.assignedPlans)?state.assignedPlans:[];
const active=()=>state.activePrescription||null;
const status=(msg,bad=false)=>showStatus(msg,bad,'assignedStatus');
const el=(tag,txt,cls)=>{let n=document.createElement(tag);n.textContent=txt;if(cls)n.className=cls;return n};
const btn=(txt,fn,primary=false)=>{const b=el('button',txt,'btn '+(primary?'primary':'outline'));b.type='button';b.onclick=fn;return b};
function blockText(b){
 if(b.kind==='strength')return b.exerciseName+' · '+b.sets+' × '+b.reps+' reps'+(b.weight!==''?' · target '+b.weight+' kg':'')+' · rest '+b.rest+'s';
 if(b.kind==='conditioning')return [b.movement,b.amount,b.time,b.rpe!==''?'target RPE '+b.rpe:'','rest '+b.rest+'s'].filter(Boolean).join(' · ');
 return 'Repeat instruction: '+b.rounds+' rounds'+(b.notes?' · '+b.notes:'')+' (follow instructions manually)';
}
function summary(p){
 const wrap=el('div','','plan-summary');wrap.append(el('b',p.name));
 if(p.notes)wrap.append(el('p',p.notes,'small plan-note'));
 const list=el('ol','','plan-blocks');for(const b of p.blocks)list.append(el('li',blockText(b)));
 wrap.append(list);return wrap;
}
function render(){
 const old=pending;$('assignedList').replaceChildren();$('assignedPreview').replaceChildren();
 $('assignedCode').textContent=P.format&&X.codeRE.test(code())?'Your coach code: '+X.display(code()):'Save your own coach code before importing a plan.';
 if(!X.codeRE.test(code())){pending=null;$('assignedList').append(el('p','Tap COACH CODE at the top to enter the code Alex gave you.','small'));return}
 for(const p of assigned()){
  if(p.clientCode!==code())continue;
  const card=el('div','','card space');
  card.append(summary(p),el('p','Received plan · '+p.createdAt.slice(0,10),'small'));
  const actions=el('div','','actionrow');
  actions.append(btn('START WORKOUT',()=>start(p),true),btn('REMOVE PLAN',()=>{
   if(active()?.id===p.id)return status('Finish or discard this active session before removing its plan.',true);
   if(!confirm('Remove this saved plan? Completed workouts will stay in History.'))return;
   const before=state.assignedPlans;state.assignedPlans=assigned().filter(x=>x.id!==p.id);
   try{save();render();status('Plan removed.')}catch(e){state.assignedPlans=before;render();status('Could not remove plan.',true)}
  }));card.append(actions);$('assignedList').append(card)
 }
 if(!assigned().some(p=>p.clientCode===code()))$('assignedList').append(el('p','No workout plans yet. Ask your coach to send one.','small'));
 if(old&&old.clientCode===code()){
  $('assignedPreview').append(summary(old),btn('SAVE WORKOUT PLAN',()=>savePlan(old),true))
 }
}
function importText(raw){
 pending=null;$('assignedPreview').replaceChildren();
 try{
  if(!X.codeRE.test(code()))throw Error('Save your own coach code first.');
  if(new Blob([raw]).size>P.maxBytes)throw Error('Workout plan is too large.');
  const p=P.normalize(JSON.parse(raw),code());
  if(assigned().some(x=>x.id===p.id||P.fingerprint(x)===P.fingerprint(p)))throw Error('This workout plan is already saved. Nothing changed.');
  if(assigned().length>=300)throw Error('Saved plan limit reached. Remove an old plan before adding another.');
  pending=p;render();status('Review the prescribed workout, then save it.')
 }catch(e){status(e.message,true)}
}
function savePlan(p){
 if(!pending||pending.id!==p.id||p.clientCode!==code())return status('Client code changed. Import the file again.',true);
 if(assigned().some(x=>x.id===p.id||P.fingerprint(x)===P.fingerprint(p)))return status('This plan is already saved.',true);
 const before=state.assignedPlans;
 try{
  state.assignedPlans=[p,...assigned()];save();localStorage.setItem(CODE_LOCK,code());pending=null;
  $('assignedText').value='';$('assignedFile').value='';render();status('Plan saved. Start it when ready; it is not in completed history.');
 }catch(e){state.assignedPlans=before;status('Could not save this plan: '+e.message,true)}
}
$('assignedFile').onchange=async e=>{
 const f=e.target.files[0],t=++token;e.target.value='';pending=null;render();
 if(!f)return;
 try{if(f.size>P.maxBytes)throw Error('Workout plan is too large.');const raw=await f.text();if(t!==token)return;importText(raw)}catch(e){if(t===token)status(e.message,true)}
};
$('assignedPaste').onclick=()=>{token++;importText($('assignedText').value)};
function renderActive(){
 const p=active(),valid=p&&p.clientCode===code();
 for(const target of ['activePlanWorkout','activePlanCondition']){
  const box=$(target);box.replaceChildren();box.classList.toggle('hidden',!valid);if(!valid)continue;
  const details=document.createElement('details');details.open=true;
  const heading=el('summary','CURRENT WORKOUT PLAN · '+p.name);details.append(heading);
  if(p.notes)details.append(el('p',p.notes,'small plan-note'));
  const list=el('ol','','plan-blocks');for(const b of p.blocks){
   const li=el('li',blockText(b));if(b.kind==='conditioning'&&target==='activePlanCondition'){
    li.append(btn('LOG ACTUAL',()=>{let type=$('condType');if(!Array.from(type.options).some(o=>o.value===b.movement))type.add(new Option(b.movement,b.movement));type.value=b.movement;$('condAmount').value='';$('condTime').value='';$('condRpe').value='';$('condForm').scrollIntoView({block:'start'});$('condAmount').focus()}));
   }list.append(li)
  }details.append(list);box.append(details,el('p','Targets only. Record actual completed results. Round markers are instructions, not automatically repeated.','small'));
  if(target==='activePlanWorkout'){
   box.append(btn('DISCARD ACTIVE SESSION',()=>{if(!confirm('Discard this in-progress session and any unsaved results? Saved plans and completed history stay unchanged.'))return;
    const before=clone(state);try{state.work=[];state.cond=[];delete state.sessionDraft;delete state.activePrescription;save();loadInputs();renderWork();renderCond();renderActive();status('Active session discarded.')}catch(e){state=before;alert('Could not discard the session: '+e.message)}
   }));
  }
 }
}
function start(raw){
 let p;try{p=P.normalize(raw,code())}catch(e){return status(e.message,true)}
 if(state.work.length||state.cond.length||active()||state.sessionDraft?.sessionName||state.sessionDraft?.sessionNotes||state.sessionDraft?.sessionRpe){
  return status('A session is already in progress. Finish it (or discard the active plan session) before starting another plan.',true)
 }
 const previous=clone(state);
 try{
  const lib=state.lib.slice(),keys=new Set(lib.map(x=>exerciseKey(x[0]))),work=[];
  for(const b of p.blocks){
   if(b.kind!=='strength')continue;
   const key=exerciseKey(b.exerciseName);
   if(!keys.has(key)){lib.push([b.exerciseName,'Accessory',0]);keys.add(key)}
   work.push({name:b.exerciseName,rm:0,s:b.sets,r:b.reps,targetWeight:b.weight,targetRest:b.rest,fromPrescription:true,done:Array.from({length:b.sets},()=>({w:'',r:b.reps,logged:false,requireCheck:true}))})
  }
  state.lib=lib;state.work=work;state.cond=[];state.activePrescription=p;
  state.sessionDraft={sessionName:p.name,sessionDate:localDay(),sessionRpe:'',sessionNotes:''};
  save();loadInputs();renderWork();renderCond();renderActive();tab(work.length?'workout':'conditioning');status('Workout started. Record actuals and save when finished.')
 }catch(e){state=previous;status('Could not start plan: '+e.message,true)}
}
window.refreshAssignedPlans=()=>{token++;pending=null;$('assignedFile').value='';$('assignedText').value='';render();renderActive()};
const originalTab=tab;tab=function(n){originalTab(n);if(n==='assigned')render();if(n==='workout'||n==='conditioning')renderActive()};
render();renderActive();
})();
