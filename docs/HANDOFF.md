# HANDOFF — ▶ ตอนนี้

> จบงานเมื่อไรให้อัปเดตไฟล์นี้ · เขียนให้คนที่เพิ่งเปิด repo ทำต่อได้

## ▶ ตอนนี้ (2026-11-23 · blueprint 1.0.0 + Unreleased)
- **เสร็จ:** กติกา · workflow 10 ขั้น 5 ช่องทาง · ด่าน · agent 16 · skill 23 · แม่แบบ · บอร์ด `local` · hook สแกนค่าลับและรูปแบบ commit · `draft-check` · `new-project` · `upgrade-project` · `gate.mjs audit` · CI บน GitHub (Linux · ผ่าน 2026-11-23) · CI/CD พร้อมใช้ในโปรเจกต์ใหม่ (deploy workflow + `deploy.sh`) · workflow 6 ตัวของ Claude Code (`docs/workflows.md` · 2026-12-10) · ห้องทำงาน pixel 6 ห้อง + ป้ายงาน (`docs/office.md` · 2026-12-10) · grill บังคับงานซับซ้อน + model/effort รายบทบาท (`docs/agents.md` · 2026-12-10) · ช่องว่างมาตรฐาน "ต้องมี" 4 ข้อ: SAST/SCA/SBOM · build ครั้งเดียวตอน tag · threat model ตอนออกแบบ · CODEOWNERS + `repo-check.mjs` (2026-12-10) · web doc · README
- **ถัดไป:** (0) ช่องว่าง "ควรมี" 6 ข้อที่เหลือ (#5–10 ใน `docs/standards-gap-2026-12-10.md` · รอ owner สั่ง) (1) งานจริงเล็ก ๆ ชิ้นแรกที่มีผู้ใช้ (2) วัดต้นทุนแบบ session ใหม่ 1 การ์ด (3) ให้ `gate.mjs` ครอบบอร์ด Trello/GitHub
- **กติกา (owner, 2026-11-23):** ระบบให้ agent ตัดสินใจเองหลังตกลงกันชัดแล้ว เพื่อให้งานไหล (`docs/workflow.md` → จุดอนุมัติตามระดับ R)
- **รอ owner:**
  - ยืนยันค่าเริ่มต้น: WIP ≤ 2/คน · retro ทุก 5 การ์ด/2 สัปดาห์ · p95 ≤ 300 ms, LCP ≤ 2.5 s · coverage 80% ไฟล์ที่แตะ · PR ≤ 400 บรรทัด · ASVS L1 (R2) / L2 (R3) · บล็อก CVSS ≥ 7.0 · postmortem ภายใน 5 วันทำการ · `challenger` บังคับ R2/R3 · Ops อนุมัติการอ่านข้อมูลจริง
- **ยังไม่ได้ตรวจ:** hook ของห้องทำงานกับ Claude Code จริง (เอกสาร Claude Code ยืนยันว่ามี `agent_type` ใน payload ของ tool ที่รันใน subagent · ยังไม่ยืนยันว่า agent ที่ workflow สร้างส่ง hook ด้วย) · `effort:` ในไฟล์ agent และ `agentType` ใน workflow กับ Claude Code จริง · workflow ทั้ง 6 กับ Claude Code จริง (เทสใช้ agent ปลอม ตรวจแค่รูปแบบและทางเดิน) · `deploy.sh` กับ server จริง (เทสใช้ ssh/rsync ปลอมในเครื่อง) · deploy workflow บน GitHub จริง · `release.yml` + CodeQL job `sast` บน GitHub จริง (ตรวจได้หลัง push) · `repo-check.mjs` อ่าน ruleset ได้จริงแล้ว (repo นี้ FAIL ตามคาด: ไม่ได้ตั้ง) แต่ยังไม่เคยลองกับ repo ที่ตั้งครบ · ส่งขึ้น Trello / GitHub Issues จริง · ใช้กับระบบที่มีผู้ใช้จริง · ทุก lane × R ผ่านแค่การซ้อมโดย agent (คำอนุมัติจำลอง) ยังไม่เคยใช้กับคนจริง
- **license:** Apache-2.0 (owner เลือก 2026-11-22)
- **ใช้งานจริง:** ยังไม่มี
