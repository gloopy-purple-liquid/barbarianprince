from lat import *
import json,re,subprocess,io,contextlib
T="""..M.HDH...T..SST TT....T
MTTHHDH.....SSTFFT.TTF.
MTTM.DH.TT.SSTT.F.F..FF
TTMMMHDTT.S..T...FFFTFF
T.MMTH.TT.S.TT.T.TF..T.
..M.HT..STS....T.FF....
..M.T...TSTTS.TT..F.T.T
HTTMTHTTT.TTTTTF.......
M.TH...T..THTSTF.T...HH
HTH..MT.FHH...SS.THMMMH
HHS.MMHHH.MHHM..T.STMMM
TTHM.MMHHHMM.MH..TTT.TM
.S.T.HMDDDMTM..F.......
S..THHHDDHHHTFF.T.T.SSS
FSTTMMDDDDHH..F.TTTTTSS
F.MTMDDDDHMH....ST..TSS
HHM.MMDDHDHMH.HTT.H.ST.
MM.MMMMHMMHHH.TSTH.TTF.
MMMH..MMMM.HH..TT..TFFF
MMH.HMHMHHMMH.TST..TFFF""".replace(' ','').split('\n')
for i,c in enumerate(T): assert len(c)==23,(i+1,len(c))
NAME={'.':'countryside','F':'farmland','T':'forest','H':'hills','M':'mountains','S':'swamp','D':'desert'}
P={}
for k,v in {'town':'0101 Ogon,0109 Angleae,0216 Galden,0419 Halowich,0422 Lower Drogat,0719 Brigud,0916 Erwyn,1004 Cumry,1009 Cawther,1415 Tulith,1501 Weshor,1720 Lullwyn','castle':'0323 Drogat Castle,1212 Huldra Castle,1923 Aeravir Castle',"temple":"0711 Branwyn's Temple,1021 Sulwyth Temple,1309 Donat's Temple,1805 Temple of Zhor,2018 Temple of Duffyd",'ruins':"0206 Ruins (Dead Plains),0901 Jakor's Keep,2009 Ruins of Pelgar"}.items():
    for p in v.split(','): P[p[:4]]=(k,p[5:])
oasis='0206 1409 1607 1609'.split()
roads=[]
for ch in ['0109 0208 0207 0206','0216 0317 0318 0319 0419 0520 0619 0719 0818 0817 0816 0916','0719 0819 0820 0921 1021','0419 0420 0421 0322 0323 0422','1009 1109 1208','1009 1010 1011 1112 1113 1213 1314 1414 1415 1515 1614 1714 1813','1415 1316 1317 1318 1319 1320 1420 1520 1619 1720 1819 1919 2018','1720 1820 1921 2021 2022 1923','1803 1804 1904 1905 1906 1805','2010 1911 1912']:
    h=ch.split(); roads+=[tuple(sorted(x)) for x in zip(h,h[1:])]
buf=io.StringIO()
with contextlib.redirect_stdout(buf): exec(open('rivers.py').read())
auto={(a[0]*100+a[1],b[0]*100+b[1]):v for (a,b),v in res.items()}
auto={('%04d'%a,'%04d'%b):v for (a,b),v in auto.items()}
false={('1015','1016'),('0812','0913'),('0516','0616'),('1418','1519')}
add=[tuple(x.split('-')) for x in '0202-0302 0302-0303 0302-0402 0401-0402 0915-1015 1016-1017 1017-1118 1318-1319 1401-1501 0811-0812 1813-1914 1814-1914 1814-1915 1913-1914 1913-2013'.split()]
R={e for e,v in auto.items() if v>=.6}-false
print('auto',len(R),'missed by colour, added by eye:',[e for e in add if e not in R]); R|=set(add)
xy=lambda h:(int(h[:2]),int(h[2:]))
def adj(a,b): return xy(b) in [nb(*xy(a),d) for d in DIRS]
for e in list(R)+roads: assert adj(*e),e
# river continuity: every vertex off the board edge should have degree !=1
from collections import defaultdict
deg=defaultdict(list)
for a,b in R:
    i=[nb(*xy(a),d) for d in DIRS].index(xy(b)); v=verts(*xy(a))
    for p in (v[i],v[(i+1)%6]):
        k=next((q for q in deg if math.dist(q,p)<12),p); deg[k].append(a+'-'+b)
print('river ends:',[v for v in deg.values() if len(v)==1])
H={}
for c in range(1,21):
  for r in range(1,24):
    i=f'{c:02}{r:02}'; H[i]={'terrain':NAME[T[c-1][r-1]]}
    if i in P: H[i]['site'],H[i]['name']=P[i]
    if i in oasis: H[i]['oasis']=True
amb={'0618':'farm/country','1121':'mountain/country','1310':'desert/hills','1501':'farm/country','1711':'desert/hills','1820':'forest/country','1910':'mountain/country'}
json.dump({'hexes':H,'rivers':sorted(R),'roads':sorted(set(roads)),'review':amb},open('board.json','w'),indent=1)
old={}
for m in re.finditer(r'add\((\d+), (\d+), (\w+), (\w+), "(.*?)"\)',open('/Users/yschultz/Code/barbarianprince/game/map.go').read()):
    old[f'{int(m[1]):02}{int(m[2]):02}']=(m[3].lower(),m[5])
same=sum(old.get(i,('',))[0]==h['terrain'] for i,h in H.items()); print('old terrain agrees',same,'/ 460')
for i,h in H.items():
    if 'name' in h: print(i,h['name'],'| old:',[k for k,v in old.items() if v[1] and v[1].split()[-1][:5]==h['name'].split()[-1][:5] or v[1].split(' ')[0][:4]==h['name'][:4]])
C={'countryside':'#a9c95a','farmland':'#d9a765','forest':'#2f7044','hills':'#a77f78','mountains':'#9a97c2','swamp':'#7fb5b5','desert':'#f2d675'}
W,Hh=2500,3420
o=Image.new('RGB',(W,Hh),'white'); d=ImageDraw.Draw(o); of=(270,-40)
s=lambda p:(p[0]-of[0]+50,p[1]-of[1]+20)
f=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf',22)
for i,h in H.items():
    v=[s(p) for p in verts(*xy(i))]; d.polygon(v,fill=C[h['terrain']]); d.line(v+[v[0]],fill='white',width=3)
for a,b in roads: d.line([s(center(*xy(a))),s(center(*xy(b)))],fill='#a8452c',width=12)
for a,b in R:
    i=[nb(*xy(a),q) for q in DIRS].index(xy(b)); v=verts(*xy(a)); d.line([s(v[i]),s(v[(i+1)%6])],fill='#1f6fc0',width=15)
for i,h in H.items():
    x,y=s(center(*xy(i))); d.text((x,y-52),i,fill='red' if i in amb else 'white',font=f,anchor='mm',stroke_width=2,stroke_fill='black')
    if 'site' in h:
        d.ellipse((x-16,y-16,x+16,y+16),fill='white',outline='black',width=3); d.text((x,y),h['site'][0].upper() if h['site']!='temple' else '†',fill='black',font=f,anchor='mm'); d.text((x,y+34),h['name'],fill='white',font=f,anchor='mm',stroke_width=3,stroke_fill='black')
    if h.get('oasis'): d.ellipse((x+28,y-10,x+48,y+10),fill='#1f6fc0')
o.save('board.png'); o.resize((W//2,Hh//2)).save('board_s.png')
