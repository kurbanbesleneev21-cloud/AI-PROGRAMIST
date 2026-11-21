import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplate, preview, starter, validate } from '../apps/workbench/src/engine.js';

test('writes real files for a Russian brief, escaping input as HTML', () => {
  const files = buildTemplate('Atlas & Co', 'Сделай лендинг. Заголовок: A <B>. Цвет: #123456. Кнопка: Старт. Контакты: studio@example.org.');
  assert.match(files['index.html'], /<h1>A &lt;B&gt;<\/h1>/);
  assert.match(files['index.html'], /Atlas &amp; Co/);
  assert.match(files['styles.css'], /#123456/);
  assert.match(files['index.html'], /studio@example\.org/);
  assert.equal(validate(files).filter(check => check.ok).length, 6);
});

test('detects a broken anchor and an inserted script', () => {
  const files = { ...starter, 'index.html': starter['index.html'].replace('href="#contact"', 'href="#missing"').replace('</body>', '<script>alert(1)</script></body>') };
  const checks = validate(files);
  assert.equal(checks[4].ok, false);
  assert.equal(checks[5].ok, false);
});

test('restricted template repair keeps existing page and corrects the title', () => {
  const files = { ...starter, 'index.html': starter['index.html'].replace('Делаем сложное<br>простым.', '') };
  assert.equal(validate(files)[2].ok, false);
  const repaired = buildTemplate('Studio North', 'Исправь главный заголовок. Заголовок: Новый заголовок.', files);
  assert.match(repaired['index.html'], /<h1>Новый заголовок<\/h1>/);
  assert.match(repaired['index.html'], /Давайте поговорим/);
  assert.ok(validate(repaired).every(check => check.ok));
  assert.throws(() => buildTemplate('Studio North', 'Исправь ошибки', files), /Ollama/);
});

test('isolated preview embeds a deny-by-default policy before supplied HTML', () => {
  const src = preview(starter);
  assert.ok(src.indexOf('Content-Security-Policy') < src.indexOf('<title>'));
  assert.match(src, /default-src 'none'/);
  assert.match(src, /<style>\* \{/);
  const unsafe = preview({ ...starter, 'index.html': '<a href="https://example.org/">link</a><meta http-equiv="refresh" content="0;url=https://example.org/">' });
  assert.doesNotMatch(unsafe, /example\.org|http-equiv="refresh"/);
});
