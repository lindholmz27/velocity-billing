import { createRequire } from 'node:module'
import * as fs from 'node:fs'
import * as path from 'node:path'
import * as readline from 'node:readline'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const { _electron: electron } = require('playwright-core')

const APP_DIR = path.resolve(fileURLToPath(import.meta.url), '../..')
const SHOT_DIR = process.env.SCREENSHOT_DIR || '/tmp/shots'
fs.mkdirSync(SHOT_DIR, { recursive: true })

const ELECTRON_BIN = path.join(
  APP_DIR, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'
)

let app = null
let page = null

const COMMANDS = {
  async launch() {
    if (app) return console.log('already launched')
    app = await electron.launch({
      executablePath: ELECTRON_BIN,
      args: [APP_DIR],
      env: { ...process.env, ELECTRON_DEV: '1' },
      timeout: 30_000,
    })
    // wait for window + React to render
    await new Promise(r => setTimeout(r, 8_000))
    page = app.windows().find(w => !w.url().startsWith('devtools://'))
      ?? await app.firstWindow()
    console.log('launched. windows:', app.windows().length)
    for (const w of app.windows()) console.log(' ', w.url())
  },

  async ss(name) {
    if (!page) return console.log('ERROR: launch first')
    const f = path.join(SHOT_DIR, (name || `ss-${Date.now()}`) + '.png')
    await page.screenshot({ path: f })
    console.log('screenshot:', f)
  },

  async click(sel) {
    if (!page) return console.log('ERROR: launch first')
    const r = await page.evaluate(s => {
      const el = document.querySelector(s)
      if (!el) return 'NOT_FOUND'
      el.click(); return 'OK'
    }, sel)
    console.log('click', sel, '→', r)
  },

  async 'click-text'(text) {
    if (!page) return console.log('ERROR: launch first')
    const r = await page.evaluate(t => {
      const els = [...document.querySelectorAll('button, a, [role="button"]')]
      const el = els.find(e => e.textContent?.trim() === t)
        ?? els.find(e => e.textContent?.includes(t))
      if (!el) return 'NOT_FOUND'
      el.click(); return 'OK: ' + el.tagName
    }, text)
    console.log('click-text', JSON.stringify(text), '→', r)
  },

  async fill(args) {
    if (!page) return console.log('ERROR: launch first')
    const [sel, ...rest] = args.split(' ')
    const value = rest.join(' ')
    const r = await page.evaluate(([s, v]) => {
      const el = document.querySelector(s)
      if (!el) return 'NOT_FOUND'
      el.focus()
      const nativeInput = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
      nativeInput?.set?.call(el, v)
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
      return 'OK'
    }, [sel, value])
    console.log('fill', sel, '→', r)
  },

  async type(text) { if (page) await page.keyboard.type(text, { delay: 30 }) },
  async press(key) { if (page) await page.keyboard.press(key) },

  async wait(sel) {
    if (!page) return console.log('ERROR: launch first')
    try { await page.waitForSelector(sel, { timeout: 10_000 }); console.log('found:', sel) }
    catch { console.log('TIMEOUT:', sel) }
  },

  async text(sel) {
    if (!page) return console.log('ERROR: launch first')
    console.log(await page.evaluate(
      s => (s ? document.querySelector(s) : document.body)?.innerText ?? '(null)',
      sel || null
    ))
  },

  async eval(expr) {
    if (!page) return console.log('ERROR: launch first')
    try { console.log(JSON.stringify(await page.evaluate(expr))) }
    catch (e) { console.log('ERROR:', e.message) }
  },

  async windows() {
    if (!app) return console.log('ERROR: launch first')
    for (const w of app.windows()) console.log(' ', w.url())
  },

  async refresh() {
    if (!app) return console.log('ERROR: launch first')
    const wins = app.windows().filter(w => !w.url().startsWith('devtools://'))
    if (wins.length === 0) return console.log('No windows found')
    page = wins[0]
    console.log('page refreshed →', page.url())
  },

  async login(args) {
    if (!page) return console.log('ERROR: launch first')
    const [username, password] = (args || 'admin changeme').split(' ')
    await COMMANDS.fill(`input[type="text"] ${username}`)
    await COMMANDS.fill(`input[type="password"] ${password}`)
    await new Promise(r => setTimeout(r, 300))
    await page.evaluate(() => {
      const btn = document.querySelector('button[type="submit"]')
      btn?.click()
    })
    await new Promise(r => setTimeout(r, 2_000))
    console.log('login submitted as', username)
  },

  async quit() { if (app) await app.close().catch(() => {}); app = null; page = null },
  help() { console.log('commands:', Object.keys(COMMANDS).join(', ')) },
}

const stdin = fs.createReadStream(null, { fd: fs.openSync('/dev/stdin', 'r') })
const rl = readline.createInterface({ input: stdin, output: process.stdout, prompt: 'driver> ' })

rl.on('line', async line => {
  const [cmd, ...rest] = line.trim().split(/\s+/)
  if (!cmd) return rl.prompt()
  const fn = COMMANDS[cmd]
  if (!fn) { console.log('unknown:', cmd, '— try: help'); return rl.prompt() }
  try { await fn(rest.join(' ')) } catch (e) { console.log('ERROR:', e.message) }
  if (cmd === 'quit') { rl.close(); process.exit(0) }
  rl.prompt()
})
rl.on('close', async () => { await COMMANDS.quit(); process.exit(0) })

console.log('Velocity Operations driver — "help" for commands, "launch" to start')
rl.prompt()
