import { test, expect } from '@playwright/test';

test('creates a static project with the configured live Ollama model', async ({ page }) => {
  test.skip(!process.env.TITAN_MODEL_TOKEN, 'Live test requires a configured TITAN API and Ollama model.');
  test.setTimeout(195000);
  await page.goto('/');
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByLabel('Токен сервера TITAN').fill(process.env.TITAN_MODEL_TOKEN);
  await page.getByRole('button', { name: 'Проверить подключение' }).click();
  await expect(page.locator('#connection-result')).toContainText('Доступна модель');
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await page.getByLabel('Название проекта').fill('Oak Studio');
  await page.getByRole('button', { name: 'Создать проект' }).click();
  await page.locator('#builder').selectOption('ollama');
  await page.locator('#brief').fill('Create a tiny static welcome page in English for Oak Studio. Use the exact h1 Oak Studio and a short paragraph inside main. Use minimal responsive CSS.');
  await page.getByRole('button', { name: 'Запустить агента' }).click();
  await expect(page.getByRole('button', { name: 'Выполняется…' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Запустить агента' })).toBeEnabled({ timeout: 180000 });
  await page.getByRole('button', { name: 'Логи' }).click();
  await expect(page.locator('.log-list')).toContainText('Записаны файлы');
  await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Oak Studio', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Тесты', exact: true }).click();
  await expect(page.getByText('PASS', { exact: true })).toHaveCount(6);
  await page.getByRole('button', { name: 'Логи' }).click();
  await expect(page.getByText(/Получены исходники от модели/).first()).toBeVisible();
  await expect(page.getByText(/Токены ·/).first()).toBeVisible();
});
