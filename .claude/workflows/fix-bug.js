export const meta = {
  name: 'fix-bug',
  description: 'lane bug/hotfix: ทำซ้ำอาการเป็นเทสที่ไม่ผ่าน หาต้นเหตุสองทางแยกกัน แก้น้อยที่สุด แล้วรัน /gates ต่อ',
  whenToUse: 'การ์ด bug หรือ hotfix ที่ intake แล้ว · /fix-bug C-0002',
  phases: [
    { title: 'ทำซ้ำ', detail: 'เทส RED ที่จำลองอาการ' },
    { title: 'หาต้นเหตุ', detail: 'root-cause-analyst 2 ตัวไม่เห็นงานกัน' },
    { title: 'แก้', detail: 'แก้น้อยที่สุด → GREEN → commit' },
  ],
}
// docs/workflows.md · skill bugfix / hotfix · hotfix: deploy และคำอนุมัติยังเป็นของ Ops/Owner เสมอ

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้าม deploy หรือแตะ UAT/prod · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน · hook หรือสคริปต์ปฏิเสธ = หยุดแล้วรายงาน ไม่หาทางอ้อม'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /fix-bug <การ์ด> เช่น /fix-bug C-0002')

// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const REPRO = { type: 'object', required: ['reproduced', 'test', 'red'], properties: { reproduced: { type: 'boolean' }, risk: { type: 'string', enum: ['R1', 'R2', 'R3'] }, test: { type: 'string' }, red: { type: 'string' }, problem: { type: 'string' } } }
const CAUSE = { type: 'object', required: ['cause', 'where', 'evidence', 'confidence'], properties: {
  cause: { type: 'string' }, where: { type: 'string' }, evidence: { type: 'string' }, confidence: { type: 'string', enum: ['high', 'medium', 'low'] } } }
const FIX = { type: 'object', required: ['sha', 'green', 'outOfScope'], properties: { sha: { type: 'string' }, green: { type: 'string' }, chosenCause: { type: 'string' }, outOfScope: { type: 'array', items: { type: 'string' } } } }

phase('ทำซ้ำ')
const rep = await agent(`การ์ด ${card} (lane bug หรือ hotfix): อ่านใบแจ้งบั๊กในการ์ด เขียนเทสที่จำลองอาการให้ไม่ผ่าน (RED) ด้วย skill bugfix ขั้นทำซ้ำ
risk = ระดับ R ในการ์ด · ยังไม่แก้โค้ด · ทำซ้ำไม่ได้ = reproduced false + problem (ข้อมูลที่ขาด) · red = คำสั่ง + บรรทัดผล · ${RULES}`,
  { phase: 'ทำซ้ำ', agentType: 'implementer', schema: REPRO })
if (!rep) throw new Error('ทำซ้ำไม่สำเร็จ')
if (!rep.reproduced) return { card, status: 'stopped', ask: `ทำซ้ำอาการไม่ได้: ${rep.problem ?? ''} · ขอข้อมูลเพิ่ม` }

phase('หาต้นเหตุ')
const causes = (await parallel(['ไล่จากเทสที่ไม่ผ่านย้อนเข้าโค้ด', 'ไล่จากประวัติ git (สิ่งที่เปลี่ยนล่าสุดรอบจุดนั้น)'].map((how, i) => () =>
  agent(`การ์ด ${card}: หาต้นเหตุของเทส ${rep.test} ที่ไม่ผ่าน (${rep.red}) โดย${how} · ทุกข้ออ้างมีหลักฐาน file:line@sha หรือคำสั่ง + ผล · ห้ามแก้โค้ด`,
    { label: `ต้นเหตุ ${i + 1}`, phase: 'หาต้นเหตุ', ...as('root-cause-analyst', rep.risk), schema: CAUSE })))).filter(Boolean)
if (!causes.length) return { card, status: 'stopped', ask: 'หาต้นเหตุไม่ได้ · ดูการ์ดแล้วตัดสินทางต่อ' }

phase('แก้')
const fx = await agent(`การ์ด ${card}: แก้ต้นเหตุให้เทส ${rep.test} ผ่าน ด้วยการแก้น้อยที่สุด
ผลหาต้นเหตุสองทาง (ไม่เห็นงานกัน): ${JSON.stringify(causes)}
สองทางไม่ตรงกัน = ตรวจหลักฐานเองก่อนเลือก แล้วเขียนเหตุผลลงการ์ด · รันชุดเทสเต็ม · commit แบบ Conventional Commits ให้ hook ผ่าน
แก้แล้วพฤติกรรมเปลี่ยนจาก spec เดิม = ไม่แก้ ใส่ outOfScope (ต้องเป็น lane change) · ${RULES}`,
  { phase: 'แก้', ...as('implementer', rep.risk), schema: FIX })
if (!fx) return { card, status: 'stopped', ask: 'implementer ไม่ส่งผล · รัน /fix-bug ใหม่' }
if (fx.outOfScope.length) return { card, status: 'stopped', ask: `ต้องตัดสิน: ${fx.outOfScope.join(' · ')}` }

const gates = await workflow('gates', card)
return { card, status: gates?.status ?? 'stopped', red: rep, causes, fix: fx, gates }
