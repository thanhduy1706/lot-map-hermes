import {readdirSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
const tests=readdirSync(join(root,'tests')).filter(x=>x.endsWith('.mjs')).sort()
for(const file of tests){const r=spawnSync(process.execPath,[join(root,'tests',file)],{cwd:root,stdio:'inherit'});if(r.status!==0)process.exit(r.status||1)}
console.log(`PASS: ${tests.length} Node suites`)
