"""Uygulama simgeleri: cikti/simge.png'yi yeşil çuha zemine oturtur (web ve Android)"""
from PIL import Image, ImageDraw
import numpy as np, os
BU=os.path.dirname(os.path.abspath(__file__)); R=os.path.join(BU,'..','..','')
S=1024
src=Image.open(os.path.join(BU,'cikti','simge.png')).convert('RGBA')
yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S
d=np.sqrt((xx-.5)**2+(yy-.34)**2*1.15); t=np.clip(d/.78,0,1)[...,None]
a,b,c=(np.array(k,np.float32) for k in ([52,178,116],[15,98,60],[5,44,27]))
z=np.where(t<.5,a+(b-a)*(t/.5),b+(c-b)*((t-.5)/.5)); Z=Image.fromarray(z.clip(0,255).astype(np.uint8)).convert('RGBA')
def koy(zemin,o):
    n=int(S*o); i=src.resize((n,n),Image.LANCZOS); q=zemin.copy(); q.alpha_composite(i,((S-n)//2,(S-n)//2)); return q
def yuvarlak(ic,**k):
    m=Image.new('L',(S*2,S*2),0); ImageDraw.Draw(m).rounded_rectangle(ic,**k); return m.resize((S,S),Image.LANCZOS)
tam=koy(Z,1.0); k=yuvarlak((12,12,S*2-13,S*2-13),radius=S*2*.219,outline=255,width=16)
isik=np.zeros((S,S,4),np.uint8); isik[...,:3]=255; isik[...,3]=(np.asarray(k)*np.linspace(.5,.08,S)[:,None]).astype(np.uint8); tam.alpha_composite(Image.fromarray(isik)); tam.putalpha(yuvarlak((0,0,S*2-1,S*2-1),radius=S*2*.225,fill=255))
A='app/src/main/res/mipmap-xxxhdpi/'
for ad,i,n in (('web/icon-192.png',tam,192),('web/icon-512.png',tam,512),('web/icon-maske.png',koy(Z,.72).convert('RGB'),512),(A+'ic_launcher.png',tam,192),(A+'ic_launcher_background.png',Z.convert('RGB'),432),(A+'ic_launcher_foreground.png',koy(Image.new('RGBA',(S,S),(0,0,0,0)),.66),432)):
    i.resize((n,n),Image.LANCZOS).save(R+ad,optimize=True); print(ad,os.path.getsize(R+ad)//1024,'KB')
