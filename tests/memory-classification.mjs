import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const tools=[
 'honcho_search','honcho_profile','honcho_context','honcho_reasoning',
 'mem0_search','hindsight_recall','mnemosyne_search','byterover_search','supermemory_search',
 'memory','recall','remember','slm_recall','vibo_search','HONCHO_SEARCH',
 'mcp__honcho__search','functions.honcho_search'
]
const controls=[['terminal','shell'],['read_file','files'],['web_search','web'],['browser_exec','browser'],['delegate_task','agents'],['skill_view','skills'],['hook_status','hooks'],['unknown_tool','shell']]
for(const [file,name] of [['src/desktop-adapter.js','classify'],['src/tui-adapter.mjs','station']]){
 const source=readFileSync(new URL('../'+file,import.meta.url),'utf8')
 const start=source.indexOf(`function ${name}(name) {`),end=source.indexOf('\n}',start)+2
 assert.ok(start>=0&&end>start,file)
 const classify=vm.runInNewContext('('+source.slice(start,end)+')')
 for(const tool of tools)assert.equal(classify(tool).toLowerCase(),'memory',`${file}: ${tool}`)
 for(const [tool,want] of controls){const expected=name==='classify'&&want==='web'?'network':want;assert.equal(classify(tool).toLowerCase(),expected,`${file}: ${tool}`)}
}
// Exercise actual shipped Desktop event routing and pure TUI snapshot, without live files.
let desktop=readFileSync(new URL('../desktop/plugin.js',import.meta.url),'utf8').replace(/^import [^\r\n]*\r?\n/gm,'').replace('export default {','globalThis.plugin={')
const dc={};vm.runInNewContext(desktop+'\nglobalThis.api={receive,getSession,asBoard}',dc)
for(const [i,tool] of tools.entries()){
 dc.api.receive({type:'tool.start',session_id:'synthetic-memory',payload:{name:tool,tool_id:String(i)}})
 dc.api.receive({type:'tool.complete',session_id:'synthetic-memory',payload:{name:tool,tool_id:String(i),is_error:i===0}})
}
const session=dc.api.getSession('synthetic-memory')
assert.equal(session.counts.Memory,tools.length);assert.equal(session.errors.Memory,1)
assert.equal(session.counts.Shell,undefined)
assert.ok(dc.api.asBoard(session,'demo',null).entries.every(e=>e.station==='memory'))
const rows=tools.flatMap((tool,i)=>[{t:i*2+1,kind:'start',tool,session:'synthetic',call:String(i)},{t:i*2+2,kind:'complete',tool,session:'synthetic',call:String(i),error:i===0}])
const tc={process:{env:{HERMES_HOME:'synthetic-home'},platform:'linux'},join:(...parts)=>parts.join('/'),homedir:()=>'',readFileSync:()=>rows.map(JSON.stringify).join('\n')}
let tui=readFileSync(new URL('../tui/lot-map.mjs',import.meta.url),'utf8').replace(/^import [^\r\n]*\r?\n/gm,'').replace('export default function register','function register')
vm.runInNewContext(tui+'\nglobalThis.board=snapshot()',tc)
assert.equal(tc.board.counts.memory,tools.length);assert.equal(tc.board.faults.memory,1)
assert.equal(tc.board.counts.shell,undefined);assert.ok(tc.board.entries.every(e=>e.station==='memory'))
console.log('PASS: memory-provider names, namespace/case normalization, non-memory controls and shipped Desktop/TUI event routing')
