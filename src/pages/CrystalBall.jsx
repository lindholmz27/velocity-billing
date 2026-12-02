import { useState, useEffect, useCallback } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'
import { Navigate } from 'react-router-dom'

const TODAY = new Date().toISOString().slice(0, 10)

const ALL_FIELDS = [
  { key: 'client_name',        label: 'Client Name',        type: 'text',     required: true },
  { key: 'client_phone',       label: 'Phone',              type: 'text' },
  { key: 'client_email',       label: 'Email',              type: 'text' },
  { key: 'invoice_number',     label: 'Invoice #',          type: 'text' },
  { key: 'short_description',  label: 'Short Description',  type: 'text' },
  { key: 'job_description',    label: 'Full Description',   type: 'textarea' },
  { key: 'special_services',   label: 'Special Services',   type: 'textarea' },
  { key: 'due_date',           label: 'Due Date',           type: 'date' },
  { key: 'priority_level',     label: 'Priority (1–10)',    type: 'number', min: 1, max: 10 },
  { key: 'delivery_required',  label: 'Delivery Required',  type: 'checkbox' },
  { key: 'status',             label: 'Status',             type: 'text' },
  { key: 'shelf_status',       label: 'Shelf',              type: 'select', options: ['INCOMING', 'OUTGOING'] },
  { key: 'physical_location',  label: 'Physical Location',  type: 'text' },
  { key: 'progress',           label: 'Done / Complete',    type: 'checkbox' },
  { key: 'paid',               label: 'Paid',               type: 'checkbox' },
  { key: 'notes',              label: 'Notes',              type: 'textarea' },
  { key: 'deliverable_path',   label: 'Deliverable Path',   type: 'text' },
]

function toFormValues(order) {
  const v = {}
  for (const f of ALL_FIELDS) {
    if (f.type === 'checkbox') v[f.key] = !!order[f.key]
    else v[f.key] = order[f.key] ?? ''
  }
  return v
}

export default function CrystalBall() {
  const { user } = useAuth()
  if (user?.role !== 'wizard') return <Navigate to="/workorders" replace />

  const [orders, setOrders]       = useState([])
  const [loading, setLoading]     = useState(true)
  const [search, setSearch]       = useState('')
  const [selectedId, setSelectedId] = useState(null)
  const [form, setForm]           = useState({})
  const [original, setOriginal]   = useState({})
  const [saving, setSaving]       = useState(false)
  const [saveMsg, setSaveMsg]     = useState(null)
  const [undoStack, setUndoStack] = useState([]) // [{id, snapshot, label}]

  const fetchOrders = useCallback(() => {
    setLoading(true)
    api.get('/workorders').then(data => {
      setOrders(data.sort((a, b) => a.client_name.localeCompare(b.client_name)))
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  const filtered = search
    ? orders.filter(o =>
        [o.client_name, o.short_description, o.work_order_number, o.status]
          .some(v => v?.toLowerCase().includes(search.toLowerCase()))
      )
    : orders

  function selectOrder(o) {
    if (selectedId === o.id) { setSelectedId(null); return }
    const vals = toFormValues(o)
    setForm(vals)
    setOriginal(vals)
    setSelectedId(o.id)
    setSaveMsg(null)
  }

  function handleChange(key, value) {
    setForm(f => ({ ...f, [key]: value }))
  }

  function isDirty() {
    return ALL_FIELDS.some(f => String(form[f.key] ?? '') !== String(original[f.key] ?? ''))
  }

  async function handleSave() {
    setSaving(true)
    setSaveMsg(null)
    const order = orders.find(o => o.id === selectedId)
    try {
      const payload = {}
      for (const f of ALL_FIELDS) {
        if (f.type === 'checkbox') payload[f.key] = form[f.key] ? 1 : 0
        else if (f.type === 'number') payload[f.key] = Number(form[f.key])
        else payload[f.key] = form[f.key] === '' ? null : form[f.key]
      }
      await api.patch(`/workorders/${selectedId}`, payload)
      setUndoStack(s => [{ id: selectedId, snapshot: original, label: order.client_name }, ...s.slice(0, 19)])
      setOriginal(form)
      setSaveMsg({ type: 'ok', text: 'Saved.' })
      fetchOrders()
    } catch (e) {
      setSaveMsg({ type: 'err', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  async function handleUndo() {
    const [top, ...rest] = undoStack
    if (!top) return
    setSaving(true)
    setSaveMsg(null)
    try {
      const payload = {}
      for (const f of ALL_FIELDS) {
        if (f.type === 'checkbox') payload[f.key] = top.snapshot[f.key] ? 1 : 0
        else if (f.type === 'number') payload[f.key] = Number(top.snapshot[f.key])
        else payload[f.key] = top.snapshot[f.key] === '' ? null : top.snapshot[f.key]
      }
      await api.patch(`/workorders/${top.id}`, payload)
      setUndoStack(rest)
      if (selectedId === top.id) {
        setForm(top.snapshot)
        setOriginal(top.snapshot)
      }
      setSaveMsg({ type: 'ok', text: `Undid change to ${top.label}.` })
      fetchOrders()
    } catch (e) {
      setSaveMsg({ type: 'err', text: e.message })
    } finally {
      setSaving(false)
    }
  }

  const selected = orders.find(o => o.id === selectedId)

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            🔮 Crystal Ball
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Wizard-only full edit access to any work order.</p>
        </div>
        <div className="flex items-center gap-3">
          {saveMsg && (
            <span className={`text-sm font-medium ${saveMsg.type === 'ok' ? 'text-green-700' : 'text-red-600'}`}>
              {saveMsg.text}
            </span>
          )}
          {undoStack.length > 0 && (
            <button
              onClick={handleUndo}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-400 bg-amber-50 text-amber-800 text-sm font-medium hover:bg-amber-100 disabled:opacity-50 transition-colors"
            >
              ↩ Undo — {undoStack[0].label}
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-4 items-start">
        {/* Order list */}
        <div className="w-72 shrink-0">
          <input
            type="text"
            placeholder="Search orders…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-violet-500"
          />
          <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
            {loading ? (
              <p className="text-center text-gray-400 py-8 text-sm">Loading…</p>
            ) : filtered.length === 0 ? (
              <p className="text-center text-gray-400 py-8 text-sm">No orders found.</p>
            ) : (
              <ul className="divide-y divide-gray-100 max-h-[calc(100vh-220px)] overflow-y-auto">
                {filtered.map(o => {
                  const isActive = o.id === selectedId
                  const isOverdue = !o.progress && o.due_date && o.due_date < TODAY
                  return (
                    <li key={o.id}>
                      <button
                        onClick={() => selectOrder(o)}
                        className={`w-full text-left px-4 py-3 text-sm transition-colors ${
                          isActive
                            ? 'bg-violet-600 text-white'
                            : 'hover:bg-gray-50 text-gray-800'
                        }`}
                      >
                        <div className="font-medium truncate">{o.client_name}</div>
                        <div className={`text-xs truncate mt-0.5 ${isActive ? 'text-violet-200' : 'text-gray-400'}`}>
                          {o.work_order_number}
                          {isOverdue && !isActive && <span className="ml-1 text-red-500 font-semibold">· OVERDUE</span>}
                          {o.progress && !isActive && <span className="ml-1 text-green-600 font-semibold">· DONE</span>}
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>

        {/* Edit panel */}
        <div className="flex-1 min-w-0">
          {!selectedId ? (
            <div className="bg-white border border-gray-200 rounded-xl p-12 text-center text-gray-400">
              <div className="text-4xl mb-3">🔮</div>
              <p className="text-sm">Select a work order to edit all fields.</p>
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
              {/* Panel header */}
              <div className="px-6 py-4 bg-violet-600 text-white flex items-center justify-between">
                <div>
                  <p className="font-bold text-lg">{selected?.client_name}</p>
                  <p className="text-violet-200 text-sm">{selected?.work_order_number}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setForm(original)}
                    disabled={!isDirty() || saving}
                    className="px-3 py-1.5 rounded-lg border border-violet-400 text-sm text-white hover:bg-violet-500 disabled:opacity-40 transition-colors"
                  >
                    Reset
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={!isDirty() || saving}
                    className="px-4 py-1.5 rounded-lg bg-white text-violet-700 font-semibold text-sm hover:bg-violet-50 disabled:opacity-40 transition-colors"
                  >
                    {saving ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>

              {/* Fields grid */}
              <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
                {ALL_FIELDS.map(f => (
                  <FieldInput
                    key={f.key}
                    field={f}
                    value={form[f.key]}
                    original={original[f.key]}
                    onChange={v => handleChange(f.key, v)}
                    wide={f.type === 'textarea'}
                  />
                ))}
              </div>

              {/* Bottom save bar */}
              {isDirty() && (
                <div className="px-6 py-3 bg-amber-50 border-t border-amber-200 flex items-center justify-between">
                  <span className="text-sm text-amber-700 font-medium">You have unsaved changes.</span>
                  <div className="flex gap-2">
                    <button onClick={() => setForm(original)} className="px-3 py-1.5 text-sm rounded-lg border border-amber-300 text-amber-700 hover:bg-amber-100">Reset</button>
                    <button onClick={handleSave} disabled={saving} className="px-4 py-1.5 text-sm rounded-lg bg-amber-500 text-white font-medium hover:bg-amber-600 disabled:opacity-50">
                      {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function FieldInput({ field: f, value, original, onChange, wide }) {
  const changed = String(value ?? '') !== String(original ?? '')

  const base = `w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 transition-colors ${
    changed
      ? 'border-amber-400 bg-amber-50 focus:ring-amber-400'
      : 'border-gray-300 focus:ring-violet-500'
  }`

  return (
    <div className={wide ? 'sm:col-span-2' : ''}>
      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
        {f.label}
        {changed && <span className="ml-1.5 text-amber-500 font-bold normal-case tracking-normal">● edited</span>}
      </label>

      {f.type === 'checkbox' ? (
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={!!value}
            onChange={e => onChange(e.target.checked)}
            className="w-4 h-4 accent-violet-600"
          />
          <span className={`text-sm ${changed ? 'text-amber-700 font-medium' : 'text-gray-700'}`}>
            {value ? 'Yes' : 'No'}
          </span>
        </label>
      ) : f.type === 'select' ? (
        <select value={value} onChange={e => onChange(e.target.value)} className={base}>
          {f.options.map(o => <option key={o} value={o}>{o}</option>)}
        </select>
      ) : f.type === 'textarea' ? (
        <textarea
          value={value}
          onChange={e => onChange(e.target.value)}
          rows={3}
          className={base + ' resize-y'}
        />
      ) : (
        <input
          type={f.type}
          value={value}
          min={f.min}
          max={f.max}
          onChange={e => onChange(e.target.value)}
          className={base}
        />
      )}
    </div>
  )
}
