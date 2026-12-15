const STORAGE_KEY = "mymoney_transactions_v1";
const categories = {
  income: ["เงินเดือน","ธุรกิจ/ค้าขาย","งานเสริม","ของขวัญ","ดอกเบี้ย/ลงทุน","อื่น ๆ"],
  expense: ["อาหาร","เดินทาง","ช้อปปิ้ง","ที่พัก/บิล","สุขภาพ","บันเทิง","การศึกษา","ครอบครัว","อื่น ๆ"]
};
const $ = id => document.getElementById(id);
let transactions = loadTransactions();
let activeType = "expense";
let toastTimer;

function loadTransactions(){
  try { const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); return Array.isArray(data) ? data : []; }
  catch { return []; }
}
function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function money(n){ return new Intl.NumberFormat("th-TH",{style:"currency",currency:"THB",minimumFractionDigits:2}).format(n); }
function dateText(s){ if(!s) return "-"; const [y,m,d]=s.split("-").map(Number); return new Date(y,m-1,d).toLocaleDateString("th-TH",{day:"numeric",month:"short",year:"2-digit"}); }
function escapeHtml(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function showToast(message){ const el=$("toast"); el.textContent=message; el.classList.add("show"); clearTimeout(toastTimer); toastTimer=setTimeout(()=>el.classList.remove("show"),2300); }
function refresh(){
  const income=transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expense=transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  $("balance").textContent=money(income-expense); $("income").textContent=money(income); $("expense").textContent=money(expense); $("count").textContent=transactions.length.toLocaleString("th-TH");
  renderRows(); renderCategories(); renderChart(); updateMonthFilter();
}
function renderRows(){
  const q=$("searchInput").value.trim().toLowerCase(), type=$("typeFilter").value, month=$("monthFilter").value;
  const rows=transactions.filter(t=>(type==="all"||t.type===type)&&(month==="all"||t.date.startsWith(month))&&[t.title,t.category,t.note||""].join(" ").toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt-a.createdAt);
  $("transactionRows").innerHTML=rows.map(t=>`<tr>
    <td><div class="transaction-name"><span class="transaction-icon ${t.type}">${t.type==="income"?"↙":"↗"}</span><span>${escapeHtml(t.title)}${t.note?`<span class="subtext">${escapeHtml(t.note)}</span>`:""}</span></div></td>
    <td><span class="category-chip">${escapeHtml(t.category)}</span></td><td>${dateText(t.date)}</td>
    <td><span class="type-label ${t.type==="income"?"green-text":"red-text"}">${t.type==="income"?"รายรับ":"รายจ่าย"}</span></td>
    <td class="amount-cell ${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"}${money(t.amount)}</td>
    <td><div class="row-actions"><button class="icon-btn" title="แก้ไข" data-edit="${t.id}">✎</button><button class="icon-btn" title="ลบ" data-delete="${t.id}">×</button></div></td>
  </tr>`).join("");
  $("noResults").classList.toggle("hidden",rows.length!==0); $("resultCount").textContent=`แสดง ${rows.length} จาก ${transactions.length} รายการ`;
}
function renderCategories(){
  const totals={}; transactions.filter(t=>t.type==="expense").forEach(t=>totals[t.category]=(totals[t.category]||0)+t.amount);
  const entries=Object.entries(totals).sort((a,b)=>b[1]-a[1]); const total=entries.reduce((s,x)=>s+x[1],0);
  $("categoryList").innerHTML=entries.length?entries.slice(0,7).map(([name,value])=>`<div class="category-row"><span class="category-name">${escapeHtml(name)}</span><span class="category-value">${money(value)}</span><div class="progress-track"><div class="progress-fill" style="width:${total?value/total*100:0}%"></div></div></div>`).join(""):'<div class="empty-state">ยังไม่มีข้อมูลรายจ่าย</div>';
}
function updateMonthFilter(){
  const el=$("monthFilter"), current=el.value;
  const months=[...new Set(transactions.map(t=>t.date.slice(0,7)))].sort().reverse();
  el.innerHTML='<option value="all">ทุกเดือน</option>'+months.map(m=>{const [y,mo]=m.split("-");return `<option value="${m}">${new Date(+y,+mo-1).toLocaleDateString("th-TH",{month:"long",year:"numeric"})}</option>`}).join("");
  if(months.includes(current))el.value=current;
}
function renderChart(){
  const canvas=$("financeChart"), rect=canvas.getBoundingClientRect(), dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(1,rect.width*dpr); canvas.height=Math.max(1,rect.height*dpr);
  const ctx=canvas.getContext("2d"); ctx.scale(dpr,dpr);
  const w=rect.width,h=rect.height,year=+$("chartYear").value||new Date().getFullYear();
  const inc=Array(12).fill(0), exp=Array(12).fill(0);
  transactions.forEach(t=>{const [y,m]=t.date.split("-").map(Number);if(y===year)(t.type==="income"?inc:exp)[m-1]+=t.amount;});
  const max=Math.max(1,...inc,...exp)*1.18, left=8,right=8,top=12,bottom=26,plotH=h-top-bottom,plotW=w-left-right;
  ctx.font="10px Kanit";ctx.textAlign="right";ctx.textBaseline="middle";
  for(let i=0;i<4;i++){const y=top+plotH*i/3;ctx.strokeStyle="#25364d";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-right,y);ctx.stroke();ctx.fillStyle="#71839d";ctx.fillText(i===0?shortMoney(max):i===3?"0":shortMoney(max*(1-i/3)),left+1,y-7);}
  const group=plotW/12,barW=Math.min(11,group*.27);
  for(let i=0;i<12;i++){const cx=left+group*(i+.5);[[inc[i],"#438fff",-barW-1],[exp[i],"#36d6a0",1]].forEach(([v,color,offset])=>{const bh=v/max*plotH;ctx.fillStyle=color;roundRect(ctx,cx+offset,top+plotH-bh,barW,bh,3);});ctx.fillStyle="#8192aa";ctx.textAlign="center";ctx.textBaseline="alphabetic";ctx.fillText(["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."][i],cx,h-7);}
}
function shortMoney(n){return n>=1000000?(n/1000000).toFixed(1)+"m":n>=1000?(n/1000).toFixed(0)+"k":Math.round(n).toString();}
function roundRect(ctx,x,y,w,h,r){if(h<=0)return;ctx.beginPath();ctx.roundRect(x,y,Math.max(2,w),h,Math.min(r,h/2));ctx.fill();}
function fillCategories(type,selected){$("entryCategory").innerHTML=categories[type].map(c=>`<option ${c===selected?"selected":""}>${c}</option>`).join("");}
function setType(type){activeType=type;$("entryType").value=type;document.querySelectorAll(".type-option").forEach(b=>b.classList.toggle("selected",b.dataset.type===type));fillCategories(type);}
function openModal(t=null){
  $("transactionForm").reset(); $("editId").value=t?.id||""; $("entryTitle").value=t?.title||""; $("entryAmount").value=t?.amount??""; $("entryDate").value=t?.date||localDate(); $("entryNote").value=t?.note||"";
  setType(t?.type||"expense"); if(t)fillCategories(t.type,t.category);
  $("modalTitle").textContent=t?"แก้ไขรายการ":"เพิ่มรายการใหม่"; $("modalBackdrop").classList.remove("hidden"); $("entryTitle").focus();
}
function closeModal(){$("modalBackdrop").classList.add("hidden");}
function localDate(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;}
function exportCsv(){
  if(!transactions.length){showToast("ยังไม่มีข้อมูลสำหรับส่งออก");return;}
  const rows=[["วันที่","ประเภท","ชื่อรายการ","หมวดหมู่","จำนวนเงิน","หมายเหตุ"],...transactions.map(t=>[t.date,t.type==="income"?"รายรับ":"รายจ่าย",t.title,t.category,t.amount,t.note||""])];
  const csv="\uFEFF"+rows.map(r=>r.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8;"}));const a=document.createElement("a");a.href=url;a.download=`my-money-${localDate()}.csv`;a.click();URL.revokeObjectURL(url);showToast("ส่งออกไฟล์ CSV แล้ว");
}
$("openModal").addEventListener("click",()=>openModal()); $("closeModal").addEventListener("click",closeModal); $("cancelModal").addEventListener("click",closeModal);
$("modalBackdrop").addEventListener("click",e=>{if(e.target===$("modalBackdrop"))closeModal();});
document.querySelectorAll(".type-option").forEach(b=>b.addEventListener("click",()=>setType(b.dataset.type)));
$("transactionForm").addEventListener("submit",e=>{
  e.preventDefault();const amount=Number($("entryAmount").value);
  if(!Number.isFinite(amount)||amount<=0){showToast("กรุณากรอกจำนวนเงินให้ถูกต้อง");return;}
  const id=$("editId").value;const item={id:id||`${Date.now()}-${Math.random().toString(16).slice(2)}`,type:activeType,title:$("entryTitle").value.trim(),amount,date:$("entryDate").value,category:$("entryCategory").value,note:$("entryNote").value.trim(),createdAt:Date.now()};
  if(!item.title||!item.date){showToast("กรุณากรอกข้อมูลให้ครบ");return;}
  if(id){const index=transactions.findIndex(t=>t.id===id);if(index>=0)transactions[index]={...transactions[index],...item};showToast("แก้ไขรายการแล้ว");}
  else{transactions.push(item);showToast("เพิ่มรายการเรียบร้อย");}
  save();refresh();closeModal();
});
$("transactionRows").addEventListener("click",e=>{
  const edit=e.target.closest("[data-edit]"),del=e.target.closest("[data-delete]");
  if(edit){const t=transactions.find(x=>x.id===edit.dataset.edit);if(t)openModal(t);}
  if(del){const t=transactions.find(x=>x.id===del.dataset.delete);if(t&&confirm(`ต้องการลบรายการ "${t.title}" ใช่หรือไม่?`)){transactions=transactions.filter(x=>x.id!==t.id);save();refresh();showToast("ลบรายการแล้ว");}}
});
["searchInput","typeFilter","monthFilter"].forEach(id=>$(id).addEventListener(id==="searchInput"?"input":"change",renderRows));
$("clearFilters").addEventListener("click",()=>{$("searchInput").value="";$("typeFilter").value="all";$("monthFilter").value="all";renderRows();});
$("exportCsv").addEventListener("click",exportCsv);
$("chartYear").addEventListener("change",renderChart);
window.addEventListener("resize",()=>{clearTimeout(window.__chartResize);window.__chartResize=setTimeout(renderChart,100);});
$("today").textContent=new Date().toLocaleDateString("th-TH",{weekday:"short",day:"numeric",month:"short",year:"numeric"});
const years=[...new Set([new Date().getFullYear(),...transactions.map(t=>+t.date.slice(0,4))])].sort((a,b)=>b-a);
$("chartYear").innerHTML=years.map(y=>`<option value="${y}">${y+543}</option>`).join("");
refresh();
