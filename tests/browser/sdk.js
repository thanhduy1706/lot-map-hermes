import React from 'react'
import {useQuery,QueryClient} from '@tanstack/react-query'
export {useQuery}
export const queryClient=new QueryClient({defaultOptions:{queries:{retry:false}}})
const listeners=new Set(),events=new Map(),storage=new Map()
let session='demo-a',scenario='ok'
const usageSnapshot={input:18400,output:2300,context_percent:42,context_max:100000,cost_usd:.04},ownerSnapshot={connectionId:'synthetic',profile:'demo'}
const atoms={focusedSessionId:{get:()=>session},model:{get:()=> 'Demo model'},focusedUsage:{get:()=>usageSnapshot},focusedSessionOwner:{get:()=>ownerSnapshot}}
for(const atom of Object.values(atoms))atom.subscribe=fn=>{listeners.add(fn);return()=>listeners.delete(fn)}
export const useValue=atom=>React.useSyncExternalStore(atom.subscribe||(()=>()=>{}),atom.get,atom.get)
export const ROUTES_AREA='routes',SIDEBAR_NAV_AREA='nav',PALETTE_AREA='palette'
export const requests=[]
export const host={state:atoms,paneVisibility:()=>({get:()=>true}),navigate:()=>{},profileRoutes:async()=>[{connectionId:'synthetic',profile:'demo',targetProfile:'demo'}],requestProfile:async(route,method,params)=>{
 requests.push({method,profile:route.profile,session:params.session_id||''})
 if(scenario==='denied')throw new Error('Synthetic denied request')
 if(method==='session.stats')return {provider:'openai-codex'}
 if(method==='session.account_usage')return {lines:['Synthetic account limits — no real account']}
 const now=Date.now(),at=delta=>new Date(now+delta).toISOString()
 const data={fetched_at:scenario==='stale'?at(-3600000):at(0),timezone:'Asia/Bangkok',providers:{'openai-codex':{label:'Codex',accounts:[{id:'one',label:'Demo account',windows:[{label:'Session',used_percent:36,reset_at:at(5400000)},{label:'Weekly',used_percent:82,reset_at:at(172800000)}]},{id:'two',label:'Demo account',windows:[{label:'Session',used_percent:95,reset_at:at(3600000)},{label:'Weekly',used_percent:0,reset_at:at(259200000)}]}]},other:{label:'Other',windows:[{label:'Monthly',used_percent:12,reset_at:at(86400000)}]}}}
 return {code:0,output:JSON.stringify(scenario==='empty'?{...data,providers:{}}:data)}
}}
export const context={storage:{get:(k,f)=>storage.get(k)??f,set:(k,v)=>storage.set(k,v)},onEvent:(k,f)=>events.set(k,f),onDispose:()=>{},register:p=>window.contributions.push(p)}
window.harness={requests,queries:()=>queryClient.getQueryCache().getAll().map(q=>({key:q.queryKey,fetchStatus:q.state.fetchStatus,status:q.state.status,enabled:q.options.enabled,observers:q.getObserversCount()})),settings:()=>storage.get('settings'),scenario:async value=>{scenario=value;await queryClient.invalidateQueries({queryKey:['lot-map']})},focus:id=>{session=id;for(const fn of listeners)fn()},send:(type,payload={})=>events.get(type)?.({type,session_id:session,payload})}
