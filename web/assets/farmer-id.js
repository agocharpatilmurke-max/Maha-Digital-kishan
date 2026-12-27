// Reads the text of the user's own Farmer ID PDF. Runs only in the browser; Aadhaar is never returned.
(function(g){
const digits=s=>String(s||"").replace(/[०-९]/g,d=>"०१२३४५६७८९".indexOf(d));
const tidy=s=>(s||"").replace(/\s+/g," ").trim();
// text = PDF text layer (reliable for English and numbers), ocr = OCR of the page (reliable for Marathi)
g.parseFarmerId=function(text,ocr){
 const s=digits(text),o=digits(ocr),out={},put=(k,v)=>{v=tidy(v);if(v)out[k]=v};
 const mr=o.match(/(?:^|\n)\s*(?:नाव|नांव)\s*[:：\-]\s*([\u0900-\u097F .]{3,60})/)?.[1];
 const lines=s.split("\n").map(tidy),n=lines.findIndex(l=>/^Name\b|^(?:नाव|नांव)\s*:/.test(l));
 let en=s.match(/(?:^|\n)\s*Name\s*[:\-]\s*([A-Za-z .]{3,60})/)?.[1];
 if(!en&&n>=0)en=lines.slice(n+1,n+3).find(l=>/^[A-Za-z][A-Za-z .]{2,59}$/.test(l));
 put("fullName",[tidy(mr),tidy(en)].filter(Boolean).join(" / "));
 const d=s.match(/(?:DOB|Birth)\D{0,20}(\d{2})[\/-](\d{2})[\/-](\d{4})/i);if(d)put("dob",`${d[3]}-${d[2]}-${d[1]}`);
 put("mobile",s.match(/(?:Mobile|मोबाइल|मोबाईल)\D{0,20}([6-9]\d{9})(?!\d)/i)?.[1]);
 put("farmerReference",s.match(/(?<!\d)\d{11}(?!\d)/)?.[0]||o.match(/(?<!\d)\d{11}(?!\d)/)?.[0]);
 put("pincode",s.match(/(?<!\d)4\d{5}(?!\d)/)?.[0]);
 const a=s.match(/([A-Za-z ]+),\s*([A-Za-z ]+),\s*([A-Za-z ]+?)\s*-\s*4\d{5}/);
 const am=o.match(/([\u0900-\u097F]+)\s*,\s*([\u0900-\u097F]+)\s*,\s*([\u0900-\u097F]+)/);
 ["village","taluka","district"].forEach((k,i)=>put(k,am?.[i+1]||a?.[i+1]));
 if(a||am)put("address",[out.village,out.taluka,out.district].join(", "));
 const land=s.match(/(?:^|\n)\s*[A-Za-z]+\s+[A-Za-z]+\s+[A-Za-z]+\s+(\d+[\/A-Za-z0-9]*)\s+(\d+\.\d+)/);
 if(land)put("landInfo",`गट नं. ${land[1]}, क्षेत्र ${land[2]} हे.आर`);
 return out};
// Aadhaar photo scanned on the phone: only the last 4 digits ever leave this function
g.parseAadhaar=function(ocr){
 const s=digits(ocr),out={},n=s.match(/(?<!\d)\d{4}[ \t]*\d{4}[ \t]*(\d{4})(?![ \t]*\d)/);if(n)out.aadhaarLast4=n[1];
 const d=s.match(/(?:DOB|Birth|जन्म)\D{0,30}(\d{2})[\/-](\d{2})[\/-](\d{4})/i);if(d)out.dob=`${d[3]}-${d[2]}-${d[1]}`;
 return out};
// Finds the portrait photo among the images placed on the page; returns [x,y,w,h] in canvas pixels.
g.findPhotoBox=async function(page,viewport){
 const list=await page.getOperatorList(),O=pdfjsLib.OPS,mul=pdfjsLib.Util.transform;
 let m=viewport.transform,best=null;const stack=[];
 for(let i=0;i<list.fnArray.length;i++){const f=list.fnArray[i],a=list.argsArray[i];
  if(f===O.save)stack.push(m);else if(f===O.restore)m=stack.pop()||m;else if(f===O.transform)m=mul(m,a);
  else if(f===O.paintFormXObjectBegin){stack.push(m);if(a[0])m=mul(m,a[0])}else if(f===O.paintFormXObjectEnd)m=stack.pop()||m;
  else if(f===O.paintImageXObject||f===O.paintJpegXObject){
   const pt=(x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]],c=[pt(0,0),pt(1,0),pt(0,1),pt(1,1)];
   const xs=c.map(p=>p[0]),ys=c.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y;
   if(h/w>1.1&&h/w<1.9&&w>40&&(!best||w*h>best[2]*best[3]))best=[x,y,w,h]}}
 return best};
})(globalThis);
