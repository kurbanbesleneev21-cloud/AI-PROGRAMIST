import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { strFromU8, unzipSync } from 'fflate';

async function createProject(page, label) {
  await page.getByRole('button', { name: 'Новый проект' }).click();
  await page.getByLabel('Название проекта').fill(label);
  await page.getByRole('button', { name: 'Создать проект' }).click();
}

test('creates, builds, previews, validates, repairs and exports a real web project', async ({ page }) => {
  test.setTimeout(60000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.monaco-editor')).toBeVisible();
  await expect(page.locator('#terminal .xterm')).toBeVisible();
  await createProject(page, 'Atlas Studio');
  await expect(page.getByRole('heading', { name: 'Atlas Studio', exact: true })).toBeVisible();
  await page.locator('#brief').fill('Создай лендинг. Заголовок: Проектируем будущее. Цвет: #123456. Кнопка: Связаться с Atlas.');
  await page.getByRole('button', { name: 'Запустить агента' }).click();
  const frame = page.frameLocator('iframe');
  await expect(page.locator('iframe')).toHaveAttribute('sandbox', '');
  await expect(frame.getByRole('heading', { name: 'Проектируем будущее' })).toBeVisible({ timeout: 18000 });
  await expect(frame.locator('.button')).toHaveCSS('background-color', 'rgb(18, 52, 86)');
  await page.getByRole('button', { name: 'Телефон' }).click();
  await expect(page.locator('iframe')).toHaveClass('phone');
  await frame.getByRole('link', { name: 'Связаться с Atlas' }).click();
  await expect(frame.locator(':target')).toHaveAttribute('id', 'contact');
  await page.getByRole('button', { name: 'Тесты', exact: true }).click();
  await expect(page.getByText('PASS', { exact: true })).toHaveCount(6);
  await page.getByRole('button', { name: 'Логи' }).click();
  await expect(page.getByText(/Записаны файлы/)).toBeVisible();

  await page.getByRole('button', { name: 'Редактор', exact: true }).click();
  const code = page.locator('.monaco-editor textarea');
  await expect(code).toBeAttached();
  await page.locator('.monaco-editor .view-lines').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('ControlOrMeta+a');
  await page.keyboard.insertText('<!doctype html><html lang="ru"><head><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="styles.css"><title>Atlas</title></head><body><main><h1></h1><a href="#contact">Связаться</a><section id="contact">Контакты</section></main></body></html>');
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('titan-engine-workbench-v1'));
    return data.projects.find(item => item.id === data.selected).files['index.html'];
  })).toContain('<h1></h1>');
  await page.getByRole('button', { name: 'Запустить тесты' }).click();
  await expect(page.getByText('FAIL', { exact: true })).toHaveCount(1, { timeout: 16000 });
  await page.locator('#brief').fill('Исправь главный заголовок. Заголовок: Атлас исправлен.');
  await page.getByRole('button', { name: 'Запустить агента' }).click();
  await expect(frame.getByRole('heading', { name: 'Атлас исправлен' })).toBeVisible();
  await page.getByRole('button', { name: 'Тесты', exact: true }).click();
  await expect(page.getByText('PASS', { exact: true })).toHaveCount(6);
  await page.getByRole('button', { name: 'Изменения', exact: true }).click();
  await expect(page.locator('.monaco-diff-editor')).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Экспорт' }).click();
  const download = await pending;
  const files = unzipSync(new Uint8Array(await readFile(await download.path())));
  expect(Object.keys(files).sort()).toEqual(['README.md', 'index.html', 'styles.css'].sort());
  expect(strFromU8(files['index.html'])).toContain('Атлас исправлен');
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Atlas Studio', exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile workspace fits viewport and navigation works', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('.agent-panel')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Открыть меню' }).click();
  await page.getByRole('button', { name: 'Projects', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeVisible();
});


test('edits and exports nested files without losing them during website generation', async ({ page }) => {
  await page.goto('/');
  await createProject(page, 'Nested workspace');
  await page.getByRole('button', { name: 'Добавить файл' }).click();
  const path = page.getByLabel('Путь к файлу');
  await path.fill('../secrets.py');
  await page.getByRole('button', { name: 'Создать файл' }).click();
  await expect(page.locator('#file-error')).toContainText('относительный путь');
  await path.fill('src/app.py');
  await page.getByRole('button', { name: 'Создать файл' }).click();
  await expect(page.locator('.file-tabs button.active')).toHaveText('src/app.py');
  await page.locator('.monaco-editor .view-lines').click({ position: { x: 5, y: 5 } });
  const source = 'print("hello titan")';
  await page.keyboard.insertText(source);
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('titan-engine-workbench-v1'));
    return data.projects.find(item => item.id === data.selected).files['src/app.py'];
  })).toBe(source);
  await page.locator('#brief').fill('Создай сайт. Заголовок: Nested workspace.');
  await page.getByRole('button', { name: 'Запустить агента' }).click();
  await expect(page.frameLocator('iframe').getByRole('heading', { name: 'Nested workspace', exact: true })).toBeVisible();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Экспорт' }).click();
  const files = unzipSync(new Uint8Array(await readFile(await (await pending).path())));
  expect(strFromU8(files['src/app.py'])).toBe(source);
  expect(strFromU8(files['index.html'])).toContain('<h1>Nested workspace</h1>');
  await page.reload();
  await expect(page.locator('.explorer [data-file="src/app.py"]')).toBeVisible();
});
