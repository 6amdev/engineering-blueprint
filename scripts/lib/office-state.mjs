// office-state.mjs — สถานะห้องทำงาน (scripts/office.mjs): ใครทำอะไรอยู่ จากการ์ด + เหตุการณ์ hook ของ Claude Code · ฟังก์ชันล้วน ไม่อ่านไฟล์เอง
// docs/office.md

// โต๊ะ = 1 บทบาท (ไฟล์ใน .claude/agents/) + session หลัก · ฝ่ายใช้เลือกสีเสื้อ
export const ROLES = [
  ['main', 'session หลัก', 'lead'],
  ['intake-analyst', 'รับงาน', 'intake'],
  ['solution-architect', 'ออกแบบ', 'design'], ['challenger', 'ค้านแบบ', 'design'],
  ['implementer', 'เขียนโค้ด', 'dev'], ['test-engineer', 'เทส', 'test'],
  ['qa-engineer', 'QA', 'test'], ['regression-tester', 'ของเดิมไม่พัง', 'test'],
  ['security-engineer', 'ความปลอดภัย', 'sec'], ['lead-reviewer', 'รีวิวโค้ด', 'review'],
  ['approval-rehearsal', 'ซ้อมผู้อนุมัติ', 'review'], ['uat-release', 'ขึ้น UAT', 'ops'],
  ['runbook-rehearsal', 'ซ้อม runbook', 'ops'], ['prod-reader', 'อ่านข้อมูลจริง', 'ops'],
  ['tech-writer', 'เอกสาร', 'docs'], ['root-cause-analyst', 'หาต้นเหตุ', 'dev'],
  ['status-reporter', 'รายงาน', 'docs'],
].map(([id, name, dept]) => ({ id, name, dept }));
const ROLE_IDS = new Set(ROLES.map((r) => r.id));

// ขั้นของการ์ด → บทบาทที่ควรทำงานอยู่ (docs/workflow.md ตารางขั้น)
export const STAGE_ROLES = {
  intake: ['intake-analyst'], requirements: ['intake-analyst'], spec: ['solution-architect', 'challenger'],
  design: ['solution-architect'], build: ['implementer'], gates: ['test-engineer', 'security-engineer', 'regression-tester', 'lead-reviewer'],
  uat: ['uat-release', 'qa-engineer'], deploy: ['runbook-rehearsal'], release: ['tech-writer'], close: [],
};
const OPEN = new Set([...Object.keys(STAGE_ROLES), 'blocked'].filter((s) => s !== 'close'));
const ASKING = /คำถาม|ขออนุมัติ|ขอ ack|ack\b|"go"|ตอบ:|\?\s*$/im; // โพสต์ล่าสุดของ agent ที่รอคนตอบ
const LIVE_MS = 90_000; // ไม่มีเหตุการณ์เกินนี้ = ไม่ได้ทำงานแล้ว
const DONE_MS = 20_000; // ✓ ค้างไว้ให้เห็นสักพัก
const READ_TOOLS = new Set(['Read', 'Grep', 'Glob', 'WebFetch', 'WebSearch', 'LS', 'NotebookRead']);

/** อ่านหัวการ์ด + โพสต์ล่าสุด จากเนื้อไฟล์ docs/cards/<id>.md */
export function parseCard(id, text) {
  const t = text.replace(/\r\n/g, '\n');
  const head = t.split('\n---\n')[0];
  const field = (k) => head.match(new RegExp(`^- ${k}: *(.+)$`, 'm'))?.[1].trim();
  const posts = [...t.matchAll(/^### (\S+) · (\S+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)];
  const last = posts.at(-1);
  return {
    id, title: head.match(/^# .*?·\s*(.+)$/m)?.[1].trim() ?? id,
    lane: field('lane') ?? '?', risk: field('R') ?? 'R?', status: field('status') ?? 'intake',
    lastBy: last?.[2] ?? null, lastAt: last?.[1] ?? null, asking: !!last && !isPerson(last[2]) && ASKING.test(last[3].trim()),
  };
}
const isPerson = (by) => /^(owner|owner-reviewer|dev|frontend|ops)$/.test(by);

/** เหตุการณ์ hook 1 บรรทัด → บทบาทที่ทำ */
const roleOf = (e) => (ROLE_IDS.has(e.agent) ? e.agent : 'main');

/**
 * @param {{cards: ReturnType<typeof parseCard>[], events: object[], now: number}} input
 * events: บรรทัดจาก .office/events.jsonl ({at, event, agent?, tool?, file?})
 */
export function buildState({ cards, events, now }) {
  const desks = Object.fromEntries(ROLES.map((r) => [r.id, { ...r, state: 'idle', label: '', card: null }]));
  const open = cards.filter((c) => OPEN.has(c.status));

  // 1) จากการ์ด: บทบาทของขั้นนั้น "มีงานค้าง" · agent ถามแล้วรอคน = รอ
  for (const c of open) {
    const who = c.status === 'blocked' ? ['main'] : STAGE_ROLES[c.status] ?? [];
    for (const id of who) {
      const d = desks[id];
      const waiting = c.asking || c.status === 'blocked';
      if (d.state === 'idle' || (waiting && d.state === 'assigned')) Object.assign(d, { state: waiting ? 'waiting' : 'assigned', card: c.id, label: `${c.id} ${c.title}` });
    }
  }

  // 2) จาก hook: สิ่งที่เกิดจริงตอนนี้ชนะการ์ด
  const recent = events.filter((e) => now - Date.parse(e.at) < LIVE_MS + DONE_MS).sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  for (const e of recent) {
    const d = desks[roleOf(e)];
    const age = now - Date.parse(e.at);
    if (e.event === 'PreToolUse' || e.event === 'PostToolUse' || e.event === 'SubagentStart' || e.event === 'UserPromptSubmit') {
      if (age > LIVE_MS) continue;
      const reading = e.tool && READ_TOOLS.has(e.tool);
      Object.assign(d, { state: reading ? 'reading' : 'working', label: e.tool ? `${e.tool}${e.file ? ` ${e.file}` : ''}` : d.label || 'เริ่มงาน' });
    } else if (e.event === 'SubagentStop' || e.event === 'Stop') {
      Object.assign(d, age < DONE_MS ? { state: 'done', label: 'เสร็จ' } : { state: d.card ? 'assigned' : 'idle', label: d.card ? d.label : '' });
    } else if (e.event === 'Notification' && age < LIVE_MS) {
      Object.assign(d, { state: 'waiting', label: 'รอคนตอบ' });
    }
  }

  const list = Object.values(desks);
  const count = (s) => list.filter((d) => d.state === s).length;
  const active = count('working') + count('reading');
  const waiting = count('waiting');
  // แมว = ภาระงาน: การ์ดที่เปิดอยู่ + ครึ่งหนึ่งของ agent ที่ทำงานตอนนี้ (อย่างน้อย 1 ตัว · มากสุด 12 ตัว)
  const cats = Math.min(12, Math.max(1, open.length + Math.ceil(active / 2)));
  return {
    at: new Date(now).toISOString(), desks: list,
    cards: open.map(({ id, title, status, lane, risk, asking }) => ({ id, title, status, lane, risk, asking })),
    load: { open: open.length, active, waiting, cats },
  };
}

/** payload ของ hook → บรรทัดที่เก็บ (ไม่เก็บคำสั่ง เนื้อไฟล์ หรือ prompt · เก็บแค่ชื่อเครื่องมือและชื่อไฟล์) */
export function eventLine(p, at) {
  const file = p.tool_input?.file_path ?? p.tool_input?.path ?? p.tool_input?.notebook_path;
  const out = { at, event: String(p.hook_event_name ?? '') };
  if (p.agent_type) out.agent = String(p.agent_type).replace(/[^\w-]/g, '').slice(0, 40);
  if (p.tool_name) out.tool = String(p.tool_name).replace(/[^\w.:-]/g, '').slice(0, 40);
  if (typeof file === 'string') out.file = file.split(/[\\/]/).pop().slice(0, 60);
  return out;
}
