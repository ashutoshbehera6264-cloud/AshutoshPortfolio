// Electrical start-up: every individual ceiling fitting comes online before
// the desk, station screens, and the assistant. Phases are shared by both renderers.
export const LAST=28;
export const cues=Array.from({length:LAST+1},(_,i)=>i===0?'':i<=20?'':i===21?'':i===28?'':'');
const rank=[4,2,0,1,3];
export const lampIndex=(x,y)=>1+Math.max(0,Math.min(3,Math.round((y+8)/6)))*5+rank[Math.max(0,Math.min(4,Math.round((x+9)/4.5)))];
export const lampOn=(phase,x,y)=>phase>=lampIndex(x,y)?1:0;
export function practical(x,y,z){
 if(z>7.35)return lampIndex(x,y);
 if(y>9.65&&Math.abs(x)<3.1&&z>5.3&&z<7.5)return 21;
 if(Math.abs(x)<3.75&&y>-2.65&&y<.6&&z<2.65)return z>1.57&&y>-.7&&y<.38&&Math.abs(x)<2.18?22:21;
 if(x<-4.8&&y>5.8&&y<7.5&&z<3.3)return 23;
 if(Math.abs(x)<4.8&&y>10&&y<10.8&&z>2.35&&z<4.4)return 24;
 if(Math.abs(x)>4.8&&y>-.9&&y<1.15&&z<3.3)return x<0?25:26;
 if(x>4.8&&y>5.7&&y<7.6&&z<3.3)return 27;
 return 21;
}
export function level(phase,x,y,z,emissive=false){
 if(emissive)return phase>=practical(x,y,z)?1:.001;
 if(phase===0)return .001;
 let full=0,live=0;
 const ix=Math.max(0,Math.min(3,Math.floor((x+9)/4.5))),iy=Math.max(0,Math.min(2,Math.floor((y+8)/6)));
 for(let j=iy;j<=iy+1;j++)for(let i=ix;i<=ix+1;i++){
  const lx=-9+i*4.5,ly=-8+j*6,dz=Math.max(.4,7.54-z),d=(x-lx)**2+(y-ly)**2+dz*dz;
  const power=Math.pow(dz/Math.sqrt(d),3)/(d+1);
  full+=power;live+=power*lampOn(phase,lx,ly);
 }
 return .002+.998*live/Math.max(.00001,full);
}
export const glslPower=`
uniform float powerStage;
float lampIndex(float x,float y){
 float ix=clamp(floor((x+9.)/4.5+.5),0.,4.);
 float rank=ix==0.?4.:ix==1.?2.:ix==2.?0.:ix==3.?1.:3.;
 return 1.+5.*clamp(floor((y+8.)/6.+.5),0.,3.)+rank;
}
float lampOn(float x,float y){return step(lampIndex(x,y),powerStage);}
float practical(vec3 p){
 float x=p.x,y=p.y,z=p.z;
 if(z>7.35)return lampIndex(x,y);
 if(y>9.65&&abs(x)<3.1&&z>5.3&&z<7.5)return 21.;
 if(abs(x)<3.75&&y>-2.65&&y<.6&&z<2.65)return z>1.57&&y>-.7&&y<.38&&abs(x)<2.18?22.:21.;
 if(x< -4.8&&y>5.8&&y<7.5&&z<3.3)return 23.;
 if(abs(x)<4.8&&y>10.&&y<10.8&&z>2.35&&z<4.4)return 24.;
 if(abs(x)>4.8&&y>-.9&&y<1.15&&z<3.3)return x<0.?25.:26.;
 if(x>4.8&&y>5.7&&y<7.6&&z<3.3)return 27.;
 return 21.;
}
float lightStage(vec3 p){return step(practical(p),powerStage);}
`;
