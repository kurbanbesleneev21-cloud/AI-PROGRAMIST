// Serverless AI coding adapter. Provider list adapted from the user's NEURO DSK
// provider catalog; secrets remain in Vercel environment variables.
const SYSTEM = 'You are a professional static website developer. Return ONLY a JSON object with plan (array of short strings) and files (object with index.html and styles.css strings). Produce a complete, visually polished, responsive Russian-language HTML/CSS site for the user request. Include doctype, lang, viewport, title, main, h1, relative styles.css link. Use no scripts, forms, external URLs, imports, CSS url(), inline SVG, or external assets. All navigation anchors must target real IDs. No markdown.';
const providers = [
  {id:'groq',env:'GROQ_API_KEY',url:'https://api.groq.com/openai/v1/chat/completions',model:'llama-3.3-70b-versatile'},
  {id:'cerebras',env:'CEREBRAS_API_KEY',url:'https://api.cerebras.ai/v1/chat/completions',model:'gpt-oss-120b'},
  {id:'openrouter',env:'OPENROUTER_API_KEY',url:'https://openrouter.ai/api/v1/chat/completions',model:'openrouter/free'},
  {id:'pollinations',env:'POLLINATIONS_API_KEY',url:'https://text.pollinations.ai/openai',model:'openai'},
];
function reply(res,status,body){res.status(status).setHeader('Content-Type','application/json; charset=utf-8').setHeader('Cache-Control','no-store').end(JSON.stringify(body));}
function validFiles(files){
 if(!files||typeof files!=='object')return false;
 const html=files['index.html'],css=files['styles.css'];
 if(typeof html!=='string'||typeof css!=='string'||html.length>24000||css.length>24000)return false;
 if(!/<!doctype html/i.test(html)||!/<main[\\s>]/i.test(html)||!/<h1[\\s>]/i.test(html)||!/styles\\.css/i.test(html))return false;
 if(/<script[\\s>]|<form[\\s>]|<iframe[\\s>]|<svg[\\s>]|<object[\\s>]|<embed[\\s>]|on(?:click|load|error)\\s*=/i.test(html))return false;
 if(/@import|url\\s*\\(/i.test(css))return false;
 return true;
}
function parseModel(text){
 const cleaned=String(text||'').replace(/^\\s*```(?:json)?/i,'').replace(/```\\s*$/,'').trim();
 const obj=JSON.parse(cleaned);
 if(!validFiles(obj.files))throw new Error('Model returned invalid HTML/CSS');
 return {plan:Array.isArray(obj.plan)?obj.plan.slice(0,5).map(String):['Создать проект','Проверить исходники'],files:obj.files};
}
export default async function handler(req,res){
 if(req.method!=='POST')return reply(res,405,{detail:'Method not allowed'});
 if(req.headers.origin&&req.headers.origin!==`https://${req.headers.host}`)return reply(res,403,{detail:'Origin mismatch'});
 const body=req.body;
 if(!body||typeof body!=='object'||typeof body.task!=='string'||!body.task.trim()||body.task.length>2400||typeof body.name!=='string'||body.name.length>64)return reply(res,422,{detail:'Некорректное задание.'});
 if(Buffer.byteLength(JSON.stringify(body))>100000)return reply(res,413,{detail:'Слишком большой запрос.'});
 if(/-----BEGIN [A-Z ]*PRIVATE KEY-----|\\b(?:ghp_|sk-)[a-zA-Z0-9_-]{16,}/.test(JSON.stringify(body)))return reply(res,422,{detail:'Удалите секретные ключи из задания.'});
 const messages=[{role:'system',content:SYSTEM},{role:'user',content:JSON.stringify({name:body.name,task:body.task,files:body.files||{},diagnostics:body.diagnostics||[]})}];
 const failures=[];
 for(const provider of providers){
  const key=process.env[provider.env];
  if(provider.id!=='pollinations'&&!key)continue;
  try{
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),24000);
   let response;
   try{response=await fetch(provider.url,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},body:JSON.stringify({model:provider.model,messages,temperature:0.2,max_tokens:3500,stream:false}),signal:controller.signal,redirect:'error'});}finally{clearTimeout(timer);}
   if(!response.ok){failures.push(provider.id+': HTTP '+response.status);continue;}
   const raw=await response.text();if(raw.length>180000)throw new Error('Response too large');
   const json=JSON.parse(raw);const result=parseModel(json.choices?.[0]?.message?.content);
   return reply(res,200,{...result,model:provider.model,provider:provider.id,inputTokens:json.usage?.prompt_tokens??null,outputTokens:json.usage?.completion_tokens??null});
  }catch(e){failures.push(provider.id+': '+(e.name==='AbortError'?'timeout':'invalid response'));}
 }
 return reply(res,503,{detail:'Бесплатные модели сейчас не ответили. Выберите Web Builder или попробуйте позже.',attempted:failures.map(x=>x.split(':')[0])});
}
