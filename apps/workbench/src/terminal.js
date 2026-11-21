import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';

const escapeControl = value => value.replace(/[\x00-\x1f\x7f-\x9f]/g, '');
export function openTerminal(host, events, commandHandler) {
  const terminal = new Terminal({
    fontFamily: '"SFMono-Regular", Consolas, monospace', fontSize: 12, cursorBlink: true, cursorStyle: 'bar',
    allowProposedApi: false, theme: { background: '#101117', foreground: '#B7BDD2', cursor: '#B1A2FF' },
    scrollback: 150, rows: 6,
  });
  terminal.open(host);
  const observer = new ResizeObserver(() => {
    terminal.resize(Math.max(24, Math.floor((host.clientWidth - 24) / 7.4)), Math.max(3, Math.floor((host.clientHeight - 22) / 15)));
  });
  observer.observe(host);
  terminal.writeln('Команды проекта · введите help');
  for (const event of events.slice(-30)) terminal.writeln('[' + escapeControl(event.time) + '] ' + escapeControl(event.message));
  const prompt = () => terminal.write('\x1b[38;5;147mtitan\x1b[0m › ');
  let current = '';
  prompt();
  terminal.onData(chunk => {
    if (chunk === '\r') {
      terminal.write('\r\n');
      if (current.trim() === 'clear') terminal.clear();
      else if (current.trim()) commandHandler(current).split('\r\n').forEach(line => terminal.writeln(escapeControl(line)));
      current = ''; prompt();
    } else if (chunk === '\u007f' && current.length) {
      current = current.slice(0, -1);
      terminal.write('\b \b');
    } else if (!chunk.includes('\x1b') && !chunk.includes('\r') && !chunk.includes('\n') && current.length + chunk.length < 200) {
      const text = escapeControl(chunk);
      current += text; terminal.write(text);
    }
  });
  return { terminal, observer };
}

