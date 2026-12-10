# engineering-blueprint

[ไทย](README.md) · **English**

**A starter repo that makes AI coding agents work like a small IT department instead of answering one prompt at a time.**
Clone it, run one command, and get a project folder with rules, a workflow, document templates and agent roles ready to use.

![One request goes through a virtual IT department and becomes a system with a manual](docs/images/hero.en.svg)

> Status: v1.0.0. The principles come from experience of working as a team. Two full cycles have been run on local trials ([results](#trial-run)); it has not been used on a system with real users. The files in `docs/`, the skills and the templates are written in Thai; agents can still read and follow them, and reply in your language.

**Contents:** [Why](#why) · [3 steps](#use-it-in-3-steps) · [How work flows](#how-one-piece-of-work-flows) · [What is asked](#what-is-asked-before-work-starts) · [How agents work together](#how-agents-work-together) · [Team principles](#team-principles) · [Worked example](#worked-example-meeting-room-booking) · [23 skills](#23-skills) · [6 workflows](#6-workflows-claude-code) · [16 agents](#16-agents) · [5 lanes](#five-lanes) · [Gates](#quality-gates) · [Trial run](#trial-run) · [Common commands](#common-commands)

## Why
AI writes code fast. Real work usually breaks on everything around the code:

| Problem | What this repo does |
|---|---|
| A one-line request makes the AI guess | Skill `intake` asks until both sides agree, before any work |
| A new chat forgets everything | State lives in `docs/HANDOFF.md`, memory in `memory/`, not in the chat |
| Code looks finished but has no tests | Tests are written from the spec first; a different agent checks |
| A token or password reaches git | A hook scans before every commit |
| No documents, nobody can take over | Templates from requirement to user manual |
| Nobody knows who approved what | People approve on the card, with role and date |

Four words to know:
- **Card**: one piece of work. It holds questions, answers, approvals and evidence (a file in the repo by default).
- **Skill**: a step-by-step way of working, like a procedure manual.
- **Agent**: a role that follows skills, such as designer, writer or checker.
- **Gate**: a check that must pass before moving on.

## Use it in 3 steps
You need Node.js 20+, git, and an AI coding agent that reads `AGENTS.md` (for example Claude Code or Codex).

**1. Create a project (once).** This repo is the template; real work happens in the new folder it creates.
```bash
git clone https://github.com/6amdev/engineering-blueprint.git
cd engineering-blueprint
node scripts/new-project.mjs ../my-project    # creates a new project (no push, no remote)
cd ../my-project
npm install                                   # turns on the git hooks
node scripts/board.mjs new C-0001 "First job" # first card, a file in docs/cards/
```
You get a folder with the rules, skills, agents, document templates, a hook that stops secrets leaking, and CI/CD.

**2. Talk to the agent in plain words.** Open the folder with your agent and say what you want, for example:
```text
You:   I want a meeting-room booking system. Start card C-0001 with the intake skill
Agent: Question 1/3: may two bookings overlap?
       a) No, refuse at once (recommended: stops two teams clashing)
       b) Yes, with an approver
You:   a
Agent: (asks until done, writes the brief and spec) Read it and reply ACK
You:   ACK
Agent: Recommended design … compared with … reply go to start building
You:   go
Agent: (writes tests first → code → a separate set of agents checks 4 things)
       All gates pass, with evidence. Accept?
```
- After "go" the agent decides by itself inside what was agreed and writes its reasons on the card. It comes back only for what was not agreed, is over budget, or is always asked (push · deleting data · live systems).
- Other kinds of work take one sentence, e.g. `Saving hangs the page, use the bugfix skill` ([common commands](#common-commands)).
- To stop for the day type `close the round with the handoff skill`: status goes to `docs/HANDOFF.md`, and a new chat picks up from there.

**3. Release.**
- Push to GitHub and CI checks every push (secrets · gates on every commit · lint · test · build).
- To release to uat/prod: GitHub → Actions → deploy → pick the target and card. It checks gates and approvals first, checks health after, and rolls back by itself on failure.
- Set up once per project: environments `uat` · `prod` (prod needs a person to approve) + the server secrets in [`docs/deploy.md`](docs/deploy.md).

The rest of this page is detail, for when you want to know how it works inside.

## How one piece of work flows

![One piece of work, ten stages](docs/images/workflow.en.svg)

`planning` orders the backlog before stage 0; `retro` improves the way of working after stage 9. Full version: [`docs/workflow.md`](docs/workflow.md) (Thai).

## What is asked before work starts
In rounds of 1–3 questions, each with a recommendation; "as recommended" is a valid answer. Anything the repo can answer is not asked ([`docs/intake-map.md`](docs/intake-map.md), Thai).

| Area | Examples |
|---|---|
| A Business | Problem, measure, out of scope, rules and exceptions, budget |
| B Users | Who, how many, flows, unusual cases |
| C Acceptance | Given/When/Then |
| D Data and security | Personal data, sign-in, permissions, backup |
| E Look and feel | Brand, feeling, choose from sketches |
| F Every part of the tech stack | Front end, back end, data, identity, integrations, hosting, delivery, testing, operations, limits |
| G Going live | Who approves, tolerated downtime, who is called |
| H Working together | Approval points, budget per card, number of fix rounds |

**Not sure? You get examples to choose from**: two or three, with pros, cons, cost, how hard to undo, and one recommendation, such as screen sketches, real situations or [tech-stack sets](docs/stack.md).
An unanswered item is `❓`, and `gate.mjs` refuses "go" while any is left (lane `feature`).

## How agents work together

![Who talks to whom](docs/images/team.en.svg)

1. **People talk to one main session.** You do not need to know which agent does what, only what you must approve.
2. **The main session hands out briefs**: which files to read, which files may be written, what done means, what is forbidden.
3. **Agents return results with evidence**, such as `src/booking.ts:42@a1b2c3d` or `npm test → "12 passed"`.
4. **Work that touches different files runs in parallel.** One file has one writer at a time.

Tools that can start sub-agents run the roles separately. In a tool that cannot, one session reads each role file and plays the roles in turn, which is a weaker separation.

The conversation for one piece of work:

```mermaid
sequenceDiagram
    autonumber
    actor O as Owner
    participant M as Main session
    participant A as Agents
    actor R as Owner-reviewer
    actor P as Ops
    O->>M: I need a meeting-room booking app
    M->>A: intake-analyst drafts the brief
    M->>O: 1-3 questions with options and one recommendation
    O->>M: Answers A, then ACK
    M->>A: solution-architect writes spec and design
    A-->>M: challenger finds cases that break the design
    M->>R: Asks for design approval
    R->>M: go
    M->>A: implementer writes a failing test, then the code
    par Checked in parallel
        M->>A: test-engineer checks correctness
    and
        M->>A: security-engineer checks security
    and
        M->>A: regression-tester checks nothing else broke
    end
    A-->>M: Gate results with evidence
    M->>R: Complete gate package
    R->>M: Gates passed
    M->>A: uat-release deploys to UAT, qa-engineer tries it
    M->>P: Deploy request, runbook and rollback plan
    P->>M: Deploy finished with post-deploy checks
    M->>A: tech-writer writes release notes and manual
    M->>O: Closed, HANDOFF updated
```

## Team principles
These come from how people in different roles work together, rewritten to be neutral so any team can use them.

![How people pass the baton](docs/images/relay.en.svg)

| Principle | Without it | How it works here |
|---|---|---|
| **Agree the design before code** | Finished work gets torn down | 5–8 line design brief → review → "go" → code ([`design`](.claude/skills/design/SKILL.md)) |
| **Ask so it can be answered in one round** | Days of back and forth | Question, options, one recommendation, what it blocks ([`docs/posting.md`](docs/posting.md)) |
| **Every fact has a source** | Arguments from memory | `file:line@sha`, or command + result line; unchecked is written as "not checked" |
| **Check fully before handing over** | The next person waits, then sends it back | Dev runs the checklist; an agent rehearses the approver's questions ([`docs/roles/dev.md`](docs/roles/dev.md)) |
| **Approval is tied to a version** | One thing approved, another deployed | Approval names the sha; a change means check and ask again |
| **Once agreed, the agent decides** | Asking about every small thing; work stalls | After "go", anything inside what was agreed the agent decides itself and writes the reason on the card; it asks only about what is not agreed yet ([`docs/workflow.md`](docs/workflow.md)) |
| **Silence is not approval** | Work moves with no decision | No answer means not decided; do the unblocked parts meanwhile |
| **Ops gets something ready to follow** | The person deploying has to guess | Line-by-line runbook, expected results, stop points, rollback ([`docs/deploy.md`](docs/deploy.md)) |
| **Reviewed scripts instead of manual clicks** | Mistakes that cannot be repeated or traced | Tested scripts with dry-run; approval bound to the file's hash ([`docs/db-scripts.md`](docs/db-scripts.md)) |
| **Agree the contract before the screen** | Front end and back end do not match | One schema as the source, tested on both sides ([`docs/roles/frontend.md`](docs/roles/frontend.md)) |
| **Done means it works for users** | "Done", yet nobody can use it | Definition of Done covers UAT, the real page, post-deploy watch and docs |
| **Gates never shrink; go faster in parallel** | Rushed checks break production | Gates run side by side; a refusal means stop and ask, never a detour |
| **Anyone can take over** | Work is stuck with one person | `docs/HANDOFF.md` says where it stands, who waits for what, what is next |

## Worked example: meeting-room booking
An illustration of what you type and what comes back.

| Stage | You do | Behind the scenes | File |
|---|---|---|---|
| 0 intake | Type "I need a meeting-room booking app", answer questions | `intake-analyst` reads the repo first, asks 1–3 at a time, picks lane and risk | `docs/requirements/0001-room-booking.md` |
| 1 requirements | Read and reply ACK | Split into user stories with Given/When/Then | PRD + stories |
| 2 spec | Owner-reviewer replies ACK | `solution-architect` writes; `challenger` looks for failures, e.g. two people booking at once | `docs/specs/0001-room-booking.md` |
| 3 design | Owner-reviewer replies "go" | At least two options compared, reason recorded | ADR + design brief |
| 4 build | Wait | `implementer` writes "double booking is rejected" as a failing test, then the code | Code + tests |
| 5 gates | Owner-reviewer reads results | Four agents check separately: correctness, security, regression, code review | Gate results on the card |
| 6 UAT | Frontend tries the real page | `uat-release` deploys to UAT; `qa-engineer` tests against the criteria | Test results + sign-off |
| 7 deploy | Ops approves and deploys | `runbook-rehearsal` walks the runbook on paper first | Deploy request + runbook |
| 8 release | Owner reads the user-facing text | `tech-writer` writes it | Release notes + web manual |
| 9 close | Owner-reviewer closes | Definition of Done checked | `docs/HANDOFF.md` |

What a card looks like (layout from a real run of the commands; text translated from Thai):

```markdown
# C-0001 · Meeting-room booking

- lane: feature
- R: R2
- status: intake
- created: 2026-11-22

---
### 2026-11-22T05:32:24.939Z · agent

Accepted C-0001 · stage 0 intake

Question 1/3: may two bookings overlap?
- A) No, the system refuses at once (recommended: two teams never collide)
- B) Yes, with an approver
Blocks: booking design

---
### 2026-11-22T05:32:25.075Z · owner

A) No
```

## 23 skills
Skills are markdown files in [`.claude/skills/`](.claude/skills/), so any tool can read them.

| Phase | Skill | Use it when |
|---|---|---|
| **Before** | `planning` | Ordering and sizing the backlog |
| | `intake` | A new request arrives; ask everything from business to tech stack |
| | `grill` | Interview on a document or design, one question at a time, fixing the document on the way |
| | `change-request` | Something already agreed must change |
| **Think** | `requirements` | Turning the brief into a PRD and user stories |
| | `spec` | Writing the spec, expected results and test inventory |
| | `design` | Comparing options, recording reasons, asking for "go" |
| | `ui-design` | Two or three looks to choose from, colours/spacing/states defined, then the real page is scored |
| **Build** | `tdd` | Test before code |
| | `bugfix` | Reproduce, find the cause, smallest fix |
| | `hotfix` | Production is broken now |
| | `db-script` | Reading or changing data safely |
| **Check** | `gate-check` | Running every gate of the work |
| | `code-review` | Reviewing code before merge |
| | `security-review` | Checking against OWASP ASVS and Top 10 |
| | `uat` | Deploying to UAT and testing real use |
| **Deliver** | `deploy-request` | A request Ops can follow at once |
| | `release-notes` | CHANGELOG and version number |
| | `user-manual` | Web user manual |
| **Talk and learn** | `post` | Card posts that can be answered in one round |
| | `handoff` | Saving state for the next person |
| | `postmortem` | Blameless review of an incident |
| | `retro` | Reviewing the cycle and improving the way of working |

## 6 workflows (Claude Code)
A skill is a manual walked one step at a time. A workflow is a script in [`.claude/workflows/`](.claude/workflows/) that runs many agents at once through a stretch that is already agreed, then stops at the next approval with questions. Approvals stay with people.

| Type | Stage | What agents do at once |
|---|---|---|
| `/spec-challenge C-0001` | 2 spec | write the spec → 3 challengers attack it → fix → check against the brief |
| `/design-panel C-0001` | 3 design | 3 designs → scored → ADR from the best |
| `/build C-0001` | 4→5 | tests before code, item by item → then `/gates` |
| `/fix-bug C-0002` | bug/hotfix | failing test for the symptom → 2 root-cause searches → smallest fix → `/gates` |
| `/gates C-0001` | 5 gates | every gate checks at once → passes challenged → every round recorded → fix until pass or out of rounds |
| `/release-pack C-0001` | 7–8 | deploy request · release notes · manual at once → rehearsed → fixed |

Other tools use the skills with the same result. Details: [`docs/workflows.md`](docs/workflows.md) (Thai)

**Office view:** `npm run office`, then open http://localhost:4610 to see each role working, reading or waiting, with more cats walking around as the workload grows ([`docs/office.md`](docs/office.md), Thai).

![Pixel office](docs/images/office.png)

## 16 agents
Role files are in [`.claude/agents/`](.claude/agents/). The model tier follows the difficulty of the job. None of them can approve for a person.

| Team | Agent | Does | Model tier | Has file-writing tools |
|---|---|---|---|---|
| Intake | `intake-analyst` | Turns a request into a brief; proposes lane and risk | Small | – |
| Architecture | `solution-architect` | Spec, options, ADR | Strongest | ✓ docs |
| | `challenger` | Finds cases that break the design | Strongest | – |
| Development | `implementer` | Test first, then code | Mid | ✓ code |
| Testing | `test-engineer` | Writes tests from the spec, apart from the code author | Mid | ✓ tests |
| | `qa-engineer` | Tries it on UAT: UI, speed, accessibility | Mid | – |
| | `regression-tester` | Does everything else still work; can we roll back | Strongest | – |
| Security | `security-engineer` | OWASP, personal data, dependencies | Strongest | – |
| Release | `uat-release` | Deploys to UAT, prepares the request, never touches production | Mid | – |
| | `runbook-rehearsal` | Walks the runbook on paper | Strongest | – |
| | `prod-reader` | Runs only approved read-only scripts | Small | – |
| Documents | `tech-writer` | HANDOFF, CHANGELOG, manual | Small | ✓ docs |
| Review | `lead-reviewer` | Reviews code against scope | Strongest | – |
| | `approval-rehearsal` | Rehearses the approver's questions | Strongest | – |
| Root cause | `root-cause-analyst` | Finds causes from evidence; does not change code | Mid | – |
| Reporting | `status-reporter` | Status that people outside the team understand | Small | ✓ reports |

"–" means no Write/Edit tool is granted. Roles with Bash could still write files technically, so that part is an instruction, not a hard barrier.

## Five lanes

![Which stages each kind of work goes through](docs/images/lanes.en.svg)

Risk raises the depth; it never removes a gate:

| | R1 low | R2 medium | R3 high |
|---|---|---|---|
| Example | Text, style, docs | An ordinary new feature | Permissions, personal data, irreversible data |
| Stages 1–3 | May be skipped, brief is enough | Spec and design required | All required |
| Security | Basic checklist | ASVS L1 | ASVS L2 |
| Review | 1 AI | AI + 1 person | AI + a person who is not the author |
| Deploy | Normal | One target at a time + watch | + kill switch + rehearsed rollback |

### How often people approve
Every gate still runs; what changes is how often the work waits for a person ([`docs/workflow.md`](docs/workflow.md), Thai). The ten-stage picture above is the full R3 form.

| | R1 | R2 | R3 |
|---|---|---|---|
| Before code | Not asked, if the Owner approved it for the whole project in advance | One "go" | ACK brief, ACK scope, "go" |
| After gates | One acceptance | One acceptance | Gate results, UAT, second person |
| Production | Ops | Ops + Owner-reviewer | + second person |

For R1/R2 a chat answer from a phone counts once the agent records it on the card. Push, deleting data, live systems and scope changes are always asked.

## Quality gates

```mermaid
flowchart TD
    B["Code ready at one sha"] --> V["Always<br/>VERIFY correct against spec<br/>SEC secure<br/>REGRESSION nothing else broke<br/>code review"]
    B --> X["When the work needs it<br/>UI · PERF · A11Y<br/>PRIVACY · DEPS · OBS"]
    V --> Q{"All open<br/>gates passed"}
    X --> Q
    Q -- yes --> U["UAT with the same sha"]
    Q -- no --> F["Back to the stage that caused it<br/>code = 4 build<br/>design = 3 design<br/>test vs spec = 2 spec"]
    F --> B
```

Changed code = full test run, and gates re-check what changed. Criteria and approvers per gate: [`docs/gates.md`](docs/gates.md) (Thai).

### What is enforced, what is guidance
| Enforced by code | Instructions for agents, checklists for people |
|---|---|
| Secret, IP and forbidden-word scan at commit | What each gate checks, and how true the evidence is |
| Commit message format | Who the approver really is; separation of duties |
| A card moves to uat/deploy/release/close only when gates, approvals and budget are recorded (local board) | Order of stages 0–4 |
| Draft check before a post goes to the board | Document content from templates |

Real output when something is blocked (messages are in Thai):

```text
$ node scripts/board.mjs post C-0001 .scratch/bad.md      # the draft says "if nobody answers we go ahead"
FAIL draft-check .scratch/bad.md
- ความเงียบไม่ใช่การอนุมัติ — ระบุคำถามและรอคำตอบ (AGENTS.md §7)      (= silence is not approval)

$ git commit -m "update stuff"
FAIL commit-msg: "update stuff"
ต้องเป็น <type>(<scope>)?: <ข้อความ ≤ 100 ตัว>      (= must be <type>(<scope>)?: <text, up to 100 characters>)
```

The scanners lower risk; they do not catch everything. This repo is not a certification of any standard.

## Trial run
**First run** (2026-11-22): a meeting-room booking app, lane `feature`, risk R2, local only, fake data, no production, under the 0.3.0 rules.

| | Result |
|---|---|
| Time | 55 minutes, including waiting for answers |
| Cost | About 19.7 USD at API prices (10 agents 60%, main session 40%; that session already carried a long history of other work) |
| Tests | 30: 29 passed, 1 skipped (not possible on Windows) |
| Challenger, before any code | Found 5 major problems |
| Code review | Failed twice (2 major, then 1), passed on round 3 |
| Output | Code, documents, manual in 2 languages, runbook, UAT results |

**Not good yet:** a small job used many documents and tokens; it waited for a person at many points; the main session asked for something beyond the spec once and against the spec once (review caught it); one of six seeded bugs could not be confirmed as caught, so GATE-VERIFY does not count as passed under the rules; UAT was checked by an agent and then accepted by the owner.
0.4.0–0.5.0 change this ([`CHANGELOG.md`](CHANGELOG.md), Thai). Replaying the trial through `gate.mjs`, it refuses to close the card (seeded bugs not all caught, gates run on other code, over the example budget).

**Second run (0.5.0 rules):** the same app's screen rebuilt as a timeline, lane `change`, R2 (a smaller job, so not directly comparable)

| | First | Second |
|---|---|---|
| Time | 55 min | 58 min including waiting |
| Cost (API prices) | 19.7 USD | 13.0 USD (44% the already long main session), excluding the three sketches made before the card opened |
| Questions about the work | 5 | Pick a look, go, acceptance, plus 2 about the budget |
| Code review | Passed on round 3 | Passed on round 2 |
| Seeded bugs | 5 of 6 confirmed caught | 8 of 8 |
| Rules skipped | Card closed with VERIFY incomplete | None; `gate.mjs` stopped the work twice for budget |

Not good yet: still costly for one screen; the first UI score was lenient (16/16, then 14 when strict).

**Every lane rehearsed before 1.0.0:** an agent that had never seen the repo started from the README, created a project, and took a `bug` R1, a `chore` R1, a `hotfix` R2 to prod and a `feature` R3 to prod through the real hooks until all four cards closed. One agent played every role and the approvals and deploys were simulated, so this proves the tooling, not the quality of the work. A separate reviewer then attacked `gate.mjs` and found 17 high or medium issues; all are fixed and covered by 11 new tests. The friction it found is fixed ([`CHANGELOG.md`](CHANGELOG.md), Thai).

## Common commands
Open the project folder with your agent and type:

| You want to | Type |
|---|---|
| Start new work | `Start card C-0001 with skill intake` |
| Question a document thoroughly | `Grill docs/requirements/0001-x.md` |
| Design a screen | `Sketch three directions to choose from, use skill ui-design` |
| Report a bug | `The page hangs after Save, use skill bugfix` |
| Ask for a change | `Allow booking 30 days ahead, use skill change-request` |
| Fix production now | `Nobody can log in, use skill hotfix` |
| Check security | `Review card C-0001 with skill security-review` |
| Ask for status | `Have status-reporter summarise the open cards` |
| Stop for today | `Close the session with skill handoff` |
| Check whether a card may close | `node scripts/gate.mjs check C-0001 --stage close` |
| Upgrade an existing project (run in the blueprint folder) | `node scripts/upgrade-project.mjs ../my-project` to preview, then add `--apply` |
| See the cost (Claude Code) | `node scripts/cost-report.mjs <session.jsonl>` |

For a whole organisation read [`docs/onboarding.md`](docs/onboarding.md) (Thai). The board is files in the repo by default, with nothing to sign up for. Trello and GitHub Issues adapters exist but have not been tested with real posts.

### Team size
| Team | Roles |
|---|---|
| 1 person | Holds every role, agents help check. For R3 find a second person; if there really is none, record the risk acceptance on the card (weaker than a second person) |
| 2–3 people | The author is not the one who says "go" or approves the deploy of R3 work |
| 5–10 people | Fully separated, with backups for Owner-reviewer and Ops |

## Good fit / not a fit
- **Good fit:** small teams or one person doing most work with AI; organisations that want staff to build internal systems in an orderly way; work that must be handed over.
- **Not a fit:** one-off scripts; teams with a complete process already; anyone who wants AI to do everything with no human approval.
- **Legitimate work only:** intake asks about the right to use the system, data and content first. Unlawful work, or work without that right, is refused.

## Repo layout
```
AGENTS.md          rules every agent reads
docs/              workflow, gates, standards, roles, deploy, cards, ADR
templates/         document templates
.claude/skills/    procedures (plain markdown)
.claude/agents/    agent roles
scripts/           project creator and upgrader, gates, board, scanners, cost report, README diagrams
site/              sample user manual (VitePress)
memory/            agent memory (not in git)
```

## Known limits
- Hooks work only on machines where `npm install` has run, and `--no-verify` skips them. CI (`.github/workflows/ci.yml`, shipped with every project) runs `gate.mjs audit` again on GitHub.
- `gate.mjs` cannot know who really typed an approval, or how true the evidence is.
- The Trello and GitHub boards have not been tested with real posts, and the hook does not check cards kept outside the repo.
- The manual uses VitePress 1; `npm audit` reports 3 issues in its dev server (no stable fix as of 2026-11-22). Run `docs:dev` on your own machine only; the built files contain no dev server.
- Default numbers in the docs (such as performance budgets) are starting points for your team to adjust.
- Files in `docs/` are in Thai.

Contribute: [`CONTRIBUTING.md`](CONTRIBUTING.md) · Report a vulnerability: [`SECURITY.md`](SECURITY.md)

## License
[Apache-2.0](LICENSE) · Copyright 2026 6amdev
Free to use, change, share and use at work under the terms in `LICENSE` (for example: keep the copyright notice and mark changed files). Projects created with `new-project` get a copy named `LICENSE-blueprint`, which covers only the files that came from the blueprint; your own code can use any license.
