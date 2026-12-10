export const meta = {
  name: 'release-pack',
  description: 'ขั้น 7–8 หลัง UAT ผ่าน: เขียนใบขอ deploy + runbook, release notes และคู่มือพร้อมกัน ซ้อมใบจากมุม Ops และผู้อนุมัติ แก้แล้วส่งให้คนอนุมัติ · ไม่ deploy เอง',
  whenToUse: 'หลัง UAT ผ่านและตรวจรับแล้ว · /release-pack C-0001',
  phases: [
    { title: 'เขียน', detail: 'ใบขอ deploy · release notes · คู่มือ' },
    { title: 'ซ้อม', detail: 'runbook-rehearsal + approval-rehearsal' },
    { title: 'แก้และ commit' },
  ],
}
// docs/workflows.md · skill deploy-request · release-notes · user-manual · ขึ้นระบบจริง = Ops ผ่าน GitHub Actions → deploy

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้าม deploy หรือแตะ UAT/prod · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน · hook ปฏิเสธ = หยุดแล้วรายงาน'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /release-pack <การ์ด> เช่น /release-pack C-0001')

// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const DOC = { type: 'object', required: ['files', 'skipped'], properties: { risk: { type: 'string', enum: ['R1', 'R2', 'R3'] }, files: { type: 'array', items: { type: 'string' } }, skipped: { type: 'string' }, problem: { type: 'string' } } }
const ISSUES = { type: 'object', required: ['issues'], properties: { issues: { type: 'array', items: { type: 'string' } } } }
const DONE = { type: 'object', required: ['sha', 'docsBuild', 'questions'], properties: { sha: { type: 'string' }, docsBuild: { type: 'string' }, questions: { type: 'array', items: { type: 'string' } } } }

phase('เขียน')
// คนละไฟล์กัน จึงเขียนพร้อมกันได้ · ยังไม่ commit (commit ครั้งเดียวตอนจบ กัน git ชนกัน)
const [dep, notes, manual] = await parallel([
  () => agent(`การ์ด ${card}: ตรวจว่า UAT ผ่านแล้ว (gate.mjs check ${card} --stage deploy ยกเว้นคำอนุมัติ deploy ที่ยังไม่มี) risk = ระดับ R จาก docs/gates/${card}.jsonl · แล้วเขียนใบขอ deploy + runbook ทีละบรรทัด + แผนถอย ด้วย skill deploy-request
ยังไม่ผ่าน UAT = problem · ไม่ commit · ${RULES}`, { label: 'ใบขอ deploy', phase: 'เขียน', agentType: 'uat-release', schema: DOC }),
  () => agent(`การ์ด ${card}: เขียน release notes + เพิ่ม CHANGELOG ด้วย skill release-notes · ไม่ commit · ${RULES}`, { label: 'release notes', phase: 'เขียน', agentType: 'tech-writer', schema: DOC }),
  () => agent(`การ์ด ${card}: อัปคู่มือผู้ใช้ใน site/ ด้วย skill user-manual ถ้าผู้ใช้เห็นความต่าง · ไม่เห็น = files ว่าง + skipped บอกเหตุผล · ไม่ commit · ${RULES}`, { label: 'คู่มือ', phase: 'เขียน', agentType: 'tech-writer', schema: DOC }),
])
if (!dep || dep.problem) return { card, status: 'stopped', ask: dep?.problem ?? 'เขียนใบขอ deploy ไม่สำเร็จ' }

phase('ซ้อม')
const [ops, appr] = await parallel([
  () => agent(`ซ้อม runbook ของการ์ด ${card} (${dep.files.join(', ')}) บนกระดาษในฐานะ Ops: ทำตามได้ทันทีไหม ผลที่ควรเห็นชัดไหม จุดหยุดและแผนถอยครบไหม · อ่านอย่างเดียว`, { label: 'ซ้อม runbook', phase: 'ซ้อม', ...as('runbook-rehearsal', dep.risk), schema: ISSUES }),
  () => agent(`ถามแทนผู้อนุมัติ deploy ของการ์ด ${card} (${dep.files.join(', ')}): คำถามที่ผู้อนุมัติจะถามแต่ใบยังไม่ตอบ · อ่านอย่างเดียว`, { label: 'ซ้อมผู้อนุมัติ', phase: 'ซ้อม', ...as('approval-rehearsal', dep.risk), schema: ISSUES }),
])
const issues = [...(ops?.issues ?? []), ...(appr?.issues ?? [])]

phase('แก้และ commit')
const done = await agent(`การ์ด ${card}: แก้ใบขอ deploy (${dep.files.join(', ')}) ตามข้อที่ซ้อมเจอ: ${JSON.stringify(issues)}
ข้อที่ต้องให้คนตัดสิน (ช่วงเวลา ผู้รับแจ้ง ความเสี่ยงที่ยอมรับ) = ใส่ questions · รัน npm run docs:build (docsBuild = บรรทัดผล)
แล้ว commit ไฟล์ทั้งหมดของรอบนี้ (${[...dep.files, ...(notes?.files ?? []), ...(manual?.files ?? [])].join(', ')}) แบบ Conventional Commits ให้ hook ผ่าน · ${RULES}`,
  { phase: 'แก้และ commit', agentType: 'uat-release', schema: DONE })
return { card, status: done ? 'ready-for-approval' : 'stopped', deploy: dep.files, notes, manual, rehearsal: issues, ...done,
  next: 'Ops + ผู้อนุมัติตามระดับ R อ่านใบแล้วอนุมัติบนการ์ด · Ops ขึ้นระบบที่ GitHub → Actions → deploy' }
