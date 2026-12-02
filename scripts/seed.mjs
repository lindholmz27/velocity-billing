import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const Database = require('better-sqlite3')

const DB_PATH = path.join(
  process.env.HOME,
  'Library/Application Support/velocity-operations/velocity-operations.db'
)

const db = new Database(DB_PATH)
db.pragma('journal_mode = WAL')

function won() {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '')
  return `WO-${d}-${String(Math.floor(Math.random() * 9000) + 1000)}`
}

function future(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

const insert = db.prepare(`
  INSERT INTO work_orders (
    work_order_number, invoice_number, client_name, client_phone, client_email,
    job_description, short_description, special_services,
    due_date, priority_level, delivery_required,
    physical_location, shelf_status, status, notes, paid, progress
  ) VALUES (
    ?, ?, ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?,
    ?, ?, ?, ?, ?, ?
  )
`)

const jobs = [
  {
    client_name: 'Riverdale Academy',
    client_phone: '555-0141',
    client_email: 'office@riverdale.edu',
    job_description: 'Full-color graduation programs, 500 copies, saddle-stitched booklet 8pp.',
    short_description: 'Graduation programs × 500',
    special_services: 'Aqueous coating on cover',
    due_date: future(2),
    priority_level: 9,
    delivery_required: 1,
    physical_location: 'Rack B',
    shelf_status: 'INCOMING',
    status: 'Proofing',
    notes: 'Client wants to review final proof before print run.',
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'Hendricks Auto Group',
    client_phone: '555-0182',
    client_email: 'marketing@hendricksauto.com',
    job_description: '18×24 vinyl banners for summer sale event, qty 12.',
    short_description: 'Summer sale banners × 12',
    special_services: 'Grommets every 24"',
    due_date: future(4),
    priority_level: 7,
    delivery_required: 0,
    physical_location: 'Wide Format',
    shelf_status: 'INCOMING',
    status: 'In Production',
    notes: null,
    paid: 1,
    progress: 0,
  },
  {
    client_name: 'Maple Street Bistro',
    client_phone: '555-0233',
    client_email: 'hello@maplestreetbistro.com',
    job_description: 'Laminated tri-fold menus, 4/4 color, 200 qty.',
    short_description: 'Laminated menus × 200',
    special_services: 'Gloss lamination both sides',
    due_date: future(7),
    priority_level: 6,
    delivery_required: 1,
    physical_location: 'Press 2',
    shelf_status: 'INCOMING',
    status: 'Awaiting Artwork',
    notes: 'Client sending updated PDF by end of week.',
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'Nexus Realty Group',
    client_phone: '555-0104',
    client_email: 'listings@nexusrealty.com',
    job_description: '4×6 property postcards, full bleed, 1000 qty EDDM-ready.',
    short_description: 'EDDM postcards × 1000',
    special_services: null,
    due_date: future(5),
    priority_level: 8,
    delivery_required: 0,
    physical_location: 'Press 1',
    shelf_status: 'INCOMING',
    status: 'In Production',
    notes: 'EDDM sort required, bundle for postal route 44.',
    paid: 1,
    progress: 0,
  },
  {
    client_name: 'CrossFit Ironworks',
    client_phone: '555-0367',
    client_email: 'coach@cfironworks.com',
    job_description: 'Membership intake forms, 2-part NCR, 250 sets.',
    short_description: 'NCR forms × 250',
    special_services: null,
    due_date: future(10),
    priority_level: 5,
    delivery_required: 0,
    physical_location: 'Rack A',
    shelf_status: 'INCOMING',
    status: 'Scheduled',
    notes: null,
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'Suncoast Medical Partners',
    client_phone: '555-0291',
    client_email: 'admin@suncoastmed.com',
    job_description: 'Patient intake packets — 4-page stapled, B&W, 300 copies.',
    short_description: 'Patient intake packets × 300',
    special_services: null,
    due_date: future(14),
    priority_level: 6,
    delivery_required: 1,
    physical_location: null,
    shelf_status: 'INCOMING',
    status: 'Awaiting Approval',
    notes: 'HIPAA disclaimer on back page, double-check wording.',
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'Blue Ridge Craft Fair',
    client_phone: '555-0448',
    client_email: 'info@blueridgecraftfair.org',
    job_description: 'Event posters 11×17, full color, 150 qty + 20 window clings.',
    short_description: 'Event posters + window clings',
    special_services: 'Window clings — reverse print',
    due_date: future(9),
    priority_level: 5,
    delivery_required: 0,
    physical_location: 'Wide Format',
    shelf_status: 'INCOMING',
    status: 'In Production',
    notes: null,
    paid: 1,
    progress: 0,
  },
  {
    client_name: 'Pinnacle Financial Advisors',
    client_phone: '555-0512',
    client_email: 'reception@pinnacleFA.com',
    job_description: 'Corporate stationery kit: letterhead, envelopes, business cards (4 employees).',
    short_description: 'Stationery kit — 4 employees',
    special_services: 'Raised UV spot on logo',
    due_date: future(18),
    priority_level: 7,
    delivery_required: 1,
    physical_location: null,
    shelf_status: 'INCOMING',
    status: 'Proofing',
    notes: 'Employee list attached to invoice. Card art approved.',
    paid: 1,
    progress: 0,
  },
  {
    client_name: 'Harborview HOA',
    client_phone: '555-0623',
    client_email: 'board@harborviewhoa.org',
    job_description: 'Annual meeting booklets, 20pp saddle-stitch, B&W inside / color cover, 80 qty.',
    short_description: 'HOA meeting booklets × 80',
    special_services: null,
    due_date: future(21),
    priority_level: 4,
    delivery_required: 0,
    physical_location: null,
    shelf_status: 'INCOMING',
    status: 'Scheduled',
    notes: null,
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'Kessler Law Office',
    client_phone: '555-0789',
    client_email: 'paralegal@kesslerlaw.com',
    job_description: 'Confidential trial binders, tabbed, 12 copies, comb-bound.',
    short_description: 'Trial binders × 12',
    special_services: null,
    due_date: future(3),
    priority_level: 10,
    delivery_required: 1,
    physical_location: 'Bindery',
    shelf_status: 'INCOMING',
    status: 'In Production',
    notes: 'Rush — court date is firm. Deliver to courthouse.',
    paid: 1,
    progress: 0,
  },
  {
    client_name: 'Greenway Landscaping',
    client_phone: '555-0834',
    client_email: 'office@greenwaylandscaping.com',
    job_description: 'Door hangers, 4×11, full color, 500 qty.',
    short_description: 'Door hangers × 500',
    special_services: null,
    due_date: future(12),
    priority_level: 5,
    delivery_required: 0,
    physical_location: 'Press 1',
    shelf_status: 'INCOMING',
    status: 'Awaiting Artwork',
    notes: 'Client needs to send final logo file.',
    paid: 0,
    progress: 0,
  },
  {
    client_name: 'St. Catherine Parish',
    client_phone: '555-0915',
    client_email: 'secretary@stcatherine.org',
    job_description: 'Weekly bulletin, 4pp half-fold, B&W, 350 copies — recurring weekly order.',
    short_description: 'Weekly bulletins × 350',
    special_services: null,
    due_date: future(6),
    priority_level: 6,
    delivery_required: 1,
    physical_location: 'Press 2',
    shelf_status: 'INCOMING',
    status: 'In Production',
    notes: 'Recurring. Deliver by Saturday morning.',
    paid: 1,
    progress: 0,
  },
]

const seedMany = db.transaction((rows) => {
  let added = 0
  for (const j of rows) {
    insert.run(
      won(), j.invoice_number ?? null, j.client_name, j.client_phone ?? null, j.client_email ?? null,
      j.job_description ?? null, j.short_description ?? null, j.special_services ?? null,
      j.due_date ?? null, j.priority_level ?? 5, j.delivery_required ? 1 : 0,
      j.physical_location ?? null, j.shelf_status ?? 'INCOMING', j.status ?? null,
      j.notes ?? null, j.paid ? 1 : 0, j.progress ? 1 : 0
    )
    added++
  }
  return added
})

const n = seedMany(jobs)
console.log(`Seeded ${n} new work orders into ${DB_PATH}`)
db.close()
