export const meta = {
  name: 'gates',
  description: 'ขั้น 5: ตรวจทุกด่านของการ์ดพร้อมกัน ค้านผลผ่าน แก้ตามผลไม่ผ่านจนผ่านหรือครบรอบ บันทึกทุกรอบด้วย gate.mjs',
  whenToUse: 'หลัง build commit แล้ว ก่อนขอตรวจรับ · /gates C-0001',
  phases: [
    { title: 'อ่านการ์ด', detail: 'sha · lane · R · ด่านที่เปิด · จำนวนรอบ' },
    { title: 'ตรวจด่าน', detail: 'เจ้าของด่านตรวจพร้อมกัน' },
    { title: 'ค้านผลผ่าน', detail: 'R2/R3: challenger หาสิ่งที่ด่านพลาด' },
    { title: 'บันทึก', detail: 'gate.mjs add ทุกรอบ' },
    { title: 'แก้', detail: 'implementer แก้ในขอบเขตที่ตกลง' },
  ],
}
// docs/workflows.md · ด่านและเกณฑ์: docs/gates.md · กติกาตกลงแล้วตัดสินเอง: docs/workflow.md
// workflow ไม่หยุดรอคน: ทุกเรื่องที่ต้องให้คนตัดสินจะหยุด workflow แล้วส่งกลับเป็นคำถาม

const RULES = 'กติกา (AGENTS.md): ห้าม push · ห้าม deploy หรือแตะ UAT/prod · ห้ามลบข้อมูล · ห้าม --no-verify หรือเลี่ยง hook · ห้ามบันทึกคำอนุมัติแทนคน (gate.mjs approve) · hook หรือสคริปต์ปฏิเสธ = หยุดแล้วรายงาน ไม่หาทางอ้อม · ไม่ได้ตรวจ = เขียนว่ายังไม่ได้ตรวจ'
const card = String((typeof args === 'string' ? args : args?.card) ?? '').trim()
if (!/^[A-Za-z][A-Za-z0-9]*-\d+$/.test(card)) throw new Error('ใช้: /gates <การ์ด> เช่น /gates C-0001')

const OWNER = { VERIFY: 'test-engineer', SEC: 'security-engineer', PRIVACY: 'security-engineer', DEPS: 'security-engineer', REGRESSION: 'regression-tester', REVIEW: 'lead-reviewer', UI: 'qa-engineer', PERF: 'qa-engineer', A11Y: 'qa-engineer', OBS: 'runbook-rehearsal' }
const SKILL = { SEC: 'security-review', PRIVACY: 'security-review', DEPS: 'security-review', REVIEW: 'code-review', UI: 'uat', A11Y: 'uat', PERF: 'uat' }
// R3: ยกบทบาทที่พลาดแล้วแพงขึ้นตัวแรง/คิดลึก · R1/R2 ใช้ค่าในไฟล์ agent (docs/agents.md "model และ effort")
const UP = { implementer: { model: 'opus' }, 'test-engineer': { model: 'opus' }, 'regression-tester': { model: 'opus' }, 'root-cause-analyst': { model: 'opus' },
  'runbook-rehearsal': { model: 'opus' }, 'approval-rehearsal': { model: 'opus' }, challenger: { effort: 'high' }, 'lead-reviewer': { effort: 'high' } }
const as = (role, risk) => ({ agentType: role, ...(risk === 'R3' ? UP[role] ?? {} : {}) })
const NO_CONDITIONAL = ['VERIFY', 'SEC', 'PRIVACY']

const SCOPE = { type: 'object', required: ['sha', 'lane', 'risk', 'gates', 'maxRounds', 'clean'], properties: {
  sha: { type: 'string' }, lane: { type: 'string' }, risk: { type: 'string', enum: ['R1', 'R2', 'R3'] },
  gates: { type: 'array', items: { type: 'string', enum: Object.keys(OWNER) } },
  maxRounds: { type: 'integer', minimum: 1 }, clean: { type: 'boolean' }, problem: { type: 'string' } } }
const RESULT = { type: 'object', required: ['result', 'evidence', 'fixes'], properties: {
  result: { type: 'string', enum: ['pass', 'fail', 'conditional'] }, evidence: { type: 'string' },
  fixes: { type: 'array', items: { type: 'string' } }, mutations: { type: 'string' },
  owner: { type: 'string' }, due: { type: 'string' }, note: { type: 'string' } } }
const DOUBT = { type: 'object', required: ['missed'], properties: { missed: { type: 'boolean' }, evidence: { type: 'string' }, fixes: { type: 'array', items: { type: 'string' } } } }
const RECORD = { type: 'object', required: ['recorded', 'stop', 'output'], properties: { recorded: { type: 'integer' }, stop: { type: 'boolean' }, output: { type: 'string' } } }
const FIX = { type: 'object', required: ['sha', 'done', 'outOfScope'], properties: { sha: { type: 'string' }, done: { type: 'array', items: { type: 'string' } }, outOfScope: { type: 'array', items: { type: 'string' } } } }

phase('อ่านการ์ด')
const s = await agent(`การ์ด ${card}: อ่าน docs/gates/${card}.jsonl (เหตุการณ์ open ล่าสุด: lane · risk · gates · max_rounds และ raise ที่ตามมา) และ docs/cards/${card}.md
ส่งกลับ: sha = git rev-parse HEAD · lane · risk ล่าสุด · gates = ด่านที่ต้องตรวจ: lane hotfix = VERIFY, REVIEW (+ SEC เมื่อ R3) · lane อื่น = VERIFY, SEC, REGRESSION, REVIEW · บวกด่านเงื่อนไขที่เปิดไว้ทั้งหมด
maxRounds = max_rounds (ไม่มี = 3) · clean = git status --porcelain ไม่มีไฟล์โค้ดที่ยังไม่ commit (เอกสารใน docs/ ไม่นับ) · มีปัญหาอ่านไม่ได้ ใส่ problem
อ่านอย่างเดียว ห้ามแก้ไฟล์`, { phase: 'อ่านการ์ด', schema: SCOPE, model: 'haiku', effort: 'low' })
if (!s) throw new Error('อ่านการ์ดไม่สำเร็จ')
if (s.problem) return { card, status: 'stopped', ask: s.problem }
if (!s.clean) return { card, status: 'stopped', ask: 'มีโค้ดที่ยังไม่ commit · ด่านตรวจที่ sha จึงต้อง commit ก่อนแล้วรัน /gates ใหม่' }

let sha = s.sha
const final = {}
const history = []
for (let round = 1; ; round += 1) {
  log(`รอบ ${round}/${s.maxRounds} ที่ ${sha.slice(0, 7)}`)
  const got = await parallel(s.gates.map((g) => () => agent(`ตรวจ GATE-${g} ของการ์ด ${card} ที่ sha ${sha} (lane ${s.lane} · ${s.risk}) ตามเกณฑ์ใน docs/gates.md${SKILL[g] ? ` และ skill ${SKILL[g]}` : ''}
อ่าน brief · spec · การ์ดเอง · หลักฐานทุกข้อ = file:line@sha หรือคำสั่ง + บรรทัดผล
${g === 'VERIFY' ? 'R2/R3: ลองใส่บั๊ก ≥ 5 แบบในโค้ดที่เปลี่ยน แล้วดูว่าเทสจับได้กี่แบบ ส่ง mutations เป็น "จับได้/ทั้งหมด" · ย้อนบั๊กลองคืนให้หมด ไม่เก็บการแก้ใด ๆ · เทสที่ขาดให้ใส่ใน fixes' : 'ห้ามแก้โค้ดหรือเทส'}
ห้าม commit · ห้ามรัน gate.mjs add (workflow บันทึกเอง) · ${NO_CONDITIONAL.includes(g) ? 'ด่านนี้ห้ามผ่านแบบมีเงื่อนไข' : 'conditional ต้องมี owner และ due'}
fixes = สิ่งที่ต้องแก้ให้ผ่าน เขียนให้คนแก้ทำตามได้ทันที · ${RULES}`,
    { label: `${g} · รอบ ${round}`, phase: 'ตรวจด่าน', ...as(OWNER[g], s.risk), schema: RESULT, ...(g === 'VERIFY' ? { isolation: 'worktree' } : {}) })))

  const round_ = {}
  s.gates.forEach((g, i) => {
    const r = got[i]
    if (!r) round_[g] = { result: 'unchecked', evidence: 'agent ไม่ส่งผล', fixes: [] }
    else if (r.result === 'conditional' && (NO_CONDITIONAL.includes(g) || !r.owner || !r.due)) round_[g] = { ...r, result: 'fail', fixes: [...r.fixes, 'ผ่านแบบมีเงื่อนไขไม่ได้ในด่านนี้ หรือขาด owner/due'] }
    else round_[g] = r
  })

  // ด่านไม่ลด: ระดับ R2/R3 ให้คนนอกค้านทุกผลผ่าน ถ้าหาสิ่งที่พลาดพร้อมหลักฐานได้ = ไม่ผ่าน
  if (s.risk !== 'R1') {
    const passed = s.gates.filter((g) => round_[g].result === 'pass')
    const doubts = await parallel(passed.map((g) => () => agent(`ด่าน GATE-${g} ของการ์ด ${card} ที่ sha ${sha} ให้ผลผ่าน หลักฐาน: ${round_[g].evidence}
หน้าที่: หาสิ่งที่ด่านนี้พลาดตามเกณฑ์ใน docs/gates.md · missed = true ได้เฉพาะเมื่อมีหลักฐานจริง (file:line@sha หรือคำสั่ง + ผล) · ไม่แน่ใจ = false · อ่านอย่างเดียว`,
      { label: `ค้าน ${g}`, phase: 'ค้านผลผ่าน', ...as('challenger', s.risk), schema: DOUBT })))
    passed.forEach((g, i) => {
      const d = doubts[i]
      if (d?.missed && d.evidence) round_[g] = { result: 'fail', evidence: `challenger: ${d.evidence}`, fixes: d.fixes ?? [] }
    })
  }

  const recordable = s.gates.filter((g) => round_[g].result !== 'unchecked')
  const rec = recordable.length ? await agent(`บันทึกผลด่านของการ์ด ${card} ที่ sha ${sha} ด้วย node scripts/gate.mjs add ทีละด่านตามลำดับ (ห้ามรันพร้อมกัน):
${recordable.map((g) => JSON.stringify({ gate: g, by: OWNER[g], ...round_[g], fixes: undefined })).join('\n')}
แต่ละบรรทัด: node scripts/gate.mjs add ${card} <gate> <result> --by <by> --evidence "<evidence>" --sha ${sha} [--mutations ..] [--owner .. --due ..] [--note ..]
stop = true เมื่อคำสั่งใดจบด้วย exit 3 (เกินงบหรือเกินรอบ) หรือ exit 1/2 · output = บรรทัดผลสุดท้ายของแต่ละคำสั่ง · ห้ามแก้ไฟล์ด่านเอง`,
    { label: `บันทึกรอบ ${round}`, phase: 'บันทึก', schema: RECORD, model: 'haiku', effort: 'low' }) : null
  Object.assign(final, round_)
  history.push({ round, sha, results: Object.fromEntries(s.gates.map((g) => [g, round_[g].result])) })
  if (rec?.stop) return { card, sha, status: 'stopped', history, final, ask: `gate.mjs หยุด: ${rec.output} · ขอคำตัดสินเรื่องงบหรือจำนวนรอบ` }

  const failing = s.gates.filter((g) => round_[g].result === 'fail' || round_[g].result === 'unchecked')
  if (!failing.length) break
  if (round >= s.maxRounds) return { card, sha, status: 'stopped', history, final, ask: `ครบ ${s.maxRounds} รอบแล้วยังไม่ผ่าน: ${failing.join(', ')} · เลือก: แก้ขอบเขต · เลื่อน · เพิ่มรอบ` }

  const fixes = failing.flatMap((g) => round_[g].fixes.map((f) => `[${g}] ${f}`))
  if (fixes.length) {
    const fx = await agent(`แก้การ์ด ${card} ตามผลด่านที่ไม่ผ่าน (sha ${sha}):
${fixes.join('\n')}
ทำตาม skill tdd: เทสที่จับปัญหาต้องไม่ผ่านก่อนแก้ (เก็บผล RED) แล้วแก้ให้ผ่าน · รันชุดเทสเต็ม · commit แบบ Conventional Commits ให้ hook ผ่าน
ข้อที่อยู่ใน brief/spec/แบบที่ตกลงแล้ว ตัดสินเองแล้วเขียนเหตุผลสั้น ๆ ลงการ์ด (docs/workflow.md) · ข้อที่ต้องออกนอกขอบเขตหรือขัดกับที่ตกลง = ไม่แก้ ใส่ใน outOfScope
ส่ง sha หลัง commit · ${RULES}`, { label: `แก้รอบ ${round}`, phase: 'แก้', ...as('implementer', s.risk), schema: FIX })
    if (!fx) return { card, sha, status: 'stopped', history, final, ask: 'implementer ไม่ส่งผล · ดูการ์ดแล้วสั่งรันใหม่' }
    if (fx.outOfScope.length) return { card, sha, status: 'stopped', history, final, ask: `ต้องตัดสินเรื่องนอกขอบเขต: ${fx.outOfScope.join(' · ')}` }
    sha = fx.sha // โค้ดเปลี่ยน = ตรวจทุกด่านใหม่ที่ sha นี้ (docs/gates.md)
  }
}

const check = await agent(`รัน node scripts/gate.mjs check ${card} --stage uat แล้วส่งบรรทัดผลทั้งหมดกลับเป็นข้อความ · ห้ามแก้ไฟล์`, { label: 'check uat', phase: 'บันทึก', model: 'haiku', effort: 'low' })
return { card, sha, status: 'pass', history, final, check, next: 'ขอตรวจรับผลด่าน (skill post) · คำอนุมัติเป็นของคน' }
