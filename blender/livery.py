"""Original kart, helmet and banner artwork."""
from PIL import Image,ImageDraw,ImageFont
import os,random
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));F='/usr/share/fonts/opentype/inter/InterDisplay-%s.otf'
def ft(s,w='BlackItalic'):return ImageFont.truetype(F%w,s)
TEAMS=[dict(n=7,a='#d91e2a',b='#f4f4f2',c='#15171c',d='#ffc400',name='Halden'),dict(n=23,a='#0f62d6',b='#f2f4f7',c='#0b1430',d='#ff6a13',name='Moreau'),
 dict(n=11,a='#f08a00',b='#17181b',c='#17181b',d='#ffffff',name='Okafor'),dict(n=44,a='#0a8f86',b='#f4f4f2',c='#0c2427',d='#d7f205',name='Lindqvist'),
 dict(n=88,a='#f3f3f0',b='#d61f69',c='#23242a',d='#23242a',name='Tanaka'),dict(n=5,a='#6a2bd1',b='#ffffff',c='#1b1230',d='#ffd000',name='Ferro'),
 dict(n=31,a='#ffd400',b='#1a1a1c',c='#1a1a1c',d='#d91e2a',name='Brandt'),dict(n=62,a='#23262d',b='#c8ccd2',c='#101216',d='#e6352b',name='Silva')]
def txt(d,xy,s,size,fill,anchor='mm',w='BlackItalic'):d.text(xy,s,font=ft(size,w),fill=fill,anchor=anchor)
def plate(d,cx,cy,w,h,n,t):
    d.rounded_rectangle((cx-w/2,cy-h/2,cx+w/2,cy+h/2),14,fill='#ffd31a',outline='#111',width=4);txt(d,(cx,cy),str(n),int(h*(.86 if n<10 else .74)),'#111',w='Black')
def swoosh(d,x,y,w,h,t,flip):
    X=(lambda u:x+w*(1-u)) if flip else (lambda u:x+w*u)
    P=lambda pts,c:d.polygon([(X(a),y+h*b) for a,b in pts],fill=c)
    d.rectangle((x,y,x+w,y+h),fill=t['a'])
    P([(0,1),(0,.72),(.35,.66),(.72,.3),(1,.18),(1,1)],t['c']);P([(0,.72),(.35,.66),(.72,.3),(1,.18),(1,.08),(.70,.2),(.33,.56),(0,.62)],t['b'])
    P([(.72,.3),(1,.18),(1,.26),(.75,.37)],t['d'])
def livery(i,S=1024):
    t=TEAMS[i];im=Image.new('RGB',(S,S),t['a']);d=ImageDraw.Draw(im)
    for y,fl in((0,False),(300,True)):      # left pod reads front-to-rear, right pod rear-to-front
        swoosh(d,0,y,1024,300,t,fl);m=(lambda u:1024-u) if fl else (lambda u:u)
        plate(d,m(745),y+130,190,160,t['n'],t);txt(d,(m(345),y+102),'KERBSIDE',88,t['b'] if t['b']!=t['a'] else '#111')
        d.rectangle((0,y+286,1024,y+300),fill='#0c0c0e')
    d.rectangle((0,600,400,1024),fill=t['a']);d.polygon([(0,600),(150,600),(70,1024),(0,1024)],fill=t['c']);d.polygon([(400,600),(250,600),(330,1024),(400,1024)],fill=t['c'])
    d.polygon([(150,600),(168,600),(88,1024),(70,1024)],fill=t['b']);d.polygon([(250,600),(232,600),(312,1024),(330,1024)],fill=t['b'])
    plate(d,200,770,210,170,t['n'],t);txt(d,(200,905),t['name'].upper(),30,t['b'] if t['a']!='#f3f3f0' else '#111');txt(d,(200,648),'VOLTRA',26,t['b'] if t['a']!='#f3f3f0' else '#111')
    d.rectangle((400,600,1024,820),fill=t['c']);d.polygon([(400,600),(1024,600),(1024,680),(712,790),(400,680)],fill=t['a'])
    d.line([(400,690),(712,800),(1024,690)],fill=t['b'],width=14);txt(d,(712,680),'TORQLUBE',76,'#fff' if t['a']!='#f3f3f0' else '#111')
    d.rectangle((400,820,1024,1024),fill=t['c']);d.rectangle((400,836,1024,850),fill=t['a']);d.rectangle((400,990,1024,1006),fill=t['a'])
    plate(d,712,920,150,120,t['n'],t);txt(d,(520,920),'KERBSIDE',38,'#fff');txt(d,(905,920),'VOLTRA',44,'#fff')
    # scuffs and road grime
    r=random.Random(i);ov=Image.new('L',(S,S),0);o=ImageDraw.Draw(ov)
    for _ in range(420):
        x,y=r.random()*S,r.random()*S;l=r.random()**3*60+3;o.line((x,y,x+l,y+r.uniform(-4,4)),fill=r.randint(20,110),width=1)
    im.paste(Image.new('RGB',(S,S),'#8a8580'),mask=ov);return im
def helmet(i):
    t=TEAMS[i];S=512;im=Image.new('RGB',(1024,S),t['b']);d=ImageDraw.Draw(im)   # u=azimuth (centre=front), v=elevation
    d.rectangle((0,330,1024,512),fill=t['c']);d.rectangle((0,0,1024,95),fill=t['a'])
    for s in(1,-1):
        X=lambda u:512+s*u
        d.polygon([(X(190),330),(X(300),330),(X(430),110),(X(300),110)],fill=t['a']);d.polygon([(X(310),330),(X(350),330),(X(480),110),(X(440),110)],fill=t['d'])
        txt(d,(X(270),385),'VOLTRA',40,'#fff')
    d.rectangle((0,322,1024,334),fill=t['d']);d.rectangle((492,0,532,130),fill=t['d']);txt(d,(60,215),str(t['n']),90,t['c'] if t['b']!=t['c'] else '#fff');return im
BAN=[('KERBSIDE','#d91e2a','#fff'),('TORQLUBE','#101318','#ffc400'),('VOLTRA','#0f62d6','#fff'),('HALDEN KARTS','#f4f4f2','#111'),('APEX OPTICS','#0a6b52','#fff'),('REDFORD TYRES','#ffd31a','#111')]
def suit(i):
    # lookup texture: u = distance across the limb stripe (-.1..+.1 m), v = height above the chest band (-.1..+.1 m)
    t=TEAMS[i];S=512;im=Image.new('RGB',(S,S),'#26272b');d=ImageDraw.Draw(im);X=lambda m:(m+.1)/.2*S;Y=lambda m:S-(m+.1)/.2*S
    d.rectangle((X(-.011),0,X(.011),S),fill='#e4e4e0');d.rectangle((X(.011),0,X(.015),S),fill=t['a'])
    d.rectangle((0,Y(.0),S,Y(-.026)),fill=t['a']);d.rectangle((0,0,S,Y(0)),fill='#dedfdc');d.rectangle((0,0,S,Y(.088)),fill='#1c1d20');return im
def glove(i):
    # u = radial distance from the rim (-.05..+.10), v = toward the cuff (-.08..+.12)
    t=TEAMS[i];im=Image.new('RGB',(300,400),t['a'] if t['a']!='#23262d' else '#8d939c');d=ImageDraw.Draw(im);Y=lambda m:400-(m+.08)*2000;X=lambda m:(m+.05)*2000
    d.rectangle((0,Y(.012),300,Y(.004)),fill='#eee');d.rectangle((0,0,300,Y(.052)),fill='#17181b');d.rectangle((0,Y(.060),300,Y(.056)),fill='#eee');d.rectangle((0,0,X(.018),400),fill='#17181b');return im
def banners():
    im=Image.new('RGB',(1024,1024));d=ImageDraw.Draw(im);h=1024/6
    for i,(s,b,f) in enumerate(BAN):
        d.rectangle((0,i*h,1024,i*h+h),fill=b);sz=130
        while ft(sz).getlength(s)>900:sz-=4
        txt(d,(512,i*h+h/2),s,sz,f)
    return im
if __name__=='__main__':
    A=ROOT+'/assets/'
    for i in range(8):livery(i).save(A+f'livery{i}.jpg',quality=88);helmet(i).save(A+f'helmet{i}.jpg',quality=88);suit(i).save(A+f'suit{i}.png');glove(i).save(A+f'glove{i}.png')
    banners().save(A+'banners.jpg',quality=88)
    s=Image.new('RGB',(1536,768));[s.paste(livery(i).resize((384,384)),(i%4*384,i//4*384)) for i in range(8)];s.save(ROOT+'/out/liv.png')
