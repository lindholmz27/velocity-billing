import { useState, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const TODAY = new Date().toISOString().slice(0, 10)

const GROUP_OPTIONS = [
  { value: 'none',              label: 'No grouping' },
  { value: 'status',            label: 'Status' },
  { value: 'shelf_status',      label: 'Shelf' },
  { value: 'physical_location', label: 'Location' },
  { value: 'priority_level',    label: 'Priority tier' },
  { value: 'progress',          label: 'Progress' },
  { value: 'paid',              label: 'Payment' },
  { value: 'due_date',          label: 'Due date' },
]

function effPri(o) {
  return o.delivery_required ? Math.min(10, o.priority_level + 1) : o.priority_level
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

function urgency(o) {
  if (o.progress) return null
  if (o.due_date && o.due_date < TODAY) return 'overdue'
  if (o.due_date === TODAY) return 'today'
  if (o.due_date && o.due_date <= addDays(TODAY, 3)) return 'soon'
  return null
}

const SORT_FNS = {
  smart: (list) => [...list].sort((a, b) => {
    if (a.progress !== b.progress) return a.progress - b.progress
    const ua = urgency(a), ub = urgency(b)
    const rank = { overdue: 0, today: 1, soon: 2, null: 3 }
    if (rank[ua] !== rank[ub]) return rank[ua] - rank[ub]
    if (effPri(a) !== effPri(b)) return effPri(b) - effPri(a)
    return (a.due_date || '9999').localeCompare(b.due_date || '9999')
  }),
  priority: (list) => [...list].sort((a, b) => {
    if (a.progress !== b.progress) return a.progress - b.progress
    if (effPri(a) !== effPri(b)) return effPri(b) - effPri(a)
    return (a.due_date || '9999').localeCompare(b.due_date || '9999')
  }),
  due_date: (list) => [...list].sort((a, b) => {
    if (a.progress !== b.progress) return a.progress - b.progress
    return (a.due_date || '9999').localeCompare(b.due_date || '9999')
  }),
}

function smartSort(list) { return SORT_FNS.smart(list) }

function groupKey(o, by) {
  switch (by) {
    case 'status':            return o.status || 'No Status'
    case 'shelf_status':      return o.shelf_status === 'INCOMING' ? 'Incoming' : 'Outgoing'
    case 'physical_location': return o.physical_location || 'No Location Set'
    case 'priority_level': {
      const p = effPri(o)
      return p >= 8 ? 'High  (8–10)' : p >= 5 ? 'Medium  (5–7)' : 'Low  (1–4)'
    }
    case 'progress': return o.progress ? 'Done' : 'In Progress'
    case 'paid':     return o.paid ? 'Paid' : 'Unpaid'
    case 'due_date': return o.due_date || 'No Due Date'
    default:         return null
  }
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function WorkOrders() {
  const [orders, setOrders]               = useState([])
  const [loading, setLoading]             = useState(true)
  const [search, setSearch]               = useState('')
  const [filters, setFilters]             = useState({ progress: '', shelf_status: '' })
  const [expandedId, setExpandedId]       = useState(null)
  const [groupBy, setGroupBy]             = useState('none')
  const [collapsed, setCollapsed]         = useState(new Set())
  const [confirmPurge, setConfirmPurge]   = useState(false)
  const [purging, setPurging]             = useState(false)
  const [urgencyFilter, setUrgencyFilter] = useState(null)
  const [sortBy, setSortBy]               = useState('smart')
  const { user } = useAuth()

  const fetchOrders = useCallback(() => {
    const p = new URLSearchParams()
    if (search)                    p.set('search', search)
    if (filters.progress !== '')   p.set('progress', filters.progress)
    if (filters.shelf_status)      p.set('shelf_status', filters.shelf_status)
    setLoading(true)
    api.get(`/workorders?${p}`)
      .then(data => { setOrders(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [search, filters])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const displayedOrders = useMemo(() => {
    const filtered = urgencyFilter ? orders.filter(o => urgency(o) === urgencyFilter) : orders
    return SORT_FNS[sortBy](filtered)
  }, [orders, urgencyFilter, sortBy])

  const grouped = useMemo(() => {
    if (groupBy === 'none') return [{ key: null, orders: displayedOrders }]
    const map = new Map()
    for (const o of displayedOrders) {
      const k = groupKey(o, groupBy)
      if (!map.has(k)) map.set(k, [])
      map.get(k).push(o)
    }
    return [...map.entries()].map(([key, orders]) => ({ key, orders }))
  }, [displayedOrders, groupBy])

  function toggleGroup(key) {
    setCollapsed(s => { const n = new Set(s); n.has(key) ? n.delete(key) : n.add(key); return n })
  }

  async function purgeCompleted() {
    setPurging(true)
    try {
      await api.delete('/workorders/completed')
      setConfirmPurge(false)
      fetchOrders()
    } catch (e) {
      console.error(e)
    } finally {
      setPurging(false)
    }
  }

  const completedCount = orders.filter(o => o.progress).length

  const overdueCount = orders.filter(o => urgency(o) === 'overdue').length
  const todayCount   = orders.filter(o => urgency(o) === 'today').length
  const soonCount    = orders.filter(o => urgency(o) === 'soon').length

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <h1 className="text-2xl font-bold text-gray-900">Work Orders</h1>
        {user?.role === 'wizard' && (
          <div className="flex gap-2">
            {completedCount > 0 && (
              <button
                onClick={() => setConfirmPurge(true)}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
              >
                Remove Finished ({completedCount})
              </button>
            )}
            <Link
              to="/workorders/new"
              className="bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
            >
              + New Work Order
            </Link>
          </div>
        )}
      </div>

      {/* Quick-filter buttons */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {[
          { key: null,       label: 'All Jobs',  count: orders.length,  active: 'bg-gray-800 text-white border-gray-800',   idle: 'bg-white text-gray-700 border-gray-300 hover:border-gray-500' },
          { key: 'overdue',  label: 'Overdue',   count: overdueCount,   active: 'bg-red-600 text-white border-red-600',     idle: 'bg-red-50 text-red-700 border-red-300 hover:border-red-500' },
          { key: 'today',    label: 'Due Today', count: todayCount,     active: 'bg-orange-500 text-white border-orange-500', idle: 'bg-orange-50 text-orange-700 border-orange-300 hover:border-orange-500' },
          { key: 'soon',     label: 'Due Soon',  count: soonCount,      active: 'bg-yellow-500 text-white border-yellow-500', idle: 'bg-yellow-50 text-yellow-700 border-yellow-300 hover:border-yellow-500' },
        ].map(({ key, label, count, active, idle }) => (
          <button
            key={String(key)}
            onClick={() => setUrgencyFilter(key)}
            className={`px-4 py-2 rounded-lg border text-sm font-medium transition-colors ${urgencyFilter === key ? active : idle}`}
          >
            {label} <span className="ml-1 opacity-75">({count})</span>
          </button>
        ))}
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4 flex flex-wrap gap-3">
        <input
          type="text"
          placeholder="Search name, description, WO#, invoice#…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm flex-1 min-w-48 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={filters.progress}
          onChange={e => setFilters(f => ({ ...f, progress: e.target.value }))}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="">All Progress</option>
          <option value="0">Active only</option>
          <option value="1">Done only</option>
        </select>
        <select
          value={filters.shelf_status}
          onChange={e => setFilters(f => ({ ...f, shelf_status: e.target.value }))}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none"
        >
          <option value="">All Shelves</option>
          <option value="INCOMING">Incoming</option>
          <option value="OUTGOING">Outgoing</option>
        </select>
        <select
          value={sortBy}
          onChange={e => setSortBy(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none bg-gray-50 font-medium"
        >
          <option value="smart">Sort: Smart (urgency + priority)</option>
          <option value="priority">Sort: Priority</option>
          <option value="due_date">Sort: Due Date</option>
        </select>
        <select
          value={groupBy}
          onChange={e => { setGroupBy(e.target.value); setCollapsed(new Set()) }}
          className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none bg-gray-50 font-medium"
        >
          {GROUP_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>
              {o.value === 'none' ? 'Group by…' : `⊞ ${o.label}`}
            </option>
          ))}
        </select>
      </div>

      {/* Backdrop — click outside expanded card to close */}
      {expandedId !== null && (
        <div className="fixed inset-0 z-10" onClick={() => setExpandedId(null)} />
      )}

      {/* List */}
      {loading ? (
        <p className="text-center text-gray-400 py-12">Loading…</p>
      ) : displayedOrders.length === 0 ? (
        <p className="text-center text-gray-400 py-12">
          {urgencyFilter ? 'No work orders match this filter.' : 'No work orders found.'}
        </p>
      ) : (
        <div className="space-y-5">
          {grouped.map(({ key, orders: group }) => (
            <div key={key ?? '__all__'}>
              {key !== null && (
                <button
                  onClick={() => toggleGroup(key)}
                  className="w-full flex items-center gap-3 px-4 py-2.5 bg-gray-100 hover:bg-gray-200 rounded-xl text-sm font-semibold text-gray-600 transition-colors mb-2"
                >
                  <span className={`transition-transform duration-150 inline-block ${collapsed.has(key) ? '' : 'rotate-90'}`}>›</span>
                  <span>{key}</span>
                  <span className="font-normal text-gray-400">({group.length})</span>
                  <span className="ml-auto text-xs font-normal text-gray-400 tabular-nums">
                    {group.filter(o => o.progress).length} done · {group.filter(o => !o.progress).length} active
                  </span>
                </button>
              )}
              {!collapsed.has(key) && (
                <div className="space-y-2">
                  {group.map((o, i) => (
                    <JobCard
                      key={o.id}
                      order={o}
                      rank={groupBy === 'none' && !o.progress ? i + 1 : null}
                      expanded={expandedId === o.id}
                      onToggle={() => setExpandedId(prev => prev === o.id ? null : o.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Purge modal */}
      {confirmPurge && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm">
            <h2 className="font-bold text-lg text-gray-900 mb-2">Remove Finished Jobs?</h2>
            <p className="text-sm text-gray-500 mb-5">
              This will permanently delete all <strong>{completedCount}</strong> completed work order{completedCount !== 1 ? 's' : ''}. This cannot be undone.
            </p>
            <div className="flex gap-3">
              <button onClick={purgeCompleted} disabled={purging} className="flex-1 bg-red-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50">
                {purging ? 'Removing…' : `Remove ${completedCount} Job${completedCount !== 1 ? 's' : ''}`}
              </button>
              <button onClick={() => setConfirmPurge(false)} className="flex-1 border border-gray-300 py-2 rounded-lg text-sm hover:bg-gray-50">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Color theme per urgency/progress ────────────────────────────────────────

const THEME = {
  overdue: {
    card:    'bg-red-200 border-red-500',
    hover:   'hover:border-red-600',
    panel:   'bg-red-100 border-t border-red-300',
    divider: 'border-red-300',
    label:   'text-red-900/60',
    text:    'text-red-950',
    sub:     'text-red-800/70',
    tag:     'bg-red-500 text-white',
    link:    'text-red-800 hover:text-red-950',
  },
  today: {
    card:    'bg-orange-200 border-orange-500',
    hover:   'hover:border-orange-600',
    panel:   'bg-orange-100 border-t border-orange-300',
    divider: 'border-orange-300',
    label:   'text-orange-900/60',
    text:    'text-orange-950',
    sub:     'text-orange-800/70',
    tag:     'bg-orange-500 text-white',
    link:    'text-orange-800 hover:text-orange-950',
  },
  soon: {
    card:    'bg-yellow-100 border-yellow-400',
    hover:   'hover:border-yellow-500',
    panel:   'bg-yellow-50 border-t border-yellow-300',
    divider: 'border-yellow-300',
    label:   'text-yellow-900/60',
    text:    'text-yellow-950',
    sub:     'text-yellow-800/70',
    tag:     'bg-yellow-400 text-yellow-900',
    link:    'text-yellow-800 hover:text-yellow-950',
  },
  active: {
    card:    'bg-white border-gray-200',
    hover:   'hover:border-gray-400',
    panel:   'bg-gray-50 border-t border-gray-200',
    divider: 'border-gray-200',
    label:   'text-gray-400',
    text:    'text-gray-900',
    sub:     'text-gray-500',
    tag:     'bg-gray-200 text-gray-700',
    link:    'text-blue-600 hover:text-blue-800',
  },
  done: {
    card:    'bg-green-100 border-green-400',
    hover:   'hover:border-green-500',
    panel:   'bg-green-50 border-t border-green-300',
    divider: 'border-green-300',
    label:   'text-green-900/50',
    text:    'text-green-900',
    sub:     'text-green-800/60',
    tag:     'bg-green-500 text-white',
    link:    'text-green-700 hover:text-green-900',
  },
}

function themeKey(o) {
  if (o.progress) return 'done'
  const u = urgency(o)
  return u ?? 'active'
}

const URGENCY_LABEL = { overdue: 'OVERDUE', today: 'DUE TODAY', soon: 'DUE SOON' }

// ─── Job card ─────────────────────────────────────────────────────────────────

function JobCard({ order: o, rank, expanded, onToggle }) {
  const u   = urgency(o)
  const pri = effPri(o)
  const t   = THEME[themeKey(o)]

  return (
    <div
      className={`rounded-xl border overflow-hidden transition-shadow duration-150
        ${t.card} ${expanded ? `shadow-lg relative z-20` : `${t.hover} hover:shadow-sm`}`}
    >
      {/* ── Row (always visible) ── */}
      <button onClick={onToggle} className="w-full text-left flex items-center gap-3 px-4 py-3.5">

        {/* Rank */}
        {rank !== null
          ? <span className={`text-xs font-bold w-5 text-right shrink-0 tabular-nums ${t.label}`}>{rank}</span>
          : <span className="w-5 shrink-0" />
        }

        {/* Name + description */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`font-semibold leading-snug ${t.text}`}>{o.client_name}</span>
            {u && (
              <span className={`text-xs font-bold px-1.5 py-0.5 rounded leading-none ${t.tag}`}>
                {URGENCY_LABEL[u]}
              </span>
            )}
            {o.progress && (
              <span className={`text-xs font-bold px-1.5 py-0.5 rounded leading-none ${t.tag}`}>
                DONE
              </span>
            )}
          </div>
          <p className={`text-sm truncate mt-0.5 ${t.sub}`}>{o.short_description || o.job_description}</p>
        </div>

        {/* Right meta */}
        <div className="flex items-center gap-2 shrink-0">
          {o.status && <span className={`text-xs hidden md:block max-w-28 truncate ${t.sub}`}>{o.status}</span>}
          <span className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${t.tag}`}>
            {o.shelf_status === 'INCOMING' ? 'Incoming' : 'Outgoing'}
          </span>
          <span className={`text-xs ml-1 ${t.sub}`}>{expanded ? '▲' : '▼'}</span>
        </div>
      </button>

      {/* ── Expanded detail panel ── */}
      {expanded && (
        <div className={`px-5 py-4 ${t.panel}`}>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3 mb-4">
            <Detail label="WO #"      t={t} value={<span className="font-mono text-xs">{o.work_order_number}</span>} />
            <Detail label="Invoice #" t={t} value={o.invoice_number || '—'} />
            <Detail label="Due Date"  t={t} value={o.due_date || '—'} />
            <Detail label="Priority"  t={t} value={
              <span className={`font-bold ${t.text}`}>
                {pri}{o.delivery_required ? <span className={`font-normal text-xs ml-1 ${t.sub}`}>+Delivery</span> : ''}
              </span>
            } />
            <Detail label="Shelf"     t={t} value={o.shelf_status === 'INCOMING' ? 'Incoming' : 'Outgoing'} />
            <Detail label="Location"  t={t} value={o.physical_location || '—'} />
            <Detail label="Status"    t={t} value={o.status || '—'} />
            <Detail label="Payment"   t={t} value={
              <span className={o.paid ? 'font-semibold text-green-600' : `${t.sub}`}>
                {o.paid ? 'Paid' : 'Unpaid'}
              </span>
            } />
          </div>

          {o.job_description && o.short_description && o.job_description !== o.short_description && (
            <LongField label="Full Description" value={o.job_description} t={t} />
          )}
          {o.special_services && <LongField label="Special Services" value={o.special_services} t={t} />}
          {o.notes            && <LongField label="Notes"            value={o.notes}            t={t} />}

          <div className={`flex flex-wrap items-center gap-4 mt-4 pt-3 border-t ${t.divider}`}>
            <Link to={`/workorders/${o.id}`} className={`text-sm font-medium underline-offset-2 hover:underline ${t.link}`}>
              Open full record →
            </Link>
            {o.client_phone && <span className={`text-sm ${t.sub}`}>{o.client_phone}</span>}
            {o.client_email && <span className={`text-sm ${t.sub}`}>{o.client_email}</span>}
          </div>
        </div>
      )}
    </div>
  )
}

function Detail({ label, value, t }) {
  return (
    <div>
      <p className={`text-xs font-semibold uppercase tracking-wide mb-0.5 ${t.label}`}>{label}</p>
      <div className={`text-sm ${t.text}`}>{value}</div>
    </div>
  )
}

function LongField({ label, value, t }) {
  return (
    <div className="mb-3">
      <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${t.label}`}>{label}</p>
      <p className={`text-sm leading-relaxed ${t.text}`}>{value}</p>
    </div>
  )
}
