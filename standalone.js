/* 독립 실행판(깃허브 웹판, 내려받는 프로그램판)용 연결부.
   claude.ai 안에서는 window.claude가 이미 있으므로 아무 일도 하지 않는다.
   그 밖에서는 사용자가 넣은 Anthropic API 키로 Claude를 부르고, 자료는 이 기기에 저장한다. */
(function(){
"use strict";
if(window.claude&&window.claude.use) return;
window.__standalone=true;
const bridge=window.paperDesk||null;                 // 프로그램판에서만 있음 (electron/preload.js)
const ls={get:(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v;}catch(_){return d;}},set:(k,v)=>{try{localStorage.setItem(k,v);}catch(_){}}};
const MODELS=[['claude-opus-5-5','Claude Opus 5.5 (기본, 가장 정확)'],['claude-sonnet-5-5','Claude Sonnet 5.5 (더 빠르고 저렴)'],['claude-haiku-5-5','Claude Haiku 5.5 (가장 저렴)']];
const API='https://api.anthropic.com/v1/messages';

function b64(blob){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(String(r.result).split(',')[1]); r.onerror=rej; r.readAsDataURL(blob); }); }
async function call(input,o){
  o=o||{}; const key=ls.get('pr.apikey',''); if(!key) throw {code:'no_key',message:'no API key'};
  const model=ls.get('pr.model',MODELS[0][0]);
  const messages=(typeof input==='string'?[{role:'user',content:input}]:input).map(m=>({role:m.role,content:m.content}));
  const imgs=o.images?(o.images instanceof Blob?[o.images]:[...o.images]):[];
  if(imgs.length){ const last=messages[messages.length-1], parts=[];
    for(const f of imgs) parts.push({type:'image',source:{type:'base64',media_type:f.type||'image/jpeg',data:await b64(f)}});
    parts.push({type:'text',text:last.content}); last.content=parts; }
  const body={model,max_tokens:16000,messages}, headers={'content-type':'application/json','x-api-key':key,'anthropic-version':'2026-10-21','anthropic-dangerous-direct-browser-access':'true'};
  if(o.modelTier==='complex') body.output_config={effort:'high'}; else if(o.modelTier==='quick') body.output_config={effort:'low'};
  if(model!=='claude-haiku-5-5'){ body.fallbacks='default'; headers['anthropic-beta']='server-side-fallback-2026-07-01'; }  // 안전 분류기가 거절하면 다른 모델로 넘김
  let status,data;
  try{
    if(bridge&&bridge.api){ const r=await bridge.api(body,headers); status=r.status; data=r.data; }
    else{ const r=await fetch(API,{method:'POST',headers,body:JSON.stringify(body),signal:o.signal}); status=r.status; data=await r.json().catch(()=>null); }
  }catch(e){ throw {code:e&&e.name==='AbortError'?'cancelled':'upstream_error',message:String(e&&e.message||e)}; }
  if(o.signal&&o.signal.aborted) throw {code:'cancelled',message:'aborted'};
  if(status!==200){ const msg=data&&data.error&&data.error.message||('HTTP '+status);
    throw {code:status===401||status===403?'bad_key':status===429?'rate_limited':status===413?'prompt_too_large':status===400?'invalid_request':'upstream_error',message:msg}; }
  if(data.stop_reason==='refusal') throw {code:'refused',message:'refused'};
  const text=(data.content||[]).filter(b=>b.type==='text').map(b=>b.text).join('');
  if(!text.trim()) throw {code:'empty_completion',message:'empty'};
  if(o.onText){ try{ o.onText({text,delta:text}); }catch(_){} }
  return {text,truncated:data.stop_reason==='max_tokens',modelTierApplied:o.modelTier||'default'};
}
const sample=(input,o)=>call(input,o);
sample.json=async(input,o)=>{
  const hint='\n\n(이 답은 프로그램이 읽는다. JSON 값 하나만 쓰고 다른 말은 덧붙이지 않는다.)';
  const inp=typeof input==='string'?input+hint:input.map((m,i)=>i===input.length-1?{role:m.role,content:m.content+hint}:m);
  const r=await call(inp,Object.assign({},o,{onText:null})), t=r.text.trim();
  if(r.truncated) throw {code:'invalid_json',message:'truncated',text:t};
  const tries=[t]; const f=/```(?:json)?\s*([\s\S]*?)```/.exec(t); if(f) tries.push(f[1]);
  const a=t.search(/[\[{]/), b=Math.max(t.lastIndexOf('}'),t.lastIndexOf(']')); if(a>=0&&b>a) tries.push(t.slice(a,b+1));
  for(const s of tries){ try{ return JSON.parse(s); }catch(_){} }
  throw {code:'invalid_json',message:'no JSON',text:t};
};
sample.limits=async()=>({maxPromptBytes:1e6,images:{maxCount:4,maxInputBytes:2e7,mediaTypes:['image/jpeg','image/png','image/webp']}});

/* 저장: IndexedDB. 앱이 쓰는 db 인터페이스의 일부만 흉내 낸다. */
let dbP=null;
const open=()=>dbP||(dbP=new Promise((res,rej)=>{ const r=indexedDB.open('paper-reader',1); r.onupgradeneeded=()=>r.result.createObjectStore('docs'); r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }));
const tx=async(mode,fn)=>{ const d=await open(); return new Promise((res,rej)=>{ const t=d.transaction('docs',mode), rq=fn(t.objectStore('docs')); t.oncomplete=()=>res(rq&&rq.result); t.onerror=()=>rej({code:t.error&&t.error.name==='QuotaExceededError'?'quota_exceeded':'unavailable'}); t.onabort=t.onerror; }); };
const col={ doc:k=>({ set:o=>tx('readwrite',s=>s.put(o,k)), delete:()=>tx('readwrite',s=>s.delete(k)) }),
  where:(f,op,v)=>({ limit:()=>({ get:async()=>({docs:(await tx('readonly',s=>s.getAll())).filter(o=>o&&o[f]===v).map(o=>({data:()=>o}))}) }) }) };
const db={collection:()=>col}, user={id:async()=>'local'};

const downloads={ save:async({filename,data})=>{ const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data])); const a=document.createElement('a'); a.href=url; a.download=filename; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(url),5000); return {status:'saved'}; } };
const desktop=bridge?{ fs:{readdir:bridge.readdir,readFile:bridge.readFile,exists:bridge.exists}, os:{platform:async()=>bridge.platform,homedir:async()=>bridge.homedir},
  permissions:{state:async()=>'granted',request:async()=>({}),manage:async()=>{}} }:null;
const caps={sample,db,user,downloads,desktop};
window.claude={use:async name=>caps[name]||null};

/* API 키 설정 창 */
function settings(){
  const old=document.getElementById('prSet'); if(old){ old.remove(); return; }
  const el=(t,p,...k)=>{ const e=document.createElement(t); Object.assign(e,p||{}); e.append(...k); return e; };
  const key=el('input',{type:'password',id:'prKey',value:ls.get('pr.apikey',''),placeholder:'sk-ant-…',autocomplete:'off'}); key.style.width='100%';
  const model=el('select',{id:'prModel'},...MODELS.map(([v,t])=>el('option',{value:v,textContent:t,selected:ls.get('pr.model',MODELS[0][0])===v}))); model.style.width='100%';
  const box=el('div',{id:'prSet'},
    el('h2',{textContent:'API 키 설정'}),
    el('p',{className:'small muted',textContent:'이 판은 Anthropic API 키로 번역과 분석을 합니다. 키는 platform.claude.com 의 Console에서 만들 수 있고, 사용한 만큼 API 요금이 청구됩니다(claude.ai 요금제와 별도). 키는 이 기기에만 저장되며 Anthropic API로만 보냅니다. 공용 컴퓨터에서는 넣지 마세요.'}),
    el('label',{htmlFor:'prKey',className:'small muted',textContent:'API 키'}), key,
    el('label',{htmlFor:'prModel',className:'small muted',textContent:'모델'}), model,
    el('div',{className:'rowf'}, el('button',{className:'pri',textContent:'저장',onclick:()=>{ ls.set('pr.apikey',key.value.trim()); ls.set('pr.model',model.value); box.remove(); mark(); }}),
      el('button',{textContent:'키 지우기',onclick:()=>{ ls.set('pr.apikey',''); box.remove(); mark(); }}), el('button',{className:'ghost',textContent:'닫기',onclick:()=>box.remove()})));
  box.style.cssText='position:fixed;right:1rem;top:3.4rem;z-index:20;width:min(26rem,calc(100% - 2rem));background:var(--surface);border:1px solid var(--accent);border-radius:10px;padding:1rem;display:flex;flex-direction:column;gap:.5rem;box-shadow:0 6px 24px rgba(0,0,0,.18)';
  document.body.append(box); key.focus();
}
let btn; function mark(){ if(btn) btn.textContent=ls.get('pr.apikey','')?'API 키 설정':'API 키를 넣어 주세요'; if(btn) btn.className=ls.get('pr.apikey','')?'':'pri'; }
document.addEventListener('DOMContentLoaded',()=>{
  btn=document.createElement('button'); btn.id='keyBtn'; btn.onclick=settings; mark();
  const head=document.querySelector('claude-header')||document.body; head.append(btn);
  const note=document.getElementById('usageNote'); if(note) note.textContent='번역과 분석은 넣어 둔 Anthropic API 키의 사용량으로 처리됩니다. 논문과 메모는 이 기기에만 저장됩니다.';
});
})();
