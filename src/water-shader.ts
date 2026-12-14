// Project the real fixture and wall geometry from the mirrored eye. The floor
// and drain are sampled along the refracted ray inside a tapered superellipse.
export const surfaceVertex = `
varying vec3 world;
varying vec3 local;
varying vec3 norm;
void main(){
  local=position;
  vec4 w=modelMatrix*vec4(position,1.);
  world=w.xyz;
  norm=normal;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
export const surfaceFragment = `
varying vec3 world;
varying vec3 local;
varying vec3 norm;
uniform float depth,clockT,jet,outlet,brightness;
uniform vec2 drain,source;
uniform vec4 buoy;
uniform sampler2D reflected;
uniform mat4 projector;

float boundary(vec2 p,float h) {
  vec2 r=abs(p)/vec2(.673+.424*h,.257+.268*h);
  return dot(r*r,r);
}

float cell(vec2 p) {
  vec2 i=floor(p), u=fract(p);
  float a=5., b=5.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec2 g=vec2(x,y);
    vec2 k=i+g;
    vec3 h=fract(k.xyx*vec3(.1031,.11369,.13787));
    h+=dot(h,h.yzx+19.19);
    vec2 r=g+.16+.68*fract((h.xx+h.yz)*h.zy)-u;
    float l=dot(r,r);
    b=min(b,max(l,a));
    a=min(l,a);
  }
  return sqrt(b)-sqrt(a);
}

void main(){
  vec2 p=local.xz;
  float edge=boundary(p,depth);
  if(edge>1.003) discard;
  float t=clockT;
  vec2 j=p-source,s=p-drain;
  float d=length(s),r=length(j);
  vec3 eye=normalize(cameraPosition-world);
  vec2 wind=vec2(sin(27.*p.x+13.*p.y+t*1.65+sin(17.*p.y+t)),sin(36.*p.y-9.*p.x+t*1.38+sin(13.*p.x-t)));
  vec2 micro=wind*.006+.006*cos(43.*p.yx+wind+t*.7);
  vec3 n=normalize(norm);
  n.xz+=micro;
  n.xz+=jet*.076*exp(-6.*r)*sin(209.*r-30.*t)*j/max(.001,r);
  float turn=2.*atan(s.y,s.x+.00001)+d*84.+t*9.;
  n.xz+=outlet*exp(-13.*d)*((.39+.081*sin(turn))*s+.16*vec2(-s.y,s.x))/max(d,.001);
  float ballDist=length(p-buoy.xy);
  if(buoy.w>.5 && abs(buoy.z)<.052){
    n.xz-=.118*exp(-abs(ballDist-.046)*214.)*(p-buoy.xy)/max(.001,ballDist);
  }
  n.xz-=smoothstep(.922,1.,edge)*.32*normalize(p+vec2(.00001));
  n=normalize(n);
  vec3 ray=refract(-eye,n,.7502);
  float h=max(.0001,depth+local.y);
  vec2 slope=ray.xz/max(.32,-ray.y);
  float lo=0.,hi=h;
  bool floorHit=boundary(p+slope*h,0.)<1.;
  if(!floorHit){
    for(int i=0;i<7;i++){
      float m=(lo+hi)*.5;
      if(boundary(p+slope*m,h-m)<1.) lo=m; else hi=m;
    }
  }
  vec2 floorP=p+slope*hi;
  float dist=hi/max(.32,-ray.y);
  float radial=boundary(floorP,h-hi);
  float radius=length(floorP-drain);
  vec3 china=vec3(.83,.863,.803)*(.86+.09*smoothstep(.73,1.,radial)+.11*cos(5.*floorP.y));
  if(radius<.052&&floorHit) {
    china=vec3(.38,.273,.15)*(.78+.44*sin(61.*floorP.x+55.*floorP.y));
    if(radius>.036&&radius<.044) china*=.093;
    if(radius>.046&&radius<.048) china*=2.1;
  }
  vec2 causticP=floorP+vec2(1.2,.8)*(h-hi);
  causticP+=.028*sin(causticP.yx*19.+t*.91)+.017*cos(causticP.xy*26.-t*.65)+.003*wind;
  float arc=cell(causticP*7.5);
  float arc2=cell(causticP.yx*8.3+wind*.047);
  float caustic=pow(1.-smoothstep(.0,.19,arc),2.)+.48*pow(1.-smoothstep(.0,.13,arc2),2.);
  china*=1.+smoothstep(.003,.13,dist)*(.21*caustic+.055*sin(causticP.x*24.+t)+.045*cos(causticP.y*35.-t));
  china*=1.-.36*buoy.w*exp(-390.*dot(floorP-buoy.xy,floorP-buoy.xy));
  vec3 transmission=exp(-dist*vec3(5.8,2.94,2.75));
  vec3 col=mix(vec3(.013,.164,.201),china,transmission);
  vec3 toBall=vec3(buoy.x-p.x,buoy.z-local.y,buoy.y-p.y);
  float nearBall=max(0.,dot(toBall,ray));
  vec3 radialBall=ray*nearBall-toBall;
  float b2=dot(radialBall,radialBall);
  if(buoy.w>.5 && nearBall<dist && b2<.045*.045) {
    vec3 bn=normalize(radialBall-ray*sqrt(.045*.045-b2));
    vec3 paint=vec3(.825,.153,.028);
    if(abs(abs(dot(bn,vec3(-.4,.916,0.)))-.20)<.035)paint=vec3(.98,.84,.61);
    float intensity=.39+.64*max(0.,dot(bn,vec3(-.38,.86,-.26)))+.12*pow(1.-dot(bn,-ray),3.);
    col=mix(paint*intensity,col,.136+nearBall*1.14);
  }
  vec3 reflectedRay=reflect(-eye,n);
  vec4 lookup=projector*vec4(world,1.);
  vec2 uv=lookup.xy/lookup.w*.5+.5;
  uv+=vec2(n.x*.165,n.z*.236);
  vec3 mirror=texture2D(reflected,clamp(uv,.003,.997)).rgb;
  float grazing=pow(1.-clamp(dot(eye,n),0.,1.),4.);
  float fresnel=.132+.81*grazing;
  vec2 ceiling=p+reflectedRay.xz*1.97/max(.09,reflectedRay.y);
  float strip=1.-smoothstep(.0,.043,abs(ceiling.y-1.79));
  float panels=1.-smoothstep(.32,.36,abs(ceiling.x+.72));
  mirror+=vec3(1.,.864,.668)*(strip*2.5+panels*.45);
  vec3 light=normalize(vec3(-.32,.71,.59));
  float shine=pow(max(0.,dot(reflectedRay,light)),88.);
  col=mix(col,mirror,fresnel)+vec3(1.,.885,.67)*(.33*shine+pow(shine,10.)*.867);
  col+=vec3(.36,.48,.46)*(.13*smoothstep(.969,1.,edge)+jet*exp(-16.*r)*(.75+.5*wind.x*wind.y));
  if(outlet>.1)col*=1.-.53*exp(-75.*d)+.139*exp(-12.*d)*cos(turn);
  gl_FragColor=vec4(col*brightness,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
export const jetVertex = `
uniform float time;
uniform float fall;
varying float angle;
varying float distanceDown;
void main(){
  float y=1.-uv.y;
  distanceDown=y;
  angle=uv.x*6.283;
  float s=pow(1.+16.*y*fall,-.25);
  vec3 pos=position;
  pos.xz*=s*(1.+.08*sin(40.*y-31.*time+angle*3.));
  pos.y=-y*fall;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
}`
export const jetFragment = `
varying float angle;
varying float distanceDown;
uniform float time;
void main(){
  float a=angle+sin(20.*distanceDown-18.*time)*.17;
  float ca=pow(.5+.5*sin(6.*a+.9*sin(42.*distanceDown-31.*time)),4.);
  vec3 col=mix(vec3(.24,.49,.5),vec3(.95,1.,1.),ca);
  gl_FragColor=vec4(col,.54+.46*ca);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
