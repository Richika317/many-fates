// 新しい髪: 毛束を 1 本ずつ 3 次ベジェ曲線で描く（投稿 @zzfujixx 2136815780486590662 の手順）
//   1) 中心線 = 3 次ベジェ曲線。点は [頭のまわりの角度°, 高さ m, ふくらみ m]。角度は 0 = 正面, +90 = 本人の左, 180 = うしろ
//   2) 断面 = 薄い三日月形（表はゆるい山, 裏は平ら）を曲線に沿わせる
//   3) 幅も厚みも毛先で 0。毛先は必ず 1 頂点
// ふくらみの基準は、前の髪の外側の半径を測った表 OUT。だから髪型と輪郭は変わらない
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),D=Math.PI/180,cl=(x,a,b)=>Math.max(a,Math.min(b,x)),sm=(x,a,b)=>{x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// 外側の半径 [高さ, 正面, 横, うしろ]（m）
const OUT={
  astral:[[1.570,.004,.004,.004],[1.566,.026,.024,.022],[1.555,.058,.052,.046],[1.530,.098,.084,.080],[1.500,.122,.102,.096],[1.470,.133,.113,.108],[1.440,.138,.123,.122],[1.410,.139,.128,.131],[1.380,.135,.131,.136],[1.350,.128,.132,.139],[1.320,.120,.130,.136],[1.290,.112,.122,.121],[1.260,.104,.104,.096]],
  elfin:[[1.476,.012,.012,.012],[1.465,.046,.042,.042],[1.452,.080,.068,.062],[1.440,.104,.086,.076],[1.410,.132,.112,.112],[1.380,.139,.120,.134],[1.320,.133,.134,.148],[1.260,.120,.142,.158],[1.200,.118,.160,.180],[1.140,.136,.190,.206],[1.080,.140,.225,.238],[1.020,.140,.262,.270],[.960,.140,.300,.312],[.900,.140,.322,.336],[.840,.140,.336,.354],[.780,.140,.346,.364],[.720,.140,.346,.364],[.660,.140,.340,.356],[.600,.140,.330,.346],[.520,.140,.300,.310]]};
const CZ=-.005,TOP={astral:1.415,elfin:1.315};
const outer=(who,az,y)=>{const T=OUT[who];let i=0;while(i<T.length-2&&y<T[i+1][0])i++;const a=T[i],b=T[i+1],u=cl((a[0]-y)/(a[0]-b[0]),0,1),c=Math.cos(az*D),f=c>0?c*c:0,k=c<0?c*c:0,s=1-f-k,r=e=>e[1]*f+e[2]*s+e[3]*k;return r(a)+(r(b)-r(a))*u};
const at=(who,q,o=V())=>{const r=Math.max(.001,outer(who,q[0],q[1])+q[2]);return o.set(Math.sin(q[0]*D)*r,q[1],CZ+Math.cos(q[0]*D)*r)};
const bez=(P,t)=>{const n=(P.length-1)/3,s=Math.min(n-1,Math.floor(t*n)),u=t*n-s,w=1-u,a=w*w*w,b=3*w*w*u,c=3*w*u*u,d=u*u*u,i=s*3;return[0,1,2].map(e=>a*P[i][e]+b*P[i+1][e]+c*P[i+2][e]+d*P[i+3][e])};
// 幅と厚みの変わり方（根元 → 毛先）。どちらも毛先で 0
const wide=(t,k)=>(.62+.38*sm(t,0,.22))*Math.pow(1-sm(t,k,1.0001)*.999,1.0)*(1-Math.pow(t,9)),thick=t=>sm(t,-.04,.16)*(1-Math.pow(cl((t-.42)/.58,0,1),1.7));
const U=[-1,-.52,0,.52,1];   // 表の 5 点。裏はまん中の 1 点
class Build{
  constructor(who){this.who=who;this.P=[];this.C=[];this.T=[];this.I=[];this.K=[];this.tips=0;this.strands=0;this.seed=7}
  rnd(){this.seed=(this.seed*16807)%2147483647;return this.seed/2147483647}
  push(p,c,u,v,k){this.P.push(p.x,p.y,p.z);this.C.push(...c);this.T.push(u,v);this.K.push(k);return this.P.length/3-1}
  // o: {w 半分の幅, h 厚み, n 区切り, k 細くなりはじめる所, xyz 点をそのまま座標で書く, tone 明るさ, ao 根元の影, soft 布の骨へつける}
  strand(P,o={}){if(P.length%3!==1)throw new Error('ベジェ曲線の点は 4, 7, 10… 個: '+P.length);P=P.map(q=>q.slice());for(let i=3;i<P.length-1;i+=3)for(let e=0;e<3;e++)P[i][e]=(P[i-1][e]+P[i+1][e])/2;   // 曲線のつなぎ目は, 前後の制御点のまん中に置く（折れ目が出ない）
    const who=this.who,n=o.n||12,w=o.w||.016,h=o.h||.006,k=o.k??.35,A=V(),B=V(),T=V(),N=V(),S=V(),Q=V(),rows=[],pt=t=>{const q=bez(P,t);return o.xyz?V(...q):at(who,q)},tone=(o.tone||1)*(1+(this.rnd()-.5)*.11),uo=this.rnd()*.8,cy=TOP[who],col=COL[who];this.strands++;
    for(let i=0;i<=n;i++){const t=i/n,p=pt(t);A.copy(pt(Math.max(0,t-.02)));B.copy(pt(Math.min(1,t+.02)));T.subVectors(B,A).normalize();
      N.set(p.x,Math.max(0,p.y-cy)*1.1,p.z-CZ);if(N.lengthSq()<1e-8)N.set(0,1,0);N.addScaledVector(T,-N.dot(T)).normalize();S.crossVectors(T,N).normalize();if(o.tw){const a=o.tw*t;N.multiplyScalar(Math.cos(a)).addScaledVector(S,Math.sin(a)).normalize();S.crossVectors(T,N).normalize()}
      const W=w*wide(t,k),H=h*thick(t),ao=(o.ao??.35)+(1-(o.ao??.35))*sm(t,0,.30),c=[0,1,2].map(e=>(col[0][e]+(col[1][e]-col[0][e])*sm(t,.25,1))*tone),R=Math.max(.05,Math.hypot(p.x,p.z-CZ));
      if(i===n){this.tips++;rows.push([this.push(p,[...c,1],uo+.08,1,this.soft(p,o))]);break}
      const row=U.map(u=>{Q.copy(p).addScaledVector(S,u*W).addScaledVector(N,H*(1-u*u)-(u*W)*(u*W)/(2*R)*(o.flat?0:1));return this.push(Q,[...c.map(x=>x*(1-.05*u*u)),ao*(1-.18*Math.abs(u))],uo+.08+.08*u,t,this.soft(Q,o))});
      Q.copy(p).addScaledVector(N,-H*.12-.0006);row.push(this.push(Q,[...c.map(x=>x*.80),ao*.45],uo+.08,t,this.soft(Q,o)));rows.push(row)}
    for(let i=0;i<n;i++){const a=rows[i],b=rows[i+1],m=a.length;for(let e=0;e<m;e++){const f=(e+1)%m;if(b.length===1)this.I.push(a[e],a[f],b[0]);else this.I.push(a[e],a[f],b[e],a[f],b[f],b[e])}}}
  soft(p,o){return o.soft?1-sm(p.y,1.24,1.36):0}
  // 地肌をおおう下地: 毛束のすき間から肌が見えないように
  cap(line,d,tone=.80){const who=this.who,NA=40,NY=9,col=COL[who],y1=OUT[who][0][0]-.004,row=[];for(let j=0;j<=NY;j++){const r=[];for(let i=0;i<NA;i++){const az=i*360/NA-180,y0=line(az),y=y0+(y1-y0)*Math.pow(j/NY,.75),q=sm(j/NY,.45,1),p=at(who,[az,y,d*(1-q)+(who==='elfin'?-.014:.003)*q-.003*(1-q)]);r.push(this.push(p,[...col[0].map(x=>x*(tone+(1-tone)*q)),.60+.4*q],i/NA,.2,0))}row.push(r)}
    const top=this.push(V(0,y1+(who==='elfin'?-.004:.003),CZ),[...col[0],1],.5,.2,0);for(let i=0;i<NA;i++)this.I.push(row[NY][i],row[NY][(i+1)%NA],top);   // つむじをふさぐ
    for(let j=0;j<NY;j++)for(let i=0;i<NA;i++){const f=(i+1)%NA;this.I.push(row[j][i],row[j][f],row[j+1][i],row[j+1][i],row[j][f],row[j+1][f])}}
  geometry(head,hair){const g=new THREE.BufferGeometry(),n=this.P.length/3,J=new Uint16Array(n*4),W=new Float32Array(n*4);for(let i=0;i<n;i++){const k=this.K[i];J[i*4]=head;W[i*4]=1-k;if(hair>=0){J[i*4+1]=hair;W[i*4+1]=k}else W[i*4]=1}
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(this.C,4));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.T,2));g.setAttribute('skinIndex',new THREE.BufferAttribute(J,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(W,4));g.setIndex(this.I);g.computeVertexNormals();return g}
}
const COL={astral:[[.93,.75,.60],[.80,.59,.44]],elfin:[[.89,.83,.82],[.86,.785,.775]]};   // 根元, 毛先（線形の色）

// 前髪（公式の絵から）: 本人の右の束は目のあいだへ流れ, そのとなりに おでこの見える V 字のすき間, 左の束は外へ流れる
// [先の角度, 先の高さ, 半分の幅, 流れ(先がどちらへ曲がるか), 太さの保ち]
const BANGS=[[-52,1.322,.0195,7,.42],[-41,1.350,.0205,9,.46],[-30,1.372,.0165,9,.40],[-20.5,1.374,.0205,11,.48],[-10,1.374,.0160,9,.40],[-1.5,1.354,.0190,12,.46],[7,1.384,.0135,8,.36],[20,1.402,.0150,9,.38],[34,1.383,.0195,13,.46],[46,1.350,.0205,12,.44]];
function bangs(b,dy,top,o){const y1=top;
  BANGS.forEach(([a,y,w,c,k],i)=>{const e=i%2,m=a-c*.70;b.strand([[a*.30+7,y1,0],[a*.52+6,y1-.013,.004+e*.003],[m-c*.25,1.505+dy,.006+e*.004],[m,1.458+dy,.005+e*.004],[m+c*.15,1.430+dy,.004+e*.003],[m+c*.45,1.402+dy,.001],[a+c*.30,y+dy,-.007]],{w,h:.0115,k,n:14,tone:e?1.03:.97,...o})});
  for(const [a,y,c] of[[-46,1.380,8],[-34,1.398,9],[-24,1.390,10],[-6,1.392,11],[30,1.418,10],[42,1.384,12]])b.strand([[a*.35+7,y1-.001,.004],[a*.55+6,y1-.018,.009],[a-c*.8,1.472+dy,.0105],[a+c*.35,y+dy,.004]],{w:.0080,h:.005,k:.22,n:9,tone:1.08,...o});
  // 分け目から左右へ盛り上がるアーチの束
  b.strand([[9,y1-.001,.001],[-6,y1+.001,.013],[-30,1.538+dy,.017],[-44,1.488+dy,.013],[-53,1.455+dy,.011],[-58,1.415+dy,.008],[-55,1.372+dy,.002]],{w:.0115,h:.008,k:.32,n:14,tone:1.06,ao:.6,...o});
  b.strand([[5,y1-.001,.001],[20,y1+.001,.012],[37,1.538+dy,.015],[48,1.490+dy,.010],[55,1.458+dy,.008],[60,1.420+dy,.006],[59,1.380+dy,.002]],{w:.0110,h:.008,k:.32,n:14,tone:1.05,ao:.6,...o})}
// ---- アストラル: 横分けの前髪・左の編みこみ・内巻きのボブ・はね毛 ----
function astral(b){
  b.cap(az=>{const a=Math.abs(az);return a<36?1.462+.034*Math.max(0,1-Math.abs(az-14)/12):a<62?1.462-(a-36)/26*.030:a<100?1.432-(a-62)/38*.022:1.41-(a-100)/80*.11},-.030);
  // うしろ: 内側の層 → 外側の層 → 上にかぶさる短い束
  for(let i=0;i<13;i++){const a=84+i*16,s=(i*7)%5-2;b.strand([[a*.98+4,1.560,-.006],[a,1.535,-.014],[a+s,1.40,-.016],[a+s*1.5,1.335,-.014],[a+s*2,1.300,-.013],[a+s*3,1.275,-.026],[a+s*4,1.252-.004*((i*3)%4),-.040]],{w:.024,h:.006,k:.55,tone:.88,ao:.2,n:11})}
  for(let i=0;i<15;i++){const a=78+i*14.6,s=((i*5)%7-3),q=(i*3)%4,flip=i%4===1;b.strand([[a,1.563,0],[a,1.545,.002],[a+s*.6,1.47,.004],[a+s,1.405,.003],[a+s*1.4,1.345,.004],[a+s*1.8,1.305,flip?.010:-.002],flip?[a+s*2.2+5,1.276-q*.004,.030]:[a+s*2.4,1.262+q*.007,-.024]],{w:.0225+.002*(i%3),h:.0085,k:.50,n:13})}
  for(let i=0;i<9;i++){const a=88+i*23,s=i%2?7:-6;b.strand([[a,1.558,.004],[a+1,1.525,.009],[a+s*.4,1.46,.010],[a+s,1.392-(i%3)*.016,.014+(i%2)*.006]],{w:.0135,h:.006,k:.30,n:9,tone:1.05})}
  // 横: 耳の前の長い束
  for(const S of[-1,1]){b.strand([[S*66,1.556,-.002],[S*70,1.530,-.001],[S*76,1.44,-.002],[S*75,1.39,-.004],[S*75,1.35,-.004],[S*70,1.300,-.004],[S*57,1.254,-.016]],{w:.0200,h:.007,k:.45,n:13,tone:.93,ao:.3});
    b.strand([[S*52,1.558,0],[S*57,1.535,.002],[S*64,1.46,.004],[S*65,1.405,.002],[S*67,1.36,.002],[S*64,1.312,.002],[S*49,1.264,-.012]],{w:.0180,h:.0075,k:.42,n:13});
    b.strand([[S*60,1.45,.000],[S*66,1.41,.000],[S*68,1.36,.002],[S*(S<0?78:64),1.318,.012]],{w:.009,h:.004,k:.25,n:8,tone:1.05})}
  // 前髪: 本人の左寄りの分け目から流す。先は目のあいだと、目の上で止める
  for(const S of[-1,1])b.strand([[S*46,1.558,-.006],[S*51,1.52,-.008],[S*57,1.42,-.012],[S*56,1.335,-.024]],{w:.0260,h:.005,k:.55,n:9,tone:.93,ao:.3});   // こめかみを埋める内側の束
  bangs(b,0,1.561);
  // 編みこみ: 分け目からリボンまで, 左右交互に重なる短い束
  for(let i=0;i<9;i++){const u=i/8,a=19+u*45,y=1.536-u*.052,s=i%2?1:-1;b.strand([[a-4,y+s*.013,.006],[a-1,y+s*.013,.017],[a+5,y+s*.006,.019],[a+8.5,y-s*.008-.004,.008]],{w:.0088,h:.0065,k:.42,n:6,tone:1.07,ao:.55,flat:1})}
  // はね毛
  b.strand([[.004,1.560,-.012],[-.010,1.592,-.012],[-.062,1.594,.002],[-.092,1.566,.012],[-.104,1.553,.016],[-.112,1.538,.018],[-.114,1.520,.018]],{xyz:1,w:.0085,h:.0035,k:.35,n:16,tone:1.04,ao:.9,flat:1});
  for(const [P,w] of[[[[-70,1.548,.004],[-78,1.525,.022],[-88,1.470,.046],[-84,1.412,.040]],.0065],[[[-82,1.470,.004],[-90,1.440,.022],[-99,1.395,.046],[-91,1.352,.044]],.0055],[[[-96,1.360,.002],[-103,1.330,.016],[-108,1.305,.040],[-112,1.296,.058]],.0070],[[[112,1.350,.002],[117,1.325,.014],[122,1.300,.034],[127,1.294,.048]],.0065]])b.strand(P,{w,h:.003,k:.28,n:11,tone:1.05,ao:.6});
}
// ---- エルフィン: 目の上の前髪・胸まで波うつ横髪・腰より下までのうしろ髪 ----
function elfin(b){
  b.cap(az=>{const a=Math.abs(az);return a<58?1.372+.034*Math.max(0,1-Math.abs(az-14)/12):a<100?1.372-(a-58)/42*.05:1.322-(a-100)/80*.09},-.030,.86);
  // うしろ髪: 内 → 外。どの束も布の骨につけて揺らす
  const back=(a,y,dep,w,s,o={})=>b.strand([[a,1.462,-.004+dep*.1],[a,1.415,dep*.2],[a+s*.1,1.32,dep*.5],[a+s*.9,1.21,dep*.7],[a+s*2.0,1.10,dep*.9+.012],[a+s*1.5,.985,dep+.014],[a,.87,dep],[a-s*1.9,.765,dep-.018],[a-s*1.6,.66-(.66-y)*.35,dep-.004],[a+s*1.3,y,dep*1.2-.006]],{w,h:.016,k:.62,n:22,soft:1,...o});
  for(let i=0;i<9;i++)back(110+i*17.5,.600+((i*5)%4)*.022,-.070,.050,i%2?6:-5,{tone:.90,ao:.3});
  for(let i=0;i<10;i++){const a=101+i*17.6;back(a,.530+((i*7)%5)*.026+(Math.abs(a-180)>60?.09:0),-.012,.046,(i%2?1:-1)*(6+(i*3)%4),{tone:i%2?1.02:.98})}
  for(let i=0;i<6;i++){const a=112+i*27;back(a,.64+((i*3)%4)*.05,.010,.021,i%2?10:-9,{tone:1.05,k:.38,h:.010})}
  for(const S of[-1,1]){back(S*92,.78,-.02,.030,S*7,{tone:.99});back(S*98,.68,-.05,.030,-S*6,{tone:.93})}
  // 横髪: 胸の前へ落ちて, 先が内へ丸まる
  for(const S of[-1,1]){
    b.strand([[S*58,1.458,0],[S*66,1.41,.002],[S*71,1.335,-.004],[S*62,1.27,-.012],[S*53,1.222,-.012],[S*37,1.190,-.004],[S*48,1.155,.016],[S*63,1.118,.042],[S*62,1.045,.052],[S*31,1.040,.024]],{w:.0290,h:.014,k:.68,n:22,ao:.3});
    b.strand([[S*66,1.45,-.004],[S*74,1.40,-.004],[S*77,1.32,-.018],[S*68,1.265,-.024],[S*59,1.215,-.026],[S*46,1.175,-.018],[S*48,1.140,-.002],[S*51,1.100,.014],[S*56,1.060,.020],[S*66,1.040,.022]],{w:.0175,h:.008,k:.50,n:18,ao:.25,tone:.92});
    b.strand([[S*50,1.458,.002],[S*56,1.43,.005],[S*61,1.37,.004],[S*59,1.315,-.006],[S*58,1.28,-.006],[S*56,1.250,-.004],[S*45,1.222,-.010]],{w:.016,h:.007,k:.35,n:12,tone:1.03})}
  bangs(b,-.094,1.458);
}
const MAKE={astral,elfin},MAT={astral:/^hair$/,elfin:/^hairw$/};
export function buildHair(who){const b=new Build(who);MAKE[who](b);return b}
// 読みこんだモデルの髪だけを差しかえる（骨つけの後の処理・塗り・影・揺れは、前の髪と同じものがそのまま働く）
export function newHair(sc,who){if(!MAKE[who]||sc.userData.hair)return;sc.userData.hair=1;const b=buildHair(who);
  sc.traverse(m=>{if(!m.isSkinnedMesh)return;const n=m.material.name.replace(/\W.*/,''),B=m.skeleton.bones,ix=k=>B.findIndex(o=>o.name===k);
    if(MAT[who].test(n)){m.geometry=b.geometry(ix('head'),who==='elfin'?ix('hair1'):-1);return}
    if(n==='line')dropLines(m,who)})}
// 前の髪に描いてあった線（編みこみの筋など）を消す
function dropLines(m,who){const g=m.geometry,P=g.attributes.position,I=g.index,hd=m.skeleton.bones.findIndex(o=>o.name==='head'),J=g.attributes.skinIndex,W=g.attributes.skinWeight,out=[],v=V(),y0=who==='astral'?1.30:1.24,hr=m.skeleton.bones.map(o=>/^hair\d/.test(o.name));
  const own=i=>{let k=0;for(let e=1;e<4;e++)if(W.getComponent(i,e)>W.getComponent(i,k))k=e;return J.getComponent(i,k)};
  for(let i=0;i<I.count;i+=3){const a=I.getX(i);v.fromBufferAttribute(P,a);const b=own(a),az=Math.atan2(v.x,v.z-CZ)/D,r=Math.hypot(v.x,v.z-CZ),h=(b===hd||hr[b])&&v.y>y0&&r<outer(who,az,v.y)+.012&&r>outer(who,az,v.y)-.030&&LINE[who](az,v.y);if(!h)out.push(a,I.getX(i+1),I.getX(i+2))}
  g.setIndex(out)}
const LINE={astral:(az,y)=>true,elfin:(az,y)=>false};
