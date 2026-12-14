#!/usr/bin/env node
// office.mjs — ห้องทำงาน pixel: เห็นแต่ละบทบาทนั่งทำงานตามการ์ดและเหตุการณ์จริงของ Claude Code · แมวเดินเพิ่มตามภาระงาน (docs/office.md)
//   node scripts/office.mjs                 # เปิดที่ http://localhost:4610 (อ่านอย่างเดียว · ฟังเฉพาะเครื่องนี้)
//   node scripts/office.mjs --port 4611 --lan   # --lan = เปิดให้มือถือใน Wi-Fi เดียวกันดูได้ (ไม่มีรหัสผ่าน ใช้ในเครือข่ายที่ไว้ใจเท่านั้น)
//   node scripts/office.mjs --once          # พิมพ์สถานะเป็น JSON แล้วจบ
//   node scripts/office.mjs --install-hooks | --uninstall-hooks   # เปิด/ปิด hook ใน .claude/settings.local.json (ในเครื่องนี้ ไม่ขึ้น git)
// ไม่มี hook ก็ใช้ได้: ดูจากสถานะการ์ดอย่างเดียว · ตัวอย่างไม่ต้องมีการ์ด: เปิด /?demo
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildState, parseCard } from './lib/office-state.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (k) => argv.includes(`--${k}`);
const val = (k, d) => { const i = argv.indexOf(`--${k}`); return i >= 0 ? argv[i + 1] : d; };
if (flag('help')) { console.log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n').filter((l) => l.startsWith('//')).join('\n')); process.exit(0); }

const EVENTS = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'SubagentStart', 'SubagentStop', 'Notification', 'Stop'];
const HOOK_CMD = 'node "$CLAUDE_PROJECT_DIR/scripts/hooks/office-hook.mjs"';

function setHooks(on) {
  const f = path.join(ROOT, '.claude', 'settings.local.json');
  let s = {};
  try { s = JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } // อ่านครั้งเดียว ไม่เช็คก่อน (กัน race)
  s.hooks ??= {};
  for (const ev of EVENTS) {
    const kept = (s.hooks[ev] ?? []).filter((g) => !g.hooks?.some((h) => h.command === HOOK_CMD));
    s.hooks[ev] = on ? [...kept, { ...(ev.includes('ToolUse') ? { matcher: '*' } : {}), hooks: [{ type: 'command', command: HOOK_CMD, timeout: 5 }] }] : kept;
    if (!s.hooks[ev].length) delete s.hooks[ev];
  }
  if (!Object.keys(s.hooks).length) delete s.hooks;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, `${JSON.stringify(s, null, 2)}\n`);
  console.log(on ? `เปิด hook แล้ว (${f}) · เริ่ม session ใหม่ของ Claude Code ให้ hook มีผล` : `ปิด hook แล้ว (${f})`);
}
if (flag('install-hooks')) { setHooks(true); process.exit(0); }
if (flag('uninstall-hooks')) { setHooks(false); process.exit(0); }

function state() {
  const dir = path.join(ROOT, 'docs', 'cards');
  const cards = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md')
    .map((f) => parseCard(f.slice(0, -3), fs.readFileSync(path.join(dir, f), 'utf8'))) : [];
  const ef = path.join(ROOT, '.office', 'events.jsonl');
  const events = fs.existsSync(ef) ? fs.readFileSync(ef, 'utf8').trim().split('\n').slice(-500).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
  return { project: path.basename(ROOT), hooks: fs.existsSync(ef), ...buildState({ cards, events, now: Date.now() }) };
}
if (flag('once')) { console.log(JSON.stringify(state(), null, 2)); process.exit(0); }

const PAGE = path.join(ROOT, 'scripts', 'office', 'index.html');
const port = Number(val('port', 4610));
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const send = (code, type, body) => { res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(body); };
  if (req.method !== 'GET') return send(405, 'text/plain', 'read only');
  if (url.pathname === '/') return send(200, 'text/html; charset=utf-8', fs.readFileSync(PAGE));
  if (url.pathname === '/api/state') { try { return send(200, 'application/json', JSON.stringify(state())); } catch (e) { return send(500, 'text/plain', String(e.message)); } }
  return send(404, 'text/plain', 'not found');
}).listen(port, flag('lan') ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`ห้องทำงาน: http://localhost:${port}  (ตัวอย่าง: http://localhost:${port}/?demo)${flag('lan') ? ' · เปิดให้เครื่องอื่นใน Wi-Fi นี้ดูได้' : ''}`);
});
