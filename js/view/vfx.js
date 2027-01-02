// エフェクト: アニメの作画のように「はっきりした形と 3 段の色」で描く。
// 明るい空の前でも色が飛ばないよう、光を足し込まず、上から塗り重ねる（濃い縁 → 本体の色 → 白い芯）
import * as THREE from 'three';
import {noiseTex} from '../../ra/hikari.js';
import {Smoke} from './smoke.js';
import {iceGeo, iceMat} from '../../ra/ice.js';
const rnd = (a, b) => a + Math.random() * (b - a), V3 = THREE.Vector3;
// 芯・本体・濃い縁
export const PAL = {
  catch: ['#fff4ff', '#dd6cff', '#8f2fe6'], whirl: ['#fff6d2', '#ffa81e', '#d8620a'],
  blade: ['#fffbe2', '#ffc62e', '#ea6a12'], doom: ['#ffc2b4', '#ff3524', '#8e0a18'], sky: ['#ffffff', '#8fd0ff', '#3d7df0'],
  volt: ['#fffff0', '#ffe25a', '#e09a18'], sword: ['#fffdf2', '#ffd27a', '#e07a3c'], staff: ['#fbfff0', '#b4ec9a', '#3fae86'], fire: ['#fff4c2', '#ff9a2e', '#c4281c'], ice: ['#ffffff', '#b6e8ff', '#6db4ec'],
  grav: ['#f7e6ff', '#a566ff', '#34157c'], light: ['#fffef0', '#ffe07a', '#c98a1e'], guard: ['#ffffff', '#9fd4ff', '#3f68d8'], parry: ['#ffffff', '#cfe6ff', '#8fb6f2'], flare: ['#ffffff', '#ffe9a0', '#ffb43a'], soot: ['#ffb03a', '#8a3c1a', '#3b1a15'], ash: ['#9a5a3a', '#5a3226', '#2f1b1a'], zap: ['#fffff0', '#ffdb1f', '#2f8df0'], frost: ['#ffffff', '#8fd6ff', '#3f86df'], wind: ['#f4fff2', '#7fe6a8', '#1f9468'], stone: ['#fff6ea', '#b9a7a2', '#8d7f86'], smoke: ['#ffffff', '#f3f1f6', '#c9c3d3'], dust: ['#fffaf8', '#ece2ea', '#c3b6cc'],
};
const col = c => new THREE.Color(c).convertLinearToSRGB();   // 指定した色がそのまま画面に出るように
const QUAD = new THREE.PlaneGeometry(2, 2), FLOOR = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const HEAD = `varying vec2 u;varying vec2 p;uniform float k,sd,t;uniform vec3 c0,c1,c2;uniform sampler2D N;
float h1(float x){return fract(sin(x*91.7+sd*13.1)*43758.5);}
float nz(vec2 q){return texture2D(N,q).r*.6+texture2D(N,q*2.3+.37).a*.4;}
float nl(vec2 q){return texture2D(N,q).r;}
float cut(float d){float w=fwidth(d)*1.2+1e-4;return smoothstep(-w,w,d);}   // 正の所を塗る、輪郭のはっきりした塗り
void put(vec3 c,float a){if(a<.004)discard;gl_FragColor=vec4(c*a,a);}
void lit(vec3 c,float a,float o){a=min(a,1.);if(a<.003)discard;gl_FragColor=vec4(c*a,a*o);}   // o: 1 = 塗り重ね、0 = 光を足す
float sq(float x){return x*x;}
`;
const MATS = {};
function mat(name, frag, pal, extra = {}) {
  const base = MATS[name] || (MATS[name] = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 u;varying vec2 p;void main(){u=uv;p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: HEAD + frag}));
  const m = base.clone(), [a, b, c] = PAL[pal] || PAL.sword;
  m.uniforms = {k: {value: 0}, t: {value: 0}, sd: {value: rnd(0, 50)}, c0: {value: col(a)}, c1: {value: col(b)}, c2: {value: col(c)}, N: {value: noiseTex()}};
  for (const q in extra) m.uniforms[q] = {value: extra[q]}; return m;
}
const F = {
  // 当たった瞬間の星形: とげの長さは不ぞろいで、飛ばす向き（+x）へ長い。中心から穴があいて消える
  star: `void main(){float r=length(p),e=1.-pow(1.-min(1.,k*4.5),3.),A=0.,B=0.;for(int i=0;i<13;i++){float f=float(i),big=i<4?1.:0.;float an=i==0?0.:i==1?3.14159+(h1(1.)-.5)*.3:h1(f+2.)*6.28318,l=(i==0?1.:i==1?.66:i<4?.5+.25*h1(f+5.):.35+.6*h1(f+5.))*e;float c=cos(an),n=sin(an),x=c*p.x+n*p.y,y=abs(c*p.y-n*p.x);if(x<0.)continue;float q=x/l;if(q>1.)continue;float w=(big>.5?.085:.026)*(1.-q)*(1.-.6*k)+.001,v=clamp((w-y)/w,0.,1.)*smoothstep(k*1.25-.35,k*1.25,q+.12);if(big>.5)A=max(A,v);else B=max(B,v);}
    float core=exp(-r*r*(70.+260.*k))*(1.-k*.6),halo=exp(-r*5.)*.32*sq(1.-k)*(1.-smoothstep(.7,1.,r));float hot=clamp(max(smoothstep(.25,.8,A),B*.8)+core*1.4,0.,1.);vec3 c=mix(mix(c2,c1,smoothstep(0.,.35,max(A,B)+core)),c0,hot);lit(c,max(max(smoothstep(0.,.22,A),B),max(core,halo)),.45+.5*smoothstep(0.,.4,A));}`,
  // ジャストガード: 体の後ろの白い光
  bloom: `void main(){float r=length(p),e=1.-pow(1.-min(1.,k*5.),2.),R=.35+.6*e,d=r/R;float a=(1.-smoothstep(.35,1.,d))*(1.-k*k);lit(mix(c1,c0,smoothstep(1.,.45,d)),a*.95,.8);}`,
  // ほどけて散る盾: 太さの変わる弧が 4 枚、回りながら外へ
  peel: `void main(){float r=length(p),a=atan(p.y,p.x),e=1.-pow(1.-k,2.4),o=0.,wh=0.;for(int i=0;i<4;i++){float f=float(i),an=f*1.62+h1(f)*.9+k*(1.2+h1(f+3.)),hw=.55+.35*h1(f+5.),d=abs(mod(a-an+9.42478,6.28318)-3.14159)/hw;if(d>1.)continue;float R=.44+.14*h1(f+7.)+.34*e,w=(.15-.09*k)*(1.-d*d);float v=clamp((w-abs(r-R))/max(w,.01),0.,1.);o=max(o,v);wh=max(wh,smoothstep(.2,.7,(r-R)/w*.5+.5)*v);}lit(mix(c1,c0,wh),smoothstep(0.,.3,o)*(1.-k)*.95,.7);}`,
  // 四方へ飛ぶ光の刃: 根もとから順に離れて、外へ抜けていく。長さ・太さ・向きは不ぞろい
  blades: `void main(){float o=0.,wh=0.,hz=0.,e=1.-pow(1.-min(1.,k*3.),3.);for(int i=0;i<15;i++){float f=float(i),big=h1(f+21.)>.55?1.:0.,an=(f+.9*h1(f+2.))/15.*6.28318,c=cos(an),s=sin(an),x=c*p.x+s*p.y,y=abs(c*p.y-s*p.x),l=.42+.58*h1(f+5.),r1=l*e,r0=r1*(.10+.90*smoothstep(.12,1.,k+.15*h1(f+9.)));if(x<r0||x>r1)continue;float q=(x-r0)/max(.001,r1-r0),w=(big>.5?.026:.012)*pow(q,.25)*(1.-q)*1.9*(1.-.5*k)+.0008,v=clamp((w-y)/w,0.,1.);o=max(o,v);wh=max(wh,smoothstep(.25,.7,v)*(1.-.25*q));hz=max(hz,exp(-y/w*.9)*.35*(1.-q));}float a=max(smoothstep(0.,.3,o),hz);lit(mix(mix(c2,c1,smoothstep(0.,.35,o+hz*.6)),c0,wh),a*(1.-smoothstep(.75,1.,k)),.6);}`,
  // 当たった所の、白いとげの星。中はまっ白、ふちだけ水色。縮みながら消える
  thorn: `void main(){float r=length(p),a=atan(p.y,p.x),e=(1.-pow(1.-min(1.,k*7.),3.))*(1.-.62*smoothstep(.15,1.,k)),R=0.;for(int i=0;i<11;i++){float f=float(i),an=i==0?0.:(f+.55*(h1(f+4.)-.5))/11.*6.28318,l=i==0?1.:.50+.42*h1(f+8.),d=abs(mod(a-an+9.42478,6.28318)-3.14159);R=max(R,l*pow(max(0.,1.-d/.46),1.45));}R=max(R,.34)*e;float d=R-r,b=cut(d),in0=smoothstep(.0,.07,d),g=exp(-max(0.,-d)*9.)*.55*(1.-smoothstep(.8,1.,r));lit(mix(c1,c0,in0),max(b,g)*(1.-smoothstep(.8,1.,k)),.75);}`,
  // 衝撃の輪: 飛ばす向きに直角。太さが場所で変わり、ちぎれながら広がる
  ring: `void main(){float a=atan(p.y,p.x),r=length(p),e=1.-pow(1.-k,3.4),R=.22+.70*e,m=nl(vec2(cos(a)*.16+sd,sin(a)*.16+sd)),f=nl(vec2(a*1.6+sd,r*.35-k*.4));float w=.010+.03*(1.-e);
    float l1=exp(-sq((r-R)/w)),l2=exp(-sq((r-R*.86)/(w*.45)))*.55*smoothstep(.35,.6,m),band=smoothstep(R*.55,R,r)*step(r,R)*smoothstep(.42,.8,f)*.55*(1.-e*.5);float br=smoothstep(k*1.15-.3,k*1.15,m+.12)*(1.-smoothstep(.93,1.,r));lit(mix(c1,c0,clamp(l1+l2,0.,1.)),(l1+l2+band)*br*(1.-k*k),.5);}`,
  // つかんだ瞬間の渦（原作）: 2 枚の扇が回り、白い縁から橙へ薄れる。外側は筋に裂けている
  whirl: `void main(){float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x)-t*62.,f=fract(a/3.14159),st=texture2D(N,vec2(r*2.2+sd,f*.10)).r,st2=texture2D(N,vec2(r*7.+sd,f*.16)).a;float tear=smoothstep(.30,.62,r)*(1.-f)*1.25,A=smoothstep(.10,.62,f+.06-tear*step(.40,st*.7+st2*.35))*smoothstep(1.,.965,r)*smoothstep(1.,.985,f+(st-.5)*.05);vec3 c=mix(c2,c1,smoothstep(.10,.62,f));c=mix(c,c0,smoothstep(.70,.93,f+(.5-r)*.10));float rim=exp(-sq((r-.955)/.018))*.8;lit(mix(c,c1,rim),max(A*.94,rim*.8)*(1.-smoothstep(.88,1.,k)*.4),.92);}`,
  // つかんだ瞬間の針: 外から手もとへ吸いこまれる、細い光
  needle: `void main(){float o=0.,wh=0.;float g=1.-k;for(int i=0;i<8;i++){float f=float(i),an=(f+.8*h1(f+2.))/8.*6.28318,c=cos(an),s=sin(an),x=c*p.x+s*p.y,y=abs(c*p.y-s*p.x),r1=(.62+.38*h1(f+5.))*(.25+.75*g),r0=r1*(.30+.25*h1(f+9.));if(x<r0||x>r1)continue;float q=(x-r0)/(r1-r0),w=.030*q*(1.-q)*(1.+q)*2.+.0015,v=clamp((w-y)/w,0.,1.);o=max(o,v);wh=max(wh,smoothstep(.55,.95,v));}if(o<=.01)discard;lit(mix(c1,c0,wh),smoothstep(0.,.35,o)*min(1.,k*8.),.6);}`,
  // 飛ばす向きへ走る線
  lines: `void main(){float a=atan(p.y,p.x),r=length(p),o=0.,wh=0.;for(int i=0;i<2;i++){float n=i==0?70.:150.,q=(a/6.28318+.5)*n,j=floor(q),w=abs(fract(q)-.5)*2.,h=h1(j+float(i)*57.),cone=smoothstep(-.1,.95,cos(a));if(h>.12+.6*cone)continue;float g=1.-pow(1.-k,2.6),r1=(.45+.55*h1(j+3.))*(.35+.65*g),r0=r1*smoothstep(0.,.95,k)*.98+.09,x=(r-r0)/max(.001,r1-r0);if(x<0.||x>1.)continue;
    float v=clamp(1.-w*1.15,0.,1.)*x*(1.-x)*4.*(i==0?1.:.7);o=max(o,v);wh=max(wh,smoothstep(.45,.9,v));}lit(mix(c1,c0,wh),o*(1.-k*.5),.55);}`,
  // 煙: もこもこの輪郭に、上は明るく下は影の 2 段塗り。内側からちぎれて消える
  puff: `float dn(vec2 q){float r=length(q);vec2 s=q*.16+sd;float n=texture2D(N,s*.8+vec2(0.,-k*.05)).r*.72+texture2D(N,s*1.9+.3).r*.24+texture2D(N,s*3.2).r*.06;return .96-r*1.10+(n-.51)*(1.05+.9*k)-k*.58;}
    void main(){float d=dn(p);if(d<=0.)discard;float L=dn(p)-dn(p+vec2(-.20,.26));vec3 c=mix(c2,c1,smoothstep(-.10,.10,L));c=mix(c,c0,smoothstep(.04,.26,L));lit(c,smoothstep(0.,.42,d)*(1.-smoothstep(.40,1.,k))*.80,1.);}`,
  // 地面から噴き上がる衝撃: とがった波が扇形に立つ（投げの叩きつけ・投げ上げ）
crown: `void main(){vec2 q=vec2(p.x*1.05,u.y);float r=length(q),a=atan(q.y,q.x),e=1.-pow(1.-min(1.,k*3.2),3.),o=0.;for(int i=0;i<13;i++){float f=float(i),an=.10+2.94*(f+.5+(h1(f)-.5)*.9)/13.,l=(.50+.50*h1(f+3.))*(.62+.38*abs(cos(an)))*e,da=abs(a-an)*r,t=r/max(.01,l);if(t>1.)continue;float w=(.050+.050*h1(f+8.))*pow(1.-t,.8)*(1.+1.6*t);o=max(o,(w-da)/max(.001,w));}
    float n=nl(q*.34+sd),bl=smoothstep(.30*e+.10*n,.0,r)*e;o=max(o,bl*1.4);float hole=smoothstep(k*1.35-.45,k*1.35-.15,r+(n-.5)*.35);o*=hole;if(o<=.02)discard;vec3 c=mix(c2,c1,smoothstep(.0,.40,o));c=mix(c,c0,smoothstep(.35,.85,o));lit(c,smoothstep(0.,.22,o)*(1.-smoothstep(.65,1.,k)),.85);}`,
  // 登場の光の柱: 白い芯と、たてに裂けた光のかけら。細くなりながら上へ流れて消える
  gleam: `void main(){float x=p.x,y=u.y,w=(1.-pow(k,1.5)*.55),n=nl(vec2(x*1.3+sd,y*.10-t*1.1)),n2=texture2D(N,vec2(x*4.1+sd,y*.16-t*1.9)).r,n3=texture2D(N,vec2(x*9.+sd,y*.22-t*2.6)).a;float edge=w*(.80-.34*y*y)+(n2-.5)*.75*(.35+y),d=(edge-abs(x))/.16;float body=smoothstep(0.,1.,d)*(1.-smoothstep(.30,.95,k+(.5-n)*.5));float sh=smoothstep(.60,.70,n3*.55+n2*.45+.10*(1.-k))*(1.-smoothstep(.55,1.,abs(x)))*(1.-smoothstep(.55,1.,k))*smoothstep(1.,.55,y);float top=1.-smoothstep(.62,1.,y+(n-.5)*.5);float A=max(body*top,sh*.8);vec3 c=mix(c1,c0,smoothstep(.15,.75,d*.5+n*.5));lit(c,A,.7);}`,
  // 撃墜の光: 青白い帯の中を、色のついた細い筋が何本も流れる
  pillar: `vec3 hue(float x){return clamp(abs(fract(x+vec3(0.,.667,.333))*6.-3.)-1.,0.,1.);}void main(){float w=1.-pow(k,1.6),y=p.y/max(.02,w),a=abs(y);if(a>1.)discard;float n=nl(vec2(p.x*.35-t*1.9+sd,p.y*.55)),n2=texture2D(N,vec2(p.x*.16-t*2.6,p.y*2.6+sd)).r;float core=smoothstep(.40,.06,a+(n-.5)*.55),st=smoothstep(.55,.63,n2)*(1.-core*.5),env=smoothstep(1.,.55,a+(n-.5)*.35);vec3 rb=mix(vec3(1.),hue(p.y*.9+n*.5+sd),.55),c=mix(c2,c1,smoothstep(1.,.35,a));c=mix(c,rb,st);c=mix(c,c0,core);lit(c,max(core*.95,max(env*.42,st*env*.95))*(1.-smoothstep(.7,1.,k)),.8);}`,
  spark: `void main(){float x=abs(p.x),w=(1.-x)*(p.x>0.?1.:.8),v=clamp((w-abs(p.y))/max(w,.01),0.,1.);lit(mix(c1,c0,smoothstep(.3,.8,v)),smoothstep(0.,.4,v),.5);}`,
  // 火の玉: 丸い頭と、後ろへちぎれる炎のしっぽ
  fire: `void main(){vec2 q=vec2(p.x*1.9,p.y);float x=.95-q.x;float s=nz(vec2(p.x*.42+t*1.15,p.y*.34+sd)),s2=nz(vec2(p.x*.8+t*1.9,p.y*.7-sd));q.y+=(s-.5)*.42*smoothstep(.4,2.2,x);
    float w=x<.0?-1.:x<.62?sqrt(max(0.,.385-(x-.62)*(x-.62))):.62*(1.-smoothstep(.62,2.85,x))+.02;float d=w-abs(q.y)-smoothstep(.7,2.7,x)*(s2*.62-.12);
    vec3 c=mix(c2,c1,smoothstep(.02,.20,d-.05*s));c=mix(c,c0,smoothstep(.16,.40,d-.12*s2));lit(c,smoothstep(0.,.10,d),.6);}`,
  // 斬撃の弧: するどい三日月が、振った向きに一気に走って、しっぽから消える
  slash: `void main(){float r=length(p),a=atan(p.y,p.x)/1.9;if(abs(a)>1.||r>1.)discard;float x=a*.5+.5,hd=1.-pow(1.-min(1.,k*2.8),2.4),tl=smoothstep(.22,1.,k)*.96;if(x>hd||x<tl)discard;float s=(x-tl)/max(.02,hd-tl),t0=1.-pow(abs(a),4.),w=.50*pow(s,.55)*t0+.01,q=(r-(.93-w))/w;
    float f1=nl(vec2(r*3.6+sd,x*.13-k*.10)),f2=texture2D(N,vec2(r*10.+sd,x*.22)).a,e=clamp(q,0.,1.);float fil=smoothstep(.30,.78,f1*.65+f2*.42+e*.28-k*.25),body=q>0.&&q<1.?pow(e,1.7)*(.18+.95*fil):0.;float ed=exp(-sq((r-.93)/.011))*t0,e2=exp(-sq((r-(.93-w*.42))/.005))*.6*smoothstep(.4,.6,f1),hz=exp(-max(0.,r-.93)*34.)*step(.93,r)*.5*t0;
    vec3 c=mix(c2,c1,smoothstep(.05,.65,e+fil*.15));c=mix(c,c0,clamp(ed+pow(e,7.)+e2*.6,0.,1.));lit(c,(body+ed+e2+hz)*pow(s,.7)*(1.-smoothstep(.55,1.,k)*.8),.55);}`,
  // 切り抜けた跡: 細長い一筋の閃光
  streak: `void main(){float x=p.x,e=1.-pow(1.-min(1.,k*5.),3.);if(x>e*2.-1.)discard;float t0=pow(max(0.,1.-x*x),.8),n=nl(vec2(x*.7+sd,p.y*.06+.3)),y=abs(p.y),w=.20*t0*(1.-.75*smoothstep(.2,1.,k))+.004;float er=smoothstep(k*1.5-.62,k*1.5-.38,n);float core=smoothstep(w,w*.35,y),halo=exp(-y/max(.02,.26*t0))*.62*(1.-smoothstep(.75,1.,y))*t0;vec3 c=mix(mix(c2,c1,smoothstep(.05,.45,halo)),c0,core);lit(c,(core+halo)*er*(1.-smoothstep(.7,1.,k)),.35+.4*core);}`,
  // 炎の当たり（原作のマリオの横スマッシュ）: 黒くこげた星の形に、穴があいて燃え落ちる。穴と端のふちが赤く光る
  blast: `void main(){float r=length(p),a=atan(p.y,p.x),e=1.-pow(1.-min(1.,k*5.),3.),R=0.;for(int i=0;i<12;i++){float f=float(i),an=(f+.7*(h1(f+4.)-.5))/12.*6.28318,l=.52+.46*h1(f+8.),d=abs(mod(a-an+9.42478,6.28318)-3.14159);R=max(R,l*pow(max(0.,1.-d/.50),1.25));}R=max(R,.34)*e;
    float n=nl(p*.42+sd)*.62+nl(p*1.05-sd)*.38,d=(R-r)/max(.05,R),eat=smoothstep(.05,1.,k)*.95+.22;float v=min(d*1.6,(n-eat*.62)*3.4);if(v<=0.)discard;float ed=1.-smoothstep(0.,.26,v);vec3 c=mix(mix(c2,c1,n*.9),c0,ed);lit(c,smoothstep(0.,.05,v)*(1.-smoothstep(.88,1.,k)),.97);}`,
  // 炎のかたまり: 外へ伸びる舌。中は白黄、外は赤。内側から空いて、ちぎれて消える
  flame: `void main(){float r=length(p),a=atan(p.y,p.x);vec2 o=vec2(cos(a),sin(a));float e=1.-pow(1.-min(1.,k*4.),2.5),n=nl(o*.30+vec2(sd,sd)-r*.20+k*.35)*.55+nl(o*.72+vec2(sd*1.7)-r*.45+k*.7)*.45,m=texture2D(N,p*.9+vec2(sd,-k*.9)).r;float d=(.30+.92*pow(n,1.3))*e-r+(m-.5)*.22-k*.10;float hole=smoothstep(k*1.25-.55,k*1.25-.30,r+(m-.5)*.5);d*=hole;if(d<=0.)discard;vec3 c=mix(c2,c1,smoothstep(.0,.15,d));c=mix(c,vec3(1.,.86,.30),smoothstep(.13,.27,d));c=mix(c,c0,smoothstep(.27,.44,d)*(1.-k*.7));lit(c,smoothstep(0.,.035,d)*(1.-smoothstep(.82,1.,k)),.82);}`,
  // 雷の当たり: かくかくと折れたとげの星。中は白、体は黄、ふちに水色の線。1/30 秒ごとに形が変わる
  zap: `float ray(float x,float y,float f,float st,float l){if(x<0.||x>l)return -1.;float q=x/l,z=q*(3.+2.*h1(f+st)),g=floor(z),u=fract(z),o0=(h1(g+f*7.+st*3.)-.5)*step(.5,g),o1=(h1(g+1.+f*7.+st*3.)-.5);float mid=mix(o0,o1,u)*.24*l*(.35+q),w=.088*pow(1.-q,.8)*(.7+.6*h1(f+3.))+.006;return w-abs(y-mid);}
    void main(){float st=floor(t*26.),e=1.-pow(1.-min(1.,k*6.),3.),d=-1.,r=length(p);for(int i=0;i<9;i++){float f=float(i),an=(f+1.1*(h1(f+st*1.3+2.)-.5))/9.*6.28318,c=cos(an),s=sin(an),l=(h1(f+5.+st)>.55?.95:.50+.25*h1(f+9.+st))*e;d=max(d,ray(c*p.x+s*p.y,c*p.y-s*p.x,f,st,l));}d=max(d,(.20*e*(1.-k)-r)*.9);if(d<-.020)discard;float hole=smoothstep(k*1.1-.70,k*1.1-.62,r);float body=cut(d),edge=cut(d+.018)*(1.-body);vec3 col=mix(c1,c0,smoothstep(.030,.060,d));lit(mix(c2,col,body),max(body,edge)*hole*(1.-smoothstep(.85,1.,k)),.95);}`,
  // 横へ走る稲妻: かくかくに折れた太い幹と、途中から分かれる枝。中は白、体は黄、ふちは青。1/20 秒ごとに形が打ち直される。長さ len・半分の高さ hw は m
  arc: `uniform float len,hw,sz;float seg(vec2 q,vec2 a,vec2 b,float w0,float w1){vec2 d=b-a,e=q-a;float h=clamp(dot(e,d)/dot(d,d),0.,1.);return mix(w0,w1,h)-length(e-d*h);}
    vec2 kn(float i,float s,float L,float am){float x=i*L+(h1(i*3.1+s+.5)-.5)*L*.55*step(.5,i);float q=clamp(x/len,0.,1.);return vec2(x,(h1(i*1.7+s)-.5)*2.*am*smoothstep(0.,.10,q)*(1.-.75*smoothstep(.75,1.,q)));}
    void main(){float st=floor(t*20.),L=.33*sz,x=u.x*len,d=-1.;vec2 q=vec2(x,p.y*hw);float tail=1.-smoothstep(.50,1.,k)*.75,on=min(1.,k*9.);if(x>len*on)discard;float c=floor(x/L);
      for(int j=-2;j<=2;j++){float i=c+float(j);if(i<0.||(i+1.)*L>len+L*.6)continue;float s=st*7.3+sd,qa=i*L/len,qb=(i+1.)*L/len,wa=(.100*(1.-.72*qa*qa)+.012)*sz*tail,wb=(.100*(1.-.72*qb*qb)+.012)*sz*tail;vec2 A=kn(i,s,L,.20*sz),B=kn(i+1.,s,L,.20*sz);d=max(d,seg(q,A,B,wa,wb));
        vec2 A2=kn(i,s+19.,L,.34*sz),B2=kn(i+1.,s+19.,L,.34*sz);d=max(d,seg(q,A2,B2,wa*.36,wb*.36));
        if(h1(i+s+3.)>.42&&i>0.){float g=(h1(i+s+5.)>.5?1.:-1.)*(.45+.55*h1(i+s+6.)),l=(.30+.45*h1(i+s+8.))*sz;vec2 C=A+vec2(cos(g),sin(g))*l*.55,D=C+vec2(cos(g*.35),sin(g*1.3))*l*.5;d=max(d,max(seg(q,A,C,wa*.55,wa*.32),seg(q,C,D,wa*.32,.002)));}}
      float ew=.026*sz;if(d<-ew)discard;float hole=smoothstep(k*1.75-1.0,k*1.75-.88,nl(vec2(x*.35+sd,st*.1))+.12),body=cut(d),edge=cut(d+ew)*(1.-body);vec3 cc=mix(c1,c0,smoothstep(.022*sz,.050*sz,d));lit(mix(c2,cc,body),max(body,edge)*hole,.95);}`,
  // 氷の当たり: 結晶のかけらが放射に突き出す。面ごとに明暗が分かれ、稜線が白く光る
  crystal: `void main(){float al=0.;vec3 C=vec3(0.);float e=1.-pow(1.-min(1.,k*6.),3.);for(int i=0;i<10;i++){float f=float(i),bg=step(.62,h1(f+15.)),an=(f+1.25*(h1(f+2.)-.5))/10.*6.28318,c=cos(an),s=sin(an),x=c*p.x+s*p.y,y=c*p.y-s*p.x,l=(bg>.5?.98:.34+.34*h1(f+5.))*e,r0=.02+.50*smoothstep(.30,1.,k+.3*h1(f+6.)),w=(bg>.5?.115:.055+.03*h1(f+8.))*(1.-.5*smoothstep(.5,1.,k));if(x<r0||x>l)continue;float q=(x-r0)/max(.001,l-r0),sh=.62,W=w*(q<sh?.55+.45*q/sh:(1.-q)/(1.-sh))*min(1.,(x-r0)*14.+.02),v=W-abs(y);if(v<=0.)continue;float fa=step(0.,y+.25*w*sin(q*9.+f)),rg=exp(-sq(y/(w*.13))),bd=1.-smoothstep(0.,w*.22,v);vec3 cc=mix(mix(c2,c1,.10+.55*q),mix(c1,c0,.15+.55*q),fa);cc=mix(cc,c0,clamp(rg*.95+bd*.55,0.,1.));C=cc;al=max(al,smoothstep(0.,w*.05,v));}
    if(al<.01)discard;lit(C,al*(1.-smoothstep(.75,1.,k)),.95);}`,
  // 風の当たり: 三日月が 3 枚、渦を巻いて開く
  swirl: `void main(){float r=length(p),a=atan(p.y,p.x),e=1.-pow(1.-k,2.4),o=0.,wh=0.;for(int i=0;i<5;i++){float f=float(i),an=f*1.2566+h1(f)*.5+e*3.4,hw=1.05+.5*h1(f+3.),d=mod(a-an+6.28318,6.28318)/hw;if(d>1.)continue;float R=(.34+.16*h1(f+5.)+.46*e)*(.72+.34*d),w=(.15-.07*k)*pow(1.-d,.8)*pow(smoothstep(0.,.42,d),.8)*1.25,q=(r-R)/max(w,.004);if(abs(q)>1.)continue;float v=1.-abs(q);o=max(o,v);wh=max(wh,smoothstep(.62,.95,q*.5+.5)*smoothstep(0.,.25,v));}if(o<=.01)discard;float n=texture2D(N,vec2(a*.4+sd,r*5.)).r;lit(mix(mix(c2,c1,smoothstep(.30,.62,n)),c0,wh),smoothstep(0.,.2,o)*(1.-smoothstep(.55,1.,k)),.75);}`,
  // 光の柱（原作のパルテナの上スマッシュ）: まっ白でなめらかな芯、金のにじみ、両わきに細い縦の光。上へ流れ、最後は細くなって消える
  column: `void main(){float y=u.y,x=p.x,op=min(1.,k*9.),nar=1.-.90*smoothstep(.45,1.,k),n=nl(vec2(x*.55+sd,y*.12-t*1.3)),fine=texture2D(N,vec2(x*3.2+sd,y*.05-t*.55)).r*.6+texture2D(N,vec2(x*7.5,y*.07-t*.9)).a*.4;float w=(.40+.10*exp(-y*7.)+.04*(n-.5))*nar*op,ax=abs(x),core=smoothstep(w,w*.55,ax),halo=exp(-max(0.,ax-w*.6)/(.17*nar+.02))*.72;
    float fil=smoothstep(.60,.70,fine)*smoothstep(1.,.35,ax)*(1.-core)*(.35+.65*smoothstep(.35,.65,nl(vec2(x*2.+sd,y*.4-t*1.8))));float fade=smoothstep(0.,.05,y)*(1.-smoothstep(.45,1.,y+(n-.5)*.35))*(1.-smoothstep(.72,1.,k));vec3 c=mix(mix(c2,c1,smoothstep(.10,.55,halo)),c0,clamp(core+fil*.8,0.,1.));lit(c,max(core*.93,max(halo,fil*.9))*fade,.55+.35*core);}`,
  // 斬った線: 画面を横切る長い光の帯。まん中が太く白く、ふちだけ色がつく。細くなりながら両側へ抜ける
  beam: `void main(){float x=p.x,e=1.-pow(1.-min(1.,k*6.),3.),y=abs(p.y);if(abs(x)>e)discard;float t0=pow(max(0.,1.-sq(x/e)),.55)*(.55+.45*smoothstep(-1.,.3,x)),w=.40*t0*pow(max(0.,1.-k),1.6)+.010*t0;float n=nl(vec2(x*.8+sd,p.y*.10));w*=.86+.28*n;float core=smoothstep(w,w*.72,y),fr=smoothstep(w*1.75+.02,w*.9,y)*(1.-core),hz=exp(-y/max(.03,w*2.2))*.30*(1.-smoothstep(.8,1.,y));
    float gap=smoothstep(k*1.5-.9,k*1.5-.5,1.-abs(x)*.6+n*.3);lit(mix(mix(c2,c1,.65),c0,core),(core+fr*.95+hz)*gap*(1.-smoothstep(.8,1.,k)),.5+.4*core);}`,
  // 飛ばす向きへ弾ける、角ばった破片の扇。ふちは濃く、中は明るい。根もとから抜けて散る
  shard: `void main(){float o=0.,wh=0.,e=1.-pow(1.-min(1.,k*4.5),3.);for(int i=0;i<13;i++){float f=float(i),big=h1(f+31.)>.5?1.:0.,an=(f-6.)/6.*.98+(h1(f+2.)-.5)*.22,c=cos(an),s=sin(an),x=c*p.x+s*p.y,y=c*p.y-s*p.x,l=(.50+.50*h1(f+5.))*(1.-.38*abs(an)),r1=l*e,r0=r1*(.06+1.02*smoothstep(.22,1.,k+.12*h1(f+7.)));if(x<r0||x>r1)continue;float q=(x-r0)/max(.001,r1-r0),kk=.28+.3*h1(f+13.),w=(big>.5?.115:.05)*(q<kk?q/kk:(1.-q)/(1.-kk))*(1.-.35*k);w*=1.+.35*step(.5,fract(q*3.+h1(f)*2.))*step(y,0.);float v=clamp((w-abs(y))/max(w,.004),0.,1.);o=max(o,v);wh=max(wh,smoothstep(.30,.62,v)*(1.-.55*q));}
    if(o<=.01)discard;lit(mix(mix(c2,c1,smoothstep(.05,.30,o)),c0,wh),smoothstep(0.,.14,o)*(1.-smoothstep(.85,1.,k)),.85);}`,
  // 衝撃の三日月: 飛ばす向きへふくらみながら離れていく、白い空気の波
  wave: `void main(){float r=length(p),a=atan(p.y,p.x),e=1.-pow(1.-k,2.6),R=.40+.52*e,hw=1.15-.25*k,t0=max(0.,1.-sq(a/hw)),w=(.26-.17*k)*pow(t0,.8),n=nl(vec2(a*.35+sd,r*1.6)),x=(R-r)/max(w,.005);if(x<0.||x>1.||t0<=0.)discard;float ed=smoothstep(0.,.10,x),al=ed*(1.-x)*(.55+.6*n)*smoothstep(k*1.3-.55,k*1.3-.15,n+t0*.4);lit(mix(c1,c0,ed*(1.-x*.5)),min(1.,al*1.3)*(1.-k*k),.75);}`,
  // 昇る気流: 足元から渦を巻いて伸びる帯
  gale: `void main(){float y=u.y,x=p.x/(.42+.58*y),ph=y*8.-t*24.;float o=0.,wh=0.;for(int i=0;i<6;i++){float f=float(i),q=f*1.047+h1(f)*.6,c=sin(ph*(1.+.1*h1(f+4.))+q),z=cos(ph*(1.+.1*h1(f+4.))+q),w=(.012+.030*h1(f+7.))*(.5+.5*abs(z));float d=abs(x-c*(.72+.22*h1(f+2.)));float v=exp(-sq(d/w))*(z>0.?1.:.3)*(.4+.6*smoothstep(.3,.6,nl(vec2(y*.5+f*.3,t*.4))));o=max(o,v);wh=max(wh,smoothstep(.55,1.,v));}
    o+=exp(-abs(p.x)*4.)*.16;o*=smoothstep(0.,.14,y)*(1.-smoothstep(.62,1.,y))*(1.-smoothstep(.6,1.,k));lit(mix(c1,c0,wh),o,.4);}`,
  // ためている火の玉: 芯が白く、ふちの炎がゆらぐ
  orb: `void main(){float r=length(p),a=atan(p.y,p.x);vec2 o=vec2(cos(a),sin(a));float n=nl(o*.16+vec2(sd,-t*.55)+r*.12)+.5*nl(o*.36+vec2(-t*.8,sd)),R=.46+.34*(n-.42),s=r/R;float b=1.-smoothstep(.75,1.,s+(.5-texture2D(N,p*.5+vec2(t*.3,-t*.5)).a)*.35),core=exp(-r*r*22.),halo=exp(-r*3.4)*.5*(1.-smoothstep(.8,1.,r));vec3 c=mix(c2,c1,smoothstep(1.05,.45,s));c=mix(c,c0,clamp(core*1.5+smoothstep(.55,.1,s)*.5,0.,1.));lit(c,max(b,halo),.35+.5*b);}`,
  // ぼんやり広がる光
  glow: `void main(){float r=length(p);lit(mix(c1,c0,exp(-r*r*9.)),(exp(-r*3.2)-.04)*(1.-k)*(1.-k)*.8,.12);}`,
  // 稲妻: 横へ走る折れ線。3 本が別々に折れ、枝分かれする。色は 10の試練 の雷（黄と薄紫）
  bolt: `uniform float len,op;uniform vec3 vc;float zig(float x,float s){float q=x*len*2.6+s*17.;float i=floor(q),f=fract(q);return mix(h1(i+s),h1(i+1.+s),f)-.5;}void main(){float x=u.x,st=floor(t*26.),e=smoothstep(0.,.05,x)*(1.-smoothstep(.93,1.,x)),b=0.,w0=0.,vi=0.;
    for(int i=0;i<4;i++){float s=float(i)*3.7+st*1.3,am=i==0?.55:.95,y=p.y-zig(x,s)*am*e-zig(x*2.7,s+5.)*.28*e;float w=(i==0?.26:.10)*(1.-.45*x)*(1.-k*k);float d=w-abs(y);if(i>1&&x>.55+.4*h1(s))d=-1.;if(d>b){b=d;w0=w;vi=i>1?1.:0.;}}
    if(b<=0.)discard;float q=b/w0;vec3 c=mix(mix(c2,vc,vi),c1,smoothstep(.15,.5,q));c=mix(c,c0,smoothstep(.45,.75,q));lit(c,smoothstep(0.,.45,q),op);}`,
  // サドンデスのふち: 迫ってくる光の幕。u.x=ln が撃墜ラインで、内側へ炎のように伸びて薄れる
  curtain: `uniform float ln,op;void main(){float x=(u.x-ln)/(1.-ln),y=p.y*11.5;float n=texture2D(N,vec2(y*.09+sd,x*.05-t*.16)).r*.6+texture2D(N,vec2(y*.23-sd,x*.11-t*.34)).a*.5;float d=x<0.?1.:1.-x*(1.55-.9*n);if(d<=0.)discard;float e=exp(-sq(x/.035));vec3 c=mix(c2,c1,smoothstep(.25,.95,d));c=mix(c,c0,e*.9);lit(c,(x<0.?.62:pow(d,1.6)*.85+e*.5)*op,.8);}`,
  // 光の玉が落ちる場所の印: 床に寝かせたように平たい、縮んでいく二重の輪
  mark: `void main(){float r=length(p),w=.045,R=.95-.55*k;float a=exp(-sq((r-R)/w))+.8*exp(-sq((r-.36)/.04))+(1.-smoothstep(.0,.95,r))*.28;if(r>1.)discard;lit(mix(c1,c0,.2),a*(.5+.5*k),.9);}`,
  // 地面に走る衝撃: 横に伸びる低い土けむり
  slam: `void main(){float e=1.-pow(1.-k,3.2),x=abs(p.x),y=u.y,m=nz(vec2(p.x*.55+sd,y*.22-k*.25)),h=nl(vec2(p.x*2.6+sd,.2)),env=smoothstep(e+.02,e-.30,x)*smoothstep(e-1.,e-.2,x),H=(.98-.6*e)*env*(.25+.55*m+.55*pow(h,3.)),d=H-y;if(d<=0.)discard;float f=texture2D(N,vec2(p.x*3.4+sd,y*.4-k*.5)).a;float a=smoothstep(0.,.22,d)*(.35+.65*smoothstep(.35,.7,f+m*.3))*smoothstep(k*1.1-.35,k*1.1,m+.1);lit(mix(c1,c0,smoothstep(.10,.45,d)*f*1.4),a*.95,.8);}`,
};

// 光の粒: 針・きらめき・火の粉・かけらを、まとめて 1 回で描く
const PN = 1100;
class Dots {
  constructor(scene) {
    this.i = 0; this.live = 0; const g = new THREE.InstancedBufferGeometry(); g.index = QUAD.index; g.setAttribute('position', QUAD.attributes.position); g.setAttribute('uv', QUAD.attributes.uv);
    const A = (n, k) => { const a = new Float32Array(PN * k); g.setAttribute(n, new THREE.InstancedBufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)); return a; }; this.P = A('iP', 4); this.R = A('iR', 4); this.C = A('iC', 4); this.D = A('iD', 3); g.instanceCount = PN; this.S = new Float32Array(PN * 8); this.F = new Float32Array(PN).fill(-99);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iP,iR,iC;attribute vec3 iD;varying vec2 p;varying vec4 c;varying vec3 d;varying float s;void main(){p=position.xy;c=iC;d=iD;s=iR.w;float a=iR.x,q=cos(a),n=sin(a);vec2 v=position.xy*vec2(iR.y,iR.z)*(iP.w>0.?1.:0.);vec4 m=viewMatrix*vec4(iP.xyz,1.);m.xy+=vec2(q*v.x-n*v.y,n*v.x+q*v.y);gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying vec2 p;varying vec4 c;varying vec3 d;varying float s;void main(){float a=0.,h=0.,o=.3;if(s<.5){float w=(1.-abs(p.x))*(p.x>0.?1.:.55),v=clamp((w-abs(p.y))/max(w,.02),0.,1.);a=smoothstep(0.,.5,v);h=smoothstep(.35,.9,v);}else if(s<1.5){float r=length(p);a=max(exp(-abs(p.y)*26.)*(1.-abs(p.x)),exp(-abs(p.x)*26.)*(1.-abs(p.y)));a=max(a,exp(-r*r*26.));a*=1.-smoothstep(.85,1.,r);h=smoothstep(.35,.9,a);o=.1;}else if(s<2.5){float r=length(p);a=exp(-r*r*5.)*(1.-smoothstep(.75,1.,r));h=exp(-r*r*16.);o=.25;}else{float r=abs(p.x)+abs(p.y);a=1.-smoothstep(.9,1.,r);h=p.x+p.y>0.?.75:.15;o=.9;}a*=c.a;if(a<.004)discard;gl_FragColor=vec4(mix(d,c.rgb,h)*a,a*o);}'})); this.m.frustumCulled = false; this.m.renderOrder = 7; scene.add(this.m);
  }
  // shape: 0 針 1 きらめき 2 火の粉 3 かけら
  emit(x, y, z, a, v, size, life, pal, shape, g = 16, drag = 4, floor = -99) {
    const i = this.i = (this.i + 1) % PN, S = this.S, o = i * 8, [c0, c1] = CP(pal); this.F[i] = floor; this.P[i * 4] = x; this.P[i * 4 + 1] = y; this.P[i * 4 + 2] = z; this.P[i * 4 + 3] = 1; S[o] = Math.cos(a) * v; S[o + 1] = Math.sin(a) * v; S[o + 2] = life; S[o + 3] = life; S[o + 4] = size; S[o + 5] = g; S[o + 6] = drag; S[o + 7] = Math.random() * 6.28; this.R[i * 4 + 3] = shape;
    this.C[i * 4] = c0.r; this.C[i * 4 + 1] = c0.g; this.C[i * 4 + 2] = c0.b; this.D[i * 3] = c1.r; this.D[i * 3 + 1] = c1.g; this.D[i * 3 + 2] = c1.b;
  }
  update(dt) {
    let n = 0; const {P, R, C, S} = this; for (let i = 0; i < PN; i++) { if (P[i * 4 + 3] <= 0) continue; const o = i * 8; if ((S[o + 2] -= dt) <= 0) { P[i * 4 + 3] = 0; continue; } n++;
      const e = Math.exp(-dt * S[o + 6]); S[o] *= e; S[o + 1] = S[o + 1] * e - S[o + 5] * dt; P[i * 4] += S[o] * dt; P[i * 4 + 1] += S[o + 1] * dt; if (P[i * 4 + 1] < this.F[i] && S[o + 1] < 0) { P[i * 4 + 1] = this.F[i]; const hit = S[o + 1] < -2; S[o + 1] *= hit ? -.5 : 0; S[o] *= hit ? .8 : .5; } const k = S[o + 2] / S[o + 3], sh = R[i * 4 + 3], z = S[o + 4], v = Math.hypot(S[o], S[o + 1]);
      if (sh < .5) { R[i * 4] = Math.atan2(S[o + 1], S[o]); R[i * 4 + 1] = z * (1.2 + v * .55); R[i * 4 + 2] = z * .55 * Math.sqrt(k); C[i * 4 + 3] = Math.min(1, k * 2.2); }
      else if (sh < 1.5) { const f = .45 + .55 * Math.abs(Math.sin(S[o + 7] + S[o + 2] * 21)); R[i * 4] = .0; R[i * 4 + 1] = R[i * 4 + 2] = z * f * (.35 + .65 * Math.sin(Math.min(1, k * 1.2) * 1.57)); C[i * 4 + 3] = Math.min(1, k * 2); }
      else if (sh < 2.5) { R[i * 4 + 1] = R[i * 4 + 2] = z * (.5 + .5 * k); C[i * 4 + 3] = Math.min(1, k * 1.8) * (.6 + .4 * Math.sin(S[o + 7] + S[o + 2] * 30)); }
      else { R[i * 4] = S[o + 7] + (S[o + 3] - S[o + 2]) * 9; R[i * 4 + 1] = z; R[i * 4 + 2] = z * .5; C[i * 4 + 3] = Math.min(1, k * 3); } }
    this.live = n; this.m.visible = n > 0; if (n) for (const q of ['iP', 'iR', 'iC', 'iD']) this.m.geometry.attributes[q].needsUpdate = true;
  }
  clear() { for (let i = 0; i < PN; i++) this.P[i * 4 + 3] = 0; this.update(0); }
}
const CPC = {}; const CP = pal => CPC[pal] || (CPC[pal] = [col((PAL[pal] || PAL.sword)[0]), col((PAL[pal] || PAL.sword)[1])]);
export const GLOW = 1;   // にじむ光を付けるものを入れておく層
const PLAIN = {dust: 1, smoke: 1, soot: 1, ash: 1};

export class Vfx {
  constructor(scene) { this.scene = scene; this.L = []; this.ices = []; this.D = new Dots(scene); this.S = new Smoke(scene); this.D.m.layers.enable(GLOW); }
  get active() { return this.L.length > 0 || this.D.live > 0 || this.S.live > 0; }
  // きらめきと火の粉をまわりへ散らす
  glitter(p, n, rad, pal, {v = 1.2, up = .6, size = 1, life = 1} = {}) { for (let i = 0; i < n; i++) { const a = rnd(0, 6.28), q = rad * Math.sqrt(Math.random()), tw = i % 3 === 0; this.D.emit(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q, p.z + rnd(-.1, .2), rnd(0, 6.28), rnd(.1, v), (tw ? rnd(.05, .13) : rnd(.012, .032)) * size, rnd(.25, .75) * life, pal, tw ? 1 : 2, -up, 2); } }
  // 試合前の準備用: 光の全種類を 1 枚ずつ出す（どの描き方も、試合中に初めて作らないように）
  all(p) { for (const n in F) this.quad(n, 'sword', p, .1, .1, 0, 1); }
  add(o, life, f) { this.scene.add(o); const i = {o, life, t: 0, f}; this.L.push(i); f && f(0, 0, i); return i; }
  drop(i) { this.scene.remove(i.o); i.o.traverse(m => { if (m.isMesh) m.material.dispose(); }); }
  quad(name, pal, p, sx, sy, rot, life, f, order = 6) {
    const m = new THREE.Mesh(QUAD, mat(name, F[name], pal)); m.position.copy(p); m.scale.set(sx, sy, 1); m.rotation.z = rot; m.renderOrder = order; if (!PLAIN[pal] && !(name === 'pillar' || name === 'whirl' || name === 'needle' || pal === 'doom')) m.layers.enable(GLOW);
    return this.add(m, life, (k, dt, i) => { m.material.uniforms.k.value = k; m.material.uniforms.t.value += dt; f && f(k, dt, m, i); });
  }
  puff(p, {v = [0, 0], size = .4, life = .5, pal = 'dust', grow = 1.7} = {}) {
    const vel = new V3(v[0], v[1], 0); return this.quad('puff', pal, p, size, size, rnd(0, 6), life, (k, dt, m) => { m.position.addScaledVector(vel, dt); vel.multiplyScalar(Math.exp(-dt * 5)); m.scale.setScalar(size * (.55 + (grow - .55) * (1 - (1 - k) ** 2.4))); }, 4);
  }
  // 体から立つ湯気
  steam(p, size, life, vx, vy) { this.S.put(p.x, p.y, p.z, size, life, vx, vy); }
  // 打撃: pow 0〜1、ang 飛ばす向き、cut 斬った向き（刃物でないときは null）。
  // 原作の剣の当たりを 1/4 の速さで見た順: 斬った線が画面を横切る → 飛ばす向きへ角ばった破片が弾ける → 白い空気の三日月が離れていく
  impact(p, ang, pow, pal, cut = null) {
    const s = .46 + .66 * pow, q = p.clone(); q.z = .55; const warm = pal === 'sword' || pal === 'light' ? 'blade' : pal;
    this.quad('glow', pal, q, s * .95, s * .95, 0, .09 + .08 * pow, null, 5);
    if (pal === 'fire' || pal === 'volt' || pal === 'ice') cut = null;   // 魔法の当たりに、斬った線は出さない
    if (cut !== null) { const L = s * (1.1 + 2.5 * pow), b = q.clone(); b.z = .62; this.quad('beam', warm, b, L * .92, s * (.12 + .13 * pow), cut, .15 + .13 * pow, null, 9); if (pow > .55) this.quad('beam', warm, b, L * .6, s * .09, cut + (Math.random() < .5 ? 1 : -1) * rnd(.5, .8), .17, null, 8); }
    const el = this.element(pal, q, s, pow, ang); if (!el) {
      this.quad('shard', warm, q, s * (1.35 + .6 * pow), s * (1.1 + .5 * pow), ang, .15 + .09 * pow, null, 7);
      this.quad('star', pal, q, s * (cut === null ? 1.2 : .8), s * (cut === null ? 1.05 : .7), ang, .13 + .07 * pow, null, 8);
      this.quad('lines', pal, q, s * 2.0, s * 2.0, ang, .16 + .07 * pow, null, 6);
    }
    if (pow > .25) { const r = q.clone().add(new V3(Math.cos(ang) * s * .35, Math.sin(ang) * s * .35, -.1)), d = new V3(Math.cos(ang), Math.sin(ang), 0).multiplyScalar(s * (2.2 + 4 * pow)); this.quad('wave', 'dust', r, s * .9, s * .9, ang, .24 + .16 * pow, (k, dt, m) => { m.position.addScaledVector(d, dt * (1 - k)); m.scale.setScalar(s * (.9 + 1.1 * k)); }, 6); }
    for (let i = 0; i < 10 + pow * 34; i++) this.D.emit(q.x, q.y, q.z, ang + rnd(-1, 1) * (i % 4 ? .75 : 2.6), rnd(4, 18) * (.45 + pow), rnd(.008, .020) * (.8 + pow * .5), rnd(.16, .5), pal, 0);
    this.glitter(q, 5 + pow * 18 | 0, .25 + .35 * pow, pal, {v: 3, size: .85});
    if (pow > .6) for (let i = 0; i < 8; i++) { const a = ang + rnd(-.45, .45), v = rnd(3, 11) * pow; this.puff(q.clone().add(new V3(Math.cos(a) * .3, Math.sin(a) * .3, -.4)), {v: [Math.cos(a) * v, Math.sin(a) * v], size: rnd(.22, .44), life: rnd(.35, .65)}); }
  }
  // 属性の当たり。どれも形がちがう: 炎 = こげた爆発と火のかけらと黒い煙、雷 = 折れたとげと体をはう稲妻、氷 = 結晶と霜、風 = 渦
  element(pal, q, s, pow, ang) {
    const E = (n, c, z, k, rot, life, o) => { const p = q.clone(); p.z = z; const r = this.quad(n, c, p, s * k, s * k, rot, life, null, o); r.o.layers.set(0); return r; }, D = this.D, go = (n, v0, v1, z0, z1, l0, l1, c, sh, g, dr) => { for (let i = 0; i < n; i++) { const a = i % 3 ? ang + rnd(-1.1, 1.1) : rnd(0, 6.28); D.emit(q.x, q.y, q.z + .05, a, rnd(v0, v1) * (.5 + .6 * pow), rnd(z0, z1), rnd(l0, l1), c, sh, g, dr); } };
    if (pal === 'fire') {
      E('blast', 'soot', .50, 1.45 + .35 * pow, rnd(0, 6), .24 + .10 * pow, 6); E('flame', 'fire', .54, 1.30 + .35 * pow, rnd(0, 6), .30 + .12 * pow, 7); E('thorn', 'volt', .6, .62, ang, .12, 9);
      go(12 + 16 * pow | 0, 4, 13, .035, .085, .3, .7, 'fire', 3, 5, 3.2); go(14 + 18 * pow | 0, 3, 14, .012, .03, .35, .9, 'fire', 2, 2, 2.4);
      for (let i = 0; i < 4 + 5 * pow; i++) { const a = rnd(0, 6.28), v = rnd(1, 4); this.puff(q.clone().add(new V3(Math.cos(a) * s * .3, Math.sin(a) * s * .3 + .1, .1)), {v: [Math.cos(a) * v, Math.sin(a) * v + 1.6], size: rnd(.14, .28) * (.7 + .5 * pow), life: rnd(.35, .6), pal: i % 3 ? 'ash' : 'fire', grow: 1.25}); }
      return true;
    }
    if (pal === 'volt') {
      const a = E('zap', 'zap', .56, 1.55 + .4 * pow, rnd(0, 6), .22 + .08 * pow, 8); a.o.material.uniforms.t.value = rnd(0, 9); E('glow', 'zap', .45, 1.5, 0, .2, 5);
      for (let i = 0; i < 4 + 4 * pow; i++) { const g = rnd(0, 6.28), l = s * rnd(.9, 1.7), b = q.clone().setZ(.62); this.bolt(b.clone().add(new V3(Math.cos(g) * s * .2, Math.sin(g) * s * .2, 0)), b.clone().add(new V3(Math.cos(g) * l, Math.sin(g) * l, 0)), rnd(.10, .18), rnd(.12, .26)); }
      go(16 + 20 * pow | 0, 6, 18, .010, .020, .15, .4, 'zap', 0, 10, 3); this.glitter(q, 8, s * .8, 'zap', {v: 2}); return true;
    }
    if (pal === 'ice') {
      E('crystal', 'frost', .56, 1.35 + .4 * pow, rnd(0, 6), .30 + .12 * pow, 8); E('crystal', 'frost', .48, .75 + .2 * pow, rnd(0, 6), .36 + .12 * pow, 9); E('ring', 'frost', .5, 1.3, 0, .3, 6);
      go(14 + 18 * pow | 0, 3, 12, .03, .075, .4, .9, 'frost', 3, 13, 2.2); this.glitter(q, 14 + 10 * pow | 0, s * .9, 'frost', {v: 1.4, up: -.7, life: 1.5});
      for (let i = 0; i < 5; i++) { const a = rnd(0, 6.28); this.puff(q.clone().add(new V3(Math.cos(a) * s * .35, Math.sin(a) * s * .35, -.2)), {v: [Math.cos(a) * 2, Math.sin(a) * 1.4 - .4], size: rnd(.18, .3), life: rnd(.35, .6), pal: 'ice', grow: 1.6}); } return true;
    }
    if (pal === 'staff') {
      E('swirl', 'wind', .56, 1.5 + .4 * pow, rnd(0, 6), .28 + .1 * pow, 8); E('swirl', 'wind', .46, 1.0 + .3 * pow, rnd(0, 6), .22 + .1 * pow, 7); this.quad('shard', 'wind', q, s * (1.2 + .5 * pow), s * (1.0 + .4 * pow), ang, .16, null, 6);
      go(12 + 12 * pow | 0, 5, 14, .03, .06, .25, .6, 'wind', 3, 1, 3.4); return true;
    }
    return false;
  }
  // はねる火花: 重い粒が落ちて、床で 1〜2 回はねて転がる（10の試練 58章と同じ 反発 0.5）。floor: 下にある床の高さ
  bounce(p, ang, n, v, pal, floor) { for (let i = 0; i < n; i++) this.D.emit(p.x, p.y, p.z + rnd(-.1, .2), ang + rnd(-.9, .9), v * rnd(.45, 1.1), rnd(.013, .024), rnd(.55, 1.05), i % 3 ? pal : 'light', 0, 21, .5, floor + .02); }
  // 渦を巻いて集まる光: 粒がらせんを描き、近づくほど速く回って at() に吸いこまれる（r = r0·e^(-k·角度)）
  gather(at, n, r, pal, {life = .42, turn = .8, spin = 1, size = 1} = {}) {
    const L = [], c = at(), D = this.D; for (let j = 0; j < n; j++) { const a = rnd(0, 6.28), q = r * rnd(.6, 1.1), l = life * rnd(.75, 1.1); D.emit(c.x + Math.cos(a) * q, c.y + Math.sin(a) * q, c.z, a, 0, (j % 2 ? rnd(.012, .020) : rnd(.040, .065)) * size, l, j % 3 ? pal : 'light', j % 2 ? 0 : 2, 0, 0); const i = D.i; L.push({i, a, q, l, id: D.S[i * 8 + 7], t: 0}); }
    const g = new THREE.Object3D(); this.add(g, life * 1.15, (_, dt) => { if (!(dt > 0)) return; const c = at(); for (const e of L) { const o = e.i * 8; if (D.S[o + 7] !== e.id || D.P[e.i * 4 + 3] <= 0) continue; e.t += dt; const u = Math.min(1, e.t / e.l), w = u * u * (1.6 - .6 * u), th = e.a + spin * turn * 6.28 * w, R = e.q * Math.exp(-3.2 * w); D.S[o] = (c.x + Math.cos(th) * R - D.P[e.i * 4]) / dt; D.S[o + 1] = (c.y + Math.sin(th) * R - D.P[e.i * 4 + 1]) / dt; } });
  }
  // 火花 1 本
  spark(p, a, v, pal) { this.D.emit(p.x, p.y, p.z, a, v, rnd(.011, .024), rnd(.2, .5), pal, 0); if (Math.random() < .25) this.D.emit(p.x, p.y, p.z, a, v * .5, rnd(.05, .10), rnd(.25, .55), pal, 1, 3, 3); }
  // 足元の土けむり。dir: 流れる向き（0 = 左右両方）
  dust(p, n, {dir = 0, v = 3, size = .28, up = .6} = {}) { for (let i = 0; i < n; i++) { const s = dir || (i % 2 ? 1 : -1); this.puff(new V3(p.x + s * rnd(0, .2), p.y + .1, rnd(-.15, .35)), {v: [s * v * rnd(.4, 1.2), up * rnd(.3, 1.4)], size: size * rnd(.8, 1.6), life: rnd(.32, .62)}); if (i % 2) this.D.emit(p.x, p.y + .04, p.z + .2, s > 0 ? rnd(.3, 1.1) : rnd(2.0, 2.8), rnd(1, 4) * (.4 + v * .15), rnd(.014, .032), rnd(.3, .6), 'stone', 3); } }
  // 床からの衝撃: とがった波 + 低い土けむり
  crown(p, w, h, pal, life = .34) { const q = p.clone(); q.y += h; q.z = .4; this.quad('crown', pal, q, w, h, 0, life, null, 6); this.slam(p, w * 1.5, pal === 'light' ? 'dust' : pal); }
  // 登場: 足もとから光の柱が立ち、光の粒が上へのぼる
  arrive(p) {
    const q = p.clone(); q.y += 1.5; q.z = -.45; this.quad('gleam', 'light', q, 1.05, 1.5, 0, .62, (k, dt, m) => { m.scale.y = 1.5 * (.55 + .45 * Math.min(1, k * 7)); m.position.y = p.y + m.scale.y; }, 3); { const r = q.clone(); r.z = .5; this.quad('gleam', 'light', r, .8, 1.3, 0, .16, null, 7); }
    const s = p.clone(); s.z = .4; this.slam(s, 1.5, 'light'); for (let i = 0; i < 4; i++) { const g = p.clone(); g.y += .2 + i * .42; g.z = .3; this.glitter(g, 9, .75, 'light', {v: .5, up: -1.4, life: 1.5}); } this.dust(p, 7, {v: 3, size: .26});
  }
  // つかんだ瞬間（原作を 1 コマずつ見て合わせた）: 体の後ろで渦が 11 コマ回り、4 コマ目から手もとへ縮んで消える。そのあいだに紫の針が吸いこまれる
  seize(p, to, R = 1.42) {
    const a = p.clone(), b = to.clone(); a.z = b.z = -.75; const N = 11 / 60;
    this.quad('whirl', 'whirl', a, R, R, rnd(0, 6), N, (k, dt, m) => { const n = k * 11, s = n < 3.5 ? 1 : Math.max(.02, 1 - (n - 3.5) / 7.5); m.scale.set(R * s, R * s, 1); m.position.lerpVectors(a, b, 1 - s); }, 3);
    const q = to.clone(); q.z = .35;
    this.quad('needle', 'catch', q, R * 1.15, R * 1.15, 0, .17, (k, dt, m) => { m.visible = k > .32; m.material.uniforms.k.value = Math.max(0, (k - .32) / .68); }, 7);
    this.quad('streak', 'sky', q, .55, .20, 2.2, 5 / 60, (k, dt, m) => { m.visible = k > .3; }, 8);
  }
  slam(p, w, pal = 'dust') { const q = p.clone(); q.y += w * .16; q.z = .35; this.quad('slam', pal, q, w, w * .16, 0, .42, null, 5); }
  // 斬撃の弧を 1 つ。ang: 弧のまん中の向き、dir: 振る向き（1 = 反時計回り）
  slash(p, size, ang, dir, pal, life = .2, tilt = 0) { const m = this.quad('slash', pal, p, size, size * dir, ang, life, null, 7); m.o.rotation.x = tilt; return m; }
  streak(a, b, pal, w = .13, life = .3) { w *= 2.4; const c = a.clone().lerp(b, .5), d = b.clone().sub(a); return this.quad('streak', pal, c, Math.max(.4, d.length() * .62), w, Math.atan2(d.y, d.x), life, null, 7); }
  // 稲妻を a から b へ走らせる
  bolt(a, b, w, life, pal = 'volt') { const L = Math.hypot(b.x - a.x, b.y - a.y), m = this.quad('bolt', pal, a.clone().lerp(b, .5), L / 2, w, Math.atan2(b.y - a.y, b.x - a.x), life, null, 8); m.o.material.uniforms.len = {value: L}; m.o.material.uniforms.op = {value: pal === 'volt' ? .45 : 1}; m.o.material.uniforms.vc = {value: pal === 'volt' ? new THREE.Color(.62, .48, .98) : col(PAL[pal][1])}; return m; }
  // 太い稲妻を a から b へ。sz: 太さと折れの大きさ
  arc(a, b, sz, life) { const d = b.clone().sub(a), L = d.length(), H = .85 * sz, r = this.quad('arc', 'zap', a.clone().lerp(b, .5), L / 2, H, Math.atan2(d.y, d.x), life, null, 8), un = r.o.material.uniforms; un.len = {value: L}; un.hw = {value: H}; un.sz = {value: sz}; un.t.value = rnd(0, 9); r.o.layers.set(0); return r; }
  // 斬った線: 空中に光って残り、火の粉をこぼしながら消える
  cutline(a, b, pal, w, life) { const m = this.streak(a, b, pal, w, life); let e = 0; m.f = (k, dt, i) => { i.o.material.uniforms.k.value = k; if ((e += dt) > .02 && k > .1 && k < .85) { e = 0; const q = a.clone().lerp(b, Math.random()); this.D.emit(q.x, q.y, q.z, rnd(0, 6.28), rnd(.2, 1), rnd(.014, .03), rnd(.3, .7), pal, 2, -.8, 2); if (Math.random() < .4) this.D.emit(q.x, q.y, q.z, 0, 0, rnd(.06, .14), rnd(.2, .45), pal, 1, 0, 0); } }; return m; }
  update(dt) { this.D.update(dt); this.S.update(dt); for (let i = this.L.length - 1; i >= 0; i--) { const q = this.L[i]; q.t += dt; if (q.t >= q.life) { this.drop(q); this.L.splice(i, 1); } else q.f && q.f(q.t / q.life, dt, q); } }
  clear() { for (const q of this.L) this.drop(q); this.L = []; this.D.clear(); this.S.clear(); }
}

// ---- 飛び道具 ----  make(kind, view) は {o, step(p, dt, vfx)} を返す。p は対戦の計算の中の飛び道具
export function sheet(name, pal, extra) { const m = new THREE.Mesh(QUAD, mat(name, F[name], pal, extra)); m.renderOrder = 6; m.layers.enable(GLOW); return m; }
export function makeShot(kind) {
  const g = new THREE.Group(), q = (name, pal, sx, sy, extra) => { const m = new THREE.Mesh(QUAD, mat(name, F[name], pal, extra)); m.scale.set(sx, sy, 1); m.renderOrder = 6; m.layers.enable(GLOW); g.add(m); return m; }, T = (m, dt) => { m.material.uniforms.t.value += dt; };
  if (kind === 'fire' || kind === 'ember') { const z = kind === 'fire' ? 1 : .62, a = q('fire', 'fire', .95 * z, .5 * z); a.position.x = -.42 * z; let e = 0; return {o: g, step(p, dt, X) { T(a, dt); const pw = p.pw / 1000, s = Math.min(1, .4 + p.t * .12) * pw * (1 + (pw - 1) * .6); g.scale.set(p.dir * s, s, 1);
    if ((e += dt) > .045) { e = 0; X.puff(new V3(g.position.x - p.dir * 1.1 * s, g.position.y + rnd(-.12, .12) * s, 0), {v: [p.dir * 1.5, .5], size: .13 * z * s, life: .3, pal: 'fire', grow: .6}); if (pw > 1.2) X.spark(g.position.clone(), rnd(0, 6.3), rnd(2, 5), 'fire'); } }}; }
  if (kind === 'icebolt') { // ごつごつした氷のかたまりが、回りながら飛ぶ
    const M = iceMat(); M.uniforms.uF.value = 0; const r = .40, m = new THREE.Mesh(iceGeo().shot, M); m.scale.set(r * 1.5, r * 1.5, r * .95); const G2 = new THREE.Group(); G2.add(m);
    for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(iceGeo().S[i % 4], M), d = new V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d); o.position.copy(d).multiplyScalar(r * .3); o.scale.set(r * .24, r * rnd(.8, 1.2), r * .24); G2.add(o); } g.add(G2); let e = 0;
    return {o: g, step(p, dt, X) { const s = Math.min(1, .35 + p.t * .13); g.scale.setScalar(s); G2.rotation.set(.4, p.t * .12, -p.dir * p.t * .22); if ((e += dt) > .03) { e = 0; const b = g.position.clone(); b.x -= p.dir * .25; b.y += rnd(-.25, .25); X.spark(b, p.dir > 0 ? Math.PI + rnd(-.4, .4) : rnd(-.4, .4), rnd(2, 6), 'ice'); if (Math.random() < .5) X.puff(b, {v: [-p.dir, .3], size: rnd(.08, .16), life: .35, pal: 'ice', grow: 1.3}); } }}; }
  if (kind === 'tornado') { // 10の試練 の竜巻と同じ、3 枚重ねの渦
    const cone = new THREE.CylinderGeometry(1, 1, 1, 48, 26, true).translate(0, .5, 0), L = [];
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(cone, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {t: {value: 0}, a: {value: 0}, i: {value: i}, N: {value: noiseTex()}},
      vertexShader: 'uniform float t,i;varying vec2 w;varying float h,f;void main(){vec3 p=position;h=p.y;w=normalize(p.xz);float r=(.20+.80*pow(max(h,0.),1.15))*(1.-i*.25);p.xz*=r;p.x+=sin(h*4.6-t*9.)*.15*h;p.z+=cos(h*3.9-t*8.)*.15*h;vec4 v=modelViewMatrix*vec4(p,1.);f=abs(dot(normalize(normalMatrix*vec3(position.x,-.35,position.z)),normalize(-v.xyz)));gl_Position=projectionMatrix*v;}',
      // 風の帯: 横に長く、縦に細かい筋が、らせんに巻きながら昇る。太い帯・細い帯・白い糸の 3 段
      fragmentShader: 'uniform sampler2D N;uniform float t,a,i;varying vec2 w;varying float h,f;void main(){float an=atan(w.y,w.x)/6.28318,q=an+t*(1.9+i*.55),y=pow(max(h,0.),.8);float b=texture2D(N,vec2(q,y*.85+an-t*.22+i*.31)).r,m=texture2D(N,vec2(q+.3,y*1.7+an-t*.45+i*.17)).r,l=texture2D(N,vec2(q*2.+.6,y*3.6+an*2.-t*.8)).r,l2=texture2D(N,vec2(q*2.,y*7.+an*2.-t*.9+.4)).a;float k=b*.50+m*.34+l*.16,band=smoothstep(.43,.56,k),hi=smoothstep(.54,.68,k),th=smoothstep(.60,.72,l*.6+l2*.4)*smoothstep(.40,.55,b);vec3 c=mix(vec3(.13,.50,.43),vec3(.38,.84,.64),band);c=mix(c,vec3(.72,.97,.80),hi*.8);c=mix(c,vec3(1.),th*.95);float side=smoothstep(.0,.42,f);float o=(.05+.56*band+.24*hi+.55*th)*(.25+.75*side)*smoothstep(0.,.05,h)*(1.-smoothstep(.55,.98,h+(.5-k)*1.1));gl_FragColor=vec4(c,min(o,.95)*a);}'})); m.renderOrder = 3 + i; m.frustumCulled = false; g.add(m); L.push(m); }
    let e = 0; return {o: g, step(p, dt, X) { g.position.y = p.y / 1000 - .95; const u = Math.min(1, p.t / 14), out = Math.min(1, (72 - p.t) / 8), s = .3 + .7 * u * (2 - u); g.scale.set(1.0 * s, 2.7 * s, 1.0 * s); for (const m of L) { m.material.uniforms.t.value += dt; m.material.uniforms.a.value = Math.min(1, p.t / 6) * out; }
      if ((e += dt) > .04) { e = 0; const y = g.position.y + .08; X.puff(new V3(g.position.x + rnd(-.5, .5), y, .4), {v: [rnd(-3, 3), rnd(.5, 2)], size: rnd(.16, .3), life: .4}); const h = rnd(.3, 2.3); X.streak(new V3(g.position.x - .3 - h * .35, g.position.y + h - .08, .6), new V3(g.position.x + .3 + h * .35, g.position.y + h + .08, .6), 'staff', .035, .2); } }}; }
  return {o: g, step() {}};
}
export function dropShot(scene, s) { scene.remove(s.o); s.o.traverse(m => { if (m.isMesh) m.material.dispose(); }); }

// 武器の跡: 刃先がするどい三日月。しっぽへ向かって細くなり、内側は筆のかすれ
// 跡の色だけを入れかえる
export function tintTrail(trail, pal) { if (trail.pal === pal) return; trail.pal = pal; const u = trail.m.material.uniforms; ['c0', 'c1', 'c2'].forEach((k, i) => { u[k].value = col(PAL[pal][i]); }); }
// エルフィンの空中技がまとう属性と、弱 4 段（火・氷・雷・風）
// 魔法で当てる技の属性（横スマッシュと横必殺 = 雷、下スマッシュ = 氷）
export const SPELL = {fsmash: 'volt', sspecial: 'volt', dsmash: 'ice'};
export const ENCHANT = {uair: 'volt', fair: 'fire', dair: 'ice', jab1: 'fire', jab2: 'ice', jab3: 'volt', jab4: 'staff', bair: 'staff'};
// 横なぎは真横から見ると 1 本の線になる。画面での幅が足りない所は、内側のふちを下へ広げて、三日月に見えるようにする
const FAT = .34;
export function fatten(trail) {
  const {n, a, o} = trail; for (let i = 0; i < n; i++) {
    const age = o[i * 2]; if (age <= .01) continue; const p = Math.max(0, i - 1) * 6, q = Math.min(n - 1, i + 1) * 6, k = i * 6; let tx = a[p + 3] - a[q + 3], ty = a[p + 4] - a[q + 4]; const L = Math.hypot(tx, ty); if (L < 1e-4) continue; tx /= L; ty /= L;
    let nx = -ty, ny = tx; if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny; } const w = (a[k] - a[k + 3]) * nx + (a[k + 1] - a[k + 4]) * ny, need = (trail.fat || FAT) * Math.min(1, L * 14); if (Math.abs(w) >= need) continue;
    const add = (w < -.12 ? -need : need) - w; a[k] += nx * add; a[k + 1] += ny * add;
  }
}
// 剣の軌跡。原作を 1/4 の速さの映像で見て作り直した（マルス・ルキナの横スマッシュ、アイクの下スマッシュ）:
//   外のふちに細い白い線が 1 本くっきり走り、そのすぐ内側がいちばん明るい。体の色は内へ行くほど透ける
//   内側としっぽは細い繊維にほどけて消え、ふちの線だけが最後まで残る
//   hv: 0 = 軽い技（透けた三日月）、1 = スマッシュ（炎のように詰まって、暗い筋がまじる）
export function slashMat(trail, pal) {
  const [a, b, c] = PAL[pal]; trail.m.renderOrder = 5; trail.m.material.uniforms = {N: {value: noiseTex()}, c0: {value: col(a)}, c1: {value: col(b)}, c2: {value: col(c)}, hv: {value: 0}};
  trail.m.layers.enable(GLOW); trail.m.material.fragmentShader = `uniform sampler2D N;varying float a;varying vec2 v;uniform vec3 c0,c1,c2;uniform float hv;float sq(float x){return x*x;}
    void main(){float d=v.x,f=clamp(a,0.,1.),s=v.y*7.;if(f<.008)discard;
    // 繊維: 刃の通り道にそって長く、横には細かい。太い束・炎の舌・髪の毛ほどの線の 3 段
    float b=texture2D(N,vec2(d*1.1+.13,s*.10)).r,m=texture2D(N,vec2(d*3.4+b*.5,s*.42+.4)).r,h=texture2D(N,vec2(d*13.+m*.3,s*.34+.7)).r,h2=texture2D(N,vec2(d*27.,s*.55+.2)).a;
    float fib=b*.34+m*.42+h*.24,thin=smoothstep(.45,.60,h*.6+h2*.4),tong=smoothstep(.40,.60,m*.62+h*.38);
    // 内側のふち: しっぽへ行くほど外へ寄り、繊維ごとに食いこみがちがう
    float lo=mix(.22,.06,hv)+(1.-pow(f,.55))*.78+(.50-fib)*mix(.95,.80,hv)*(1.3-.5*f),x=(d-lo)/max(.02,1.-lo);
    float body=smoothstep(0.,mix(.26,.12,hv),x)*mix(.46+.50*max(x,0.),.90,hv)*mix(.70+.30*thin,1.,hv);
    // ふち: まっ白な細い線。両わきに本体の濃い色を置いて、明るい空の前でも線が見えるようにする
    float E=.945,rim=exp(-sq((d-E)/.0135)),near=exp(-max(0.,E-d)*mix(9.,6.5,hv))*step(d,E),hair=max(exp(-sq((d-.868)/.0065))*smoothstep(.38,.52,m),exp(-sq((d-.775)/.005))*smoothstep(.44,.58,b)*.8),out1=d>E?1.-smoothstep(E+.018,1.,d):1.;
    float hot=smoothstep(.70,1.,f);
    vec3 deep=c2*mix(1.,.93,hv),c=mix(deep,c1,smoothstep(.10,.60,tong*.55+thin*.20+near*.45+.12*f));
    c=mix(c,mix(c1,c0,.55),near*tong*.75);c=mix(c,c0,clamp(hair*.9+hot*smoothstep(.35,.95,x)*.75+near*near*.35,0.,1.));
    if(d>E)c=mix(deep,c1,.25);c=mix(c,c0,rim);
    float life=smoothstep(0.,.18,f),al=max(body*life,near*mix(.62,.85,hv)*smoothstep(0.,.34,f));al=d>E?out1*smoothstep(0.,.10,f)*.92:al;al=max(al,max(rim*smoothstep(0.,.05,f),hair*life*.8));al=min(al,1.)*.97;if(al<.004)discard;gl_FragColor=vec4(c*al,al*mix(.90,.96,hv));}`; trail.m.material.needsUpdate = true;
}
