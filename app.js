import { pipeline, env } from "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";

// Browser-side model cache. No inference API or remote inference service.
env.allowLocalModels = false;
env.allowRemoteModels = true;
env.useBrowserCache = true;

const $ = id => document.getElementById(id);
let imageUrl = null, ocrData = null, translator = null, worker = null, overlaysVisible = true;

function status(msg, pct=null){
  $("status").textContent = msg;
  if(pct !== null) $("bar").style.width = `${pct}%`;
}
function setBusy(b){
  $("ocrBtn").disabled = b || !imageUrl;
  $("translateBtn").disabled = b || !ocrData?.length;
  $("manualBtn").disabled = b;
}
function showImage(file){
  if(imageUrl) URL.revokeObjectURL(imageUrl);
  imageUrl = URL.createObjectURL(file);
  $("viewer").innerHTML = `<img id="source" alt="Manga page">`;
  $("source").src = imageUrl;
  $("imageInput").value = "";
  ocrData = null;
  $("results").textContent = "พร้อมอ่านข้อความ";
  $("ocrBtn").disabled = false;
  $("translateBtn").disabled = true;
  status("โหลดภาพแล้ว กดอ่านข้อความ (OCR)");
}
$("imageInput").addEventListener("change", e => {
  const f=e.target.files?.[0]; if(f) showImage(f);
});

async function getTranslator(){
  if(translator) return translator;
  status("กำลังโหลดโมเดลแปลภาษา (ครั้งแรกอาจใช้เวลานานและดาวน์โหลดไฟล์ขนาดใหญ่)…",5);
  translator = await pipeline("translation","Xenova/nllb-200-distilled-600M",{
    dtype:"q4",
    device:"wasm"
  });
  return translator;
}
async function translateText(text){
  const t=await getTranslator();
  const out=await t(text,{src_lang:"eng_Latn",tgt_lang:"tha_Thai",max_new_tokens:128});
  return out?.[0]?.translation_text || "";
}
function lineGroups(words){
  const groups=new Map();
  for(const w of words){
    if(!w.text || !w.text.trim() || Number(w.confidence)<30) continue;
    const k=`${w.block_num}-${w.par_num}-${w.line_num}`;
    if(!groups.has(k)) groups.set(k,{text:[],x0:Infinity,y0:Infinity,x1:0,y1:0});
    const g=groups.get(k);g.text.push(w.text);
    g.x0=Math.min(g.x0,w.bbox.x0);g.y0=Math.min(g.y0,w.bbox.y0);
    g.x1=Math.max(g.x1,w.bbox.x1);g.y1=Math.max(g.y1,w.bbox.y1);
  }
  return [...groups.values()].map(g=>({...g,text:g.text.join(" ").trim()})).filter(g=>g.text.length>1);
}
$("ocrBtn").addEventListener("click", async()=>{
  if(!imageUrl) return;
  setBusy(true);
  try{
    status("กำลังเริ่ม OCR ภาษาอังกฤษ…",10);
    if(!worker) worker=await Tesseract.createWorker("eng",1,{logger:m=>{
      if(m.status==="recognizing text") status(`กำลังอ่านตัวอักษร ${(m.progress*100).toFixed(0)}%`,10+m.progress*80);
    }});
    const res=await worker.recognize(imageUrl);
    ocrData=lineGroups(res.data.words || []);
    $("results").innerHTML="";
    if(!ocrData.length){
      $("results").textContent="ไม่พบข้อความที่อ่านได้ชัด ลองภาพที่คมชัดหรือครอปให้ใหญ่ขึ้น";
    }else{
      ocrData.forEach((g,i)=>{
        const d=document.createElement("div");d.className="result";
        d.innerHTML=`<div class="en">${i+1}. ${escapeHtml(g.text)}</div><div class="th" id="tr-${i}">รอแปล…</div>`;
        $("results").appendChild(d);
      });
    }
    $("translateBtn").disabled=!ocrData.length;
    status(`OCR เสร็จแล้ว พบ ${ocrData.length} บรรทัด กดแปลเป็นไทย`,100);
  }catch(err){status("OCR มีปัญหา: "+err.message);}
  finally{setBusy(false);}
});
function escapeHtml(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

$("translateBtn").addEventListener("click", async()=>{
  if(!ocrData?.length)return;
  setBusy(true);
  try{
    // Create one overlay per OCR line, scaled against original image coordinates.
    const img=$("source");
    const nw=img.naturalWidth, nh=img.naturalHeight;
    $("viewer").querySelectorAll(".overlay").forEach(n=>n.remove());
    for(let i=0;i<ocrData.length;i++){
      const g=ocrData[i];
      status(`กำลังแปล ${i+1}/${ocrData.length}…`,Math.round((i/ocrData.length)*100));
      const th=await translateText(g.text);
      $(`tr-${i}`).textContent=th;
      const box=document.createElement("div");box.className="overlay";
      box.textContent=th;
      box.style.left=(g.x0/nw*100)+"%";
      box.style.top=(g.y0/nh*100)+"%";
      box.style.width=Math.max(9,(g.x1-g.x0)/nw*100)+"%";
      box.style.minHeight=Math.max(4,(g.y1-g.y0)/nh*100)+"%";
      box.style.fontSize=`clamp(9px, ${Math.max(1.8,(g.y1-g.y0)/nh*100*.55)}vw, 17px)`;
      $("viewer").appendChild(box);
    }
    status("แปลเสร็จแล้ว — ข้อความไทยจะแสดงทับตำแหน่งที่ OCR ตรวจพบ",100);
  }catch(err){status("โหลด/แปลไม่สำเร็จ: "+err.message+" · อาจเกิดจากหน่วยความจำหรือโมเดลโหลดไม่ครบ");}
  finally{setBusy(false);}
});
$("toggleBtn").addEventListener("click",()=>{
  overlaysVisible=!overlaysVisible;
  $("viewer").querySelectorAll(".overlay").forEach(x=>x.style.display=overlaysVisible?"block":"none");
});
$("manualBtn").addEventListener("click",async()=>{
  const txt=$("manualText").value.trim();if(!txt)return;
  setBusy(true);$("manualResult").textContent="กำลังโหลดโมเดล/แปล…";
  try{$("manualResult").textContent=await translateText(txt);}
  catch(e){$("manualResult").textContent="แปลไม่สำเร็จ: "+e.message;}
  finally{setBusy(false);}
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) { navigator.serviceWorker.register("./sw.js").catch(()=>{}); }
