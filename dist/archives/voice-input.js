// Browser speech recognition is opt-in only. Keep the recognizer alive until
// it finishes; report permission, device and browser capability separately.
export function bindVoice(button,{onText,onStatus,stopSpeech=()=>{}}){
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 let recognition=null,listening=false,timer=0,finished=false;
 function finish(message=''){clearTimeout(timer);listening=false;button.textContent='Microphone';button.setAttribute('aria-pressed','false');if(message)onStatus(message)}
 function stop(){try{recognition?.abort()}catch{}finish()}
 button.hidden=false;button.setAttribute('aria-pressed','false');
 button.onclick=()=>{
  if(listening){stop();return}
  if(!Recognition){onStatus('Speech recognition is not supported here. Use your phone or computer keyboard dictation, or type your question.');return}
  if(!window.isSecureContext){onStatus('Microphone input requires a secure HTTPS page.');return}
  stopSpeech();finished=false;listening=true;button.textContent='Listening…';button.setAttribute('aria-pressed','true');onStatus('Allow microphone access if prompted, then speak.');
  try{
   recognition=new Recognition();recognition.lang='en-IN';recognition.continuous=false;recognition.interimResults=true;recognition.maxAlternatives=1;
   recognition.onstart=()=>{onStatus('Listening… speak your question.');clearTimeout(timer);timer=setTimeout(()=>{if(listening){recognition.stop();finish('No speech detected. Try again.')}},15000)};
   recognition.onresult=e=>{let transcript='';for(let i=e.resultIndex;i<e.results.length;i++){transcript+=e.results[i][0].transcript;if(e.results[i].isFinal){finished=true;finish();onText(transcript.trim());return}}onStatus(transcript||'Listening…')};
   recognition.onerror=e=>{const errors={'not-allowed':'Microphone permission blocked. Allow microphone in your browser site settings and try again.','service-not-allowed':'Speech recognition service unavailable in this browser. Use keyboard dictation or type.','audio-capture':'No microphone detected. Check your device input settings.','network':'Speech recognition service could not connect. Try again or type your question.','no-speech':'No speech detected. Try again.'};finished=true;finish(errors[e.error]||'Voice input stopped. Try again or type.');};
   recognition.onend=()=>{if(!finished&&listening)finish('Listening ended. Tap Microphone to try again.');else finish()};
   recognition.start();timer=setTimeout(()=>{if(listening){stop();onStatus('Microphone did not start. Check browser permissions or use keyboard dictation.')}},20000);
  }catch(e){finish('Unable to start microphone: '+(e.name||'browser error')+'. Try keyboard dictation.')}
 };
 return stop;
}
