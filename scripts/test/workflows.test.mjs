// workflows.test.mjs — ตรวจ .claude/workflows/*.js โดยไม่เรียก agent จริง: รูปแบบที่ Claude Code ต้องการ + ทางเดินของ gates/build ด้วย agent ปลอม
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../.claude/workflows');
const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.js'));
const src = (f) => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n');
const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
const HOOKS = ['agent', 'parallel', 'pipeline', 'phase', 'log', 'args', 'budget', 'workflow'];

function metaOf(s) {
  const lit = s.slice('export const meta = '.length, s.indexOf('\n}\n') + 2);
  assert.doesNotMatch(lit, /\$\{|\.\.\.|\w\(/, 'meta ต้องเป็นค่าคงที่ล้วน');
  return Function(`return (${lit})`)();
}

test('workflow ทุกตัวอยู่ในรูปที่ Claude Code โหลดได้ และไม่มีของที่ทำให้ resume พัง', () => {
  assert.ok(files.length >= 6);
  for (const f of files) {
    const s = src(f);
    assert.ok(s.startsWith('export const meta = {'), `${f}: meta ต้องเป็นบรรทัดแรก`);
    const meta = metaOf(s);
    assert.equal(meta.name, f.replace(/\.js$/, ''), `${f}: name ต้องตรงชื่อไฟล์`);
    assert.ok(meta.description && meta.whenToUse, `${f}: ต้องมี description และ whenToUse`);
    const used = new Set([...s.matchAll(/phase(?:\(|: )'([^']+)'/g)].map((m) => m[1]));
    assert.deepEqual([...used].sort(), meta.phases.map((p) => p.title).sort(), `${f}: phase ที่ใช้ต้องตรง meta.phases`);
    assert.doesNotMatch(s, /Date\.now|Math\.random|new Date\(\)|\bimport\(|\brequire\(/, `${f}: ห้ามใช้ของที่ไม่คงที่ หรือ import`);
    assert.match(s, /ห้าม push/, `${f}: ต้องส่งกติกาห้าม push ให้ agent`);
    new AsyncFunction(...HOOKS, s.replace('export const meta', 'const meta')); // parse ได้ (มี top-level return)
  }
});

const agentTypes = new Set(fs.readdirSync(path.join(DIR, '../agents')).map((f) => f.replace(/\.md$/, '')));
test('agentType ที่อ้างมีไฟล์บทบาทจริง และ skill ที่อ้างมีอยู่', () => {
  const skills = new Set(fs.readdirSync(path.join(DIR, '../skills')));
  for (const f of files) {
    const s = src(f);
    for (const [, t] of s.matchAll(/agentType: '([^']+)'/g)) assert.ok(agentTypes.has(t), `${f}: ไม่มี agent ${t}`);
    for (const [, t] of s.matchAll(/(?:VERIFY|SEC|PRIVACY|DEPS|REGRESSION|REVIEW|UI|PERF|A11Y|OBS): '([a-z-]+)'/g)) assert.ok(agentTypes.has(t) || skills.has(t), `${f}: ไม่มี ${t}`);
    for (const [, k] of s.matchAll(/skill ([a-z][a-z-]+)/g)) assert.ok(skills.has(k), `${f}: ไม่มี skill ${k}`);
  }
});

// --- รัน script ด้วย agent ปลอม: respond(prompt, opts, calls) คืนผลตาม phase/label
async function run(file, args, respond, sub = async () => ({ status: 'pass' })) {
  const calls = [];
  const agent = async (prompt, opts = {}) => { calls.push({ prompt, ...opts }); return respond(prompt, opts, calls); };
  const parallel = async (ts) => Promise.all(ts.map((t) => t().catch(() => null)));
  const pipeline = async (items, ...stages) => Promise.all(items.map(async (it, i) => {
    let v = it;
    try { for (const st of stages) v = await st(v, it, i); return v; } catch { return null; }
  }));
  const subs = [];
  const workflow = async (name, a) => { subs.push([name, a]); return sub(name, a); };
  const body = src(file).replace('export const meta', 'const meta');
  const out = await new AsyncFunction(...HOOKS, body)(agent, parallel, pipeline, () => {}, () => {}, args, { total: null }, workflow);
  return { out, calls, subs };
}

const scope = (o = {}) => ({ sha: 'a'.repeat(40), lane: 'feature', risk: 'R2', gates: ['VERIFY', 'SEC', 'REGRESSION', 'REVIEW'], maxRounds: 3, clean: true, ...o });
const pass = { result: 'pass', evidence: 'npm test → 12 passed', fixes: [], mutations: '6/6' };
function gatesAgent({ s = scope(), gate = () => pass, missed = () => false, stop = () => false } = {}) {
  let round = 0;
  return (prompt, o) => {
    if (o.phase === 'อ่านการ์ด') return s;
    if (o.phase === 'ตรวจด่าน') { const g = o.label.split(' ')[0]; return gate(g, Number(o.label.split('รอบ ')[1])); }
    if (o.phase === 'ค้านผลผ่าน') return { missed: missed(o.label.replace('ค้าน ', '')), evidence: 'src/a.ts:3@abc', fixes: ['ปิดช่อง'] };
    if (o.phase === 'บันทึก' && o.label.startsWith('บันทึก')) { round += 1; return { recorded: 4, stop: stop(round), output: 'OK' }; }
    if (o.phase === 'บันทึก') return 'PASS check uat';
    if (o.phase === 'แก้') return { sha: 'b'.repeat(40), done: ['แก้แล้ว'], outOfScope: [] };
    throw new Error(`ไม่คาด ${o.phase}`);
  };
}

test('gates: ไม่ผ่านรอบแรก → implementer แก้ → ตรวจทุกด่านใหม่ที่ sha ใหม่ → ผ่าน · บันทึกทุกรอบ', async () => {
  const { out, calls } = await run('gates.js', 'C-0001', gatesAgent({ gate: (g, r) => (g === 'VERIFY' && r === 1 ? { result: 'fail', evidence: 'mutation 3/6', fixes: ['เพิ่มเทสเคสจองซ้อน'] } : pass) }));
  assert.equal(out.status, 'pass');
  assert.equal(out.history.length, 2);
  assert.equal(calls.filter((c) => c.phase === 'แก้').length, 1);
  assert.match(calls.find((c) => c.phase === 'แก้').prompt, /\[VERIFY\] เพิ่มเทสเคสจองซ้อน/);
  assert.equal(calls.filter((c) => c.label?.startsWith('บันทึกรอบ')).length, 2, 'บันทึกผลไม่ผ่านด้วย ไม่ใช่แค่รอบสุดท้าย');
  assert.ok(calls.filter((c) => c.phase === 'ตรวจด่าน' && c.label.endsWith('รอบ 2')).length === 4, 'รอบ 2 ตรวจครบทุกด่าน');
  assert.ok(calls.find((c) => c.label === 'บันทึกรอบ 2').prompt.includes('b'.repeat(40)));
  assert.deepEqual(calls.find((c) => c.label === 'VERIFY · รอบ 1').isolation, 'worktree');
});

test('gates: ครบรอบแล้วยังไม่ผ่าน → หยุดถาม ไม่แก้ต่อ', async () => {
  const { out, calls } = await run('gates.js', { card: 'C-0001' }, gatesAgent({ s: scope({ maxRounds: 1 }), gate: (g) => (g === 'REVIEW' ? { result: 'fail', evidence: 'x', fixes: ['y'] } : pass) }));
  assert.equal(out.status, 'stopped');
  assert.match(out.ask, /ครบ 1 รอบ/);
  assert.equal(calls.filter((c) => c.phase === 'แก้').length, 0);
});

test('gates: SEC ผ่านแบบมีเงื่อนไขไม่ได้ · challenger หาสิ่งที่พลาดได้ = ไม่ผ่าน · R1 ไม่มีขั้นค้าน', async () => {
  const cond = { result: 'conditional', evidence: 'x', fixes: [], owner: 'dev', due: '2026-12-31' };
  const a = await run('gates.js', 'C-0001', gatesAgent({ s: scope({ maxRounds: 1 }), gate: (g) => (g === 'SEC' ? cond : pass) }));
  assert.equal(a.out.final.SEC.result, 'fail');
  const b = await run('gates.js', 'C-0001', gatesAgent({ s: scope({ maxRounds: 1 }), missed: (g) => g === 'REGRESSION' }));
  assert.equal(b.out.final.REGRESSION.result, 'fail');
  assert.match(b.out.final.REGRESSION.evidence, /^challenger:/);
  const c = await run('gates.js', 'C-0001', gatesAgent({ s: scope({ risk: 'R1' }) }));
  assert.equal(c.calls.filter((x) => x.phase === 'ค้านผลผ่าน').length, 0);
  assert.equal(c.out.status, 'pass');
});

test('gates: โค้ดยังไม่ commit / gate.mjs สั่งหยุด (เกินงบ) / การ์ดผิดรูป → หยุด', async () => {
  assert.equal((await run('gates.js', 'C-0001', gatesAgent({ s: scope({ clean: false }) }))).out.status, 'stopped');
  const over = await run('gates.js', 'C-0001', gatesAgent({ gate: () => ({ result: 'fail', evidence: 'x', fixes: ['y'] }), stop: () => true }));
  assert.equal(over.out.status, 'stopped');
  assert.equal(over.calls.filter((c) => c.phase === 'แก้').length, 0);
  await assert.rejects(run('gates.js', 'C-0001; rm -rf /', gatesAgent()), /ใช้: \/gates/);
});

test('build: เขียนทีละข้อ แล้วต่อ /gates · นอกขอบเขต = หยุดก่อนด่าน', async () => {
  const items = [{ id: 'S1', title: 'จอง', acceptance: 'Given…' }, { id: 'S2', title: 'ยกเลิก', acceptance: 'Given…' }];
  const step = (oos = []) => ({ sha: 'c'.repeat(40), red: '1 failed', green: '13 passed', outOfScope: oos });
  const ok = await run('build.js', 'C-0001', (p, o) => (o.phase === 'แตกงาน' ? { ready: true, items } : step()));
  assert.deepEqual(ok.subs, [['gates', 'C-0001']]);
  assert.equal(ok.out.done.length, 2);
  const stop = await run('build.js', 'C-0001', (p, o) => (o.phase === 'แตกงาน' ? { ready: true, items } : step(['ต้องเพิ่มหน้าใหม่'])));
  assert.equal(stop.out.status, 'stopped');
  assert.equal(stop.subs.length, 0);
  assert.equal(stop.calls.filter((c) => c.phase === 'เขียน').length, 1);
});

test('agent ทุกตัวมี model และ effort ที่ใช้ได้ · workflow ส่ง model/effort ที่ใช้ได้เท่านั้น', () => {
  for (const t of agentTypes) {
    const head = fs.readFileSync(path.join(DIR, '../agents', `${t}.md`), 'utf8').split('\n---')[0];
    assert.match(head, /^model: (opus|sonnet|haiku)$/m, `${t}: model`);
    assert.match(head, /^effort: (low|medium|high)$/m, `${t}: effort`);
  }
  for (const f of files) {
    for (const [, m] of src(f).matchAll(/model: '([^']+)'/g)) assert.ok(['opus', 'sonnet', 'haiku'].includes(m), `${f}: model ${m}`);
    for (const [, e] of src(f).matchAll(/effort: '([^']+)'/g)) assert.ok(['low', 'medium', 'high', 'xhigh', 'max'].includes(e), `${f}: effort ${e}`);
  }
});

test('gates: R3 ยก implementer/test-engineer เป็น opus และ challenger/lead-reviewer คิดลึก · R2 ใช้ค่าในไฟล์ agent', async () => {
  for (const risk of ['R2', 'R3']) {
    const { calls } = await run('gates.js', 'C-0001', gatesAgent({ s: scope({ risk }), gate: (g, r) => (g === 'VERIFY' && r === 1 ? { result: 'fail', evidence: 'mutation 3/6', fixes: ['เพิ่มเทส'] } : pass) }));
    const by = (t) => calls.filter((c) => c.agentType === t);
    const hi = risk === 'R3';
    assert.equal(by('implementer')[0].model, hi ? 'opus' : undefined);
    assert.equal(by('test-engineer')[0].model, hi ? 'opus' : undefined);
    assert.equal(by('lead-reviewer')[0].effort, hi ? 'high' : undefined);
    assert.equal(by('security-engineer')[0].model, undefined, 'security-engineer เป็น opus อยู่แล้วในไฟล์ agent');
    assert.ok(calls.filter((c) => !c.agentType).every((c) => c.model === 'haiku' && c.effort === 'low'), 'งานบันทึก/อ่านการ์ดใช้ตัวเล็ก');
  }
});

for (const f of ['spec-challenge.js', 'design-panel.js']) {
  test(`${f}: grill ก่อน · มีข้อที่คนต้องตัดสิน = หยุดก่อนเขียน (ไม่เปลือง agent ตัวอื่น) · ไม่มี = ทำต่อ`, async () => {
    const q = { q: 'ยกเลิกการจองได้ถึงเมื่อไหร่', why: 'กำหนดสถานะและเทส', options: ['ก่อนเริ่ม 1 ชม.', 'ก่อนเริ่มเท่านั้น'], recommend: 'ก่อนเริ่ม 1 ชม. เพราะ…' };
    const stopAt = await run(f, 'C-0001', (p, o) => { if (o.phase === 'grill') return { risk: 'R2', blocking: [q], answered: [], updated: [] }; throw new Error(`ไม่ควรถึง ${o.phase}`); });
    assert.equal(stopAt.out.status, 'needs-grill');
    assert.equal(stopAt.calls.length, 1);
    assert.match(stopAt.out.next, /skill grill/);
    const go = await run(f, 'C-0001', (p, o) => {
      if (o.phase === 'grill') return { risk: 'R3', blocking: [], answered: [{ q: 'ใช้ DB อะไร', a: 'SQLite', source: 'docs/stack-decisions.md:4' }], updated: ['docs/glossary.md'] };
      if (o.agentType === 'challenger') return { issues: [], score: 7, breaks: [] };
      if (o.agentType === 'lead-reviewer') return { ok: true, gaps: [] };
      if (o.phase === 'threat model') return { threats: [] };
      if (o.phase === 'เขียน spec') return { specPath: 'docs/specs/0001.md', questions: [] };
      if (o.phase === 'เสนอแบบ') return { name: o.label, summary: 's', tradeoffs: 't', reversible: 'easy', risks: [] };
      return { adr: 'docs/decisions/0002.md', brief: 'b', chosen: 'x', questions: [] };
    });
    assert.notEqual(go.out.status, 'needs-grill');
    assert.ok(go.calls.filter((c) => c.agentType === 'challenger').every((c) => c.effort === 'high'), 'R3 → challenger คิดลึก');
  });
}

test('design-panel: R2/R3 ให้ security-engineer ทำ threat model STRIDE ก่อนเขียน ADR · R1 ข้าม', async () => {
  const threat = { stride: 'E', threat: 'ผู้ใช้ทั่วไปเรียก API ของแอดมิน', where: 'API → สิทธิ์', mitigation: 'ตรวจ role ฝั่ง server ทุก route', severity: 'High' };
  for (const risk of ['R1', 'R2']) {
    const { out, calls } = await run('design-panel.js', 'C-0001', (p, o) => {
      if (o.phase === 'grill') return { risk, blocking: [], answered: [], updated: [] };
      if (o.phase === 'เสนอแบบ') return { name: o.label, summary: 's', tradeoffs: 't', reversible: 'easy', risks: [] };
      if (o.phase === 'ให้คะแนน') return { score: 7, breaks: [] };
      if (o.phase === 'threat model') return { threats: [threat] };
      return { adr: 'docs/decisions/0002.md', brief: 'b', chosen: 'x', questions: [] };
    });
    const tm = calls.filter((c) => c.phase === 'threat model');
    const adr = calls.find((c) => c.phase === 'เขียน ADR');
    if (risk === 'R1') { assert.equal(tm.length, 0); assert.deepEqual(out.threats, []); assert.doesNotMatch(adr.prompt, /STRIDE/); continue; }
    assert.equal(tm.length, 1);
    assert.equal(tm[0].agentType, 'security-engineer');
    assert.match(tm[0].prompt, /STRIDE/);
    assert.ok(adr.prompt.includes('Threat model (STRIDE)'));
    assert.ok(adr.prompt.includes(threat.mitigation), 'ADR ได้วิธีรับมือไปใส่แบบ');
    assert.deepEqual(out.threats, [threat]);
  }
});
