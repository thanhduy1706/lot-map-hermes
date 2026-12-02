// Pure quota parsing and public SDK routing. No credential or direct file access.
const finiteQuota = n => typeof n === 'number' && Number.isFinite(n)
function quotaScope(owner, sessionId) {
  return owner && typeof owner.connectionId === 'string' && typeof owner.profile === 'string' && sessionId
    ? { connectionId: owner.connectionId, profile: owner.profile, sessionId: String(sessionId) } : null
}
function quotaKey(scope, source) { return ['lot-map', 'quota', source, scope?.connectionId || '', scope?.profile || '', scope?.sessionId || ''] }
function quotaThresholds(warn, critical) {
  const w = finiteQuota(warn) ? Math.max(1, Math.min(98, warn)) : 80
  return { warn: w, critical: finiteQuota(critical) ? Math.max(w + 1, Math.min(100, critical)) : Math.max(w + 1, 95) }
}
function nativeQuota(data, now = Date.now()) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.lines)) throw new Error('Unsupported account usage response')
  return { lines: [...data.lines, ...(Array.isArray(data.nous_lines) ? data.nous_lines : [])].filter(x => typeof x === 'string').slice(0, 60).map(x => x.slice(0, 1500)), receivedAt: now }
}
function parseQuotaOutput(output) {
  // Diagnostics may surround a single CLI JSON object; do not evaluate output.
  const text = String(output || '').slice(0, 1_000_000); let depth = 0, start = -1, quoted = false, escaped = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (escaped) escaped = false; else if (c.charCodeAt(0) === 92) escaped = true; else if (c === '"') quoted = false; continue }
    if (c === '"' && depth) quoted = true
    else if (c === '{') { if (!depth) start = i; depth++ }
    else if (c === '}' && depth && --depth === 0) {
      try { const value = JSON.parse(text.slice(start, i + 1)); if (value.providers && typeof value.providers === 'object') return value } catch { /* try next block */ }
    }
  }
  throw new Error('Quota cache response unavailable')
}
function quotaProviderOptions(data) {
 return Object.entries(data?.providers||{}).slice(0,100).map(([id,p])=>({id,label:typeof p?.label==='string'?p.label.slice(0,120):id}))
}
function filterQuotaProviders(data, hidden=[], shown=null) {
 if(!data||typeof data!=='object')return data
 const excluded=new Set(hidden)
 return {...data,providers:Object.fromEntries(Object.entries(data.providers||{}).filter(([id])=>Array.isArray(shown)?shown.includes(id):!excluded.has(id)))}
}
// Cache dates must be real, timezone-qualified ISO dates, not Date.parse coercions.
function quotaTimestamp(value) {
  if (typeof value !== 'string') return NaN
  const match = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/.exec(value)
  if (!match) return NaN
  const time = /T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(value)
  if (!time || Number(time[1])>23 || Number(time[2])>59 || Number(time[3]||0)>59) return NaN
  const [, year, month, day] = match
  const calendar = new Date(`${year}-${month}-${day}T00:00:00Z`)
  if (calendar.getUTCFullYear() !== Number(year) || calendar.getUTCMonth() + 1 !== Number(month) || calendar.getUTCDate() !== Number(day)) return NaN
  return Date.parse(value)
}
function filterQuotaAccounts(data, selected = null) {
  if (!data || typeof data !== 'object' || !Array.isArray(selected)) return data
  const keys = new Set(selected)
  const accounts = (data.accounts || []).filter(account => keys.has(account.key))
  return {...data, accounts, windows: accounts.flatMap(account => account.windows)}
}
function structuredQuota(data, now = Date.now(), thresholds = quotaThresholds()) {
  const fetched = quotaTimestamp(data?.fetched_at)
  const outOfDate = timestamp => !Number.isFinite(timestamp) || now - timestamp > 30 * 60_000 || timestamp > now + 60_000
  const stale = outOfDate(fetched)
  const recordStale = record => record && Object.hasOwn(record, 'fetched_at') && outOfDate(quotaTimestamp(record.fetched_at))
  const entries = Object.entries(data?.providers || {}).slice(0, 100)
  const records = [], byKey = new Map()
  const sourceId = record => [record?.account_id, record?.accountId, record?.id, record?.key].find(v => (typeof v === 'string' && v.length) || finiteQuota(v))
  const text = (value, fallback) => typeof value === 'string' && value ? value.slice(0, 120) : fallback
  for (const [id, provider] of entries) {
    if (!provider || typeof provider !== 'object' || Array.isArray(provider)) continue
    const providerId = typeof provider.provider_id === 'string' && provider.provider_id ? provider.provider_id : id.split(':')[0]
    const parent = entries.find(([key]) => key === providerId)?.[1]
    const providerLabel = text(parent?.label, providerId)
    const children = Array.isArray(provider.accounts) ? provider.accounts : null
    if (children?.length) {
      children.slice(0, 20).forEach((record, index) => {
        if (!record || typeof record !== 'object' || Array.isArray(record)) return
        const identity = sourceId(record)
        records.push({key: `${providerId}:${identity ?? `account-${index + 1}`}`, providerId, providerLabel: text(provider.label, providerId), label: text(record.label, 'Account'), record, parent: provider, nested: true, identityVerified: identity !== undefined})
      })
    } else {
      const identity = sourceId(provider)
      const key = id.includes(':') ? id : identity !== undefined ? `${providerId}:${identity}` : id
      records.push({key, providerId, providerLabel: id === providerId ? text(provider.label, providerId) : providerLabel, label: text(provider.account_label || provider.label, providerId), record: provider, parent: null, nested: false, identityVerified: true})
    }
  }
  // A provider-level summary is not an additional account when child records exist.
  for (const item of records) {
    if (item.key === item.providerId && records.some(other => other.providerId === item.providerId && other.key !== item.key)) continue
    // Nested and flattened snapshots of one source account are alternatives, not sums.
    if (!byKey.has(item.key) || item.nested) byKey.set(item.key, item)
  }
  const accounts = []
  for (const item of byKey.values()) {
    const {key, providerId, providerLabel, label, record, parent} = item
    const provider = item.nested ? `${providerLabel} · ${label}`.slice(0,120) : text(record.label, providerId)
    const unavailable = !!record.unavailable_reason
    const accountStale = stale || !!recordStale(parent) || !!recordStale(record) || unavailable
    const windows = []
    for (const w of (Array.isArray(record.windows) ? record.windows : []).slice(0, 20)) {
      if (!w || typeof w !== 'object' || Array.isArray(w)) continue
      const reset = quotaTimestamp(w.reset_at), expired = Number.isFinite(reset) && reset <= now
      const invalidReset = w.reset_at !== undefined && w.reset_at !== null && !Number.isFinite(reset)
      const used = finiteQuota(w.used_percent) && w.used_percent >= 0 && w.used_percent <= 100 ? w.used_percent : null
      const windowLabel = text(w.label, 'Window').slice(0,80)
      const kindText = String(w.kind || w.type || w.id || windowLabel).toLowerCase().replace(/[_-]+/g, ' ')
      const kind = /\bsession\b|\b(?:5|five)\s*(?:h|hours?)\b/.test(kindText) ? 'session' : /\bweek(?:ly)?\b|\b(?:7|seven)\s*(?:d|days?)\b/.test(kindText) ? 'weekly' : 'other'
      const windowStale = accountStale || expired || invalidReset || !!recordStale(w) || !!w.unavailable_reason
      windows.push({accountKey: key, providerId, accountLabel: label, kind, provider, label: windowLabel, used, remaining: used === null ? null : 100 - used, reset: Number.isFinite(reset) ? reset : null, stale: windowStale,
        level: windowStale || used === null ? 'unknown' : used >= thresholds.critical ? 'critical' : used >= thresholds.warn ? 'warning' : 'normal'})
    }
    if (unavailable) windows.push({accountKey:key, providerId, accountLabel:label, kind:'other', provider, label:'Unavailable', used:null, remaining:null, reset:null, stale:true, level:'unknown'})
    accounts.push({key, providerId, label, providerLabel, identityVerified:item.identityVerified, windows, stale: accountStale || !windows.length, hasStaleWindows: windows.some(w => w.stale)})
  }
  return { fetchedAt: Number.isFinite(fetched) ? fetched : null, stale, windows: accounts.flatMap(account => account.windows), accounts }
}
function quotaResetInfo(reset, now = Date.now(), timeZone) {
  if (typeof reset !== 'number' || !Number.isFinite(reset)) return { at: 'Reset time not reported', countdown: 'Countdown unavailable', expired: false }
  let options = { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: '2-digit', month: '2-digit', timeZoneName: 'short' }
  if (typeof timeZone === 'string' && timeZone) options.timeZone = timeZone
  let at
  try { at = new Intl.DateTimeFormat(undefined, options).format(new Date(reset)) }
  catch { delete options.timeZone; at = new Intl.DateTimeFormat(undefined, options).format(new Date(reset)) }
  if (reset <= now) return { at, countdown: 'Reset time passed; awaiting fresh quota', expired: true }
  const minutes = Math.ceil((reset - now) / 60000), days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), mins = minutes % 60
  const parts = []; if (days) parts.push(`${days}d`); if (hours) parts.push(`${hours}h`); if (mins || !parts.length) parts.push(`${mins}m`)
  return { at, countdown: `in ${parts.join(' ')}`, expired: false }
}
function quotaWindowText(window, now = Date.now(), timeZone) {
  const timing = quotaResetInfo(window?.reset, now, timeZone)
  const available = window && !window.stale && !timing.expired && finiteQuota(window.remaining)
  return { allowance: available ? `${window.remaining.toFixed(1)}% / 100% remaining` : 'Remaining quota unconfirmed', reset: timing.at, countdown: timing.countdown }
}
function quotaGlance(window, now = Date.now(), timeZone) {
  const text = quotaWindowText(window,now,timeZone)
  const current = !!window && !window.stale && finiteQuota(window.remaining) && !(finiteQuota(window.reset) && window.reset <= now)
  let reset = '—'
  if (finiteQuota(window?.reset)) {
    const opts={hour:'2-digit',minute:'2-digit',hourCycle:'h23'}
    if(typeof timeZone==='string'&&timeZone)opts.timeZone=timeZone
    try{reset=new Intl.DateTimeFormat(undefined,opts).format(new Date(window.reset))}catch{delete opts.timeZone;reset=new Intl.DateTimeFormat(undefined,opts).format(new Date(window.reset))}
    // A future calendar date must not look like today's reset.
    const dateOpts={year:'numeric',month:'2-digit',day:'2-digit'};if(opts.timeZone)dateOpts.timeZone=opts.timeZone
    const day=new Intl.DateTimeFormat('en-CA',dateOpts)
    if(day.format(new Date(window.reset))!==day.format(new Date(now))){const d={day:'2-digit',month:'2-digit'};if(opts.timeZone)d.timeZone=opts.timeZone;reset+=' · '+new Intl.DateTimeFormat(undefined,d).format(new Date(window.reset))}
  }
  return {remaining:current?`${Number(window.remaining.toFixed(1))}%`:'—',reset,countdown:text.countdown.startsWith('in ')?text.countdown.slice(3).replaceAll(' ',''):finiteQuota(window?.reset)&&window.reset<=now?'↻':'—',level:current?window.level:'unknown',current,title:`${text.allowance}. Reset: ${text.reset}. ${text.countdown}`}
}
async function quotaRequest(sdk, scope, source, timeoutMs = 12_000) {
  if (!scope) throw new Error('Select a session with an identifiable owner')
  let timer, expired = false
  try {
    return await Promise.race([
      (async () => {
        const routes = await sdk.profileRoutes()
        const matches = routes.filter(r => r.connectionId === scope.connectionId && r.profile === scope.profile)
        if (matches.length !== 1) throw new Error('Profile route unavailable or ambiguous')
        if (expired) throw new Error('Quota request timed out')
        const route = matches[0]
        const result = await sdk.requestProfile(route, source === 'cache' ? 'cli.exec' : 'session.account_usage', source === 'cache'
          ? {argv:['--profile', route.targetProfile, 'quota','status','--json','--cached']}
          : {session_id:scope.sessionId}, timeoutMs)
        if (source === 'cache') {
          if (result?.blocked || result?.code !== 0) throw new Error('Quota plugin unavailable or access denied')
          return parseQuotaOutput(result.output)
        }
        return nativeQuota(result)
      })(),
      new Promise((_, reject) => { timer = setTimeout(() => { expired = true; reject(new Error('Quota request timed out')) }, timeoutMs) })
    ])
  } finally { clearTimeout(timer) }
}
