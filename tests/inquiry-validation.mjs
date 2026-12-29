import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../functions/api/inquiry.js',import.meta.url),'utf8');
const {parseInquiry}=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
const base={request_id:'2e8e2fa2-4956-4f12-bb29-ba160d223747',name:'Synthetic Test',email:'test@example.invalid',phone:'9205550100',preference:'email',type:'tiled-shower',location:'Appleton',timeline:'1-3-months',details:'Test details',message:'Test question','bot-field':'',sms_consent:''};
const form=(kind,overrides={})=>{const values={'form-name':kind,...base,...overrides};return{get:k=>values[k]??null,getAll:()=>[]}};
for(const [kind,change,valid] of [
  ['quote',{},true],['quote',{phone:''},false],['contact',{phone:''},true],
  ['contact',{email:'',preference:'text'},true],['contact',{email:'',preference:'email'},false],
  ['quote',{'bot-field':'spam'},false],['quote',{timeline:'bad'},false],
  ['quote',{type:'contractor-inquiry',timeline:''},true]
]){
  if(valid)assert.equal((await parseInquiry(form(kind,change))).kind,kind);
  else await assert.rejects(()=>parseInquiry(form(kind,change)));
}
console.log('8 synthetic inquiry validation cases passed.');
