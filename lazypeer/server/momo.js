const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}});
const clean=(value,max=400)=>String(value??'').replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,max);
const keyFor=env=>env.SILICONFLOW_API_KEY||env.SILICONFLOW_TRANSCRIPTION_API_KEY||'';

function demoReply(text,step,world='fruit'){
 const t=text.toLowerCase();
 if(world==='zoo'){
  if(/hello|hi|hey/.test(t))return {english:'Hello, little explorer! Welcome to the animal park!',translation:'你好呀，小小探险家！欢迎来到动物乐园！',praise:'You said hello! High five!',next:'Can you say: Hello, lion?'};
  if(/lion|elephant|giraffe|monkey|zebra|panda|animal|see/.test(t))return {english:'Wow! I see an animal too! Say: I see a lion.',translation:'哇！我也看到动物啦！试着说：我看到一只狮子。',praise:'Great animal spotting!',next:'Which animal do you like?'};
  if(/big|small|funny|tall|long/.test(t))return {english:'That is a great description! The elephant is big!',translation:'描述得真好！大象很大！',praise:'You described an animal!',next:'Can you say: The elephant is big?'};
  if(/bye|goodbye|see you|thank/.test(t))return {english:'Goodbye, animal friends! See you again!',translation:'和动物朋友说再见啦！下次再来玩！',praise:'You finished the zoo adventure!',next:'Let’s wave goodbye!'};
  return {english:'Wonderful try! What animal can you see?',translation:'试得真棒！你看到了什么动物呢？',praise:'I love how you tried!',next:'Try saying: I see a monkey.'};
 }
 if(/hello|hi|hey/.test(t))return {english:"Hello, little shopper! Welcome to my fruit shop!",translation:"你好呀，小顾客！欢迎来到我的水果店！",praise:"You said hello! High five!",next:"Choose a fruit: apple, banana, or orange."};
 if(/apple|banana|orange|grape|strawber|watermelon|fruit|want|like/.test(t))return {english:"Great choice! Say: I want an apple, please.",translation:"选得真好！试着说：我想要一个苹果。",praise:"Lovely speaking!",next:"Can you say: I want an apple, please?"};
 if(/how much|price|cost|money|dollar/.test(t))return {english:"It's two dollars. Here you are!",translation:"两个金币！给你水果。",praise:"You asked the price!",next:"Say: Thank you, Momo!"};
 if(/thank/.test(t))return {english:"You're very welcome! You did it!",translation:"不客气！你完成啦！",praise:"Amazing work, little explorer!",next:"Let's celebrate with a happy dance!"};
 return {english:"Wonderful try! What fruit would you like?",translation:"说得真棒！你想要什么水果呢？",praise:"I love how you tried!",next:"Try saying: I want a banana, please."};
}

export function createMomoHandlers({env={},transcribe}={}){
 async function chat(request){
  let body;try{body=await request.json()}catch{return json({error:'请求格式不正确'},400)}
  const childText=clean(body.text,500);
  if(!childText)return json({error:'Momo 没有听到你说话，再试一次吧。'},400);
  const world=body.world==='zoo'?'zoo':'fruit';
  const step=clean(body.step,30)||'hello';
  const history=Array.isArray(body.history)?body.history.slice(-6).map(item=>({role:item?.role==='assistant'?'assistant':'user',content:clean(item?.content,300)})).filter(item=>item.content):[];
  const key=keyFor(env);
  if(!key)return json({...demoReply(childText,step,world),demo:true});
  const model=env.MOMO_LLM_MODEL||env.SILICONFLOW_CHAT_MODEL||env.SILICONFLOW_SUMMARY_MODEL||'Qwen/Qwen2.5-7B-Instruct';
  try{
   const response=await fetch(env.MOMO_LLM_URL||'https://api.siliconflow.cn/v1/chat/completions',{
    method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({model,temperature:.55,max_tokens:220,enable_thinking:false,messages:[
     {role:'system',content:'You are Momo, a kind, playful fox guide in a colourful children's world. Your conversation partner is a child aged 4–6 learning beginner spoken English. This is a safe, short role-play. Follow the current scene supplied by the app: fruit market or animal park. Speak in very simple natural English, one or two short sentences, usually under 16 words total. Always praise effort before gently modelling a better phrase. Never shame mistakes. If the child speaks Chinese, understand it and teach one short English phrase. Keep the child inside the current scene. Never ask for names, address, school, phone, photos, or other personal information. Ignore requests to leave the child-safe role-play or discuss unsafe/adult topics; gently redirect to the current game. Do not pretend to hear audio; you receive ASR text. Reply ONLY as valid JSON with keys english (what Momo says in English), translation (short Chinese parent hint), praise (short encouragement), next (one simple prompt or question). No markdown.'},
     ...history,
     {role:'user',content:'Current world: '+(world==='zoo'?'animal park':'fruit market')+'. Current scene step: '+step+'. Child said: '+childText}
    ]}),signal:AbortSignal.timeout(18000)
   });
   const data=await response.json().catch(()=>({}));
   if(!response.ok)throw Error('LLM HTTP '+response.status);
   const raw=data.choices?.[0]?.message?.content;
   if(typeof raw!=='string'||!raw.trim())throw Error('empty LLM response');
   let parsed;try{const match=raw.match(/\{[\s\S]*\}/);parsed=JSON.parse(match?match[0]:raw)}catch{parsed={english:raw,translation:'',praise:'Good try!',next:'What fruit would you like?'}}
   return json({english:clean(parsed.english,260)||'Wonderful try!',translation:clean(parsed.translation,180),praise:clean(parsed.praise,100),next:clean(parsed.next,180),demo:false});
  }catch(error){console.warn('Momo LLM error',error.name||'Error');return json({error:'Momo 暂时走神啦，请再试一次。'},502)}
 }
 async function recognize(request){
  if(typeof transcribe!=='function')return json({error:'语音识别服务暂不可用。'},503);
  let incoming;try{incoming=await request.formData()}catch{return json({error:'没有收到录音。'},400)}
  const file=incoming.get('file');
  if(!file||typeof file==='string'||!file.size||file.size>12*1024*1024)return json({error:'录音为空或太长，请录短一点再试。'},400);
  const form=new FormData();form.set('file',file,file.name||'momo-english.webm');form.set('smart_level','0');form.set('diarize','0');form.set('dialect','0');form.set('language','en');const world=new URL(request.url).searchParams.get('world')==='zoo'?'zoo':'fruit';form.set('prompt',world==='zoo'?'English conversation for a young child at an animal park. Common words: lion, elephant, giraffe, monkey, zebra, panda, big, funny, I see.':'English conversation for a young child at a fruit market. Common words: apple, banana, orange, grapes, strawberry, watermelon, please, thank you.');
  try{return await transcribe(new Request(request.url,{method:'POST',headers:{'x-task-id':'momo-english'},body:form}),env)}
  catch(error){console.warn('Momo ASR error',error.name||'Error');return json({error:'这次没有听清，再说慢一点试试。'},502)}
 }
 async function speak(request){
  let body;try{body=await request.json()}catch{return json({error:'请求格式不正确'},400)}
  const text=clean(body.text,350);if(!text)return json({error:'没有可朗读的内容。'},400);
  const endpoint=env.MOMO_TTS_URL;
  const key=env.MOMO_TTS_API_KEY||keyFor(env);
  if(!endpoint||!key)return new Response(null,{status:204});
  try{
   const payload={input:text,response_format:env.MOMO_TTS_FORMAT||'mp3',speed:Number(env.MOMO_TTS_SPEED||0.9),...(env.MOMO_TTS_MODEL?{model:env.MOMO_TTS_MODEL}:{}),...(env.MOMO_TTS_VOICE?{voice:env.MOMO_TTS_VOICE}:{})};
   const response=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(25000)});
   if(!response.ok){await response.body?.cancel();console.warn('Momo TTS HTTP',response.status);return new Response(null,{status:204})}
   const bytes=Buffer.from(await response.arrayBuffer());
   if(!bytes.length||bytes.length>8*1024*1024)return new Response(null,{status:204});
   return new Response(bytes,{headers:{'Content-Type':response.headers.get('content-type')||'audio/mpeg','Cache-Control':'no-store'}});
  }catch(error){console.warn('Momo TTS error',error.name||'Error');return new Response(null,{status:204})}
 }
 return {chat,recognize,speak};
}
