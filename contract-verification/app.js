(() => {
 'use strict';
 const $ = id => document.getElementById(id);
 const form=$('verification-form'), container=$('parties'), submit=$('verify-submit'), result=$('verification-result'), error=$('request-error');
 let rowId=0, revision=0, controller=null;
 const endpoint=window.CONTRACT_VERIFICATION_CONFIG?.endpoint || '';
 const ready=(()=>{try{const u=new URL(endpoint);return u.protocol==='https:'||(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname));}catch{return false;}})();
 if(!ready){$('service-notice').hidden=false;$('service-notice').textContent='核验服务正在接入，暂不能提交。';submit.disabled=true;}
 try{document.documentElement.dataset.theme=localStorage.getItem('contract-verification-theme')||'light';}catch{document.documentElement.dataset.theme='light';}
 $('theme-toggle').addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=theme;try{localStorage.setItem('contract-verification-theme',theme);}catch{}});
 function resetResult(){revision++;controller?.abort();controller=null;result.hidden=true;error.hidden=true;submit.disabled=!ready;submit.textContent='核验编号';}
 function refreshRemove(){for(const b of container.querySelectorAll('button'))b.disabled=container.children.length<=2;}
 function addParty(role=''){
  const id=++rowId,row=document.createElement('fieldset');row.className='verification-party';
  const legend=document.createElement('legend');legend.textContent='签约方 '+id;row.append(legend);
  for(const [field,label,value] of [['role','签约角色',role],['name','完整名称','']]){
   const wrap=document.createElement('div');wrap.className='party-field '+field;
   const lab=document.createElement('label');lab.htmlFor='party-'+id+'-'+field;lab.textContent=label;
   const input=document.createElement(field==='name'?'textarea':'input');input.id=lab.htmlFor;input.dataset.field=field;input.required=true;input.value=value;input.autocomplete='off';
   if(field==='role')input.setAttribute('list','party-roles');else input.rows=2;
   wrap.append(lab,input);row.append(wrap);
  }
  const remove=document.createElement('button');remove.type='button';remove.className='verify-button';remove.textContent='移除';remove.setAttribute('aria-label','移除签约方 '+id);
  remove.addEventListener('click',()=>{resetResult();row.remove();refreshRemove();});row.append(remove);container.append(row);refreshRemove();
 }
 addParty('卖方');addParty('买方');
 $('add-party').addEventListener('click',()=>{resetResult();addParty();container.lastElementChild.querySelector('input').focus();});
 form.addEventListener('input',resetResult);
 $('clear-form').addEventListener('click',()=>{resetResult();form.reset();container.replaceChildren();rowId=0;addParty('卖方');addParty('买方');$('contract-number').focus();});
 function show(data){
  if(typeof data.matched!=='boolean')throw new Error('核验服务返回异常，请稍后重试。');
  result.dataset.state=data.matched?'matched':'mismatch';
  $('result-details').hidden=!data.matched;
  if(!data.matched){$('result-label').textContent='信息未匹配';$('result-title').textContent='核验未通过';$('result-description').textContent='请核对完整编号、全部签约方名称及各自角色后重试。';$('result-date').textContent='';$('result-serial').textContent='';}
  else{
   const legacy=data.verification==='historical_registration',voided=data.registration_status==='void',known=data.registration_status==='issued';
   $('result-label').textContent=legacy?'历史编号登记核对':'编号与签约方信息匹配';
   $('result-title').textContent=voided?'此编号已作废':legacy?'历史登记信息匹配':known?'核验通过':'编码匹配，登记待确认';
   $('result-description').textContent=voided?'该号码已被发号方标记作废，请向发号方核对替代文件。':legacy?'此结果来自历史登记记录，不属于新格式编码核验。':known?'全部签约方名称及角色与编号匹配。':'未查到该号码的登记记录，请向发号方进一步核对。';
   if(voided||!known)result.dataset.state='attention';
   $('result-date').textContent=data.date||'未登记';$('result-serial').textContent=data.serial||'历史编号无新流水';
  }
  result.hidden=false;
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!ready)return;resetResult();const ticket=revision;controller=new AbortController();const activeController=controller;
  submit.disabled=true;submit.textContent='正在核验…';
  const payload={number:$('contract-number').value.trim(),parties:Array.from(container.children,row=>({name:row.querySelector('[data-field=name]').value,role:row.querySelector('[data-field=role]').value}))};
  const timeout=setTimeout(()=>activeController.abort(),15000);
  try{
   const response=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:activeController.signal});
   const data=await response.json().catch(()=>{throw new Error('核验服务返回异常，请稍后重试。');});if(ticket!==revision)return;
   if(!response.ok)throw new Error(data.error||'核验服务暂不可用，请稍后重试。');show(data);
  }catch(e){if(ticket===revision){error.textContent=e.name==='AbortError'?'核验超时，请稍后重试。':e instanceof TypeError?'暂时无法连接核验服务，请稍后重试。':e.message;error.hidden=false;}}
  finally{clearTimeout(timeout);if(ticket===revision){controller=null;submit.disabled=!ready;submit.textContent='核验编号';}}
 });
})();
