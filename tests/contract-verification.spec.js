const {expect,test}=require('@playwright/test');
const sample='120301-abcdefghijklmnopqrstuvwx';
const ids=['91110000123456789X','91310000987654321A'];
const registry='Delaware Division of Corporations — Business Entity Registration Department';
async function openForm(page){await page.goto('/contract-verification/index.html');await page.locator('.verification-party').first().waitFor();await page.evaluate(()=>document.fonts.ready);}
async function mockResponse(page,result,observe=()=>{}){await page.route('**/api/public/contract-numbers/verify',async route=>{const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'};if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return;}observe(route.request().postDataJSON());await route.fulfill({contentType:'application/json',headers,body:JSON.stringify(result)});});}

test('aligns registration fields and keeps the default primary action in the desktop viewport',async({page})=>{
 await openForm(page);
 const geometry=await page.evaluate(()=>{const row=document.querySelector('.verification-party'),role=row.querySelector('.role label').getBoundingClientRect(),id=row.querySelector('.identifier label').getBoundingClientRect();return {width:innerWidth,delta:Math.abs(role.top-id.top),height:row.querySelector('.identifier textarea').getBoundingClientRect().height,bottom:document.querySelector('#verify-submit').getBoundingClientRect().bottom,viewport:innerHeight};});
 if(geometry.width>600){expect(geometry.delta).toBeLessThanOrEqual(2);expect(geometry.bottom).toBeLessThanOrEqual(geometry.viewport);}
 expect(geometry.height).toBeLessThanOrEqual(56);await expect(page.locator('.verification-party button:visible')).toHaveCount(0);await expect(page.locator('[data-field=name]')).toHaveCount(0);
});

test('shows the complete number and long registry without horizontal clipping',async({page})=>{
 await openForm(page);await page.locator('#contract-number').fill(sample);const first=page.locator('.verification-party').first();await first.locator('[data-field=kind]').selectOption('US');await first.locator('[data-field=identifier]').fill('REG-2026-1234567');await first.locator('[data-field=registry]').fill(registry);
 await expect(page.locator('#contract-number')).toHaveValue(sample);await expect(first.locator('[data-field=registry]')).toHaveValue(registry);
 const fields=await page.locator('#contract-number,[data-field=identifier],[data-field=registry]:visible').evaluateAll(nodes=>nodes.map(n=>({scroll:n.scrollHeight,visible:n.clientHeight,left:n.getBoundingClientRect().left,right:n.getBoundingClientRect().right,width:innerWidth})));
 for(const field of fields){expect(field.scroll).toBeLessThanOrEqual(field.visible+1);expect(field.left).toBeGreaterThanOrEqual(0);expect(field.right).toBeLessThanOrEqual(field.width);}
});

test('keeps visible party numbering consecutive after removing and adding rows',async({page})=>{
 await openForm(page);await page.getByRole('button',{name:'添加签约方'}).click();await expect(page.locator('.verification-party button:visible')).toHaveCount(3);
 const overlaps=await page.locator('.verification-party').evaluateAll(rows=>rows.some(row=>{const b=row.querySelector('button').getBoundingClientRect();return [...row.querySelectorAll('label,input,textarea,select')].some(e=>{const r=e.getBoundingClientRect();return Math.min(b.right,r.right)-Math.max(b.left,r.left)>1&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>1;});}));expect(overlaps).toBe(false);
 await page.getByRole('button',{name:'移除签约方 2',exact:true}).click();await expect(page.locator('.verification-party legend')).toHaveText(['签约方 1','签约方 2']);await expect(page.locator('.verification-party button:visible')).toHaveCount(0);await page.getByRole('button',{name:'添加签约方'}).click();await expect(page.locator('.verification-party legend')).toHaveText(['签约方 1','签约方 2','签约方 3']);
});

test('submits identifiers without names, reveals result, and clears stale result on edit',async({page})=>{
 let payload;await mockResponse(page,{matched:true,verification:'authenticated_code',registration_status:'issued',date:'2026-12-03',serial:'01'},p=>payload=p);
 await openForm(page);await page.locator('#contract-number').fill(sample);for(let i=0;i<2;i++)await page.locator('[data-field=identifier]').nth(i).fill(ids[i]);await page.getByRole('button',{name:'核验编号',exact:true}).click();await expect(page.locator('#result-title')).toHaveText('核验通过');
 expect(payload).toEqual({number:sample,parties:[{role:'卖方',jurisdiction:'CN',registry:'USCC',identifier:ids[0]},{role:'买方',jurisdiction:'CN',registry:'USCC',identifier:ids[1]}]});await expect(page.locator('#verification-result')).toBeFocused();
 await expect.poll(async()=>page.locator('#verification-result').evaluate(element=>element.getBoundingClientRect().bottom)).toBeLessThanOrEqual(page.viewportSize().height);const box=await page.locator('#verification-result').boundingBox();expect(box.y).toBeGreaterThanOrEqual(60);
 await page.locator('[data-field=identifier]').first().fill('91110000123456788X');await expect(page.locator('#verification-result')).toBeHidden();await page.getByRole('button',{name:'清空',exact:true}).click();await expect(page.locator('#contract-number')).toHaveValue('');await expect(page.locator('.verification-party')).toHaveCount(2);
});

test('submits overseas jurisdiction and registry and supports an unlisted country',async({page})=>{
 let payload;await mockResponse(page,{matched:false,verification:'mismatch'},p=>payload=p);await openForm(page);await page.locator('#contract-number').fill(sample);const first=page.locator('.verification-party').first();await first.locator('[data-field=kind]').selectOption('');await first.locator('[data-field=jurisdiction]').fill('NL');await first.locator('[data-field=registry]').fill('KVK');await first.locator('[data-field=identifier]').fill('12345678');await page.locator('[data-field=identifier]').nth(1).fill(ids[1]);await page.getByRole('button',{name:'核验编号',exact:true}).click();await expect(page.locator('#result-title')).toHaveText('核验未通过');expect(payload.parties[0]).toEqual({role:'卖方',jurisdiction:'NL',registry:'KVK',identifier:'12345678'});
});

test('retains an explicit name-only path for early numbers and preserves registration drafts',async({page})=>{
 let payload;await mockResponse(page,{matched:false,verification:'mismatch'},p=>payload=p);await openForm(page);await page.locator('#contract-number').fill(sample);await page.locator('[data-field=identifier]').first().fill(ids[0]);await page.getByRole('button',{name:'核验早期名称编号',exact:true}).click();await expect(page.locator('[data-field=identifier]')).toHaveCount(0);await page.locator('[data-field=name]').nth(0).fill('历史测试卖方');await page.locator('[data-field=name]').nth(1).fill('历史测试买方');await page.getByRole('button',{name:'核验编号',exact:true}).click();await expect(page.locator('#result-title')).toHaveText('核验未通过');expect(payload.parties).toEqual([{role:'卖方',name:'历史测试卖方'},{role:'买方',name:'历史测试买方'}]);await page.getByRole('button',{name:'改用登记号码核验',exact:true}).click();await expect(page.locator('[data-field=identifier]').first()).toHaveValue(ids[0]);
});

test('keeps fields inside cards in the dark theme',async({page})=>{
 await openForm(page);await page.getByRole('button',{name:'切换明暗主题'}).click();await expect(page.locator('html')).toHaveAttribute('data-theme','dark');const overflow=await page.locator('.verification-party').evaluateAll(rows=>rows.some(row=>{const card=row.getBoundingClientRect();return [...row.querySelectorAll('input,textarea,select')].filter(n=>n.getBoundingClientRect().height).some(field=>{const box=field.getBoundingClientRect();return box.left<card.left||box.right>card.right;});}));expect(overflow).toBe(false);
});
