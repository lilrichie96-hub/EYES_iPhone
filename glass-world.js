/* EYES 8.1 experiment · Through the Glass: the engine every dimension runs on (WebGL 2, no libraries, no downloads,
   nothing stored). What a dimension looks like, who lives in it and how things fall there is in glass-dims.js; this file
   knows only how to load one, draw it, open a portal from one to another, and let go of everything afterwards.

   Space. The glass of the phone is the plane z = 0. Depth grows into the phone. One unit is the Eye's own radius, y is up.
   The camera sits D units in front of the glass and moves with the tilt of the phone while the glass stays exactly where
   it is, so the picture shifts the way a view through a real window does.

   A frame:  sky (small texture, redrawn a few times a second) → islands, creatures, the Eye, motes, all with real depth
             → the glass over it: condensation, wet wipes, light left by a finger, ripples that bend the view, and light
             cracks that close themselves.

   The Eye is not a model of him. It is his own living picture, painted by eye-render.js that same frame with his real
   DNA, lids and gaze, wrapped round a ball so he can turn, squash and be hidden. Facing you, undistorted, it is the same
   picture as the Classic one. That is what lets the two change places without a jump. */
'use strict';
(function (root) {
  const TAU = Math.PI * 2, D = 4, HOME_Z = 3, NEAR = 0.4, FAR = 420, TEX = 512, SPAN = 1.36;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  function rng(s) { s >>>= 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ================================================================ shaders
  const HEAD = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
  const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;
  const FULL = HEAD + 'out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
  /** Every sky is one GLSL function, vec3 sky(vec2 p, float y): p is centred (x runs -aspect/2..aspect/2), y is 0 low to 1 high. */
  const SKY = (fn) => HEAD + NOISE + `
in vec2 v;out vec4 o;uniform vec3 uTop,uMid,uLow,uSun,uAcc;uniform float uT,uAsp,uDay;uniform vec2 uPar;uniform vec4 uX,uY;
${fn}
void main(){vec2 p=vec2((v.x-.5)*uAsp,v.y-.5)+uPar*.012;vec3 c=sky(p,p.y+.5);c+=(h21(gl_FragCoord.xy+fract(uT))-.5)/200.;o=vec4(max(c,0.),1.);}`;
  const PROJ = `
uniform vec2 uView,uCam;uniform float uUnit;uniform vec4 uPan;
vec4 place(vec3 w){w-=uPan.xyz;float zc=${D}.+w.z;vec2 q=(uCam*zc+(w.xy-uCam)*${D}.)*uUnit;float cr=cos(uPan.w),sr=sin(uPan.w);q=vec2(cr*q.x-sr*q.y,sr*q.x+cr*q.y);return vec4(q/(uView*.5),(${FAR}.+${NEAR})/(${FAR}.-${NEAR})*zc-2.*${FAR}.*${NEAR}/(${FAR}.-${NEAR}),zc);}`;
  const MESH_V = HEAD + PROJ + `
layout(location=0)in vec3 aP;layout(location=1)in vec3 aC;layout(location=2)in vec3 aM;
uniform vec4 uPos;uniform vec3 uScl;uniform float uRot,uT,uKind,uPh,uFlap,uBank,uPitch;out vec3 vW,vC,vL;out vec3 vM;
void main(){
  vec3 p=aP;
  if(uKind<.5||uKind>3.5){float w=max(aM.y,0.);p.x+=w*sin(uT*1.1+aP.x*2.+uPh)*.10*uFlap;p.z+=w*cos(uT*.8+aP.z*2.)*.06*uFlap;}
  else if(uKind>2.5){p.x+=sin(uFlap-aP.z*3.2)*(.06+.20*smoothstep(-.4,1.,aP.z));} // fish: the wave grows towards the tail
  else if(uKind<1.5){ // jelly: the bell squeezes, the threads trail a beat behind
    float b=sin(uFlap-aM.y*2.6);float k=aM.y>0.?0.:1.;p.xz*=1.+k*(.13*sin(uFlap)*(1.-p.y));p.y+=k*.10*sin(uFlap+1.)*p.y;
    p.x+=aM.y*.34*sin(uT*.9+aM.y*3.+uPh)+aM.y*.12*b;p.z+=aM.y*.22*cos(uT*.7+aM.y*2.4);p.y+=(1.-k)*.12*sin(uFlap-aM.y*3.);
  }else{ // ray: wings bend more the further out they go
    float w=abs(p.x);p.y+=w*w*.42*sin(uFlap-w*1.1)-aM.y*.0;p.y+=aM.y*.16*sin(uFlap*.7-aM.y*3.);p.x+=aM.y*.25*sin(uT*.6-aM.y*2.);
  }
  p*=uScl;float cb=cos(uBank),sb=sin(uBank),ct=cos(uPitch),st=sin(uPitch);p.yz=vec2(ct*p.y-st*p.z,st*p.y+ct*p.z);p.xy=vec2(cb*p.x-sb*p.y,sb*p.x+cb*p.y);
  float c=cos(uRot),s=sin(uRot);p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)*uPos.w+uPos.xyz;
  vW=p;vC=aC;vM=aM;vL=aP;gl_Position=place(p);
}`;
  /** Each dimension compiles only what it needs: water light where there is water, windows where there are towers. */
  const MESH_F = (def) => HEAD + '#define WATER ' + (def.water ? 1 : 0) + '\n#define TOWN ' + (def.town ? 1 : 0) + '\n#define SOFT ' + (def.soft ? 1 : 0) + '\n' + NOISE + `
in vec3 vW,vC,vL;in vec3 vM;out vec4 o;uniform vec4 uPos;uniform vec4 uPan,uHz;uniform vec3 uLow;uniform sampler2D uSky;uniform vec2 uRes;uniform vec3 uSun,uSunD,uAcc,uMid,uTop;uniform vec3 uGa,uGb,uGl;uniform float uSoft;uniform vec4 uEye;uniform vec3 uEyeC;uniform float uT,uKind,uFade,uGlow,uDensity,uShade,uWater,uAmb,uPh;uniform vec4 uLampP[4];uniform vec3 uLampC[4];
#if SOFT
float bx(float a,float b,float x,float w){return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
/* A wall of windows, worked out here: q.x bays, q.y floors, q.z which kind of building and which one. .rgb light, .a how much is glass. */
vec4 wall(vec3 q,out float line){float kind=floor(q.z),sd=fract(q.z)*91.;vec2 id=floor(q.xy),f=fract(q.xy),w=max(fwidth(q.xy)*.75,vec2(.004));float far=smoothstep(.22,.75,max(w.x,w.y));
 vec4 r=kind<.5?vec4(.24,.76,.26,.80):kind<1.5?vec4(.03,.97,.30,.82):vec4(.13,.87,.08,.95);float g=bx(r.x,r.y,f.x,w.x)*bx(r.z,r.w,f.y,w.y);
 float hall=kind<.5?h21(id+sd):kind<1.5?h21(vec2(floor(id.x/4.+3.*h21(vec2(id.y,sd))),id.y+sd)):h21(vec2(floor(id.x/7.),id.y*1.7+sd));float room=vn(id*vec2(.31,.23)+sd);
 float on=step(kind<.5?.75:.66,hall*.55+room*.62);float h=h21(id*1.7+sd+3.);on*=step(.10,h);
 vec3 wc=mix(vec3(1.,.60,.27),vec3(1.,.80,.54),h);wc=mix(wc,vec3(.62,.80,1.),step(.90,hall)*.8);if(kind<.5&&h>.965)wc=vec3(.45,.65,1.)*(.7+.3*vn(vec2(uT*5.,h*90.)));
 float blind=mix(1.,.34,step(f.y,1.)*step(r.w-(r.w-r.z)*fract(h*13.)*.85,f.y)*step(.42,fract(h*7.)));float ceil_=mix(.62,1.12,smoothstep(r.z,r.w,f.y));
 float fr=kind<.5?1.-.55*bx(.485,.515,f.x,w.x)*(1.-far):kind>1.5?1.-.5*bx(.36,.40,f.y,w.y)*(1.-far):1.;
 line=(1.-far)*(kind<1.5?bx(.0,.05,f.y,w.y):bx(-.02,.06,f.x,w.x));
 vec3 near_=wc*on*blind*ceil_*fr*(.42+.50*fract(h*5.));vec3 avg=vec3(1.,.68,.42)*.30*smoothstep(.40,.75,room)*.55;return vec4(mix(near_*g,avg*.55,far),mix(g*(1.-on),.35,far));}
#endif
float caust(vec2 p){vec2 q=p*.9;float a=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.7+uT*.5+float(i)*2.),cos(q.x*1.6-uT*.4+float(i)))*.55;a+=1./(.12+abs(sin(q.x+q.y*.5)+cos(q.y*1.1)));}return clamp(a*.16-.25,0.,1.6);}
void main(){
  vec3 n=normalize(cross(dFdx(vW),dFdy(vW)));vec3 vd=normalize(vec3(0.,0.,-${D}.)-vW);if(dot(n,vd)<0.)n=-n;
  float d=dot(n,uSunD),l=smoothstep(-.25,.15,d)*.45+smoothstep(.25,.7,d)*.55;
  vec3 c=vC*((mix(uMid,uTop,.3)*1.7+.10)*uAmb+uSun*.75*l),alb=vC;float wide=.55;
  float rim=pow(1.-abs(dot(n,vd)),2.5);
#if SOFT
  if(uSoft>.5){                                          // Glow: things are dark, smooth and quiet until he comes near
    float ball=step(4.5,uSoft),land=step(1.5,uSoft)*(1.-ball);if(ball>.5)n=normalize(normalize(vW-uPos.xyz)+.16*(vec3(vn(vL.xy*5.+3.),vn(vL.yz*5.+7.),vn(vL.zx*5.+1.))-.5));else if(uSoft>2.5)n=normalize(mix(n,vec3(0.,1.,0.),.80));else if(land>.5)n=normalize(vC);
    float g1=land>.5&&uSoft<3.5?fbm(vW.xz*vec2(.55,.42)+vW.y*.5):.5;alb=land>.5?mix(uGa,uGb,smoothstep(.25,.75,g1)):vC;rim=pow(1.-abs(dot(n,vd)),land>.5?4.:2.);
    float hl=.5+.5*dot(n,uSunD);c=land>.5?alb*(.30+1.1*hl*hl):alb*(mix(uMid,uTop,.3)*.55+uSun*.16*hl*hl);c+=uSun*rim*(land>.5?.05:.13);if(ball>.5)c=mix(vec3(.15,.21,.32),vec3(.62,.74,.90),hl*hl)*(.86+.28*vn(vL.xy*7.+vL.z*4.));
    alb=land>.5?uGl*(.55+.9*g1):vC*1.1;wide=.20;
    if(uSoft>3.5&&uSoft<4.5){n=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(n,vd)<0.)n=-n;hl=.5+.5*dot(n,uSunD);float ln;vec3 wq=vec3(vC.xy,floor(vC.z*1000.+.5)*.001);vec4 wl=wall(wq,ln);float k=fract(wq.z*37.);
      vec3 stone=mix(vec3(.050,.042,.085),vec3(.085,.058,.088),k);float deep_=exp(-max(vW.y-uHz.w,0.)*.17);
      c=stone*(.55+.75*hl)+stone*uSun*1.1*max(0.,dot(n,uSunD))+vec3(.95,.34,.40)*stone*deep_*3.2;c*=1.-.35*ln;
      c=mix(c,mix(uTop,uMid,.6)*.42+uSun*.10*vn(vC.xy*vec2(.7,.35)+k*9.),wl.a*.62);c+=wl.rgb;alb=stone*3.+wl.a*.10;}
  }else
#endif
  c+=uSun*rim*.16*smoothstep(-.2,.6,n.y+n.x*.4);
  vec3 e=uEye.xyz-vW;float ed=length(e);c+=(alb*1.6+.10*step(.5,wide))*uEyeC*uEye.w*max(0.,dot(n,e/ed)*.6+.4)*1.5/(1.+ed*ed*wide);
  for(int i=0;i<4;i++){if(uLampP[i].w<=0.)break;vec3 q=uLampP[i].xyz-vW;float a=length(q)/uLampP[i].w;c+=(alb*1.5+.06*step(.5,wide))*uLampC[i]*max(0.,dot(n,normalize(q))*.7+.3)/(1.+a*a*3.);}
  float under=smoothstep(1.25,.25,length(e.xz))*smoothstep(3.2,.7,e.y)*step(0.,e.y)*smoothstep(.2,.7,n.y);c*=1.-.62*under*uEye.w;
#if WATER
  if(uWater>0.&&n.y>.05&&vW.z<40.)c+=vC*uSun*caust(vW.xz)*max(n.y,0.)*uWater*.95*smoothstep(1.,9.,vW.z)*exp(-max(vW.z-9.,0.)*.05);
#endif
  vec3 g=mix(vC*1.35,uAcc,vM.z);float puls=.72+.28*sin(uT*1.3+vL.x*3.+vL.y*2.);
  // buildings: windows are worked out here, so a whole city costs a handful of boxes
#if TOWN
  if(uKind>4.5&&uKind<5.5&&abs(n.y)<.5){
    vec2 w=vec2(abs(n.x)>.55?vL.z:vL.x,vL.y)*vec2(9.,11.)+uPh*7.;vec2 id=floor(w),f=fract(w);float far=clamp(fwidth(w.y)*1.4,0.,1.);
    float h=h21(id+uPh),on=step(.60,h)*step(.12,fract(h*17.+floor(uT*.13+h*9.)*.37)),pane=step(.18,f.x)*step(f.x,.82)*step(.26,f.y)*step(f.y,.80);
    vec3 wc=h>.93?vec3(1.,.35,.75):h>.86?vec3(.3,.95,1.):mix(vec3(1.,.72,.38),vec3(.75,.88,1.),fract(h*31.));c+=wc*mix(on*pane,.16,far)*(.34+.5*fract(h*53.))*vM.x*1.3;
  }else
#endif
  c=mix(c,g*(.55+.8*puls),clamp(vM.x*uGlow,0.,1.));
  // wet stone, still water, ice: what is above shows in it, drawn long
  float wet=max(-vM.y,0.)*smoothstep(.6,.9,n.y);
  if(wet>0.){vec2 uv=gl_FragCoord.xy/uRes;float rip=(vn(vW.xz*vec2(3.,9.)+uT*.35)-.5);vec3 rf=texture(uSky,vec2(uv.x+rip*.05,clamp(.95-uv.y*.55+rip*.10,0.,1.))).rgb*1.15;
    rf+=uEyeC*uEye.w*exp(-abs(vW.x-uEye.x+rip*.9)*1.8)*.55*exp(-abs(vW.z-uEye.z)*.35);for(int i=0;i<4;i++){if(uLampP[i].w<=0.)break;rf+=uLampC[i]*exp(-abs(vW.x-uLampP[i].x+rip*1.4)*2.2)*.55*exp(-abs(vW.z-uLampP[i].z)*.10);}
    c=mix(c,rf+c*.25,wet*(.55+.35*rim));}
  float a=1.;
  if(uKind>.5&&uKind<1.5){a=(.30+.62*rim+vM.x*.45)*(1.-.75*vM.y);c=c*.6+uAcc*(.20+.75*rim)+uSun*.08;}
  if(uKind>5.5){a=.07+.80*rim;c=mix(uAcc,.5+.5*cos(vec3(0.,2.1,4.2)+rim*7.+vL.y*3.+uT),.45)*(.25+1.1*rim)+.12*uSun;}   // a bubble
  c*=uShade;float f=1.-exp(-max(vW.z-uPan.z-2.,0.)*uDensity);
  vec3 sky=uHz.r>0.?mix(mix(uLow*.9,uMid*1.05,smoothstep(.12,.50,gl_FragCoord.y/uRes.y)),uTop,smoothstep(.50,.98,gl_FragCoord.y/uRes.y))+uHz.rgb*exp(-pow((gl_FragCoord.y/uRes.y-.44)*4.5,2.)):texture(uSky,gl_FragCoord.xy/uRes).rgb;      // haze is the air, never the moon behind it
  c=mix(c,sky*1.06,f*(1.-.35*clamp(vM.x*uGlow,0.,1.)*step(uKind,4.5)));
  o=vec4(c*a*uFade,a*uFade);
}`;
  const EYE_V = HEAD + `
uniform vec2 uView,uAt;uniform vec4 uM;uniform vec2 uRad;uniform float uZ,uReach;out vec2 v;
void main(){vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.)*uReach;v=c;vec2 q=c*uRad;q=vec2(uM.x*q.x+uM.y*q.y,uM.z*q.x+uM.w*q.y);vec2 s=uAt+q;
float zc=max(${D}.+uZ,.05);float k=(${FAR}.+${NEAR})/(${FAR}.-${NEAR})-2.*${FAR}.*${NEAR}/((${FAR}.-${NEAR})*zc);gl_Position=vec4(s.x/uView.x*2.-1.,1.-s.y/uView.y*2.,k,1.);}`;
  const EYE_F = HEAD + NOISE + `
in vec2 v;out vec4 o;uniform sampler2D uTex,uSky;uniform mat3 uR;uniform vec2 uRes;uniform vec3 uBase,uSun,uAcc,uMid;uniform vec3 uKeyC,uFxC;uniform vec2 uKeyD;uniform vec4 uFx;uniform vec4 uIris;uniform float uPass,uSolid,uCut,uHalo,uFog,uFar,uGhost,uAlpha,uT,uSide,uWater;
vec4 pic(vec2 q){return texture(uTex,q/${(2 * SPAN).toFixed(3)}+.5);}
void main(){
  if(uPass>.5){if(length(v)>.985)discard;o=vec4(0.);return;}
  float r=length(v),aa=fwidth(r)*1.1;float in_=1.-smoothstep(1.-aa,1.,r);
  vec3 col=vec3(0.);float a=0.,mask_=0.;
  vec3 n=vec3(v,sqrt(max(0.,1.-r*r)));
  float flat_=uCut>0.?1.-smoothstep(uCut-.10,uCut+.03,r):0.;
  vec3 nn=normalize(mix(n,vec3(0.,0.,1.),flat_*.92));
  if(in_>0.){
    vec3 q=uR*vec3(mix(v,v*(1.-.10*uCut),flat_),n.z);
    vec4 t=pic(q.xy*mix(1.,1.0,uSolid));
    float front=mix(1.,smoothstep(-.02,.26,q.z),uSolid);
    vec3 back=uBase*(.075+.05*n.z)+uAcc*.018;                       // his own dark glass, seen from behind
    // 8.2: where his iris is on this ball. Sun, neon, water and dirt all go round it; his face is never lit away.
    float im=smoothstep(uIris.z*1.45,uIris.z*.55,length(q.xy-uIris.xy))*front*uIris.w;
    float L=dot(nn,normalize(vec3(.42,-.62,.55)));
    float hm=1.-uIris.w;vec3 lidc=uBase*mix(.13+.21*smoothstep(-.3,.9,L),.085+.135*smoothstep(-.5,1.,L),hm);
    vec3 full=mix(back,mix(lidc,back,.25),front)*(1.-t.a*front)+t.rgb*front;
    full*=mix(1.-.30*uIris.w,1.12,im);                       // a breath more light on his iris, nothing taken from the rest
    full*=mix(.80+.28*smoothstep(-.6,.8,L),1.,im);
    float fr=pow(1.-nn.z,3.);
    full*=1.-.30*hm*smoothstep(.35,-.9,L);full+=(mix(uMid,uSun,smoothstep(.3,-.7,n.y))*fr*.42+uBase*fr*.22)*mix(1.,.62,hm);
    {vec2 k=v-vec2(-.345,-.40);k=vec2(.8*k.x-.6*k.y,.6*k.x+.8*k.y);full+=hm*vec3(1.,1.,.97)*(.44*exp(-(k.x*k.x*150.+k.y*k.y*420.))+.10*exp(-dot(k,k)*26.));}full+=vec3(1.)*(.20*uIris.w)*(1.-.75*im)*pow(max(0.,dot(reflect(vec3(0.,0.,-1.),nn),normalize(vec3(.42,-.62,.62)))),38.)*(1.-flat_);
    if(uCut>.02){float e=abs(r-uCut);full+=(uBase*.5+.12)*exp(-e*e*1500.)*.34;full*=1.-.20*exp(-pow((r-uCut-.06)/.05,2.));full+=uBase*.05*flat_;}
    full*=1.-.55*uSide*smoothstep(.55,1.,abs(v.x));
    full+=uKeyC*(pow(max(0.,dot(nn.xy,uKeyD)),1.6)*.55+fr*.25)*(1.-.82*im);                                              // lamps, neon, fire
    if(uWater>0.){vec2 q=v*2.2;for(int i=0;i<3;i++)q+=vec2(sin(q.y*1.7+uT*.9+float(i)*2.),cos(q.x*1.6-uT*.8))*.5;full+=(1.-im)*uSun*uWater*.16*max(0.,-n.y+.35)/(.25+abs(sin(q.x)+cos(q.y)));full=mix(full,full*vec3(.72,.95,1.05),uWater*.6*(1.-.8*im));}
    if(uFx.x>0.){float k=smoothstep(1.-uFx.x*1.1,1.15-uFx.x*.75,fbm(v*3.1+7.));full=mix(full,vec3(.035,.032,.035)+.05*L,k*.90*(1.-.72*im));}       // soot
    if(uFx.y>0.){float sl=.5+.5*sin(v.y*95.-uT*9.);float tear=step(.93,vn(vec2(v.y*7.,floor(uT*11.))));full=mix(full,uFxC*(dot(full,vec3(.5))+.22)*(.55+.75*sl)+tear*uFxC*.4,uFx.y*.82*(1.-.35*im));}   // hologram
    if(uFx.z>0.){float k=smoothstep(.95-uFx.z*.6,1.2,r+fbm(v*6.)*.45);full=mix(full,vec3(.80,.93,1.),k*.8*(1.-.75*im));}                              // frost
    if(uFx.w>0.){float b=abs(fbm(v*2.7+vec2(uT*3.1,-uT*2.3))-.47);full+=uFxC*uFx.w*(.018/(b+.012))*(.35+.65*fr+.4*smoothstep(.4,1.,r));}  // charge
    mask_=im;col=mix(t.rgb+lidc*.85*(1.-t.a),full,uSolid);a=1.;
    col*=in_;a*=in_;
  }
  vec4 rare=pic(v);if(r>=1.-aa){float rk=1.-uSolid*.5*uIris.w;col+=rare.rgb*(1.-in_)*rk;a=max(a,rare.a*(1.-in_)*rk);}
  // the same halo the Classic home paints
  float hr=(r-.85)/1.55;if(hr<1.){float k=hr<0.?.11:hr<.35?mix(.11,.045,hr/.35):mix(.045,0.,(hr-.35)/.65);col+=uBase*k*.85*uHalo*(1.-in_*uSolid);}
  float f=uFog*in_;vec3 sky=texture(uSky,gl_FragCoord.xy/uRes).rgb;col=mix(col,sky*a,f*.55*(1.-.7*mask_));
  // however far he goes there is still a spark you would know
  col+=(uBase*1.25+.25)*uFar*(exp(-r*r*5.)*.85+exp(-abs(v.x)*7.-abs(v.y)*1.2)*.35+exp(-abs(v.y)*7.-abs(v.x)*1.2)*.35);
  o=vec4(col,a)*uAlpha*mix(1.,.40,uGhost);
}`;
  // alpha carries the shape: 0+ glow, 10+ bubble, 20+ snow, 30+ petal, 40+ solid speck
  const PT_V = HEAD + PROJ + `
layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform float uDpr;out vec4 vC;out float vS,vK,vR;
void main(){gl_Position=place(aP.xyz);float s=aP.w*uUnit*${D}./max(.3,${D}.+aP.z-uPan.z)*uDpr;vS=s;gl_PointSize=clamp(s,1.5,150.);vK=floor(aC.a/10.+.001);vC=vec4(aC.rgb,(aC.a-vK*10.)*clamp(s/1.5,.15,1.));vR=aP.x*2.+aP.y*3.;}`;
  const PT_F = HEAD + `in vec4 vC;in float vS,vK,vR;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);
if(vK<.5){float soft=exp(-r*3.6)*(1.-smoothstep(.7,1.,r)),ring=smoothstep(1.,.86,r)*(.35+.65*smoothstep(.35,.95,r));float k=mix(soft,ring,smoothstep(26.,70.,vS)*.8*step(vC.a,.3));o=vec4(vC.rgb*vC.a*k,0.);}
else if(vK<1.5){float k=smoothstep(1.,.88,r)*(.12+.88*smoothstep(.45,.95,r))+1.1*smoothstep(.10,.0,dot(q-vec2(-.38,-.42),q-vec2(-.38,-.42)));o=vec4(vC.rgb*vC.a*k,vC.a*k*.10);}
else if(vK<2.5){float k=smoothstep(1.,.15,r)*vC.a;o=vec4(vC.rgb*k,k);}
else if(vK<3.5){float c=cos(vR),s=sin(vR);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);q.y*=1.25+.9*abs(sin(vR*1.7));q.x+=q.y*q.y*.3;float d=dot(q,q);if(d>.92)discard;o=vec4(vC.rgb*(.72+.34*q.x+.2*(1.-d)),1.)*vC.a*smoothstep(.92,.72,d);}
else if(vK<4.5){if(r>1.)discard;o=vec4(vC.rgb,1.)*vC.a;}
else{float k=exp(-r*3.2)*smoothstep(1.,.5,r);o=vec4(vC.rgb*vC.a*k,0.);}}`;                                    // 5: a glow with no edge at all
  /** Flat pictures standing in the world: signs, holograms, dreams, borrowed icons. */
  const CARD_V = HEAD + PROJ + `uniform vec4 uPos,uRect;uniform vec3 uTurn;out vec2 vU,vQ;out vec3 vW;void main(){vec2 c=vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.);vQ=c;vU=uRect.xy+uRect.zw*(vec2(c.x,-c.y)*.5+.5);vec2 q=vec2(c.x*uPos.w,c.y*uPos.w*uTurn.y);float b=uTurn.z;q=vec2(cos(b)*q.x-sin(b)*q.y,sin(b)*q.x+cos(b)*q.y);vec3 w=uPos.xyz+vec3(q.x*cos(uTurn.x),q.y,q.x*sin(uTurn.x));vW=w;gl_Position=place(w);}`;
  const CARD_F = HEAD + NOISE + `in vec2 vU,vQ;in vec3 vW;out vec4 o;uniform vec4 uPan;uniform sampler2D uPic,uSky;uniform vec2 uRes;uniform vec4 uTint;uniform float uMode,uT,uDensity,uSeed;void main(){
vec2 u=vU;float f=exp(-max(vW.z-uPan.z-2.,0.)*uDensity*.8);
if(uMode<.5){float t=floor(uT*9.+uSeed*7.),tear=step(.90,h21(vec2(floor(vQ.y*9.),t)))*step(.55,h21(vec2(t,uSeed)));u.x+=tear*.018*(h21(vec2(t,3.))-.5)*2.;vec4 a=texture(uPic,u);float r=texture(uPic,u+vec2(.004,0.)).a,b=texture(uPic,u-vec2(.004,0.)).a;vec3 c=uTint.rgb*vec3(r,a.a,b)*.55+a.rgb*uTint.rgb*1.05;float sl=.68+.32*sin(vQ.y*uSeed*0.+gl_FragCoord.y*1.55-uT*5.),e=smoothstep(1.,.93,max(abs(vQ.x),abs(vQ.y)));c+=uTint.rgb*.05*e;float fl=.86+.14*sin(uT*23.+uSeed*9.)*step(.8,h21(vec2(t,9.+uSeed)));o=vec4(c*sl*fl*uTint.a*f*e,0.);}
else if(uMode<1.5){vec4 a=texture(uPic,u);vec3 sky=texture(uSky,gl_FragCoord.xy/uRes).rgb;o=vec4(mix(sky*a.a,a.rgb*uTint.rgb,f),a.a)*uTint.a;}
else{float r=length(vQ*vec2(1.,1.));vec4 a=texture(uPic,u);float k=smoothstep(1.,.80,r+.08*vn(vQ*5.+uT));o=vec4(a.rgb*uTint.rgb*k,k*.55*max(a.a,.45))*uTint.a;}}`;
  /** Glow: a painting standing in the world. It was painted twice, in the dark and in light; how near he is decides how much of each. */
  const SPR_V = HEAD + PROJ + 'uniform vec4 uPos;uniform float uTall,uFlip;out vec2 vU;out vec3 vW;void main(){vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vU=vec2(uFlip>0.?1.-c.x:c.x,1.-c.y);vec3 w=uPos.xyz+vec3((c.x-.5)*uPos.w,c.y*uTall,0.);vW=w;gl_Position=place(w);}';
  const SPR_F = HEAD + NOISE + `in vec2 vU;in vec3 vW;out vec4 o;uniform vec4 uPan,uHz;uniform vec3 uLow,uMid,uTop;uniform sampler2D uPic,uLit,uSky;uniform vec2 uRes;uniform vec4 uEye,uWave;uniform vec3 uEyeC,uTint,uLitC;uniform float uT,uDensity,uOwn,uReach,uBias,uFade,uCut;
void main(){vec2 u=vU;float up=1.-u.y;u.x+=(sin(uT*uWave.y+up*uWave.z+uWave.w)*up+.35*sin(uT*uWave.y*2.3+up*uWave.z*2.+uWave.w*3.)*up*up)*uWave.x;
vec4 a=texture(uPic,u,uBias);if(uCut>0.){if(a.a<uCut)discard;o=vec4(0.);return;}
vec3 g=texture(uLit,u,uBias).rgb;vec3 e=uEye.xyz-vW;e.z*=.42;float r=length(e)/uReach,k=uEye.w*exp(-r*r*1.4);
float f=exp(-max(vW.z-uPan.z-2.,0.)*uDensity),br=.86+.14*sin(uT*.7+uWave.w+u.x*5.+u.y*3.);vec3 sky=uHz.r>0.?mix(mix(uLow*.9,uMid*1.05,smoothstep(.12,.50,gl_FragCoord.y/uRes.y)),uTop,smoothstep(.50,.98,gl_FragCoord.y/uRes.y))+uHz.rgb*exp(-pow((gl_FragCoord.y/uRes.y-.44)*4.5,2.)):texture(uSky,gl_FragCoord.xy/uRes).rgb;
vec3 c=mix(sky*a.a,a.rgb*uTint,f);c+=g*(uLitC*uOwn*br+mix(uLitC,uEyeC*1.3,.45)*k*0.82)*mix(f,1.,.25)+a.rgb*uEyeC*k*.35;
c=min(c,vec3(1.));o=vec4(c,a.a)*uFade;}`;
  /** A hole into somewhere else. Inside it is that place, drawn live; the rim is light. */
  const GATE_V = HEAD + PROJ + 'uniform vec4 uPos;out vec2 v;void main(){vec2 c=(vec2(float(gl_VertexID&1)*2.-1.,float(gl_VertexID>>1)*2.-1.))*1.5;v=c;gl_Position=place(uPos.xyz+vec3(c*uPos.w,0.));}';
  const GATE_F = HEAD + NOISE + `in vec2 v;out vec4 o;uniform sampler2D uPic;uniform vec2 uRes;uniform vec3 uAcc,uSun;uniform float uT,uOpen;void main(){float a=atan(v.y,v.x),r=length(v);vec2 dir=v/max(r,.001);float w=.055*(fbm(dir*3.+vec2(uT*.7,-uT*.4))-.5)*2.;float e=r-(1.+w)*1.;
vec2 uv=gl_FragCoord.xy/uRes;float s=smoothstep(-.55,0.,e);uv+=dir*.05*s*s*sin(uT*2.+a*3.);vec3 c=texture(uPic,uv).rgb;
float ring=exp(-pow(e/.035,2.)),glow=exp(-abs(e)*8.);float spin=.6+.4*sin(a*9.-uT*7.+fbm(dir*4.+uT)*5.);vec3 g=mix(uAcc,vec3(1.),.45)*ring*1.5+mix(uAcc,uSun,.4)*glow*.55*spin;
float in_=1.-smoothstep(-.01,.01,e);if(in_<.5&&glow<.02)discard;gl_FragDepth=in_>.5?gl_FragCoord.z:.99999;o=vec4(c*in_+g*uOpen,in_);}`;
  const MARK_V = HEAD + PROJ + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;out vec4 vC;out float vS;void main(){vC=aC;vS=aP.w;gl_Position=place(aP.xyz);}';
  const MARK_F = HEAD + 'in vec4 vC;in float vS;out vec4 o;void main(){float s=abs(vS),k=smoothstep(1.,.72,s);vec3 c=mix(vC.rgb,min(vC.rgb*1.5+.10,vec3(1.)),smoothstep(.45,.85,s));o=vec4(c,1.)*vC.a*k;}';
  const GLASS_F = HEAD + NOISE + `
float h22(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vf(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h22(i),h22(i+vec2(1,0)),f.x),mix(h22(i+vec2(0,1)),h22(i+vec2(1,1)),f.x),f.y);}      // a finer grain: the other one draws stripes at this scale
in vec2 v;out vec4 o;uniform sampler2D uScene,uMap;uniform vec2 uView;uniform vec4 uRip[6];uniform vec3 uAcc,uSun;uniform float uT,uFogOn,uDrops;uniform vec4 uWarp;uniform vec2 uPar;uniform vec4 uPush;uniform vec2 uMapPx;
void main(){
  vec2 px=vec2(v.x,1.-v.y)*uView,off=vec2(0.);float sp=0.;
  for(int i=0;i<6;i++){vec4 R=uRip[i];if(R.w<=0.)continue;vec2 d=px-R.xy;float l=length(d)+.001,f=R.z*uView.x*.95,w=20.+R.z*46.;float e=exp(-pow((l-f)/w,2.)),s=sin((l-f)*.17)*e*R.w*(1.-R.z)*(1.-R.z);off+=d/l*s*8.;sp+=s*s*(.5+.5*dot(d/l,vec2(.6,-.8)))*1.3;}
  if(uPush.w>0.){vec2 d=px-uPush.xy;float l=length(d)/uPush.z;off-=d*.045*uPush.w*exp(-pow((l-1.12)/.26,2.));}
  if(uWarp.x>0.)off+=vec2(sin(px.y*uWarp.y+uT*uWarp.z),cos(px.x*uWarp.y*.8-uT*uWarp.z*.8))*uWarp.x*mix(1.,smoothstep(.75,.15,v.y),uWarp.w);
  if(uDrops>0.){for(int k=0;k<2;k++){float z=k==0?46.:27.;vec2 q=px/vec2(z,z*2.1);float col=floor(q.x);q.y-=uT*(k==0?.22:.07)*(.4+h21(vec2(col,3.)));vec2 id=floor(q),f=fract(q)-.5;float h=h21(id+float(k)*17.);if(h<uDrops*.62){vec2 c=vec2((fract(h*41.)-.5)*.55,(fract(h*91.)-.5)*.4);vec2 dd=(f-c)*vec2(1.,2.1);float rr=.10+.13*fract(h*13.),l=length(dd);float in2=smoothstep(rr,rr*.55,l);off-=dd/rr*in2*13.;sp+=in2*smoothstep(rr*.5,rr*.1,length(dd-vec2(-.35,-.4)*rr))*.35;}}}
  vec4 m=vec4(0.);vec2 grad=vec2(0.);
  if(uFogOn>0.){vec2 uv=vec2(v.x,1.-v.y);m=texture(uMap,uv);vec2 q=1./uMapPx;grad=vec2(texture(uMap,uv+vec2(q.x,0.)).r-texture(uMap,uv-vec2(q.x,0.)).r,texture(uMap,uv+vec2(0.,q.y)).r-texture(uMap,uv-vec2(0.,q.y)).r);off+=grad*9.*step(.02,length(grad));}
  vec2 uv=v+vec2(off.x,-off.y)/uView;
  vec3 c=texture(uScene,uv).rgb;
  if(uFogOn>0.){
    float g=vf(px*.55)*.5+vf(px*1.7)*.5,f=clamp(m.r*(.80+.42*g),0.,1.);
    vec3 b=textureLod(uScene,uv,3.2).rgb*.5+textureLod(uScene,uv+vec2(.012,.008),4.2).rgb*.5;
    float bl=dot(b,vec3(.33));
    c=mix(c,b*.76+vec3(.135,.170,.190)*(.55+.75*bl)+.018*g,f*.90);
    float bead=smoothstep(.05,.30,length(grad));c+=(vec3(.30,.36,.38)*max(0.,dot(normalize(grad+1e-5),vec2(-.5,-.85)))-.05)*bead*.55;
    float st=vn(vec2(px.x*.32,px.y*.018));c=mix(c,textureLod(uScene,uv+vec2(0.,.006*st),2.).rgb*1.03+.010,m.b*.75*(.35+.65*st));
    c+=(uAcc*1.05+.14)*m.g*(.62+.38*vn(px*.2+uT*1.5));
  }
  c+=sp*(uSun*.45+.25);
  // the pane itself: a sheen that slides as you tilt
  float sh=v.x*.8+v.y*.55-uPar.x*.10-.62;c+=vec3(.55,.75,.85)*(.016*exp(-sh*sh*42.)+.009*exp(-pow(sh+.16,2.)*220.));
  // keep the clock and the dock easy to read
  float top=smoothstep(.60,.93,v.y)*(1.-.35*v.x),bot=smoothstep(.27,.03,v.y);c*=1.-.46*top-.50*bot;
  vec2 e=v-.5;c*=1.-.35*dot(e,e);
  c+=(h21(gl_FragCoord.xy+fract(uT)*7.)-.5)/150.;
  o=vec4(c,1.);
}`;
  const LINE_V = HEAD + 'layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform vec2 uView;out vec4 vC;out float vE;void main(){vC=aC;vE=aP.z;gl_Position=vec4(aP.x/uView.x*2.-1.,1.-aP.y/uView.y*2.,aP.w,1.);}';
  const LINE_F = HEAD + 'in vec4 vC;in float vE;out vec4 o;void main(){float e=abs(vE);float k=exp(-e*e*26.)+.34*exp(-e*e*3.2)*(1.-e);o=vec4(vC.rgb*vC.a*k,0.);}';
  const COPY_F = HEAD + 'in vec2 v;out vec4 o;uniform sampler2D uSky;uniform vec2 uLean;void main(){vec2 q=v-.5;q.x*=uLean.y;float c=cos(uLean.x),s=sin(uLean.x);q=vec2(c*q.x+s*q.y,-s*q.x+c*q.y);q.x/=uLean.y;o=texture(uSky,q+.5);}';

  // ================================================================ shapes (grown once, from numbers)
  function builder() {
    const d = [];
    const tri = (a, b, c, col, m) => { for (const p of [a, b, c]) d.push(p[0], p[1], p[2], col[0], col[1], col[2], m[0], m[1], m[2]); };
    const quad = (a, b, c, e, col, m) => { tri(a, b, c, col, m); tri(a, c, e, col, m); };
    const N = [0, 0, 0];
    function tube(path, rad, sides, col, m) {              // path: [x,y,z], m: (u) => [glow, sway, accent]
      let prev = null; const n = path.length;
      for (let i = 0; i < n; i++) {
        const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)]; let t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...t) || 1; t = t.map((x) => x / l);
        const up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let s = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const sl = Math.hypot(...s); s = s.map((x) => x / sl);
        const w = [t[1] * s[2] - t[2] * s[1], t[2] * s[0] - t[0] * s[2], t[0] * s[1] - t[1] * s[0]], r = rad(i / (n - 1)), ring = [];
        for (let k = 0; k < sides; k++) { const q = k / sides * TAU; ring.push([0, 1, 2].map((j) => path[i][j] + r * (Math.cos(q) * s[j] + Math.sin(q) * w[j]))); }
        if (prev) for (let k = 0; k < sides; k++) quad(prev[k], prev[(k + 1) % sides], ring[(k + 1) % sides], ring[k], col, m ? m(i / (n - 1)) : N);
        prev = ring;
      }
    }
    function ball(c, r, col, m, seg = 7, rows = 5, sy = 1) {
      const at = (i, j) => { const a = i / rows * Math.PI, b = j / seg * TAU; return [c[0] + r * Math.sin(a) * Math.cos(b), c[1] + r * sy * Math.cos(a), c[2] + r * Math.sin(a) * Math.sin(b)]; };
      for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), col, m);
    }
    return { d, tri, quad, tube, ball };
  }
  const ROCK = [0.20, 0.155, 0.30], ROCK2 = [0.135, 0.105, 0.225], MOSS = [0.10, 0.31, 0.32], MOSS2 = [0.16, 0.42, 0.36], IVORY = [0.66, 0.60, 0.50], GOLD = [1, 0.74, 0.34], TEALG = [0.35, 0.95, 0.88], PINK = [0.95, 0.46, 0.72];
  /** A floating island with radius about 1. kind chooses what lives on it. */
  function island(seed, kind) {
    const R = rng(seed), B = builder(), S = 24, ph = [R() * TAU, R() * TAU, R() * TAU], jit = Array.from({ length: 12 }, () => Array.from({ length: S }, () => R()));
    const lobe = (a) => 1 + 0.15 * Math.sin(3 * a + ph[0]) + 0.08 * Math.sin(5 * a + ph[1]) + 0.035 * Math.sin(9 * a + ph[2]);
    const topY = (r, a) => 0.10 * (1 - r * r) + 0.045 * Math.sin(r * 5 + a * 2 + ph[1]) * (1 - r * 0.6) * r;
    const top = (i, j) => { const r = i / 5, a = (j % S) / S * TAU, k = lobe(a) * r; return [Math.cos(a) * k, topY(r, a) + (i ? (jit[i][j % S] - 0.5) * 0.035 : 0), Math.sin(a) * k]; };
    for (let i = 0; i < 5; i++) for (let j = 0; j < S; j++) { const path = kind === 'gate' && Math.abs(((j / S * TAU + ph[0]) % TAU) - 3) < 0.35; const col = path ? mix3(IVORY, MOSS, 0.45) : mix3(MOSS, MOSS2, R() * (i > 3 ? 1 : 0.7)); B.quad(top(i, j), top(i, j + 1), top(i + 1, j + 1), top(i + 1, j), col, [0, 0, 0]); }
    const L = 9, H = 1.05 + R() * 0.7, hang = [R() - 0.5, R() - 0.5];
    const side = (kk, j) => { const k = Math.floor(kk), u = kk / L, a = (j % S) / S * TAU, step = k % 2 ? 0.05 : -0.02, q = Math.pow(1 - u, 0.78) * (1 + step) * lobe(a) * (0.94 + 0.16 * jit[k][j % S]); return [Math.cos(a) * q + hang[0] * u * u * 0.4, (k ? -0.05 : top(5, j)[1]) - H * Math.pow(u, 1.12) * (0.92 + 0.16 * jit[k][(j * 7) % S]), Math.sin(a) * q + hang[1] * u * u * 0.4]; };
    for (let k = 0; k < L; k++) for (let j = 0; j < S; j++) { const c0 = k === 0 ? mix3(MOSS, ROCK, 0.45) : k % 3 === 2 ? mix3(ROCK, IVORY, 0.16) : mix3(ROCK, ROCK2, jit[k][j]); B.quad(side(k, j), side(k, j + 1), side(k + 1, j + 1), side(k + 1, j), c0, [0, 0, 0]); if (k > 0 && k < 7 && k % 2 && jit[k][(j * 5) % S] > 0.90) { const run = []; for (let m = 0; m < 4; m++) { const p = side(k + (m % 2 ? 0.45 : 0), j + m); run.push([p[0] * 1.012, p[1], p[2] * 1.012]); } B.tube(run, (u) => 0.013 * Math.sin(Math.PI * clamp(u * 0.9 + 0.05)) + 0.002, 3, TEALG, () => [0.85, 0, 0.3]); } }
    const on = (r, a) => { const k = lobe(a) * r; return [Math.cos(a) * k, topY(r, a), Math.sin(a) * k]; };
    for (let i = 0; i < 9; i++) { const a = R() * TAU, p = on(0.72 + R() * 0.2, a), l = 0.35 + R() * 0.7, w = R() * 2 - 1; B.tube([0, 1, 2, 3, 4].map((k) => [p[0] * (1 - 0.06 * k) + w * 0.03 * k * k * 0.4, -0.15 - k / 4 * l, p[2] * (1 - 0.06 * k)]), (u) => 0.018 * (1 - u) + 0.004, 3, mix3(ROCK2, MOSS, 0.4), (u) => [u > 0.8 ? 0.8 : 0, u * 0.8, 0.2]); }
    const bloom = (r, a, h, big) => {                       // an eye-bloom: a stalk that ends in a small closed eye of light
      const p = on(r, a), lean = [(R() - 0.5) * 0.5, (R() - 0.5) * 0.5], tip = [p[0] + lean[0] * h, p[1] + h, p[2] + lean[1] * h];
      B.tube([0, 1, 2, 3, 4].map((k) => { const u = k / 4; return [p[0] + lean[0] * h * u * u, p[1] + h * (1.25 * u - 0.25 * u * u), p[2] + lean[1] * h * u * u]; }), (u) => 0.022 * big * (1 - u * 0.6), 4, mix3(MOSS, ROCK2, 0.4), (u) => [0, u, 0]);
      const c = R() < 0.5 ? TEALG : R() < 0.5 ? PINK : GOLD; B.ball(tip, 0.055 * big, c, [1, 1, R() < 0.45 ? 0.8 : 0], 6, 4, 1.25);
      for (let k = 0; k < 4; k++) { const q = k / 4 * TAU + a, r2 = 0.12 * big; B.tri([tip[0], tip[1] - 0.05 * big, tip[2]], [tip[0] + Math.cos(q) * r2, tip[1] - 0.015 * big, tip[2] + Math.sin(q) * r2], [tip[0] + Math.cos(q + 0.9) * r2 * 0.7, tip[1] + 0.02 * big, tip[2] + Math.sin(q + 0.9) * r2 * 0.7], mix3(MOSS2, c, 0.35), [0.2, 1, 0]); }
    };
    const spire = (r, a, h, w) => { const p = on(r, a), q = R() * TAU; B.tube([0, 1, 2, 3, 4, 5].map((k) => { const u = k / 5; return [p[0] + Math.cos(q) * h * 0.34 * u * u, p[1] - 0.05 + h * u, p[2] + Math.sin(q) * h * 0.2 * u * u]; }), (u) => w * Math.pow(1 - u, 0.8) + 0.004, 5, mix3(ROCK, IVORY, 0.22), () => [0, 0, 0]); };
    const crystal = (r, a, h) => { const p = on(r, a), tx = (R() - 0.5) * 0.4, tz = (R() - 0.5) * 0.4, w = h * 0.16, ring = [0, 1, 2, 3, 4].map((k) => k / 5 * TAU); const c = R() < 0.6 ? TEALG : PINK; for (let k = 0; k < 5; k++) { const A = [p[0] + Math.cos(ring[k]) * w, p[1] - 0.02, p[2] + Math.sin(ring[k]) * w], C = [p[0] + Math.cos(ring[(k + 1) % 5]) * w, p[1] - 0.02, p[2] + Math.sin(ring[(k + 1) % 5]) * w]; const up = (v, u) => [v[0] + tx * h * u, v[1] + h * u, v[2] + tz * h * u]; B.quad(A, C, up(C, 0.72), up(A, 0.72), c, [0.42 + 0.2 * (k % 2), 0, 0.35]); B.tri(up(A, 0.72), up(C, 0.72), [p[0] + tx * h, p[1] + h, p[2] + tz * h], c, [0.75, 0, 0.35]); } };
    if (kind === 'garden') { for (let i = 0; i < 9; i++) bloom(0.35 + R() * 0.5, R() * TAU, 0.22 + R() * 0.42, 0.8 + R() * 0.8); for (let i = 0; i < 3; i++) crystal(0.7, R() * TAU, 0.16 + R() * 0.2); }
    if (kind === 'gate') {                                  // a broken ring that used to be somebody's iris
      const N = 26, r0 = 0.56; B.tube(Array.from({ length: N }, (_, k) => { const q = -0.35 + k / (N - 1) * (Math.PI + 0.95); return [Math.cos(q) * r0, 0.34 + Math.sin(q) * r0, -0.1]; }), (u) => 0.075 - 0.018 * Math.cos(u * 40), 6, IVORY, () => [0, 0, 0]);
      B.tube(Array.from({ length: 20 }, (_, k) => { const q = -0.1 + k / 19 * (Math.PI + 0.4); return [Math.cos(q) * r0 * 0.83, 0.34 + Math.sin(q) * r0 * 0.83, -0.1]; }), () => 0.014, 4, GOLD, () => [1, 0, 0.35]);
      for (let i = 0; i < 6; i++) bloom(0.62 + R() * 0.25, R() * TAU, 0.16 + R() * 0.22, 0.8); }
    if (kind === 'lashes') { for (let i = 0; i < 9; i++) spire(0.15 + R() * 0.62, R() * TAU, 0.7 + R() * 1.3, 0.05 + R() * 0.05); for (let i = 0; i < 5; i++) crystal(0.3 + R() * 0.5, R() * TAU, 0.2 + R() * 0.35); }
    if (kind === 'perch') { bloom(0.80, 2.5, 0.42, 1.1); bloom(0.74, 2.9, 0.26, 0.9); bloom(0.82, 0.5, 0.30, 1); crystal(0.82, 3.6, 0.26); crystal(0.76, 3.9, 0.17); crystal(0.86, 0.2, 0.18); for (let i = 0; i < 3; i++) bloom(0.88, 4 + i * 0.5, 0.18, 0.7); }
    return new Float32Array(B.d);
  }
  /** The leaning stone at the side of the window. It is there to be hidden behind. */
  function stone(seed) {
    const R = rng(seed), B = builder(), S = 16, L = 18, j = Array.from({ length: L + 1 }, () => Array.from({ length: S }, () => R()));
    const at = (k, i) => { const u = k / L, a = (i % S) / S * TAU, r = (0.62 + 0.38 * Math.sin(u * 2.6 + 0.5)) * (1 - 0.30 * u) * (0.86 + 0.26 * j[k][i % S]) * (k % 3 === 1 ? 1.06 : 1); return [Math.cos(a) * r - 0.35 * u * u, u * 5.4 - 3.5, Math.sin(a) * r * 0.8]; };
    for (let k = 0; k < L; k++) for (let i = 0; i < S; i++) { B.quad(at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), mix3(ROCK2, k > 15 ? MOSS : ROCK, j[k][i] * 0.8), [0, 0, 0]); }
    const cap = at(L, 0); for (let i = 0; i < S; i++) B.tri(at(L, i), at(L, i + 1), [cap[0] - 0.4, cap[1] + 0.3, 0], MOSS, [0, 0, 0]);
    // rings carved round it, like the lids of something patient
    B.tube(Array.from({ length: 24 }, (_, k) => { const q = k / 23 * TAU; return [Math.cos(q) * 0.34 - 0.10, 0.30 + Math.sin(q) * 0.20, -0.86 + 0.05 * Math.abs(Math.cos(q))]; }), () => 0.022, 4, GOLD, () => [0.55, 0, 0.6]);
    return new Float32Array(B.d);
  }
  function jelly() {
    const B = builder(), S = 16, L = 7, at = (i, j) => { const a = i / L * 1.75, b = j / S * TAU, r = Math.sin(a) * (1 + (i === L ? 0.05 * Math.cos(b * 8) : 0)); return [r * Math.cos(b), Math.cos(a) * 0.86, r * Math.sin(b)]; };
    for (let i = 0; i < L; i++) for (let j = 0; j < S; j++) B.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), [0.5, 0.75, 0.85], [i === L - 1 ? 0.7 : j % 4 === 0 ? 0.3 : 0, 0, 0.6]);
    B.ball([0, 0.25, 0], 0.26, GOLD, [1, 0, 0.5], 7, 5);
    for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, r = k % 2 ? 0.55 : 0.8, n = 11, len = k % 2 ? 2.6 : 1.9; for (let i = 0; i < n; i++) { const u = i / n, w = (i + 1) / n, hw = 0.045 * (1 - u) + 0.008, p = (s, q) => [Math.cos(a) * r * (1 - 0.3 * q) + s * hw * Math.sin(a), -0.1 - q * len, Math.sin(a) * r * (1 - 0.3 * q) - s * hw * Math.cos(a)]; const A = p(-1, u), C = p(1, u), E = p(1, w), F = p(-1, w), c = [0.5, 0.85, 0.9]; for (const [q, m] of [[A, u], [C, u], [E, w], [A, u], [E, w], [F, w]]) B.d.push(...q, ...c, 0.35, m, 0.7); } }
    return new Float32Array(B.d);
  }
  function ray() {
    const B = builder(), P = (x, z, y = 0) => [x, y, z], c = [0.20, 0.24, 0.40], c2 = [0.30, 0.34, 0.52], n = 7;
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const u = i / n, w = (i + 1) / n, f = (q) => -0.42 + 0.62 * q * q, b = (q) => 0.50 - 0.34 * q + 0.16 * q * q, y = (q) => 0.10 * (1 - q) * (1 - q); const A = P(s * u * 1.5, f(u), y(u)), C = P(s * w * 1.5, f(w), y(w)), E = P(s * w * 1.5, b(w), 0), F = P(s * u * 1.5, b(u), 0), M = P(s * u * 1.5, (f(u) + b(u)) / 2, y(u) * 1.8), K = P(s * w * 1.5, (f(w) + b(w)) / 2, y(w) * 1.8); B.quad(A, C, K, M, c2, [0, 0, 0]); B.quad(M, K, E, F, c, [0, 0, 0]); if (i > 1) B.tri(M, K, P(s * w * 1.5, (f(w) + b(w)) / 2 + 0.05, y(w) * 1.8 + 0.01), TEALG, [0.9, 0, 0.6]); }
    for (let i = 0; i < 8; i++) { const u = i / 8, w = (i + 1) / 8; for (const [x, z, m] of [[-0.03 * (1 - u), 0.5 + u * 1.7, u], [0.03 * (1 - u), 0.5 + u * 1.7, u], [0, 0.5 + w * 1.7, w]]) B.d.push(x, 0.02, z, ...c2, 0, m, 0); }
    B.ball([0.17, 0.10, -0.30], 0.045, GOLD, [1, 0, 0.3], 5, 4); B.ball([-0.17, 0.10, -0.30], 0.045, GOLD, [1, 0, 0.3], 5, 4);
    return new Float32Array(B.d);
  }

  const SHAPES = { builder, island, stone, jelly, ray, mix3, TAU, ROCK, ROCK2, MOSS, MOSS2, IVORY, GOLD, TEALG, PINK };

  // ================================================================ light through the day
  const HEX = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  /** A dimension's day is a list of [hour, top, middle, low, light, how much day it is]. */
  const day = (rows) => rows.map((r) => [r[0], HEX(r[1]), HEX(r[2]), HEX(r[3]), HEX(r[4]), r[5]]);
  const SKIN = { ember: [HEX('#5a2417'), 0.26], frost: [HEX('#2b5a7c'), 0.26], nebula: [HEX('#4a2a78'), 0.30], gloop: [HEX('#1d5a5c'), 0.24] };
  function light(rows, hour, skin) {
    let i = 0; while (i < rows.length - 2 && hour >= rows[i + 1][0]) i++;
    const a = rows[i], b = rows[Math.min(i + 1, rows.length - 1)], k = b === a ? 0 : ease((hour - a[0]) / (b[0] - a[0])), L = { top: mix3(a[1], b[1], k), mid: mix3(a[2], b[2], k), low: mix3(a[3], b[3], k), sun: mix3(a[4], b[4], k), day: mix(a[5], b[5], k) }, s = SKIN[skin];
    if (s) { L.top = mix3(L.top, s[0].map((x) => x * 0.35), s[1]); L.mid = mix3(L.mid, s[0].map((x) => x * 0.8), s[1]); L.low = mix3(L.low, s[0].map((x) => x * 1.15), s[1]); }
    return L;
  }

  // ================================================================ what is on the glass
  /** Condensation (r), light left by a finger (g) and wet streaks (b), as a small grid. Costs nothing while the glass is clean. */
  function createPane() {
    let W = 0, H = 0, r = null, g = null, b = null, out = null, sx = 1, sy = 1, live = 0, dirty = false;
    function size(w, h) { const nw = Math.round(clamp(w / 3, 90, 230)), nh = Math.round(nw * h / w); if (nw === W && nh === H) return; W = nw; H = Math.min(520, nh); r = new Float32Array(W * H); g = new Float32Array(W * H); b = new Float32Array(W * H); out = new Uint8Array(W * H * 4); sx = W / w; sy = H / h; live = 0; dirty = true; }
    function brush(x, y, rad, fn) { if (!r) return; const cx = x * sx, cy = y * sy, q = Math.max(1.1, rad * sx), x0 = Math.max(0, Math.floor(cx - q)), x1 = Math.min(W - 1, Math.ceil(cx + q)), y0 = Math.max(0, Math.floor(cy - q)), y1 = Math.min(H - 1, Math.ceil(cy + q)); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot(i - cx, j - cy) / q; if (d < 1) fn(j * W + i, 1 - d, i, j); } live = 1; dirty = true; }
    const soft = (k) => k * k * (3 - 2 * k);
    return {
      size, get live() { return live > 0; }, get W() { return W; }, get H() { return H; },
      breathe(x, y, rad, amt) { brush(x, y, rad, (i, k, a, c) => { const h = Math.sin(a * 12.9898 + c * 78.233) * 43758.5453, n = 0.80 + 0.20 * (h - Math.floor(h)); r[i] = Math.min(1, r[i] + amt * soft(Math.min(1, k * 1.5)) * n * (1 - r[i])); }); },
      wipe(x, y, rad, amt = 1) { brush(x, y, rad, (i, k) => { const q = Math.min(1, k * 2.4) * amt; r[i] *= 1 - q; b[i] = Math.max(b[i], q * 0.22); }); },
      glow(x, y, rad, amt) { brush(x, y, rad, (i, k) => { g[i] = Math.max(g[i], amt * soft(k)); }); },
      smear(x, y, rad, amt) { brush(x, y, rad, (i, k) => { r[i] *= 1 - 0.7 * Math.min(1, k * 2); b[i] = Math.max(b[i], amt * Math.min(1, k * 1.8)); }); },
      line(x0, y0, x1, y1, f, step = 5) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / step)); for (let k = 1; k <= n; k++) f(mix(x0, x1, k / n), mix(y0, y1, k / n)); },
      fogAt(x, y) { if (!r || !live) return 0; const i = Math.round(x * sx), j = Math.round(y * sy); return i < 0 || j < 0 || i >= W || j >= H ? 0 : r[j * W + i]; },
      clear() { if (r) { r.fill(0); g.fill(0); b.fill(0); live = 0; dirty = true; } },
      /** Breath goes first from the thin edges, light in a couple of seconds, wet streaks slowest. */
      tick(dt) { if (!live || !r) return; const kr = Math.exp(-dt / 17), er = dt * 0.017, kg = Math.exp(-dt / 0.95), kb = Math.exp(-dt / 9), eb = dt * 0.012; let m = 0; for (let i = 0, n = W * H; i < n; i++) { let v = r[i]; if (v > 0) { v = v * kr - er; r[i] = v > 0 ? v : 0; } v = g[i]; if (v > 0) { v *= kg; g[i] = v > 0.004 ? v : 0; } v = b[i]; if (v > 0) { v = v * kb - eb; b[i] = v > 0 ? v : 0; } if (r[i] > m) m = r[i]; if (g[i] > m) m = g[i]; if (b[i] > m) m = b[i]; } live = m > 0.003 ? m : 0; dirty = true; },
      pixels() { if (!dirty) return null; dirty = false; for (let i = 0, j = 0, n = W * H; i < n; i++, j += 4) { out[j] = r[i] * 255; out[j + 1] = Math.min(1, g[i]) * 255; out[j + 2] = Math.min(1, b[i]) * 255; out[j + 3] = 255; } return out; }
    };
  }
  /** Cracks made of light. They run out from the hit, then close from the tips back, and nothing is left. */
  function crack(x, y, size, R) {
    const segs = [], n = 7 + Math.floor(R() * 3), a0 = R() * TAU;
    const grow = (px, py, a, len, w, s0, depth) => { const steps = 4 + Math.floor(R() * 3); let s = s0; for (let i = 0; i < steps; i++) { const l = len / steps * (0.7 + R() * 0.6), b = a + (R() - 0.5) * 0.75, qx = px + Math.cos(b) * l, qy = py + Math.sin(b) * l, s1 = s + l; segs.push([px, py, qx, qy, s, s1, w * (1 - i / steps * 0.6)]); if (depth < 2 && R() < 0.42) grow(qx, qy, b + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.6), len * 0.38, w * 0.6, s1, depth + 1); px = qx; py = qy; s = s1; a = mix(a, b, 0.5); } };
    for (let i = 0; i < n; i++) grow(x, y, a0 + i / n * TAU + (R() - 0.5) * 0.4, size * (0.6 + R() * 0.75), 1, 0, 0);
    for (let k = 2; k < 3; k++) { const q = size * 0.24 * k; for (let i = 0; i < n; i++) if (R() < 0.6) { const a = a0 + i / n * TAU, b = a + TAU / n; segs.push([x + Math.cos(a) * q, y + Math.sin(a) * q, x + Math.cos(b) * q * 0.95, y + Math.sin(b) * q * 0.95, q, q * 1.2, 0.55]); } }
    return { segs, max: Math.max(...segs.map((s) => s[5])), age: 0, life: 4.6 };
  }

  // ================================================================ the renderer
  function createWorld(canvas, opt = {}) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: opt.power || 'default', preserveDrawingBuffer: !!opt.keep, desynchronized: false });
    if (!gl) throw Error('no WebGL 2');
    // Everything that lives on the graphics chip is counted here, so a dimension can be proved to have gone.
    const own = { programs: new Set(), buffers: new Set(), textures: new Set(), frames: new Set(), renders: new Set(), arrays: new Set() };
    const keep = (kind, x) => { own[kind].add(x); return x; }, KILL = { programs: 'deleteProgram', buffers: 'deleteBuffer', textures: 'deleteTexture', frames: 'deleteFramebuffer', renders: 'deleteRenderbuffer', arrays: 'deleteVertexArray' };
    const drop = (kind, x) => { if (x && own[kind].delete(x)) gl[KILL[kind]](x); };
    const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    function program(vs, fs, name) { const p = keep('programs', gl.createProgram()), a = compile(gl.VERTEX_SHADER, vs), b = compile(gl.FRAGMENT_SHADER, fs); gl.attachShader(p, a); gl.attachShader(p, b); gl.linkProgram(p); return { p, u: {}, name, a, b, ok: false }; }
    const para = gl.getExtension('KHR_parallel_shader_compile');
    /** Shaders compile on the driver's own threads where it can; until then whatever was on screen simply stays. */
    function linked(o, force) {
      if (o.ok) return true; if (!force && para && !gl.getProgramParameter(o.p, para.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw Error('shader ' + o.name + ': ' + (gl.getShaderInfoLog(o.a) || gl.getShaderInfoLog(o.b) || gl.getProgramInfoLog(o.p) || (gl.isContextLost() ? 'context lost' : 'link failed')));
      const n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const f = gl.getActiveUniform(o.p, i); o.u[f.name.replace('[0]', '')] = gl.getUniformLocation(o.p, f.name); } gl.deleteShader(o.a); gl.deleteShader(o.b); return (o.ok = true);
    }
    const P = { copy: program(FULL, COPY_F, 'copy'), eye: program(EYE_V, EYE_F, 'eye'), pt: program(PT_V, PT_F, 'motes'), card: program(CARD_V, CARD_F, 'card'), gate: program(GATE_V, GATE_F, 'gate'), glass: program(FULL, GLASS_F, 'glass'), line: program(LINE_V, LINE_F, 'line'), mark: program(MARK_V, MARK_F, 'marks'), spr: program(SPR_V, SPR_F, 'painting') };
    const readyNow = (force) => Object.values(P).every((o) => linked(o, force)) && (!here || linked(here.sky, force) && linked(here.mat, force) && painted(here));
    /** One painting a frame, so nothing stutters while a place is being got ready. */
    const painted = (d) => { if (!d.jobs.length) return true; d.jobs.shift()(); return !d.jobs.length; };
    const f1 = (o, n, v) => gl.uniform1f(o.u[n], v), f2 = (o, n, v) => gl.uniform2f(o.u[n], v[0], v[1]), f3 = (o, n, v) => gl.uniform3f(o.u[n], v[0], v[1], v[2]), f4 = (o, n, v) => gl.uniform4f(o.u[n], v[0], v[1], v[2], v[3]), i1 = (o, n, v) => gl.uniform1i(o.u[n], v);
    const empty = keep('arrays', gl.createVertexArray());
    function mesh(data) { const a = keep('arrays', gl.createVertexArray()), b = keep('buffers', gl.createBuffer()); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } gl.bindVertexArray(null); return { a, b, n: data.length / 9 }; }
    function stream(max) { const a = keep('arrays', gl.createVertexArray()), b = keep('buffers', gl.createBuffer()), data = new Float32Array(max * 8); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null); return { a, b, data, n: 0, max }; }
    const push = (s, x, y, z, w, a, b, c, d) => { if (s.n >= s.max) return; const i = s.n * 8, q = s.data; q[i] = x; q[i + 1] = y; q[i + 2] = z; q[i + 3] = w; q[i + 4] = a; q[i + 5] = b; q[i + 6] = c; q[i + 7] = d; s.n++; };
    const flush = (s, mode) => { if (!s.n) return; gl.bindVertexArray(s.a); gl.bindBuffer(gl.ARRAY_BUFFER, s.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, s.data, 0, s.n * 8); gl.drawArrays(mode, 0, s.n); };
    const dots = stream(900), lines = stream(6 * 420), wires = stream(6 * 320), trails = stream(6 * 310);
    function texture(w, h, filter, data) { const t = keep('textures', gl.createTexture()); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data || null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter || gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
    const upload = (t, src) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
    const sheet = (n) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
    const eyeTex = texture(TEX, TEX, gl.LINEAR), eyeCanvas = sheet(TEX), eyeCtx = eyeCanvas.getContext('2d');
    // his slate: dreams, borrowed icons, a note held up to the glass. Four squares, made only when one is wanted
    const slate = { c: null, x: null, t: null, dirty: false, paint(i, f) { if (!slate.c) { slate.c = sheet(512); slate.x = slate.c.getContext('2d'); slate.t = texture(512, 512, gl.LINEAR); } const x = slate.x; x.save(); x.beginPath(); x.rect((i % 2) * 256, (i >> 1) * 256, 256, 256); x.clip(); x.clearRect((i % 2) * 256, (i >> 1) * 256, 256, 256); x.translate((i % 2) * 256 + 128, (i >> 1) * 256 + 128); try { f(x); } catch (e) {} x.restore(); slate.dirty = true; return [(i % 2) / 2, (i >> 1) / 2, 0.5, 0.5]; } };
    const pane = createPane(); let paneTex = null, paneW = 0, paneH = 0;
    const skyF = keep('frames', gl.createFramebuffer()), sceneF = keep('frames', gl.createFramebuffer()), msF = keep('frames', gl.createFramebuffer()), holeF = keep('frames', gl.createFramebuffer());
    let skyW = 0, skyH = 0, sceneT = null, color = null, depth = null, rw = 0, rh = 0, ms = 0, mip = false, hole = null, topped = null;
    const V = { w: 1, h: 1, unit: 100, dpr: 1, home: 0.49, size: 80 }, cam = { x: 0, y: 0, tx: 0, ty: 0 };
    /** Where the picture is being taken from. It rests at 0 and goes back there by itself the moment nobody is asking for it:
        a journey calls film() every frame it wants the view to travel with him. Homeward, it is back before he is. */
    const pan = { x: 0, y: 0, z: 0, roll: 0, k: 4.5, want: null, quick: false }, film = (p) => { pan.want = p; };
    const panned = () => [pan.x, pan.y, pan.z, pan.roll];
    function panStep(dt, still) { const w = pan.want || NO, r = pan.want ? w.k || 4.5 : pan.quick ? 15 : 3.4, k = still ? 1 : 1 - Math.exp(-dt * r); for (const a of ['x', 'y', 'z', 'roll']) { pan[a] += ((w[a] || 0) - pan[a]) * k; if (!pan.want && Math.abs(pan[a]) < 1e-3) pan[a] = 0; } pan.want = null; }
    const NO = {};
    let Q = { scale: 1, ms: 4, dots: 1, dpr: 1.75 };
    const ripples = [], cracks = [], sparks = [], beams = [], props = [], cards = [], strings = [], shared = new Map();
    let rnd = opt.random || Math.random, T = 0;

    // ---- where things are
    const half = (z) => V.w / 2 / V.unit * (D + z) / D, tall = (z) => V.h / 2 / V.unit * (D + z) / D;
    /** A point by where it appears: nx, ny in -1..1 from the middle of the screen (y up), at depth z. */
    const at = (nx, ny, z) => ({ x: nx * half(z), y: ny * tall(z), z });
    const px = (x, y, z) => ({ x: (x - V.w / 2) / V.unit * (D + z) / D, y: (V.h / 2 - y) / V.unit * (D + z) / D, z });
    /** Where a point is on the screen, in CSS pixels, and how many pixels one unit is there. lock 1 ignores the tilt. */
    function screen(p, lock = 0) { const f = 1 - lock, zc = Math.max(0.05, D + p.z - pan.z * f), k = D / zc, cx = cam.x * f, cy = cam.y * f, x = cx + (p.x - pan.x * f - cx) * k, y = cy + (p.y - pan.y * f - cy) * k, c = Math.cos(pan.roll * f), n = Math.sin(pan.roll * f); return { x: V.w / 2 + (c * x - n * y) * V.unit, y: V.h / 2 - (n * x + c * y) * V.unit, k: k * V.unit }; }
    const bob = (s, t = T) => s.y + (s.sp ? Math.sin(t * s.sp + s.ph) * 0.096 * s.r : 0);

    // ================================================================ dimensions: one here, sometimes one through a door
    let here = null, next = null;
    function load(def) {
      const d = { def, id: def.id, spots: {}, meshes: new Map(), sky: program(FULL, SKY(def.sky), 'sky ' + def.id), mat: program(MESH_V, MESH_F(def), 'ground ' + def.id), skyT: null, skyAt: -1e9, pic: null, light: null, life: null, jobs: [], arts: new Map(), sprites: [] };
      const kit = { W, S: SHAPES, rng, rnd: () => rnd(), at, half, tall, clamp, mix, ease, get T() { return T; }, V,
        mesh(name, make) { if (!d.meshes.has(name)) d.meshes.set(name, mesh(make())); return name; },
        /** A painting: f(dark, light, w, h), painted once. w, h in its own units; px is how many pixels wide it is at full detail. */
        paint(name, w, h, px, f) { const A = { asp: w / h, a: null, b: null }; d.arts.set(name, A); d.jobs.push(() => { if (gl.isContextLost()) return; const q = px * (Q.dots < 0.6 ? 0.5 : 1), one_ = (k) => { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(q * k)); c.height = Math.max(2, Math.round(q * k * h / w)); const x = c.getContext('2d'); x.scale(c.width / w, c.height / h); x.lineCap = x.lineJoin = 'round'; x.px = c.width / w; return x; }, dk = one_(1), lt = one_(0.5); f(dk, lt, w, h); const up = (x) => { const c = x.canvas, t = texture(c.width, c.height, gl.LINEAR_MIPMAP_LINEAR); upload(t, c); gl.generateMipmap(gl.TEXTURE_2D); c.width = c.height = 1; return t; }; gl.activeTexture(gl.TEXTURE3); A.a = up(dk); A.b = up(lt); }); },
        /** Stand one up at x, z, w wide, with its foot at y. */
        sprite(art, x, y, z, w, o = {}) { const s = Object.assign({ art, x, y, z, w, own: 0.5, reach: 4.5, bias: 0, wave: [0, 1, 2, x * 1.7 + z], a: 1, tint: [1, 1, 1], lit: [1, 1, 1] }, o); d.sprites.push(s); return s; },
        /** Put something where it is SEEN: nx, ny from the middle of the screen. top: how high its surface is, in its own radii. */
        /** Put something ON THE LAND, at a real place: x, z, and how far up or down from the ground (dy). */
        set(id, m, x, z, r, rot = 0, o = {}) { const y = d.spots.land.y + d.life.ground(x, z) + (o.dy || 0); return (d.spots[id] = Object.assign({ id, mesh: m, x, y, z, r, rot, sp: 0, ph: z * 1.7 + x, top: 0, wide: 0.86, kind: 0 }, o)); },
        /** The land itself, set so that its level 0 is seen at ny, ten units in. */
        land(ny) { d.spots.land = { id: 'land', mesh: 'land', x: 0, y: at(0, ny, 10).y, z: 0, r: 1, rot: 0, sp: 0, ph: 0, top: 0, wide: 0, kind: 0, sort: 60 }; return d.spots.land.y; },
        put(id, m, nx, ny, z, r, rot = 0, o = {}) { const p = at(nx, ny, z); return (d.spots[id] = Object.assign({ id, mesh: m, x: p.x, y: p.y, z, r, rot, sp: 0, ph: z * 1.7 + nx * 5, top: 0.10, wide: 0.86, kind: 0 }, o)); } };
      d.kit = kit; if (def.pics) { const c = sheet(def.picSize || 512); def.pics(c.getContext('2d'), c.width); d.pic = texture(c.width, c.width, gl.LINEAR_MIPMAP_LINEAR); upload(d.pic, c); gl.generateMipmap(gl.TEXTURE_2D); c.width = c.height = 1; }
      d.life = def.make(kit); if (V.w > 1) { d.sprites.length = 0; d.order = null; d.life.lay(); skyFor(d); } return d;
    }
    function unload(d) { if (!d) return; for (const m of d.meshes.values()) { drop('arrays', m.a); drop('buffers', m.b); } d.meshes.clear(); for (const a of d.arts.values()) { drop('textures', a.a); drop('textures', a.b); } d.arts.clear(); d.jobs.length = d.sprites.length = 0; drop('textures', d.skyT); drop('textures', d.pic); drop('programs', d.sky.p); drop('programs', d.mat.p); d.skyT = d.pic = null; d.life = null; }
    const skyFor = (d) => { drop('textures', d.skyT); const k = Math.min(1, V.scale || 1) > 0.8 ? d.def.skyK || 1 : 1; d.skyW = Math.round(skyW * k); d.skyH = Math.round(skyH * k); d.skyT = texture(d.skyW, d.skyH, gl.LINEAR); d.skyAt = -1e9; };
    /** The place on the other side of the door. It is loaded and drawn there first; nothing changes here until swap(). */
    function prepare(def) { if (next) unload(next); next = load(def); return next; }
    const prepared = () => !!next && linked(next.sky) && linked(next.mat) && painted(next);
    function openHole() { if (hole) return; const w = Math.max(64, Math.round(rw * 0.62)), h = Math.max(64, Math.round(rh * 0.62)); hole = { w, h, t: texture(w, h, gl.LINEAR), d: keep('renders', gl.createRenderbuffer()) }; gl.bindRenderbuffer(gl.RENDERBUFFER, hole.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.bindFramebuffer(gl.FRAMEBUFFER, holeF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, hole.t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, hole.d); }
    function shutHole() { if (!hole) return; gl.bindFramebuffer(gl.FRAMEBUFFER, holeF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); drop('textures', hole.t); drop('renders', hole.d); hole = null; }
    function swap() { if (!next) return false; const old = here; here = next; next = null; unload(old); shutHole(); gate.r = 0; marks.length = 0; ends.clear(); if (here.life.settle) here.life.settle(track); props.length = 0; strings.length = 0; cards.length = 0; return true; }
    function cancel() { if (next) { unload(next); next = null; } shutHole(); gate.r = 0; }
    const gate = { x: 0, y: 0, z: 5, r: 0, open: 1 };

    /** The top of something, where somebody could stand (the middle of a ball of radius 1 standing there). */
    const stand = (id) => { const s = here.spots[id]; return { x: s.x + (s.sx || 0), y: bob(s) + s.top * s.r + 0.98, z: s.z + (s.sz || 0) }; };
    /** How high the floor is at x, z: the best surface under it, or null for thin air. */
    /** Dimensions with land have it everywhere: how high it is at x, z. null where there is none. */
    const ground = (x, z) => { const l = here.life; if (!l.ground || z < 1.2 || z > 96) return null; const s = here.spots.land; return (s ? s.y : 0) + l.ground(x, z); };
    function floor(x, z, below = 1e9) { let best = ground(x, z); if (best !== null && best > below + 0.6) best = null; for (const id in here.spots) { const s = here.spots[id]; if (!s.floor) continue; if (s.over) { const y = s.over(x, z); if (y != null && y <= below + 0.3 && (best === null || y > best)) best = y; continue; } const dx = x - s.x - (s.sx || 0), dz = z - s.z - (s.sz || 0), w = s.r * s.wide, ok = s.square ? Math.abs(dx) < w && Math.abs(dz) < s.r * (s.deep || s.wide) : dx * dx + dz * dz < w * w; if (!ok) continue; const y = bob(s) + s.top * s.r; if (y <= below + 0.3 && (best === null || y > best)) best = y; } return best; }

    // ---- what he leaves behind him on the ground: skate lines, tyre tracks, a trough through snow
    const marks = [], ends = new Map();
    /** The next point of the track called id. It joins up with the last one if that was a moment ago. */
    function track(id, x, z, o) {
      const y = floor(x, z); if (y === null) return; const e = ends.get(id), q = { x, y: y + 0.035, z, t: T }; if (!e || T - e.t > 0.35 || Math.hypot(x - e.x, z - e.z) > 2.5) { ends.set(id, q); return; } const l = Math.hypot(x - e.x, z - e.z); e.t = T; if (l < (o.step || 0.24)) return;
      const nx = -(z - e.z) / l, nz = (x - e.x) / l; if (marks.length > 300) { const i = marks.findIndex((m) => !m.keep); marks.splice(Math.max(0, i), 1); } marks.push({ a: e, b: q, nx, nz, px: e.nx == null ? nx : e.nx, pz: e.nz == null ? nz : e.nz, w: o.w, c: o.c, o: o.a, age: 0, life: o.life || 30, keep: o.keep }); q.nx = nx; q.nz = nz; ends.set(id, q);
    }
    function drawMarks(dens, W2, H2) {
      if (!marks.length) return; trails.n = 0; for (const m of marks) { const k = m.keep ? m.o : m.o * clamp((m.life - m.age) / (m.life * 0.4)), a = m.a, b = m.b, w = m.w, fa = k * Math.exp(-Math.max(0, a.z - pan.z - 2) * dens), fb = k * Math.exp(-Math.max(0, b.z - pan.z - 2) * dens), v = (p, s, x, z, f) => { push(trails, p.x + x * w * s, p.y, p.z + z * w * s, s, m.c[0], m.c[1], m.c[2], f); }; v(a, -1, m.px, m.pz, fa); v(a, 1, m.px, m.pz, fa); v(b, 1, m.nx, m.nz, fb); v(a, -1, m.px, m.pz, fa); v(b, 1, m.nx, m.nz, fb); v(b, -1, m.nx, m.nz, fb); }
      const g = P.mark; gl.useProgram(g.p); f2(g, 'uView', [V.w, V.h]); f2(g, 'uCam', [cam.x, cam.y]); f4(g, 'uPan', panned()); f1(g, 'uUnit', V.unit); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3, -6); flush(trails, gl.TRIANGLES); gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND);
    }

    // ---- sizes
    function resize(w, h, dpr, size, q) {
      if (q) Q = q; V.w = w; V.h = h; V.size = size; V.unit = size * (D + HOME_Z) / D; V.dpr = Math.min(dpr, Q.dpr);
      const cw = Math.max(1, Math.round(w * V.dpr)), ch = Math.max(1, Math.round(h * V.dpr)); if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const nw = Math.max(1, Math.round(cw * Q.scale)), nh = Math.max(1, Math.round(ch * Q.scale)), samples = Math.min(Q.ms, gl.getParameter(gl.MAX_SAMPLES));
      if (nw !== rw || nh !== rh || samples !== ms) {
        rw = nw; rh = nh; ms = samples; drop('textures', sceneT); drop('renders', color); drop('renders', depth);
        sceneT = texture(rw, rh, gl.LINEAR); mip = false; depth = keep('renders', gl.createRenderbuffer()); color = null;
        gl.bindFramebuffer(gl.FRAMEBUFFER, sceneF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneT, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
        gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
        if (ms > 1) { gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, rw, rh); color = keep('renders', gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, color); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, rw, rh); gl.bindFramebuffer(gl.FRAMEBUFFER, msF); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color); }
        else { gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, rw, rh); gl.bindFramebuffer(gl.FRAMEBUFFER, sceneF); }
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
        const st = gl.checkFramebufferStatus(gl.FRAMEBUFFER); if (st !== gl.FRAMEBUFFER_COMPLETE && !gl.isContextLost()) { if (ms > 1) { Q = { ...Q, ms: 0 }; rw = 0; return resize(w, h, dpr, size, Q); } throw Error('frame buffer ' + st); }
        if (hole) { shutHole(); openHole(); }
      }
      const sw = Math.max(64, Math.round(cw * 0.30)), sh = Math.max(64, Math.round(ch * 0.30)), fresh = sw !== skyW || sh !== skyH; skyW = sw; skyH = sh; for (const d of [here, next]) if (d && (fresh || !d.skyT)) skyFor(d);
      pane.size(w, h); if (pane.W !== paneW || pane.H !== paneH) { drop('textures', paneTex); paneW = pane.W; paneH = pane.H; paneTex = texture(paneW, paneH, gl.LINEAR); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const d of [here, next]) if (d) { d.sprites.length = 0; d.order = null; d.life.lay(); d.near = null; } if (here) W.settle();
    }
    const bind = (unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };

    // ---- drawing one dimension into whatever is bound
    const NO4 = [0, 0, 0, 0], UNIT = [1, 1, 1];
    function skyPass(d, o) {
      const L = d.light, X = d.life.x ? d.life.x() : NO4, Y = d.life.y ? d.life.y() : NO4, every = d.life.quick && d.life.quick() ? 0.045 : o.low ? 0.6 : d.def.skyEvery || 0.16;
      if (!(T - d.skyAt > every || T < d.skyAt || o.still || o.fresh)) return; d.skyAt = T; gl.bindVertexArray(empty); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, skyF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, d.skyT, 0); gl.viewport(0, 0, d.skyW, d.skyH);
      const s = d.sky; gl.useProgram(s.p); f3(s, 'uTop', L.top); f3(s, 'uMid', L.mid); f3(s, 'uLow', L.low); f3(s, 'uSun', L.sun); f3(s, 'uAcc', o.accent); f1(s, 'uT', T % 5000); f1(s, 'uAsp', V.w / V.h); f1(s, 'uDay', L.day); f2(s, 'uPar', [cam.x, cam.y]); f4(s, 'uX', X); f4(s, 'uY', Y); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function wire(s, a, b, w, c, al, al1 = al) {           // a line between two places, in front of or behind whatever it should be
      const p = screen(a), q = screen(b), za = depthOf(a.z), zb = depthOf(b.z), l = Math.hypot(q.x - p.x, q.y - p.y) || 1, wa = Math.max(0.8, w * p.k), wb = Math.max(0.8, w * q.k), nx = -(q.y - p.y) / l, ny = (q.x - p.x) / l; if (a.z - pan.z < -3 || b.z - pan.z < -3) return;
      push(s, p.x + nx * wa, p.y + ny * wa, 1, za, c[0], c[1], c[2], al); push(s, p.x - nx * wa, p.y - ny * wa, -1, za, c[0], c[1], c[2], al); push(s, q.x - nx * wb, q.y - ny * wb, -1, zb, c[0], c[1], c[2], al1);
      push(s, p.x + nx * wa, p.y + ny * wa, 1, za, c[0], c[1], c[2], al); push(s, q.x - nx * wb, q.y - ny * wb, -1, zb, c[0], c[1], c[2], al1); push(s, q.x + nx * wb, q.y + ny * wb, 1, zb, c[0], c[1], c[2], al1); }
    const depthOf = (z) => { const zc = Math.max(0.05, D + z - pan.z); return (FAR + NEAR) / (FAR - NEAR) - 2 * FAR * NEAR / ((FAR - NEAR) * zc); };
    function world(d, o, W2, H2, main) {
      const L = d.light, def = d.def, acc = o.accent, E = main ? o.eye : null, view = [V.w, V.h], cv = [cam.x, cam.y], pv = panned(), hz = def.haze ? [...def.haze, d.life.street ? d.life.street() : 0.001] : NO4, dens = def.density, glow = (def.glow || 1.05) - 0.35 * L.day, m = d.mat;
      gl.bindVertexArray(empty); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, W2, H2); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); bind(0, d.skyT); gl.useProgram(P.copy.p); i1(P.copy, 'uSky', 0); f2(P.copy, 'uLean', [pan.roll, V.w / V.h]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      const lamps = (d.life.lamps ? d.life.lamps() : []).concat(main ? o.lamps || [] : []).slice(0, 4), LP = new Float32Array(16), LC = new Float32Array(12); lamps.forEach((l, i) => { LP.set([l.x, l.y, l.z, l.r], i * 4); LC.set(l.c.map((x) => x * (l.a == null ? 1 : l.a)), i * 3); });
      const setup = () => { gl.useProgram(m.p); i1(m, 'uSky', 0); f2(m, 'uRes', [W2, H2]); f2(m, 'uView', view); f2(m, 'uCam', cv); f4(m, 'uPan', pv); f1(m, 'uUnit', V.unit); f1(m, 'uT', T % 5000); f3(m, 'uSun', L.sun); f3(m, 'uSunD', def.sunD || [0.525, 0.723, 0.443]); f3(m, 'uAcc', acc); f3(m, 'uMid', L.mid); f3(m, 'uTop', L.top); f3(m, 'uLow', L.low); f4(m, 'uHz', hz); f1(m, 'uWater', def.water || 0); f1(m, 'uAmb', def.amb || 1); f4(m, 'uEye', E ? [E.x, E.y, E.z, E.solid * E.alpha] : [0, 0, -99, 0]); f3(m, 'uEyeC', acc); gl.uniform4fv(m.u.uLampP, LP); gl.uniform3fv(m.u.uLampC, LC); if (def.soft) { f3(m, 'uGa', def.soft.a); f3(m, 'uGb', def.soft.b); f3(m, 'uGl', def.soft.l); } };
      // paintings: the ones behind him first, then him, then the ones he is behind
      const paintings = (from, to) => { if (!d.sprites.length) return; const g = P.spr; gl.useProgram(g.p); gl.bindVertexArray(empty); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); f2(g, 'uView', view); f2(g, 'uCam', cv); f4(g, 'uPan', pv); f1(g, 'uUnit', V.unit); f2(g, 'uRes', [W2, H2]); i1(g, 'uSky', 0); i1(g, 'uPic', 3); i1(g, 'uLit', 1); f1(g, 'uT', T % 5000); f4(g, 'uEye', E ? [E.x, E.y, E.z, E.solid * E.alpha] : [0, 0, -99, 0]); f3(g, 'uEyeC', acc); f3(g, 'uLow', L.low); f3(g, 'uMid', L.mid); f3(g, 'uTop', L.top); f4(g, 'uHz', hz);
        if (!d.order) d.order = d.sprites.slice().sort((a, b) => b.z - a.z); for (const s of d.order) { if (s.z > from || s.z <= to || s.a < 0.01 || (s.extra && Q.dots < 0.7)) continue; const A = d.arts.get(s.art); if (!A || !A.a) continue; const zc = (D + s.z - pan.z) / D; if (zc < 0.12 || Math.abs(cv[0] + (s.x - pan.x - cv[0]) / zc) - s.w / 2 / zc > V.w / 2 / V.unit + 0.4) continue; bind(3, A.a); bind(1, A.b); f4(g, 'uPos', [s.x, s.y, s.z, s.w]); f1(g, 'uTall', s.w / A.asp * (s.tall || 1)); f1(g, 'uFlip', s.flip ? 1 : 0); f4(g, 'uWave', s.wave); f3(g, 'uTint', s.tint); f3(g, 'uLitC', s.lit); f1(g, 'uDensity', s.density == null ? dens : s.density); f1(g, 'uOwn', s.own); f1(g, 'uReach', s.reach); f1(g, 'uBias', s.bias); f1(g, 'uFade', s.a * (pan.z > 0.3 ? clamp((s.z - pan.z + 1.2) / 3.6) : 1)); f1(g, 'uCut', 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (s.solid && s.z - pan.z > 2) { f1(g, 'uCut', 0.55); gl.colorMask(false, false, false, false); gl.depthMask(true); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.colorMask(true, true, true, true); gl.depthMask(false); } }
        bind(0, d.skyT); gl.depthMask(true); };
      const one = (g, q) => { if (!g) return; gl.bindVertexArray(g.a); f4(m, 'uPos', [q.x, q.y, q.z, q.r == null ? 1 : q.r]); f3(m, 'uScl', q.s || UNIT); f1(m, 'uRot', q.rot || 0); f1(m, 'uBank', q.bank || 0); f1(m, 'uPitch', q.pitch || 0); f1(m, 'uKind', q.kind || 0); f1(m, 'uPh', q.ph || 0); f1(m, 'uFlap', q.flap == null ? 1 : q.flap); f1(m, 'uFade', q.fade == null ? 1 : q.fade); f1(m, 'uGlow', q.glow == null ? glow : q.glow); f1(m, 'uShade', q.shade == null ? 1 : q.shade); f1(m, 'uSoft', q.soft || 0); f1(m, 'uDensity', q.density == null ? dens : q.density); gl.drawArrays(gl.TRIANGLES, 0, g.n); };
      setup();
      for (const s of d.near || (d.near = Object.values(d.spots).sort((a, b) => (a.sort || a.z) - (b.sort || b.z)))) { if (s.hide || (s.extra && Q.dots < 0.7)) continue; one(d.meshes.get(s.mesh), { x: s.x, y: bob(s), z: s.z, r: s.r, s: s.s, rot: s.rot + (s.sp ? Math.sin(T * 0.05 + s.ph) * 0.12 : 0) + (s.spin || 0) * T, bank: s.bank, pitch: s.pitch, kind: s.kind, ph: s.ph, flap: s.flap, glow: s.glow, shade: s.shade, density: s.density, soft: s.soft == null ? (def.soft ? (s.id === 'land' ? 2 : 1) : 0) : s.soft }); }
      const pen = { mesh: (name, q) => one(d.meshes.get(name), q), dot: (x, y, z, s, c, a, shape = 0) => push(dots, x, y, z, s, c[0], c[1], c[2], a + shape * 10), wire: (a, b, w, c, al, a1) => wire(wires, a, b, w, c, al, a1), card: (q) => list.push(q), light: L, accent: acc, q: Q.dots, main, eye: E, edge: edgeFade };
      const list = []; dots.n = 0; wires.n = 0;
      if (d.life.draw) d.life.draw(pen);
      const soft = []; if (main) for (const p of props) { if (p.a <= 0.01) continue; const g = p.pic ? null : sharedMesh(p.mesh), q = { x: p.x, y: p.y, z: p.z, r: p.r, s: p.s, rot: p.rot, bank: p.roll, pitch: p.pitch, kind: p.kind || 0, ph: p.ph || 0, flap: p.flap, fade: p.a, glow: p.glow == null ? 1 : p.glow, shade: p.shade, density: dens, soft: def.soft && p.mesh === 'snowball' ? 5 : 0 }; if (p.pic) list.push(Object.assign({ own: true, turn: p.rot, roll: p.roll, w: p.r }, p.pic, { x: p.x, y: p.y, z: p.z, a: p.a * (p.pic.a == null ? 1 : p.pic.a) })); else if (p.kind === 6 || p.kind === 1 || p.a < 0.99) soft.push([g, q]); else one(g, q); }
      if (main) { drawMarks(dens, W2, H2); bind(0, d.skyT); }
      if (main && gate.r > 0.02 && hole) { const g = P.gate; gl.useProgram(g.p); gl.bindVertexArray(empty); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); bind(3, hole.t); i1(g, 'uPic', 3); f2(g, 'uRes', [W2, H2]); f2(g, 'uView', view); f2(g, 'uCam', cv); f4(g, 'uPan', pv); f1(g, 'uUnit', V.unit); f4(g, 'uPos', [gate.x, gate.y, gate.z, gate.r]); f3(g, 'uAcc', acc); f3(g, 'uSun', L.sun); f1(g, 'uT', T % 100); f1(g, 'uOpen', gate.open); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); bind(0, d.skyT); }
      const cutZ = E && E.alpha > 0.002 ? E.z : -99; paintings(1e9, cutZ);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (main) topped = E && E.alpha > 0.002 && E.lock > 0.999 ? lamps : null; if (E && E.alpha > 0.002 && !(main && topped)) eye(E, d, acc, false, W2, H2, lamps);
      paintings(cutZ, -99); gl.depthMask(false); setup(); bind(0, d.skyT);
      if (d.life.glassy) d.life.glassy(pen); for (const [g, q] of soft) one(g, q);
      if (main) for (const q of cards) list.push(q);
      if (list.length) { const c = P.card; gl.useProgram(c.p); gl.bindVertexArray(empty); f2(c, 'uView', view); f2(c, 'uCam', cv); f4(c, 'uPan', pv); f1(c, 'uUnit', V.unit); f2(c, 'uRes', [W2, H2]); i1(c, 'uSky', 0); i1(c, 'uPic', 3); f1(c, 'uT', T % 100); f1(c, 'uDensity', dens);
        if (slate.dirty) { slate.dirty = false; bind(3, slate.t); upload(slate.t, slate.c); }
        for (const q of list.sort((a, b) => b.z - a.z)) { const t = q.own ? slate.t : d.pic; if (!t) continue; bind(3, t); f4(c, 'uPos', [q.x, q.y, q.z, q.w]); f3(c, 'uTurn', [q.turn || 0, q.tall || 1, q.roll || 0]); f4(c, 'uRect', q.rect || [0, 0, 1, 1]); const k = q.tint || [1, 1, 1]; f4(c, 'uTint', [k[0], k[1], k[2], q.a == null ? 1 : q.a]); f1(c, 'uMode', q.mode || 0); f1(c, 'uSeed', q.seed || 0.3); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } bind(0, d.skyT); }
      if (d.life.specks) d.life.specks(pen);
      if (main) { for (const s of sparks) { const a = 1 - s.age / s.life; push(dots, s.x, s.y, s.z, s.s * (s.grow ? 1 + s.age / s.life * s.grow : 0.4 + 0.6 * a), s.c[0], s.c[1], s.c[2], s.a * a * (s.k ? 1 : a) + (s.k || 0) * 10); } for (const q of strings) wire(wires, q.a, q.b, q.w, q.c, q.o); if (o.specks) o.specks(pen); }
      if (dots.n) { const pt = P.pt; gl.useProgram(pt.p); f2(pt, 'uView', view); f2(pt, 'uCam', cv); f4(pt, 'uPan', pv); f1(pt, 'uUnit', V.unit); f1(pt, 'uDpr', V.dpr * Q.scale * W2 / rw); flush(dots, gl.POINTS); }
      if (wires.n) { gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.line.p); f2(P.line, 'uView', view); flush(wires, gl.TRIANGLES); }
      gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    }
    const edgeFade = (y) => clamp((1 - Math.abs(y)) * 6);
    /** Toys are the same in every dimension, so their shapes are kept between them (they are tiny). */
    const sharedMesh = (name) => { let g = shared.get(name); if (!g) { const f = root.EyesGlassProps && root.EyesGlassProps.shapes[name]; if (!f) return here.meshes.get(name) || null; g = mesh(f(SHAPES)); shared.set(name, g); if (shared.size > 28) { const k = shared.keys().next().value, x = shared.get(k); shared.delete(k); drop('arrays', x.a); drop('buffers', x.b); } } return g; };

    /** Time passes: the place, the marks on the glass, everything in the air. */
    function advance(dt, still) {
      panStep(dt, still); const k = 1 - Math.exp(-dt * 5); cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; if (still) { cam.x = cam.tx; cam.y = cam.ty; }
      if (!still) { here.life.tick(dt); if (next && hole) next.life.tick(dt); }
      for (let i = ripples.length - 1; i >= 0; i--) { ripples[i].age += dt / ripples[i].dur; if (ripples[i].age >= 1) ripples.splice(i, 1); }
      for (let i = cracks.length - 1; i >= 0; i--) { cracks[i].age += dt * (cracks[i].fast || 1); if (cracks[i].age >= cracks[i].life) cracks.splice(i, 1); }
      for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i]; s.age += dt; if (s.age >= s.life) { sparks.splice(i, 1); continue; } s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vy -= s.g * dt; const q = Math.exp(-dt * s.drag); s.vx *= q; s.vy *= q; s.vz *= q; }
      for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; if (!m.keep && !still) { m.age += dt; if (m.age > m.life) marks.splice(i, 1); } }
      pane.tick(dt);
    }
    // ---- one frame. o.eye: the Eye out here (null while he is at home and the launcher draws him)
    function render(o) {
      const dt = clamp(o.dt, 0, 0.1), acc = o.accent; T += dt * (o.still ? 0 : 1);
      const E = o.eye; W.eyeAt = E || null; advance(dt, o.still);
      if (E && gl.isContextLost() === false) { bind(2, eyeTex); upload(eyeTex, eyeCanvas); }
      here.light = o.light(here.def); skyPass(here, o);
      if (next && hole && gate.r > 0.02) { next.light = o.light(next.def); skyPass(next, o); gl.bindFramebuffer(gl.FRAMEBUFFER, holeF); world(next, o, hole.w, hole.h, false); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms > 1 ? msF : sceneF); world(here, o, rw, rh, true);
      if (ms > 1) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msF); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, sceneF); gl.blitFramebuffer(0, 0, rw, rh, 0, 0, rw, rh, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); }
      else gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.DEPTH_ATTACHMENT]);
      bind(0, sceneT); const fog = pane.live; if (fog !== mip) { mip = fog; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fog ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); } if (fog) gl.generateMipmap(gl.TEXTURE_2D);
      bind(1, paneTex); const map = pane.pixels(); if (map) gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, paneW, paneH, gl.RGBA, gl.UNSIGNED_BYTE, map);
      // the glass
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); gl.bindVertexArray(empty);
      const g = P.glass, view = [V.w, V.h]; gl.useProgram(g.p); i1(g, 'uScene', 0); i1(g, 'uMap', 1); f2(g, 'uView', view); f2(g, 'uMapPx', [paneW, paneH]); f3(g, 'uAcc', acc); f3(g, 'uSun', here.light.sun); f1(g, 'uT', T % 100); f1(g, 'uFogOn', fog ? 1 : 0); f2(g, 'uPar', [cam.x, cam.y]); f1(g, 'uDrops', o.drops || 0); f4(g, 'uWarp', o.gentle ? NO4 : here.def.warp || NO4);
      const rip = new Float32Array(24); ripples.slice(-6).forEach((r, i) => rip.set([r.x, r.y, r.age, r.amp], i * 4)); gl.uniform4fv(g.u.uRip, rip);
      f4(g, 'uPush', E && E.cut > 0 ? [E.sx, E.sy, E.rx, Math.min(1, E.cut * 1.4)] : [0, 0, 1, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      if (topped && E) { gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); eye(E, here, acc, false, canvas.width, canvas.height, topped); }     // 8.5: at home he is drawn last and at the screen's own sharpness, however plain the scenery has to be
      if (E && E.ghost > 0.01) { gl.blendFunc(gl.ONE, gl.ONE); eye(E, here, acc, true, rw, rh, []); }
      lines.n = 0; for (const c of cracks) crackLines(c, acc); for (const b of beams) line(b.x0, b.y0, b.x1, b.y1, b.w, b.c || acc, b.a);
      if (lines.n) { gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(P.line.p); f2(P.line, 'uView', view); flush(lines, gl.TRIANGLES); }
      gl.disable(gl.BLEND); beams.length = 0; cards.length = 0; strings.length = 0;
    }
    /** What the lamps, neon and fire of a place add to him, and from which side. */
    function keyOn(E, lamps) { let kc = [0, 0, 0], kx = 0, ky = 0; for (const l of lamps) { const x = l.x - E.x, y = l.y - E.y, z = l.z - E.z, q = Math.hypot(x, y, z) || 1, a = (l.a == null ? 1 : l.a) / (1 + Math.pow(q / l.r, 2) * 1.6); kc = kc.map((v, i) => v + l.c[i] * a); kx += x / q * a; ky -= y / q * a; } const kn = Math.hypot(kx, ky) || 1; return { kc, kx, ky, kn }; }
    function eye(E, d, acc, ghost, W2, H2, lamps) {
      const e = P.eye, L = d.light; gl.useProgram(e.p); gl.bindVertexArray(empty); bind(0, d.skyT); bind(2, eyeTex);
      const { kc, kx, ky, kn } = keyOn(E, lamps);
      i1(e, 'uTex', 2); i1(e, 'uSky', 0); f2(e, 'uRes', [W2, H2]); f2(e, 'uView', [V.w, V.h]); f2(e, 'uAt', ghost ? [E.sx + E.gx, E.sy + E.gy] : [E.sx, E.sy]); f2(e, 'uRad', ghost ? [-E.rx * 1.06, E.ry * 1.06] : [E.rx, E.ry]); f1(e, 'uZ', E.z - 0.55 - pan.z * (1 - (E.lock || 0))); f1(e, 'uReach', E.far > 0.01 ? 4.5 : 2.42);
      f4(e, 'uM', E.m); gl.uniformMatrix3fv(e.u.uR, false, E.R); f3(e, 'uBase', E.base); f3(e, 'uSun', L.sun); f3(e, 'uAcc', acc); f3(e, 'uMid', L.mid); f1(e, 'uSolid', E.solid); f1(e, 'uCut', E.cut); f1(e, 'uHalo', ghost ? 0 : E.halo); f1(e, 'uFog', clamp(1 - Math.exp(-Math.max(E.z - pan.z - 3, 0) * d.def.density * 0.76)) * E.solid); f1(e, 'uFar', ghost ? 0 : E.far); f1(e, 'uGhost', ghost ? 1 : 0); f1(e, 'uAlpha', ghost ? E.ghost : E.alpha); f1(e, 'uT', T % 100); f1(e, 'uSide', E.side || 0);
      f3(e, 'uKeyC', kc.map((v) => v * E.solid)); f2(e, 'uKeyD', [kx / kn, ky / kn]); f4(e, 'uFx', E.fx || NO4); f4(e, 'uIris', E.iris || [0, 0, 0.5, 0]); f3(e, 'uFxC', E.fxc || acc); f1(e, 'uWater', (d.def.water || 0) * E.solid); f1(e, 'uPass', 0); gl.depthMask(false); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (!ghost && E.alpha > 0.5) { f1(e, 'uPass', 1); gl.colorMask(false, false, false, false); gl.depthMask(true); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.colorMask(true, true, true, true); }      // his body hides what is behind it; his glow does not
      gl.depthMask(true);
    }
    function line(x0, y0, x1, y1, w, c, a, a1 = a) { const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w, ny = (x1 - x0) / l * w; for (const q of [[x0 + nx, y0 + ny, 1, a], [x0 - nx, y0 - ny, -1, a], [x1 - nx, y1 - ny, -1, a1], [x0 + nx, y0 + ny, 1, a], [x1 - nx, y1 - ny, -1, a1], [x1 + nx, y1 + ny, 1, a1]]) push(lines, q[0], q[1], q[2], 0, c[0], c[1], c[2], q[3]); }
    function crackLines(c, acc) {
      const out = ease(c.age / 0.16) * c.max, back = clamp((c.age - 1.5) / 2.7), lim = c.max * (1 - ease(back)), hot = 0.72 + 0.9 * Math.exp(-c.age * 5), col = mix3(acc, [0.85, 1, 1], 0.45);
      for (const s of c.segs) { const top = Math.min(out, lim); if (s[4] >= top) continue; const k = clamp((top - s[4]) / (s[5] - s[4])), x = mix(s[0], s[2], k), y = mix(s[1], s[3], k), a = hot * (0.45 + 0.55 * s[6]); line(s[0], s[1], x, y, 5.5 * s[6] + 2.2, col, a); if (k < 1 && back > 0) line(x - 2, y, x + 2, y, 7, [1, 0.95, 0.8], 0.9); }
    }
    function burst(p, n, o = {}) { for (let i = 0; i < n && sparks.length < 220; i++) { const a = rnd() * TAU, b = rnd() * 2 - 1, v = (o.v == null ? 2 : o.v) * (0.4 + rnd() * 0.8), q = Math.sqrt(1 - b * b); sparks.push({ x: p.x + (o.r || 0) * Math.cos(a), y: p.y + (o.r || 0) * Math.sin(a) * (o.flat ? 0.1 : 1), z: p.z, vx: Math.cos(a) * q * v + (o.dx || 0), vy: (o.flat ? Math.abs(b) * 0.4 : Math.sin(a) * q) * v + (o.up || 0), vz: (o.flat ? Math.sin(a) : b) * v * 0.6 + (o.dz || 0), g: o.g || 0, drag: o.drag || 1.6, age: 0, life: (o.life || 0.9) * (0.6 + rnd() * 0.7), s: (o.s || 0.09) * (0.6 + rnd() * 0.8), a: o.a || 0.9, c: o.c || [1, 1, 1], k: o.k || 0, grow: o.grow || 0 }); } }
    function dispose(lose) { try { for (const k in own) { for (const x of own[k]) gl[KILL[k]](x); own[k].clear(); } eyeCanvas.width = eyeCanvas.height = 1; if (slate.c) slate.c.width = slate.c.height = 1; if (lose) { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } } catch (e) {} here = next = null; }
    const W = {
      D, HOME_Z, SPAN, TEX, V, cam, pan, film, pane, ripples, sparks, props, cards, strings, cracks, gate, slate, eyeCanvas, eyeCtx, gl, at, px, screen, stand, floor, ground, half, tall, bob, resize, advance, render, burst, readyNow, dispose, prepare, prepared, openHole, swap, cancel,
      get spots() { return here.spots; }, get dim() { return here.life; }, get def() { return here.def; }, get id() { return here ? here.id : ''; }, get heading() { return next ? next.id : ''; }, get light() { return here.light; }, key(E, more) { const k = keyOn(E, (here.life.lamps ? here.life.lamps() : []).concat(more || []).slice(0, 4)); return { c: k.kc, d: [k.kx / k.kn, k.ky / k.kn] }; },
      begin(def) { here = load(def); return here; }, track, marks, settle() { marks.length = 0; ends.clear(); if (here.life.settle) here.life.settle(track); },
      ripple(x, y, amp = 1, dur = 1.5) { ripples.push({ x, y, age: 0, amp, dur }); if (ripples.length > 6) ripples.shift(); },
      crack(x, y, size) { if (cracks.length > 1) cracks.shift(); const c = crack(x, y, size, rnd); cracks.push(c); return c; }, beam(x0, y0, x1, y1, a, w = 5, c) { beams.push({ x0, y0, x1, y1, a, w, c }); },
      string(a, b, w, c, o = 1) { strings.push({ a, b, w, c, o }); },
      busy: () => ripples.length > 0 || cracks.length > 0 || sparks.length > 0 || pane.live || props.some((p) => p.awake) || !!next || !!(here.life.quick && here.life.quick()),
      get time() { return T; }, get sprites() { return here.sprites; }, triOf: (n) => Math.round((here.meshes.get(n) || { n: 0 }).n / 3), seed(f) { rnd = f; }, tris: () => Object.values(here.spots).reduce((n, s) => n + ((here.meshes.get(s.mesh) || { n: 0 }).n) / 3, 0), held: () => Object.fromEntries(Object.entries(own).map(([k, v]) => [k, v.size]))
    };
    return W;
  }
  root.EyesGlassWorld = { create: createWorld, light, day, createPane, rng, clamp, mix, ease, SHAPES, HEAD, EYE_F };
})(typeof window === 'undefined' ? globalThis : window);
