@AGENTS.md
@memory/MEMORY.md

# Claude Code only (adds to AGENTS.md, never repeats it)
- Skills in `.claude/skills/` load as Claude skills; start new work with the `intake` skill.
- Workflows in `.claude/workflows/` run one approval-free stretch with many agents at once: `/spec-challenge` · `/design-panel` · `/build` · `/fix-bug` · `/gates` · `/release-pack` <card>. Each stops at the next approval with questions (`docs/workflows.md`). Use them when dynamic workflows are on; otherwise follow the skills.
- Sub-agents in `.claude/agents/` — always pass `model`: design / review / security = opus · code to a spec = sonnet · mechanical = haiku.
- `.claude/settings.json` denies reading secret files and force/no-verify git. Never edit it to get past a block; stop and ask.
- Claude's auto-memory (`~/.claude/projects/.../memory`) is not used for this project: write memories to `memory/` here instead.
