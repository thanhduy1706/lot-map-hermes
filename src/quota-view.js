// Pure account quota presentation. JSX runtime and quotaGlance are bundle globals.
function quotaStatusColor(C,level,current){return level==='critical'?C.red:level==='warning'?(C.ground==='#f5f2ea'?'#986021':'#e9b46b'):current?C.mem:C.ash}
function visibleQuotaAccounts(data, settings = {}, now = Date.now()) {
  const search = String(settings.quotaSearch || '').trim().toLowerCase()
  const shown = new Set(Array.isArray(settings.quotaShownAccounts) ? settings.quotaShownAccounts : [])
  const accounts = (Array.isArray(data?.accounts) ? data.accounts : []).filter(a => a && typeof a === 'object')
  const duplicateLabels=new Map();for(const a of accounts){const label=String(a.label||'Account');duplicateLabels.set(label,(duplicateLabels.get(label)||0)+1)}
  const seenLabels=new Map()
  const result = accounts.map((account, index) => {
    const base=String(account.label||'Account');const number=(seenLabels.get(base)||0)+1;seenLabels.set(base,number)
    const windows = (Array.isArray(account.windows) ? account.windows : []).filter(w => w && typeof w === 'object').map(w => ({...w, stale: !!(data?.stale || data?.error || data?.sourceError || account.stale || account.error || account.unavailable_reason || w.stale)}))
    return {...account, windows, quotaDisplayLabel: settings.quotaPrivateLabels ? `Account ${index + 1}` : `${base}${duplicateLabels.get(base)>1?` (${number})`:''}`}
  }).filter(account => {
    if (settings.quotaAccountMode === 'custom' && (account.identityVerified === false || !shown.has(account.key))) return false
    if (search && ![account.quotaDisplayLabel, account.providerLabel, account.providerId].some(x => String(x || '').toLowerCase().includes(search))) return false
    return true
  }).flatMap(account => {
    const windows = account.windows.filter(w => {
      if (['session', 'weekly'].includes(settings.quotaWindowFilter) && w.kind !== settings.quotaWindowFilter) return false
      const g = quotaGlance(w, now)
      if (settings.quotaStatusFilter === 'warning') return g.current && ['warning', 'critical'].includes(g.level)
      if (settings.quotaStatusFilter === 'unknown') return !g.current || g.level === 'unknown'
      return true
    })
    const keepEmpty = !account.windows.length && !['session', 'weekly'].includes(settings.quotaWindowFilter) && settings.quotaStatusFilter !== 'warning'
    return windows.length || keepEmpty ? [{...account, windows}] : []
  })
  const name = (a, b) => a.quotaDisplayLabel.localeCompare(b.quotaDisplayLabel) || String(a.key || '').localeCompare(String(b.key || ''))
  const metric = a => {
    const values = a.windows.filter(w => quotaGlance(w, now).current).map(w => settings.quotaSort === 'reset' ? w.reset : w.remaining).filter(v => typeof v === 'number' && Number.isFinite(v) && (settings.quotaSort !== 'reset' || v > now))
    return values.length ? Math.min(...values) : Infinity
  }
  return result.sort((a, b) => ['remaining', 'reset'].includes(settings.quotaSort) ? (metric(a) - metric(b) || name(a, b)) : name(a, b))
}
function AccountQuotaView({data, C = {}, settings = {}, now = Date.now(), timeZone, preview = false}) {
  if (settings.showQuota === false && !preview) return null
  const layout = ['compact', 'comparison'].includes(settings.quotaLayout) ? settings.quotaLayout : 'cards'
  const accounts = visibleQuotaAccounts(data, settings, now)
  const comparison = layout === 'comparison', compact = layout === 'compact'
  const showReset = settings.showQuotaReset !== false, showCountdown = settings.showQuotaCountdown !== false
  const showIcons = settings.showQuotaIcons !== false, showBar = settings.showQuotaBar !== false
  const wrap = {minWidth: 0, maxWidth: '100%', overflowWrap: 'anywhere', boxSizing: 'border-box'}
  const muted = {...wrap, color: C.ash, fontSize: 11}
  const note = message => jsx('div', {role: 'status', style: {...muted, padding: '8px 0'}, children: message})
  const icon = value => showIcons ? jsx('span', {'aria-hidden': true, children: value}) : null
  const columns = `minmax(0,1.1fr) minmax(0,.8fr)${showReset ? ' minmax(0,1.2fr)' : ''}${showCountdown ? ' minmax(0,.7fr)' : ''}`
  const grid = {...wrap, display: 'grid', gridTemplateColumns: columns, gap: 8, alignItems: 'center'}
  const cell = (children, title, extra = {}) => jsx('div', {role: comparison ? 'cell' : undefined, title, style: {...wrap, ...extra}, children})
  const accountNodes = accounts.map((account, index) => {
    const provider = String(account.providerLabel || account.providerId || 'Quota source')
    const sourceTitle = `Source: ${provider} · ${account.quotaDisplayLabel}`
    const stale = data?.stale || account.stale || account.error || account.unavailable_reason
    const windows = account.windows.slice().sort((a,b) => {
      const rank = w => w.kind === 'session' ? 0 : w.kind === 'weekly' ? 1 : 2
      return rank(a) - rank(b)
    })
    const identityNote=account.identityVerified===false?'Identity unverified (source index)':''
    const header = jsxs('div', {style: {...wrap, display: 'flex', flexWrap: 'wrap', gap: '4px 8px', alignItems: 'baseline'}, children: [
      jsx('strong', {style: {...wrap, fontSize: 12, color: C.bone}, children: account.quotaDisplayLabel}),
      jsx('span', {style: muted, children: provider}),
      stale ? jsx('span', {style: {...muted, color: C.accent}, children: 'Stale / unknown'}) : null,
      identityNote?jsx('span',{style:muted,children:identityNote}):null,
      account.error || account.unavailable_reason ? jsx('span', {style: muted, children: 'Source unavailable'}) : null
    ]})
    const rows = windows.map((window, windowIndex) => {
      const g = quotaGlance(window, now, timeZone)
      const kind = window.kind === 'session' ? 'Session' : window.kind === 'weekly' ? 'Weekly' : String(window.label || 'Other')
      const tone = quotaStatusColor(C,g.level,g.current)
      const title = `${sourceTitle}. ${String(window.label || kind)}. ${g.title}`
      const status = window.stale ? 'Stale / unknown' : !g.current || g.level === 'unknown' ? 'Unknown' : g.level === 'critical' ? 'Critical' : g.level === 'warning' ? 'Warning' : ''
      const label = jsxs('span', {style: {...wrap, display: 'inline-flex', gap: 5, alignItems: 'baseline'}, children: [icon(window.kind === 'weekly' ? '▦' : window.kind === 'session' ? '◷' : '◉'), jsx('span', {children: kind})]})
      const percentage = jsxs('span', {style: {...wrap, color: tone, fontVariantNumeric: 'tabular-nums'}, children: [icon(g.level === 'critical' ? '⚠' : g.level === 'warning' ? '◔' : '◉'), ' ', jsx('strong', {children: g.remaining}), comparison ? null : jsx('span', {style: {fontSize: 10}, children: ' left'})]})
      const bar = showBar && g.current ? jsx('progress', {max: 100, value: Math.max(0, Math.min(100, window.remaining)), 'aria-label': `${account.quotaDisplayLabel} ${kind} remaining quota percent`, style: {...wrap, display: 'block', width: '100%', height: compact ? 3 : 4, accentColor: tone, '--quota-tone':tone, marginTop: 5}}) : null
      const timing = jsxs('span', {style: {...muted, display: 'inline-flex', flexWrap: 'wrap', gap: '4px 10px', fontVariantNumeric: 'tabular-nums'}, children: [
        showReset ? jsxs('span', {style: wrap, title: `Reset: ${g.title}`, children: [icon('↻'), ' ', g.reset]}) : null,
        showCountdown ? jsxs('span', {style: wrap, title: 'Time until reset', children: [icon('◷'), ' ', g.countdown]}) : null
      ]})
      if (comparison) return jsxs('div', {role: 'row', title, className:'lm-quota-row', style: {...grid, borderTop: `1px solid ${C.line}`, padding: '7px 0', fontSize: 11}, children: [
        cell(jsxs('div', {children: [label, status ? jsx('div', {style: muted, children: status}) : null]})),
        cell(jsxs('div', {children: [percentage, bar]}), 'Remaining quota'),
        showReset ? cell(g.reset, `Reset: ${g.title}`, {color: C.ash, fontVariantNumeric: 'tabular-nums'}) : null,
        showCountdown ? cell(g.countdown, 'Time until reset', {color: C.ash, fontVariantNumeric: 'tabular-nums'}) : null
      ]}, windowIndex)
      return jsxs('div', {title, className:'lm-quota-row', style: {...wrap, borderTop: `1px solid ${C.line}`, paddingTop: compact ? 6 : 9, marginTop: compact ? 6 : 9}, children: [
        jsxs('div', {style: {...wrap, display: 'flex', flexWrap: 'wrap', gap: '4px 8px', justifyContent: 'space-between', alignItems: 'baseline', fontSize: 12}, children: [label, percentage]}),
        bar,
        jsxs('div', {style: {...wrap, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '4px 8px', marginTop: 4}, children: [timing, status ? jsx('span', {style: muted, children: status}) : null]})
      ]}, windowIndex)
    })
    const children = comparison ? [
      jsx('div', {role: 'row', children: jsx('div', {role: 'cell', 'aria-colspan': 2 + Number(showReset) + Number(showCountdown), style: {...wrap, padding: '10px 0 6px'}, children: header})}),
      ...(rows.length ? rows : [jsx('div', {role: 'row', children: jsx('div', {role: 'cell', 'aria-colspan': 2 + Number(showReset) + Number(showCountdown), children: note('No quota windows reported.')})})])
    ] : [header, ...(rows.length ? rows : [note('No quota windows reported.')])]
    return jsxs('div', {role: comparison ? 'rowgroup' : undefined, title: sourceTitle, style: comparison ? wrap : {...wrap, padding: compact ? '8px 0' : 12, border: compact ? undefined : `1px solid ${C.line}`, borderBottom: compact ? `1px solid ${C.line}` : undefined, borderRadius: compact ? 0 : 7, background: compact ? undefined : C.raised}, children}, settings.quotaPrivateLabels ? index : account.key || index)
  })
  const tableHeader = comparison ? jsx('div', {role: 'rowgroup', children: jsxs('div', {role: 'row', style: {...grid, ...muted, paddingBottom: 6}, children: [
    jsx('div', {role: 'columnheader', children: 'Window'}), jsx('div', {role: 'columnheader', children: 'Remaining'}),
    showReset ? jsx('div', {role: 'columnheader', children: 'Reset (24h)'}) : null,
    showCountdown ? jsx('div', {role: 'columnheader', children: 'In'}) : null
  ]})}) : null
  return jsxs('div', {'data-quota-layout': layout, style: {...wrap, color: C.bone}, children: [
    preview ? note('Synthetic preview') : null,
    data?.error || data?.sourceError || (Array.isArray(data?.errors) && data.errors.length) ? note('Source unavailable. Cached quota may be unconfirmed.') : null,
    data?.stale ? note('Stale / unknown quota. Awaiting fresh source data.') : null,
    !accounts.length ? note(!data ? 'Quota source unavailable.' : !Array.isArray(data.accounts) || !data.accounts.length ? 'No quota accounts reported.' : 'No accounts match these filters.') : jsxs('div', {role: comparison ? 'table' : undefined, 'aria-label': comparison ? 'Account quota comparison' : undefined, style: layout === 'cards' ? {...wrap, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))', gap: 10} : wrap, children: [tableHeader, ...accountNodes]})
  ]})
}
