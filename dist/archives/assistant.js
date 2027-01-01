import {makeAssistantUtterance} from './assistant-voice.js?v=1';
import {bindVoice} from './voice-input.js?v=1';
const $=id=>document.getElementById(id);
const prompts=[
 ['Who is Ashutosh?',2],['Professional journey',3],['Creative skills',4],['Software and tools',5],['Best work',7],['Industries',3],['Contact',6],['Download résumé',6]
];
export function createGuideUI(session,{navigate,openBest,travel,reset,records}){
 const panel=$('terminal'),subtitle=$('subtitle'),output=$('terminalOutput'),form=$('questionForm'),input=$('question'),label=$('stationName'),details=$('stationDetails');
 const synth=window.speechSynthesis;let speechEnabled=true,voiceActive=false,utterance,st=0,closed=false;
 const descriptions={
  1:['ASSISTANT STATION','Ask Miss Minutes about Ashutosh or choose a station.'],
  2:['PROFILE & BIO',records.introduction],
  3:['CREATIVE TIMELINE',records.experience+' of experience. Explore the four creative branches and career records.'],
  4:['CREATIVE SKILLS','Creative and post-production capabilities.'],
  5:['DESIGN & EDITING TOOLS','Editing, motion graphics and AI tools Ashutosh uses.'],
  6:['CONTACT & COLLABORATION',records.location+' · Available for '+records.availability.toLowerCase()+'.']
 };
 function moveGuide(i){if(i>=1&&i<=6){session.station=i;session.guide=true;session.mode='point';session.materialized=performance.now();session.dirty=true;navigate(i);setTimeout(()=>{if(!session.speaking){session.mode='idle';session.dirty=true}},1600)}}
 function speak(text,mode='wave'){
  subtitle.textContent=text;subtitle.hidden=false;output.textContent=text;session.mode=mode;session.speaking=true;session.dirty=true;const token=++st;
  try{synth?.cancel()}catch{}
  clearTimeout(utterance);
  function end(){if(token!==st)return;session.speaking=false;session.mode='idle';session.dirty=true;setTimeout(()=>{if(token===st)subtitle.hidden=true},2500)}
  if(speechEnabled&&voiceActive&&synth&&typeof SpeechSynthesisUtterance!=='undefined'){
   const u=makeAssistantUtterance(text);
   u.onend=end;u.onerror=end;synth.speak(u);
  }
  utterance=setTimeout(end,Math.max(1800,text.length*63));
 }
 const record=$('stationRecord');
 function renderRecord(i){
  record.replaceChildren();record.hidden=![2,3,4,5,6].includes(i);if(record.hidden)return;
  const node=(tag,text,cls)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(cls)el.className=cls;return el};
  const heading=t=>record.append(node('h3',t,'record-section'));
  const entry=(title,body)=>{let el=node('div','','record-entry');el.append(node('strong',title),node('span',body));record.append(el)};
  const list=items=>{let ul=node('ul','','record-list');for(const t of items)ul.append(node('li',t));record.append(ul)};
  const link=(title,href,download=false)=>{let el=node('a',title,'record-link');el.href=href;if(download)el.download='';else if(href.startsWith('https:')){el.target='_blank';el.rel='noopener noreferrer'}record.append(el)};
  if(i===2){const img=node('img','','record-portrait');img.src=records.profilePhoto;img.alt=records.name;record.append(img);entry(records.name,records.profession);entry('LOCATION',records.location);heading('EDUCATION');for(const e of records.education)entry(e.institution,e.qualification+' · '+e.period)}
  if(i===3){entry(records.experience,records.achievement);heading('CAREER RECORDS');for(const e of records.careerDates)entry(e.period+' / '+e.title,e.description);heading('CREATIVE BRANCHES')}
  if(i===4)list(records.skills);
  if(i===5){list(records.tools);entry('PROFICIENCY',records.toolNote)}
  if(i===6){heading('CONTACT');link(records.contact.email,'mailto:'+records.contact.email);for(const p of records.contact.phones)link(p,'tel:'+p.replace(/[^+0-9]/g,''));link('WhatsApp ↗',records.socialLinks.whatsapp);link('Instagram ↗',records.socialLinks.instagram);link('LinkedIn ↗',records.socialLinks.linkedin);heading('RÉSUMÉ');link('Download ATS résumé (PDF)',records.resume.ats,true);link('Download creative résumé (PDF)',records.resume.creative,true)}
 }
 function showStation(i,{talk=false}={}){
  const d=descriptions[i]||descriptions[1];label.textContent=d[0];details.textContent=d[1];renderRecord(i);$('branches').hidden=i!==3;$('bestTerminal').hidden=i!==3;
  panel.hidden=false;panel.scrollTop=0;session.dirty=true;
  if(talk){moveGuide(i);speak(d[1],'point')}
 }
 function unlock(){voiceActive=true;session.dirty=true}
 function answer(text){
  const q=text.trim().toLowerCase();if(!q)return;
  unlock();panel.hidden=false;panel.scrollTop=0;
  if(/(?:go|take|open|show|visit|return).*(?:workshop|workspace)/.test(q)){travel('workshop');return}
  if(/(?:go|take|open|show|visit).*(?:work gallery|work section|selected work|all work)/.test(q)){travel('work');return}
  if(/best work|show.*work|portfolio project/.test(q)){showStation(3);speak('Ashutosh\'s selected work is available in the Work gallery. Select Open Best Work when you are ready.','point');moveGuide(3);$('bestTerminal').hidden=false;return}
  let i=0,res='';
  if(/resume|résumé|\bcv\b/.test(q)){i=6;res='Both the ATS-friendly and creative résumés are ready. Select your preferred PDF in the contact terminal.'}
  else if(/pric|cost|\brates?\b|budget|quote|charge|how much|fees?/.test(q)){i=6;res='For a quote, send Ashutosh your brief, video length and deadline via WhatsApp or email.'}
  else if(/whatsapp|contact|email|phone|social|instagram|linkedin|hire|availability|available|location|where.*based/.test(q)){i=6;res='Ashutosh is based in '+records.location+'. He is available for '+records.availability.toLowerCase()+'. Reach him by phone, WhatsApp, email, Instagram or LinkedIn.'}
  else if(/software|tools|resolve|after effects|inventory|equipment/.test(q)){i=5;res='He uses '+records.tools.join(', ')+'.'}
  else if(/skill|capabilit|expertise|creative skills/.test(q)){i=4;res='His skills include '+records.skills.join(', ')+'.'}
  else if(/journey|experience|industry|industries|career|timeline|food|hospitality|interior|real estate/.test(q)){i=3;res='He has '+records.experience+' of experience, with freelance work since 2023 and The Vivid View since 2025. He has edited 300+ marketing videos. His portfolio covers '+records.categories.map(c=>c.name).join(', ')+'.'}
  else if(/education|university|school|qualification/.test(q)){i=2;res=records.education.map(e=>e.institution+', '+e.qualification+', '+e.period).join('. ')}
  else if(/300|achievement|how many|videos edited/.test(q)){i=3;res=records.achievement+'.'}
  else if(/who|ashutosh|bio|introduc|about|designer/.test(q)){i=2;res=records.introduction}
  if(i){showStation(i);moveGuide(i);speak(res,'point')}
  else{label.textContent='ARCHIVE QUERY';details.textContent='Local archive search';renderRecord(0);$('branches').hidden=true;$('bestTerminal').hidden=true;speak('That record is not available in the verified archive. I can help with Ashutosh’s introduction, skills, industries, tools or contact records.','think');
   // The server endpoint is disabled by default. Custom questions use it only if
   // an approved deployment explicitly advertises an enabled provider.
   fetch('../api/archives-assistant',{method:'GET',cache:'no-store'}).then(r=>r.ok?r.json():null).then(config=>{
    if(!config?.enabled||input.value.trim())return;
    return fetch('../api/archives-assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:text})}).then(r=>r.ok?r.json():null).then(r=>{if(r?.answer)speak(r.answer,'think')})
   }).catch(()=>{});
  }
 }
 for(const [q] of prompts){let b=document.createElement('button');b.type='button';b.textContent=q;b.addEventListener('click',()=>answer(q));$('questions').append(b)}
 for(const c of records.categories){let b=document.createElement('button');b.type='button';b.textContent=c.name;b.onclick=()=>{unlock();speak(c.description,'point')};$('branches').append(b)}
 form.addEventListener('submit',e=>{e.preventDefault();const q=input.value.trim();input.value='';if(q)answer(q)});
 $('askGuide').onclick=()=>{unlock();showStation(1);if(!session.guide){session.guide=true;session.materialized=performance.now()}session.station=7;session.dirty=true;navigate(7);speak('Hello! I’m Miss Minutes, your archive guide. Choose a question or ask me about Ashutosh.','wave')};
 $('closeTerminal').onclick=()=>{panel.hidden=true;subtitle.hidden=true;try{synth?.cancel()}catch{};session.speaking=false;session.mode='idle';session.dirty=true};
 $('soundGuide').onclick=()=>{unlock();speechEnabled=!speechEnabled;$('soundGuide').setAttribute('aria-pressed',String(!speechEnabled));$('soundGuide').textContent=speechEnabled?'Voice on':'Voice off';if(!speechEnabled)synth?.cancel()};
 $('bestTerminal').onclick=()=>{synth?.cancel();openBest()};
 $('guideWorkshop').onclick=()=>travel('workshop');$('guideWork').onclick=()=>travel('work');
 const stopMic=bindVoice($('micGuide'),{onText:answer,onStatus:t=>output.textContent=t,stopSpeech:()=>{synth?.cancel();session.speaking=false}});
 window.addEventListener('pagehide',()=>{closed=true;stopMic();try{synth?.cancel()}catch{}});
 return {greet(){session.guide=true;session.station=0;session.materialized=performance.now();session.dirty=true;speak('Hey there! Welcome to the Temporal Archives. You’re here to learn about Ashutosh, right? I’m Miss Minutes, your guide. How can I help you today?','wave')},showStation,unlock,stop(){stopMic();try{synth?.cancel()}catch{};session.speaking=false;session.dirty=true}};
}
