// office.test.mjs — สถานะห้องทำงาน (scripts/lib/office-state.mjs) + hook ที่จดเหตุการณ์ (ไม่เก็บคำสั่ง/เนื้อไฟล์)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildState, parseCard, eventLine, ROLES } from '../lib/office-state.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const NOW = Date.parse('2026-12-10T10:00:00Z');
const ago = (s) => new Date(NOW - s * 1000).toISOString();
const card = (id, status, posts = '') => parseCard(id, `# ${id} · งาน ${id}\n\n- lane: feature\n- R: R2\n- status: ${status}\n- created: 2026-12-10\n\n---\n${posts}`);
const desk = (s, id) => s.desks.find((d) => d.id === id);

test('โต๊ะครบทุกบทบาทใน .claude/agents + session หลัก', () => {
  const agents = fs.readdirSync(path.join(ROOT, '.claude/agents')).map((f) => f.replace(/\.md$/, '')).sort();
  assert.deepEqual(ROLES.map((r) => r.id).filter((id) => id !== 'main').sort(), agents);
});

test('อ่านหัวการ์ด และรู้ว่าโพสต์ล่าสุดของ agent ถามแล้วรอคน', () => {
  const c = card('C-0001', 'spec', '### 2026-12-10T09:00:00.000Z · agent\n\nคำถาม 1/2: จองซ้อนได้ไหม\n');
  assert.deepEqual([c.title, c.lane, c.risk, c.status, c.asking], ['งาน C-0001', 'feature', 'R2', 'spec', true]);
  assert.equal(card('C-0002', 'spec', '### 2026-12-10T09:00:00.000Z · agent\n\nคำถาม?\n\n### 2026-12-10T09:05:00.000Z · owner\n\nก\n').asking, false, 'คนตอบแล้ว = ไม่รอ');
});

test('จากการ์ด: ขั้นของการ์ดบอกว่าใครมีงาน · ถามแล้วรอ = รอคนตอบ · ปิดแล้วไม่นับ', () => {
  const s = buildState({ now: NOW, events: [], cards: [card('C-1', 'gates'), card('C-2', 'spec', '### x · agent\n\nขอ ACK scope\n'), card('C-3', 'close')] });
  for (const r of ['test-engineer', 'security-engineer', 'regression-tester', 'lead-reviewer']) assert.equal(desk(s, r).state, 'assigned');
  assert.equal(desk(s, 'solution-architect').state, 'waiting');
  assert.equal(desk(s, 'tech-writer').state, 'idle');
  assert.equal(s.load.open, 2);
});

test('จาก hook: เหตุการณ์จริงชนะการ์ด · อ่าน/เขียนต่างท่า · เก่าเกินไม่นับ · จบแล้วขึ้นเสร็จ', () => {
  const s = buildState({ now: NOW, cards: [card('C-1', 'build')], events: [
    { at: ago(5), event: 'PreToolUse', agent: 'implementer', tool: 'Edit', file: 'booking.ts' },
    { at: ago(3), event: 'PreToolUse', agent: 'security-engineer', tool: 'Grep' },
    { at: ago(300), event: 'PreToolUse', agent: 'tech-writer', tool: 'Write' },
    { at: ago(4), event: 'PreToolUse', tool: 'Bash' },
    { at: ago(10), event: 'PreToolUse', agent: 'qa-engineer', tool: 'Bash' }, { at: ago(8), event: 'SubagentStop', agent: 'qa-engineer' },
    { at: ago(2), event: 'Notification', agent: 'unknown-agent' },
  ] });
  assert.equal(desk(s, 'implementer').state, 'working');
  assert.equal(desk(s, 'implementer').label, 'Edit booking.ts');
  assert.equal(desk(s, 'security-engineer').state, 'reading');
  assert.equal(desk(s, 'tech-writer').state, 'idle');
  assert.equal(desk(s, 'qa-engineer').state, 'done');
  assert.equal(desk(s, 'main').state, 'waiting', 'agent ที่ไม่รู้จัก = session หลัก');
});

test('แมวตามภาระงาน: อย่างน้อย 1 · เพิ่มตามการ์ดและคนทำงาน · มากสุด 12', () => {
  assert.equal(buildState({ now: NOW, cards: [], events: [] }).load.cats, 1);
  const busy = buildState({ now: NOW, cards: [card('C-1', 'build'), card('C-2', 'spec')], events: [
    { at: ago(1), event: 'PreToolUse', agent: 'implementer', tool: 'Edit' }, { at: ago(1), event: 'PreToolUse', agent: 'challenger', tool: 'Read' }, { at: ago(1), event: 'PreToolUse', tool: 'Bash' }] });
  assert.equal(busy.load.cats, 2 + 2);
  assert.equal(buildState({ now: NOW, events: [], cards: Array.from({ length: 30 }, (_, i) => card(`C-${i}`, 'build')) }).load.cats, 12);
});

test('hook จดแค่ชื่อเหตุการณ์ บทบาท เครื่องมือ ชื่อไฟล์ · ไม่จดคำสั่งหรือเนื้อหา · พังก็ไม่ขวางงาน', () => {
  const line = eventLine({ hook_event_name: 'PreToolUse', agent_type: 'implementer', tool_name: 'Bash', tool_input: { command: 'echo SECRET_TOKEN=abc' }, prompt: 'ลับ' }, ago(0));
  assert.deepEqual(Object.keys(line).sort(), ['agent', 'at', 'event', 'tool']);
  assert.doesNotMatch(JSON.stringify(line), /SECRET|ลับ/);
  assert.equal(eventLine({ hook_event_name: 'PreToolUse', tool_name: 'Edit', tool_input: { file_path: 'C:\\x\\src\\a.ts', content: 'ลับ' } }, ago(0)).file, 'a.ts');

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-'));
  const hook = path.join(ROOT, 'scripts/hooks/office-hook.mjs');
  const run = (input) => execFileSync(process.execPath, [hook], { input, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  run(JSON.stringify({ hook_event_name: 'SubagentStart', agent_type: 'test-engineer' }));
  run('ไม่ใช่ json'); // ต้องไม่ล้ม
  const lines = fs.readFileSync(path.join(dir, '.office/events.jsonl'), 'utf8').trim().split('\n');
  assert.equal(lines.length, 1);
  assert.equal(JSON.parse(lines[0]).agent, 'test-engineer');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('office.mjs: --once อ่านการ์ดจริง · --install-hooks เขียนเฉพาะ settings.local.json และถอดออกได้โดยไม่แตะค่าอื่น', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'office-p-'));
  for (const f of ['scripts/office.mjs', 'scripts/lib/office-state.mjs']) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), path.join(dir, f)); }
  fs.mkdirSync(path.join(dir, 'docs/cards'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'docs/cards/C-0001.md'), '# C-0001 · จองห้อง\n\n- lane: feature\n- R: R2\n- status: build\n');
  const office = (...a) => execFileSync(process.execPath, [path.join(dir, 'scripts/office.mjs'), ...a], { encoding: 'utf8' });
  const s = JSON.parse(office('--once'));
  assert.equal(desk(s, 'implementer').state, 'assigned');
  assert.equal(s.cards[0].title, 'จองห้อง');

  const local = path.join(dir, '.claude/settings.local.json');
  fs.mkdirSync(path.dirname(local), { recursive: true });
  fs.writeFileSync(local, JSON.stringify({ permissions: { allow: ['Bash(npm test)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }));
  office('--install-hooks'); office('--install-hooks'); // รันซ้ำไม่ซ้อน
  let cfg = JSON.parse(fs.readFileSync(local, 'utf8'));
  assert.equal(cfg.hooks.PreToolUse.length, 1);
  assert.equal(cfg.hooks.Stop.length, 2);
  assert.deepEqual(cfg.permissions, { allow: ['Bash(npm test)'] });
  office('--uninstall-hooks');
  cfg = JSON.parse(fs.readFileSync(local, 'utf8'));
  assert.deepEqual(cfg, { permissions: { allow: ['Bash(npm test)'] }, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } });
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ทุกบทบาทมีโต๊ะในห้อง (ZONES ในหน้าเว็บ) · ห้องละไม่เกิน 4 โต๊ะ · ไม่ซ้ำ', () => {
  const html = fs.readFileSync(path.join(ROOT, 'scripts/office/index.html'), 'utf8');
  const zones = [...html.slice(html.indexOf('const ZONES'), html.indexOf('];', html.indexOf('const ZONES'))).matchAll(/ids: \[([^\]]*)\]/g)]
    .map((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  assert.equal(zones.length, 6);
  for (const z of zones) assert.ok(z.length <= 4);
  assert.deepEqual(zones.flat().sort(), ROLES.map((r) => r.id).sort());
});
