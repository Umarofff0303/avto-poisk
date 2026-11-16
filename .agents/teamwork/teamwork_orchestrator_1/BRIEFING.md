# BRIEFING — 2026-11-04T19:28:30Z

## Mission
Build AvtoPoisk, a production-ready hybrid auto-parts marketplace for Uzbekistan combining Responsive Web, Telegram Mini App, Telegram Bot, and Admin Panel in a unified Next.js 15 App Router codebase.

## 🔒 My Identity
- Archetype: teamwork_orchestrator
- Roles: orchestrator, user_liaison, human_reporter, successor
- Working directory: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_orchestrator_1
- Original parent: parent
- Original parent conversation ID: 380edd7f-a699-463d-a1a0-4e442caa7ba0

## 🔒 My Workflow
- **Pattern**: Project Pattern (Dual Track: Implementation + E2E Testing)
- **Scope document**: /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/PROJECT.md
1. **Decompose**: Survey full scope using 3 parallel Explorers/Spec Miners, establish PROJECT.md and TEST_INFRA.md, decompose into module-bounded milestones (3-7 milestones) and dual tracks.
2. **Dispatch & Execute**:
   - Implementation Track: Sequential/parallel milestone Sub-Orchestrators (M1 -> M2 -> M3 -> M4 -> M5).
   - E2E Testing Track: E2E Testing Sub-Orchestrator creating 4-tier test suite ending in TEST_READY.md.
   - Final Milestone (M6): Phase 1 (100% E2E test pass Tiers 1-4) -> Phase 2 (Tier 5 adversarial coverage hardening).
3. **On failure** (in this order): Retry -> Replace -> Skip (non-critical only, never auditor) -> Redistribute -> Redesign -> Escalate.
4. **Succession**: At 16 spawns, write handoff.md, cancel crons, spawn successor.
- **Work items**:
  0. Survey (mapping scope, existing workspace, technical dependencies) [done]
  1. Milestone Decomposition & Architecture (PROJECT.md & TEST_INFRA.md) [done]
  2. Sub-orchestration & Iteration loops:
     - E2E Testing Track (Test Writer) [in-progress]
     - Milestone 1 (Environment Bootstrap & Core Architecture - 3 Explorers) [in-progress]
     - Milestone 2 (Auth & Telegram) [planned]
     - Milestone 3 (Currency & Monetization) [planned]
     - Milestone 4 (Search, Media & CSV) [planned]
     - Milestone 5 (Real-time & Admin) [planned]
  3. Final Verification & Adversarial Hardening (Milestone 6) [planned]
- **Current phase**: 2 (Dual Track Execution)
- **Current focus**: Monitoring E2E Test Writer and Milestone 1 Explorers.

## 🔒 Key Constraints
- Top-level Project Orchestrator: DISPATCH-ONLY. Delegate ALL implementation, code edits, and command execution.
- NEVER write, modify, or create source code files directly.
- NEVER run build/test commands directly.
- NEVER explore codebase directly — dispatch Explorers.
- File editing allowed ONLY for metadata/state files (.md) in .agents/teamwork/.
- Forensic Auditor INTEGRITY VIOLATION is a BINARY VETO (immediate failure, non-negotiable).
- Never reuse a subagent after it has delivered its handoff — always spawn fresh.
- No paid SMS OTP service or endpoints in the codebase.

## Current Parent
- Conversation ID: 380edd7f-a699-463d-a1a0-4e442caa7ba0
- Updated: 2026-11-04T18:58:30Z

## Key Decisions Made
- Decomposed architecture into 6 core milestones + parallel E2E testing track.
- Dispatched E2E Test Writer (`teamwork_test_writer_e2e`) to design opaque-box test suites across Tiers 1-4.
- Dispatched 3 parallel Explorers for Milestone 1 (Tooling, Frontend Architecture, Database Schema).

## Team Roster
| Agent | Type | Work Item | Status | Conv ID |
|-------|------|-----------|--------|---------|
| teamwork_explorer_survey_1 | teamwork_explorer | Workspace Reconnaissance | killed | a3a554ca-8a75-45c7-bf15-1d2245bcb85b |
| teamwork_spec_miner_survey_2 | teamwork_spec_miner | Architecture, Prisma Schema, Auth Specs | completed | ca4801ad-c693-4919-bb7f-f1763c78e071 |
| teamwork_explorer_survey_3 | teamwork_explorer | Currency, Monetization, Search, Tests | completed | 36323058-040c-4e88-bd58-fb1a4102f360 |
| teamwork_explorer_survey_1_repl | teamwork_explorer | Workspace Reconnaissance | completed | 26b94e7c-5289-4f62-87fb-c255ba2bcf07 |
| teamwork_test_writer_e2e | teamwork_test_writer | E2E Test Suite (Tiers 1-4) & TEST_READY.md | in-progress | 37ceca8c-e52a-463e-8839-25c061da3efa |
| teamwork_explorer_m1_1 | teamwork_explorer | M1: Node.js Bootstrap & Tooling | in-progress | 8874df37-e12b-49fd-9d5a-a96dda38e084 |
| teamwork_explorer_m1_2 | teamwork_explorer | M1: Next.js 15, Tailwind, Shadcn & TMA | in-progress | fa7bbf72-94dd-4a4f-8108-16a767654f1d |
| teamwork_spec_miner_m1_3 | teamwork_spec_miner | M1: PostgreSQL 16 Prisma Schema & Seed | in-progress | e124e108-523e-4fc1-8363-0a7e8dcad7bc |

## Succession Status
- Succession required: no
- Spawn count: 8 / 16
- Pending subagents: 37ceca8c-e52a-463e-8839-25c061da3efa, 8874df37-e12b-49fd-9d5a-a96dda38e084, fa7bbf72-94dd-4a4f-8108-16a767654f1d, e124e108-523e-4fc1-8363-0a7e8dcad7bc
- Predecessor: none
- Successor: not yet spawned

## Active Timers
- Heartbeat cron: 33aba81e-7522-4f5f-ba60-821d6a30f571/task-16
- Safety timer: 33aba81e-7522-4f5f-ba60-821d6a30f571/task-153
- On succession: kill all timers before spawning successor

## Artifact Index
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/ORIGINAL_REQUEST.md — Verbatim user request
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_orchestrator_1/DISPATCH.md — Incoming dispatch message log
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_orchestrator_1/BRIEFING.md — Working memory and identity
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/teamwork_orchestrator_1/progress.md — Execution heartbeat and progress tracking
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/PROJECT.md — Master project architecture, feature inventory, code layout, interface contracts
- /home/umarov-baxtiyor/Avto Poisk/.agents/teamwork/TEST_INFRA.md — E2E test suite specifications and tier architecture
