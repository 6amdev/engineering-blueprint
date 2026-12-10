# Changelog (blueprint)

## Unreleased
- **ปิดช่องว่าง "ต้องมี" 4 ข้อเทียบมาตรฐานองค์กร** (owner เลือก 2026-12-10 · `docs/standards-gap-2026-12-10.md`):
  - CI สแกนเอง: SCA `npm audit --omit=dev --audit-level=high` + SAST CodeQL (job `sast`) · หลักฐาน GATE-SEC/DEPS = ลิงก์ CI
  - build ครั้งเดียว: `templates/github-release.yml` → push tag `v*` บน main/hotfix ได้ไฟล์ + sha256 + SBOM (CycloneDX) + provenance · `deploy.yml` ดึงไฟล์ของ tag ตรวจแล้วขึ้น ไม่ build ใหม่ · prod ต้องมี tag
  - threat model STRIDE ตอนออกแบบ (R2/R3): `/design-panel` ให้ security-engineer ไล่ภัยของแนวที่ชนะ · หัวข้อใหม่ใน `templates/design-brief.md` · เกณฑ์ GATE-DESIGN
  - แยกหน้าที่บังคับได้: `templates/CODEOWNERS` · `scripts/repo-check.mjs` ตรวจ branch protection/ruleset + environment prod (ห้ามอนุมัติตัวเอง · tag เท่านั้น) · `deploy.yml` รันก่อน prod (ทีมคนเดียวตั้ง `SOLO_TEAM=true`)
- **grill บังคับกับงานซับซ้อน** (owner, 2026-12-10): `/spec-challenge` และ `/design-panel` เริ่มด้วย grill เอกสารเทียบโค้ด — ตอบเองจาก repo พร้อมที่มา · ข้อที่คนต้องตัดสิน = หยุดก่อนเขียน (`needs-grill`) · `gate.mjs` ไม่ให้ R2/R3 ผ่านถ้า brief ไม่มีบรรทัด `grill:`
- **model + effort รายบทบาท** (owner, 2026-12-10): ทุกไฟล์ agent มี `effort:` · ลด opus ที่ไม่จำเป็น (regression-tester · ตัวซ้อม → sonnet) · intake-analyst ขึ้นเป็น sonnet · R3 ยกขึ้นเองใน workflow · ขั้นจดผลใช้ haiku · ตาราง `docs/agents.md`
- `/release-pack` ใช้ uat-release เขียนใบขอ deploy (ตรงกับ `docs/gates.md`)
- ห้องทำงาน: แบ่ง 6 ห้องตามฝ่าย มีประตูและทางเดิน · ป้ายใต้โต๊ะบอกตำแหน่ง + งานที่ทำ
- **ห้องทำงาน pixel** (`npm run office` · `docs/office.md`): 17 โต๊ะตามบทบาท · ท่าทำงาน/อ่าน/รอคนตอบ/เสร็จ/ว่าง จากการ์ด + hook ของ Claude Code (เลือกเปิด · จดแค่ชื่อเครื่องมือและชื่อไฟล์) · แมวตามภาระงาน · ตัวอย่าง `/?demo` · เทส `npm run office:test`
- **workflow 6 ตัวสำหรับ Claude Code** (`.claude/workflows/`): `/spec-challenge` · `/design-panel` · `/build` · `/fix-bug` · `/gates` · `/release-pack` · 1 ตัวต่อ 1 ช่วงระหว่างจุดอนุมัติ · agent หลายตัวพร้อมกัน แล้วหยุดถามที่จุดอนุมัติถัดไป · `/gates` บันทึกผลทุกรอบด้วย `gate.mjs` และให้ challenger ค้านผลผ่านที่ R2/R3 · เทส `npm run workflow:test` (agent ปลอม) · `docs/workflows.md`
- **CI/CD พร้อมใช้ในทุกโปรเจกต์ใหม่:** `new-project` วาง `.github/workflows/ci.yml` (รัน lint · test · build ของโปรเจกต์ถ้ามี) · `.github/workflows/deploy.yml` (กดเอง · ตรวจด่านและคำอนุมัติด้วย `gate.mjs` · prod ผ่าน GitHub environment ที่ต้องมีคนอนุมัติ) · `scripts/deploy.sh` (ขึ้นแบบสลับ folder · เช็ค · ถอยเอง · rollback · มีเทส)
- เปิด CI บน repo นี้ (`.github/workflows/ci.yml` · รันบน Linux ผ่าน) · แม่แบบ CI ใช้ Node 24 และ actions v7
- กติกา: ตกลงแล้ว agent ตัดสินใจเอง — หลัง "go" เรื่องในสิ่งที่ตกลงแล้วไม่ต้องถามซ้ำ เขียนเหตุผลลงการ์ด ถามเฉพาะเรื่องที่ยังไม่ตกลง (owner, 2026-11-23) · `docs/workflow.md` · `AGENTS.md` · หัวข้อ "หยุดถาม" ของทุก skill
- `gate.mjs`: ไฟล์ที่ `git add -N` ไม่ทำให้เตือนผิดว่าโค้ดเปลี่ยน · โค้ดที่เป็น symlink ชี้ไปเอกสาร นับเนื้อหาปลายทาง · ไฟล์ที่ตั้ง assume-unchanged / skip-worktree นับเป็นโค้ดค้าง · hotfix เปิดแบบ `--no-prod` ไม่ได้
- ซ้อมครบทุก lane × R (bug · hotfix · chore · change · feature R1/R3) · แก้เอกสารที่ไม่ตรงกับสคริปต์ (เวลาบังคับคำอนุมัติ deploy · `R?` · bug/hotfix/chore ที่ R3 · chore ไม่มี skill เอง) · รายการ "ตรวจไม่ได้" ครบขึ้น

## 1.0.0 — 2026-11-22
- `scripts/upgrade-project.mjs`: ดึงเวอร์ชันใหม่เข้าโปรเจกต์เดิมแบบเทียบ 3 ทาง ไม่ทับสิ่งที่โปรเจกต์แก้ · เทส `npm run project:test`
- `gate.mjs audit <base>..<head>`: ให้ CI ตรวจทุก commit ซ้ำ จับ `--no-verify` และการแก้บันทึก · อยู่ใน `templates/github-ci.yml`
- แก้: โปรเจกต์ที่สร้างบน Windows ทำให้ hook ไม่มีสิทธิ์รันบน Linux/macOS (`upgrade-project` คืนสิทธิ์ให้โปรเจกต์เดิมด้วย)
- แก้จากการซ้อมทุก lane: แก้เมนูคู่มือหลังด่านแล้วด่านตกทั้งหมด · ข้อความ hook ชี้ผิดหน้า · เอกสารกับโค้ดไม่ตรง (ลด R · บั๊กลองของ hotfix · ผู้อนุมัติ deploy) · `draft-check` จับ "ถ้าไม่มีใครตอบ…ทำต่อ"
- แก้จากผู้ตรวจแยกที่ลองเจาะ `gate.mjs`: เลี่ยง hook ด้วย config ในเครื่อง / หัวการ์ดรูปแปลก / ลบการ์ด / ลด R สองขั้น / merge ทิ้งผลที่ไม่ผ่าน / บั๊กลองของรอบ `--from` / ด่านที่ไม่ผ่านแต่ไม่ได้เปิด / deploy ก่อนตรวจรับ ไม่ได้แล้ว · secret scan อ่านไฟล์ชื่อภาษาไทย · `raise` หลังมีผลด่านไม่ทำให้การ์ดปิดไม่ได้ · คำสั่งใหม่ `gate.mjs update`
- ทุกสคริปต์มี `--help` · ไฟล์ข้อความเป็น LF ทุกเครื่อง · เอาป้ายเวอร์ชันเก่าออกจากเอกสาร (เวอร์ชันจริงอยู่ `VERSION`)

## 0.5.1 — 2026-11-22 (บทเรียนจากการเดินครบรอบครั้งที่สอง)
- `gate.mjs`: เตือนเมื่อใช้งบ 80% · ด่านที่เคยไม่ผ่านแบบตรวจเต็ม บันทึกผลตรวจส่วนที่แก้ด้วย `--from` ได้
- `ui-design`: ต้องเขียนจุดอ่อนก่อนให้คะแนน
- `docs/agents.md`: งบและ session

## 0.5.0 — 2026-11-22
- `scripts/gate.mjs`: บันทึกผลด่าน คำอนุมัติ ต้นทุน เป็นไฟล์ต่อท้ายอย่างเดียว แล้วตรวจก่อนการ์ดขยับเป็น uat/deploy/release/close · hook `pre-commit` บังคับ (บอร์ด local)
- งบต่อการ์ด: เพดานเงินและจำนวนรอบแก้ เกิน = หยุดถาม Owner
- `docs/intake-map.md` + `docs/stack-decisions.md`: ถามครบตั้งแต่ธุรกิจ หน้าตา ถึง tech stack ทุกส่วนก่อนเริ่มงาน · ยังมีข้อไม่ตอบ = `gate.mjs` ไม่รับ "go"
- skill ใหม่ `grill` (ไล่ถามเอกสารทีละข้อ) · `ui-design` (ร่างให้เลือก · token · ให้คะแนน) · รวม 23 skill
- status การ์ดนอกรายการ hook ปฏิเสธ · เพิ่ม `rejected`
- เทสของ gate: `npm run gate:test`

## 0.4.0 — 2026-11-22 (บทเรียนจากการเดินครบรอบครั้งแรก)
- จุดอนุมัติตามระดับ R: R1 ตรวจรับครั้งเดียว · R2 "go" + ตรวจรับ · R3 แบบเต็ม · มอบอำนาจต่อการ์ดได้ · ด่านยังครบ
- อนุมัติในแชต (มือถือ) บันทึกบนการ์ดได้สำหรับ R1/R2
- `requirement-brief-lite.md` สำหรับงานเล็ก · DoR อยู่ที่เดียว · แม่แบบโพสต์เหลือรูปเดียว · ตัวเลขที่ agent เติมแยกเป็น "ข้อสมมติ"
- agent อ่านเฉพาะ brief + ไฟล์ที่จำเป็น · brief ต้องอ้างข้อ spec
- GATE-VERIFY R2/R3 ต้องใส่บั๊กลอง · กติกาตรวจซ้ำเมื่อ sha เปลี่ยน
- `scripts/cost-report.mjs` สรุป token และต้นทุน
- แก้: hook รับรหัสการ์ดตัวใหญ่ใน scope · `npm install` แล้วไฟล์ lock ไม่เปลี่ยน

## 0.3.0 — 2026-11-22 (เผยแพร่ครั้งแรก)
- "1 แผนก": agent 16 ตัวมีบทบาทตามแผนก (BA/PM · solution-architect · dev · QA · security · DevOps/SRE · tech writer · reviewer) + tools แบบสิทธิ์น้อยสุด
- ช่องทางงาน 5 แบบ: feature · change · bug · hotfix · chore · ระดับเสี่ยง R1–R3 · planning ก่อน · retro หลัง
- skill ใหม่: `planning` · `retro` · `bugfix` · `hotfix` · `change-request` (รวม 21) · skill เดิมทุกตัวมีเนื้อหาเต็ม
- ด่านแบบเปิดตามงาน: GATE-PERF · GATE-A11Y · GATE-PRIVACY · GATE-DEPS · GATE-OBS · `docs/gates.md` มีเกณฑ์ผ่านวัดได้
- เอกสารเต็ม: workflow · gates · standards · roles + RACI ตามขนาดทีม · deploy · UAT · operations · db-scripts · stack · posting · agents
- `docs/onboarding.md`: เริ่มใช้ในองค์กร 30 นาที · governance · ตาราง compliance · ความปลอดภัยของการใช้ AI agent
- แม่แบบ 19 ชิ้นพร้อมกรอก (ใหม่: change-request · bug-report · retro)
- บอร์ด `local` เป็นค่าเริ่มต้น: การ์ดเป็นไฟล์ `docs/cards/` ไม่ต้องใช้ Trello · `board.mjs new|post|read`
- README บอกว่าทำเพื่ออะไร ตัวอย่างงาน 1 ชิ้น และอะไรบังคับจริง/อะไรเป็นแนวทาง · `SECURITY.md` · `CONTRIBUTING.md`
- README แบบเห็นภาพ ไทย + อังกฤษ (`README.en.md`) · ภาพวาดจาก `scripts/readme-diagrams.mjs`
- license Apache-2.0 · โปรเจกต์ใหม่ได้ `LICENSE-blueprint`

## 0.2.0 — 2026-11-21
- `docs/git.md`: branch · Conventional Commits · PR + review · SemVer tag · hotfix · worktree · rollback · ค่าลับ · บอร์ด
- git hooks `.githooks/` (เปิดเองตอน `npm install`): `commit-msg` ตรวจรูป commit · `pre-commit` สแกนค่าลับ / IP / ไฟล์ต้องห้าม · `npm run secret-scan` ทั้ง repo
- `scripts/board.mjs`: บอร์ดเลือกได้ none · trello · github · dry-run ก่อน · ต้องผ่าน draft-check
- `scripts/draft-check.mjs`: ส่วน FAIL ใช้ได้แล้ว (ค่าลับ · IP · คำต้องห้าม · sha · ลายเซ็น · "ไม่ตอบ = …")
- CI ตัวอย่าง `templates/github-ci.yml` · new-project เปิด hook ให้โปรเจกต์ใหม่

## 0.1.0 — 2026-11-21
- โครงแรก: AGENTS.md · workflow + DoR/DoD · skill 16 ตัว (intake เต็ม) · แม่แบบ · web doc · memory ใน folder · new-project
