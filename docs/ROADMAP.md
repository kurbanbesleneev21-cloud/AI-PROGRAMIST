# TITAN ENGINE — verified engineering roadmap

## Current verified boundaries
- The deployed Vite interface is a static web workbench, not a cloud coding computer.
- Template generation creates static HTML/CSS; the Ollama adapter generates the same restricted pair of files.
- The terminal is an in-browser command emulator; it cannot install dependencies or execute operating-system commands.
- GitHub automation, real sandbox execution, multiuser authentication, mobile/game builds, and multi-agent scheduling are **not implemented**.
- Vercel READY means deployment succeeded; it does not validate product behavior.
- The model adapter is only operational after a separate Ollama host is configured and tested.

## Release gates (must be evidenced before calling a feature complete)
1. CI passes: node tests, production build, browser E2E, Python unit tests.
2. Live API integration with a real model passes a controlled generation and a failure-path test.
3. Isolated execution: dedicated worker, unprivileged container, no Docker socket, no host credentials, network policy, CPU/RAM/disk/time limits, workspace isolation, immutable run logs.
4. Agent loop: plan → edits → execution → tests → repair with a maximum attempt budget, cancellation and rollback.
5. Persistent project storage with per-user authorization and server-side quotas.
6. GitHub integration via least-privilege installation tokens, PR-only write flow, explicit approval before merge/deploy.
7. Benchmarks: reproducible task suite with pass rates, runtime, token cost, failure classification; compare against baseline.
8. Add Android/Godot only after corresponding isolated build runners and artifact verification.

## Priority implementation order
P0: green CI and honest status labels.
P1: backend project storage, authenticated sessions and queued jobs.
P2: hardened sandbox runner with an end-to-end Python/Node project test.
P3: tool-calling agent with logs, bounded retries and cancellation.
P4: GitHub PR workflow and real browser tests.
P5: model routing and multi-agent roles only when benchmark data shows improvement.

## Hosting
Keep the Vercel site as frontend. Run FastAPI, model inference, and sandbox workers on a separate properly provisioned host. Never put a public code-execution service on the VPN production server without strong isolation and capacity planning.

## Cost and truthfulness
Open-source licensing does not provide free unlimited compute. Record model provider limits, hosting costs and per-task resource use. No feature should be marked production-ready solely because a UI control exists.
