const priority = ['index.html', 'styles.css', 'README.md'];
const reserved = new Set(['.git', '.ssh', '__proto__', 'constructor', 'prototype']);
export const MAX_PROJECT_FILES = 64;

export function safeProjectPath(path) {
  if (typeof path !== 'string' || path.length > 140) return false;
  const lower = path.toLowerCase();
  if (priority.some(name => (lower === name.toLowerCase() && path !== name) || lower.startsWith(name.toLowerCase() + '/'))) return false;
  return path.split('/').every(segment => {
    const name = segment.toLowerCase();
    return /^[a-z0-9_.-]+$/i.test(segment) && segment.length <= 64 &&
      segment !== '.' && !segment.endsWith('.') && !reserved.has(name) &&
      (!name.startsWith('.env') || name === '.env.example');
  });
}

export function projectPaths(files) {
  const names = Object.keys(files).filter(path => safeProjectPath(path) && typeof files[path] === 'string');
  return [...priority.filter(path => names.includes(path)), ...names.filter(path => !priority.includes(path)).sort()];
}

export function addProjectFile(files, path) {
  const name = typeof path === 'string' ? path.trim() : '';
  if (!safeProjectPath(name)) throw new Error('Введите относительный путь, например src/app.js. Допустимы латинские буквы, цифры, точки, дефисы и подчёркивания.');
  const current = projectPaths(files);
  const lower = name.toLowerCase();
  if (current.some(existing => {
    const candidate = existing.toLowerCase();
    return candidate === lower || candidate.startsWith(lower + '/') || lower.startsWith(candidate + '/');
  })) throw new Error('Файл или каталог с этим путём уже существует.');
  if (current.length >= MAX_PROJECT_FILES) throw new Error('В проекте можно хранить до ' + MAX_PROJECT_FILES + ' файлов.');
  return { path: name, files: { ...files, [name]: '' } };
}

const languageByExtension = {
  html: 'html', css: 'css', md: 'markdown',
  js: 'javascript', mjs: 'javascript', jsx: 'javascript',
  ts: 'typescript', tsx: 'typescript',
  py: 'python',
};

export function fileLanguage(path) {
  const extension = path.split('.').at(-1).toLowerCase();
  return Object.hasOwn(languageByExtension, extension) ? languageByExtension[extension] : 'plaintext';
}
