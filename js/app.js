"use strict";
/* The Money Trail. Questions live in questions.js. */
const POINTS={"Recall/Understand":4,"Application":6,"HOTS":10};
const TOTAL=QUESTIONS.length;                              // 18
const ILMS=ILM_NAMES.length;                               // 8 ILMs, with 2 or 3 questions each
const ILM_OF=QUESTIONS.map(q=>ILM_NAMES.indexOf(q.ilm));   // which ILM each question belongs to
const PER_MILESTONE=6;
const READ_LONG=8000,READ_SHORT=5000,LONG_QUESTION=0;      // reading time: the original gives every FE question 8 seconds

const $=id=>document.getElementById(id);
const stage=$("stage"),nextBtn=$("nextBtn");
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const plain=t=>String(t).replace(/^\s*[A-C][).]\s+/i,"");  // options show no A, B, C
const answeredIn=(k,done)=>ILM_OF.slice(0,done).filter(x=>x===k).length;
const sizeOf=k=>ILM_OF.filter(x=>x===k).length;
let screen="intro",index=0,answers=[],order=[],sound=false,readTimer=null;

const app=$("board");
const still=matchMedia("(prefers-reduced-motion:reduce)").matches;
const SHORT=["Money Trail","Budgeting","Expenses","Savings","SWOT Analysis","Marketing","Pitching","Customer Relations"];
const COLOUR=["#ff9ab5","#ffb870","#ffe066","#86e3b9","#8ccfff","#aab8ff","#d3adff","#f5b9a4"];
const REWARDS=["Wallet","Piggy Bank","Bank Vault","Money Tree"];

/* ---------- The board: 20 squares round the edge ----------
   0 is Start, 1 to 18 are the questions, 19 is the Bank, next to Start, so money goes round in a cycle. */
const CELLS=(()=>{
  const m=24,g=8,w=227,top=146,side=248,c=[];
  const col=i=>m+i*(w+g);
  for(let i=0;i<8;i++)c.push({x:col(i),y:m,w,h:top});                       // 0 to 7, left to right
  for(let j=0;j<2;j++)c.push({x:col(7),y:m+top+g+j*(side+g),w,h:side});     // 8 and 9, down the right
  for(let i=7;i>=0;i--)c.push({x:col(i),y:860-m-top,w,h:top});               // 10 to 17, right to left
  for(let j=1;j>=0;j--)c.push({x:m,y:m+top+g+j*(side+g),w,h:side});          // 18 and 19, up the left
  return c;
})();
const RUPEE=`<text x="50" y="52" text-anchor="middle" dominant-baseline="central" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="50" fill="#a86b00">₹</text>`;
const COIN=`<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="47" fill="#e8a200"/><circle cx="50" cy="47" r="45" fill="#ffc93c"/><circle cx="50" cy="47" r="34" fill="none" stroke="#e8a200" stroke-width="5"/><g transform="translate(0 -3)">${RUPEE}</g></svg>`;
const STAMP=`<svg class="stamp" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#ffc93c" stroke="#e8a200" stroke-width="7"/>${RUPEE}</svg>`;
const FLAG=`<svg class="flag" viewBox="0 0 28 34" aria-hidden="true"><path d="M0 0h5l23 9L5 18v16H0Z"/></svg>`;
const BANK=`<svg viewBox="0 0 60 56" aria-hidden="true"><path d="M30 2L58 16H2Z" fill="#16193a"/><path d="M8 20h8v24H8ZM26 20h8v24h-8ZM44 20h8v24h-8Z" fill="#16193a"/><path d="M2 48h56v8H2Z" fill="#16193a"/></svg>`;

// done: squares answered. The coin stands on square "at".
function drawBoard(done,at,scores,animate){
  let html="";
  CELLS.forEach((c,n)=>{
    const pos=`left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`;
    if(n===0){html+=`<div class="cell corner" style="${pos}"><strong>Start</strong><span>Earn money</span></div>`;return;}
    if(n===19){html+=`<div class="cell corner" style="${pos}">${BANK}<strong>Bank</strong><span>Save and grow</span></div>`;return;}
    const q=n-1,k=ILM_OF[q],first=ILM_OF.indexOf(k)===q;
    const body=scores?(first?`<div class="score"><strong>${scores[k].p}/${scores[k].max}</strong><span>points</span></div>`:STAMP)
      :`<span class="no">${n}</span>${q<done?STAMP:""}`;
    html+=`<div class="cell${q<done?" done":""}${screen==="question"&&q===at-1?" now":""}" style="${pos}">
      <div class="band" style="background:${COLOUR[k]}">${first?esc(SHORT[k]):""}</div><div class="body">${n%PER_MILESTONE===0?FLAG:""}${body}</div></div>`;
  });
  const keep=app.querySelector(".middle");
  app.innerHTML=html+`<div class="coin" id="coin">${COIN}</div>`;
  app.appendChild(keep||Object.assign(document.createElement("div"),{className:"middle",id:"middle"}));
  app.setAttribute("aria-label",`Game board: ${done} of ${TOTAL} squares answered.`);
  moveCoin(at,animate);
}
// The coin hops from the square it was on to square "at".
let coinAt=0;
function moveCoin(at,animate){
  const coin=$("coin"),corner=n=>n===0||n===19;
  // on Start and Bank the coin sits bottom right, clear of the label
  const place=n=>{const c=CELLS[n];coin.style.left=(corner(n)?c.x+c.w-50:c.x+c.w/2)+"px";coin.style.top=(corner(n)?c.y+c.h-48:c.y+c.h/2)+"px";};
  coin.style.transition="none";
  if(animate&&!still&&coinAt!==at){
    place(coinAt);
    void coin.offsetWidth;
    coin.style.transition="";
    coin.classList.add("hop");
  }
  place(at);
  coinAt=at;
}
const middle=html=>{$("middle").innerHTML=html;};

/* ---------- Reward drawings ---------- */
const PRIZE=[
  `<path d="M40 70h170q20 0 20 20v100q0 20-20 20H40q-20 0-20-20V90q0-20 20-20Z" fill="#8a4b24"/><path d="M20 96h210" stroke="#6b3818" stroke-width="6"/><path d="M60 70l90-40 30 40Z" fill="#7ee0b5"/><path d="M84 70l90-30 14 30Z" fill="#a5f0ce"/><path d="M160 120h80v50h-80q-12 0-12-12v-26q0-12 12-12Z" fill="#6b3818"/><circle cx="182" cy="145" r="10" fill="#ffc93c"/>`,
  `<ellipse cx="128" cy="130" rx="96" ry="72" fill="#ff9ab5"/><path d="M56 80l-8-38 40 20Z" fill="#ff7aa0"/><circle cx="60" cy="120" r="9" fill="#16193a"/><ellipse cx="34" cy="138" rx="20" ry="16" fill="#ff7aa0"/><circle cx="29" cy="136" r="4" fill="#16193a"/><circle cx="39" cy="136" r="4" fill="#16193a"/><path d="M90 196v18M166 196v18" stroke="#ff7aa0" stroke-width="20" stroke-linecap="round"/><rect x="104" y="60" width="50" height="10" rx="5" fill="#c4507a"/><path d="M222 120q22-8 16-26" fill="none" stroke="#ff7aa0" stroke-width="7" stroke-linecap="round"/><g transform="translate(104 2) scale(.5)">${COIN.replace(/<\/?svg[^>]*>/g,"")}</g>`,
  `<rect x="30" y="30" width="200" height="180" rx="22" fill="#5a6585"/><rect x="44" y="44" width="172" height="152" rx="14" fill="#7b88ad"/><circle cx="130" cy="120" r="48" fill="#5a6585"/><circle cx="130" cy="120" r="34" fill="#c9d0e6"/><path d="M130 86v68M96 120h68M106 96l48 48M154 96l-48 48" stroke="#5a6585" stroke-width="8" stroke-linecap="round"/><circle cx="130" cy="120" r="12" fill="#ffc93c"/><rect x="194" y="96" width="14" height="48" rx="7" fill="#ffc93c"/><path d="M50 210v10M210 210v10" stroke="#3d4663" stroke-width="16" stroke-linecap="round"/>`,
  `<path d="M118 214q4-60-4-100h28q-8 40-4 100Z" fill="#8a4b24"/><path d="M128 150q-30-20-40-50M130 140q30-14 44-40" fill="none" stroke="#8a4b24" stroke-width="12" stroke-linecap="round"/><circle cx="128" cy="78" r="64" fill="#41b883"/><circle cx="72" cy="110" r="44" fill="#41b883"/><circle cx="186" cy="110" r="44" fill="#41b883"/><circle cx="128" cy="62" r="44" fill="#5ccf97"/>${[[96,64],[150,46],[188,104],[70,112],[128,112],[160,140]].map(([x,y])=>`<g transform="translate(${x-17} ${y-17}) scale(.34)">${COIN.replace(/<\/?svg[^>]*>/g,"")}</g>`).join("")}<path d="M56 214h144" stroke="#16193a" stroke-width="8" stroke-linecap="round"/>`
].map(d=>`<svg viewBox="0 0 260 230" aria-hidden="true">${d}</svg>`);

/* ---------- Screens ---------- */
const bigCoin=`<svg viewBox="0 0 400 400" aria-hidden="true"><g class="spin">${COIN.replace("<svg","<svg x=\"40\" y=\"40\" width=\"320\" height=\"320\"")}</g></svg>`;
function say(html,art){middle(`<div class="say"><div>${html}</div>${art||bigCoin}</div>`);}
function districtsDone(done){return SHORT.filter((_,k)=>answeredIn(k,done)===sizeOf(k));}
function list(a){return a.length>1?a.slice(0,-1).join(", ")+" and "+a[a.length-1]:a[0]||"";}

function intro(){
  show("intro","","Start assessment");
  drawBoard(0,0);
  say(`<p class="sub">End of Skill assessment, about 20 minutes</p>
    <h1>The Money Trail</h1>
    <p>Congratulations on completing your Finance and Entrepreneurship journey! Let’s put your business skills to the test.</p>
    <p>Move your coin around the board. Each of the 18 squares is one question, across 8 districts. Reach the bank to finish the trail.</p>`);
}
function question(){
  const q=QUESTIONS[index],k=ILM_OF[index];
  show("question",`ILM ${k+1}`,"Next");
  drawBoard(index,index+1,null,true);
  middle(`<div class="quest"><div class="meta"><span><i style="background:${COLOUR[k]}"></i>Question ${index+1} of ${TOTAL}</span><span>${esc(ILM_NAMES[k])}</span></div>
      <div class="qtext" id="qtext" tabindex="-1">${esc(q.question)}</div></div>
    <div class="options" role="radiogroup" aria-labelledby="qtext">${order[index].map(o=>
      `<button class="option" role="radio" aria-checked="false" disabled><span class="text">${esc(plain(o.text))}</span><span class="back" aria-hidden="true">${COIN}<span class="fill"></span></span></button>`).join("")}</div>`);
  const time=openAfterReading(()=>{});
  document.querySelectorAll(".fill").forEach(f=>f.animate([{transform:"scaleX(0)"},{transform:"scaleX(1)"}],{duration:time,easing:"linear",fill:"forwards"}));
}
function milestone(n){
  const done=n*PER_MILESTONE,full=districtsDone(done);
  show("milestone",`Milestone ${n} of 3`,"Continue");
  drawBoard(done,done,null,true);
  say(`<p class="sub">Milestone ${n} of 3</p>
    <h1>${n===3?"Fantastic!":"Well done!"}</h1>
    <p>You’ve completed ${done} questions.</p>
    <p>${n===3?"Your coin has travelled the whole trail. Next stop: the bank.":`Your coin has crossed ${full.length} districts: ${esc(list(full))}.`}</p>`);
}
function confirmScreen(){
  show("confirm","Final submission","Confirm submit");
  drawBoard(TOTAL,19,null,true);
  say(`<p class="sub">Assessment complete</p>
    <h1>Ready to submit?</h1>
    <p>You have answered all 18 questions. Once submitted, your answers are locked and cannot be changed.</p>
    <p>Your result summary will be displayed after submission.</p>`);
}
function report(){
  const s=score();
  show("report","Result report","End");
  drawBoard(TOTAL,19,s.ilm);
  middle(`<div class="result"><div class="award">${PRIZE[s.reward-1]}<strong>${REWARDS[s.reward-1]}</strong><span>Reward ${s.reward} of 4</span></div>
    <div class="figures"><h1>You scored<br>${s.pct.toFixed(1)}%</h1><p>Trail complete! Your points for each ILM are on its first square.</p><strong>${s.points}/${s.max}</strong><span>Rank points</span></div>
    <div class="levels"><h2>Results by thinking level</h2>${levelBars(s)}</div></div>`);
}
function end(){
  show("end","","");
  drawBoard(TOTAL,19);
  say(`<h1>Thank you!</h1><p>Hey, entrepreneur! You have completed your final assessment. Keep exploring, keep creating, and keep pushing the boundaries!</p>`);
}

/* ================= Assessment engine =================
   Scoring (by correctIndex), shuffle seed and reward limits match Y1_L3_FE_EOS_V1. */
function fit(){                               // fixed 1920 x 1080 stage, scaled to fit the window
  const s=Math.min(innerWidth/1920,innerHeight/1080);
  stage.style.transform=`translate(-50%,-50%) scale(${s})`;
}
function setSound(on){
  sound=on;
  $("soundBtn").textContent=`Sound: ${on?"On":"Off"}`;
  $("soundBtn").setAttribute("aria-pressed",on);
  const b=$("bgm");
  if(!on){b.pause();return;}
  b.volume=.16;
  const p=b.play();
  if(p)p.catch(()=>{if(sound)setSound(false);});
}
function show(name,label,button){
  clearTimeout(readTimer);
  screen=name;
  stage.dataset.screen=name;
  $("ilmIndicator").textContent=label;
  nextBtn.hidden=!button;
  nextBtn.textContent=button;
  nextBtn.disabled=false;
}
function shuffle(list,seed){
  const a=list.slice();
  let x=(seed>>>0)||123456789;
  for(let i=a.length-1;i>0;i--){x=(1664525*x+1013904223)>>>0;const j=x%(i+1);[a[i],a[j]]=[a[j],a[i]];}
  return a;
}
function start(){
  index=0;
  answers=Array(TOTAL).fill(null);
  order=QUESTIONS.map((q,i)=>shuffle(q.options.map((text,original)=>({text,original})),(i+1)*997+q.question.length));
  setSound(true);
  question();
}
// Wires up the options that question() has just drawn, and opens them after the reading time.
function openAfterReading(onOpen){
  const list=[...document.querySelectorAll(".option")],length=QUESTIONS[index].question.length;
  const time=length>LONG_QUESTION?READ_LONG:READ_SHORT;
  nextBtn.disabled=true;
  list.forEach((b,i)=>{b.onclick=()=>choose(i);});
  $("qtext").focus({preventScroll:true});
  readTimer=setTimeout(()=>{list.forEach(b=>{b.disabled=false;});onOpen();},time);
  return time;
}
function choose(i){
  const list=[...document.querySelectorAll(".option")];
  if(screen!=="question"||!list[i]||list[i].disabled)return;
  answers[index]=order[index][i].original;
  list.forEach((b,n)=>{b.classList.toggle("selected",n===i);b.setAttribute("aria-checked",n===i);});
  nextBtn.disabled=false;
}
function isRight(q,i){return q.correctIndex!==undefined?answers[i]===q.correctIndex:q.options[answers[i]]===q.answer;}
function score(){
  const level={},ilm=ILM_NAMES.map(()=>({p:0,max:0}));
  Object.keys(POINTS).forEach(k=>{level[k]={p:0,max:0};});
  let points=0,correct=0,max=0;
  QUESTIONS.forEach((q,i)=>{
    const v=POINTS[q.thinking],k=ILM_OF[i];
    max+=v;level[q.thinking].max+=v;ilm[k].max+=v;
    if(!isRight(q,i))return;
    points+=v;correct++;level[q.thinking].p+=v;ilm[k].p+=v;
  });
  const pct=Math.round(points/max*1000)/10;
  return {level,ilm,points,correct,max,pct,reward:pct>=85?4:pct>=70?3:pct>=50?2:1};
}
function levelBars(s){
  return Object.entries(s.level).map(([k,v])=>
    `<div class="bar"><span>${esc(k)}</span><em>${v.p}/${v.max}</em><i><b style="width:${v.max?v.p/v.max*100:0}%"></b></i></div>`).join("");
}
function next(){
  if(nextBtn.disabled||nextBtn.hidden)return;
  if(screen==="intro")start();
  else if(screen==="question"){
    index++;
    if(index%PER_MILESTONE===0)milestone(index/PER_MILESTONE);else question();
  }
  else if(screen==="milestone"){if(index>=TOTAL)confirmScreen();else question();}
  else if(screen==="confirm"){setSound(false);report();}
  else if(screen==="report"){end();$("helpBtn").disabled=true;$("soundBtn").disabled=true;}
}
function help(open){
  $("overlay").hidden=!open;
  (open?$("closeDialog"):$("helpBtn")).focus();
}
nextBtn.onclick=next;
$("helpBtn").onclick=()=>help(true);
$("closeDialog").onclick=()=>help(false);
$("soundBtn").onclick=()=>setSound(!sound);
addEventListener("keydown",e=>{
  if(!$("overlay").hidden){
    if(e.key==="Escape")help(false);
    if(e.key==="Tab")e.preventDefault();
    return;
  }
  const pick={1:0,2:1,3:2}[e.key];
  if(pick!==undefined&&!e.ctrlKey&&!e.metaKey&&!e.altKey)choose(pick);
  else if(e.key==="Enter"&&!e.repeat&&!(e.target.closest&&e.target.closest("button"))){e.preventDefault();next();}
});
addEventListener("resize",fit);
fit();
intro();
