const $=id=>document.getElementById(id);
const state={step:0,stars:0,turns:0,words:new Set(),history:[],stream:null,recorder:null,chunks:[],recording:false,startedAt:0,world:'fruit',stages:[]};
const stages=[
 {key:'hello',label:'第一站 · 打招呼',title:'Say hello to Momo!',guide:'先和 Momo 打个招呼吧。点击麦克风，说一句 Hello!',bubble:'Hello, little friend! 👋',cards:[['👋','Hello, Momo!','你好，Momo！'],['😊','How are you?','你好吗？']]},
 {key:'choose',label:'第二站 · 选水果',title:'Choose your fruit!',guide:'Momo 的水果摊开张啦！你想买什么水果？',bubble:'Yummy fruits! What would you like? 🍎',cards:[['🍎','I want an apple.','我想要一个苹果。'],['🍌','I want a banana.','我想要一根香蕉。'],['🍊','I want an orange.','我想要一个橙子。']]},
 {key:'price',label:'第三站 · 问价格',title:'Ask the price!',guide:'你选好水果啦！试着问问 Momo：How much is it?',bubble:'That is two dollars! 💰',cards:[['💰','How much is it?','多少钱？'],['🪙','Is it two dollars?','是两个金币吗？']]},
 {key:'pay',label:'第四站 · 说谢谢',title:'Say thank you!',guide:'水果买好啦！记得对 Momo 说 Thank you!',bubble:'Here you are! 🍓',cards:[['💚','Thank you, Momo!','谢谢你，Momo！'],['👋','Goodbye!','再见！']]}
];,
const zooStages=[
 {key:'hello',label:'第一站 · 打招呼',title:'Hello, zoo friends!',guide:'我们来到动物乐园啦！和 Momo 打个招呼吧。',bubble:'Hello, little explorer! Welcome to the zoo! 🦁',cards:[['👋','Hello, Momo!','你好，Momo！'],['🦁','Hello, lion!','你好，狮子！']]},
 {key:'discover',label:'第二站 · 发现动物',title:'What can you see?',guide:'看看周围有什么动物！试着说：I see a lion.',bubble:'Wow! Look at all the animals!',cards:[['🦁','I see a lion.','我看到一只狮子。'],['🐘','I see an elephant.','我看到一头大象。'],['🦒','I see a giraffe.','我看到一只长颈鹿。']]},
 {key:'describe',label:'第三站 · 描述动物',title:'Tell me about it!',guide:'选一只喜欢的动物，告诉 Momo 它是什么样子。',bubble:'The elephant is big!',cards:[['🐘','The elephant is big.','大象很大。'],['🐒','The monkey is funny.','猴子真有趣。']]},
 {key:'goodbye',label:'第四站 · 告别动物',title:'Say goodbye!',guide:'今天认识了好多动物，和它们说再见吧！',bubble:'We had fun at the zoo!',cards:[['👋','Goodbye, animals!','再见，小动物们！'],['💚','See you again!','下次再见！']]}
];
let holdTimer=null,toastTimer=null;
function toast(message){$('toast').textContent=message;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2600)}
function updateStars(){ $('starCount').textContent=state.stars }
function setStage(){
 const stage=state.stages[state.step];$('sceneLabel').textContent=stage.label;$('guideTitle').textContent=stage.title;$('guideText').textContent=stage.guide;$('bubble').textContent=stage.bubble;$('transcript').textContent='你说的话会显示在这里……';$('next').disabled=true;
 $('actions').replaceChildren(...stage.cards.map(([emoji,phrase,zh])=>{const b=document.createElement('button');b.className='saycard';b.dataset.say=phrase;const icon=document.createElement('span');icon.textContent=emoji;const strong=document.createElement('b');strong.textContent=phrase;const small=document.createElement('small');small.textContent=zh;const listen=document.createElement('i');listen.textContent='🔊 听一听';b.append(icon,strong,small,listen);return b}));
 let stepIndex=0;[...$('steps').children].forEach(node=>{if(node.tagName==='SPAN')node.classList.toggle('active',stepIndex++===state.step)});
}
function speak(text){
 if(!text)return;
 fetch('/api/momo/speak',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})}).then(async r=>{if(r.ok&&r.status!==204&&r.headers.get('content-type')?.startsWith('audio/')){const blob=await r.blob(),url=URL.createObjectURL(blob),audio=new Audio(url);audio.onended=()=>URL.revokeObjectURL(url);await audio.play();return true}return false}).then(done=>{if(!done&&'speechSynthesis'in window){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.83;const voices=speechSynthesis.getVoices();u.voice=voices.find(v=>/^en/i.test(v.lang)&&/samantha|ava|jenny|zira|female/i.test(v.name))||voices.find(v=>/^en/i.test(v.lang))||null;speechSynthesis.speak(u)}}).catch(()=>{if('speechSynthesis'in window){const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.83;speechSynthesis.speak(u)}});
}
function addHistory(role,content){state.history.push({role,content});state.history=state.history.slice(-6)}
function markWords(text){const words=['hello','apple','banana','orange','please','thank you','how much','goodbye','lion','elephant','giraffe','monkey','big','funny','see'];const lower=text.toLowerCase();words.forEach(w=>{if(lower.includes(w))state.words.add(w)})}
async function talk(text){
 $('transcript').textContent='你说：'+text;state.turns++;markWords(text);addHistory('user',text);$('mic').disabled=true;$('micLabel').textContent='Momo 正在想…';
 try{
  const response=await fetch('/api/momo/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,step:state.stages[state.step].key,world:state.world,history:state.history.slice(0,-1)})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Momo 暂时没有听清。');
  const line=data.english||'Wonderful! Let’s try again!';$('bubble').textContent=line;addHistory('assistant',line);if(data.praise)toast(data.praise);
  $('guideText').textContent=(data.translation?data.translation+' ':'')+(data.next||'你可以继续试一试！');
  speak(line);state.stars=Math.min(5,state.stars+1);updateStars();$('next').disabled=false;
 }catch(error){toast(error.message||'网络有点慢，请再试一次。');$('next').disabled=false}
 finally{$('mic').disabled=false;$('micLabel').textContent='按住说话'}
}
async function startRecording(){
 if(state.recording)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('当前浏览器不支持录音，请使用最新版 Chrome 或 Safari。');return}
 try{
  state.stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  state.chunks=[];const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t));
  state.recorder=type?new MediaRecorder(state.stream,{mimeType:type}):new MediaRecorder(state.stream);
  state.recorder.ondataavailable=e=>{if(e.data?.size)state.chunks.push(e.data)};
  state.recorder.onstop=()=>void finishRecording();
  state.recorder.start();state.recording=true;$('mic').classList.add('recording');$('micLabel').textContent='松开结束录音';$('voiceHint').textContent='正在听你说话…慢慢说，不着急。';$('transcript').textContent='🎙️ 正在录音…';
 }catch(error){toast(error.name==='NotAllowedError'?'请允许浏览器使用麦克风。':'无法打开麦克风，请检查设备。')}
}
async function stopRecording(){
 if(!state.recording)return;state.recording=false;$('mic').classList.remove('recording');$('micLabel').textContent='正在识别…';$('voiceHint').textContent='Momo 正在认真听你说…';state.stream?.getTracks().forEach(t=>t.stop());if(state.recorder?.state!=='inactive')state.recorder.stop();
}
async function finishRecording(){
 const blob=new Blob(state.chunks,{type:state.recorder?.mimeType||'audio/webm'});if(!blob.size){$('micLabel').textContent='按住说话';toast('没有录到声音，再试一次吧。');return}
 const form=new FormData();form.set('file',blob,'momo-child-audio.webm');
 try{
  const r=await fetch('/api/momo/transcribe?world='+encodeURIComponent(state.world),{method:'POST',body:form});const data=await r.json();if(!r.ok)throw Error(data.error||'没有听清楚。');
  const text=(data.text||'').trim();if(!text)throw Error('没有听清楚，再说慢一点试试。');
  $('voiceHint').textContent='听到了！';await talk(text);
 }catch(error){$('transcript').textContent=error.message;toast(error.message||'没有听清，再试一次吧。')}
 finally{$('micLabel').textContent='按住说话';$('voiceHint').textContent='按住麦克风开始说，松开后 Momo 就会听你说话。';state.stream?.getTracks().forEach(t=>t.stop());state.stream=null}
}
function start(world='fruit'){state.world=world;state.stages=world==='zoo'?zooStages:stages;state.step=0;state.stars=0;state.turns=0;state.words.clear();state.history=[];updateStars();$('welcome').classList.add('hidden');$('finish').classList.add('hidden');$('game').classList.remove('hidden');$('worldTitle').childNodes[0].textContent=world==='zoo'?'动物乐园 ':'水果市场 ';$('shopTitle').textContent=world==='zoo'?'MOMO\'S ZOO':'MOMO\'S FRUIT SHOP';$('shelfFruits').innerHTML=world==='zoo'?'<span>🦁</span><span>🐘</span><span>🦒</span><span>🐒</span><span>🦓</span><span>🐼</span>':'<span>🍎</span><span>🍌</span><span>🍊</span><span>🍇</span><span>🍓</span><span>🍉</span>';$('game').querySelector('.eyebrow').textContent=world==='zoo'?'MOMO WORLD · ANIMAL PARK':'MOMO WORLD · FRUIT MARKET';$('game').querySelector('.world').classList.toggle('zoo-mode',world==='zoo');setStage();speak(world==='zoo'?'Hello! Welcome to Momo’s animal park! Let’s meet the animals!':'Hello! Welcome to Momo World! Let’s go to the fruit market!')}
function advance(){if(state.step<state.stages.length-1){state.step++;setStage();speak(state.stages[state.step].bubble)}else finish()}
function finish(){
 $('game').classList.add('hidden');$('finish').classList.remove('hidden');
 const items=[['⭐',state.stars,'收集星星'],['🗣️',state.turns,'开口次数'],['🍎',state.words.size,'练习词汇']];
 $('report').replaceChildren(...items.map(([icon,value,label])=>{const box=document.createElement('div');const b=document.createElement('b');b.textContent=icon+' '+value;const small=document.createElement('small');small.textContent=label;box.append(b,small);return box}));
}
$('startFruit').onclick=()=>start('fruit');$('startZoo').onclick=()=>start('zoo');$('again').onclick=()=>start(state.world);$('backHome').onclick=()=>{$('finish').classList.add('hidden');$('welcome').classList.remove('hidden')};
$('next').onclick=advance;$('skip').onclick=()=>{state.stars=Math.max(0,state.stars);advance()};
$('actions').addEventListener('click',e=>{const card=e.target.closest('[data-say]');if(!card)return;const phrase=card.dataset.say;speak(phrase);$('transcript').textContent='跟着 Momo 一起说：'+phrase;$('next').disabled=true});
$('mic').addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();startRecording()});
$('mic').addEventListener('pointerup',e=>{e.preventDefault();stopRecording()});
$('mic').addEventListener('pointerleave',()=>{if(state.recording)stopRecording()});
$('mic').addEventListener('pointercancel',stopRecording);
$('mic').addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!state.recording){e.preventDefault();startRecording()}});
$('mic').addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();stopRecording()}});
$('parentOpen').onclick=()=>{$('parentDialog').showModal();$('parentStatus').textContent='正在检查服务配置…';fetch('/health').then(r=>r.json()).then(d=>{$('parentStatus').textContent=(d.transcriptionConfigured?'ASR 已配置':'ASR 未配置')+' · '+(d.momoChatConfigured?'AI 对话已配置':'AI 对话为体验模式')+' · '+(d.momoTtsConfigured?'专用 TTS 已配置':'朗读使用设备英文语音');$('parentStatus').className=d.transcriptionConfigured?'parentstatus ok':'parentstatus error'}).catch(()=>$('parentStatus').textContent='暂时无法检查服务状态。')};
$('parentClose').onclick=$('parentDone').onclick=()=>$('parentDialog').close();
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.recording)stopRecording()});
