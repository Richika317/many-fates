# 手の内: こぶし（剣の枠の −Y）が剣の進む方へ先に向くように、剣の軸まわりの「手ごと」の回し ψ と、ひじの回し σ を 1 コマずつ選ぶ（動的計画法）
# 人の範囲は、こぶしの向きより先に守る（TWIST・BEND の重み）
# 人の範囲: 手首の曲げ 90 度（柄を手のひらに斜めに通す 40 度を引くと 55 度前後）、前腕のひねり 90 度、ひじは体の中に入らない・顔の前に来ない・背中側へ引きすぎない（マントを突き抜ける）。遅い所（構え・戻り）で回し、斬る間はほとんど回さない
# 入力 /tmp/te_in.json（tools/tenouchi.mjs <出力先> raw）→ 表 js/view/tenouchi_hyo.js
import json,numpy as np,os
CH=os.environ.get('CH','astral')   # CH=elfin: 杖は軸のまわりに回しても同じ見た目なので、こぶしの向きは問わず、手首と前腕の楽さだけで決める
J=json.load(open('/tmp/te_in.json' if CH=='astral' else f'/tmp/te_in_{CH}.json'));B=['armR','foreR','handR','weaponR','palmR','fgR11','fgR21','fgR22','fgR41','chest','head']
M=lambda a:np.array(a).reshape(4,4).T
n_=lambda v:v/max(1e-9,np.linalg.norm(v))
def rot(a,t):
    a=n_(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
def ali(a,b):
    a,b=n_(a),n_(b);c=np.cross(a,b);s=np.linalg.norm(c);return np.eye(3) if s<1e-8 else rot(c,np.arctan2(s,a@b))
R0={k:M(v) for k,v in J['rest'].items()};fr=n_(R0['handR'][:3,3]-R0['foreR'][:3,3]);FL=np.linalg.inv(R0['handR'][:3,:3])@fr   # 手の骨から見た、まっすぐな時の前腕の向き
HC=np.linalg.inv(R0['head'][:3,:3])@np.array([0,.09,.03]) if 'head' in R0 else np.array([0,.09,.03])   # 頭の骨から見た顔のまん中。ひじと前腕を顔の前に置かない
PS=np.arange(-360,361,8.);SG=np.arange(-84,85,12.);ROLLOK={'dspecial','nspecial'} if CH=='astral' else set()   # 2027-01-02: 弱 1〜3 も入れた（手首が 137 度折れていて、本人に「人間では不可能」と言われた）
FRONT={'utilt'}   # 戻りで、ひじを体の前へ通す技（背中を通すとマントを突き抜ける）
out={};bad=[]
def solve(id,O,hits,total):
    n=len(O);T=[o['t'] for o in O];m=[{k:M(a) for k,a in zip(B,o['m'])} for o in O];off=[np.array([o['x'],o['y'],0]) for o in O]
    P=lambda i,k:m[i][k][:3,3]-off[i];W=[x['weaponR'][:3,:3] for x in m]
    tip=[P(i,'weaponR')+W[i]@np.array([0,0,1.05]) for i in range(n)];mid=[P(i,'weaponR')+W[i]@np.array([0,0,.6]) for i in range(n)]
    want=np.zeros(n);w=np.zeros(n);sp=np.zeros(n);C=np.zeros((n,len(PS),len(SG)));BD=np.zeros_like(C);TW=np.zeros_like(C)
    for i in range(n):
        a,b=max(0,i-1),min(n-1,i+1);v=((tip[b]-tip[a])+(mid[b]-mid[a]))*.5/max(1,b-a);d=W[i][:,2];vx,vy=v@W[i][:,0],v@W[i][:,1];s=np.hypot(vx,vy);sp[i]=s
        want[i]=np.degrees(np.arctan2(vx,-vy));on=any(f0-1<=T[i]<=f1+1 for f0,f1 in hits);w[i]=min(s,.4)/.4*(9 if on else .5)*(s>.05)*(CH=='astral')
        S,E,H,G=P(i,'armR'),P(i,'foreR'),P(i,'handR'),P(i,'weaponR');l1,l2=np.linalg.norm(E-S),np.linalg.norm(H-E);Hq=m[i]['handR'][:3,:3];ch=m[i]['chest'][:3,:3];c0=P(i,'chest');hd=P(i,'head')+m[i]['head'][:3,:3]@HC
        ax=np.cross(E-S,H-E);ax=n_(ax) if np.linalg.norm(ax)>1e-5 else np.array([0,0,1.])
        for p,ps in enumerate(PS):
            R=rot(d,np.radians(ps));Hn=G+R@(H-G);D=np.linalg.norm(Hn-S);far=max(0,D-(l1+l2)*.998);DD=min(D,(l1+l2)*.998)
            al=np.arccos(np.clip((l1*l1+DD*DD-l2*l2)/(2*l1*DD),-1,1));u=n_(Hn-S);hx=ali(H-S,Hn-S)@ax;El=S+l1*(rot(hx,-al)@u);Hq2=R@Hq
            for q,sg in enumerate(SG):
                E2=S+rot(u,np.radians(sg))@(El-S);f=n_(Hn-E2);bend=np.degrees(np.arccos(np.clip((Hq2@FL)@f,-1,1)))
                # ひねり: 親指の側（剣先の側）が、ひじの曲がる内側を向くのが楽な形
                ref=S-E2;ref=ref-f*(ref@f);sb=np.linalg.norm(ref)/l1;th=d-f*(d@f);tw=0
                if np.linalg.norm(th)>.15 and sb>.15: tw=np.degrees(np.arctan2(np.cross(n_(ref),n_(th))@f,n_(ref)@n_(th)))
                lo=ch.T@(E2-c0);inb=max(0,.11-np.hypot(lo[0]/1.25,lo[2])) if -.3<lo[1]<.32 else 0
                face=max(0,.20-np.linalg.norm(E2-hd))+max(0,.17-np.linalg.norm((E2+Hn)/2-hd))
                BD[i,p,q]=bend;TW[i,p,q]=tw if sb>.3 else 0;C[i,p,q]=(max(0,bend-84)/9)**2*1.6+(max(0,bend-52)/40)**2*.9+(max(0,abs(tw)-78)/20)**2*min(1,sb*1.6)*1.6+(abs(tw)/90)**2*.25*min(1,sb*1.6)+(sg/70)**2*.35+inb*40+((max(0,-lo[2]-.07)/.06*max(0,min(1,(.34-abs(lo[0]))/.10)))**2*(.15 if on else 3.) if id.split()[0] in FRONT else (max(0,-lo[2]-.10)/.08)**2*(.15 if on else .8))+face*30+(far/.03)**2*2
        C[i]+=w[i]*(1-np.cos(np.radians(PS-want[i])))[:,None]
        if i<1 or i>=n-1: C[i]+=((PS/25)**2*3)[:,None]+((SG/25)**2*3)[None,:]
        # 1 周まわした形は元と同じ。終わりでは 0 と ±360 を同じに扱う
        if i>=n-1: C[i]=np.where((np.abs(np.abs(PS)-360)<1)[:,None],C[i][len(PS)//2][None,:],C[i])
    dp=np.abs(PS[:,None]-PS[None,:]);ds=np.abs(SG[:,None]-SG[None,:]);S_=sp/max(.2,sp.max())
    F=C[0].copy();BK=[]
    for i in range(1,n):
        k=1+2.5*S_[i];tp=(dp/34)**2*.35*k+np.maximum(0,dp-48)**2*.05;ts=(ds/24)**2*.35+np.maximum(0,ds-36)**2*.05
        a=F[:,None,:]+tp[:,:,None];ia=a.argmin(0);a=a.min(0);b=a[:,:,None]+ts[None,:,:];ib=b.argmin(1);b=b.min(1);BK.append((ia,ib));F=b+C[i]
    p,q=np.unravel_index(F.argmin(),F.shape);path=[(p,q)]
    for ia,ib in BK[::-1]: q0=ib[p,q];p0=ia[p,q0];p,q=p0,q0;path.append((p,q))
    path=path[::-1];ps=np.array([PS[a] for a,_ in path]);sg=np.array([SG[b] for _,b in path]);bd=np.array([BD[i][a][b] for i,(a,b) in enumerate(path)]);tt=np.abs(np.array([TW[i][a][b] for i,(a,b) in enumerate(path)]))
    sm=lambda r:np.convolve(np.pad(r,1,'edge'),[.25,.5,.25],'valid');ps,sg=sm(ps),sm(sg)
    fast=[i for i in range(n) if any(f0<=T[i]<=f1 for f0,f1 in hits) and sp[i]>.25*sp.max()] or [n//2];z=len(PS)//2;y=len(SG)//2
    k0=np.cos(np.radians(-want))[fast];k1=np.cos(np.radians(ps-want))[fast]
    print(f"{id:9} こぶし先 前{k0.mean():5.2f} 最小{k0.min():5.2f} → {k1.mean():5.2f} 最小{k1.min():5.2f} | 曲げ 前{BD[fast,z,y].max():4.0f} → {bd[fast].max():4.0f} 全体{bd.max():4.0f} | ひねり最大{tt.max():4.0f} 90超{(tt>90).sum():2d}コマ | ψ {ps.min():4.0f}..{ps.max():4.0f} 1コマ{np.abs(np.diff(ps)).max():3.0f} 斬る間{max([abs(ps[i]-ps[i-1]) for i in fast if i] or [0]):3.0f} | ひじ {sg.min():3.0f}..{sg.max():3.0f}")
    full=[0]*(T[0]-1);return [full+[int(round(x)) for x in ps],full+[int(round(x)) for x in sg]]
if __name__=='__main__':
    import sys;ONLY=sys.argv[1:]   # 技の名前を並べると、その技だけ計算して結果を見せる（表は書かない）
    for id,d in J['res'].items():
        if (id not in ONLY) if ONLY else (id in ROLLOK): continue
        out[id]={s:solve(id+' '+s,d[s],d['hits'],d['total']) for s in 'rl'}
    if ONLY: sys.exit(json.dump(out,open('/tmp/te_out.json','w')))
    o=',\n'.join(f"  {k}: {{r: {json.dumps(v['r'],separators=(',',':'))}, l: {json.dumps(v['l'],separators=(',',':'))}}}" for k,v in out.items())
    open(os.path.join(os.path.dirname(__file__),'../js/view/tenouchi_hyo.js' if CH=='astral' else f'../js/view/tenouchi_{CH}.js'),'w').write('// tools/tenouchi.py が書いた表。技: {r: 右向き, l: 左向き} = [手の回し（度）, ひじの回し（度）]。1 コマ目から\nexport const HYO = {\n'+o+'\n};\n')
