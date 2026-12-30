from PIL import Image, ImageDraw, ImageFont
import numpy as np, math
im=Image.open('/Users/yschultz/Code/barbarianprince/sources/barbarianprince_onepiecemap.jpg').convert('RGB')
def center(c,r):
    return 425+122.05*(c-2), 137-0.53*(c-1)+141*(r-2)+70.5+(70.5 if c%2==0 else 0)
def verts(c,r):
    x,y=center(c,r); R=81.4
    return [(x-R/2,y-70.5),(x+R/2,y-70.5),(x+R,y),(x+R/2,y+70.5),(x-R/2,y+70.5),(x-R,y)]
DIRS=['N','NE','SE','S','SW','NW']
def nb(c,r,d):
    o=c%2
    return {'N':(c,r-1),'S':(c,r+1),'NE':(c+1,r-1 if o else r),'SE':(c+1,r if o else r+1),'NW':(c-1,r-1 if o else r),'SW':(c-1,r if o else r+1)}[d]
