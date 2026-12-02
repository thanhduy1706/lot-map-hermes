// Settings owns a full plugin pane, never a fixed overlay above Hermes.
function settingsNodeText(node) {
 if(node==null)return '';if(typeof node==='string'||typeof node==='number')return String(node)
 if(Array.isArray(node))return node.map(settingsNodeText).join(' ')
 return settingsNodeText(node.props?.children)
}
function settingsSearchTree(node, search) {
 const q=String(search||'').trim().toLowerCase();if(!q)return node
 const children=(Array.isArray(node.props?.children)?node.props.children:[node.props?.children]).filter(Boolean)
 const matching=children.filter(child=>settingsNodeText(child).toLowerCase().includes(q))
 return jsx(node.type||node.tag,{...node.props,children:matching.length?matching:jsx('p',{role:'status',children:'No matching settings.'})})
}
const SETTINGS_GROUPS={
 appearance:['themeMode','palette','providerThemes','fontFamily','fontSize','density','cornerRadius','mapWidth','motion'],
 quota:['quotaLayout','quotaAccountMode','quotaShownAccounts','quotaProviderMode','quotaShownProviders','quotaHiddenProviders','quotaSearch','quotaWindowFilter','quotaStatusFilter','quotaSort','quotaPrivateLabels','quotaWarn','quotaCritical','showQuotaBar','showQuotaReset','showQuotaCountdown','showQuotaIcons'],
 visibility:['showMap','showQuota','showUsage','showActivity','showStatus','showHeaderTitle','showLiveStatus','showExpandButton','showInputTokens','showOutputTokens','showCost','showContext','showToolStats','showSlowTools','showClearButton','showActivityHeading','showActivityFilters','showActivityIcons','showActivityStation','showActivityDuration']
}
function resetSettingsGroup(group){const defaults=normalizeSettings();const keys=SETTINGS_GROUPS[group]||[];saveSettings(Object.fromEntries(keys.map(key=>[key,defaults[key]])))}
function demoQuotaData(now) {
 return structuredQuota({fetched_at:new Date(now).toISOString(),providers:{demo:{label:'Demo provider',accounts:[{id:'demo-one',label:'Personal',windows:[{label:'Session',used_percent:36,reset_at:new Date(now+90*60000).toISOString()},{label:'Weekly',used_percent:82,reset_at:new Date(now+2*86400000).toISOString()}]},{id:'demo-two',label:'Workspace',windows:[{label:'Session',used_percent:12,reset_at:new Date(now+3*3600000).toISOString()},{label:'Weekly',used_percent:46,reset_at:new Date(now+5*86400000).toISOString()}]}]}}},now)
}
function SettingsPreview({provider}) {
 const palette=resolveMapTheme(mapSettings,provider),C=themePalette(palette),now=Date.now()
 // Demo data cannot leak identifiers or persist as real quota. Selection remains visible as a note.
 const settings={...mapSettings,quotaSearch:'',quotaAccountMode:'all',quotaShownAccounts:[]}
 const board={entries:[],counts:{},faults:{},model:'Demo model',context:42}
 return jsxs('div',{'aria-label':'Live settings preview',style:{background:C.ground,color:C.bone,padding:14,border:`1px solid ${C.line}`,borderRadius:mapSettings.cornerRadius,minWidth:0,fontSize:mapSettings.fontSize,fontFamily:mapSettings.fontFamily==='system'?'system-ui,sans-serif':'ui-monospace,monospace'},children:[
 jsx('div',{style:{fontSize:10,letterSpacing:'.08em',color:C.accent,marginBottom:10},children:'DEMO · SYNTHETIC DATA ONLY'}),
 jsx('strong',{children:`${palette[0].toUpperCase()+palette.slice(1)} · ${mapSettings.density}`}),
 jsx('p',{style:{fontSize:11,color:C.ash},children:'Live appearance preview. Account selections use demo accounts here and do not affect real quota.'}),
 mapSettings.showQuota?jsx(AccountQuotaView,{data:demoQuotaData(now),C,settings,now,preview:true}):jsx('p',{children:'Quota hidden'}),
 mapSettings.showMap?jsx(MapLayer,{board,palette,motion:mapSettings.motion==='off'?'off':'reduced',expanded:false}):null,
 mapSettings.showUsage?jsxs('div',{style:{display:'flex',flexWrap:'wrap',gap:8,paddingTop:12},children:[mapSettings.showInputTokens?jsx(Metric,{C,label:'Input tokens',value:'18,400'}):null,mapSettings.showOutputTokens?jsx(Metric,{C,label:'Output tokens',value:'2,300'}):null,mapSettings.showContext?jsx('span',{children:'Context 42% · not quota'}):null]}):null,
 mapSettings.showActivity?jsx('div',{style:{marginTop:12,padding:8,borderTop:`1px solid ${C.line}`},children:'✓ read_file · 0.3s (demo)'}):null
 ]})
}
function SettingsPanel({C,provider,scope,visible=true,onClose}) {
 const [tab,setTab]=React.useState('controls'),[search,setSearch]=React.useState(''),close=React.useRef(null)
 React.useEffect(()=>{close.current?.focus?.()},[])
 const button={border:`1px solid ${C.line}`,background:C.raised,color:C.bone,padding:'7px 10px',borderRadius:6,cursor:'pointer',fontSize:12}
 const pane={minHeight:0,minWidth:0,overflowY:'auto',overflowX:'hidden',overscrollBehavior:'contain'}
 return jsxs('section',{'aria-label':'Lot Map settings',className:'lm-settings-workspace',onKeyDown:e=>{if(e.key==='Escape'){e.stopPropagation?.();onClose()}},style:{height:'100%',minHeight:0,display:'flex',flexDirection:'column',containerType:'inline-size'},children:[
 jsxs('header',{style:{flexShrink:0,background:C.raised,borderBottom:`1px solid ${C.line}`,padding:12},children:[
 jsxs('div',{style:{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8},children:[jsx('strong',{style:{fontSize:15},children:'Settings'}),jsx('button',{ref:close,type:'button',style:button,onClick:onClose,'aria-label':'Close settings',children:'✕ Close'})]}),
 jsx('div',{style:{fontSize:11,color:C.ash,marginTop:6},children:'Saved immediately · preview uses demo data'}),
 jsx('input',{type:'search','aria-label':'Search settings',placeholder:'Find settings…',value:search,onChange:e=>{setSearch(e.target.value.slice(0,100));setTab('controls')},style:{width:'100%',minWidth:0,boxSizing:'border-box',marginTop:10,padding:8,border:`1px solid ${C.line}`,background:C.ground,color:C.bone,borderRadius:6}}),
 jsxs('div',{className:'lm-settings-tabs',role:'tablist','aria-label':'Settings workspace',style:{display:'flex',gap:8,marginTop:10},children:['controls','preview'].map(id=>jsx('button',{type:'button',role:'tab','aria-selected':tab===id,'aria-controls':undefined,onClick:()=>setTab(id),style:{...button,borderColor:tab===id?C.accent:C.line},children:id==='controls'?'⚙ Controls':'◉ Preview'},id))})
 ]}),
 jsxs('div',{className:'lm-settings-grid','data-tab':tab,style:{flex:1,minHeight:0,minWidth:0,display:'grid'},children:[
 jsxs('div',{role:'tabpanel','aria-label':'Controls',className:'lm-settings-controls',style:pane,children:[jsx(SettingsControls,{C,provider,scope,visible,onClose,search}),jsxs('div',{style:{padding:16,display:'flex',flexWrap:'wrap',gap:8},children:Object.keys(SETTINGS_GROUPS).map(group=>jsx('button',{type:'button',style:button,onClick:()=>resetSettingsGroup(group),children:`Reset ${group}`},group))})]}),
 jsx('div',{role:'tabpanel','aria-label':'Preview',className:'lm-settings-preview',style:{...pane,padding:12},children:jsx(SettingsPreview,{provider})})
 ]})
 ]})
}
