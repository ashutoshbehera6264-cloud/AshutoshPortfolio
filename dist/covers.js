// Shared artwork for the physical wall and accessible gallery until stills arrive.
self.drawCover=function(canvas,i,font){
 const c=canvas.getContext('2d'),w=524,h=750;
 const wash=c.createLinearGradient(0,0,0,h);
 wash.addColorStop(0,'#100f11');wash.addColorStop(.54,'#63151a');wash.addColorStop(1,'#09090b');
 c.fillStyle=wash;c.fillRect(0,0,w,h);
 c.save();c.translate(w/2,332);
 for(let n=0;n<23;n++){
  c.strokeStyle='rgba(255,78,64,'+(.18+n*.032)+')';c.lineWidth=2;
  c.beginPath();
  if(i===0)c.ellipse(0,0,175-n*5,180-n*6,n*.22,0,Math.PI*1.86);
  if(i===1){const r=182-n*6;c.moveTo(-r,185);c.arc(0,0,r,Math.PI,2*Math.PI);c.lineTo(r,185)}
  if(i===2){c.rotate(.047);c.rect(-158+n*5,-158+n*5,316-10*n,316-10*n)}
  if(i===3){const x=n*15-165,y=Math.abs(x)*.7-190;c.moveTo(x,170);c.lineTo(x,y);c.lineTo(x+96,y+42);c.lineTo(x+96,170)}
  c.stroke()
 }
 c.restore();c.fillStyle='#ff443b';c.fillRect(40,591,56,6);
 c.fillStyle='white';c.font='700 66px '+font+',sans-serif';
 c.fillText(['FOOD & BEVERAGE','HOSPITALITY','INTERIORS','REAL ESTATE'][i],38,676,448)
};
