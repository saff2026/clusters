"use strict";
const PAGES=[["index", "الرئيسية"], ["map", "الخريطة"], ["clubcost", "تكلفة كل نادٍ"], ["regions", "المناطق"], ["clubs", "الأندية"], ["distance", "مسافة بين مدينتين"], ["designer", "مصمّم الهرم"]];
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const fmt=(v,d=0)=>v==null||!isFinite(v)?"—":Number(v).toLocaleString("en-US",{maximumFractionDigits:d,minimumFractionDigits:d});
const RTL={g:"جيد",a:"جزئي",r:"ضعيف"};
const chip=k=>`<span class="rt rt-${k}"><i></i>${RTL[k]}</span>`;

let D,C;                 // model data, cities
/* أندية الهواة (ملف الروابط الفرعية): الحالي للروابط المغلقة، والماضي للروابط التي ما زال تسجيلها مفتوحاً */
const AMATEUR=716;
const LIM0={
  road:{travel:[12000,15500],leg3:[750,1100],travel2:[21500,26000],leg2:[1600,1900]}
};
const COM0={step:[3,4],newc:[20,25],gap:[5,10],str3:[30,40],str2:[60,70],gap2:[1.5,3],close:[0.85]};
let LIM=JSON.parse(JSON.stringify(LIM0)), COM=JSON.parse(JSON.stringify(COM0));
const COST=Object.assign({pax:30,lo:0.79,hi:1.26,thr:120,over:""},(()=>{try{return JSON.parse(localStorage.getItem("pyr_cost")||"{}")}catch(e){return{}}})());
const saveCost=()=>{try{localStorage.setItem("pyr_cost",JSON.stringify(COST))}catch(e){}};
const grade=(v,[a,b])=>v==null||!isFinite(v)?"r":(v<=a?"g":(v<=b?"a":"r"));
const M=()=>D.road;
const LM=()=>LIM.road;
const rn=i=>D.regions[i].ar;
const strongOf=i=>D.regions[i].c[1]+D.regions[i].c[2];
const popOf=i=>D.regions[i].pop;
const TOT_STRONG=()=>D.regions.reduce((s,r)=>s+r.c[1]+r.c[2],0);

/* ---------- group maths (same model as the deck) ---------- */
function meanReg(g,Mx){if(g.length<2)return 80;let s=0,c=0;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++){s+=Mx[g[i]][g[j]];c++}return s/c}
function legReg(g,Mx){let m=0;for(let i=0;i<g.length;i++)for(let j=i+1;j<g.length;j++)m=Math.max(m,Mx[g[i]][g[j]]);return m}
function evalGroups(groups,n=16){
  const Mx=M();
  const per=groups.map(g=>{const mean=meanReg(g,Mx);return{regs:g,pop:g.reduce((s,i)=>s+popOf(i),0),strong:g.reduce((s,i)=>s+strongOf(i),0),mean,km:(n-1)*2*mean,leg:legReg(g,Mx)}});
  const pops=per.map(p=>p.pop);
  return{per,km:per.reduce((s,p)=>s+p.km,0)/per.length,leg:Math.max(...per.map(p=>p.leg)),ratio:Math.max(...pops)/Math.min(...pops),
    share:Math.max(...per.map(p=>p.strong))/TOT_STRONG()*100};
}
const TALIAS={"الشقيق – الأحساء":"الشقيق (الأحساء)"};let CIDX=null;
function cidx(n){n=TALIAS[n]||n;if(!CIDX){CIDX={};C.n.forEach((x,i)=>CIDX[x]=i)}return CIDX[n]}
function townKm(a,b){const i=cidx(a),j=cidx(b);if(i==null||j==null)return null;if(i===j)return 0;return C.km[i][j]}
function clubsMean(regs,Mx){let s=0,c=0;for(let i=0;i<regs.length;i++)for(let j=i+1;j<regs.length;j++){s+=regs[i]===regs[j]?80:Mx[regs[i]][regs[j]];c++}return s/c}
const THIRD_NAMES={A:"الأقرب جواراً",B:"أزواج حسب الحجم",C:"فصل المناطق الكبرى",D:"مجموعة وسطى واسعة",E:"الشرقية منفردة"};
const SPLIT_NAMES={"1,2,3":"شرق مقابل غرب","0,3,4":"قلب مقابل أطراف","0,1,4":"الساحل مقابل الداخل","0,1,2":"الثلاثة الكبار مقابل البقية"};
function splits(groups){ // choose 3 of the 5 groups for Second Division group 1
  const out=[],k=groups.length;
  for(let a=0;a<k;a++)for(let b=a+1;b<k;b++)for(let c=b+1;c<k;c++){
    const A=[a,b,c],B=[...Array(k).keys()].filter(i=>!A.includes(i));
    out.push({a:A,groups:[A.flatMap(i=>groups[i]),B.flatMap(i=>groups[i])]});
  }
  return out;
}
function evalSplit(sp,n=16){const e=evalGroups(sp.groups,n);return{...sp,km:e.km,leg:e.leg,ratio:e.ratio,share:e.share,per:e.per}}

/* ---------- small ui helpers ---------- */
const names=ids=>ids.map(rn).join("، ");
function copyBtn(id){return `<button class="ghost" type="button" data-copy="${id}">نسخ الجدول</button>`}
document.addEventListener("click",e=>{
  const b=e.target.closest("[data-copy]");if(!b)return;
  const t=document.getElementById(b.dataset.copy);if(!t)return;
  const tsv=[...t.querySelectorAll("tr")].map(r=>[...r.children].map(c=>c.innerText.replace(/\s+/g," ").trim()).join("\t")).join("\n");
  const done=()=>{const o=b.textContent;b.textContent="تم النسخ";setTimeout(()=>b.textContent=o,1500)};
  try{navigator.clipboard.writeText(tsv).then(done,()=>{b.textContent="تعذّر النسخ"})}catch(_){b.textContent="تعذّر النسخ"}
});
function tbl(id,head,rows,cls=""){
  return `<div class="scroll"><table id="${id}" class="${cls}"><thead><tr>${head.map(h=>`<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function cellR(k,main,sub){return `<div class="cell">${chip(k)}<small>${main}${sub?` · ${sub}`:""}</small></div>`}

/* ---------- limits panel ---------- */
const LIMDEF=[["road","travel","السفر القصير (كم للنادي في السنة)"],["road","leg3","أطول رحلة في الثالثة (كم)"],["road","travel2","سفر مجموعتي الثانية (كم)"],["road","leg2","أطول رحلة في الثانية (كم)"]];
function buildLimits(){
  const m="road",box=$("#limits");if(!box)return;
  const set=(grp,key,idx,val)=>{(grp==="com"?COM:LIM[m])[key][idx]=Number(val);renderAll()};
  const f=(grp,key,label)=>{const arr=(grp==="com"?COM:LIM[m])[key];return `<div><span>${label}</span><label>جيد ≤ <input type="number" step="any" data-g="${grp}" data-k="${key}" data-i="0" value="${arr[0]}"></label>${arr.length>1?`<label>جزئي ≤ <input type="number" step="any" data-g="${grp}" data-k="${key}" data-i="1" value="${arr[1]}"></label>`:""}</div>`};
  box.innerHTML=[f("m","travel","السفر القصير (كم)"),f("m","leg3","أطول رحلة، الثالثة (كم)"),f("m","travel2","السفر، الثانية (كم)"),f("m","leg2","أطول رحلة، الثانية (كم)"),
    f("com","step","القفزة بين الدرجات (مرّات)"),f("com","newc","أندية جديدة (٪ من 716 هواة)"),f("com","gap","فجوة السكان لكل نادٍ (مرّات)"),f("com","str3","قوة الثالثة: حصة أكبر مجموعة (٪)"),f("com","str2","قوة الثانية: حصة المجموعة الأكبر (٪)"),f("com","gap2","فجوة سكان الثانية (مرّات)"),f("com","close","الأقرب بين الدرجات: كل درجة ≤ هذه النسبة من التي فوقها")].join("");
  $$("input",box).forEach(inp=>inp.addEventListener("change",()=>set(inp.dataset.g,inp.dataset.k,Number(inp.dataset.i),inp.value)));
}
$("#limReset")&&$("#limReset").addEventListener("click",()=>{LIM=JSON.parse(JSON.stringify(LIM0));COM=JSON.parse(JSON.stringify(COM0));buildLimits();renderAll()});

/* ---------- panels ---------- */
function pSummary(){
  const A=D.ops.OPS.A,B=D.ops.OPS.B,N=D.todayN;
  const th=evalGroups(D.third.E),sp=splits(D.third.E).map(s=>evalSplit(s)).find(s=>s.a.join()==="0,1,4");
  const L=LM();
  $("#p-summary").innerHTML=`
  <h2>الخلاصة</h2>
  <p>هذا الموقع يجمع كل ما بُني في المشروع: بيانات الأندية الحالية، المناطق والمسافات، خيارات هيكل الدرجات، توزيع المجموعات، التقييم وتكاليف السفر. كل رقم يُحسب هنا من البيانات، فعدّل الحدود أو أساس المسافة وسترى الأثر مباشرة.</p>
  <div class="grid g4" style="margin-top:12px">
    <div class="tile"><b>${N} ← ${B.places}</b><span>أندية الدرجات الأولى إلى الرابعة: اليوم ← الهيكل المقترح 13-5-2</span></div>
    <div class="tile"><b>${B.new} (${fmt(B.newpct,1)}٪)</b><span>أندية جديدة تحتاج إليها الدرجات، من ${AMATEUR} فريقاً من فرق الهواة في الروابط الفرعية (ملف الاتحاد: الموسم الحالي للروابط المغلقة والماضي للمفتوحة)</span></div>
    <div class="tile"><b>${fmt(A.wk34)} ← ${fmt(B.wk34)}</b><span>كم يسافر النادي في الموسم (متوسط الثانية والثالثة): اليوم ← المقترح، بالطريق</span></div>
    <div class="tile"><b>${fmt(D.ops.M2)} كم</b><span>متوسط المسافة بين أندية الدرجة الأولى اليوم، بالطريق</span></div>
  </div>
  <h3>الهيكل المعتمد: 13-5-2</h3>
  <div class="card">
    <p><b>الدرجة الأولى:</b> 18 نادياً بلا تغيير. <b>الثانية:</b> 32 نادياً في مجموعتين من 16، والتقسيم الموصى به في الشرائح هو «الساحل مقابل الداخل». <b>الثالثة:</b> 80 نادياً في 5 مجموعات من 16 (تجميع «الشرقية منفردة»). <b>الرابعة:</b> 13 دوري منطقة من 16 نادياً.</p>
    <p class="note">تجميع الثالثة المعتمد: مكة والمدينة والباحة؛ الشرقية؛ الرياض والقصيم وحائل؛ تبوك والجوف والحدود الشمالية؛ عسير وجازان ونجران. سفر الثالثة الآن ${fmt(th.km)} كم للنادي، وأطول رحلة ${fmt(th.leg)} كم، وأكبر مجموعة فيها ${fmt(th.share)}٪ من الأندية القوية (50 نادياً).</p>
    <p class="note">تقسيم «الساحل مقابل الداخل» للثانية: ${fmt(sp.km)} كم للنادي، فجوة السكان ${fmt(sp.ratio,2)} مرة، وأكبر مجموعة فيها ${fmt(sp.share)}٪ من الأندية القوية.</p>
  </div>
  <div class="warn"><b>تنبيه:</b> في العرض التقديمي تُحسب أرقام السفر الرئيسية لـ13-5-2 على تقسيم «شرق مقابل غرب» (الأقصر) بينما تُوصي شريحة الثانية بـ«الساحل مقابل الداخل». لم يُحسم أيّهما المعتمد، وكلاهما تجده في قسم «توزيع الثانية».</div>
  <h3>كيف تستخدم الموقع</h3>
  <div class="card">
    <p><b>هيكل الدوريات:</b> مقارنة خيارات عدد الدرجات وتوزيع الأندية عليها، مع تقييم لكل معيار.</p>
    <p><b>توزيع الثالثة والثانية:</b> الخيارات الجاهزة، وتحتها أداة تبني بها توزيعك الخاص بتوزيع المناطق على المجموعات.</p>
    <p><b>تكاليف السفر:</b> تكلفة الطيران لـ30 شخصاً (قابلة للتغيير) مع إمكانية لصق أسعار تذاكر حقيقية.</p>
    <p><b>الخريطة، المناطق، الأندية، تكلفة كل نادٍ، مسافة بين مدينتين:</b> لكل موضوع صفحة خاصة، وتجدها كلها في شريط الصفحات أعلى كل صفحة.</p>
  </div>
  <p class="note">حدود التقييم الحالية للسفر القصير: جيد حتى ${fmt(L.travel[0])} كم، جزئي حتى ${fmt(L.travel[1])} كم.</p>`;
}

const DEPTH=[{k:"1",num:"اليوم",label:"النظام الحالي (مرجع)",games:"r"},{k:"X",num:"1",label:"3 درجات",games:"g"},{k:"3",num:"2",label:"4 درجات: الثانية والثالثة وطنيتان",games:"g"},{k:"4",num:"3",label:"4 درجات: الثانية وطنية",games:"g"},{k:"5",num:"4",label:"4 درجات: إقليمية من الثانية",games:"g",mine:true},{k:"Y",num:"5",label:"5 درجات",games:"g"}];
const TIERS=[{k:"A",label:"13-4-2 كما اليوم",sub:"الرابعة 13 · الثالثة 4 · الثانية 2",games:"r",eq:"r"},{k:"B",label:"13-5-2 إقليمي",sub:"الرابعة 13 · الثالثة 5 · الثانية 2",games:"g",eq:"g",mine:true},{k:"C",label:"18-6-2 ست مناطق",sub:"الرابعة 18 · الثالثة 6 · الثانية 2",games:"g",eq:"g"},{k:"D",label:"18-6-3 تقسيم الثانية",sub:"الرابعة 18 · الثالثة 6 · الثانية 3",games:"g",eq:"g"},{k:"E",label:"18-9-3 تسعة عناقيد",sub:"الرابعة 18 · الثالثة 9 · الثانية 3",games:"g",eq:"g"},{k:"F",label:"27-9-3 مناطق كاملة",sub:"الرابعة 27 · الثالثة 9 · الثانية 3",games:"g",eq:"g"}];
function mlist(o){return o.ml||[o.m2,o.m3,o.m4,o.m5].filter(v=>v!=null)}
function closerGrade(o){const m=mlist(o);let mx=0;for(let i=0;i<m.length-1;i++)mx=Math.max(mx,m[i+1]/m[i]);return{k:mx>1.0000001?"r":(mx>COM.close[0]?"a":"g"),mx,m}}
function pStructure(){
  const Q=D.ops.OPQ,S=D.ops.OPS,L=LM();
  const dRows=[["كم نادياً في كل درجة",...DEPTH.map(d=>(Q[d.k].n.join(" · ")))],
   ["مباريات كافية للنادي (30 فأكثر)",...DEPTH.map(d=>cellR(d.games,d.games==="g"?"كل نادٍ يلعب 30 مباراة فأكثر":"الرابعة بالكنوك أو أقل من 18"))],
   ["قفزات تدريجية",...DEPTH.map(d=>{const n=Q[d.k].n;let st=0;for(let i=0;i<n.length-1;i++)st=Math.max(st,n[i+1]/n[i]);return cellR(grade(st,COM.step),`أكبر قفزة ×${fmt(st,1)}`)})],
   ["أقرب بين الدرجات",...DEPTH.map(d=>{const c=closerGrade(Q[d.k]);return cellR(c.k,c.m.map(v=>fmt(v)).join(" ← ")+" كم")})],
   ["السفر القصير",...DEPTH.map(d=>cellR(grade(Q[d.k].wk34,L.travel),`${fmt(Q[d.k].wk34)} كم للنادي`))]];
  const dHead=["المعيار",...DEPTH.map(d=>`${d.num==="اليوم"?"اليوم":"خيار "+d.num}<br><small>${d.label}</small>${d.mine?'<span class="tag">خيارك</span>':""}`)];
  const tRows=[["كم نادياً في كل درجة",...TIERS.map(t=>S[t.k].n.join(" · "))],
   ["مباريات كافية للنادي",...TIERS.map(t=>cellR(t.games,t.games==="g"?"30 مباراة فأكثر":"الرابعة بالكنوك"))],
   ["تساوي المباريات داخل الدرجة",...TIERS.map(t=>cellR(t.eq,t.eq==="g"?"كل المجموعات بنفس الحجم":"تختلف بين المناطق"))],
   ["تمثيل عادل (سكان لكل نادٍ)",...TIERS.map(t=>{const v=S[t.k].t5sp;return cellR(v==null?"r":grade(v,COM.gap),v==null?"نجران بلا نادٍ في الرابعة":`الأعلى ÷ الأدنى ${fmt(v,1)}×`)})],
   ["أندية جديدة مطلوبة",...TIERS.map(t=>cellR(grade(S[t.k].newpct,COM.newc),`${fmt(S[t.k].new)} نادياً (${fmt(S[t.k].newpct,1)}٪)`))],
   ["أقرب بين الدرجات",...TIERS.map(t=>{const c=closerGrade(S[t.k]);return cellR(c.k,c.m.map(v=>fmt(v)).join(" ← ")+" كم")})],
   ["السفر القصير",...TIERS.map(t=>cellR(grade(S[t.k].wk34,L.travel),`${fmt(S[t.k].wk34)} كم للنادي`))]];
  const tHead=["المعيار",...TIERS.map(t=>`${t.label}<br><small>${t.sub}</small>${t.mine?'<span class="tag">المعتمد</span>':""}`)];
  $("#p-structure").innerHTML=`
  <h2>هيكل الدوريات</h2>
  <p>أولاً كم درجة نحتاج وأي درجة وطنية وأي درجة إقليمية، ثم كم نادياً وكم مجموعة في كل درجة. الأندية في الجدولين تُوضع على مدينة مركز منطقتها، والمسافات بالطريق. هذه الأرقام محسوبة في نموذج المشروع ومثبّتة على مسافات الطريق (الأساس العلوي لا يغيّرها)، أما الألوان فتتبع الحدود أعلاه.</p>
  <h3>السؤال الأول: عدد الدرجات وشكل كل درجة</h3>
  ${tbl("t-depth",dHead,dRows)}
  <p class="note">الخيار 3 درجات يقرّب الأندية كثيراً لكن قفزة الأندية بين الدرجات كبيرة؛ 5 درجات تُبقي آخر درجتين قريبتين جداً. إعادة التجميع الإقليمي مرتين تناسب 13 منطقة. ${copyBtn("t-depth")}</p>
  <h3>السؤال الثاني: كم نادياً في كل درجة وكم مجموعة</h3>
  ${tbl("t-tiers",tHead,tRows)}
  <p class="note">أندية اليوم: ${D.todayN} نادياً (18 · 32 · 40 · 61). ${copyBtn("t-tiers")}</p>`;
}

function renderGroupTable(id,e,n){
  return tbl(id,["المجموعة","المناطق","السكان (مليون)","الأندية القوية","متوسط المسافة","كم للنادي","أطول رحلة"],
    e.per.map((p,i)=>[`م${i+1}`,names(p.regs),fmt(p.pop/1e6,1),p.strong,p.regs.length>1?fmt(p.mean):"80 (داخل المنطقة)",fmt(p.km),p.regs.length>1?fmt(p.leg):"—"]));
}
let builder={groups:null,n:16};
function pThird(){
  const L=LM();
  const rows=Object.keys(D.third).map(k=>{const e=evalGroups(D.third[k]);
    return[`${k} ${THIRD_NAMES[k]}${k==="E"?'<span class="tag">المعتمد</span>':""}`,
      cellR(grade(e.share,COM.str3),`أكبر مجموعة ${fmt(e.share)}٪ من الأندية القوية`),
      cellR(grade(e.ratio,COM.gap),`${fmt(e.ratio,1)}× بين أكبر مجموعة وأصغرها`),
      cellR(grade(e.km,L.travel),`${fmt(e.km)} كم للنادي`),
      cellR(grade(e.leg,L.leg3),`${fmt(e.leg)} كم`)]});
  const detail=Object.keys(D.third).map(k=>`<h3>${k} ${THIRD_NAMES[k]}</h3>${renderGroupTable("g3-"+k,evalGroups(D.third[k]))}`).join("");
  if(!builder.groups)builder.groups=D.third.E.map(g=>g.slice());
  $("#p-third").innerHTML=`
  <h2>توزيع الدرجة الثالثة</h2>
  <p>كيف تُقسَّم المناطق الـ13 إلى 5 مجموعات في الدرجة الثالثة. في كل مجموعة 16 نادياً (30 مباراة)، ومتوسط المسافة محسوب بين المناطق بوزن متساوٍ لكل منطقة؛ المجموعة التي فيها منطقة واحدة تُحسب بـ80 كم داخل المنطقة، أي 2,400 كم للنادي.</p>
  ${tbl("t-third",["الخيار","قوة الأندية متوازنة؟","تمثيل السكان عادل؟","السفر القصير","أطول رحلة"],rows)}
  <p class="note">الأندية القوية = أندية الدرجتين الأولى والثانية اليوم (50 نادياً). ${copyBtn("t-third")}</p>
  <details open><summary>ابنِ توزيعك الخاص</summary>
    <p class="note">اختر مجموعة لكل منطقة. اترك مجموعة فارغة إن لم تحتجها.</p>
    <div class="row" id="bPre"><label>ابدأ من:</label>${Object.keys(D.third).map(k=>`<button class="ghost" type="button" data-pre="${k}">${k} ${THIRD_NAMES[k]}</button>`).join("")}<label>أندية المجموعة: <input type="number" id="bN" min="4" max="30" value="${builder.n}"></label></div>
    <div class="grid g4" id="bSel" style="margin-top:10px"></div>
    <div id="bOut" style="margin-top:12px"></div>
  </details>
  <details><summary>تفاصيل كل خيار جاهز</summary>${detail}</details>`;
  drawBuilder();
  $$("#bPre [data-pre]").forEach(b=>b.addEventListener("click",()=>{builder.groups=D.third[b.dataset.pre].map(g=>g.slice());drawBuilder()}));
  $("#bN").addEventListener("change",e=>{builder.n=Math.max(4,Number(e.target.value)||16);drawBuilder()});
}
function drawBuilder(){
  const k=Math.max(2,builder.groups.length+0);const assign={};builder.groups.forEach((g,gi)=>g.forEach(r=>assign[r]=gi));
  const G=7;
  $("#bSel").innerHTML=D.regions.map((r,i)=>`<label>${r.ar}<br><select data-r="${i}">${Array.from({length:G},(_,gi)=>`<option value="${gi}"${assign[i]===gi?" selected":""}>مجموعة ${gi+1}</option>`).join("")}</select></label>`).join("");
  $$("#bSel select").forEach(s=>s.addEventListener("change",()=>{
    const gs=Array.from({length:G},()=>[]);$$("#bSel select").forEach(x=>gs[Number(x.value)].push(Number(x.dataset.r)));
    builder.groups=gs.filter(g=>g.length);drawBuilder();}));
  const e=evalGroups(builder.groups,builder.n),L=LM();
  $("#bOut").innerHTML=`<div class="row"><span>${cellR(grade(e.share,COM.str3),`أكبر مجموعة ${fmt(e.share)}٪ من الأندية القوية`)}</span><span>${cellR(grade(e.ratio,COM.gap),`${fmt(e.ratio,1)}× بين أكبر مجموعة وأصغرها`)}</span><span>${cellR(grade(e.km,L.travel),`${fmt(e.km)} كم للنادي`)}</span><span>${cellR(grade(e.leg,L.leg3),`أطول رحلة ${fmt(e.leg)} كم`)}</span></div>${renderGroupTable("g3-b",e,builder.n)}`;
}

let secondGrp="E",secondCustom=null;
function pSecond(){
  const L=LM(),g=D.third[secondGrp];
  const list=splits(g).map(s=>evalSplit(s)).sort((a,b)=>a.km-b.km);
  const rows=list.map((s,i)=>{const nm=secondGrp==="E"?SPLIT_NAMES[s.a.join()]||"":"";
    return[`${i+1}${nm?` ${nm}`:""}${secondGrp==="E"&&s.a.join()==="0,1,4"?'<span class="tag">الموصى به</span>':""}`,
      s.a.map(x=>"م"+(x+1)).join("+")+" مقابل "+[0,1,2,3,4].filter(x=>!s.a.includes(x)).map(x=>"م"+(x+1)).join("+"),
      cellR(grade(s.share,COM.str2),`${fmt(s.share)}٪ من الأندية القوية في الأكبر`),
      cellR(grade(s.ratio,COM.gap2),`${fmt(s.ratio,2)}× بين المجموعتين`),
      cellR(grade(s.km,L.travel2),`${fmt(s.km)} كم للنادي`),
      cellR(grade(s.leg,L.leg2),`${fmt(s.leg)} كم`)]});
  $("#p-second").innerHTML=`
  <h2>توزيع الدرجة الثانية</h2>
  <p>تُبنى مجموعتا الثانية (16 نادياً لكل منها) من مجموعات الثالثة الخمس: ثلاث مجموعات مقابل اثنتين، فيكون عدد الاحتمالات 10. اختر تجميع الثالثة الذي تبني عليه.</p>
  <div class="row"><label>تجميع الثالثة: <select id="sg">${Object.keys(D.third).map(k=>`<option value="${k}"${k===secondGrp?" selected":""}>${k} ${THIRD_NAMES[k]}</option>`).join("")}</select></label></div>
  <p class="note">المجموعات: ${g.map((x,i)=>`م${i+1}: ${names(x)}`).join(" · ")}</p>
  ${tbl("t-second",["التقسيم (مرتب بالأقصر سفراً)","الجمع","قوة الأندية متوازنة؟","تمثيل السكان عادل؟","السفر القصير","أطول رحلة"],rows)}
  <p class="note">${copyBtn("t-second")}</p>
  <details><summary>ابنِ تقسيمك الخاص للثانية (مجموعتان من المناطق الـ13)</summary>
    <div class="grid g4" id="sSel"></div><div id="sOut" style="margin-top:12px"></div></details>`;
  $("#sg").addEventListener("change",e=>{secondGrp=e.target.value;pSecond()});
  if(!secondCustom)secondCustom=D.regions.map((_,i)=>list[0].groups[0].includes(i)?0:1);
  $("#sSel").innerHTML=D.regions.map((r,i)=>`<label>${r.ar}<br><select data-r="${i}"><option value="0"${secondCustom[i]===0?" selected":""}>مجموعة 1</option><option value="1"${secondCustom[i]===1?" selected":""}>مجموعة 2</option></select></label>`).join("");
  $$("#sSel select").forEach(s=>s.addEventListener("change",()=>{secondCustom[Number(s.dataset.r)]=Number(s.value);drawSecondCustom()}));
  drawSecondCustom();
}
function drawSecondCustom(){
  const a=[],b=[];secondCustom.forEach((v,i)=>(v===0?a:b).push(i));
  if(!a.length||!b.length){$("#sOut").innerHTML='<p class="note">ضع منطقة واحدة على الأقل في كل مجموعة.</p>';return}
  const e=evalGroups([a,b]),L=LM();
  $("#sOut").innerHTML=`<div class="row"><span>${cellR(grade(e.share,COM.str2),`${fmt(e.share)}٪ من الأندية القوية في الأكبر`)}</span><span>${cellR(grade(e.ratio,COM.gap2),`${fmt(e.ratio,2)}× بين المجموعتين`)}</span><span>${cellR(grade(e.km,L.travel2),`${fmt(e.km)} كم للنادي`)}</span><span>${cellR(grade(e.leg,L.leg2),`أطول رحلة ${fmt(e.leg)} كم`)}</span></div>${renderGroupTable("g2-b",e)}`;
}

/* ---------- costs ---------- */
function overrides(){
  const m={};COST.over.split(/\n/).forEach(l=>{const p=l.split(/[,\t;]/).map(x=>x.trim());if(p.length<3)return;
    const f=x=>D.regions.findIndex(r=>r.id.toLowerCase()===x.toLowerCase()||r.ar===x);
    const a=f(p[0]),b=f(p[1]),v=Number(p[2]);if(a>=0&&b>=0&&isFinite(v)){m[a+"|"+b]=v;m[b+"|"+a]=v}});return m}
function apFare(pa,pb){const v=D.air.fare[pa][pb];return v!=null?v:null}
function fareFn(k=1){const ov=overrides();return(a,b)=>{if(a===b||D.roadMin[a][b]<COST.thr)return 0;if(ov[a+"|"+b]!=null)return ov[a+"|"+b]*k;const v=apFare(D.air.reg[a],D.air.reg[b]);return v==null?null:v*k}}
function costGroup(regsList,n,F,cv){ // design: region set; unpriced flown pairs count 0 and are tallied in cv
  let s=0,c=0;
  for(let i=0;i<regsList.length;i++)for(let j=i+1;j<regsList.length;j++){const v=F(regsList[i],regsList[j]);if(cv){if(v===null){cv.f++;cv.u++}else if(v>0)cv.f++}s+=v||0;c++}
  return (n-1)*COST.pax*2*(s/c);
}
let APC={};
function apOf(n){if(APC[n]!=null)return APC[n];const i=cidx(n);let bi=-1,bd=1e9;D.air.codes.forEach((c,j)=>{const k=cidx(D.air.city[j]);const d=i===k?0:C.km[i][k];if(d!=null&&d<bd){bd=d;bi=j}});return APC[n]=bi}
function townFare(a,b,k,ov){
  const ia=cidx(a[0]),ib=cidx(b[0]);if(ia===ib)return 0;
  const rd=townKm(a[0],b[0]),mn=C.min[ia][ib],d=mn!=null?mn:(rd==null?null:rd*0.72);if(d!=null&&d<COST.thr)return 0;
  const pa=apOf(a[0]),pb=apOf(b[0]);if(pa===pb)return 0;const o=a[1]!==b[1]?ov[a[1]+"|"+b[1]]:null;if(o!=null)return o*k;const v=apFare(pa,pb);return v==null?null:v*k}
let pcSort={col:null,dir:1};
function perClub(){
  const ov=overrides(),rows=[],D3={2:"الأولى",3:"الثانية",4:"الثالثة"};
  [2,3,4].forEach(t=>{const g={};D.clubs.filter(c=>c[0]===t).forEach(c=>(g[c[4]||"-"]=g[c[4]||"-"]||[]).push(c));
    Object.keys(g).sort().forEach(k=>g[k].forEach(c=>{let fl=0,bus=0,sum=0,np=0;const bl=[];
      g[k].forEach(o=>{if(o===c)return;const f=townFare([c[2],c[3]],[o[2],o[3]],1,ov);if(f===null){fl++;np++}else if(f>0){fl++;sum+=f*COST.pax*2}else{bus++;bl.push(o[1])}});
      rows.push({t,tn:D3[t],g:k==="-"?"—":k.replace("المجموعة ","م"),club:c[1],town:c[2],ap:D.air.ar[apOf(c[2])],fl,bus,bl,np,cost:sum})}))});
  return rows;
}
function costGroupT(cl,F,cv){ // cl: array of [city,regionIdx] (today's real clubs, by town)
  let s=0,c=0;for(let i=0;i<cl.length;i++)for(let j=i+1;j<cl.length;j++){const v=F(cl[i],cl[j]);if(cv){if(v===null){cv.f++;cv.u++}else if(v>0)cv.f++}s+=v||0;c++}
  return (cl.length-1)*COST.pax*2*(s/c);
}
function costs(k){
  const F=fareFn(k),out={},ov=overrides();
  const TF=(a,b)=>townFare(a,b,k,ov);
  const club=t=>D.clubs.filter(c=>c[0]===t);
  const cvs={t2:{f:0,u:0},s_today:{f:0,u:0},t_today:{f:0,u:0},s_new:{f:0,u:0},t_new:{f:0,u:0}};
  const t2=club(2).map(c=>[c[2],c[3]]);out.t2={per:costGroupT(t2,TF,cvs.t2),n:18};
  const byG=t=>{const m={};club(t).forEach(c=>(m[c[4]]=m[c[4]]||[]).push([c[2],c[3]]));return Object.values(m)};
  const g3=byG(3),g4=byG(4);
  out.s_today={n:32,tot:g3.reduce((s,g)=>s+costGroupT(g,TF,cvs.s_today)*g.length,0)};out.s_today.per=out.s_today.tot/32;
  out.t_today={n:40,tot:g4.reduce((s,g)=>s+costGroupT(g,TF,cvs.t_today)*g.length,0)};out.t_today.per=out.t_today.tot/40;
  const tg=D.third[costs.grp||"E"];
  const sel=splits(tg).find(s=>s.a.join()===(costs.split||"0,1,4"));
  out.s_new={n:32,tot:sel.groups.reduce((s,g)=>s+costGroup(g,16,F,cvs.s_new)*16,0)};out.s_new.per=out.s_new.tot/32;
  out.t_new={n:80,tot:tg.reduce((s,g)=>s+(g.length>1?costGroup(g,16,F,cvs.t_new)*16:0),0)};out.t_new.per=out.t_new.tot/80;
  Object.keys(cvs).forEach(k=>out[k].miss=cvs[k].f?Math.round(cvs[k].u/cvs[k].f*100):0);
  return out;
}
function overBox(){return `<details><summary>أسعار التذاكر الحقيقية (اختياري)</summary>
    <p class="note">اكتب سطراً لكل مسار: المنطقة الأولى، المنطقة الثانية، السعر ذهاباً بالريال، مفصولة بفاصلة. الأسماء بالعربية أو الإنجليزية كما في جدول المناطق، مثال: <span class="ltr">Riyadh,Makkah,420</span></p>
    <textarea id="cOver" placeholder="Riyadh,Makkah,420">${COST.over}</textarea>
    <div class="row" style="margin-top:8px"><button class="act" id="cApply" type="button">تطبيق الأسعار</button></div></details>`}
function bindOver(re){$("#cApply").addEventListener("click",()=>{COST.over=$("#cOver").value;saveCost();re()})}
function pClubCost(){
  $("#p-clubcost").innerHTML=`
  <div class="card"><div class="row">
    <label>عدد المسافرين <input type="number" id="cPax" value="${COST.pax}" min="1"></label>
    <label>حد الطيران (دقائق بالسيارة) <input type="number" id="cThr" value="${COST.thr}"></label>
  </div></div>
  <p>كم يدفع كل نادٍ في الأولى والثانية والثالثة اليوم، بحسب منافسيه في مجموعته الفعلية. أقرب مطار لكل نادٍ يُحسب بمسافة الطريق إلى مدينة المطار.</p>
  <p class="note">لكل نادٍ: مباريات الخروج عند كل منافس في مجموعته الفعلية؛ ما استغرق ساعتين بالسيارة فأكثر يُحسب 30 شخصاً × 2 × سعر التذكرة. ${copyBtn("t-pc")}</p>
  <div class="row"><label>الدرجة <select id="pcT"><option value="0">الكل</option><option value="2">الأولى</option><option value="3">الثانية</option><option value="4">الثالثة</option></select></label><label>ترتيب <select id="pcS"><option value="t">حسب الدرجة (الأعلى تكلفة أولاً)</option><option value="d">الأعلى تكلفة</option><option value="a">الأقل تكلفة</option><option value="n">الاسم</option></select></label></div>
  <div class="kp" id="pcK"></div><div id="pcOut"></div>
  ${overBox()}`;
  const upd=()=>{COST.pax=Number($("#cPax").value)||30;COST.thr=Number($("#cThr").value)||0;saveCost();pClubCost()};
  ["#cPax","#cThr"].forEach(x=>$(x).addEventListener("change",upd));
  const drawPc=()=>{const T=$("#pcT").value,S=$("#pcS").value,all=perClub();
    let r=all.filter(x=>T==="0"||String(x.t)===T);
    const keys=[x=>x.t,x=>x.g,x=>x.club,x=>x.town,x=>x.ap,x=>x.fl,x=>x.bus,x=>x.cost];
    if(pcSort.col!=null){const f=keys[pcSort.col],d=pcSort.dir;r.sort((a,b)=>{const u=f(a),v=f(b);const c=typeof u==="number"?u-v:String(u).localeCompare(String(v),"ar");return (c||a.t-b.t||b.cost-a.cost)*d})}
    else r.sort((a,b)=>S==="t"?(a.t-b.t||b.cost-a.cost):S==="d"?b.cost-a.cost:S==="a"?a.cost-b.cost:a.club.localeCompare(b.club,"ar"));
    const mxc=Math.max(0,...r.map(x=>x.cost)),sum=r.reduce((s,x)=>s+x.cost,0),top=r.find(x=>x.cost===mxc);
    $("#pcK").innerHTML=`<div><i>⚽</i><b>${r.length}</b><span>نادياً في العرض</span></div><div><i>💰</i><b>${fmt(r.length?sum/r.length/1000:0)} ألف</b><span>متوسط تكلفة النادي في الموسم (ريال)</span></div><div><i>🔝</i><b>${fmt(mxc/1000)} ألف</b><span>الأعلى: ${top?top.club:"—"}</span></div><div><i>🧮</i><b>${fmt(sum/1e6,1)} مليون</b><span>المجموع (ريال)</span></div>`;
    $("#pcOut").innerHTML=tbl("t-pc",["الدرجة","المجموعة","النادي","المدينة","أقرب مطار","رحلات بالطيارة","رحلات بالحافلة (أقل من ساعتين)","التكلفة (ألف ريال)"],r.map(x=>[tbadge(x.t),x.g,`<b>${x.club}</b>`,x.town,x.ap,x.fl,x.bus?`${x.bus}: ${x.bl.join("، ")}`:"0",`<div class="mv">${fmt(x.cost/1000)}</div><div class="mbar gold"><i style="width:${mxc?x.cost/mxc*100:0}%"></i></div>`]))+`<p class="note">الرحلات بالحافلة هي مباريات الخروج التي تستغرق أقل من ساعتين بالسيارة أو بين بلدتين على مطار واحد، مع أسماء الأندية المنافسة. اضغط على عنوان أي عمود لترتيب الجدول به، واضغط مرة ثانية لعكس الترتيب. متوسط الفئة المعروضة: ${r.length?fmt(r.reduce((s,x)=>s+x.cost,0)/r.length/1000):0} ألف ريال للنادي.</p>`;
    $("#t-pc").querySelectorAll("thead th").forEach((th,i)=>{th.style.cursor="pointer";th.title="اضغط للترتيب";if(pcSort.col===i)th.textContent+=pcSort.dir>0?" ▲":" ▼";th.addEventListener("click",()=>{pcSort=pcSort.col===i?{col:i,dir:-pcSort.dir}:{col:i,dir:(i===7||i===5)?-1:1};drawPc()})})};
  $("#pcT").addEventListener("change",drawPc);$("#pcS").addEventListener("change",()=>{pcSort={col:null,dir:1};drawPc()});drawPc();
  bindOver(pClubCost);
}
function pCosts(){
  costs.grp=costs.grp||"E";costs.split=costs.split||"0,1,4";
  const mid=costs(1),lo=costs(COST.lo),hi=costs(COST.hi);
  const row=(name,key,newKey)=>{
    const w=(o,k)=>o[k]?o[k]:null;
    const ms=(o,k)=>o[k].miss?` <small style="color:#b00">(${o[k].miss}٪ من رحلات الطيران بلا سعر)</small>`:"",per=(o,k)=>fmt(o[k].per/1000),tot=(o,k)=>fmt(o[k].tot!=null?o[k].tot/1e6:o[k].per*o[k].n/1e6,1);
    return[`<b>${name}</b>`,`${per(mid,key)} <small>(${per(lo,key)} إلى ${per(hi,key)})</small>${ms(mid,key)}`,newKey?`${per(mid,newKey)} <small>(${per(lo,newKey)} إلى ${per(hi,newKey)})</small>${ms(mid,newKey)}`:"بلا تغيير",tot(mid,key),newKey?tot(mid,newKey):"بلا تغيير"];
  };
  const rows=[row("الأولى (18 نادياً)","t2"),row("الثانية (32 نادياً)","s_today","s_new"),row("الثالثة (اليوم 40، المقترح 80)","t_today","t_new")];
  const totalNow=mid.t2.per*18+mid.s_today.tot+mid.t_today.tot,totalNew=mid.t2.per*18+mid.s_new.tot+mid.t_new.tot;
  const F=fareFn(1);
  const mat=D.regions.map((r,i)=>`<tr><th>${r.ar}</th>${D.regions.map((q,j)=>`<td>${i===j?"—":(F(i,j)===null?"لا سعر":fmt(F(i,j)))}</td>`).join("")}</tr>`).join("");
  $("#p-costs").innerHTML=`
  <h2>تكاليف السفر بالطيران</h2>
  <div class="warn"><b>أسعار منشورة فعلاً، بلا تقدير.</b> مواقع الطيران نفسها تحجب القراءة الآلية، فالأسعار من ثلاثة مصادر للرحلات المباشرة، والدولار بسعر 3.75 ريال: <b>(1) كاياك</b>: متوسط سعر الذهاب والإياب خلال 12 شهراً مقسوماً على 2، لـ21 مساراً. <b>(2) كيوي</b>: «السعر النموذجي للتذكرة باتجاه واحد» (منتصف المجال الذي ينشره الموقع)، لـ20 مساراً. <b>(3) سكاي سكانر وما شابهه</b> (ملف أسعار أحضرتَه): <b>أرخص</b> سعر مباشر رُصد بتاريخ محدد، لـ12 مساراً. هذا الثالث سعر أدنى وليس متوسطاً، فهو أقل من متوسط المصدرين الآخرين، والفرق يُنقص الرقم قليلاً. حيث وُجد سعر كاياك وسعر كيوي قارنتُهما (34 مقارنة): 30 منها بفرق لا يزيد عن 20٪، وأكبر فرق 40٪. <b>(4) كاياك وسكاي سكانر بالجدول الثاني</b> (يناير 2027): سعر وسطي لرحلة مباشرة أو برحلة بتوقف واحد، كما نُشر لراكب واحد باتجاه واحد؛ وقد يكون بعضها تذاكر منفصلة أو بانتظار طويل، وهذه موصوفة في الملف الأصلي. وإن لم يوجد أيٌّ منها، فالمسار بلا رحلة مباشرة يُحسب عبر الرياض أو جدة أو الدمام بمجموع أرخص رحلتين مباشرتين من هذه الأسعار، وهذا حساب مني على أسعار منشورة وليس سعر تذكرة واحدة مُسعَّرة. <b>ما لا سعر له</b> يظهر بلا رقم ولم أقدّره، وعمود «منها بلا سعر منشور» يبيّن عدده، فرقم كل ناد قد يكون ناقصاً. استبعدتُ مطار القيصومة لأنه بلا رحلات منتظمة مسعّرة. <b>مضاعفا الحدين:</b> نسبة أرخص وأغلى سعر في كاياك إلى متوسطه (0.79 و1.26)، فالمجال بين القوسين = الرقم × 0.79 إلى × 1.26. أسعار المجموعات من وكيل سفر ستختلف. الصق أسعارك الحقيقية في الخانة السفلية لتحلّ محل ما سبق.
</div>
  <div class="card"><div class="row">
    <label>عدد المسافرين <input type="number" id="cPax" value="${COST.pax}" min="1"></label>
    <label>حد الطيران (دقائق بالسيارة) <input type="number" id="cThr" value="${COST.thr}"></label>
    <label>مضاعف الحد الأدنى (أرخص سعر ÷ المتوسط) <input type="number" step="0.01" id="cLo" value="${COST.lo}"></label>
    <label>مضاعف الحد الأعلى (أغلى سعر ÷ المتوسط) <input type="number" step="0.01" id="cHi" value="${COST.hi}"></label>
  </div>
  <div class="row" style="margin-top:8px">
        <label>تجميع الثالثة المقترح <select id="cG">${Object.keys(D.third).map(k=>`<option value="${k}"${k===costs.grp?" selected":""}>${k} ${THIRD_NAMES[k]}</option>`).join("")}</select></label>
    <label>تقسيم الثانية <select id="cS">${splits(D.third[costs.grp]).map(s=>`<option value="${s.a.join()}"${s.a.join()===costs.split?" selected":""}>${costs.grp==="E"&&SPLIT_NAMES[s.a.join()]?SPLIT_NAMES[s.a.join()]:s.a.map(x=>"م"+(x+1)).join("+")}</option>`).join("")}</select></label>
  </div></div>
  <p>تكلفة النادي في الموسم = عدد الرحلات خارج الأرض × المسافرين × 2 (ذهاب وإياب) × متوسط سعر التذكرة بين مناطق المجموعة. الرحلة التي تستغرق ساعتين بالسيارة فأكثر (120 دقيقة، وتستطيع تغيير الحد) تُحسب بالطيارة، وما كان أقل من ساعتين فبالحافلة ولا يُحسب. الدرجة الرابعة (داخل المنطقة) لا تُحسب. الأولى والثانية والثالثة الحالية تُحسب بين البلدات الفعلية للأندية (من أقرب مطار لكل بلدة؛ بلدتان على مطار واحد تذهبان برّاً)، والمقترح بين مراكز المناطق بوزن متساوٍ.</p>
  ${tbl("t-cost",["الدرجة","اليوم: للنادي (ألف ريال)","المقترح: للنادي (ألف ريال)","اليوم: للدرجة كلها (مليون)","المقترح: للدرجة كلها (مليون)"],rows)}
  <div class="grid g2" style="margin-top:12px"><div class="tile"><b>${fmt(totalNow/1e6,1)} مليون ريال</b><span>مجموع سفر الدرجات الثلاث اليوم</span></div><div class="tile"><b>${fmt(totalNew/1e6,1)} مليون ريال</b><span>مجموع الدرجات الثلاث في الهيكل المقترح</span></div></div>
  <p class="note">لا يشمل: الفنادق والتنقل المحلي والإعاشة، ولا اتفاقيات الأسعار الجماعية. ${copyBtn("t-cost")}</p>
  ${overBox()}
  <details><summary>جدول سعر التذكرة بين المناطق (ريال، اتجاه واحد)</summary><div class="scroll"><table id="t-fare" class="heat"><thead><tr><th></th>${D.regions.map(r=>`<th>${r.ar}</th>`).join("")}</tr></thead><tbody>${mat}</tbody></table></div><p class="note">${copyBtn("t-fare")}</p></details>`;
  const upd=()=>{COST.pax=Number($("#cPax").value)||30;COST.thr=Number($("#cThr").value)||0;COST.lo=Number($("#cLo").value)||1;COST.hi=Number($("#cHi").value)||1;saveCost();pCosts()};
  ["#cPax","#cLo","#cHi","#cThr"].forEach(s=>$(s).addEventListener("change",upd));
  $("#cG").addEventListener("change",e=>{costs.grp=e.target.value;costs.split="0,1,4";pCosts()});
  $("#cS").addEventListener("change",e=>{costs.split=e.target.value;pCosts()});
  bindOver(pCosts);
}

/* ---------- data panels ---------- */
function heat(Mx,id){
  let mx=0;Mx.forEach((r,i)=>r.forEach((v,j)=>{if(i!==j)mx=Math.max(mx,v)}));
  const col=v=>{const t=Math.min(1,v/mx);return `background:color-mix(in srgb,var(--brand) ${Math.round(8+t*55)}%,var(--surface))`};
  return `<div class="scroll"><table id="${id}" class="heat"><thead><tr><th></th>${D.regions.map(r=>`<th>${r.ar}</th>`).join("")}</tr></thead><tbody>${Mx.map((r,i)=>`<tr><th>${D.regions[i].ar}</th>${r.map((v,j)=>`<td style="${i===j?"":col(v)}">${i===j?"80":fmt(v)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}
function pRegions(){
  const tot=D.regions.reduce((a,r)=>a.map((x,i)=>x+r.c[i]),[0,0,0,0,0]);
  const pops=D.regions.map(r=>r.pop),mxp=Math.max(...pops),totp=pops.reduce((s,x)=>s+x,0);
  const nz=v=>`<span class="nz${v?"":" z"}">${v}</span>`;
  const rows=D.regions.map(r=>[`<b>${r.ar}</b> <small class="ltr">${r.id}</small>`,r.hubAr,`<div class="mv">${fmt(r.pop)}</div><div class="mbar"><i style="width:${r.pop/mxp*100}%"></i></div>`,...r.c.map(nz),nz(r.c[1]+r.c[2])]);
  rows.push(["<b>المجموع</b>","",`<b>${fmt(totp)}</b>`,...tot.map(v=>`<b>${v}</b>`),`<b>${tot[1]+tot[2]}</b>`]);
  const big=D.regions[pops.indexOf(mxp)],topc=[...D.regions].sort((x,y)=>y.c.reduce((s,v)=>s+v,0)-x.c.reduce((s,v)=>s+v,0))[0];
  $("#p-regions").innerHTML=`
  <div class="kp"><div><i>📍</i><b>${D.regions.length}</b><span>منطقة إدارية</span></div><div><i>👥</i><b>${fmt(totp/1e6,1)} م</b><span>إجمالي السكان (تعداد 2022)</span></div><div><i>⚽</i><b>${tot.reduce((s,v)=>s+v,0)}</b><span>نادياً في كل الدرجات</span></div><div><i>🏙️</i><b>${big.ar}</b><span>الأكبر سكاناً: ${fmt(big.pop/1e6,1)} مليون</span></div><div><i>🏆</i><b>${topc.ar}</b><span>الأكثر أندية: ${topc.c.reduce((s,v)=>s+v,0)} نادياً</span></div></div>
  <p class="lead">كل نادٍ يوضع في مدينة مركز منطقته، والمسافة بين منطقتين هي مسافة السيارة بين مدينتي المركزين كما في قوقل مابس، ومسافة النادي إلى زميله في المنطقة نفسها 80 كم (افتراضي). السكان من تعداد 2022 (نُقلت من عمل سابق ولم أعد التحقق منها).</p>
  <h3 class="sh">الأندية والسكان لكل منطقة</h3>
  ${tbl("t-reg",["المنطقة","مدينة المركز","السكان","دوري روشن","الأولى","الثانية","الثالثة","الرابعة","الأندية القوية (الأولى + الثانية)"],rows)}
  <p class="note">${copyBtn("t-reg")}</p>
  <h3 class="sh">المسافة بين المناطق بالسيارة (كم)</h3>
  <div class="hlg"><span>أقرب</span><i></i><span>أبعد</span></div>
  ${heat(M(),"t-mat")}
  <p class="note">القطر (المنطقة نفسها) 80 كم افتراضاً. ${copyBtn("t-mat")}</p>`;
}
let clubFilter={tier:"0",reg:"-1",q:""};
const TIERN={1:"دوري روشن",2:"الأولى",3:"الثانية",4:"الثالثة",5:"الرابعة"};
const TBC={1:["#e6b93a","#4a3600"],2:["#0a3324","#fff"],3:["#006C35","#fff"],4:["#3aa56d","#fff"],5:["#bfe3cc","#0a3324"]};
const tbadge=t=>`<span class="tb" style="background:${TBC[t][0]};color:${TBC[t][1]}">${TIERN[t]}</span>`;
function pClubs(){
  const cnt=t=>D.clubs.filter(c=>t==="0"||c[0]==t).length;
  const tabs=[["0","كل الأندية"],...[1,2,3,4,5].map(t=>[String(t),TIERN[t]])];
  $("#p-clubs").innerHTML=`
  <div class="kp kf" id="kf">${tabs.map(([t,l])=>`<button type="button" data-t="${t}" class="${clubFilter.tier===t?"on":""}">${t==="0"?"":`<u style="background:${TBC[t][0]}"></u>`}<b>${cnt(t)}</b><span>${l}</span></button>`).join("")}</div>
  <p class="lead">قائمة أندية موسم 2026-27 من ملف الاتحاد: ${D.clubs.length} نادياً. كل نادٍ يُحسب في المنطقة الإدارية لمدينته.</p>
  <div class="tbar"><label>المنطقة <select id="fR"><option value="-1">كل المناطق</option>${D.regions.map((r,i)=>`<option value="${i}"${clubFilter.reg==i?" selected":""}>${r.ar}</option>`).join("")}</select></label>
  <label class="grow">بحث <input type="text" id="fQ" value="${clubFilter.q}" placeholder="اسم نادٍ أو مدينة…"></label></div>
  <div id="cl"></div>`;
  const draw=()=>{
    const r=D.clubs.filter(c=>(clubFilter.tier==="0"||c[0]==clubFilter.tier)&&(clubFilter.reg==="-1"||c[3]==clubFilter.reg)&&(!clubFilter.q||(c[1]+c[2]).includes(clubFilter.q)));
    $("#cl").innerHTML=tbl("t-clubs",["#","النادي","المدينة","المنطقة","الدرجة","المجموعة"],r.map((c,i)=>[i+1,`<b>${c[1]}</b>`,c[2],rn(c[3]),tbadge(c[0]),c[4]||"—"]))+`<p class="note">${r.length} نادياً ${copyBtn("t-clubs")}</p>`;
  };
  $$("#kf button").forEach(b=>b.addEventListener("click",()=>{clubFilter.tier=b.dataset.t;$$("#kf button").forEach(x=>x.classList.toggle("on",x===b));draw()}));
  $("#fR").addEventListener("change",e=>{clubFilter.reg=e.target.value;draw()});
  $("#fQ").addEventListener("input",e=>{clubFilter.q=e.target.value.trim();draw()});
  draw();
}
function pDistance(){
  const opt=C.n.map((n,i)=>`<option value="${i}">${n}</option>`).join("");
  $("#p-distance").innerHTML=`
  <p class="lead">مسافات السيارة وزمنها بين ${C.n.length} مدينة وبلدة: 166 منها من جدول قوقل مابس المحفوظ لدى مشروع «City cluster validation»، و31 بلدة صغيرة (مواقع أندية) أضيفت من OpenStreetMap لأن مفتاح قوقل لم يعمل. بعض الأزواج غير موجودة وتظهر «غير متوفرة».</p>
  <div class="card pick"><label>من <select id="dA">${opt}</select></label><button type="button" class="swp" id="dS" title="تبديل الاتجاه" aria-label="تبديل الاتجاه">⇄</button><label>إلى <select id="dB">${opt}</select></label></div><div id="dOut"></div>`;
  $("#dA").value=C.n.indexOf("الرياض");$("#dB").value=C.n.indexOf("جدة");
  const up=()=>{const a=Number($("#dA").value),b=Number($("#dB").value);
    const osm=(C.src[a]||C.src[b]),k=C.km[a][b],m=C.min[a][b],pp=0;
    const pa=apOf(C.n[a]),pb=apOf(C.n[b]),fare=apFare(pa,pb),fsrc=D.air.src[pa][pb];
    $("#dOut").innerHTML=a===b?"<p>اختر مدينتين مختلفتين.</p>":`<div class="route"><b>${C.n[a]}</b><span><i>${pa===pb?"🚗":"✈️ · 🚗"}</i></span><b>${C.n[b]}</b></div><div class="grid g3 dt"><div class="tile"><em>🚗</em><b>${k==null?"غير متوفرة":fmt(k)+" كم"}</b><span>مسافة السيارة${osm?" (من OpenStreetMap، ليست قوقل مابس)":" (قوقل مابس)"}</span></div><div class="tile"><em>⏱️</em><b>${m==null?"—":`${Math.floor(m/60)} س ${m%60} د`}</b><span>زمن السيارة</span></div><div class="tile"><em>✈️</em><b>${pa===pb?"—":(fare==null?"لا سعر منشور":fmt(fare)+" ريال")}</b><span>${pa===pb?"نفس المطار ("+D.air.ar[pa]+")":"تذكرة ذهاباً من "+D.air.ar[pa]+" إلى "+D.air.ar[pb]+" ("+({k:"متوسط 12 شهراً من كاياك",h:"عبر مطار مركزي: مجموع رحلتين",w:"من موقع كيوي: السعر النموذجي للاتجاه الواحد",d:"رحلة مباشرة من كاياك أو سكاي سكانر (يناير 2027)",q:"أسعار رحلة بتوقف واحد من كاياك (يناير 2027)",p:"سلسلة رحلات منشورة بتوقفين أو أكثر (مجموع أرخص سلسلة، تذاكر منفصلة)",s:"أرخص سعر مباشر رُصد (سكاي سكانر وما شابهه) بتاريخ محدد",e:"لا يوجد سعر منشور لهذا المسار في كاياك ولا كيوي"})[fsrc]+")"}</span></div></div>`};
  $("#dS").addEventListener("click",()=>{const t=$("#dA").value;$("#dA").value=$("#dB").value;$("#dB").value=t;up()});
  $("#dA").addEventListener("change",up);$("#dB").addEventListener("change",up);up();
}

/* ---------- pages ---------- */
const PANELS={summary:pSummary,structure:pStructure,third:pThird,second:pSecond,costs:pCosts,clubcost:pClubCost,regions:pRegions,clubs:pClubs,distance:pDistance};
const PAGE=window.PAGE||"index";
function renderAll(){ if(!D||!PANELS[PAGE])return; PANELS[PAGE](); }
const VER="20261225";
/* ---------- القائمة الجانبية (يمين الصفحة) ---------- */
const NAVI={index:"🏠",map:"🗺️",clubcost:"💰",regions:"📍",clubs:"⚽",distance:"📏",designer:"🧩"};
const NAVG=[["نظرة عامة",["index"]],["الأندية والمسافات",["map","clubs","regions","distance"]],["التكاليف والتصميم",["clubcost","designer"]]];
(function buildSidebar(){
  const old=document.getElementById("tabs");if(old)old.hidden=true;
  const lab=Object.fromEntries(PAGES),href=k=>k==="index"?"./":k+".html";
  const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
  const saved=store("pyr_sb");let rail=saved==null?PAGE==="map":saved==="1";
  const links=NAVG.map(([g,ks])=>`<div class="sbg">${g}</div>`+ks.map(k=>`<a href="${href(k)}"${k===PAGE?' aria-current="page"':""} title="${lab[k]}"><i>${NAVI[k]}</i><span>${lab[k]}</span></a>`).join("")).join("");
  const el=document.createElement("div");
  el.innerHTML=`<aside class="sb" id="sb" aria-label="قائمة الموقع"><a class="sbh" href="./"><img src="logo.png" alt="" onerror="this.remove()"><span><b>هرم الدوريات</b><small>مختبر الاتحاد السعودي</small></span></a><nav>${links}</nav><button type="button" class="sbt" id="sbT" aria-label="طيّ القائمة"><i>«</i><span>طيّ القائمة</span></button></aside>
  <header class="sbm"><button type="button" id="sbM" aria-label="فتح القائمة" aria-expanded="false">☰</button><b>${lab[PAGE]||"هرم الدوريات"}</b></header><div class="sbo" id="sbO"></div>`;
  document.body.append(...el.children);
  const b=document.body;b.classList.add("hasSb");
  const apply=()=>{b.classList.toggle("sbr",rail);$("#sbT").setAttribute("aria-label",rail?"توسيع القائمة":"طيّ القائمة");$("#sbT i").textContent=rail?"»":"«"};
  apply();
  $("#sbT").addEventListener("click",()=>{rail=!rail;store("pyr_sb",rail?"1":"0");apply();window.dispatchEvent(new Event("resize"));if(window.MAP)setTimeout(()=>MAP.invalidateSize(),260)});
  const drawer=o=>{b.classList.toggle("sbd",o);$("#sbM").setAttribute("aria-expanded",o)};
  $("#sbM").addEventListener("click",()=>drawer(!b.classList.contains("sbd")));
  $("#sbO").addEventListener("click",()=>drawer(false));
  document.addEventListener("keydown",e=>{if(e.key==="Escape")drawer(false)});
})();
Promise.all([fetch("data.json?v="+VER,{cache:"no-cache"}).then(r=>r.json()),fetch("cities.json?v="+VER,{cache:"no-cache"}).then(r=>r.json())]).then(([d,c])=>{D=d;C=c;["OPS","OPQ"].forEach(k=>Object.values(D.ops[k]).forEach(o=>{if(o&&o.new!=null)o.newpct=o.new/AMATEUR*100}));buildLimits();renderAll();if(window.onData)window.onData()}).catch(e=>{document.querySelector("main").innerHTML='<div class="warn">تعذّر تحميل البيانات: '+e.message+'</div>'});
