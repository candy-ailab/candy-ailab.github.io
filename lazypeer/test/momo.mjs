import assert from 'node:assert/strict';
import {createMomoHandlers} from '../server/momo.js';

let receivedForm;
const handlers=createMomoHandlers({env:{},transcribe:async request=>{
 receivedForm=await request.formData();
 return Response.json({text:'I want an apple, please.',segments:[]});
}});
const chat=await handlers.chat(new Request('https://example.test/api/momo/chat',{
 method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({text:'Hello Momo!',step:'hello'})
}));
assert.equal(chat.status,200);
const greeting=await chat.json();
assert.equal(greeting.demo,true);
assert.match(greeting.english,/Hello/i);

const form=new FormData();
form.set('file',new Blob(['tiny audio sample'],{type:'audio/webm'}),'child.webm');
const asr=await handlers.recognize(new Request('https://example.test/api/momo/transcribe',{method:'POST',body:form}));
assert.equal(asr.status,200);
assert.equal((await asr.json()).text,'I want an apple, please.');
assert.equal(receivedForm.get('language'),'en');
assert.equal(receivedForm.get('smart_level'),'0');
assert.equal(receivedForm.get('diarize'),'0');


const zooChat=await handlers.chat(new Request('https://example.test/api/momo/chat',{
 method:'POST',headers:{'Content-Type':'application/json'},
 body:JSON.stringify({text:'Hello!',step:'hello',world:'zoo'})
}));
assert.equal(zooChat.status,200);
assert.match((await zooChat.json()).english,/animal park/i);

const zooForm=new FormData();
zooForm.set('file',new Blob(['tiny audio sample'],{type:'audio/webm'}),'child.webm');
const zooAsr=await handlers.recognize(new Request('https://example.test/api/momo/transcribe?world=zoo',{method:'POST',body:zooForm}));
assert.equal(zooAsr.status,200);
assert.match(receivedForm.get('prompt'),/lion/i);

const speech=await handlers.speak(new Request('https://example.test/api/momo/speak',{
 method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:'Hello, little friend!'})
}));
assert.equal(speech.status,204);
console.log('Momo handlers: ok');
