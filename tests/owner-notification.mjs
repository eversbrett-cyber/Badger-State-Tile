import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../backend/apps-script/Code.gs',import.meta.url),'utf8');const x=new Function(source+'\nreturn {smsLink,ownerInquiryEmail};')();
const row=['id',new Date(),'quote','C','P','<script>Fake</script>','test@example.invalid','(920) 555-0100','text','Yes','tiled-shower','Appleton','1-3-months','<img onerror=x>','','New','Pending','Manual','Not used','Review','Website'];
const a=x.ownerInquiryEmail(row,'https://example.invalid');assert.ok(a.html.includes('href="sms:+19205550100"'));assert.ok(!a.html.includes('<script>')&&a.html.includes('&lt;script&gt;'));
const no=row.slice();no[9]='No';assert.ok(!x.ownerInquiryEmail(no,'').html.includes('href="sms:'));
const mail=row.slice();mail[8]='email';assert.ok(x.ownerInquiryEmail(mail,'').html.includes('href="mailto:test@example.invalid"')&&!x.ownerInquiryEmail(mail,'').html.includes('href="sms:'));
const either=row.slice();either[8]='either';assert.ok(x.ownerInquiryEmail(either,'').html.includes('href="sms:')&&x.ownerInquiryEmail(either,'').html.includes('href="mailto:'));
assert.equal(x.smsLink('123'),'');console.log('6 owner notification checks passed. No email or SMS sent.');