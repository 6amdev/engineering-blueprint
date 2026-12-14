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
  let keep = null;
  const fd = fs.openSync(file, 'a+'); // เขียน + วัดขนาดผ่าน fd เดียว ไม่เช็คชื่อไฟล์ก่อนใช้ (กัน race)
  try {
    fs.writeSync(fd, `${JSON.stringify(eventLine(payload, new Date().toISOString()))}\n`);
    const { size } = fs.fstatSync(fd);
    if (size > MAX) {
      const buf = Buffer.alloc(size);
      fs.readSync(fd, buf, 0, size, 0);
      keep = buf.toString('utf8').split('\n');
    }
  } finally { fs.closeSync(fd); }
  if (keep) fs.writeFileSync(file, keep.slice(Math.floor(keep.length / 2)).join('\n')); // Windows ตัด fd แบบ append ไม่ได้ จึงเขียนทับหลังปิด
} catch { /* ห้องทำงานเป็นของเสริม ห้ามทำให้งานหลักสะดุด */ }
process.exit(0);
