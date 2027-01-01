# 刃を進む向きへ立てる回転を、コマごとに選ぶ（動的計画法）。「前」は今のずれ、「→」は計算後のずれ（度、判定が出ていて速いコマだけ）。出力 /tmp/edge_out.json を js/view/hasuji.js の表へ
import json,numpy as np
D=json.load(open('/tmp/edge.json'));out={}
for id,d in D.items():
    O=d['O'];T=[o[0] for o in O];P=[];X=[];Y=[];A=[]
    for o in O:
        m=np.array(o[3]).reshape(4,4).T; ori=m@np.array([0,0,0,1]);tip=m@np.array([0,-.03,1.05,1]);mid=m@np.array([0,-.03,.6,1]);off=np.array([o[1],o[2],0])
        P.append((tip[:3]-off,mid[:3]-off));X.append(m[:3,0]);Y.append(m[:3,1])
    n=len(O);want=np.zeros(n);w=np.zeros(n);sp=np.zeros(n)
    for i in range(n):
        a,b=max(0,i-1),min(n-1,i+1);dt=max(1,b-a);v=((P[b][0]-P[a][0])*.5+(P[b][1]-P[a][1])*.5)/dt
        vx,vy=v@X[i],v@Y[i];s=np.hypot(vx,vy);sp[i]=s;want[i]=np.degrees(np.arctan2(-vx,vy))-np.degrees(O[i][4])
        on=any(f0-1<=T[i]<=f1+1 for f0,f1 in d['hits']);w[i]=min(s,.5)/.5*(5 if on else .4)*(s>.06)
    G=np.arange(-156,157,4.);N=len(G);cost=np.zeros((n,N));
    for i in range(n): cost[i]=w[i]*np.sin(np.radians(G-want[i]))**2*9+.10*(G/90)**2+(0 if 3<=i<n-7 else 6*(G/40)**2*(1 if i<2 or i>n-3 else .25))
    Dg=(G[:,None]-G[None,:]);tr=(Dg/34)**2*.5+np.maximum(0,np.abs(Dg)-44)**2*.05
    C=cost[0].copy();B=[]
    for i in range(1,n):
        t=C[:,None]+tr;b=t.argmin(0);B.append(b);C=t.min(0)+cost[i]
    k=C.argmin();path=[k]
    for b in B[::-1]: k=b[k];path.append(k)
    r=G[path[::-1]];r=np.convolve(np.pad(r,1,'edge'),[.25,.5,.25],'valid')
    err=lambda q:np.degrees(np.arcsin(np.abs(np.sin(np.radians(q-want)))))
    fast=[i for i in range(n) if any(f0<=T[i]<=f1 for f0,f1 in d['hits']) and sp[i]>.25*sp.max()]
    print(id.ljust(9),'前',np.round(err(np.zeros(n))[fast]).astype(int),'→',np.round(err(r)[fast]).astype(int),' 回す',int(r.min()),int(r.max()),'最速',int(np.abs(np.diff(r)).max()))
    out[id]=[T[0],[int(round(x)) for x in r]]
json.dump(out,open('/tmp/edge_out.json','w'))
