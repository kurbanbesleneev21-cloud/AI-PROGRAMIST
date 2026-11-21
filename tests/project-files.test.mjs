import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addProjectFile, fileLanguage, MAX_PROJECT_FILES, projectPaths, safeProjectPath } from '../apps/workbench/src/project-files.js';

test('creates portable nested paths and excludes system and secret paths', () => {
  for (const path of ['', '/src/a.py', '../a.py', 'src/../../x', 'src\\a.py', '.git/config', 'src/.env.local', 'src/__proto__', 'INDEX.HTML', 'index.html/script']) {
    assert.equal(safeProjectPath(path), false, path);
  }
  const newFile = addProjectFile({ 'index.html': 'test' }, '  src/server.py  ');
  assert.equal(newFile.path, 'src/server.py');
  assert.deepEqual(projectPaths(newFile.files), ['index.html', 'src/server.py']);
  assert.equal(safeProjectPath('.env.example'), true);
  assert.equal(fileLanguage(newFile.path), 'python');
  assert.equal(fileLanguage('plain.constructor'), 'plaintext');
});

test('rejects duplicate names, file-directory overlaps and exhausted capacity', () => {
  const files = { 'src/App.js': '', 'docs/readme.md': '' };
  for (const name of ['SRC/app.js', 'src', 'src/App.js/file']) {
    assert.throws(() => addProjectFile(files, name), /существует/);
  }
  const filled = Object.fromEntries(Array.from({ length: MAX_PROJECT_FILES }, (_, i) => ['src/file' + i + '.js', '']));
  assert.throws(() => addProjectFile(filled, 'src/overflow.js'), /до 64/);
});
