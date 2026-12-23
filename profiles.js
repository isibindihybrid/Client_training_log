/* Included after the v1.4 logger functions. No networking or production sample data. */
const X=IsibindiTransfer;
const CLIENT_CODE_KEY='isibindiClientCodeV1', CODE_LOCK='isibindiClientCodeSharedV1';
function randomId(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}
function newClientCode(list){let c;const letters='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';do{c=Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>letters[b&31]).join('')}while(list.some(x=>x.code===c));return c}
function activeClient(){return clients.find(c=>c.id===activeId)}
function putClients(list){localStorage.setItem(COACH_KEY,JSON.stringify(list));clients=list}
function localDay(){const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)}
function dayStamp(day){return day+'T'+new Date().toISOString().slice(11)}
function showStatus(msg='',bad=false,id='profileStatus'){const el=$(id);el.textContent=msg;el.classList.toggle('failure',bad);el.classList.toggle('success',!bad)}
function clearPreview(){$('clientCsvFile').value='';$('importPreview').replaceChildren();pendingImport=null}
let pendingImport=null,readToken=0;
function refreshProfile(){
 const c=activeClient(),sendCode=localStorage.getItem(CLIENT_CODE_KEY)||'';
 $('activeProfile').textContent=CLIENT_MODE?(sendCode?'Code '+X.display(sendCode):'My workouts'):c?.name||'My personal log';
 $('coachSwitch').classList.toggle('hidden',CLIENT_MODE||!clients.length);
 $('profileSelect').replaceChildren(new Option('My personal log',''),...clients.map(c=>new Option(c.name,c.id)));
 $('profileSelect').value=activeId;
 $('coachImport').classList.toggle('hidden',CLIENT_MODE||!c);
 $('coachProgress').classList.toggle('hidden',CLIENT_MODE||!c);
 $('profileInfo').replaceChildren();
 if(c){
  const row=document.createElement('div');row.className='progressrow space';
  const label=document.createElement('div');label.className='small';label.textContent='Send '+c.name+' this code for their Isibindi Client app:';
  const code=document.createElement('div');code.className='clientcode';code.textContent=X.display(c.code);
  const copy=document.createElement('button');copy.className='btn';copy.type='button';copy.textContent='COPY / SHARE CODE';copy.onclick=()=>shareData(X.display(c.code),'client-code.txt');
  const actions=document.createElement('div');actions.className='actionrow';
  for(const [text,fn] of [['Rename',()=>renameClient(c)],['Delete profile',()=>deleteClient(c)]]){
   const b=document.createElement('button');b.type='button';b.className='btn';b.textContent=text;b.onclick=fn;actions.append(b);
  }
  row.append(label,code,copy,actions);
  $('profileInfo').append(row);
 }
 if(c)renderProgress();
 window.refreshAssignedPlans?.();
}
function renameClient(c){
 const name=prompt('New display name or initials:',c.name)?.trim();
 if(!name||name===c.name)return;
 if(name.length>80||clients.some(p=>p.id!==c.id&&name.toLowerCase()===p.name.toLowerCase()))return showStatus('Choose a unique name, up to 80 characters.',true);
 try{putClients(clients.map(p=>p.id===c.id?{...p,name}:p));refreshProfile();showStatus('Profile renamed. The client code is unchanged.')}
 catch(e){showStatus('Rename failed: '+e.message,true)}
}
function deleteClient(c){
 if(prompt('This permanently deletes this client’s data on this device. Back it up first. Type the client name to confirm: '+c.name)!==c.name)return;
 try{putClients(clients.filter(p=>p.id!==c.id));switchProfile('');showStatus('Client profile deleted.')}
 catch(e){showStatus('Delete failed: '+e.message,true)}
}
function loadInputs(){
 const m=state.sessionDraft||{};
 for(const f of ['sessionName','sessionRpe','sessionNotes'])$(f).value=m[f]||'';
 $('sessionDate').value=m.sessionDate||localDay();
 for(const f of ['condAmount','condTime','condRpe','testName','testResult','testRpe','testStructure','testNotes','planImport','libName','libRm'])$(f).value='';
 $('testDate').value=localDay();$('sets').value='3';$('reps').value='5';$('exName').selectedIndex=0;
}
function switchProfile(id){
 if(id&&!clients.some(c=>c.id===id))return;
 activeId=id;readToken++;clearPreview();
 state=activeClient()?.state||readState(PERSONAL_KEY,false);
 initPlans();loadInputs();refreshProfile();renderWork();renderCond();renderTests();showStatus('');tab('clients');
}
for(const f of ['sessionName','sessionRpe','sessionNotes','sessionDate'])$(f).oninput=()=>{
 state.sessionDraft=Object.fromEntries(['sessionName','sessionRpe','sessionNotes','sessionDate'].map(key=>[key,$(key).value]));
 save();
};
$('profileManage').onclick=()=>tab('clients');
$('profileBar').classList.remove('hidden');
$('modeLabel').textContent=CLIENT_MODE?'CLIENT EDITION':'COACH EDITION';
$('profileManage').textContent=CLIENT_MODE?'COACH CODE':'CLIENTS';
if(CLIENT_MODE){
 $('coachSetup').classList.add('hidden');$('coachBackup').classList.add('hidden');$('clientSetup').classList.remove('hidden');
 $('clientCodeInput').value=X.code(localStorage.getItem(CLIENT_CODE_KEY));
 document.querySelectorAll('[data-tab="builder"],[data-tab="tests"],[data-tab="clients"]').forEach(el=>el.classList.add('hidden'));
 $('clientCodeForm').onsubmit=e=>{
  e.preventDefault();const c=X.code($('clientCodeInput').value);
  if(!X.codeRE.test(c))return showStatus('Enter the 10-character code from your coach.',true);
  const old=localStorage.getItem(CLIENT_CODE_KEY);
  if(old&&old!==c&&localStorage.getItem(CODE_LOCK)===old)return showStatus('This log is linked to a different code. Back it up and ask your coach before switching.',true);
  localStorage.setItem(CLIENT_CODE_KEY,c);$('clientCodeInput').value=X.display(c);refreshProfile();showStatus('Code saved. You can now export workouts for your coach.');
 };
}
$('profileSelect').onchange=e=>switchProfile(e.target.value);
$('newClient').onsubmit=e=>{
 e.preventDefault();const name=$('clientName').value.trim();if(!name)return;
 try{
  if(clients.some(c=>c.name.toLowerCase()===name.toLowerCase()))return showStatus('That name is already in use. Add an initial to distinguish the profiles.',true);
  const p={id:randomId(),code:newClientCode(clients),name,state:blankState(true)};
  putClients([...clients,p]);$('clientName').value='';switchProfile(p.id);showStatus('Profile added. Share the code with '+name+'.');
 }catch(e){showStatus('Could not save profile: '+e.message,true)}
};
function progressSessions(name){
 return state.history.flatMap(h=>{
  const sets=(h.work||[]).filter(w=>exerciseKey(w.name)===exerciseKey(name)).flatMap(w=>(w.done||[]).map((s,i)=>({...s,n:s?.n??i+1})).filter(s=>recorded(s,w)));
  return sets.length?[{h,sets}]:[];
 }).sort((a,b)=>dateKey(b.h).localeCompare(dateKey(a.h)));
}
const dateKey=h=>h.iso||h.day||(Number.isFinite(Date.parse(h.date))?new Date(h.date).toISOString():'');
function renderProgress(){
 const el=$('progressExercise'),prev=el.value;
 const names=[...new Map(state.history.flatMap(h=>(h.work||[]).filter(w=>(w.done||[]).some(s=>recorded(s,w))).map(w=>[exerciseKey(w.name),w.name]))).values()].sort((a,b)=>a.localeCompare(b));
 el.replaceChildren(...names.map(n=>new Option(n,n)));el.disabled=!names.length;if(names.includes(prev))el.value=prev;
 if(!names.length){$('progressList').textContent='No recorded strength sets yet. Import a client workout or log one in this profile.';return}
 $('progressList').innerHTML=progressSessions(el.value).slice(0,40).map(({h,sets})=>`<div class="progressrow"><b>${esc(h.date)}</b> <span class="small">${esc(h.name)}</span><div>${sets.map(s=>previousSet(s)).join(' · ')}</div></div>`).join('');
}
$('progressExercise').onchange=renderProgress;
$('clientCsvFile').onchange=async e=>{
 const file=e.target.files[0],client=activeClient(),token=++readToken;pendingImport=null;$('importPreview').replaceChildren();
 if(!file||!client)return;
 try{
  if(file.size>X.maxSize)throw Error('The maximum file size is 5 MB. Export fewer workouts.');
  const raw=await file.text();if(token!==readToken||activeId!==client.id)return;
  const data=X.readCsv(raw,client.code),oldW=new Set(state.history.map(h=>h.id)),oldT=new Set(state.tests.map(t=>t.id)),nw=data.sessions.filter(h=>!oldW.has(h.id)).length,nt=data.tests.filter(t=>!oldT.has(t.id)).length;
  const repeat=data.sessions.length+data.tests.length-nw-nt;
  pendingImport={data,owner:client.id};
  const text=document.createElement('p');text.textContent=`For ${client.name}: ${nw} new workout(s), ${nt} new test(s), ${repeat} already in this log. Existing records won’t be changed.`;
  $('importPreview').append(text);
  if(nw+nt){
   const b=document.createElement('button');b.type='button';b.className='btn primary';b.id='confirmImport';b.textContent='IMPORT NEW RECORDS';b.onclick=applyImport;$('importPreview').append(b);
  }
 }catch(err){if(token===readToken)showStatus(err.message,true,'importPreview')}
};
function applyImport(){
 const p=pendingImport,c=activeClient();
 if(!p||!c||p.owner!==c.id||p.data.client!==c.code)return;
 const uniq=(a,b)=>{const seen=new Set(a.map(x=>x.id));return b.filter(x=>!seen.has(x.id))};
 const nw=uniq(state.history,p.data.sessions),nt=uniq(state.tests,p.data.tests);
 const next={...state,history:[...nw,...state.history].sort((a,b)=>dateKey(b).localeCompare(dateKey(a))),tests:[...nt,...state.tests].sort((a,b)=>dateKey(b).localeCompare(dateKey(a)))};
 const libKeys=new Set(state.lib.map(e=>exerciseKey(e[0])));
 next.lib=state.lib.slice();for(const h of nw)for(const w of h.work){const k=exerciseKey(w.name);if(!libKeys.has(k)){next.lib.push([w.name,'Accessory',0]);libKeys.add(k)}}
 try{putClients(clients.map(x=>x.id===c.id?{...x,state:next}:x));state=next;clearPreview();renderProgress();showStatus(`Saved ${nw.length} workout(s) and ${nt.length} test(s) to ${c.name}.`,false,'importPreview')}
 catch(err){showStatus('Could not save the import: '+err.message,true,'importPreview')}
}
function exportForCoach(h){
 const c=localStorage.getItem(CLIENT_CODE_KEY);
 if(!X.codeRE.test(c||'')){tab('clients');return showStatus('Save the client code from your coach first, then export from History.',true)}
 try{
  const csv=X.exportCsv(c,h?[h]:state.history,h?[]:state.tests,recorded);
  localStorage.setItem(CODE_LOCK,c);
  exportData(csv,`isibindi-${X.display(c)}-${h?.day||h?.iso?.slice(0,10)||'all-workouts'}.csv`,'text/csv');
 }catch(e){alert(e.message)}
}
$('backupClients').onclick=()=>exportData(JSON.stringify({format:'isibindi-coach-backup-v1',clients},null,2),'isibindi-coach-clients.json','application/json');
$('restoreClients').onclick=()=>$('clientBackupFile').click();
$('clientBackupFile').onchange=async e=>{
 const f=e.target.files[0];e.target.value='';if(!f)return;
 try{
  if(f.size>8*1024*1024)throw Error('Backup exceeds the device storage limit.');
  const d=JSON.parse(await f.text());
  if(!d||d.format!=='isibindi-coach-backup-v1'||!Array.isArray(d.clients)||d.clients.length>1000)throw Error('Use an Isibindi Coach client backup.');
  const ids=new Set(),codes=new Set();
  for(const p of d.clients){
   if(!p||typeof p.id!=='string'||!/^[a-f0-9]{32}$/.test(p.id)||!X.codeRE.test(p.code)||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||ids.has(p.id)||codes.has(p.code)||!validState(p.state))throw Error('Backup contains an invalid profile.');
   ids.add(p.id);codes.add(p.code);
  }
  if(!confirm(`Replace all ${clients.length} client profile(s) with ${d.clients.length} from this backup? This does not change your personal log.`))return;
  putClients(d.clients);switchProfile('');showStatus('Client backup restored.');
 }catch(err){showStatus('Restore failed: '+err.message,true)}
};
loadInputs();refreshProfile();renderWork();renderCond();renderTests();
function renderActual(h){
 const strength=(h.work||[]).map(w=>{
  const sets=(w.done||[]).map((s,i)=>recorded(s,w)?'Set '+esc(s.n??i+1)+': '+previousSet(s):null).filter(Boolean);
  return sets.length?`<div class="actualsets"><b>${esc(w.name)}</b><div class="small">${sets.join(' · ')}</div></div>`:'';
 }).join('');
 const condition=(h.cond||[]).map(c=>`<div class="actualsets"><b>${esc(c.type)}</b><div class="small">${[c.a,c.t,c.r?'RPE '+c.r:''].filter(Boolean).map(esc).join(' · ')}</div></div>`).join('');
 return (strength+condition||'<div class="small">No actual sets recorded.</div>')+(h.notes?`<div class="small" style="white-space:pre-wrap">${esc(h.notes)}</div>`:'');
}
