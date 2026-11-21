"""TITAN agent registry and deterministic planning.

This is a planning layer, not a claim of autonomous tool execution.
"""
from dataclasses import dataclass

@dataclass(frozen=True)
class Agent:
    id: str
    name: str
    scope: str
    keywords: tuple[str, ...]

AGENTS = (
    Agent("master", "Master Agent", "Coordinate bounded plans and approvals", ()),
    Agent("architect", "Architect Agent", "System design and contracts", ("архитект", "architecture", "проектир")),
    Agent("frontend", "Frontend Agent", "UI and browser code", ("сайт", "website", "frontend", "интерфейс", "лендинг")),
    Agent("backend", "Backend Agent", "APIs and services", ("api", "backend", "сервер", "бот")),
    Agent("database", "Database Agent", "Schemas and migrations", ("database", "баз", "postgres", "sql")),
    Agent("debug", "Debug Agent", "Failure analysis and repair", ("ошиб", "bug", "debug", "исправ")),
    Agent("testing", "Testing Agent", "Automated test plans", ("тест", "test", "провер")),
    Agent("security", "Security Agent", "Threat review and least privilege", ("security", "безопас", "авторизац")),
    Agent("design", "UI/UX Agent", "Accessible visual design", ("дизайн", "design", "ux", "ui")),
    Agent("devops", "DevOps Agent", "Build and release planning", ("deploy", "docker", "vercel", "публикац")),
    Agent("mobile", "Mobile Agent", "Mobile project planning", ("android", "ios", "мобильн")),
    Agent("gamedev", "GameDev Agent", "Game project planning", ("игр", "game", "godot")),
)

def plan_agents(task: str, max_specialists: int = 5) -> dict:
    if not isinstance(task, str) or not 1 <= len(task.strip()) <= 2400:
        raise ValueError("Task must contain 1–2400 characters")
    if not isinstance(max_specialists, int) or not 1 <= max_specialists <= 11:
        raise ValueError("max_specialists must be between 1 and 11")
    normalized = task.casefold()
    matches = []
    for agent in AGENTS[1:]:
        score = sum(1 for word in agent.keywords if word in normalized)
        if score:
            matches.append((score, agent))
    matches.sort(key=lambda item: (-item[0], next(i for i, a in enumerate(AGENTS) if a.id == item[1].id)))
    selected = [agent for _, agent in matches[:max_specialists]]
    if not selected:
        selected = [AGENTS[1], AGENTS[2]]
    return {
        "task": task.strip(),
        "mode": "planning-only",
        "executionAvailable": False,
        "agents": [{"id": "master", "name": AGENTS[0].name, "scope": AGENTS[0].scope}]
        + [{"id": a.id, "name": a.name, "scope": a.scope} for a in selected],
        "steps": [
            {"agent": "master", "action": "Define acceptance criteria and boundaries", "status": "planned"},
            *[{"agent": a.id, "action": a.scope, "status": "planned"} for a in selected],
            {"agent": "master", "action": "Request execution in a verified isolated worker", "status": "blocked"},
        ],
    }
