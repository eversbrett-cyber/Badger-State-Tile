// Install in a PRIVATE owner-controlled Google Apps Script project.
// The public deployment accepts only requests carrying the worker's shared secret.
const SHEETS={
  Inquiries:["Inquiry ID","Received","Kind","Customer ID","Project ID","Name","Email","Mobile","Preferred communication","SMS consent","Project type","City","Timeline","Message","Private photo links","Status","Owner email","Customer acknowledgment","Owner SMS","Next action","Source","Owner SMS SID","Customer SMS SID","Customer SMS status","SMS consent version"],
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
    else if(name==="Inquiries"&&tab.getLastColumn()===21){tab.getRange(1,22,1,4).setValues([SHEETS.Inquiries.slice(21)]).setFontWeight("bold").setBackground("#171717").setFontColor("#e8ca8e");}
  });
  const defaultSheet=ss.getSheetByName("Sheet1");if(defaultSheet&&defaultSheet.getLastRow()===0&&ss.getSheets().length>1)ss.deleteSheet(defaultSheet);
  const settings=ss.getSheetByName("Settings");
  if(settings.getLastRow()===1){row(settings,["Public reply-to","info@badgerstatetile.com"]);row(settings,["Source","Website / manual"]);row(settings,["SMS delivery","Not configured — manual follow-up"]);row(settings,["Customer information","Private; never share publicly"]);}
  const dash=ss.getSheetByName("Dashboard");
  if(dash.getLastRow()===1){dash.getRange(2,1,5,2).setValues([["Total inquiries","=COUNTA(Inquiries!A2:A)"],["New inquiries",'=COUNTIF(Inquiries!P2:P,"New")'],["Customers","=COUNTA(Customers!A2:A)"],["Projects","=COUNTA(Projects!A2:A)"],["Open follow-ups",'=COUNTIF(\'Follow-ups\'!E2:E,"Open")']]);}
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==="processEmailQueue"))ScriptApp.newTrigger("processEmailQueue").timeBased().everyMinutes(5).create();
  if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==="processSmsQueue"))ScriptApp.newTrigger("processSmsQueue").timeBased().everyMinutes(5).create();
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
    const smsEnabled=smsConfigured(p);const ack=chooseAcknowledgment(d.preference,d.email,d.phone,d.consent===true,smsEnabled);
    row(inq,[d.id,now,d.kind,customerId,projectId,d.name,d.email,d.phone,d.preference,d.consent===true?"Yes":"No",d.type,d.location,d.timeline,d.details,links.join("\n"),"New","Pending",ack,smsEnabled?"SMS pending":"Awaiting SMS provider","Review and respond","Website","","",ack==="SMS pending"?"Pending":ack==="Awaiting SMS provider"?"Not enabled":"Not requested",d.consent===true?"2026-12-29-v1":""]);
    SpreadsheetApp.flush();
    return json({ok:true,id:d.id});
  }catch(err){console.error("Inquiry persistence error",String(err).slice(0,150));return json({ok:false});}
  finally{lock.releaseLock();}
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
      function send(col,target,subject,body){
        if(attempts>=10||!target||MailApp.getRemainingDailyQuota()<1)return;
        tab.getRange(at,col).setValue("Sending — review before retry");SpreadsheetApp.flush();attempts++;
        try{MailApp.sendEmail({to:target,subject,body,name:"Badger State Tile",replyTo});tab.getRange(at,col).setValue("Sent");}
        catch(err){tab.getRange(at,col).setValue("Review send failure");}
        SpreadsheetApp.flush();
      }
      if(r[16]==="Pending")send(17,owner,"New Badger State Tile "+r[2]+" inquiry",["Name: "+r[5],"Email: "+r[6],"Mobile: "+r[7],"Preferred contact: "+r[8],"SMS consent: "+r[9],"Project: "+r[10],"City: "+r[11],"Timeline: "+r[12],"Message: "+r[13],"Photos: "+r[14],"Inquiry ID: "+r[0],"CRM: "+ss.getUrl()].join("\n"));
      if(r[17]==="Pending"&&r[6])send(18,r[6],"Thanks for reaching out to Badger State Tile!","Hi "+String(r[5]).split(/\s+/)[0]+",\n\nThanks for reaching out! I've received your inquiry and look forward to connecting with you. I'm often on a jobsite during the day, but I'll personally get back to you as soon as I'm available using your preferred method of communication.\n\nI appreciate the opportunity to earn your business.\n\nBrett\nBadger State Tile");
    });
  }finally{lock.releaseLock();}
}
