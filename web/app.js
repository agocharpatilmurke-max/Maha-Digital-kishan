const $=s=>document.querySelector(s),H={"X-Requested-With":"mdk"};
let lang=localStorage.getItem("lang")||"mr",me=null,lastCard="";
const t=(mr,en)=>lang==="mr"?mr:en;
const PUBLIC=["login","adminlogin","register","forgot","about","status","updates"];
const toast=m=>{$("#toast").textContent=m;clearTimeout(toast.h);toast.h=setTimeout(()=>$("#toast").textContent="",5000)};
async function api(url,opt){try{const r=await fetch("api/"+url,{credentials:"same-origin",...opt,headers:{...H,...opt?.headers}});return{ok:r.ok,status:r.status,data:await r.json().catch(()=>null)}}catch{return{ok:false,status:0}}}
const post=(url,body)=>api(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body||{})});
const why=r=>r.status===0?t("इंटरनेट तपासा.","Check the internet."):({400:t("माहिती तपासा.","Check the details."),401:t("Farmer ID किंवा पासवर्ड चुकीचा, किंवा पुन्हा साइन इन करा.","Wrong Farmer ID or password, or sign in again."),409:r.data?.error==="You already have this card"?t("या माहितीचे कार्ड आधीच आहे.","You already have a card with these details."):t("हा Farmer ID आधीच नोंदलेला आहे.","This Farmer ID is already registered."),413:t("फाइल खूप मोठी आहे.","File is too large."),422:t("आधी अर्ज पूर्ण भरा.","Complete the application first."),429:t("खूप प्रयत्न झाले. थोड्या वेळाने करा.","Too many tries. Wait a while.")}[r.status]||t("सर्व्हर एरर. थोड्या वेळाने प्रयत्न करा.","Server error. Try again later."));
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const list=(sel,items,make)=>{const b=$(sel);b.textContent=items?.length?"":t("काही नाही.","Nothing yet.");for(const i of items||[]){const d=el("div",undefined,"row");make(d,i);b.append(d)}};
const btn=(text,fn,alt)=>{const b=el("button",text,"btn"+(alt?" alt":""));b.type="button";b.onclick=fn;return b};
const link=(text,href)=>{const a=el("a",text,"btn");a.href=href;return a};

async function refresh(){const r=await api("me");me=r.ok?r.data:null;paint()}
function paint(){
 const d=me||{},p=d.profile||{},orders=d.orders||[];
 $("#adminLink").hidden=d.user?.role!=="ADMIN";$("#meLink").hidden=!me;
 $("#hello").textContent=me?`🙏 ${p.fullName} • Farmer ID ${p.farmerReference||"-"}`:"";
 $("#who").textContent=me?`${p.fullName}\nFarmer ID: ${p.farmerReference||"-"}\n${t("मोबाईल","Mobile")}: ${p.mobile||"-"}`:"";$("#who").style.whiteSpace="pre-line";
 $("#photoState").textContent=p.photo?t("✅ फोटो जतन आहे","✅ Photo saved"):"";
 list("#myCards",orders.filter(o=>o.cardId),(r,o)=>{const ok=o.status==="SUCCESS"&&!o.revoked;r.append(el("b",`${o.cardNo} • ${o.holder}`),el("div",ok?t("✅ वैध","✅ Valid"):t("रद्द / जुने","Replaced or revoked")));if(ok)r.append(link(t("⬇ पाहा / डाउनलोड","⬇ View / Download"),`api/cards/${o.cardId}/download`))});
 const PS={PENDING:t("प्रलंबित","Pending"),SUCCESS:t("यशस्वी","Paid"),REFUNDED:t("परत केले","Refunded")};
 list("#history",orders,(r,o)=>r.textContent=`${o.created.slice(0,10)} • ₹18 • ${PS[o.status]||o.status}`);
 list("#tickets",d.tickets,(r,x)=>r.textContent=`${x.kind} • ${x.status}: ${x.message}${x.reply?" → "+x.reply:""}`);
 checks()}
let scanned="";
function fillForm(){scanned="";const f=$("#applyForm").elements;for(const i of f)if(i.name)i.value=me?.profile[i.name]||""}
function checks(){const f=$("#applyForm").elements;
 for(const[id,ok]of[["#cName",f.fullName.value.trim().length>1],["#cId",/^\d{4}$/.test(f.aadhaarLast4.value)&&(!scanned||scanned===f.aadhaarLast4.value)],["#cMob",/^\d{10}$/.test(f.mobile.value)],["#cPhoto",!!me?.profile.photo]])$(id).classList.toggle("ok",ok)}
$("#applyForm").oninput=checks;

function route(){let id=location.hash.slice(1)||"login";const edit=id==="edit";if(edit)id="apply";
 if(!me&&!PUBLIC.includes(id))id="login";if(me&&(id==="login"||id==="register"||id==="adminlogin"))id=me.user.role==="ADMIN"?"admin":"home";if(id==="admin"&&me?.user.role!=="ADMIN")id="home";
 if(!document.getElementById(id))id=me?"home":"login";
 document.querySelectorAll("section").forEach(s=>s.classList.toggle("on",s.id===id));
 $("#title").textContent=$("#"+id).dataset[lang];document.body.dataset.page=id;$("#menu").textContent=id==="home"||id==="admin"?"☰":"←";$("#editNote").hidden=!edit;$("#drawer").hidden=true;scrollTo(0,0);
 if(id==="apply")fillForm();paint();if(id==="admin")admin()}
addEventListener("hashchange",route);
$("#menu").onclick=()=>{const id=document.body.dataset.page;if(id==="home"||id==="admin")$("#drawer").hidden=false;else location.hash=me?"home":"login"};$("#drawer").onclick=e=>{if(e.target.id==="drawer"||e.target.closest("a"))$("#drawer").hidden=true};
$("#lang").onclick=()=>{lang=lang==="mr"?"en":"mr";localStorage.setItem("lang",lang);document.documentElement.lang=lang;route()};
document.querySelectorAll("[data-eye]").forEach(b=>b.onclick=()=>{const i=b.parentElement.querySelector("input");i.type=i.type==="password"?"text":"password"});
const data=f=>Object.fromEntries(new FormData(f));
const submit=(sel,fn)=>$(sel).onsubmit=async e=>{e.preventDefault();const f=e.target,b=f.querySelector("button.btn");b.disabled=true;try{await fn(f)}finally{b.disabled=false}};
const go=h=>{if(location.hash===h)route();else location.hash=h};

const canvas=(w,h)=>Object.assign(document.createElement("canvas"),{width:w,height:h});
const jpg=c=>new Promise(ok=>c.toBlob(ok,"image/jpeg",.85));
async function shrink(file){const i=await createImageBitmap(file),s=Math.min(1,900/Math.max(i.width,i.height)),c=canvas(i.width*s,i.height*s);c.getContext("2d").drawImage(i,0,0,c.width,c.height);return jpg(c)}
async function savePhoto(blob){const d=new FormData();d.append("file",blob,"photo.jpg");const r=await api("documents?photo=1",{method:"POST",body:d});if(!r.ok)toast(why(r));return r.ok}

submit("#loginForm",async f=>{const r=await post("auth/login",data(f));if(!r.ok)return toast(why(r));f.reset();await refresh();go("#home")});
$("#regPhoto").onchange=e=>$("#regPhotoName").textContent=e.target.files[0]?.name||"";
submit("#adminForm",async f=>{const r=await post("auth/login",data(f));if(!r.ok)return toast(why(r));f.reset();await refresh();if(me?.user.role!=="ADMIN")return go("#home");go("#admin")});
submit("#regForm",async f=>{const r=await post("register",data(f));if(!r.ok)return toast(why(r));const file=$("#regPhoto").files[0];
 if(file)try{await savePhoto(await shrink(file))}catch{toast(t("फोटो वाचता आला नाही.","Could not read the photo."))}
 f.reset();$("#regPhotoName").textContent="";await refresh();toast(t("✅ नोंदणी झाली","✅ Registered"));go("#home")});
submit("#forgotForm",async f=>{const r=await post("forgot",data(f));toast(r.ok?t("✅ विनंती पाठवली","✅ Request sent"):why(r));if(r.ok)f.reset()});
submit("#pwForm",async f=>{const r=await post("auth/password",data(f));toast(r.ok?t("✅ पासवर्ड बदलला","✅ Password changed"):why(r));if(r.ok)f.reset()});
submit("#helpForm",async f=>{const r=await post("support",data(f));toast(r.ok?"✅":why(r));if(r.ok){f.reset();refresh()}});
$("#logout").onclick=async()=>{const r=await post("auth/logout");if(!r.ok)return toast(why(r));me=null;$("#applyForm").reset();for(const s of["#myCards","#history","#tickets","#stats","#aPending","#aCards","#aTickets","#aUsers"])$(s).textContent="";go("#login");paint()};
$("#photo").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(await savePhoto(await shrink(file))){me.profile.photo="yes";paint()}}catch{toast(t("फोटो वाचता आला नाही.","Could not read the photo."))}e.target.value=""};

// Read the farmer's own PDF or a photo of it, in the browser
const load=src=>new Promise((ok,no)=>{const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=()=>{s.remove();no()};document.head.append(s)});
const PDFJS="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/",TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const ocrText=async src=>{if(!window.Tesseract)await load(TESS);return(await Tesseract.recognize(src,"mar+eng")).data.text};
function apply(got){const f=$("#applyForm").elements,mine=f.farmerReference.value;
 for(const[k,v]of Object.entries(got))if(k!=="farmerReference"&&f[k])f[k].value=v;checks();
 if(got.farmerReference&&got.farmerReference!==mine)return t("⚠️ या कागदावरील Farmer ID तुमच्या खात्याशी जुळत नाही. तपासा.","⚠️ The Farmer ID on this document does not match your account. Check it.");
 return Object.keys(got).length?t("✅ माहिती भरली. प्रत्येक अक्षर तपासा.","✅ Filled. Check every letter."):t("माहिती वाचता आली नाही. हाताने भरा.","Could not read the details. Please type them.")}
async function read(input,fn){const file=input.files[0],m=$("#idMsg");if(!file)return;if(file.size>8*1024*1024)return toast(why({status:413}));
 m.textContent=t("वाचत आहे... (पहिल्यांदा थोडा वेळ लागतो)","Reading... (slower the first time)");
 try{if(!window.parseFarmerId)await load("assets/farmer-id.js");await fn(file,m)}catch{m.textContent=t("वाचता आले नाही. इंटरनेट तपासा किंवा हाताने भरा.","Could not read it. Check the internet or type the details.")}input.value=""}
$("#idPdf").onchange=e=>read(e.target,async(file,m)=>{
 if(!window.pdfjsLib)await load(PDFJS+"pdf.min.js");pdfjsLib.GlobalWorkerOptions.workerSrc=PDFJS+"pdf.worker.min.js";
 const page=await(await pdfjsLib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise).getPage(1);
 const vp=page.getViewport({scale:Math.min(4,2400/page.getViewport({scale:1}).width)}),c=canvas(vp.width,vp.height);await page.render({canvasContext:c.getContext("2d"),viewport:vp}).promise;
 const text=(await page.getTextContent()).items.map(i=>i.str+(i.hasEOL?"\n":" ")).join("");
 let ocr="";try{ocr=await ocrText(c)}catch{}
 const msg=apply(parseFarmerId(text,ocr)),box=await findPhotoBox(page,vp);
 if(box){const p=canvas(box[2],box[3]);p.getContext("2d").drawImage(c,...box,0,0,box[2],box[3]);if(await savePhoto(await jpg(p))){me.profile.photo="yes";paint();m.textContent=msg+t(" फोटो जतन झाला."," Photo saved.");return}}
 m.textContent=msg+t(" फोटो खाली निवडा."," Choose the photo below.")});
$("#idImg").onchange=e=>read(e.target,async(file,m)=>{const text=await ocrText(await shrink(file));m.textContent=apply(parseFarmerId(text,text))});

$("#aadhaarImg").onchange=e=>read(e.target,async(file,m)=>{const got=parseAadhaar(await ocrText(await shrink(file))),f=$("#applyForm").elements;
 if(!got.aadhaarLast4){m.textContent=t("आधार क्रमांक वाचता आला नाही. स्पष्ट फोटो घ्या.","Could not read the number. Take a clearer photo.");return}
 scanned=got.aadhaarLast4;const clash=f.aadhaarLast4.value&&f.aadhaarLast4.value!==scanned;if(!f.aadhaarLast4.value)f.aadhaarLast4.value=scanned;if(got.dob&&!f.dob.value)f.dob.value=got.dob;checks();
 m.textContent=clash?t("⚠️ आधारचे शेवटचे 4 अंक जुळत नाहीत.","⚠️ The last 4 Aadhaar digits do not match."):t("✅ आधार स्कॅन झाले. फोटो जतन केलेला नाही.","✅ Aadhaar scanned. The image was not saved.")});
submit("#applyForm",async f=>{if(!me.profile.photo)return toast(t("आधी फोटो निवडा.","Choose a photo first."));
 const r=await post("me",{...me.profile,...data(f)});if(!r.ok)return toast(why(r));await refresh();$("#payMsg").textContent="";$("#upiBox").hidden=true;go("#pay");prepare()});

let order=null;
async function prepare(){const r=await post("orders",{cardType:"FARMER_ID"});if(!r.ok){$("#payMsg").textContent=why(r);return null}order=r.data;
 $("#upiBox").hidden=!order.upiQr;if(order.upiQr){$("#upiQr").innerHTML=order.upiQr;document.querySelectorAll("[data-upi]").forEach(a=>a.href=order.upiLink)}refresh();return order}
submit("#utrForm",async f=>{const r=await post(`orders/${order.orderId}/utr`,data(f));if(!r.ok)return toast(why(r));f.reset();$("#payMsg").textContent=t("✅ UTR मिळाला. ॲडमिनने बँकेत तपासल्यावर कार्ड मिळेल.","✅ UTR received. The card is issued after the admin checks the bank.")});
$("#payBtn").onclick=async()=>{const m=$("#payMsg"),b=$("#payBtn");b.disabled=true;m.textContent=t("थांबा...","Please wait...");const j=await prepare();b.disabled=false;if(!j)return;
 if(!j.providerOrderId){m.textContent=j.upiQr?t("वरील QR स्कॅन करून पैसे भरा.","Pay with the QR above."):t("ऑनलाइन पेमेंट अजून सुरू नाही. पैसे घेतलेले नाहीत. अर्ज प्रलंबित म्हणून जतन झाला.","Online payment is not switched on yet. No money was taken. The application is saved as pending.");return}
 try{if(!window.Razorpay)await load("https://checkout.razorpay.com/v1/checkout.js");m.textContent="";
  new Razorpay({key:j.keyId,order_id:j.providerOrderId,name:"Farmer ID - Digital Seva",prefill:{contact:me.profile.mobile},handler:()=>{m.textContent=t("पेमेंट तपासत आहे...","Checking the payment...");wait(j.orderId,0)}}).open()}
 catch{m.textContent=t("पेमेंट पान उघडले नाही. इंटरनेट तपासा.","The payment screen did not open. Check the internet.")}};
// success is shown only after the server has the payment company's signed confirmation
async function wait(id,n){const r=await api("orders/"+id);
 if(r.data?.status==="SUCCESS"){await refresh();const o=me.orders.find(o=>o.orderId===id);$("#dl").href=`api/cards/${o.cardId}/download`;go("#success");return}
 if(n<40)setTimeout(()=>wait(id,n+1),3000);else $("#payMsg").textContent=t("अजून पुष्टी नाही. पेमेंट इतिहास पाहा.","Not confirmed yet. See Payment History.")}

submit("#statusForm",async f=>check(data(f).cardId.trim()));
async function check(id){const r=await api("verify?id="+encodeURIComponent(id));const d=r.data;$("#result").textContent=d?.status?`${d.status}${d.cardNo?" • "+d.cardNo:""} • ${t("खाजगी नोंद, शासकीय ओळखपत्र नाही","Private record, not a government ID")}`:why(r)}

async function act(action,id,text){const r=await post("admin/action",{action,id,text});toast(r.ok?"✅":why(r));if(r.ok)admin()}
const sure=(label,action,id)=>btn(label,()=>confirm(label+"?")&&act(action,id),true);
async function admin(){const r=await api("admin/data");if(!r.ok)return toast(why(r));const d=r.data,s=d.stats[0];
 $("#stats").replaceChildren(...[["नोंदणी / Farmers",s.farmers,"g"],["एकूण लॉगिन / Logins",s.logins,"b"],["आज लॉगिन / Today",s.loginsToday,"t"],["सध्या लॉगिन / Active",s.activeNow,"l"],["कार्ड काढले / Cards",s.cards,"p"],["डाउनलोड / Downloads",s.downloads,"b"],["प्रलंबित / Pending",s.pending,"o"],["रक्कम / Amount",`₹${s.amountRupees}`,"g"]].map(([k,v,c])=>{const x=el("div",undefined,c);x.append(el("b",String(v)),el("span",k));return x}));
 list("#aPending",d.pending,(row,x)=>row.append(el("div",`${x.name} • ${x.farmerId}${x.utr?" • UTR "+x.utr:""}`),sure("₹18 मिळाले (तपासून), कार्ड द्या","cash",x.id)));
 list("#aCards",d.cards,(row,c)=>row.append(el("div",`${c.name} • ${c.status}`),c.status==="ACTIVE"?sure("Revoke","revoke",c.id):sure("Restore","restore",c.id)));
 list("#aTickets",d.tickets,(row,x)=>{row.append(el("div",`${x.email} • ${x.kind} • ${x.status}: ${x.message}`));if(x.status==="OPEN")row.append(btn("Reply",()=>{const v=prompt("Reply");if(v)act("reply",x.id,v)},true))});
 list("#aUsers",d.users,(row,u)=>{row.append(el("b",`${u.name} • ${u.email}`),el("div",`Logins ${u.logins} • Last ${u.lastLogin?new Date(u.lastLogin).toLocaleString("en-IN"):"-"} • Cards ${u.cards} • ${u.status}`));if(u.role!=="ADMIN")row.append(sure(u.status==="ACTIVE"?"Disable":"Enable",u.status==="ACTIVE"?"disable":"enable",u.id),btn("New password",()=>{const v=prompt("New password (10+)");if(v)act("setpassword",u.id,v)},true))})}
document.documentElement.lang=lang;
refresh().then(()=>{const id=new URLSearchParams(location.search).get("id");if(id){history.replaceState(null,"","index.html#status");route();$("#statusForm").elements.cardId.value=id;check(id)}else route()});
if("serviceWorker"in navigator)navigator.serviceWorker.register("service-worker.js").catch(()=>{});
