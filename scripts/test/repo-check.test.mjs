// repo-check.test.mjs — ตรวจตรรกะของ scripts/repo-check.mjs โดยไม่เรียก GitHub
import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../repo-check.mjs';

const RULES = [
  { type: 'pull_request', parameters: { required_approving_review_count: 1, require_code_owner_review: true, dismiss_stale_reviews_on_push: true } },
  { type: 'required_status_checks', parameters: { required_status_checks: [{ context: 'check' }] } },
  { type: 'non_fast_forward' },
];
const ENV = { protection_rules: [{ type: 'required_reviewers', prevent_self_review: true, reviewers: [{ type: 'Team' }] }], deployment_branch_policy: { custom_branch_policies: true } };
const OWNERS = '* @acme/dev-reviewers\n';

test('ตั้งครบด้วย ruleset = ผ่าน', () => assert.deepEqual(evaluate({ rules: RULES, env: ENV, codeowners: OWNERS }), []));

test('branch protection แบบเก่าก็นับ', () => {
  const classic = { required_pull_request_reviews: { required_approving_review_count: 2, require_code_owner_reviews: true, dismiss_stale_reviews: true },
    required_status_checks: { contexts: ['check'] }, allow_force_pushes: { enabled: false } };
  assert.deepEqual(evaluate({ classic, env: ENV, codeowners: OWNERS }), []);
});

test('repo เปล่า = ขาดทุกข้อ', () => {
  const p = evaluate({});
  for (const w of ['อนุมัติอย่างน้อย 1', 'Code Owners', 'Dismiss stale', '"check"', 'force push', 'environment "prod"', 'CODEOWNERS']) assert.ok(p.some((x) => x.includes(w)), w);
});

test('prod ต้องห้ามอนุมัติตัวเอง และจำกัด tag · CODEOWNERS ห้ามเป็นค่าตัวอย่าง', () => {
  const env = { protection_rules: [{ type: 'required_reviewers', prevent_self_review: false, reviewers: [{}] }], deployment_branch_policy: null };
  const p = evaluate({ rules: RULES, env, codeowners: '* @ORG/dev-reviewers\n' });
  assert.equal(p.length, 3);
  assert.ok(p[0].includes('Prevent self-review') && p[1].includes('tag') && p[2].includes('@ORG'));
});

test('ไม่มีคนอนุมัติ prod เลย', () => {
  const p = evaluate({ rules: RULES, env: { protection_rules: [], deployment_branch_policy: {} }, codeowners: OWNERS });
  assert.deepEqual(p, ['environment prod ต้องมี Required reviewers (Ops + Owner-reviewer)']);
});
