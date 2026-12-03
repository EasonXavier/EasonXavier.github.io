(() => {
 'use strict';
 const $=id=>document.getElementById(id);
 const form=$('verification-form'),container=$('parties'),submit=$('verify-submit'),result=$('verification-result'),error=$('request-error');
 let rowId=0,revision=0,controller=null,scheme='registration-v2';
 const drafts={};
 const countries=[['CN','中国内地'],['HK','中国香港'],['MO','中国澳门'],['TW','中国台湾'],['US','美国'],['GB','英国'],['SG','新加坡'],['DE','德国'],['FR','法国'],['JP','日本'],['AU','澳大利亚'],['CA','加拿大'],['','其他国家／地区']];
 const endpoint=window.CONTRACT_VERIFICATION_CONFIG?.endpoint||'';
 const ready=(()=>{try{const u=new URL(endpoint);return u.protocol==='https:'||(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname));}catch{return false;}})();
 if(!ready){$('service-notice').hidden=false;$('service-notice').textContent='核验服务正在接入，暂不能提交。';submit.disabled=true;}
 try{document.documentElement.dataset.theme=localStorage.getItem('contract-verification-theme')||'light';}catch{document.documentElement.dataset.theme='light';}
 $('theme-toggle').addEventListener('click',()=>{const theme=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=theme;try{localStorage.setItem('contract-verification-theme',theme);}catch{}});
 function resetResult(){revision++;controller?.abort();controller=null;result.hidden=true;error.hidden=true;submit.disabled=!ready;submit.textContent='核验编号';}
 function fitTextArea(input){input.style.height='auto';const height=input.scrollHeight+2;input.style.height=Math.max(48,Math.min(height,240))+'px';input.style.overflowY=height>240?'auto':'hidden';}
 function fitAll(){form.querySelectorAll('textarea').forEach(input=>{if(!input.closest('[hidden]'))fitTextArea(input);});}
 function refreshRows(){
  const removable=container.children.length>2;
  Array.from(container.children).forEach((row,index)=>{row.dataset.removable=String(removable);row.querySelector('legend').textContent='签约方 '+(index+1);const button=row.querySelector('.remove-party');button.disabled=!removable;button.hidden=!removable;button.setAttribute('aria-label','移除签约方 '+(index+1));});
 }
 function reveal(element){element.hidden=false;element.focus({preventScroll:true});element.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}
 function field(row,id,key,label,value='',multiline=false){
  const wrap=document.createElement('div');wrap.className='party-field '+key;
  const lab=document.createElement('label');lab.htmlFor='party-'+id+'-'+key;lab.textContent=label;
  const input=document.createElement(multiline?'textarea':'input');input.id=lab.htmlFor;input.dataset.field=key;input.required=true;input.value=value;input.autocomplete='off';if(multiline)input.rows=1;
  wrap.append(lab,input);row.append(wrap);return input;
 }
 function readParties(){return Array.from(container.children,row=>{
  const get=key=>row.querySelector('[data-field='+key+']').value;
  if(scheme==='name-v1')return {role:get('role'),name:get('name')};
  const country=get('kind')||get('jurisdiction').trim().toUpperCase();return {role:get('role'),jurisdiction:country,registry:country==='CN'?'USCC':get('registry'),identifier:get('identifier')};
 });}
 function addParty(data={role:''}){
  const id=++rowId,row=document.createElement('fieldset');row.className='verification-party';row.dataset.scheme=scheme;
  const legend=document.createElement('legend');row.append(legend);
  const role=field(row,id,'role','签约角色',data.role||'');role.setAttribute('list','party-roles');
  if(scheme==='name-v1')field(row,id,'name','完整名称',data.name||'',true);
  else{
   const kindWrap=document.createElement('div');kindWrap.className='party-field kind';const kindLabel=document.createElement('label');kindLabel.htmlFor='party-'+id+'-kind';kindLabel.textContent='登记国家／地区';
   const kind=document.createElement('select');kind.id=kindLabel.htmlFor;kind.dataset.field='kind';for(const [value,label] of countries){const option=document.createElement('option');option.value=value;option.textContent=label;kind.append(option);}const selectedCountry=(data.jurisdiction||'CN').toUpperCase();kind.value=countries.some(([value])=>value===selectedCountry)?selectedCountry:'';kindWrap.append(kindLabel,kind);row.append(kindWrap);
   const identifier=field(row,id,'identifier','统一社会信用代码',data.identifier||'',true);identifier.autocapitalize='characters';identifier.spellcheck=false;
   const jurisdiction=field(row,id,'jurisdiction','国家／地区代码',data.jurisdiction==='CN'?'':data.jurisdiction||'');jurisdiction.maxLength=2;jurisdiction.pattern='[A-Za-z]{2}';jurisdiction.placeholder='如 HK、US、GB';jurisdiction.setAttribute('list','jurisdictions');
   const registry=field(row,id,'registry','登记机关／辖区',data.registry==='USCC'?'':data.registry||'',true);registry.maxLength=256;registry.placeholder='如 ACRA；或含州名的登记机关';
   const refreshKind=()=>{const domestic=kind.value==='CN',other=kind.value==='';row.dataset.otherCountry=String(other);identifier.previousElementSibling.textContent=domestic?'统一社会信用代码':'登记号码';identifier.placeholder=domestic?'证照上的18位代码':'登记机关签发的号码';identifier.maxLength=128;identifier.setCustomValidity('');jurisdiction.parentElement.hidden=!other;jurisdiction.required=other;jurisdiction.disabled=!other;registry.parentElement.hidden=domestic;registry.required=!domestic;registry.disabled=domestic;fitAll();};
   kind.addEventListener('change',()=>{resetResult();refreshKind();});refreshKind();
  }
  const remove=document.createElement('button');remove.type='button';remove.className='verify-button remove-party';remove.textContent='移除';remove.addEventListener('click',()=>{resetResult();row.remove();refreshRows();fitAll();});row.append(remove);container.append(row);refreshRows();fitAll();
 }
 function resetParties(parties){container.replaceChildren();rowId=0;(parties||[{role:'卖方'},{role:'买方'}]).forEach(addParty);}
 function changeScheme(next){drafts[scheme]=readParties();resetResult();scheme=next;resetParties(drafts[scheme]);$('mode-caption').textContent=scheme==='registration-v2'?'登记号码核验':'早期名称编号核验';$('legacy-mode').textContent=scheme==='registration-v2'?'核验早期名称编号':'改用登记号码核验';$('legacy-mode').setAttribute('aria-pressed',String(scheme==='name-v1'));$('party-help').textContent=scheme==='registration-v2'?'内地主体填写统一社会信用代码；境外主体填写登记号、国家／地区和登记机关。':'仅用于早期已发编号。请按发号时记录填写全部签约方完整名称及角色。';}
 resetParties();
 $('legacy-mode').addEventListener('click',()=>changeScheme(scheme==='registration-v2'?'name-v1':'registration-v2'));
 $('add-party').addEventListener('click',()=>{resetResult();addParty();container.lastElementChild.querySelector('input').focus();});
 form.addEventListener('input',event=>{resetResult();if(event.target.setCustomValidity)event.target.setCustomValidity('');if(event.target instanceof HTMLTextAreaElement)fitTextArea(event.target);});
 window.addEventListener('resize',fitAll);document.fonts.ready.then(fitAll);
 $('clear-form').addEventListener('click',()=>{resetResult();form.reset();drafts['name-v1']=drafts['registration-v2']=undefined;resetParties();fitAll();$('contract-number').focus();});
 function show(data){
  if(typeof data.matched!=='boolean')throw new Error('核验服务返回异常，请稍后重试。');
  result.dataset.state=data.matched?'matched':'mismatch';$('result-details').hidden=!data.matched;
  if(!data.matched){$('result-label').textContent='信息未匹配';$('result-title').textContent='核验未通过';$('result-description').textContent=scheme==='registration-v2'?'请核对完整编号、全部签约方登记信息及各自角色后重试。':'请核对完整编号、全部签约方名称及各自角色后重试。';$('result-date').textContent='';$('result-serial').textContent='';}
  else{
   const historical=data.verification==='historical_registration',voided=data.registration_status==='void',known=data.registration_status==='issued';
   $('result-label').textContent=historical?'历史编号登记核对':'编号与签约方信息匹配';$('result-title').textContent=voided?'此编号已作废':historical?'历史登记信息匹配':known?'核验通过':'编码匹配，登记待确认';
   $('result-description').textContent=voided?'该号码已被发号方标记作废，请向发号方核对替代文件。':historical?'此结果来自历史登记记录，不属于新格式编码核验。':known?(scheme==='registration-v2'?'全部签约方登记信息及角色与编号匹配。':'早期登记的签约方名称及角色与编号匹配。'):'未查到该号码的登记记录，请向发号方进一步核对。';
   if(voided||!known)result.dataset.state='attention';$('result-date').textContent=data.date||'未登记';$('result-serial').textContent=data.serial||'历史编号无新流水';
  }
  reveal(result);
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(!ready)return;
  if(scheme==='registration-v2')for(const row of container.children){const domestic=row.querySelector('[data-field=kind]').value==='CN',id=row.querySelector('[data-field=identifier]');if(domestic&&!/^[0-9ABCDEFGHJKLMNPQRTUWXY]{18}$/.test(id.value.trim().toUpperCase())){id.setCustomValidity('请填写18位统一社会信用代码，不使用I、O、Z、S、V');id.reportValidity();return;}}
  resetResult();const ticket=revision;controller=new AbortController();const activeController=controller;submit.disabled=true;submit.textContent='正在核验…';
  const payload={number:$('contract-number').value.trim(),parties:readParties()},timeout=setTimeout(()=>activeController.abort(),15000);
  try{const response=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:activeController.signal});const data=await response.json().catch(()=>{throw new Error('核验服务返回异常，请稍后重试。');});if(ticket!==revision)return;if(!response.ok)throw new Error(data.error||'核验服务暂不可用，请稍后重试。');show(data);}
  catch(e){if(ticket===revision){error.textContent=e.name==='AbortError'?'核验超时，请稍后重试。':e instanceof TypeError?'暂时无法连接核验服务，请稍后重试。':e.message;reveal(error);}}
  finally{clearTimeout(timeout);if(ticket===revision){controller=null;submit.disabled=!ready;submit.textContent='核验编号';}}
 });
})();
