import './style.css';
import { createIcons, Activity, Archive, ArrowDownToLine, ArrowRight, Bot, Boxes, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleDot, Code2, Command, Cpu, Database, Eye, FileCode2, FileText, FlaskConical, Folder, FolderOpen, GitCompare, GitFork, Layers3, LayoutDashboard, PanelLeft, Play, Plus, RotateCcw, Save, Settings, SquareTerminal, Workflow, X } from 'lucide';
import { zipSync, strToU8 } from 'fflate';
import { builders, buildTemplate, defaultTask, paths, preview, starter } from './engine.js';
import { cloudRequest, engineRequest } from './settings.js';
import { agentRoles, planAgents } from './agents.js';
import { codingRuntimes } from './runtimes.js';
import { addProjectFile, fileLanguage, projectPaths } from './project-files.js';

const icons = { Activity, Archive, ArrowDownToLine, ArrowRight, Bot, Boxes, Check, ChevronDown, ChevronRight, CircleAlert, CircleCheck, CircleDot, Code2, Command, Cpu, Database, Eye, FileCode2, FileText, FlaskConical, Folder, FolderOpen, GitCompare, GitFork, Layers3, LayoutDashboard, PanelLeft, Play, Plus, RotateCcw, Save, Settings, SquareTerminal, Workflow, X };
const icon = name => '<i data-lucide="' + name + '" aria-hidden="true"></i>';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const now = () => new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const storeKey = 'titan-engine-workbench-v1';
const record = () => ({ id: crypto.randomUUID(), name: 'Studio North', files: { ...starter }, runs: [], snapshots: [], revision: 0, updated: Date.now() });
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(storeKey));
    if (Array.isArray(saved?.projects) && saved.projects.length) return saved;
  } catch { /* A blocked or empty browser store still permits a live session. */ }
  const project = record();
  return { projects: [project], selected: project.id, api: '' };
}
const data = load();
let project = data.projects.find(item => item.id === data.selected) ?? data.projects[0];
let section = 'Workspace';
let tab = 'editor';
let file = projectPaths(project.files)[0] ?? paths[0];
let bottom = 'terminal';
let task = defaultTask;
let agentTask = '';
let agentPlan = null;
let builder = 'template';
let connection = { url: data.api || '/api', token: '' };
let cloud = { token: '', providers: [], anonymous: false };
let online = '';
let drawer = false;
let viewport = 'desktop';
let running = false;
let live = null;
let transient = [];
let currentEditor;
let currentTerminal;
let readonlyEditor;
let resizeTerminal;
let validationWorker;
let paintId = 0;
const nav = [
  ['Dashboard', 'LayoutDashboard'], ['Projects', 'Folder'], ['Workspace', 'Code2'], ['AI Agents', 'Bot'], ['Model Hub', 'Cpu'],
  ['Deployments', 'Layers3'], ['Testing', 'FlaskConical'], ['Memory', 'Database'], ['Settings', 'Settings'],
];
const app = document.querySelector('#app');

function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify({ ...data, selected: project.id }));
    return true;
  } catch {
    if (!transient.some(item => item.message.startsWith('Хранилище'))) transient.push({ time: now(), message: 'Хранилище браузера недоступно или заполнено. Экспортируйте проект перед закрытием.' });
    return false;
  }
}
const glyph = path => path.endsWith('.html') ? 'html-file' : path.endsWith('.css') ? 'css-file' : 'text-file';
const runInfo = () => live ?? project.runs[0];
function log(message) {
  const event = { time: now(), message };
  if (live) live.events.push(event);
  else transient.push(event);
}
function latestChecks() {
  const run = runInfo();
  return run?.revision === project.revision || live ? run?.checks ?? [] : [];
}
const showTime = value => new Date(value).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });
const button = (action, label, symbol, cls = 'secondary', extra = '') => '<button type="button" class="' + cls + '" data-action="' + action + '" ' + extra + '>' + (symbol ? icon(symbol) : '') + esc(label) + '</button>';
const blank = (symbol, title, body) => '<div class="blank"><span class="blank-icon">' + icon(symbol) + '</span><h3>' + esc(title) + '</h3><p>' + esc(body) + '</p></div>';
const count = () => Object.keys(project.files).length;

function side() {
  return '<aside class="sidebar ' + (drawer ? 'is-open' : '') + '"><div class="brand"><div class="logo" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M5 7h22v5H18.5v13h-5V12H5V7Z" fill="currentColor"/><path d="M5 16h5v5H5v-5Zm17 0h5v5h-5v-5Z" fill="currentColor" opacity=".54"/></svg></div><div><strong>TITAN<span> ENGINE</span></strong><small>ENGINEERING STUDIO</small></div></div>' +
    '<div class="side-main"><span class="side-label">РАБОЧАЯ СРЕДА</span><nav aria-label="Основное меню">' +
    nav.map(([label, symbol]) => '<button type="button" data-nav="' + label + '" ' + (label === section ? 'aria-current="page"' : '') + '>' + icon(symbol) + '<span>' + label + '</span>' + (label === section ? '<span class="nav-dot"></span>' : '') + '</button>').join('') +
    '</nav></div><div class="side-bottom"><span class="avatar">T</span><div><strong>Личная среда</strong><small>Хранилище браузера</small></div><button type="button" class="icon-button" data-nav="Settings" aria-label="Настройки">' + icon('Settings') + '</button></div></aside>';
}
function topbar() {
  return '<header class="topbar"><div class="crumb"><button type="button" class="icon-button mobile-nav" data-action="menu" aria-label="Открыть меню">' + icon('PanelLeft') + '</button>' + icon(section === 'Workspace' ? 'FolderOpen' : nav.find(row => row[0] === section)[1]) +
    '<span>' + esc(section) + '</span>' + (section === 'Workspace' ? icon('ChevronRight') + '<strong>' + esc(project.name) + '</strong>' : '') +
    '</div><div class="top-actions"><span class="status"><i></i>' + (online ? 'Ollama онлайн' : 'Локальная среда') + '</span>' +
    button('export', 'Экспорт', 'ArrowDownToLine', 'secondary export-button') + button('new', 'Новый проект', 'Plus', 'primary new-button', running ? 'disabled' : '') + '</div></header>';
}
function workspaceHeader() {
  return '<div class="workspace-heading"><div class="project-title"><span class="project-mark">' + icon('Boxes') + '</span><div><h1>' + esc(project.name) + '</h1><div class="project-meta"><span>Веб-проект</span><span class="separator"></span><span>' + count() + ' файла</span></div></div></div><div class="project-actions">' +
    '<button type="button" class="secondary icon-button" data-action="new-file" aria-label="Добавить файл" title="Добавить файл" ' + (running ? 'disabled' : '') + '>' + icon('Plus') + '</button>' +
    button('test', 'Запустить тесты', 'Play', 'secondary', running || !count() ? 'disabled' : '') + '</div></div>';
}
function fileTree() {
  return '<aside class="explorer"><div class="explorer-title"><span>ПРОВОДНИК</span>' + icon('FolderOpen') + '</div><div class="root-folder">' + icon('ChevronDown') + icon('Folder') + '<span>' + esc(project.name) + '</span></div>' +
    projectPaths(project.files).map(path => '<button type="button" class="file-row ' + (path === file ? 'selected' : '') + '" data-file="' + esc(path) + '" title="' + esc(path) + '"><span class="' + glyph(path) + '">' + icon(path.endsWith('md') ? 'FileText' : 'FileCode2') + '</span><span class="file-name">' + esc(path) + '</span></button>').join('') +
    (!count() ? '<p class="no-files">Запустите агента или добавьте файл вручную.</p>' : '') + '</aside>';
}
function toolTabs() {
  return '<div class="tools" aria-label="Режим просмотра">' + [
    ['editor', 'Редактор', 'Code2'], ['preview', 'Предпросмотр', 'Eye'], ['diff', 'Изменения', 'GitCompare'], ['tests', 'Тесты', 'FlaskConical'],
  ].map(([key, title, symbol]) => '<button type="button" class="' + (key === tab ? 'active' : '') + '" data-tab="' + key + '">' + icon(symbol) + title + '</button>').join('') + '</div>';
}
function checksMarkup(checks) {
  return checks.length ? '<div class="checks-list">' + checks.map(check => '<div class="check-row"><span class="' + (check.ok ? 'good' : 'bad') + '">' + icon(check.ok ? 'CircleCheck' : 'CircleAlert') + '</span><div><strong>' + esc(check.name) + '</strong><small>' + esc(check.detail) + '</small></div><span class="check-label ' + (check.ok ? 'good' : 'bad') + '">' + (check.ok ? 'PASS' : 'FAIL') + '</span></div>').join('') + '</div>' : blank('FlaskConical', 'Тесты ещё не запущены', 'Запустите проверки проекта, чтобы увидеть результаты.');
}
function editorPanel() {
  if (tab === 'tests') return (runInfo()?.rejectedCandidate && latestChecks().length ? '<p class="check-note">Проверялся кандидат агента. Исходники остались прежними.</p>' : '') + checksMarkup(latestChecks());
  if (!count()) return blank('Code2', 'Рабочая область готова', 'Запустите агента, чтобы создать исходники веб-проекта.');
  if (tab === 'preview') return '<div class="preview-zone"><div class="preview-tools"><span>' + icon('Eye') + ' index.html</span><div>' + button('desktop', 'Десктоп', '', viewport === 'desktop' ? 'selected' : '') + button('phone', 'Телефон', '', viewport === 'phone' ? 'selected' : '') + '</div></div><iframe class="' + viewport + '" sandbox="" referrerpolicy="no-referrer" title="Предпросмотр проекта"></iframe></div>';
  if (tab === 'diff' && !project.snapshots.length) return blank('GitCompare', 'Изменений пока нет', 'После записи исходников здесь будет сравнение с предыдущей версией.');
  return '<div class="file-tabs">' + projectPaths(project.files).map(path => '<button type="button" class="' + (path === file ? 'active' : '') + '" data-file="' + esc(path) + '"><span class="' + glyph(path) + '">' + icon(path.endsWith('md') ? 'FileText' : 'FileCode2') + '</span>' + esc(path) + '</button>').join('') + '</div><div id="editor" aria-label="Редактор кода"><textarea id="fallback-editor" spellcheck="false" aria-label="Исходный код">' + esc(project.files[file]) + '</textarea></div><div class="editor-status"><span>' + icon('GitFork') + ' workspace</span><span>' + esc(file.split('.').at(-1).toUpperCase()) + ' <b>UTF-8</b></span></div>';
}
function consolePanel() {
  const events = [...(runInfo()?.events ?? []), ...transient];
  return '<section class="console"><div class="console-tabs">' + [['terminal','Терминал','SquareTerminal'], ['logs','Логи','Activity'], ['diagnostics','Диагностика','CircleAlert']].map(([key,title,symbol]) => '<button class="' + (key === bottom ? 'active' : '') + '" type="button" data-bottom="' + key + '">' + icon(symbol) + title + '</button>').join('') + '</div>' +
    (bottom === 'terminal' ? '<div id="terminal" aria-label="Терминал TITAN"><p>titan › help</p></div>' :
      bottom === 'logs' ? '<div class="log-list">' + (events.length ? events.map(event => '<p><time>' + esc(event.time) + '</time>' + esc(event.message) + '</p>').join('') : '<p>Операций пока нет.</p>') + '</div>' :
        '<div class="log-list">' + (latestChecks().length ? latestChecks().filter(check => !check.ok).map(check => '<p>' + esc(check.name + ' · ' + check.detail) + '</p>').join('') || '<p>Проверки не обнаружили ошибок.</p>' : '<p>Запустите проверки для диагностики.</p>') + '</div>') + '</section>';
}
function agentPanel() {
  const active = runInfo();
  const state = live ? (running ? 'В работе' : live.failed ? 'Ошибка' : 'Готов') : active?.failed ? 'Ошибка' : active ? 'Завершено' : 'Ожидает';
  const phases = active?.plan ?? (builder === 'template'
    ? ['Прочитать требования к странице', 'Создать HTML и CSS из шаблона', 'Проверить историю и разметку']
    : ['Изучить задачу и выбранные файлы', 'Запросить план и исходники у модели', 'Проверить и при ошибках повторить']);
  return '<aside class="agent-panel"><div class="agent-head"><span class="agent-head-icon">' + icon('Workflow') + '</span><div><h2>Оркестратор</h2><small>Разработка веб-проекта</small></div><span class="agent-signal ' + (running ? 'signal-live' : '') + '"></span></div>' +
    '<div class="agent-body"><div class="agent-section"><div class="agent-label"><span>ИСПОЛНИТЕЛЬ</span><span class="agent-state">' + esc(state) + '</span></div>' +
    '<div class="executor"><span>' + icon('Bot') + '</span><div><strong>Web Agent</strong><small>' + esc(builders[builder].summary) + '</small></div></div></div>' +
    '<div class="agent-section plan"><div class="agent-label"><span>ПЛАН ВЫПОЛНЕНИЯ</span>' + icon('CircleDot') + '</div>' +
    '<ol>' + phases.map((phase, index) => '<li class="' + (active && index < active.progress ? 'complete' : '') + '"><span>' + (active && index < active.progress ? icon('Check') : String(index + 1).padStart(2, '0')) + '</span>' + esc(phase) + '</li>').join('') + '</ol></div>' +
    '<form id="task-form" class="task-form"><label for="brief">ЗАДАЧА АГЕНТУ</label><textarea required maxlength="2400" id="brief" placeholder="Опишите веб-проект…" ' + (running ? 'disabled' : '') + '>' + esc(task) + '</textarea><label class="sr-only" for="builder">Исполнитель</label><select id="builder" ' + (running ? 'disabled' : '') + '><option value="template">Web Builder · шаблон</option><option value="cloud" ' + (builder === 'cloud' ? 'selected' : '') + '>NEURO CORE · облачные модели</option><option value="ollama" ' + (builder === 'ollama' ? 'selected' : '') + '>Ollama · Qwen Coder</option></select>' +
    '<button type="submit" class="primary run-button" ' + (running ? 'disabled' : '') + '>' + icon('Play') + (running ? 'Выполняется…' : 'Запустить агента') + icon('ArrowRight') + '</button>' +
    (active?.error ? '<p class="run-error" role="alert">' + esc(active.error) + '</p>' : '') +
    (builder === 'cloud' && !cloud.token && !cloud.anonymous || builder === 'ollama' && !connection.token ? '<button type="button" class="secondary" data-nav="Settings">Настроить модель</button>' : '') +
    '</form></div></aside>';
}
function reports() {
  const history = project.runs;
  return history.length ? '<div class="checks-list">' + history.map(run => '<div class="check-row"><span class="' + (run.failed ? 'bad' : 'good') + '">' + icon(run.failed ? 'CircleAlert' : 'CircleCheck') + '</span><div><strong>' + esc(run.kind) + '</strong><small>' + esc(showTime(run.at)) + ' · ' + run.checks.filter(check => check.ok).length + '/' + run.checks.length + ' проверок</small></div></div>').join('') + '</div>' : blank('Activity', 'История пока пуста', 'Запуски агента и проверки сохраняются в рабочей области.');
}
function pageContent() {
  if (section === 'Workspace') return '<main class="workspace" id="main">' + workspaceHeader() + '<div class="work-grid"><div class="main-work"><section class="ide">' + fileTree() + '<div class="editor-area">' + toolTabs() + editorPanel() + '</div></section>' + consolePanel() + '</div>' + agentPanel() + '</div></main>';
  let content = '';
  if (section === 'Dashboard') content = '<div class="metrics"><article><span>Проекты</span><strong>' + data.projects.length + '</strong></article><article><span>Запуски</span><strong>' + data.projects.reduce((total, item) => total + item.runs.length, 0) + '</strong></article><article><span>Активные задачи</span><strong>' + (running ? 1 : 0) + '</strong></article></div><h2>Последние операции · ' + esc(project.name) + '</h2>' + reports();
  if (section === 'Projects') content = '<div class="card-grid">' + data.projects.map(item => '<button type="button" class="detail-card project-card" data-open="' + item.id + '" ' + (running ? 'disabled' : '') + '><span class="project-mark">' + icon('Boxes') + '</span><strong>' + esc(item.name) + '</strong><small>HTML / CSS · ' + Object.keys(item.files).length + ' файла</small>' + icon('ArrowRight') + '</button>').join('') + '</div>';
  if (section === 'AI Agents') content = '<div class="detail-card"><span class="project-mark">' + icon('Workflow') + '</span><h2>Команда TITAN · 12 ролей</h2><p>Локальный планировщик работает без сервера. Он распределяет задачи, но не запускает агентов и не изменяет файлы.</p><form id="agent-plan-form"><label for="agent-task">Задача для команды</label><textarea id="agent-task" maxlength="2400" required placeholder="Например: создай сайт с API, базой данных и тестами">' + esc(agentTask) + '</textarea><button type="submit" class="primary">' + icon('Workflow') + 'Составить план</button></form></div>' +
    '<div class="card-grid">' + agentRoles.map(role => '<article class="detail-card"><strong>' + esc(role.name) + '</strong><p>' + esc(role.scope) + '</p><small>Роль планирования · выполнение не подключено</small></article>').join('') + '</div>' +
    '<h2>Бесплатные open-source программисты · каталог интеграций</h2><p>Программы имеют открытый исходный код, но запуск и модели могут потребовать вычислительные ресурсы или оплату API. Статус: ещё не подключены.</p><div class="card-grid">' + codingRuntimes.map(runtime => '<article class="detail-card"><strong>' + esc(runtime.name) + '</strong><p>' + esc(runtime.strength) + '</p><small>' + esc(runtime.license + ' · ' + runtime.mode) + '</small><p>' + esc('Для подключения: ' + runtime.requires) + '</p><a href="' + esc(runtime.repo) + '" target="_blank" rel="noopener noreferrer">Открыть GitHub ↗</a></article>').join('') + '</div>' +
    (agentPlan ? '<div class="detail-card"><h2>План команды</h2><p>Статус: только планирование · исполнитель не подключён</p>' + agentPlan.steps.map(step => '<p><strong>' + esc(step.agent) + '</strong> · ' + esc(step.action) + ' · ' + esc(step.status) + '</p>').join('') + '</div>' : '');
  if (section === 'Model Hub') content = '<div class="card-grid">' + Object.entries(builders).map(([key, value]) => '<article class="detail-card"><span class="project-mark">' + icon(key === 'ollama' ? 'Cpu' : 'Code2') + '</span><h2>' + esc(value.label) + '</h2><p>' + esc(value.detail) + '</p>' + (key === 'ollama' ? '<p class="model-health">' + esc(online ? 'Доступна модель ' + online : 'Требуется подключение в Settings') + '</p>' : '') + button('model-' + key, 'Выбрать', 'ArrowRight', 'secondary', running ? 'disabled' : '') + '</article>').join('') + '</div>';
  if (section === 'Deployments') content = '<div class="detail-card"><span class="project-mark">' + icon('Archive') + '</span><h2>Пакет публикации</h2><p>Скачайте ZIP с исходниками выбранного веб-проекта. Статус публикации настраивается отдельно у хостинга.</p>' + button('export', 'Скачать ZIP', 'ArrowDownToLine', 'secondary', !count() ? 'disabled' : '') + '</div>';
  if (section === 'Testing') content = '<div class="subactions">' + button('test', 'Запустить тесты', 'Play', 'primary', running || !count() ? 'disabled' : '') + '</div>' + checksMarkup(latestChecks());
  if (section === 'Memory') content = '<h2>Снимки исходников · ' + esc(project.name) + '</h2>' + (project.snapshots.length ? '<div class="checks-list">' + project.snapshots.map((snapshot, index) => '<div class="check-row"><span>' + icon('Archive') + '</span><div><strong>' + esc(snapshot.reason) + '</strong><small>' + esc(showTime(snapshot.at)) + '</small></div>' + button('restore', 'Восстановить', 'RotateCcw', 'secondary', 'data-snapshot="' + index + '" ' + (running ? 'disabled' : '')) + '</div>').join('') + '</div>' : blank('Database', 'Снимков пока нет', 'Перед изменениями агент сохраняет предыдущую версию.')) + '<h2>Операции</h2>' + reports();
  if (section === 'Settings') content = '<form id="cloud-form" class="detail-card settings-card"><h2>Облачная генерация</h2><p>Токен доступа настроен в Vercel. Он действует в этой вкладке до перезагрузки.</p><label for="cloud-token">Токен облачной генерации TITAN</label><input id="cloud-token" type="password" autocomplete="off" maxlength="300" required><button type="submit" class="primary">Подключить облачную модель</button><p id="cloud-result" role="status">' + esc(cloud.providers.length ? 'Настроены ' + cloud.providers.map(item => item.id).join(', ') : '') + '</p></form>' +
    '<form id="settings-form" class="detail-card settings-card"><h2>Подключение Ollama</h2><p>Укажите адрес API сервера TITAN Engine. Токен хранится до перезагрузки страницы.</p><label for="api-address">Адрес API</label><input id="api-address" value="' + esc(connection.url) + '" placeholder="/api"><label for="api-token">Токен сервера TITAN</label><input id="api-token" type="password" autocomplete="off" value="' + esc(connection.token) + '" required><button type="submit" class="primary">' + icon('Activity') + 'Проверить подключение</button><p id="connection-result" role="status">' + esc(online ? 'Доступна модель ' + online : '') + '</p></form>';
  return '<main class="subpage" id="main"><div class="subheading"><span class="project-mark">' + icon(nav.find(row => row[0] === section)[1]) + '</span><h1>' + esc(section) + '</h1></div>' + content + '</main>';
}

function render() {
  const stamp = ++paintId;
  if (resizeTerminal) { resizeTerminal.disconnect(); resizeTerminal = null; }
  if (currentEditor) { currentEditor.dispose(); currentEditor = null; }
  if (readonlyEditor) { readonlyEditor(); readonlyEditor = null; }
  if (currentTerminal) { currentTerminal.dispose(); currentTerminal = null; }
  app.innerHTML = '<div class="shell">' + side() + '<div class="surface">' + topbar() + pageContent() + '</div></div>' +
    '<dialog id="project-dialog"><form id="project-form"><div class="dialog-head"><h2>Новый веб-проект</h2><button type="button" class="icon-button" data-action="close" aria-label="Закрыть">' + icon('X') + '</button></div><label for="project-name">Название проекта</label><input id="project-name" placeholder="Например, Atlas Studio" required maxlength="64" autofocus><button type="submit" class="primary">' + icon('Plus') + 'Создать проект</button></form></dialog>' +
    '<dialog id="file-dialog"><form id="file-form"><div class="dialog-head"><h2>Новый файл</h2><button type="button" class="icon-button" data-action="close" aria-label="Закрыть">' + icon('X') + '</button></div><label for="file-name">Путь к файлу</label><input id="file-name" placeholder="Например, src/app.py" required maxlength="140" autofocus><button type="submit" class="primary">' + icon('Plus') + 'Создать файл</button><p id="file-error" class="run-error" role="alert"></p></form></dialog>';
  createIcons({ icons });
  const frame = app.querySelector('iframe');
  if (frame) frame.srcdoc = preview(project.files);
  if (app.querySelector('#editor')) mountEditor(stamp);
  if (app.querySelector('#terminal')) mountTerminal(stamp);
}

function updateFile(path, value) {
  if (project.files[path] === value) return;
  project.files[path] = value;
  project.revision = (project.revision ?? 0) + 1;
  project.updated = Date.now();
  save();
}

async function mountEditor(stamp) {
  const editorHost = document.querySelector('#editor');
  const fallback = editorHost.querySelector('textarea');
  const value = project.files[file] ?? '';
  fallback.addEventListener('input', () => updateFile(file, fallback.value));
  fallback.readOnly = running || tab === 'diff';
  if (tab === 'diff') fallback.value = 'Предыдущая версия\n' + (project.snapshots[0].files[file] ?? '') + '\n\nТекущая версия\n' + value;
  try {
    const { monaco } = await import('./monaco.js');
    if (stamp !== paintId || document.activeElement === fallback) return;
    fallback.remove();
    const language = fileLanguage(file);
    const options = { theme: 'titan-dark', automaticLayout: true, minimap: { enabled: false }, fontSize: 13, fontFamily: '"SFMono-Regular", Consolas, monospace', lineHeight: 22, padding: { top: 14 }, scrollBeyondLastLine: false, renderLineHighlight: 'all', wordWrap: 'on', accessibilitySupport: 'auto', editContext: false, ariaLabel: 'Редактор исходного кода', readOnly: running, scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 } };
    if (tab === 'diff') {
      currentEditor = monaco.editor.createDiffEditor(editorHost, { ...options, readOnly: true, renderSideBySide: false });
      const original = monaco.editor.createModel(project.snapshots[0].files[file] ?? '', language);
      const modified = monaco.editor.createModel(value, language);
      currentEditor.setModel({ original, modified });
      readonlyEditor = () => { original.dispose(); modified.dispose(); };
    } else {
      currentEditor = monaco.editor.create(editorHost, { ...options, value: fallback.value, language });
      const model = currentEditor.getModel();
      readonlyEditor = () => model.dispose();
      currentEditor.onDidChangeModelContent(() => {
        if (!running) updateFile(file, currentEditor.getValue());
      });
    }
  } catch (error) { console.error('Monaco:', error); }
}

async function mountTerminal(stamp) {
  try {
    const { openTerminal } = await import('./terminal.js');
    if (stamp !== paintId) return;
    const host = app.querySelector('#terminal');
    host.replaceChildren();
    const view = openTerminal(host, [...(runInfo()?.events ?? []), ...transient], handleCommand);
    currentTerminal = view.terminal;
    resizeTerminal = view.observer;
  } catch (error) { console.error('xterm:', error); }
}
function handleCommand(raw) {
  const command = raw.trim().replace(/\s+/g, ' ');
  if (command === 'test') { queueMicrotask(() => void runTests()); return 'Запрос получен.'; }
  if (command === 'ls') return projectPaths(project.files).join('\r\n') || 'Файлов пока нет.';
  if (command.startsWith('cat ')) {
    const path = command.slice(4);
    return projectPaths(project.files).includes(path) ? project.files[path].replace(/\r?\n/g, '\r\n') : 'Файл не найден.';
  }
  if (command === 'status') return runInfo() ? runInfo().kind + ' · ' + (runInfo().failed ? 'ошибка' : running ? 'в работе' : 'завершено') : 'Запусков пока нет.';
  return 'Команды: help, ls, cat <файл>, status, test, clear';
}

function validation(files) {
  return new Promise((resolve, reject) => {
    const worker = validationWorker ??= new Worker(new URL('./check.worker.js', import.meta.url), { type: 'module' });
    const timeout = setTimeout(() => end(new Error('Истекло время проверки.')), 15000);
    function end(error, checks) {
      clearTimeout(timeout);
      worker.onmessage = null;
      worker.onerror = null;
      if (error) {
        worker.terminate();
        validationWorker = undefined;
        reject(error);
      } else {
        resolve(checks);
      }
    }
    worker.onmessage = ({ data: response }) => end(response.error && new Error(response.error), response.checks);
    worker.onerror = () => end(new Error('Не удалось запустить проверки в Web Worker.'));
    worker.postMessage(files);
  });
}
function beginRun(kind, plan) {
  running = true;
  live = { kind, plan, at: Date.now(), progress: 0, events: [], checks: [], failed: false };
  transient = [];
  log('Запуск · ' + kind);
  render();
}
function finishRun() {
  live.revision = project.revision;
  project.runs.unshift(live);
  project.runs = project.runs.slice(0, 12);
  live = null;
  running = false;
  save();
  render();
}
function logChecks(checks) {
  for (const check of checks) log((check.ok ? 'PASS ' : 'FAIL ') + check.name);
  log('Итог · ' + checks.filter(check => check.ok).length + '/' + checks.length + ' проверок');
}
async function runTests() {
  if (running || !count()) return;
  beginRun('Проверка исходников', ['Проверить исходники веб-проекта']);
  try {
    live.checks = await validation(project.files);
    live.failed = live.checks.some(check => !check.ok);
    live.progress = 1;
    logChecks(live.checks);
  } catch (error) { live.failed = true; log(error.message); }
  if (section === 'Workspace') tab = 'tests';
  finishRun();
}
function writeFiles(next, reason) {
  project.snapshots.unshift({ at: Date.now(), files: { ...project.files }, reason });
  project.snapshots = project.snapshots.slice(0, 7);
  project.files = next;
  project.revision = (project.revision ?? 0) + 1;
  project.updated = Date.now();
  if (!Object.hasOwn(next, file)) file = projectPaths(next)[0] ?? paths[0];
  save();
}
async function runAgent() {
  if (running || !task.trim()) return;
  const prompt = task.trim();
  const chosen = builder;
  const plan = ['Изучить задачу и исходники', 'Подготовить HTML и CSS', 'Записать и проверить файлы'];
  beginRun(chosen === 'template' ? 'Web Builder · шаблон' : builders[chosen].label, plan);
  try {
    let candidate;
    let report = [];
    const attempts = chosen === 'ollama' || chosen === 'cloud' ? 2 : 1;
    for (let number = 1; number <= attempts; number++) {
      if (chosen === 'template') {
        log('Прочитаны поля задачи и применён веб-шаблон');
        candidate = buildTemplate(project.name, prompt, count() ? project.files : null);
      } else {
        if (chosen === 'ollama' && !connection.token) throw new Error('Откройте Settings и подключите сервер TITAN Engine.');
        if (chosen === 'cloud' && !cloud.token && !cloud.anonymous) {
          const status = await cloudRequest('');
          if (!status.anonymous) throw new Error('Подключите облачную модель в Settings или выберите Web Builder.');
          cloud = { token: '', providers: status.providers, anonymous: true };
        }
        log('Запрошена генерация · ' + builders[chosen].label + ' · попытка ' + number);
        render();
        const current = candidate ?? project.files;
        const files = Object.fromEntries(paths.filter(path => Object.hasOwn(current, path)).map(path => [path, current[path]]));
        const payload = { name: project.name, task: prompt, files, diagnostics: report.filter(check => !check.ok).map(check => check.name + ': ' + check.detail) };
        const response = chosen === 'cloud' ? await cloudRequest(cloud.token, payload) : await engineRequest(connection, '/generate', payload, AbortSignal.timeout(95000));
        candidate = Object.fromEntries(paths.filter(path => typeof response.files?.[path] === 'string').map(path => [path, response.files[path]]));
        if (!candidate['index.html'] || !candidate['styles.css']) throw new Error('Модель не вернула оба исходных файла.');
        live.plan = response.plan?.length ? response.plan.slice(0, 5) : plan;
        log('Получены исходники от модели ' + response.model + (response.provider ? ' · ' + response.provider : ''));
        if (Number.isInteger(response.inputTokens) && Number.isInteger(response.outputTokens)) log('Токены · ' + response.inputTokens + ' вход / ' + response.outputTokens + ' выход');
      }
      live.progress = Math.min(2, live.plan.length);
      log('Кандидат подготовлен · ' + Object.keys(candidate).join(', '));
      render();
      report = await validation(candidate);
      logChecks(report);
      live.checks = report;
      if (report.every(check => check.ok)) {
        writeFiles({ ...project.files, ...candidate }, 'Перед запуском агента');
        log('Записаны файлы · ' + Object.keys(candidate).join(', '));
        live.progress = live.plan.length;
        if (section === 'Workspace') tab = 'preview';
        break;
      }
      if (number === attempts) {
        live.failed = true;
        live.rejectedCandidate = true;
        log('Изменения не применены из-за ошибок проверок.');
        if (section === 'Workspace') tab = 'tests';
      }
    }
  } catch (error) {
    live.failed = true;
    live.error = error.name === 'TimeoutError' ? 'Истекло время ожидания модели. Повторите попытку.' : error.message;
    log(live.error);
    if (section === 'Workspace') bottom = 'logs';
  } finally { finishRun(); }
}
function exportProject() {
  if (!count()) return;
  const blob = new Blob([zipSync(Object.fromEntries(projectPaths(project.files).map(path => [path, strToU8(project.files[path])])))], { type: 'application/zip' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = (project.name.replace(/[^\p{L}\p{N}_-]+/gu, '-').replace(/^-|-$/g, '') || 'titan-project') + '.zip';
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

app.addEventListener('click', event => {
  const target = event.target.closest('button');
  if (!target) return;
  const { nav: next, action, tab: nextTab, file: nextFile, bottom: nextBottom, open, snapshot } = target.dataset;
  if (!next && !action && !nextTab && !nextFile && !nextBottom && !open) return;
  if (action === 'new') { app.querySelector('#project-dialog').showModal(); return; }
  if (action === 'new-file') { app.querySelector('#file-dialog').showModal(); return; }
  if (action === 'close') { target.closest('dialog')?.close(); return; }
  if (action === 'export') { exportProject(); return; }
  if (action === 'test') { void runTests(); return; }
  if (action === 'menu') drawer = !drawer;
  if (next) { section = next; drawer = false; }
  if (nextTab) tab = nextTab;
  if (nextFile) { file = nextFile; if (tab !== 'diff') tab = 'editor'; }
  if (nextBottom) bottom = nextBottom;
  if (action === 'workspace') section = 'Workspace';
  if (action === 'desktop' || action === 'phone') viewport = action;
  if (action?.startsWith('model-')) { builder = action.slice(6); section = 'Workspace'; }
  if (open) {
    project = data.projects.find(item => item.id === open);
    section = 'Workspace'; tab = 'editor'; file = projectPaths(project.files)[0] ?? paths[0]; transient = []; task = '';
    save();
  }
  if (action === 'restore') {
    const version = project.snapshots[Number(snapshot)];
    if (!version || !confirm('Восстановить этот снимок? Текущая версия будет сохранена в истории.')) return;
    writeFiles({ ...version.files }, 'Перед восстановлением снимка');
    log('Восстановлен снимок от ' + showTime(version.at));
  }
  render();
});
app.addEventListener('input', event => {
  if (event.target.id === 'brief') task = event.target.value;
  if (event.target.id === 'agent-task') agentTask = event.target.value;
});
app.addEventListener('change', event => {
  if (event.target.id === 'builder') { builder = event.target.value; render(); }
});
app.addEventListener('submit', async event => {
  event.preventDefault();
  if (event.target.id === 'file-form') {
    if (running) return;
    const input = app.querySelector('#file-name');
    try {
      const next = addProjectFile(project.files, input.value);
      writeFiles(next.files, 'Перед добавлением ' + next.path);
      file = next.path;
      tab = 'editor';
      render();
    } catch (error) {
      app.querySelector('#file-error').textContent = error.message;
    }
    return;
  }
  if (event.target.id === 'task-form') { void runAgent(); return; }
  if (event.target.id === 'agent-plan-form') {
    try { agentPlan = planAgents(agentTask); } catch (error) { agentPlan = { steps: [{ agent: 'master', action: error.message, status: 'blocked' }] }; }
    render(); return;
  }
  if (event.target.id === 'project-form') {
    const name = app.querySelector('#project-name').value.trim();
    if (!name || running) return;
    project = { ...record(), name, files: {} };
    data.projects.unshift(project);
    section = 'Workspace'; tab = 'editor'; file = paths[0]; transient = []; task = '';
    save(); render(); app.querySelector('#brief')?.focus();
  }
  if (event.target.id === 'settings-form') {
    const submitted = { url: app.querySelector('#api-address').value.trim() || '/api', token: app.querySelector('#api-token').value.trim() };
    const output = app.querySelector('#connection-result');
    output.textContent = 'Проверяю доступность…';
    try {
      const response = await engineRequest(submitted, '/models', undefined, AbortSignal.timeout(9000));
      if (!response.models?.[0]) throw new Error('Запустите Ollama и загрузите модель командой ollama pull qwen2.5-coder:1.5b.');
      online = response.models[0];
      connection = submitted; data.api = submitted.url; save(); render();
    } catch (error) { online = ''; output.textContent = error.message; }
  }
  if (event.target.id === 'cloud-form') {
    const token = app.querySelector('#cloud-token').value.trim();
    const output = app.querySelector('#cloud-result');
    output.textContent = 'Проверяю доступ…';
    try {
      const response = await cloudRequest(token);
      if (!response.configured) throw new Error('Облачная генерация пока не настроена в Vercel.');
      if (!response.authorized) throw new Error('Токен доступа TITAN неверный.');
      cloud = { token, providers: response.providers, anonymous: response.anonymous };
      builder = 'cloud';
      render();
    } catch (error) {
      output.textContent = error.message;
    }
  }
});

render();

