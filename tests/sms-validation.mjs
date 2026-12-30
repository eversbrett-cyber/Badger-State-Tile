import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../backend/apps-script/Sms.gs',import.meta.url),'utf8');
const pure=new Function(src+'\nreturn {normalizeSmsPhone,chooseAcknowledgment,smsState,smsConfigured};')();
assert.equal(pure.normalizeSmsPhone('(920) 555-0100'),'+19205550100');
assert.equal(pure.normalizeSmsPhone('123'),'');
assert.equal(pure.chooseAcknowledgment('email','test@example.invalid','9205550100',true,true),'Pending');
assert.equal(pure.chooseAcknowledgment('text','','9205550100',true,true),'SMS pending');
assert.match(pure.chooseAcknowledgment('text','','9205550100',false,true),/^Manual/);
assert.equal(pure.chooseAcknowledgment('either','test@example.invalid','9205550100',true,true),'SMS pending');
assert.equal(pure.chooseAcknowledgment('either','test@example.invalid','9205550100',false,true),'Pending');
assert.equal(pure.chooseAcknowledgment('either','test@example.invalid','9205550100',true,false),'Pending');
assert.equal(pure.chooseAcknowledgment('text','','9205550100',true,false),'Awaiting SMS provider');
assert.equal(pure.smsState('queued'),'Queued');
assert.equal(pure.smsState('delivered'),'Delivered');
assert.equal(pure.smsConfigured({getProperty:()=>''}),false);
const data=[
 ['id',new Date(),'quote','C','P','Synthetic Customer','test@example.invalid','9205550100','text','Yes','tiled-shower','Appleton','','test','','New','Pending','SMS pending','SMS pending','Review','Website','','','Pending','2026-12-29-v1'],
 ['id2',new Date(),'contact','C','P','Synthetic Customer','test@example.invalid','9205550101','text','No','general-question','','','test','','New','Pending','SMS pending','SMS pending','Review','Website','','','Pending','']
];
let posts=0,gets=0;
const vals={SMS_ENABLED:'true',TWILIO_ACCOUNT_SID:'AC'+'a'.repeat(32),TWILIO_API_KEY_SID:'SK'+'b'.repeat(32),TWILIO_API_KEY_SECRET:'synthetic',TWILIO_MESSAGING_SERVICE_SID:'MG'+'c'.repeat(32),OWNER_MOBILE:'9205550199',SHEET_ID:'synthetic'};
const tab={getLastColumn:()=>25,getRange:(row,col)=>({setValue:v=>data[row-2][col-1]=v})};
const queue=new Function('P','LockService','SpreadsheetApp','Utilities','UrlFetchApp','records',src+'\nreturn processSmsQueue;')(
 ()=>({getProperty:k=>vals[k]}),
 {getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},
 {openById:()=>({getSheetByName:()=>tab}),flush:()=>{}},
 {base64Encode:()=>''},
 {fetch:(url,opts)=>{if(opts.method==='post'){posts++;return {getResponseCode:()=>201,getContentText:()=>JSON.stringify({sid:'SM'+posts.toString(16).padStart(32,'0'),status:'queued'})}}gets++;return {getResponseCode:()=>200,getContentText:()=>JSON.stringify({status:'delivered'})}}},
 ()=>data.map(r=>r.slice())
);
queue();assert.equal(posts,3);assert.equal(data[0][23],'Queued');assert.match(data[1][23],/^Not sent/);
queue();assert.equal(posts,3);assert.equal(gets,3);assert.equal(data[0][18],'Delivered');assert.equal(data[0][23],'Delivered');
console.log('SMS checks passed (mock provider; no real messages sent).');
