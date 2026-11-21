import unittest
from services.engine.agents import AGENTS, plan_agents

class AgentPlanningTests(unittest.TestCase):
    def test_registry_contains_twelve_distinct_roles(self):
        self.assertEqual(len(AGENTS), 12)
        self.assertEqual(len({agent.id for agent in AGENTS}), 12)

    def test_routing_for_web_api_and_database(self):
        plan = plan_agents("Создай сайт с API и базой PostgreSQL", 5)
        roles = {item["id"] for item in plan["agents"]}
        self.assertTrue({"master", "frontend", "backend", "database"}.issubset(roles))
        self.assertFalse(plan["executionAvailable"])
        self.assertEqual(plan["steps"][-1]["status"], "blocked")

    def test_limits(self):
        with self.assertRaises(ValueError):
            plan_agents("")
        with self.assertRaises(ValueError):
            plan_agents("x", 0)
        self.assertLessEqual(len(plan_agents("test", 1)["agents"]), 2)

if __name__ == "__main__":
    unittest.main()
