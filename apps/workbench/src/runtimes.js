// Curated open-source coding runtimes. Catalog only: no server-side execution.
export const codingRuntimes = Object.freeze([
  {id:'opencode',name:'OpenCode',repo:'https://github.com/anomalyco/opencode',license:'MIT',mode:'CLI',strength:'Модели разных провайдеров и локальные модели',requires:'Изолированный Node-исполнитель и модель'},
  {id:'openhands',name:'OpenHands',repo:'https://github.com/OpenHands/OpenHands',license:'MIT',mode:'Agent Canvas / сервер',strength:'Автономная разработка и управление агентами',requires:'Отдельный защищённый агент-сервер'},
  {id:'aider',name:'Aider',repo:'https://github.com/Aider-AI/aider',license:'Apache-2.0',mode:'CLI',strength:'Правки файлов и Git-коммиты',requires:'Изолированный Python-исполнитель и модель'},
  {id:'cline',name:'Cline',repo:'https://github.com/cline/cline',license:'Apache-2.0',mode:'IDE / CLI',strength:'Работа с кодом и инструментами',requires:'Совместимая среда выполнения и модель'},
  {id:'goose',name:'goose',repo:'https://github.com/block/goose',license:'Apache-2.0',mode:'CLI / desktop',strength:'Инструменты и MCP',requires:'Изолированный исполнитель и модель'},
  {id:'codex',name:'Codex CLI',repo:'https://github.com/openai/codex',license:'Apache-2.0',mode:'CLI',strength:'Автоматизация инженерных задач',requires:'Изолированный исполнитель и доступ к модели'},
  {id:'gemini',name:'Gemini CLI',repo:'https://github.com/google-gemini/gemini-cli',license:'Apache-2.0',mode:'CLI',strength:'Инструменты и работа с проектами',requires:'Изолированный исполнитель и доступ к модели'},
]);
export function catalogStatus() {
  return {integration:'catalog-only',connected:[],executionAvailable:false,runtimes:codingRuntimes};
}
