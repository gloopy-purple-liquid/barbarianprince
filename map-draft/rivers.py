from lat import *
a=np.asarray(im.convert('HSV')).astype(int)
res={}
for c in range(1,21):
  for r in range(1,24):
    v=verts(c,r); x,y=center(c,r)
    for i,d in enumerate(DIRS[:3]+DIRS[3:]):
      n=nb(c,r,d)
      if not(1<=n[0]<=20 and 1<=n[1]<=23) or n<(c,r): continue
      (ax,ay),(bx,by)=v[i],v[(i+1)%6]
      nx,ny=(ax+bx)/2-x,(ay+by)/2-y; L=math.hypot(nx,ny); nx/=L;ny/=L
      hit=0;N=0
      for t in np.linspace(.12,.88,30):
        b=0
        for o in range(-14,15):
          px=int(ax+(bx-ax)*t+nx*o); py=int(ay+(by-ay)*t+ny*o)
          if 0<=px<im.size[0] and 0<=py<im.size[1]:
            h,s,vv=a[py,px]
            if 125<=h<=165 and s>110 and 60<vv: b+=1
        hit+=b>=6; N+=1
      res[(c,r),n]=hit/N
for k,v in sorted(res.items(),key=lambda k:-k[1]):
  if v>.25: print('%02d%02d-%02d%02d %.2f'%(*k[0],*k[1],v),end=' | ')
