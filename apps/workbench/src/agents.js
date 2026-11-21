// Browser-side deterministic planner. No model or code execution is implied.
export const agentRoles = Object.freeze([
  ['master', 'Master Agent', 'Координация и критерии готовности', []],
  ['architect', 'Architect Agent', 'Архитектура', ['архитект', 'architecture', 'проектир']],
  ['frontend', 'Frontend Agent', 'Интерфейсы и сайты', ['сайт', 'website', 'frontend', 'интерфейс', 'лендинг']],
  ['backend', 'Backend Agent', 'Сервер и API', ['api', 'backend', 'сервер', 'бот']],
  ['database', 'Database Agent', 'Базы данных', ['database', 'баз', 'postgres', 'sql']],
  ['debug', 'Debug Agent', 'Исправление ошибок', ['ошиб', 'bug', 'debug', 'исправ']],
  ['testing', 'Testing Agent', 'Тесты', ['тест', 'test', 'провер']],
  ['security', 'Security Agent', 'Безопасность', ['security', 'безопас', 'авторизац']],
  ['design', 'UI/UX Agent', 'Дизайн', ['дизайн', 'design', 'ux', 'ui']],
  ['devops', 'DevOps Agent', 'Сборка и публикация', ['deploy', 'docker', 'vercel', 'публикац']],
  ['mobile', 'Mobile Agent', 'Мобильные приложения', ['android', 'ios', 'мобильн']],
  ['gamedev', 'GameDev Agent', 'Разработка игр', ['игр', 'game', 'godot']],
].map(([id, name, scope, keywords]) => Object.freeze({ id, name, scope, keywords })));

export function planAgents(task, maxSpecialists = 5) {
  if (typeof task !== 'string' || !task.trim() || task.length > 2400) throw new Error('Опишите задачу (до 2400 символов).');
  if (!Number.isInteger(maxSpecialists) || maxSpecialists < 1 || maxSpecialists > 11) throw new Error('Недопустимое количество агентов.');
  const normalized = task.toLocaleLowerCase();
  const specialists = agentRoles.slice(1).map((agent, index) => ({
    agent, index, score: agent.keywords.filter(word => normalized.includes(word)).length,
  })).filter(item => item.score).sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, maxSpecialists).map(item => item.agent);
  if (!specialists.length) specialists.push(agentRoles[1], agentRoles[2]);
  return { mode: 'planning-only', executionAvailable: false, task: task.trim(),
    agents: [agentRoles[0], ...specialists].slice(0, maxSpecialists + 1),
    steps: [
      { agent: 'master', action: 'Сформировать критерии готовности', status: 'planned' },
      ...specialists.slice(0, maxSpecialists).map(agent => ({ agent: agent.id, action: agent.scope, status: 'planned' })),
      { agent: 'master', action: 'Для выполнения необходим подключённый исполнитель', status: 'blocked' },
    ],
  };
}
