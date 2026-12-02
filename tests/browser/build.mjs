// Developer-only harness; no dependency downloaded or shipped into the runtime.
import {createRequire} from 'node:module'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {mkdirSync,writeFileSync,copyFileSync} from 'node:fs'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..'),out=process.argv[2]
if(!out)throw new Error('Pass an absolute scratch output directory')
const r=createRequire(process.env.LOT_MAP_HERMES_PACKAGE||join(root,'package.json'))
const {buildSync}=r('esbuild');mkdirSync(out,{recursive:true})
buildSync({entryPoints:[join(root,'tests/browser/app.js')],bundle:true,format:'iife',platform:'browser',outfile:join(out,'app.js'),alias:{'@hermes/plugin-sdk':join(root,'tests/browser/sdk.js'),react:r.resolve('react'),'react-dom/client':r.resolve('react-dom/client'),'react/jsx-runtime':r.resolve('react/jsx-runtime'),'@tanstack/react-query':r.resolve('@tanstack/react-query')},logLevel:'warning'})
writeFileSync(join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>Lot Map 0.3.0 synthetic test</title><style>html,body{margin:0;height:100%;font:13px system-ui;background:#0a0c11;color:white}#label{height:26px;font-size:10px;padding:6px;box-sizing:border-box;color:#aeb8c8}#root{height:calc(100% - 26px);min-width:0}</style><div id="label">SYNTHETIC DEMO · NO LIVE ACCOUNT</div><div id="root"></div><script>window.testErrors=[];window.addEventListener("error",e=>window.testErrors.push(e.message));</script><script src="app.js"></script><script src="checks.js"></script>')
copyFileSync(join(root,'tests/browser/checks.js'),join(out,'checks.js'))
console.log('Built actual-component React + Query harness')
