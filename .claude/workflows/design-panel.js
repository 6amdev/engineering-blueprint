export const meta = {
  name: 'design-panel',
  description: 'ขั้น 3: ออกแบบ 3 แนวแยกกัน challenger ให้คะแนนแต่ละแนว แล้วเขียน ADR + design brief จากแนวที่ดีที่สุด · จบที่ขอ "go"',
  whenToUse: 'หลัง ACK spec · /design-panel C-0001',
  phases: [
    { title: 'เสนอแบบ', detail: '3 แนว ไม่เห็นงานกัน' },
    { title: 'ให้คะแนน', detail: 'challenger หาจุดพังของแต่ละแนว' },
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
const ADR = { type: 'object', required: ['adr', 'brief', 'chosen', 'questions'], properties: { adr: { type: 'string' }, brief: { type: 'string' }, chosen: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } } } }

const ANGLES = ['เรียบง่ายที่สุดที่ผ่านเกณฑ์ทุกข้อ', 'เสี่ยงต่ำที่สุดและถอยกลับง่ายที่สุด', 'รองรับการโตตาม NFR ใน brief โดยไม่เกินขอบเขต']
const scored = await pipeline(ANGLES,
  (angle) => agent(`การ์ด ${card}: เสนอแบบ 1 แนวจาก spec ที่ ACK แล้ว โดยเน้น "${angle}" · อยู่ใน docs/stack-decisions.md ที่ตกลงแล้ว · ส่งเป็นข้อมูล ห้ามเขียนไฟล์`,
    { label: angle.slice(0, 30), phase: 'เสนอแบบ', agentType: 'solution-architect', schema: OPTION }),
  (opt) => agent(`ให้คะแนนแบบ "${opt.name}" ของการ์ด ${card}: ${JSON.stringify(opt)}
เทียบ spec และ brief: หาเคสที่ทำให้แบบนี้พัง (breaks) แล้วให้คะแนน 1–10 · อ่านอย่างเดียว`,
    { label: `ค้าน ${opt.name}`.slice(0, 40), phase: 'ให้คะแนน', agentType: 'challenger', schema: SCORE }).then((sc) => ({ ...opt, ...sc })))
const options = scored.filter(Boolean).sort((a, b) => b.score - a.score)
if (!options.length) throw new Error('ไม่มีแบบที่เสนอสำเร็จ')
log(options.map((o) => `${o.name}: ${o.score}/10`).join(' · '))

phase('เขียน ADR')
const adr = await agent(`การ์ด ${card}: เขียน ADR + design brief 5–8 บรรทัด ด้วย skill design
แบบที่ได้คะแนนสูงสุดเป็นหลัก หยิบข้อดีของแนวอื่นมาเสริมได้ถ้าไม่ขัดกัน · ใส่ทางเลือกที่ไม่เลือกพร้อมเหตุผล และจุดพังที่ challenger เจอพร้อมวิธีรับมือ:
${JSON.stringify(options)}
เรื่องที่ต้องให้คนเลือก (ราคา ย้อนกลับยาก เปลี่ยนขอบเขต) = ใส่ questions · ไม่ commit · ${RULES}`,
  { phase: 'เขียน ADR', agentType: 'solution-architect', schema: ADR })
return { card, options: options.map(({ name, score, reversible }) => ({ name, score, reversible })), ...adr,
  next: 'Owner-reviewer อ่าน design brief แล้วตอบ "go" (GATE-DESIGN) · แล้วรัน /build' }
