// Original amber phosphor displays. Coordinates are the glass faces in build.py.
// The three monitors on the central console are intentionally excluded.
export const displays=[
 {id:'capabilities',x:-6.4,y:1.505,z:2,w:1.01,h:.64,width:320,height:202,branches:3,period:10.3,seed:31},
 {id:'equipment',x:6.4,y:1.505,z:2,w:1.01,h:.64,width:320,height:202,branches:4,period:13.1,seed:83},
 {id:'communication',x:6.4,y:6.005,z:2,w:1.01,h:.64,width:320,height:202,branches:5,period:11.7,seed:137},
 {id:'wall',x:0,y:10.100,z:3.35,w:8.64,h:1.31,width:768,height:116,branches:5,period:15.3,seed:233},
];
const TAU=Math.PI*2;
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
export function makeTimelines(reduced=false,scale=1){
 return displays.map(spec=>{
  const d={...spec,width:Math.round(spec.width*scale),height:Math.round(spec.height*scale)};
  const canvas=document.createElement('canvas');canvas.width=d.width;canvas.height=d.height;
  const ctx=canvas.getContext('2d',{alpha:true,willReadFrequently:true}),rand=rng(d.seed);
  const branches=Array.from({length:d.branches},(_,i)=>({
   end:.18+.64*(i/(d.branches-1)),split:.22+rand()*.27,amp:.035+rand()*.065,
   wave:1+Math.floor(rand()*3),phase:rand()*TAU,pulse:rand(),speed:1+Math.floor(rand()*2)
  }));
  const phase=rand()*TAU;
  function paint(seconds){
   const W=d.width,H=d.height,cycle=reduced?0:((seconds%d.period)/d.period),t=cycle*TAU+phase;
   ctx.clearRect(0,0,W,H);ctx.save();
   ctx.beginPath();if(ctx.roundRect)ctx.roundRect(0,0,W,H,(d.id==='wall'?5:14)*scale);else ctx.rect(0,0,W,H);ctx.clip();
   // Dark curved glass, slight amber wash, subtle CRT lines.
   const grad=ctx.createRadialGradient(W*.48,H*.48,0,W*.48,H*.48,W*.62);
   grad.addColorStop(0,'#271b0d');grad.addColorStop(1,'#100d09');ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
   ctx.fillStyle='rgba(255,189,78,.035)';for(let y=2;y<H;y+=5)ctx.fillRect(0,y,W,1);
   const inset=.065,span=.87;
   const Y=(b,u)=>{
    const split=smooth((u-b.split)/(1-b.split));
    return .5+(b.end-.5)*split+b.amp*Math.sin(u*TAU*b.wave+t+b.phase)*Math.sin(Math.PI*u)*split;
   };
   // Timeline traces are continuous periodic signals, with independently moving packets.
   ctx.lineCap='round';ctx.lineJoin='round';
   for(const b of branches){
    const path=new Path2D();
    for(let i=0;i<=72;i++){
     const u=i/72,x=(inset+u*span)*W,y=Y(b,u)*H;i?path.lineTo(x,y):path.moveTo(x,y);
    }
    ctx.strokeStyle='rgba(239,151,41,.30)';ctx.lineWidth=(d.id==='wall'?5.5:7.5)*scale;ctx.stroke(path);
    ctx.strokeStyle='#ffc66b';ctx.lineWidth=(d.id==='wall'?2.4:3.8)*scale;ctx.stroke(path);
    const u=(cycle*b.speed+b.pulse)%1,px=(inset+u*span)*W,py=Y(b,u)*H;
    const fade=smooth(u/.06)*smooth((1-u)/.06);
    ctx.fillStyle='rgba(255,215,130,'+(.25*fade)+')';ctx.beginPath();ctx.arc(px,py,(d.id==='wall'?4.5:6.5)*scale,0,TAU);ctx.fill();
    ctx.fillStyle='rgba(255,234,172,'+fade+')';ctx.beginPath();ctx.arc(px,py,(d.id==='wall'?2.4:3.6)*scale,0,TAU);ctx.fill();
   }
   // Subtle timing ticks, confined to each monitor's own glass.
   ctx.fillStyle='rgba(205,140,63,.42)';for(let i=1;i<12;i++)ctx.fillRect(W*(inset+span*i/12),H*.9,1,3);
   ctx.restore();
  }
  return {...d,canvas,ctx,paint};
 });
}
