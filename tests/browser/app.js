import React from 'react'
import {createRoot} from 'react-dom/client'
import {QueryClientProvider} from '@tanstack/react-query'
import plugin from '../../desktop/plugin.js'
import {context,queryClient} from './sdk.js'
window.contributions=[];plugin.register(context)
const pane=window.contributions.find(x=>x.id==='pane'),page=window.contributions.find(x=>x.id==='page')
function App(){const wide=new URLSearchParams(location.search).has('wide');return (wide?page:pane).render()}
window.harness.openPeer=()=>{const el=document.createElement('div');el.id='peer';Object.assign(el.style,{width:'390px',height:'650px',position:'fixed',right:'0',top:'26px',zIndex:30});document.body.append(el);const peer=createRoot(el);peer.render(React.createElement(QueryClientProvider,{client:queryClient},React.createElement(App)));return()=>{peer.unmount();el.remove()}}
createRoot(document.getElementById('root')).render(React.createElement(QueryClientProvider,{client:queryClient},React.createElement(App)))
