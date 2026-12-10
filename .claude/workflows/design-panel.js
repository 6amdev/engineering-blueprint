export const meta = {
  name: 'design-panel',
  description: 'ขั้น 3: ออกแบบ 3 แนวแยกกัน challenger ให้คะแนนแต่ละแนว แล้วเขียน ADR + design brief จากแนวที่ดีที่สุด · จบที่ขอ "go"',
  whenToUse: 'หลัง ACK spec · /design-panel C-0001',
  phases: [
    { title: 'grill', detail: 'เจาะ spec เทียบโค้ด stack และ ADR' },
    { title: 'เสนอแบบ', detail: '3 แนว ไม่เห็นงานกัน' },
    { title: 'ให้คะแนน', detail: 'challenger หาจุดพังของแต่ละแนว' },
    { title: 'threat model', detail: 'R2/R3: security-engineer ไล่ STRIDE ของแนวที่ชนะ' },
    { title: 'เขียน ADR' },
  ],
}
// docs/workflows.md · skill design (มีหน้าจอ: skill ui-design แยก เพราะต้องให้คนเลือกภาพ)

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน · hook ปฏิเสธ = หยุดแล้วรายงาน'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /design-panel <การ์ด> เช่น /design-panel C-0001')

const OPTION = { type: 'object', required: ['name', 'summary', 'tradeoffs', 'reversible', 'risks'], properties: {
  name: { type: 'string' }, summary: { type: 'string' }, tradeoffs: { type: 'string' }, cost: { type: 'string' },
  reversible: { type: 'string', enum: ['easy', 'hard'] }, risks: { type: 'array', items: { type: 'string' } } } }
const SCORE = { type: 'object', required: ['score', 'breaks'], properties: { score: { type: 'integer', minimum: 1, maximum: 10 }, breaks: { type: 'array', items: { type: 'string' } } } }
const THREATS = { type: 'object', required: ['threats'], properties: { threats: { type: 'array', items: { type: 'object', required: ['stride', 'threat', 'where', 'mitigation', 'severity'], properties: {
  stride: { type: 'string', enum: ['S', 'T', 'R', 'I', 'D', 'E'] }, threat: { type: 'string' }, where: { type: 'string' }, mitigation: { type: 'string' },
  severity: { type: 'string', enum: ['Low', 'Medium', 'High', 'Critical'] } } } } } }
const ADR = { type: 'object', required: ['adr', 'brief', 'chosen', 'questions'], properties: { adr: { type: 'string' }, brief: { type: 'string' }, chosen: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } } } }

// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const GRILL = { type: 'object', required: ['risk', 'blocking', 'answered', 'updated'], properties: {
  risk: { type: 'string', enum: ['R1', 'R2', 'R3'] }, problem: { type: 'string' },
  blocking: { type: 'array', items: { type: 'object', required: ['q', 'why', 'options', 'recommend'], properties: { q: { type: 'string' }, why: { type: 'string' }, options: { type: 'array', items: { type: 'string' } }, recommend: { type: 'string' } } } },
  answered: { type: 'array', items: { type: 'object', required: ['q', 'a', 'source'], properties: { q: { type: 'string' }, a: { type: 'string' }, source: { type: 'string' } } } },
  updated: { type: 'array', items: { type: 'string' } } } }
phase('grill')
const gr = await agent(`การ์ด ${card}: grill เอกสาร spec ที่ ACK แล้ว เทียบโค้ดและเอกสารจริง ด้วย skill grill ขั้น 1 (ไม่มีคนตอบ):
อ่าน brief · spec · docs/glossary.md · docs/decisions/ · docs/stack-decisions.md · โค้ดที่เกี่ยว แล้วหา ข้อที่ขาด · ข้อที่ขัดกัน · คำที่ใช้ไม่ตรงกัน · ข้อสมมติที่ไม่มีที่มา
ตอบได้จาก repo = ตอบเองพร้อมที่มา (ไฟล์:บรรทัด) ใส่ answered และแก้ศัพท์/ADR/เอกสารทันที (updated) · ข้อที่ต้องให้คนตัดสินและมีผลต่อแบบ = blocking พร้อมตัวเลือกและคำแนะนำ
risk = ระดับ R จาก docs/gates/${card}.jsonl · ไม่ commit · ${RULES}`, { phase: 'grill', agentType: 'solution-architect', schema: GRILL })
if (!gr) throw new Error('grill ไม่สำเร็จ')
if (gr.problem) return { card, status: 'stopped', ask: gr.problem }
log(`grill: ตอบจาก repo ${gr.answered.length} ข้อ · ต้องให้คนตัดสิน ${gr.blocking.length} ข้อ`)
if (gr.blocking.length) return { card, status: 'needs-grill', answered: gr.answered, updated: gr.updated, questions: gr.blocking,
  next: 'session หลักไล่ถามทีละข้อด้วย skill grill (คำแนะนำมาด้วย) แก้เอกสาร แล้วรัน workflow นี้ใหม่' }

const ANGLES = ['เรียบง่ายที่สุดที่ผ่านเกณฑ์ทุกข้อ', 'เสี่ยงต่ำที่สุดและถอยกลับง่ายที่สุด', 'รองรับการโตตาม NFR ใน brief โดยไม่เกินขอบเขต']
const scored = await pipeline(ANGLES,
  (angle) => agent(`การ์ด ${card}: เสนอแบบ 1 แนวจาก spec ที่ ACK แล้ว โดยเน้น "${angle}" · อยู่ใน docs/stack-decisions.md ที่ตกลงแล้ว · ส่งเป็นข้อมูล ห้ามเขียนไฟล์`,
    { label: angle.slice(0, 30), phase: 'เสนอแบบ', agentType: 'solution-architect', schema: OPTION }),
  (opt) => agent(`ให้คะแนนแบบ "${opt.name}" ของการ์ด ${card}: ${JSON.stringify(opt)}
เทียบ spec และ brief: หาเคสที่ทำให้แบบนี้พัง (breaks) แล้วให้คะแนน 1–10 · อ่านอย่างเดียว`,
    { label: `ค้าน ${opt.name}`.slice(0, 40), phase: 'ให้คะแนน', ...as('challenger', gr.risk), schema: SCORE }).then((sc) => ({ ...opt, ...sc })))
const options = scored.filter(Boolean).sort((a, b) => b.score - a.score)
if (!options.length) throw new Error('ไม่มีแบบที่เสนอสำเร็จ')
log(options.map((o) => `${o.name}: ${o.score}/10`).join(' · '))

// threat model ตอนออกแบบ (NIST SSDF PW.1.1) · R1 ข้าม · ข้อ High/Critical ต้องมีวิธีรับมือในแบบก่อน "go"
let threats = []
if (gr.risk !== 'R1') {
  phase('threat model')
  const tm = await agent(`การ์ด ${card}: ทำ threat model แบบ STRIDE ของแบบ "${options[0].name}": ${JSON.stringify(options[0])}
อ่าน spec · brief · โค้ดที่เกี่ยว แล้วไล่ทุก trust boundary และเส้นทางข้อมูล (Spoofing · Tampering · Repudiation · Information disclosure · Denial of service · Elevation of privilege)
ต่อข้อ: ภัย · เกิดที่ไหน · วิธีรับมือในแบบ · ความรุนแรง · ไม่มีภัยในหมวดไหนไม่ต้องใส่ · อ่านอย่างเดียว · ${RULES}`,
    { phase: 'threat model', ...as('security-engineer', gr.risk), schema: THREATS })
  if (!tm) throw new Error('threat model ไม่สำเร็จ')
  threats = tm.threats
  log(`threat model: ${threats.length} ข้อ · High ขึ้นไป ${threats.filter((t) => ['High', 'Critical'].includes(t.severity)).length}`)
}

phase('เขียน ADR')
const adr = await agent(`การ์ด ${card}: เขียน ADR + design brief 5–8 บรรทัด ด้วย skill design
แบบที่ได้คะแนนสูงสุดเป็นหลัก หยิบข้อดีของแนวอื่นมาเสริมได้ถ้าไม่ขัดกัน · ใส่ทางเลือกที่ไม่เลือกพร้อมเหตุผล และจุดพังที่ challenger เจอพร้อมวิธีรับมือ:
${JSON.stringify(options)}
${threats.length ? `threat model (ใส่ในหัวข้อ "Threat model (STRIDE)" ของ design brief ทุกข้อ · High/Critical ต้องมีวิธีรับมือในแบบ): ${JSON.stringify(threats)}` : ''}
เรื่องที่ต้องให้คนเลือก (ราคา ย้อนกลับยาก เปลี่ยนขอบเขต) = ใส่ questions · ไม่ commit · ${RULES}`,
  { phase: 'เขียน ADR', agentType: 'solution-architect', schema: ADR })
return { card, options: options.map(({ name, score, reversible }) => ({ name, score, reversible })), threats, ...adr,
  next: 'Owner-reviewer อ่าน design brief แล้วตอบ "go" (GATE-DESIGN) · แล้วรัน /build' }
