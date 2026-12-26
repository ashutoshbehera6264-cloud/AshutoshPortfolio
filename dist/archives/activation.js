// The room starts nearly dark; sequential relay steps power the existing architecture.
export const LAST=13;
export const cues=['Archive standby','Central emblem','Ceiling / entrance','Ceiling / aisle','Ceiling / stations','Ceiling / rear','Control desk','CRT terminals','Personnel archives','Chronomonitoring','Capabilities','Equipment inventory','Communication','Projection platform'];
export function zone(x,y,z){
 if(y>9.7&&Math.abs(x)<3.1&&z>4.65&&z<7.5)return 1;
 if(z>7.35)return 2+Math.max(0,Math.min(3,Math.floor((y+11)/6)));
 if(Math.abs(x)<3.75&&y>-2.65&&y<.6&&z<2.65){
  if(Math.abs(x)<.72&&y>-1.8&&y<-.32&&z>1.46&&z<1.75)return 13;
  if(z>1.57&&y>-.7&&y<.38&&Math.abs(x)<2.18)return 7;
  return 6;
 }
 if(x<-4.8&&y>5.8&&y<7.5&&z<3.3)return 8;
 if(Math.abs(x)<4.8&&y>10.0&&y<10.8&&z>2.35&&z<4.4)return 9;
 if(x<-4.8&&y>1.15&&y<3.0&&z<3.3)return 10;
 if(x>4.8&&y>1.15&&y<3.0&&z<3.3)return 11;
 if(x>4.8&&y>5.7&&y<7.6&&z<3.3)return 12;
 return 0;
}
export function level(phase,x,y,z){
 const z0=zone(x,y,z);
 return z0===0?(phase>=5?1:phase>=2?.30+(phase-2)*.20:.045):phase>=z0?1:phase>=5?.37:.065;
}
export const glslPower=`
uniform float powerStage;
float lightStage(vec3 p){
 float x=p.x,y=p.y,z=p.z,zone=0.;
 if(y>9.7&&abs(x)<3.1&&z>4.65&&z<7.5)zone=1.;
 else if(z>7.35)zone=2.+clamp(floor((y+11.)/6.),0.,3.);
 else if(abs(x)<3.75&&y>-2.65&&y<.6&&z<2.65){
  if(abs(x)<.72&&y>-1.8&&y<-.32&&z>1.46&&z<1.75)zone=13.;
  else if(z>1.57&&y>-.7&&y<.38&&abs(x)<2.18)zone=7.;
  else zone=6.;
 }else if(x< -4.8&&y>5.8&&y<7.5&&z<3.3)zone=8.;
 else if(abs(x)<4.8&&y>10.&&y<10.8&&z>2.35&&z<4.4)zone=9.;
 else if(x< -4.8&&y>1.15&&y<3.0&&z<3.3)zone=10.;
 else if(x>4.8&&y>1.15&&y<3.0&&z<3.3)zone=11.;
 else if(x>4.8&&y>5.7&&y<7.6&&z<3.3)zone=12.;
 if(zone==0.)return powerStage>=5.?1.:powerStage>=2.? .30+(powerStage-2.)*.20:.045;
 return powerStage>=zone?1.:powerStage>=5.? .37:.065;
}
`;
