import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { starter } from '../../apps/workbench/src/engine.js';

const task = 'Создай современный сайт кофейни с меню, ценами, контактами, красивым оформлением и адаптацией под телефон.';
const scenarioToken = 'test-operator-token-browser-fixture';
async function openCloud(page, token) {
  await page.goto('/');
  if (token) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByLabel('Токен облачной генерации TITAN').fill(token);
    await page.getByRole('button', { name: 'Подключить облачную модель' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Настроены' })).toBeVisible({ timeout: 16000 });
  }
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await page.getByLabel('Название проекта').fill('Кофейня Смена');
  await page.getByRole('button', { name: 'Создать проект' }).click();
  await page.locator('#builder').selectOption('cloud');
  await page.locator('#brief').fill(task);
}

async function verifyProject(page) {
  await page.getByRole('button', { name: 'Запустить агента' }).click();
  await expect(page.frameLocator('iframe').locator('h1')).toBeVisible({ timeout: 115000 });
  await expect(page.frameLocator('iframe').locator('main')).toContainText(/₽|руб\.?/i);
  await expect(page.frameLocator('iframe').locator('main')).toContainText(/контакт|телефон|адрес/i);
  await page.getByRole('button', { name: 'Телефон' }).click();
  await expect(page.locator('iframe')).toHaveClass('phone');
  await page.getByRole('button', { name: 'Тесты', exact: true }).click();
  await expect(page.getByText('PASS', { exact: true })).toHaveCount(6);
  await page.getByRole('button', { name: 'Логи', exact: true }).click();
  await expect(page.getByText(/Получены исходники от модели/).first()).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Экспорт' }).click();
  const files = unzipSync(new Uint8Array(await readFile(await (await pending).path())));
  expect(Object.keys(files).sort()).toEqual(['index.html', 'styles.css']);
  expect(strFromU8(files['index.html'])).toContain('<h1');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Кофейня Смена', exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(scenarioToken);
}

test('cloud contract validates and repairs missing contact anchors before export', async ({ page }) => {
  test.setTimeout(60000);
  let calls = 0;
  await page.route('**/api/generate', async route => {
    const request = route.request();
    expect(request.headers().authorization).toBe('Bearer ' + scenarioToken);
    if (request.method() === 'GET') return route.fulfill({ json: { configured: true, authorized: true, providers: [{ id: 'test-provider' }] } });
    const body = request.postDataJSON();
    expect(body.task).toBe(task);
    calls++;
    if (calls === 2) expect(body.diagnostics.join(' ')).toContain('#contact');
    const html = starter['index.html']
      .replace('Делаем сложное<br>простым.', 'Кофейня Смена')
      .replace('Проектируем сайты и цифровые продукты для команд, которые хотят выделяться.', 'Капучино · 200 ₽')
      .replace('Давайте поговорим', 'Контакты')
      .replace('id="contact"', calls === 1 ? 'id="missing"' : 'id="contact"');
    return route.fulfill({ json: { files: { 'index.html': html, 'styles.css': starter['styles.css'] }, plan: ['Кофейня'], provider: 'test-provider', model: 'test-model' } });
  });
  await openCloud(page, scenarioToken);
  await verifyProject(page);
  expect(calls).toBe(2);
});

test('public cloud runs the requested coffee shop through a live provider', async ({ page }) => {
  test.skip(!process.env.TITAN_CLOUD_TEST_TOKEN && process.env.TITAN_CLOUD_TEST_ANONYMOUS !== '1', 'Live generation requires an enabled cloud provider.');
  test.setTimeout(155000);
  await openCloud(page, process.env.TITAN_CLOUD_TEST_TOKEN);
  await verifyProject(page);
});
