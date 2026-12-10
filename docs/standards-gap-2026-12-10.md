# เทียบ workflow กับมาตรฐานที่องค์กรใช้ (2026-12-10)

> เทียบกับ ISO/IEC/IEEE 12207 · NIST SSDF SP 800-218 · OWASP SAMM · ITIL 4 · Scrum · DORA · ISO/IEC 25010 · SLSA · ห่วงโซ่ DEV → SIT → UAT → PROD
> ผลจาก agent อ่านเอกสารและสคริปต์ใน repo นี้ · ข้อที่แก้แล้วขีดทิ้ง · #1–4 แก้แล้ว 2026-12-10 (owner เลือกชุด "ต้องมี")

## ทำได้ดีแล้ว
ขั้น 0–9 พร้อม DoR/DoD · 5 lane · อนุมัติตามระดับ R (`docs/workflow.md`) · ด่านมีเจ้าของ เกณฑ์ หลักฐาน และห้ามผ่านแบบมีเงื่อนไขที่ VERIFY/SEC/PRIVACY (`docs/gates.md`) · บันทึกด่านต่อท้ายได้อย่างเดียว บังคับด้วย hook และ CI `audit` · traceability story → AC → spec → test → release · trunk-based + Conventional Commits + SemVer · 25010 NFR · ASVS ตามระดับ · WCAG 2.2 · PDPA · SLO/error budget · SEV · postmortem · restore drill · expand/contract · feature flag · DORA · prod ต้องกดเองและมีผู้อนุมัติใน GitHub environment

## ช่องว่าง (เรียงตามความสำคัญ)
| # | ช่องว่าง | มาตรฐาน | แก้ที่ | แรง | ระดับ |
|---|---|---|---|---|---|
| 1 | ~~CI ไม่มี SAST · SCA · SBOM (GATE-DEPS ยังพึ่ง `npm audit` มือ)~~ ✅ | SSDF PW.7/PW.8 · PS.3.2 · RV.1 | `templates/github-ci.yml`: `npm audit --audit-level=high` · CodeQL หรือ Semgrep · CycloneDX SBOM ตอน tag · หลักฐาน SEC/DEPS = ลิงก์ CI | S–M | ต้องมี |
| 2 | ~~deploy build ใหม่ (ขัด "build ครั้งเดียว") · prod ขึ้นจาก ref ไหนก็ได้ · ไม่มี digest/provenance~~ ✅ | 12-Factor V · SSDF PS.2/PS.3 · SLSA | CI build ตอน tag `v*` + sha256 + attestation · deploy ดึง artifact เดิม · prod เฉพาะ tag บน `main` · ใบขอ deploy มี digest | M | ต้องมี |
| 3 | ~~threat model มีแค่ขั้น 5 · ขั้นออกแบบไม่มี · `/design-panel` ไม่มี security~~ ✅ | SSDF PW.1.1 · SAMM Threat Assessment | `templates/design-brief.md` หัวข้อ STRIDE (R2/R3) · skill `design` · security-engineer ใน `design-panel.js` · เกณฑ์ GATE-DESIGN | S–M | ต้องมี |
| 4 | ~~แยกหน้าที่ยังไม่บังคับ: branch protection เป็นแค่โน้ต · ไม่มี CODEOWNERS · ตัวตนผู้อนุมัติตรวจไม่ได้~~ ✅ | ISO 27001 5.3/8.32 · ITIL change authority | `templates/CODEOWNERS` · `scripts/repo-check.mjs` ตรวจ branch protection ผ่าน `gh api` · R3 ต้องมี PR approval จากคนที่ไม่ใช่ผู้เขียน | M | ต้องมี |
| 5 | ไม่มี SIT/pre-prod · UAT คิวเดียว | ห่วงโซ่ environment · 12207 | เป้า `sit`/`staging` (ไม่บังคับ) ใน `deploy.md` · `github-deploy.yml` · ขั้นใน `gate.mjs` | M | ควรมี |
| 6 | ไม่มีประเภท change (standard/normal/emergency) · freeze · PIR | ITIL 4 change enablement | `workflow.md`: R1+ADR = standard · R2/R3 = normal · hotfix = emergency · ช่อง freeze ใน `deploy.md` · PIR ในใบขอ deploy | S | ควรมี |
| 7 | ไม่มี hypercare / ส่งมอบให้ Ops รับ · เฝ้าแค่ ≤ 24 ชม. | ITIL early life support | ช่วง hypercare + SLA บั๊ก + Ops ลงชื่อรับ · R2/R3 ปิดการ์ดหลังจบช่วงนี้ (DoD) | S | ควรมี |
| 8 | ด่าน NFR ไม่มี resilience/failover · restore ภายใน RTO ก่อนขึ้น · DAST | 25010 reliability · OWASP WSTG | GATE-REL (เงื่อนไข) · ZAP baseline บน UAT สำหรับ R2/R3 ใต้ GATE-SEC | M | ควรมี |
| 9 | ไม่มี problem management (known error · แนวโน้มข้ามเหตุ) | ITIL 4 problem management | `docs/problems/` + ตาราง known error · skill `retro` ทบทวนต้นเหตุที่ซ้ำ | S | ควรมี |
| 10 | ไม่มีการปลดระบบ | 12207 disposal | งาน `chore` แบบ retire + `templates/decommission.md` (ลบ/เก็บข้อมูล · DNS/cert · ถอนค่าลับ · backup · แจ้งผู้ใช้ · ADR) | S | ควรมี |
| 11 | ไม่มีช่องรับแจ้งช่องโหว่ · actions pin แค่ tag · ไม่มี Dependabot | SSDF RV.1–3 · PO.3 · OpenSSF Scorecard | `templates/SECURITY.md` · SLA ตาม CVSS ใน `operations.md` · `templates/dependabot.yml` · pin SHA | S | มีก็ดี |
| 12 | DORA นับมือ · ไม่มี sprint review/goal | DORA · Scrum Guide | `scripts/dora.mjs` อ่าน `docs/gates/*.jsonl` + tag · ขั้น review/demo + goal ใน skill `planning` | S–M | มีก็ดี |

## รันได้จริงไหม (ตรวจ agent กับ workflow)
- agent 12/16 ถูกเรียกจาก workflow · อีก 4 (intake-analyst · prod-reader · status-reporter · uat-release) ใช้ผ่าน skill เมื่อ session หลักเรียก
- แก้แล้ว 2026-12-10: `/release-pack` ใช้ uat-release เขียนใบขอ deploy · skill `intake` อ้าง intake-analyst · intake-analyst ขึ้นเป็น sonnet
- ขั้นที่ไม่มี workflow โดยตั้งใจ: 0 intake · 1 requirements · 6 UAT · 7 deploy (คนตัดสิน/คนกด) · 9 close ใช้ skill `handoff`
