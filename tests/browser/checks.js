// Run await runLotMapChecks() in the isolated tests/browser harness, never a live Hermes page.
window.runLotMapChecks=async function(){
 const wait=()=>new Promise(r=>setTimeout(r,150)),results=[]
 const assert=(condition,label)=>{if(!condition)throw new Error(label);results.push(label)}
 const root=document.getElementById('root'),query=s=>root.querySelector(s)
 const setSelect=(label,value)=>{const el=[...root.querySelectorAll('label')].find(l=>l.textContent.startsWith(label))?.querySelector('select');if(!el)throw new Error('Missing '+label);el.value=value;el.dispatchEvent(new Event('change',{bubbles:true}))}
 query('[aria-label="Open settings"]').click();await wait()
 assert(!!query('[aria-label="Close settings"]'),'Settings opens')
 const c=query('.lm-settings-controls');c.scrollTop=c.scrollHeight
 assert(query('[aria-label="Close settings"]').getBoundingClientRect().top>=0,'Close remains visible after controls scroll')
 const label=[...root.querySelectorAll('label')].find(l=>l.textContent.trim()==='Use installed quota cache plugin');const checkbox=label.querySelector('input');if(!checkbox.checked)checkbox.click();await wait()
 setSelect('Show accounts','custom');await wait()
 const accounts=[...root.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Select quota accounts')
 assert(accounts.querySelectorAll('input').length===3,'Three synthetic source accounts are selectable')
 const inputs=[...accounts.querySelectorAll('input')];for(let i=0;i<inputs.length;i++)if(inputs[i].checked!==(i===0))inputs[i].click();await wait()
 query('[aria-label="Close settings"]').click();await wait()
 assert(document.activeElement===query('[aria-label="Open settings"]'),'Focus returns to Settings button')
 query('[aria-label="Account quota"] summary').click();await wait()
 assert(query('[data-quota-layout]').textContent.includes('64%')&&!query('[data-quota-layout]').textContent.includes('5%'),'Selected account only affects quota view')
 assert(query('[data-quota-layout]').textContent.includes('Weekly'),'Weekly remains separately labelled')
 const removePeer=window.harness.openPeer();await wait()
 query('[aria-label="Open settings"]').click();await wait();setSelect('Quota layout','compact');await wait()
 assert(document.querySelector('#peer [data-quota-layout]')?.dataset.quotaLayout==='compact','Saved settings synchronize to second mounted view')
 removePeer()
 setSelect('Show accounts','all');setSelect('Quota layout','comparison');await wait()
 query('[aria-label="Close settings"]').click();await wait();query('[aria-label="Account quota"] summary').click();await wait()
 assert(!!query('[role="table"]'),'Comparison layout renders aligned semantic table')
 await window.harness.scenario('stale');await wait()
 assert(query('[data-quota-layout]').querySelectorAll('progress').length===0,'Stale allowance is never shown as confirmed')
 await window.harness.scenario('denied');await wait()
 assert(query('[aria-label="Account quota"]').textContent.includes('unavailable'),'Denied quota source is explained')
 await window.harness.scenario('empty');await wait()
 assert(query('[data-quota-layout]').textContent.includes('No quota accounts'),'Empty quota source is explicit')
 await window.harness.scenario('ok');await wait()
 assert(!(window.testErrors||[]).length,'No uncaught browser errors')
 assert(document.documentElement.scrollWidth<=innerWidth,'No horizontal overflow')
 return results
}
