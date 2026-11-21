import { parse, parseFragment, serialize } from 'parse5';

export const paths = ['index.html', 'styles.css', 'README.md'];
export const starter = {
  'index.html': `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="styles.css">
  <title>Studio North</title>
</head>
<body>
  <main class="page">
    <nav aria-label="Навигация"><a href="#about">Studio North</a></nav>
    <section class="hero" id="about">
      <p class="tag">DIGITAL DESIGN STUDIO</p>
      <h1>Делаем сложное<br>простым.</h1>
      <p class="description">Проектируем сайты и цифровые продукты для команд, которые хотят выделяться.</p>
      <a class="button" href="#contact">Обсудить проект</a>
    </section>
    <section id="contact" class="contact">
      <h2>Давайте поговорим</h2>
      <p>Расскажите, над чем вы работаете.</p>
    </section>
  </main>
</body>
</html>
`,
  'styles.css': `* { box-sizing: border-box; }
body { margin: 0; color: #f5f2fe; background: #181729; font-family: system-ui, sans-serif; }
.page { max-width: 67rem; margin: auto; padding: clamp(1.5rem, 5vw, 4rem); }
nav a { font-weight: 700; color: #fff; text-decoration: none; }
.hero { margin: 5rem 0; max-width: 40rem; }
.tag { color: #bfb1ff; letter-spacing: 0.18em; font-size: 0.75rem; }
h1 { margin: 0.4em 0; line-height: 0.98; font-size: clamp(2.7rem, 9vw, 6rem); letter-spacing: -0.05em; }
.description, .contact p { color: #ccc8df; max-width: 32rem; line-height: 1.65; }
.button { display: inline-block; margin-top: 1rem; border-radius: 0.6rem; padding: 0.8rem 1.25rem; background: #c3b6ff; color: #201844; text-decoration: none; font-weight: 700; }
.contact { border-top: 1px solid #474357; padding-top: 1rem; }
`,
  'README.md': '# Studio North\n\nСтатический веб-проект. Откройте index.html в браузере.\n',
};

export const defaultTask = 'Создай лендинг для студии дизайна. Заголовок: Делаем сложное простым. Цвет: фиолетовый. Кнопка: Обсудить проект.';
export const builders = {
  template: { label: 'Web Builder', summary: 'Локальный шаблон HTML/CSS', detail: 'Работает в браузере по шаблону. Понимает поля «Заголовок:», «Описание:», «Цвет:», «Кнопка:» и «Контакты:».' },
  cloud: { label: 'NEURO CORE · облачные модели', summary: 'Генерация HTML/CSS через Vercel', detail: 'Использует подключённых поставщиков. В Settings вводится токен TITAN, ключи моделей находятся на сервере.' },
  ollama: { label: 'Ollama · Qwen Coder', summary: 'Подключаемая языковая модель', detail: 'Генерирует HTML и CSS через ваш сервер TITAN Engine.' },
};

function flat(node) {
  const result = [];
  const pending = [node];
  while (pending.length) {
    const current = pending.pop();
    result.push(current);
    for (let i = (current.childNodes?.length ?? 0) - 1; i >= 0; i--) pending.push(current.childNodes[i]);
  }
  return result;
}

const blockedTags = new Set(['script', 'iframe', 'frame', 'object', 'embed', 'base', 'form', 'svg', 'template', 'portal', 'fencedframe']);

function localAttribute(node, name, value) {
  if (/^on|^(srcdoc|ping|attributionsrc|srcset|action|formaction|target|download)$/i.test(name)) return false;
  if (name === 'href') return node.tagName === 'link' ? value === 'styles.css' : value.startsWith('#');
  if (['src', 'poster', 'background', 'data', 'manifest'].includes(name)) return false;
  return true;
}

const forbiddenNode = node => blockedTags.has(node.tagName) ||
  node.tagName === 'meta' && node.attrs?.some(attribute => attribute.name === 'http-equiv');

const remoteCss = value => /\\|@import\b|\b(?:url|(?:-webkit-)?image-set|image|src)\s*\(/i.test(value);

export function validate(files) {
  const html = files['index.html'] ?? '';
  const css = files['styles.css'] ?? '';
  const errors = [];
  const nodes = flat(parse(html, { sourceCodeLocationInfo: true, onParseError: error => errors.push(error.code) }));
  const tags = name => nodes.filter(node => node.tagName === name);
  const attr = (node, key) => node?.attrs?.find(entry => entry.name === key)?.value;
  const contents = node => flat(node).filter(item => item.nodeName === '#text').map(item => item.value).join('').trim();
  const ids = nodes.map(node => attr(node, 'id')).filter(Boolean);
  const broken = tags('a').map(node => attr(node, 'href')).filter(href => href?.startsWith('#') && href.length > 1 && !ids.includes(href.slice(1)));
  const unsafe = nodes.some(node => forbiddenNode(node) ||
    node.tagName === 'style' && remoteCss(contents(node)) ||
    node.attrs?.some(attribute => !localAttribute(node, attribute.name, attribute.value) ||
      attribute.name === 'style' && remoteCss(attribute.value)));
  const cssBalanced = (css.match(/\{/g) ?? []).length === (css.match(/\}/g) ?? []).length;
  return [
    { name: 'HTML разбирается без ошибок', ok: Boolean(html.trim()) && !errors.length, detail: errors.slice(0, 5).join(', ') || 'Разметка прочитана HTML-парсером' },
    { name: 'Заголовок, язык и мобильный viewport', ok: Boolean(tags('title').some(contents) && attr(tags('html')[0], 'lang') && tags('meta').some(node => attr(node, 'name') === 'viewport')), detail: 'Проверены title, lang и meta viewport' },
    { name: 'У страницы есть main и один h1', ok: tags('main').length === 1 && tags('h1').length === 1 && Boolean(contents(tags('h1')[0])), detail: 'Ориентир и заголовок первого уровня' },
    { name: 'Таблица стилей подключена', ok: tags('link').some(node => attr(node, 'rel') === 'stylesheet' && attr(node, 'href') === 'styles.css') && cssBalanced && Boolean(css.trim()), detail: 'Проверены ссылка, наличие стилей и баланс скобок' },
    { name: 'Якорные ссылки ведут к разделам', ok: !broken.length && new Set(ids).size === ids.length, detail: broken.length ? broken.join(', ') : 'Проверены цели ссылок и уникальность ID' },
    { name: 'Страница соответствует статическому режиму', ok: !unsafe && !remoteCss(css), detail: 'Проверены активные элементы, обработчики событий и внешние ресурсы в CSS' },
  ];
}

const escapeHtml = text => String(text).replace(/[&<>"']/g, letter => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letter]);
const colors = { фиолетовый: '#c3b6ff', синий: '#9fcaff', зелёный: '#b2e5ae', зеленый: '#b2e5ae', красный: '#ffb5ab', белый: '#f2f2f2', оранжевый: '#ffcb95' };

export function buildTemplate(projectName, task, current) {
  const keys = { заголовок: 'title', описание: 'description', цвет: 'color', кнопка: 'button', контакты: 'contact' };
  const options = {};
  const fields = /(?:^|[.;\n])\s*(Заголовок|Описание|Цвет|Кнопка|Контакты)\s*:\s*(.*?)(?=[.;\n]\s*(?:Заголовок|Описание|Цвет|Кнопка|Контакты)\s*:|$)/gisu;
  for (const match of task.matchAll(fields)) {
    options[keys[match[1].toLowerCase()]] = match[2].trim().replace(/\.$/, '');
  }
  if (!Object.keys(options).length && /исправ|почини|восстанов/i.test(task)) {
    throw new Error('Для автоматического исправления произвольной ошибки подключите Ollama. Здесь можно исправить код в редакторе и повторить тесты.');
  }
  const accent = colors[options.color?.toLowerCase()] ?? (/^#[a-f0-9]{6}$/i.test(options.color ?? '') ? options.color : '#c3b6ff');
  const title = options.title || projectName;
  const description = options.description || (task.split(/[.\n]/)[0].endsWith(':') ? title : task.split(/[.\n]/)[0]);
  const html = starter['index.html']
    .replaceAll('Studio North', () => escapeHtml(projectName))
    .replace('Делаем сложное<br>простым.', () => escapeHtml(title))
    .replace('Проектируем сайты и цифровые продукты для команд, которые хотят выделяться.', () => escapeHtml(description))
    .replace('Обсудить проект', () => escapeHtml(options.button || 'Связаться'))
    .replace('Расскажите, над чем вы работаете.', () => escapeHtml(options.contact || 'Расскажите, над чем вы работаете.'));
  if (current && /исправ|почини/i.test(task)) {
    let source = current['index.html'] ?? '';
    if (options.title) source = source.replace(/(<h1\b[^>]*>)[\s\S]*?(<\/h1>)/i, (_, start, end) => start + escapeHtml(title) + end);
    if (options.button) source = source.replace(/(<a\b[^>]*class="button"[^>]*>)[\s\S]*?(<\/a>)/i, (_, start, end) => start + escapeHtml(options.button) + end);
    if (!options.title && !options.button && !options.color) throw new Error('В режиме правки шаблон поддерживает заголовок, цвет и кнопку. Для других изменений откройте редактор или подключите Ollama.');
    if (options.title && !source.includes(escapeHtml(title)) || options.button && !source.includes(escapeHtml(options.button))) throw new Error('В исходнике не найден элемент шаблона для указанной правки.');
    let css = current['styles.css'] ?? '';
    if (options.color) {
      const updated = css.replace(/(\.button\s*\{[^}]*?\bbackground\s*:\s*)#[\da-f]{6}/i, (_, prefix) => prefix + accent);
      if (updated === css && !css.includes(accent)) throw new Error('В таблице стилей не найден цвет кнопки шаблона.');
      css = updated;
    }
    return { ...current, 'index.html': source, 'styles.css': css };
  }
  return { 'index.html': html, 'styles.css': starter['styles.css'].replace('#c3b6ff', accent), 'README.md': '# ' + projectName + '\n\nСтатический сайт. Откройте index.html вместе с styles.css.\n' };
}

export function preview(files) {
  const tree = parse(files['index.html'] ?? '');
  for (const node of flat(tree)) {
    if (node.childNodes) node.childNodes = node.childNodes.filter(child => !forbiddenNode(child) && child.tagName !== 'link');
    if (node.attrs) node.attrs = node.attrs.filter(attribute => localAttribute(node, attribute.name, attribute.value));
    const anchor = node.tagName === 'a' && node.attrs.find(attribute => attribute.name === 'href');
    if (anchor) anchor.value = 'about:srcdoc' + anchor.value;
  }
  const style = (files['styles.css'] ?? '').replace(/<\/style/gi, '<\\/style');
  const rules = parseFragment('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; form-action \'none\'; base-uri \'none\'"><style>' + style + '</style>');
  flat(tree).find(node => node.tagName === 'head').childNodes.unshift(...rules.childNodes);
  return serialize(tree);
}

