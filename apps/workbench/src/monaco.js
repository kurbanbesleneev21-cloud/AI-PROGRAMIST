import * as monaco from 'monaco-editor/editor/editor.api';
import EditorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import 'monaco-editor/languages/definitions/html/register';
import 'monaco-editor/languages/definitions/css/register';
import 'monaco-editor/languages/definitions/markdown/register';
import 'monaco-editor/languages/definitions/javascript/register';
import 'monaco-editor/languages/definitions/typescript/register';
import 'monaco-editor/languages/definitions/python/register';

self.MonacoEnvironment = { getWorker: () => new EditorWorker() };
monaco.editor.defineTheme('titan-dark', {
  base: 'vs-dark', inherit: true,
  rules: [{ token: 'tag', foreground: '8C9FF5' }, { token: 'attribute.name', foreground: 'BFABF4' }, { token: 'attribute.value', foreground: '84C9AD' }, { token: 'comment', foreground: '666B80' }, { token: 'delimiter.html', foreground: '6D789A' }],
  colors: { 'editor.background': '#101117', 'editor.foreground': '#D3D7E6', 'editorLineNumber.foreground': '#626781', 'editorLineNumber.activeForeground': '#BAC2DB', 'editor.lineHighlightBackground': '#151720', 'editorCursor.foreground': '#A795FF', 'editor.selectionBackground': '#36345B', 'editorIndentGuide.background1': '#252635' },
});
export { monaco };

