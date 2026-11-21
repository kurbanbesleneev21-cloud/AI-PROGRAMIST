import test from 'node:test';
import assert from 'node:assert/strict';
import { agentRoles, planAgents } from '../apps/workbench/src/agents.js';

test('registry has twelve unique roles', () => {
  assert.equal(agentRoles.length, 12);
  assert.equal(new Set(agentRoles.map(role => role.id)).size, 12);
});
test('website with API and database routes to matching specialists', () => {
  const plan = planAgents('Создай сайт с API и базой PostgreSQL');
  assert.deepEqual(new Set(plan.agents.map(role => role.id)).has('frontend'), true);
  assert.deepEqual(new Set(plan.agents.map(role => role.id)).has('backend'), true);
  assert.deepEqual(new Set(plan.agents.map(role => role.id)).has('database'), true);
  assert.equal(plan.executionAvailable, false);
  assert.equal(plan.steps.at(-1).status, 'blocked');
});
test('rejects empty and oversized tasks', () => {
  assert.throws(() => planAgents(''));
  assert.throws(() => planAgents('x'.repeat(2401)));
  assert.throws(() => planAgents('ok', 0));
});
