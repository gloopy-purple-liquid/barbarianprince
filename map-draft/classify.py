from lat import *
import json
b=json.load(open('/Users/yschultz/Code/barbarianprince/map-draft/board.json'))
a=np.asarray(im).astype(float); hsv=np.asarray(im.convert('HSV')).astype(float)
yy,xx=np.mgrid[-62:63,-70:71]
mask=(np.abs(yy)<58)&(np.abs(xx)*1.732+np.abs(yy)<118)
F={}
for h in b['hexes']:
    c,r=int(h[:2]),int(h[2:]); x,y=map(int,center(c,r)); f=[]
    Y=(y+yy)[mask]; X=(x+xx)[mask]; ok=(X>=253)&(X<2692)&(Y>=10)&(Y<3225); X,Y=X[ok],Y[ok]
    px=hsv[Y,X]; H,Sx,V=px.T; dark=V<75
    p=px[~dark&~((Sx<40)&(V>225))]
    hist,_=np.histogramdd(p,bins=(12,4,3),range=((0,256),(0,256),(0,256))); hist=np.sqrt(hist.ravel()/max(1,hist.sum()))
    F[h]=np.append(hist,[dark.mean()*1.2])
hs=list(F); X=np.array([F[h] for h in hs]); lab=np.array([b['hexes'][h]['terrain'] for h in hs])
# leave-one-out k nearest neighbours: a hex never votes for itself
D=((X[:,None]-X[None])**2).sum(-1); np.fill_diagonal(D,9)
dis=[]
for i,h in enumerate(hs):
    nn=np.argsort(D[i])[:7]; v={}
    for j in nn: v[lab[j]]=v.get(lab[j],0)+1/(D[i,j]+.02)
    s=sorted(v.items(),key=lambda t:-t[1])
    if s[0][0]!=lab[i]: dis.append((h,lab[i],s[0][0]))
print(len(hs)-len(dis),'agree;',len(dis),'differ'); print(dis)
# roads: brick-orange pixels crossing each shared edge
R={tuple(e) for e in b['roads']}; cand=[]
hh,ss,vv=hsv[...,0],hsv[...,1],hsv[...,2]
road=((hh<16)|(hh>246))&(ss>85)&(vv>135)
for h in hs:
    c,r=int(h[:2]),int(h[2:]); v=verts(c,r)
    for i,d in enumerate(DIRS):
        n=nb(c,r,d); k='%02d%02d'%n
        if not(1<=n[0]<=20 and 1<=n[1]<=23) or k<h: continue
        (ax,ay),(bx,by)=v[i],v[(i+1)%6]; nx,ny=(ax+bx)/2-center(c,r)[0],(ay+by)/2-center(c,r)[1]; L=math.hypot(nx,ny); nx/=L; ny/=L
        best=0
        for t in np.linspace(-.05,1.05,45):
            cnt=0;N=0
            for o in list(range(-20,-4))+list(range(5,21)):
                px=int(ax+(bx-ax)*t+nx*o);py=int(ay+(by-ay)*t+ny*o)
                if 0<=px<im.size[0] and 0<=py<im.size[1]: cnt+=road[py,px];N+=1
            best=max(best,cnt/max(1,N))
        cand.append(((h,k),best))
print('roads weakly seen:',[(e,round(s,2)) for e,s in cand if e in R and s<.7])
print('orange but not a road:',[(e,round(s,2)) for e,s in cand if e not in R and s>=.7])
open('dis.json','w').write(json.dumps(dis))
