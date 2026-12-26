// Use installed system/browser voices, preferring natural adult feminine
// English voices without artificially raising the pitch. No external service.
const synth=globalThis.speechSynthesis;
let voices=[];
function refresh(){try{voices=synth?.getVoices()||[]}catch{voices=[]}}
refresh();
synth?.addEventListener?.('voiceschanged',refresh);
const feminine=/\b(ava|samantha|allison|susan|victoria|karen|moira|tessa|fiona|serena|kate|jenny|aria|zira|jane|sara|emma|michelle|ana|sonia|libby|maisie|natasha|clara|heera|priya|neerja|swara|aditi|salli|joanna|ivy|amy|nicole|female|woman)\b/i;
const masculine=/\b(male|man|daniel|alex|fred|tom|aaron|guy|ryan|david|mark|james|george|arthur|thomas|ravi)\b/i;
function choose(){
 refresh();
 const english=voices.filter(v=>/^en(?:[-_]|$)/i.test(v.lang));
 const score=v=>{
  const name=v.name,knownFeminine=feminine.test(name)||/^google us english$/i.test(name);
  if(masculine.test(name)&&!knownFeminine)return -1000;
  return (knownFeminine?100:0)+(/natural|neural|premium|enhanced|online/i.test(name)?32:0)+(/\b(ava|jenny|aria|emma|samantha|sonia|clara)\b/i.test(name)?12:0)+(/^en[-_]US$/i.test(v.lang)?8:0);
 };
 return english.sort((a,b)=>score(b)-score(a)).find(v=>score(v)>=0)||null;
}
export function makeAssistantUtterance(text){
 if(typeof SpeechSynthesisUtterance==='undefined')return null;
 const u=new SpeechSynthesisUtterance(text),voice=choose();
 if(voice){u.voice=voice;u.lang=voice.lang}else u.lang='en-US';
 u.rate=.91;u.pitch=1.02;u.volume=.86;
 return u;
}
