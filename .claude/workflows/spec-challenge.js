export const meta = {
  name: 'spec-challenge',
  description: 'ขั้น 2: เขียน spec จาก brief ที่ ACK แล้ว ให้ challenger 3 มุมค้านพร้อมกัน แก้ แล้วตรวจว่าตรง brief · จบที่คำถามให้คน ACK',
  whenToUse: 'หลัง ACK brief/requirements ของงาน R2/R3 · /spec-challenge C-0001',
  phases: [
    { title: 'grill', detail: 'เจาะ brief เทียบโค้ดและเอกสาร · ต้องให้คนตัดสิน = หยุดก่อนเปลือง' },
    { title: 'เขียน spec' },
    { title: 'ค้าน', detail: 'challenger 3 มุมไม่เห็นงานกัน' },
    { title: 'แก้และตรวจ' },
  ],
}
// docs/workflows.md · skill spec · R1 ข้ามขั้นนี้ได้ (docs/workflow.md)

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน · hook ปฏิเสธ = หยุดแล้วรายงาน'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /spec-challenge <การ์ด> เช่น /spec-challenge C-0001')

// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const GRILL = { type: 'object', required: ['risk', 'blocking', 'answered', 'updated'], properties: {
  risk: { type: 'string', enum: ['R1', 'R2', 'R3'] }, problem: { type: 'string' },
  blocking: { type: 'array', items: { type: 'object', required: ['q', 'why', 'options', 'recommend'], properties: { q: { type: 'string' }, why: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, recommend: { type: 'string' } } } },
  answered: { type: 'array', items: { type: 'object', required: ['q', 'a', 'source'], properties: { q: { type: 'string' }, a: { type: 'string' }, source: { type: 'string' } } } },
  updated: { type: 'array', items: { type: 'string' } } } }
const SPEC = { type: 'object', required: ['specPath', 'questions'], properties: { specPath: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } }, problem: { type: 'string' } } }
const ISSUES = { type: 'object', required: ['issues'], properties: { issues: { type: 'array', items: { type: 'object', required: ['severity', 'where', 'problem', 'fix'], properties: {
  severity: { type: 'string', enum: ['high', 'medium', 'low'] }, where: { type: 'string' }, problem: { type: 'string' }, fix: { type: 'string' } } } } } }
const REVISED = { type: 'object', required: ['applied', 'questions'], properties: { applied: { type: 'array', items: { type: 'string' } }, questions: { type: 'array', items: { type: 'string' } } } }
const CHECK = { type: 'object', required: ['ok', 'gaps'], properties: { ok: { type: 'boolean' }, gaps: { type: 'array', items: { type: 'string' } } } }

phase('grill')
const gr = await agent(`การ์ด ${card}: grill เอกสาร brief/requirements เทียบโค้ดและเอกสารจริง ด้วย skill grill ขั้น 1 (ไม่มีคนตอบ):
อ่าน brief · spec · docs/glossary.md · docs/decisions/ · docs/stack-decisions.md · โค้ดที่เกี่ยว แล้วหา ข้อที่ขาด · ข้อที่ขัดกัน · คำที่ใช้ไม่ตรงกัน · ข้อสมมติที่ไม่มีที่มา
ตอบได้จาก repo = ตอบเองพร้อมที่มา (ไฟล์:บรรทัด) ใส่ answered และแก้ศัพท์/ADR/เอกสารทันที (updated) · ข้อที่ต้องให้คนตัดสินและมีผลต่อแบบ = blocking พร้อมตัวเลือกและคำแนะนำ
risk = ระดับ R จาก docs/gates/${card}.jsonl · ไม่ commit · ${RULES}`, { phase: 'grill', agentType: 'solution-architect', schema: GRILL })
if (!gr) throw new Error('grill ไม่สำเร็จ')
if (gr.problem) return { card, status: 'stopped', ask: gr.problem }
log(`grill: ตอบจาก repo ${gr.answered.length} ข้อ · ต้องให้คนตัดสิน ${gr.blocking.length} ข้อ`)
if (gr.blocking.length) return { card, status: 'needs-grill', answered: gr.answered, updated: gr.updated, questions: gr.blocking,
  next: 'session หลักไล่ถามทีละข้อด้วย skill grill (คำแนะนำมาด้วย) แก้เอกสาร แล้วรัน workflow นี้ใหม่' }

phase('เขียน spec')
const spec = await agent(`การ์ด ${card}: เขียน spec ด้วย skill spec จาก brief/requirements ที่ ACK แล้ว (oracle · รายการเทส · เคสผิดปกติ) · ยังไม่ ACK = problem
ข้อที่ brief ไม่ได้ตอบ = ใส่ questions พร้อมตัวเลือกและคำแนะนำ ห้ามเดา · ไม่ commit · ${RULES}`, { phase: 'เขียน spec', agentType: 'solution-architect', schema: SPEC })
if (!spec) throw new Error('เขียน spec ไม่สำเร็จ')
if (spec.problem) return { card, status: 'stopped', ask: spec.problem }

const LENSES = ['ข้อมูลพร้อมกันและลำดับเวลา (กดซ้ำ ชนกัน ทำซ้ำ ล้มกลางทาง)', 'สิทธิ์ ความปลอดภัย และข้อมูลส่วนบุคคล', 'ขอบเขต เคสผิดปกติ และเกณฑ์ผ่านที่วัดไม่ได้หรือขัดกันเอง']
const found = await parallel(LENSES.map((lens) => () => agent(`ค้าน spec ${spec.specPath} ของการ์ด ${card} จากมุม: ${lens}
หาเคสที่ทำให้ spec พังหรือกำกวม · ทุกข้ออ้างตำแหน่งใน spec หรือ brief · ไม่มีจริงก็ส่งรายการว่าง · อ่านอย่างเดียว`,
  { label: lens.split(' ')[0], phase: 'ค้าน', ...as('challenger', gr.risk), schema: ISSUES })))
const issues = found.filter(Boolean).flatMap((r) => r.issues)
log(`challenger พบ ${issues.length} ข้อ`)

phase('แก้และตรวจ')
const rev = issues.length ? await agent(`แก้ spec ${spec.specPath} ของการ์ด ${card} ตามข้อค้าน: ${JSON.stringify(issues)}
ข้อที่แก้ได้ภายใน brief ที่ตกลงแล้ว = แก้เลยและบันทึกในหัวข้อ "ข้อค้านที่แก้แล้ว" · ข้อที่ต้องเปลี่ยนขอบเขตหรือเลือกทางธุรกิจ = ใส่ questions พร้อมตัวเลือกและคำแนะนำ · ไม่ commit · ${RULES}`,
  { phase: 'แก้และตรวจ', agentType: 'solution-architect', schema: REVISED }) : { applied: [], questions: [] }
const chk = await agent(`ตรวจ spec ${spec.specPath} ของการ์ด ${card} เทียบ brief: เกณฑ์ผ่านทุกข้อมีเทสรองรับ · ไม่มีของเกิน brief · ไม่มีข้อขัดกัน · อ่านอย่างเดียว`,
  { phase: 'แก้และตรวจ', ...as('lead-reviewer', gr.risk), schema: CHECK })
return { card, grill: { answered: gr.answered.length, updated: gr.updated }, spec: spec.specPath, issues: issues.length, applied: rev?.applied ?? [], review: chk,
  questions: [...spec.questions, ...(rev?.questions ?? [])], next: 'Owner-reviewer อ่าน spec แล้วตอบคำถาม + ACK scope (GATE-SPEC) · แล้วรัน /design-panel' }
