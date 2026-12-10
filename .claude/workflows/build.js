export const meta = {
  name: 'build',
  description: 'ขั้น 4→5 หลัง "go": แตกเกณฑ์ผ่านเป็นงานย่อย เขียนเทสก่อนโค้ดทีละข้อ แล้วรัน /gates ต่อจนผ่านหรือต้องถามคน',
  whenToUse: 'หลังได้ "go" (หรือ ACK ตามระดับ R) · /build C-0001',
  phases: [
    { title: 'แตกงาน', detail: 'เกณฑ์ผ่านใน spec → งานย่อยเรียงลำดับ' },
    { title: 'เขียน', detail: 'RED → GREEN → commit ทีละข้อ คนเขียนคนเดียว' },
  ],
}
// docs/workflows.md · ใช้ skill tdd · ด่านต่อด้วย workflow gates

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้าม deploy หรือแตะ UAT/prod · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน · hook หรือสคริปต์ปฏิเสธ = หยุดแล้วรายงาน ไม่หาทางอ้อม'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /build <การ์ด> เช่น /build C-0001')

// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const PLAN = { type: 'object', required: ['ready', 'items'], properties: {
  ready: { type: 'boolean' }, problem: { type: 'string' }, risk: { type: 'string', enum: ['R1', 'R2', 'R3'] },
  items: { type: 'array', maxItems: 30, items: { type: 'object', required: ['id', 'title', 'acceptance'], properties: { id: { type: 'string' }, title: { type: 'string' }, acceptance: { type: 'string' } } } } } }
const STEP = { type: 'object', required: ['sha', 'red', 'green', 'outOfScope'], properties: {
  sha: { type: 'string' }, red: { type: 'string' }, green: { type: 'string' }, outOfScope: { type: 'array', items: { type: 'string' } } } }

phase('แตกงาน')
const plan = await agent(`การ์ด ${card}: ตรวจว่าเริ่มเขียนได้ (docs/gates/${card}.jsonl มี open แล้ว และมีคำอนุมัติก่อนเขียนครบตามระดับ R ใน docs/workflow.md "จุดอนุมัติตามระดับ R") แล้วอ่าน spec/brief ของการ์ด
risk = ระดับ R จาก docs/gates/${card}.jsonl · แตกเกณฑ์ผ่านเป็นงานย่อยที่เขียนเทสได้ทีละข้อ เรียงตามที่ต้องทำก่อน (ไม่เกิน 30 ข้อ) · ไม่พร้อม = ready false + problem · อ่านอย่างเดียว`, { phase: 'แตกงาน', agentType: 'solution-architect', schema: PLAN })
if (!plan) throw new Error('แตกงานไม่สำเร็จ')
if (!plan.ready) return { card, status: 'stopped', ask: plan.problem ?? 'ยังเริ่มเขียนไม่ได้' }

phase('เขียน')
const done = []
for (const it of plan.items) { // ทีละข้อ: งานย่อยของการ์ดเดียวกันมักแตะไฟล์เดียวกัน คนเขียนจึงมีได้ทีละคน
  const r = await agent(`การ์ด ${card} งานย่อย ${it.id}: ${it.title}
เกณฑ์ผ่าน: ${it.acceptance}
ทำตาม skill tdd: เขียนเทสก่อนและเก็บผลที่ไม่ผ่าน (red = คำสั่ง + บรรทัดผล) → เขียนโค้ดให้ผ่าน (green) → รันชุดเทสเต็ม → commit แบบ Conventional Commits ให้ hook ผ่าน
เรื่องที่อยู่ใน spec/แบบ/stack ที่ตกลงแล้ว ตัดสินเอง (docs/workflow.md) · ต้องออกนอกขอบเขตหรือขัดกับที่ตกลง = ไม่ทำ ใส่ใน outOfScope · ${RULES}`,
    { label: `${it.id} ${it.title}`.slice(0, 60), phase: 'เขียน', ...as('implementer', plan.risk), schema: STEP })
  if (!r) return { card, status: 'stopped', done, ask: `งานย่อย ${it.id} ไม่ส่งผล · ดู log แล้วรัน /build ใหม่ (ข้อที่เสร็จแล้วจะไม่ทำซ้ำ)` }
  done.push({ id: it.id, sha: r.sha, red: r.red, green: r.green })
  if (r.outOfScope.length) return { card, status: 'stopped', done, ask: `ต้องตัดสินเรื่องนอกขอบเขต: ${r.outOfScope.join(' · ')}` }
}

log(`เขียนครบ ${done.length} ข้อ · ต่อด้วยด่าน`)
const gates = await workflow('gates', card)
return { card, status: gates?.status ?? 'stopped', done, gates }
