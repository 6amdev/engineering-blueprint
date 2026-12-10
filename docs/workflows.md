# Workflows: งานช่วงยาวที่ไม่ต้องรอคน (Claude Code)

> ใช้ได้เมื่อใช้ Claude Code ที่เปิด [dynamic workflows](https://code.claude.com/docs/en/workflows) · เครื่องมืออื่นใช้ skill ตามเดิม ได้ผลเท่ากันแต่ช้ากว่า
> ไฟล์: `.claude/workflows/*.js` · เทส: `npm run workflow:test`

## ทำไมต้องมี
skill คือคู่มือที่ session หลักเดินทีละขั้น ส่วน workflow คือสคริปต์ที่สั่ง agent หลายตัวพร้อมกันตามลำดับที่เขียนไว้ เหมาะกับช่วงที่**ตกลงแล้ว**และไม่ต้องรอคน
(กติกา "ตกลงแล้ว agent ตัดสินใจเอง" ใน [`workflow.md`](workflow.md)): ทำงานไหลจนจบช่วง แล้วหยุดที่จุดอนุมัติพร้อมคำถามที่ตอบได้ในรอบเดียว

workflow ไม่หยุดถามกลางทาง จึง**แบ่ง 1 workflow ต่อ 1 ช่วงระหว่างจุดอนุมัติ** · คำอนุมัติทุกคำยังเป็นของคน (`gate.mjs approve` ไม่มีใน workflow)

## 6 ตัวตามขั้นงาน
```
intake (skill · ต้องคุย) ─ACK─▶ /spec-challenge ─ACK scope─▶ /design-panel ─"go"─▶ /build ─▶ (/gates อยู่ในตัว)
   ─ตรวจรับ─▶ UAT (skill uat) ─ผ่าน─▶ /release-pack ─อนุมัติ deploy─▶ Ops กด Actions → deploy
bug / hotfix: intake ─▶ /fix-bug ─▶ (/gates อยู่ในตัว) ─ตรวจรับ─▶ …
```

| คำสั่ง | ขั้น | ทำอะไร (agent พร้อมกัน) | จบที่ |
|---|---|---|---|
| `/spec-challenge C-0001` | 2 | **grill brief เทียบโค้ดและเอกสาร (มีข้อที่คนต้องตัดสิน = หยุดถามก่อน)** → solution-architect เขียน spec → challenger 3 มุม (ข้อมูลพร้อมกัน · สิทธิ์และความปลอดภัย · ขอบเขตและเกณฑ์) ค้านพร้อมกัน → แก้ → lead-reviewer ตรวจกับ brief | คำถาม + ขอ ACK scope |
| `/design-panel C-0001` | 3 | **grill spec เทียบโค้ด stack และ ADR** → architect 3 ตัวเสนอแบบคนละแนว (เรียบง่าย · เสี่ยงต่ำ · รองรับโต) → challenger ให้คะแนนแต่ละแนว → R2/R3: security-engineer ทำ threat model STRIDE ของแนวที่ชนะ → ADR + design brief จากแนวที่ดีที่สุด | ขอ "go" |
| `/build C-0001` | 4→5 | แตกเกณฑ์ผ่านเป็นงานย่อย → implementer เขียนเทสก่อนโค้ดทีละข้อ (คนเขียนคนเดียว ไฟล์ไม่ชน) → `/gates` | ผลด่าน |
| `/fix-bug C-0002` | bug/hotfix | เทสที่จำลองอาการ (RED) → root-cause-analyst 2 ตัวหาต้นเหตุแยกกัน → แก้น้อยที่สุด → `/gates` | ผลด่าน |
| `/gates C-0001` | 5 | เจ้าของด่านทุกด่านตรวจพร้อมกัน → R2/R3: challenger ค้านทุกผลผ่าน → บันทึกด้วย `gate.mjs add` **ทุกรอบ** → ไม่ผ่าน = implementer แก้ → ตรวจทุกด่านใหม่ที่ sha ใหม่ | ผ่านครบ หรือครบรอบ |
| `/release-pack C-0001` | 7–8 | ใบขอ deploy + runbook · release notes · คู่มือ เขียนพร้อมกัน → ซ้อมจากมุม Ops และผู้อนุมัติ → แก้ → `docs:build` → commit | ส่งให้ Ops และผู้อนุมัติ |

ไม่มี workflow: intake · requirements · ui-design (ต้องคุยหรือให้คนเลือกภาพ) · UAT (ต้องมีหน้าจริงและคนรับ) · deploy (Ops กดเอง)

## model และ effort
ใช้ค่าในไฟล์ agent (ตารางใน `docs/agents.md`) · การ์ด R3 ยกบทบาทที่พลาดแล้วแพงขึ้นเอง (`UP` ในแต่ละไฟล์: implementer · test-engineer · regression-tester · root-cause-analyst · ตัวซ้อม → opus · challenger · lead-reviewer → คิดลึก) · ขั้นจด/อ่านไฟล์ใช้ haiku

## หยุดและส่งกลับเป็นคำถามเมื่อ
- grill เจอข้อที่คนต้องตัดสิน (`status: needs-grill`) → session หลักไล่ถามทีละข้อด้วย skill `grill` แล้วรันใหม่
- ยังไม่มีคำอนุมัติก่อนเขียนตามระดับ R · โค้ดยังไม่ commit (ด่านตรวจที่ sha)
- งานต้องออกนอกขอบเขตหรือขัดกับที่ตกลง (`outOfScope`)
- ครบจำนวนรอบ (`--max-rounds` ตอน `gate.mjs open`) หรือ `gate.mjs` จบด้วย exit 3 (เกินงบ)
- ทำซ้ำบั๊กไม่ได้ · hook หรือสคริปต์ปฏิเสธ (ไม่หาทางอ้อม)

ทุกตัวคืนค่าเป็น `{ status, ask, next, … }` · `status: 'stopped'` = อ่าน `ask` แล้วตอบ จากนั้นรันคำสั่งเดิมใหม่ได้ (ช่วงที่เสร็จแล้วไม่ทำซ้ำเมื่อ resume ใน session เดิม)

## กติกาที่ฝังในทุกตัว
- ห้าม push · deploy · แตะ UAT/prod · ลบข้อมูล · `--no-verify` · บันทึกคำอนุมัติแทนคน
- agent ที่ทำงานพร้อมกันไม่ commit · คนเขียนโค้ดมีได้ทีละคน · GATE-VERIFY ลองบั๊กใน worktree แยก ไม่ชนกับด่านอื่น
- ด่านไม่ลด: ผลไม่ผ่านถูกบันทึกด้วย ไม่ใช่แค่ผลสุดท้าย (จำนวนรอบและงบนับจริง) · ด่านที่ห้ามผ่านแบบมีเงื่อนไข (VERIFY · SEC · PRIVACY) ถูกนับเป็นไม่ผ่าน
- model ของแต่ละ agent มาจากไฟล์บทบาทใน `.claude/agents/`

## ใช้ครั้งแรก
1. Claude Code: Pro เปิด "Dynamic workflows" ใน `/config` (แผนอื่นเปิดอยู่แล้ว) · ดูรายการด้วย `/workflows`
2. ครั้งแรกที่รันจะมีหน้าต่างขออนุญาต: อ่านสคริปต์ได้ด้วย "View raw script"
3. ลองกับการ์ดเล็กก่อน (R1) เพื่อดูต้นทุน · workflow ใช้ token มากกว่าทำทีละขั้น แลกกับเวลาที่สั้นลงและการตรวจหลายมุม · บันทึกต้นทุนด้วย `gate.mjs cost` ตามเดิม

## แก้ workflow
แก้ไฟล์ `.js` แล้วรัน `npm run workflow:test` · กติกาสคริปต์: `meta` ต้องเป็นค่าคงที่และเป็นบรรทัดแรก · ห้ามใช้ `Date.now()` `Math.random()` `import()` · ชื่อ phase ต้องตรงกับ `meta.phases`
