import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {fileURLToPath} from 'node:url'
const root = fileURLToPath(new URL('../', import.meta.url))
const element = (type, props, key) => typeof type === 'function' ? type(props) : ({type, props:props || {}, key})
const context = vm.createContext({jsx:element, jsxs:element, Intl, Date})
vm.runInContext(fs.readFileSync(root+'src/quota.js','utf8'), context)
const viewPath = root+'src/quota-view.js'
if(fs.existsSync(viewPath)) vm.runInContext(fs.readFileSync(viewPath,'utf8'), context)
assert.equal(vm.runInContext('typeof visibleQuotaAccounts',context),'function','visibleQuotaAccounts must be globally available')
vm.runInContext('globalThis.api={visibleQuotaAccounts,AccountQuotaView}',context)
const {visibleQuotaAccounts:visible,AccountQuotaView:render}=context.api
const now = Date.parse('2026-01-01T12:00:00Z')
const window = (kind,remaining,extra={}) => ({kind,label:kind==='session'?'5 hour':kind==='weekly'?'7 day':'Daily',remaining,used:remaining===null?null:100-remaining,reset:now+3600000,stale:false,level:remaining===null?'unknown':remaining<=5?'critical':remaining<=20?'warning':'normal',...extra})
const data = {accounts:[
 {key:'beta',providerId:'synthetic',providerLabel:'Synthetic',label:'Beta',windows:[window('weekly',0)]},
 {key:'alpha',providerId:'synthetic',providerLabel:'Synthetic',label:'Alpha',windows:[window('session',80),window('weekly',10)]},
 {key:'empty',providerId:'synthetic',providerLabel:'Synthetic',label:'Empty',windows:[]},
 {key:'stale',providerId:'synthetic',providerLabel:'Synthetic',label:'Stale',stale:true,windows:[window('session',90)]}
]}
const keys = xs => Array.from(xs,x=>x.key)
const before=JSON.stringify(data)
assert.deepEqual(keys(visible(data,{},now)),['alpha','beta','empty','stale'])
assert.deepEqual(keys(visible(data,{quotaAccountMode:'custom',quotaShownAccounts:['beta']},now)),['beta'])
assert.equal(visible(data,{quotaAccountMode:'custom',quotaShownAccounts:[]},now).length,0)
assert.deepEqual(keys(visible(data,{quotaSearch:'  ALP  '},now)),['alpha'])
assert.equal(visible(data,{quotaSearch:'synthetic'},now).length,4)
assert.deepEqual(keys(visible(data,{quotaStatusFilter:'warning'},now)),['alpha','beta'])
assert.deepEqual(keys(visible(data,{quotaStatusFilter:'unknown'},now)),['empty','stale'])
assert.deepEqual(Array.from(visible(data,{quotaWindowFilter:'session'},now)[0].windows,x=>x.kind),['session'])
assert.equal(visible(data,{quotaWindowFilter:'session',quotaStatusFilter:'warning'},now).length,0)
assert.deepEqual(keys(visible(data,{quotaSort:'remaining'},now)),['beta','alpha','empty','stale'])
assert.equal(JSON.stringify(data),before,'filtering must not mutate inputs')
console.log('quota-layout: filtering tests passed')
const nodes = tree => !tree || typeof tree !== 'object' ? [] : [tree,...(Array.isArray(tree.props?.children)?tree.props.children:[tree.props?.children]).flat(Infinity).flatMap(nodes)]
const text = tree => tree == null || typeof tree === 'boolean' ? '' : typeof tree !== 'object' ? String(tree) : (Array.isArray(tree.props?.children)?tree.props.children:[tree.props?.children]).flat(Infinity).map(text).join(' ')
vm.runInContext(fs.readFileSync(root+'src/themes.js','utf8'),context)
for(const layout of ['cards','compact','comparison']) {
 const tree=render({data,C:vm.runInContext("themePalette('paper')",context),settings:{quotaLayout:layout},now,timeZone:'UTC'})
 assert.ok(tree,`${layout} must render`)
 assert.equal(tree.props['data-quota-layout'],layout)
 assert.match(text(tree),/Alpha/)
 assert.match(text(tree),/Session/)
 assert.match(text(tree),/Weekly/)
 assert.match(text(tree),/0%/,'zero remaining is valid')
 assert.match(text(tree),/13:00/)
 assert.match(text(tree),/1h/)
 assert.match(text(tree),/Stale/)
 assert.match(text(tree),/No quota windows/)
 const progress=nodes(tree).filter(x=>x.type==='progress')
 assert.equal(progress.length,3,'only confirmed windows have progress bars')
 assert.ok(progress.some(x=>x.props.value===0),'zero has a real progress bar')
 assert.ok(progress.every(x=>x.props.max===100&&x.props['aria-label']))
 assert.ok(nodes(tree).some(x=>String(x.props.title).includes('Source: Synthetic')))
 assert.equal(nodes(tree).filter(x=>x.props.role==='table').length,layout==='comparison'?1:0)
 const hidden=render({data,settings:{quotaLayout:layout,showQuotaBar:false,showQuotaReset:false,showQuotaCountdown:false,showQuotaIcons:false},now,timeZone:'UTC'})
 assert.equal(nodes(hidden).filter(x=>x.type==='progress').length,0)
 assert.doesNotMatch(text(hidden),/13:00|1h|↻|◷|◉|◔|⚠/)
}
const privateTree=render({data,settings:{quotaPrivateLabels:true},now})
assert.doesNotMatch(JSON.stringify(privateTree),/Alpha|Beta|alpha|beta/,'private labels must not leak in titles or DOM keys')
assert.match(text(privateTree),/Account 1/)
assert.match(text(render({data:null,now})),/unavailable|No quota/i)
assert.match(text(render({data:{accounts:[]},now})),/No quota accounts/)
assert.match(text(render({data,settings:{quotaSearch:'absent'},now})),/No accounts match/)
assert.match(text(render({data:{...data,error:'source failed'},now})),/Source unavailable/)
assert.match(text(render({data:{...data,stale:true},now})),/Stale/)
assert.equal(nodes(render({data:{...data,stale:true},now})).filter(x=>x.type==='progress').length,0)
assert.equal(render({data,settings:{showQuota:false},now}),null)
assert.ok(render({data,settings:{showQuota:false},preview:true,now}))
const expired={accounts:[{key:'old',label:'Old',windows:[window('session',55,{reset:now})]}]}
assert.equal(visible(expired,{quotaStatusFilter:'warning'},now).length,0)
assert.equal(visible(expired,{quotaStatusFilter:'unknown'},now).length,1)
assert.doesNotMatch(text(render({data:expired,now})),/55%/)
const byReset={accounts:[{key:'late',label:'Late',windows:[window('session',50,{reset:now+7200000})]},{key:'soon',label:'Soon',windows:[window('session',50)]},{key:'missing',label:'Missing',windows:[window('session',50,{reset:null})]}]}
assert.deepEqual(keys(visible(byReset,{quotaSort:'reset'},now)),['soon','late','missing'])
assert.equal(visible({accounts:[{key:'invalid',windows:[null]}]},{quotaStatusFilter:'unknown'},now).length,1)
const sourceFailed={...data,error:'internal-secret-error'}
assert.equal(nodes(render({data:sourceFailed,now})).filter(x=>x.type==='progress').length,0,'source errors cannot assert cached allowances')
assert.doesNotMatch(JSON.stringify(render({data:sourceFailed,now})),/internal-secret-error/)
console.log('quota-layout: cards, compact, comparison and state tests passed')
const longData={accounts:[{key:'long',label:'Synthetic account '.repeat(30),providerLabel:'SyntheticProvider'.repeat(30),windows:[window('other',100,{label:'SyntheticWindow'.repeat(30)})]}]}
for(const layout of ['cards','compact','comparison']) {
 const tree=render({data:longData,settings:{quotaLayout:layout},now,timeZone:'UTC'})
 assert.equal(tree.props.style.minWidth,0)
 assert.equal(tree.props.style.maxWidth,'100%')
 assert.equal(tree.props.style.overflowWrap,'anywhere')
 const styled=nodes(tree).filter(x=>x.props.style)
 assert.ok(styled.every(x=>!x.props.style.width || x.props.style.width==='100%'),'no fixed widths that overflow a 280px host')
 assert.ok(styled.every(x=>!x.props.style.whiteSpace || x.props.style.whiteSpace!=='nowrap'),'long synthetic content must wrap')
 if(layout==='cards') assert.ok(styled.some(x=>x.props.style.gridTemplateColumns==='repeat(auto-fit,minmax(min(100%,240px),1fr))'))
 if(layout==='comparison') {
   const grids=styled.filter(x=>x.props.style.gridTemplateColumns)
   assert.ok(grids.length>1)
   assert.equal(new Set(grids.map(x=>x.props.style.gridTemplateColumns)).size,1,'header and window cells use identical zero-minimum tracks')
   assert.equal(nodes(tree).filter(x=>x.props.role==='columnheader').length,4)
 }
}
assert.deepEqual(keys(visible(data,{quotaPrivateLabels:true,quotaSearch:'alpha'},now)),[],'search must not reveal a private account label')
const immutable=JSON.parse(JSON.stringify(data))
const freeze=x=>{if(x&&typeof x==='object'){Object.freeze(x);Object.values(x).forEach(freeze)};return x}
freeze(immutable)
assert.doesNotThrow(()=>render({data:immutable,settings:freeze({quotaSort:'remaining',quotaWindowFilter:'weekly'}),now}))
for(const palette of vm.runInContext('THEME_NAMES',context)) {
 context.palette=palette
 assert.ok(render({data,C:vm.runInContext('themePalette(palette)',context),now,timeZone:'UTC'}))
}
console.log('quota-layout: narrow-host style guards, aligned comparison, privacy, immutability and all palettes passed')
