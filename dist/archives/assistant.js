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
  2:['PROFILE & BIO',records.introduction+' A profile photograph has not been provided.'],
  3:['CREATIVE TIMELINE','Explore the four creative branches. Verified career dates and milestones have not been supplied.'],
  4:['CREATIVE SKILLS',records.skills.join(' · ')+'.'],
  5:['DESIGN & EDITING TOOLS',records.tools.join(' · ')+'. '+records.toolNote],
  6:['CONTACT & COLLABORATION','Contact details, social links and résumé are not yet available in the archive.']
 };
 function moveGuide(i){if(i>=1&&i<=6){session.station=i;session.guide=true;session.mode='point';session.materialized=performance.now();session.dirty=true;navigate(i);setTimeout(()=>{if(!session.speaking){session.mode='idle';session.dirty=true}},1600)}}
 function speak(text,mode='wave'){
  subtitle.textContent=text;subtitle.hidden=false;output.textContent=text;session.mode=mode;session.speaking=true;session.dirty=true;const token=++st;
  try{synth?.cancel()}catch{}
  clearTimeout(utterance);
  function end(){if(token!==st)return;session.speaking=false;session.mode='idle';session.dirty=true;setTimeout(()=>{if(token===st)subtitle.hidden=true},2500)}
  if(speechEnabled&&voiceActive&&synth&&typeof SpeechSynthesisUtterance!=='undefined'){
   const u=new SpeechSynthesisUtterance(text);u.lang='en-US';u.rate=.96;u.pitch=1.22;u.volume=.87;
   const voices=synth.getVoices(),v=voices.find(v=>v.lang==='en-US'&&/samantha|zira|jenny|aria/i.test(v.name))||voices.find(v=>v.lang==='en-US');if(v)u.voice=v;
   u.onend=end;u.onerror=end;synth.speak(u);
  }
  utterance=setTimeout(end,Math.max(1800,text.length*63));
 }
 function showStation(i,{talk=false}={}){
  const d=descriptions[i]||descriptions[1];label.textContent=d[0];details.textContent=d[1];$('branches').hidden=i!==3;$('bestTerminal').hidden=i!==3;
  panel.hidden=false;session.dirty=true;
  if(talk){moveGuide(i);speak(d[1],'point')}
 }
 function unlock(){voiceActive=true;session.dirty=true}
 function answer(text){
  const q=text.trim().toLowerCase();if(!q)return;
  unlock();panel.hidden=false;
  if(/(?:go|take|open|show|visit|return).*(?:workshop|workspace)/.test(q)){travel('workshop');return}
  if(/(?:go|take|open|show|visit).*(?:work gallery|work section|selected work|all work)/.test(q)){travel('work');return}
  if(/best work|show.*work|portfolio project/.test(q)){showStation(3);speak('Your selected work is available in the Work gallery. Select Open Best Work when you are ready.','point');moveGuide(3);$('bestTerminal').hidden=false;return}
  let i=0,res='';
  if(/resume|résumé|\bcv\b/.test(q)){i=6;res='The résumé file has not been provided yet. It is not available for download.'}
  else if(/contact|email|phone|social|instagram|linkedin|hire/.test(q)){i=6;res='Contact details and social links have not been supplied in the archive yet.'}
  else if(/software|tools|resolve|after effects|inventory|equipment/.test(q)){i=5;res=descriptions[5][1]}
  else if(/skill|capabilit|expertise|creative skills/.test(q)){i=4;res=descriptions[4][1]}
  else if(/journey|experience|industry|industries|career|timeline|food|hospitality|interior|real estate/.test(q)){i=3;res='His portfolio covers '+records.categories.map(c=>c.name).join(', ')+'. Verified career dates and milestones have not been supplied.'}
  else if(/who|ashutosh|bio|introduc|about|designer/.test(q)){i=2;res=records.introduction}
  if(i){showStation(i);moveGuide(i);speak(res,'point')}
  else{label.textContent='ARCHIVE QUERY';details.textContent='Local archive search';speak('That record is not available in the verified archive. I can help with Ashutosh’s introduction, skills, industries, tools or contact records.','think');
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
