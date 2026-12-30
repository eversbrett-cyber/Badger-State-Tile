// Cloudflare Pages Function. No customer data or secrets in the repository.
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
const active=e=>e.INQUIRY_ENABLED==="true"&&e.TURNSTILE_SITE_KEY&&e.TURNSTILE_SECRET&&e.APPS_SCRIPT_URL&&e.INQUIRY_SHARED_SECRET&&e.ALLOWED_HOSTNAMES;
const allowed=(env,host)=>String(env.ALLOWED_HOSTNAMES||"").split(",").map(x=>x.trim()).includes(host);
export function onRequestGet({request,env}){
  const host=new URL(request.url).hostname;
  return reply(active(env)&&allowed(env,host)?{ready:true,siteKey:env.TURNSTILE_SITE_KEY}:{ready:false});
}
const MAX_BODY=9*1024*1024,MAX_PHOTOS=3,MAX_PHOTO=3*1024*1024,MAX_TOTAL=6*1024*1024;
async function readLimited(req){
  const len=Number(req.headers.get("content-length")||0);
  if(len>MAX_BODY)throw Error("Request too large.");
  const reader=req.body?.getReader();if(!reader)throw Error("Missing form.");
  const chunks=[];let total=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>MAX_BODY)throw Error("Request too large.");chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
  return new Response(new Blob(chunks),{headers:{"Content-Type":req.headers.get("content-type")||""}}).formData();
}
const text=(form,k,max=200)=>{const val=form.get(k);if(typeof val!=="string")return "";const v=val.trim();if(v.length>max)throw Error("Please shorten "+k+".");return v;};
const emailOk=x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x);
const phoneOk=x=>/^\+?[\d\s().-]+$/.test(x)&&x.replace(/\D/g,"").length>=10&&x.replace(/\D/g,"").length<=15;
const types=["tiled-shower","kitchen-backsplash","bathroom-tile","tile-flooring","fireplace-custom-tile","contractor-inquiry","general-question"];
const timelines=["as-soon-as-possible","1-3-months","3-6-months","6-plus-months","just-planning"];
function validMagic(b,m){
  if(m==="image/jpeg")return b[0]===255&&b[1]===216&&b[2]===255;
  if(m==="image/png")return b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71&&b[4]===13&&b[5]===10&&b[6]===26&&b[7]===10;
  if(m==="image/webp")return String.fromCharCode(...b.slice(0,4))==="RIFF"&&String.fromCharCode(...b.slice(8,12))==="WEBP";
  return false;
}
function toB64(b){let s="";for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
export async function parseInquiry(form){
  const kind=text(form,"form-name"),id=text(form,"request_id",80),name=text(form,"name",120),email=text(form,"email",254),phone=text(form,"phone",40),preference=text(form,"preference",20);
  if(!["quote","contact"].includes(kind)||!(/^[0-9a-f-]{36}$/i.test(id))||!name)throw Error("Please enter your name and try again.");
  if(text(form,"bot-field"))throw Error("Unable to accept this request.");
  if(!["text","email","either"].includes(preference))throw Error("Please choose a contact method.");
  if((email&&!emailOk(email))||(phone&&!phoneOk(phone)))throw Error("Please check your email address or phone number.");
  if(kind==="quote"&&(!email||!phone))throw Error("Please provide both email and mobile number.");
  if((preference==="email"&&!email)||(preference==="text"&&!phone)||(preference==="either"&&!email&&!phone))throw Error("Please provide your preferred contact details.");
  const out={id,kind,name,email,phone,preference,consent:text(form,"sms_consent")==="yes",type:"",location:"",timeline:"",details:"",photos:[]};
  if(kind==="quote"){
    out.type=text(form,"type",60);out.location=text(form,"location",120);out.timeline=text(form,"timeline",60);out.details=text(form,"details",5000);
    if(!types.includes(out.type)||!out.location||!out.details)throw Error("Please complete the project information.");
    if(out.type==="contractor-inquiry")out.timeline="";
    if(out.timeline&&!timelines.includes(out.timeline))throw Error("Please select a valid timeline.");
    const files=form.getAll("photos").filter(x=>typeof x!=="string"&&x.size>0);
    if(files.length>MAX_PHOTOS||files.reduce((n,x)=>n+x.size,0)>MAX_TOTAL)throw Error("Choose up to three photos, no more than 6 MB total.");
    for(const file of files){
      if(file.size>MAX_PHOTO)throw Error("Each photo must be 3 MB or smaller.");
      const b=new Uint8Array(await file.arrayBuffer());
      if(!validMagic(b,file.type))throw Error("Please use JPG, PNG or WebP photos.");
      out.photos.push({name:file.name.slice(0,120),mime:file.type,data:toB64(b)});
    }
  }else{out.details=text(form,"message",5000);if(!out.details)throw Error("Please enter your question or message.");}
  return out;
}
export async function onRequestPost({request,env}){
  const u=new URL(request.url);
  if(!active(env)||!allowed(env,u.hostname))return reply({ok:false,message:"Online inquiries are not available yet. Please call, text or email."},503);
  if(request.headers.get("origin")!==u.origin)return reply({ok:false,message:"Invalid request origin."},403);
  if(!request.headers.get("content-type")?.startsWith("multipart/form-data"))return reply({ok:false,message:"Invalid form."},415);
  try{
    const form=await readLimited(request);const token=text(form,"cf-turnstile-response",2048);
    if(!token)return reply({ok:false,message:"Please complete the verification."},400);
    const verify=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token,remoteip:request.headers.get("CF-Connecting-IP")||""})});
    const verdict=await verify.json();
    if(!verdict.success||verdict.hostname!==u.hostname||verdict.action!=="inquiry")return reply({ok:false,message:"Verification expired. Please try again."},403);
    const data=await parseInquiry(form);
    const upstream=await fetch(env.APPS_SCRIPT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:env.INQUIRY_SHARED_SECRET,data}),redirect:"follow"});
    const receipt=await upstream.json();
    if(!upstream.ok||!receipt.ok||receipt.id!==data.id)return reply({ok:false,message:"We could not confirm receipt. Please retry or contact us directly."},502);
    return reply({ok:true,id:receipt.id});
  }catch(e){return reply({ok:false,message:e instanceof Error&&/^(Please|Choose|Each|Request too large|Missing form|Unable to accept)/.test(e.message)?e.message:"We couldn't confirm receipt. Please retry or contact us directly."},400);}
}
