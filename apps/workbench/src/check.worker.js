import { validate } from './engine.js';
self.onmessage = message => {
  try { self.postMessage({ checks: validate(message.data) }); }
  catch (error) { self.postMessage({ error: String(error) }); }
};
