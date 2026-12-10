#!/usr/bin/env node
// office-hook.mjs — hook ของ Claude Code ที่จดว่า agent ไหนกำลังทำอะไร ลง .office/events.jsonl ให้ห้องทำงาน (scripts/office.mjs) แสดง
// เปิด: node scripts/office.mjs --install-hooks (ลง .claude/settings.local.json ในเครื่องนี้เท่านั้น) · ปิด: --uninstall-hooks
// เก็บแค่ชื่อเหตุการณ์ บทบาท ชื่อเครื่องมือ และชื่อไฟล์ · ไม่เก็บคำสั่ง เนื้อไฟล์ หรือ prompt · พังเมื่อไรก็ไม่ขวางงาน (exit 0 เสมอ)
import fs from 'node:fs';
import path from 'node:path';
import { eventLine } from '../lib/office-state.mjs';

const MAX = 2_000_000; // ไฟล์เกินนี้ ตัดเหลือครึ่งหลัง

try {
  const payload = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  const root = process.env.CLAUDE_PROJECT_DIR || payload.cwd || process.cwd();
  const file = path.join(root, '.office', 'events.jsonl');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.appendFileSync(file, `${JSON.stringify(eventLine(payload, new Date().toISOString()))}\n`);
  if (fs.statSync(file).size > MAX) {
    const lines = fs.readFileSync(file, 'utf8').split('\n');
    fs.writeFileSync(file, lines.slice(Math.floor(lines.length / 2)).join('\n'));
  }
} catch { /* ห้องทำงานเป็นของเสริม ห้ามทำให้งานหลักสะดุด */ }
process.exit(0);
