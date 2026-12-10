#!/usr/bin/env node
// repo-check.mjs — ตรวจว่าตั้งค่าแยกหน้าที่ไว้บน GitHub จริง ไม่ใช่แค่เขียนในเอกสาร (ISO 27001 5.3/8.32 · docs/git.md §6)
//   node scripts/repo-check.mjs [branch]      อ่านอย่างเดียวผ่าน gh api · ไม่ผ่าน = exit 1 พร้อมรายการที่ขาด
// deploy.yml รันก่อนขึ้น prod · ทีมคนเดียวตั้ง repo variable SOLO_TEAM=true เพื่อข้าม (บันทึก Owner รับความเสี่ยงบนการ์ดแทน)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ENV = 'prod';
const CHECK = 'check'; // ชื่อ job ใน .github/workflows/ci.yml ที่ต้องผ่านก่อน merge

/** @returns {string[]} สิ่งที่ยังไม่ได้ตั้ง (ว่าง = ผ่าน) · rules = ruleset ที่มีผลกับ branch · classic = branch protection แบบเก่า (null ถ้าอ่านไม่ได้) */
export function evaluate({ rules = [], classic = null, env = null, codeowners = null }) {
  const p = [];
  const rule = (t) => rules.find((r) => r.type === t)?.parameters ?? (rules.some((r) => r.type === t) ? {} : null);
  const pr = rule('pull_request');
  const old = classic?.required_pull_request_reviews;
  if (!((pr?.required_approving_review_count ?? 0) >= 1 || (old?.required_approving_review_count ?? 0) >= 1))
    p.push('main ต้องเข้าผ่าน PR ที่มีคนอนุมัติอย่างน้อย 1 คน (ผู้เขียนอนุมัติ PR ตัวเองไม่ได้)');
  if (!(pr?.require_code_owner_review || old?.require_code_owner_reviews)) p.push('ติ๊ก "Require review from Code Owners"');
  if (!(pr?.dismiss_stale_reviews_on_push || old?.dismiss_stale_reviews)) p.push('ติ๊ก "Dismiss stale approvals" (push ใหม่ = อนุมัติใหม่)');
  const checks = [...(rule('required_status_checks')?.required_status_checks ?? []).map((c) => c.context),
    ...(classic?.required_status_checks?.contexts ?? []), ...(classic?.required_status_checks?.checks ?? []).map((c) => c.context)];
  if (!checks.includes(CHECK)) p.push(`status check "${CHECK}" (CI) ต้องผ่านก่อน merge`);
  if (!rule('non_fast_forward') && classic?.allow_force_pushes?.enabled !== false) p.push('ห้าม force push เข้า main');
  if (!env) p.push(`ยังไม่มี environment "${ENV}" (Settings → Environments)`);
  else {
    const rev = (env.protection_rules ?? []).find((r) => r.type === 'required_reviewers');
    if (!rev?.reviewers?.length) p.push(`environment ${ENV} ต้องมี Required reviewers (Ops + Owner-reviewer)`);
    else if (!rev.prevent_self_review) p.push(`environment ${ENV} ติ๊ก "Prevent self-review" (คนกด deploy อนุมัติตัวเองไม่ได้)`);
    if (!env.deployment_branch_policy) p.push(`environment ${ENV} จำกัดให้ขึ้นจาก tag v* เท่านั้น (Deployment branches and tags)`);
  }
  if (codeowners == null) p.push('ไม่มี .github/CODEOWNERS (คัดจาก templates/CODEOWNERS)');
  else if (/@ORG\//.test(codeowners)) p.push('.github/CODEOWNERS ยังเป็นค่าตัวอย่าง @ORG/… · ใส่ทีมหรือ username จริง');
  return p;
}

function main() {
  const branch = process.argv[2] || 'main';
  const gh = (path) => { try { return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })); } catch { return null; } };
  const repo = process.env.GITHUB_REPOSITORY
    || execFileSync('gh', ['repo', 'view', '--json', 'nameWithOwner', '-q', '.nameWithOwner'], { encoding: 'utf8' }).trim();
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return null; } };
  const problems = evaluate({
    rules: gh(`repos/${repo}/rules/branches/${branch}`) ?? [],
    classic: gh(`repos/${repo}/branches/${branch}/protection`), // ต้องเป็น admin ถึงอ่านได้ · อ่านไม่ได้ = ใช้ ruleset อย่างเดียว
    env: gh(`repos/${repo}/environments/${ENV}`),
    codeowners: read('.github/CODEOWNERS'),
  });
  if (problems.length) { console.error(`FAIL repo-check ${repo}@${branch}\n- ${problems.join('\n- ')}`); process.exit(1); }
  console.log(`OK repo-check ${repo}@${branch}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
