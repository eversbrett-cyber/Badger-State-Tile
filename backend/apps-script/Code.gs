// Install in a PRIVATE owner-controlled Google Apps Script project.
// The public deployment accepts only requests carrying the worker's shared secret.
const SHEETS={
  Inquiries:["Inquiry ID","Received","Kind","Customer ID","Project ID","Name","Email","Mobile","Preferred communication","SMS consent","Project type","City","Timeline","Message","Private photo links","Status","Owner email","Customer acknowledgment","Owner SMS","Next action","Source"],
  Customers:["Customer ID","Name","Email","Mobile","Preferred communication","First seen","Last seen","Notes"],
  Projects:["Project ID","Customer ID","Inquiry ID","Type","City","Timeline","Description","Status","Estimate","Next action"],
  "Follow-ups":["Follow-up ID","Inquiry ID","Customer ID","Due","Status","Notes"],
  Settings:["Setting","Value"],
  Dashboard:["Metric","Count"]
};
const P=()=>PropertiesService.getScriptProperties();
const safe=v=>typeof v==="string"&&/^[=+\-@]/.test(v)?"'"+v:v;
const row=(sheet,values)=>sheet.appendRow(values.map(safe));
const records=sheet=>sheet.getDataRange().getValues().slice(1);
const phoneKey=v=>String(v||"").replace(/\D/g,"").replace(/^1(?=\d{10}$)/,"");
const emailKey=v=>String(v||"").trim().toLowerCase();
function initializeCRM(){
  const p=P();let ss,folder;
  if(p.getProperty("SHEET_ID"))ss=SpreadsheetApp.openById(p.getProperty("SHEET_ID"));
  else{ss=SpreadsheetApp.create("Badger State Tile — Inquiry CRM");p.setProperty("SHEET_ID",ss.getId());}
  if(p.getProperty("PHOTO_FOLDER_ID"))folder=DriveApp.getFolderById(p.getProperty("PHOTO_FOLDER_ID"));
  else{folder=DriveApp.createFolder("Badger State Tile — Private Inquiry Photos");p.setProperty("PHOTO_FOLDER_ID",folder.getId());}
  Object.keys(SHEETS).forEach(name=>{
    const tab=ss.getSheetByName(name)||ss.insertSheet(name);
    if(tab.getLastRow()===0){tab.appendRow(SHEETS[name]);tab.setFrozenRows(1);tab.getRange(1,1,1,SHEETS[name].length).setFontWeight("bold").setBackground("#171717").setFontColor("#e8ca8e");}
  });
  const defaultSheet=ss.getSheetByName("Sheet1");if(defaultSheet&&defaultSheet.getLastRow()===0&&ss.getSheets().length>1)ss.deleteSheet(defaultSheet);
  const settings=ss.getSheetByName("Settings");
  if(settings.getLastRow()===1){row(settings,["Public reply-to","info@badgerstatetile.com"]);row(settings,["Source","Website / manual"]);row(settings,["SMS delivery","Deferred — no paid SMS provider"]);row(settings,["Customer information","Private; never share publicly"]);}
  const dash=ss.getSheetByName("Dashboard");
  if(dash.getLastRow()===1){dash.getRange(2,1,5,2).setValues([["Total inquiries","=COUNTA(Inquiries!A2:A)"],["New inquiries",'=COUNTIF(Inquiries!P2:P,"New")'],["Customers","=COUNTA(Customers!A2:A)"],["Projects","=COUNTA(Projects!A2:A)"],["Open follow-ups",'=COUNTIF(\'Follow-ups\'!E2:E,"Open")']]);}
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==="processEmailQueue"))ScriptApp.newTrigger("processEmailQueue").timeBased().everyMinutes(5).create();
  Logger.log("CRM: "+ss.getUrl());Logger.log("Private photo folder: "+folder.getUrl());
}
function json(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON);}
function secureEq(a,b){if(typeof a!=="string"||typeof b!=="string"||!a.length||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
function doPost(e){
  let request;try{request=JSON.parse(e.postData.contents);}catch{return json({ok:false});}
  const p=P();
  if(!secureEq(request.secret,p.getProperty("SHARED_SECRET")))return json({ok:false});
  const d=request.data;
  if(!d||!(/^[0-9a-f-]{36}$/i.test(d.id))||!["quote","contact"].includes(d.kind)||typeof d.name!=="string"||!d.name||!["text","email","either"].includes(d.preference)||!Array.isArray(d.photos)||d.photos.length>3)return json({ok:false});
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))return json({ok:false});
  try{
    const ss=SpreadsheetApp.openById(p.getProperty("SHEET_ID")),inq=ss.getSheetByName("Inquiries");
    if(records(inq).some(r=>r[0]===d.id))return json({ok:true,id:d.id});
    const now=new Date(),customers=ss.getSheetByName("Customers");
    const em=emailKey(d.email),ph=phoneKey(d.phone),matches=records(customers).filter(r=>(em&&emailKey(r[2])===em)||(ph&&phoneKey(r[3])===ph));
    const existing=matches.length===1?matches[0]:null;
    let customerId=existing?existing[0]:"C-"+d.id;
    if(!existing){
      if(!records(customers).some(r=>r[0]===customerId))row(customers,[customerId,d.name,d.email,d.phone,d.preference,now,now,matches.length>1?"Possible duplicate — review manually":""]);
    }else{
      const idx=records(customers).findIndex(r=>r[0]===customerId)+2;
      if(idx>=2){customers.getRange(idx,5).setValue(safe(d.preference));customers.getRange(idx,7).setValue(now);}
    }
    const links=[];
    if(d.photos.length){
      const root=DriveApp.getFolderById(p.getProperty("PHOTO_FOLDER_ID")),dirs=root.getFoldersByName(d.id),dir=dirs.hasNext()?dirs.next():root.createFolder(d.id);
      d.photos.forEach((photo,i)=>{
        if(!["image/jpeg","image/png","image/webp"].includes(photo.mime)||typeof photo.data!=="string"||photo.data.length>4194304)throw Error("Invalid photo");
        const ext={"image/jpeg":".jpg","image/png":".png","image/webp":".webp"}[photo.mime],name="photo-"+(i+1)+ext,existingFiles=dir.getFilesByName(name);
        const file=existingFiles.hasNext()?existingFiles.next():dir.createFile(Utilities.newBlob(Utilities.base64Decode(photo.data),photo.mime,name));links.push(file.getUrl());
      });
    }
    const projectId=d.kind==="quote"?"P-"+d.id:"";
    const projects=ss.getSheetByName("Projects");
    if(projectId&&!records(projects).some(r=>r[0]===projectId))row(projects,[projectId,customerId,d.id,d.type,d.location,d.timeline,d.details,"Inquiry","","Review and respond"]);
    const ack=(d.preference==="email"||d.preference==="either")&&d.email?"Pending":d.consent===true&&d.phone?"Manual text response":"Manual response — review contact preference";
    row(inq,[d.id,now,d.kind,customerId,projectId,d.name,d.email,d.phone,d.preference,d.consent?"Yes":"No",d.type,d.location,d.timeline,d.details,links.join("\n"),"New","Pending",ack,"Not used — email notification","Review and respond","Website"]);
    SpreadsheetApp.flush();
    return json({ok:true,id:d.id});
  }catch(err){console.error("Inquiry persistence error",String(err).slice(0,150));return json({ok:false});}
  finally{lock.releaseLock();}
}

// Owner email includes direct, consent-aware actions for manual follow-up.
// Escape all submitted content; links contain only validated contact values.
function htmlEscape(value){
  return String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
}
function smsLink(phone){
  const raw=String(phone||"").trim(),digits=raw.replace(/\D/g,"");
  if(digits.length===10)return "sms:+1"+digits;
  if(digits.length===11&&digits[0]==="1")return "sms:+"+digits;
  if(raw.startsWith("+")&&digits.length>=10&&digits.length<=15)return "sms:+"+digits;
  return "";
}
function ownerInquiryEmail(r,crmUrl){
  const preferred=r[8]==="text"?"Text message":r[8]==="email"?"Email":"No preference — either is fine";
  const fields=[["Name",r[5]],["Email",r[6]],["Mobile",r[7]],["Preferred contact",preferred],["Text consent",r[9]],["Project",r[10]],["City",r[11]],["Timeline",r[12]],["Message",r[13]],["Photos (private)",r[14]],["Inquiry ID",r[0]],["CRM",crmUrl]];
  const actions=[];
  const sms=smsLink(r[7]);
  if(sms&&r[9]==="Yes"&&["text","either"].includes(r[8]))actions.push('<a href="'+htmlEscape(sms)+'" style="display:inline-block;padding:10px 16px;background:#c7a66a;color:#111;text-decoration:none;font-weight:bold">Text customer</a>');
  if(["email","either"].includes(r[8])&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(r[6]||""))){
    const emailUri="mailto:"+encodeURIComponent(r[6]).replace(/%40/g,"@");actions.push('<a href="'+htmlEscape(emailUri)+'" style="display:inline-block;padding:10px 16px;border:1px solid #c7a66a;color:#111;text-decoration:none;font-weight:bold">Email customer</a>');
  }
  const note=r[8]==="text"&&r[9]!=="Yes"?"Text preference selected, but text consent was not checked. Review before texting.":"Respond personally using the customer's preferred method.";
  const body=fields.map(([label,v])=>label+": "+String(v||"")).join("\n")+"\n\n"+note+(sms&&r[9]==="Yes"&&["text","either"].includes(r[8])?"\nText customer: "+sms:"");
  const html='<div style="font:16px/1.5 Arial,sans-serif;color:#222;max-width:640px"><h2>New Badger State Tile inquiry</h2><p><strong>'+htmlEscape(preferred)+'</strong></p><p>'+actions.join(" &nbsp; ")+'</p><p>'+htmlEscape(note)+'</p><div>'+fields.map(([label,v])=>'<p><strong>'+htmlEscape(label)+':</strong> '+htmlEscape(v).replace(/\n/g,"<br>")+'</p>').join("")+'</div></div>';
  return {body,html};
}

// Email is queued after persistence, not before. Ambiguous send failures require
// manual review rather than automatically risking a duplicate message.
function processEmailQueue(){
  const p=P(),owner=p.getProperty("OWNER_EMAIL"),replyTo=p.getProperty("REPLY_TO")||"info@badgerstatetile.com";
  if(!owner||!p.getProperty("SHEET_ID"))return;
  const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
  try{
    const ss=SpreadsheetApp.openById(p.getProperty("SHEET_ID")),tab=ss.getSheetByName("Inquiries");
    const data=records(tab);let attempts=0;
    data.forEach((r,i)=>{
      if(attempts>=10)return;const at=i+2;
      function send(col,target,subject,body,htmlBody){
        if(attempts>=10||!target||MailApp.getRemainingDailyQuota()<1)return;
        tab.getRange(at,col).setValue("Sending — review before retry");SpreadsheetApp.flush();attempts++;
        try{const msg={to:target,subject,body,name:"Badger State Tile",replyTo};if(htmlBody)msg.htmlBody=htmlBody;MailApp.sendEmail(msg);tab.getRange(at,col).setValue("Sent");}
        catch(err){tab.getRange(at,col).setValue("Review send failure");}
        SpreadsheetApp.flush();
      }
      if(r[16]==="Pending"){const notification=ownerInquiryEmail(r,ss.getUrl());send(17,owner,"New Badger State Tile "+r[2]+" inquiry",notification.body,notification.html);}
      if(r[17]==="Pending"&&r[6])send(18,r[6],"Thanks for reaching out to Badger State Tile!","Hi "+String(r[5]).split(/\s+/)[0]+",\n\nThanks for reaching out! I've received your inquiry and look forward to connecting with you. I'm often on a jobsite during the day, but I'll personally get back to you as soon as I'm available using your preferred method of communication.\n\nI appreciate the opportunity to earn your business.\n\nBrett\nBadger State Tile");
    });
  }finally{lock.releaseLock();}
}
