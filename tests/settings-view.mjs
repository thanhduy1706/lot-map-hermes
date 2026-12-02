import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const c={React:{useState:x=>[x,()=>{}],useRef:()=>({current:null}),useEffect:()=>{}},jsx:(tag,props)=>({tag,props}),jsxs:(tag,props)=>({tag,props}),SettingsControls:()=>{},saveSettings:x=>{c.changes=x}}
vm.createContext(c)
for(const file of ['quota.js','themes.js','settings.js','settings-view.js'])vm.runInContext(readFileSync(new URL('../src/'+file,import.meta.url),'utf8'),c)
vm.runInContext('globalThis.api={settingsSearchTree,resetSettingsGroup,SettingsPanel,demoQuotaData}',c)
const tree={tag:'section',props:{children:[{tag:'label',props:{children:['Font size']}},{tag:'label',props:{children:['Quota layout']}}]}}
assert.equal(c.api.settingsSearchTree(tree,'quota').props.children.length,1)
assert.equal(c.api.settingsSearchTree(tree,'').props.children.length,2)
c.api.resetSettingsGroup('appearance');assert.equal(c.changes.themeMode,'auto');assert.equal(c.changes.quotaCacheEnabled,undefined)
let closed=false;const panel=c.api.SettingsPanel({C:{line:'#333'},onClose:()=>closed=true})
assert.equal(panel.props.style.height,'100%');assert.equal(panel.props.style.minHeight,0)
panel.props.onKeyDown({key:'Escape'});assert.ok(closed)
const demo=c.api.demoQuotaData(Date.now());assert.ok(demo.accounts.length>=2)
console.log('PASS: settings workspace bounds, search, group reset, Escape and synthetic preview accounts')
