// Optional Twilio integration; never enable until the sender and consent flow
// are approved, tested and registered. Credentials are private Script Properties.
function normalizeSmsPhone(value){
  const digits=String(value||"").replace(/\D/g,"");
  if(digits.length===10)return "+1"+digits;
  if(digits.length===11&&digits[0]==="1")return "+"+digits;
  return ""; // Initial deployment: US/Canada numbering only.
}
function chooseAcknowledgment(preference,email,phone,consent,enabled){
  if(preference==="email")return email?"Pending":"Manual response — missing email";
  if((preference==="text"||preference==="either")&&consent===true&&normalizeSmsPhone(phone)&&enabled)return "SMS pending";
  if(preference==="either"&&email)return "Pending";
  if(consent===true&&normalizeSmsPhone(phone))return "Awaiting SMS provider";
  return "Manual response — no SMS consent or eligible number";
}
function smsConfigured(p){
  return p.getProperty("SMS_ENABLED")==="true"&&/^AC[0-9a-f]{32}$/i.test(p.getProperty("TWILIO_ACCOUNT_SID")||"")&&/^SK[0-9a-f]{32}$/i.test(p.getProperty("TWILIO_API_KEY_SID")||"")&&Boolean(p.getProperty("TWILIO_API_KEY_SECRET"))&&/^MG[0-9a-f]{32}$/i.test(p.getProperty("TWILIO_MESSAGING_SERVICE_SID")||"")&&Boolean(normalizeSmsPhone(p.getProperty("OWNER_MOBILE")));
}
function ownerSmsBody(r){
  const categories={"tiled-shower":"shower","kitchen-backsplash":"backsplash","bathroom-tile":"bathroom tile","tile-flooring":"flooring","fireplace-custom-tile":"custom tile","contractor-inquiry":"contractor inquiry","general-question":"question"};
  const label=r[2]==="quote"?(categories[r[10]]||"tile project"):"question";
  const city=String(r[11]||"").replace(/[\r\n]/g," ").slice(0,35);
  return "Badger State Tile: New "+label+(city?" in "+city:"")+" inquiry. Check your email or CRM for details.";
}
function customerSmsBody(r){
  const name=String(r[5]||"").trim().split(/\s+/)[0].slice(0,30);
  return (name?"Hi "+name+"! ":"Hi! ")+"Thanks for reaching out to Badger State Tile. I've received your inquiry and will get back to you as soon as I'm available. To reach me, text 920-659-3353. Reply STOP to opt out. - Brett";
}
function smsState(value){
  const states={accepted:"Accepted",queued:"Queued",sending:"Sending",sent:"Sent",delivered:"Delivered",failed:"Failed",undelivered:"Undelivered",canceled:"Canceled"};
  return states[String(value||"").toLowerCase()]||"Review unknown status";
}
function smsRequest(p,path,payload){
  const base="https://api.twilio.com/2010-04-01/Accounts/"+p.getProperty("TWILIO_ACCOUNT_SID")+"/Messages";
  const auth=Utilities.base64Encode(p.getProperty("TWILIO_API_KEY_SID")+":"+p.getProperty("TWILIO_API_KEY_SECRET"));
  const options={method:payload?"post":"get",headers:{Authorization:"Basic "+auth},muteHttpExceptions:true};
  if(payload)options.payload=payload;
  const res=UrlFetchApp.fetch(base+path,options);
  const status=res.getResponseCode();let body={};try{body=JSON.parse(res.getContentText());}catch{}
  return {status,body};
}
function processSmsQueue(){
  const p=P();if(!smsConfigured(p)||!p.getProperty("SHEET_ID"))return;
  const lock=LockService.getScriptLock();if(!lock.tryLock(1000))return;
  try{
    const tab=SpreadsheetApp.openById(p.getProperty("SHEET_ID")).getSheetByName("Inquiries");
    if(tab.getLastColumn()<25)return; // Run initializeCRM to migrate first.
    let budget=14;
    const pendingStatus=new Set(["Accepted","Queued","Sending","Sent"]);
    records(tab).forEach((r,i)=>{
      if(budget<=0)return;
      const at=i+2,customerConsent=r[9]==="Yes",customerAllowed=customerConsent&&["text","either"].includes(r[8])&&Boolean(normalizeSmsPhone(r[7]));
      function update(col,value){tab.getRange(at,col).setValue(value);}
      function customerStatus(value){
        update(24,value);
        if(["Failed","Undelivered","Canceled"].includes(value)&&r[8]==="either"&&r[6])update(18,"Pending"); // Safe email fallback only when either was requested.
        else update(18,"SMS "+value.toLowerCase());
      }
      function send(isCustomer,to,body){
        const statusCol=isCustomer?24:19,sidCol=isCustomer?23:22;
        if(!to||budget<=0)return;
        // Do not send forgotten/backlogged alerts unexpectedly.
        if(!(r[1] instanceof Date)||Date.now()-r[1].getTime()>48*60*60*1000){if(isCustomer)customerStatus("Review stale inquiry");else update(statusCol,"Review stale inquiry");return;}
        update(statusCol,"Sending — review before retry");if(isCustomer)update(18,"SMS sending — review before retry");SpreadsheetApp.flush();budget--;
        try{
          const result=smsRequest(p,".json",{To:to,MessagingServiceSid:p.getProperty("TWILIO_MESSAGING_SERVICE_SID"),Body:body});
          if(result.status>=200&&result.status<300&&/^SM[0-9a-f]{32}$/i.test(result.body.sid||"")){
            update(sidCol,result.body.sid);const state=smsState(result.body.status);
            if(isCustomer)customerStatus(state);else update(statusCol,state);
          }else{
            // Provider rejection or ambiguous response: never blindly retry.
            const state="Review SMS failure (HTTP "+result.status+")";
            if(isCustomer)customerStatus(state);else update(statusCol,state);
          }
        }catch{if(isCustomer)customerStatus("Review ambiguous send");else update(statusCol,"Review ambiguous send");}
        SpreadsheetApp.flush();
      }
      function poll(isCustomer,sid,state){
        if(budget<=0||!pendingStatus.has(state)||!/^SM[0-9a-f]{32}$/i.test(String(sid||"")))return;
        budget--;
        try{
          const result=smsRequest(p,"/"+sid+".json",null);
          if(result.status===200){const next=smsState(result.body.status);if(isCustomer)customerStatus(next);else update(19,next);}
        }catch{} // Keep the previously recorded receipt status and poll later.
      }
      if(r[18]==="SMS pending"&&!r[21])send(false,normalizeSmsPhone(p.getProperty("OWNER_MOBILE")),ownerSmsBody(r));
      else poll(false,r[21],r[18]);
      if(r[17]==="SMS pending"&&r[23]==="Pending"&&!r[22]){
        if(customerAllowed)send(true,normalizeSmsPhone(r[7]),customerSmsBody(r));
        else customerStatus("Not sent — consent or contact unavailable");
      }else poll(true,r[22],r[23]);
    });
  }finally{lock.releaseLock();}
}
