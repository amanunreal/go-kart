"""Soundtrack for the film, synthesised from the recorded kart speeds (same exhaust model as the game)."""
import json,numpy as np,wave,sys
sys.path.insert(0,'blender')
SHOTS=eval([l for l in open('blender/anim.py') if l.startswith('SHOTS=')][0].split('=',1)[1].split('#')[0]);R=json.load(open('out/race.json'));sr=44100;out=[];rng=np.random.RandomState(1)
ref=9000;per=sr*60/ref;N=48;L=int(round(per*N));d=np.zeros(L)
for k in range(N):
    n=int(per*4);t=np.arange(n)/sr;v=sum(g*np.exp(-t*w*3.14)*np.sin(6.283*f*t+rng.rand()*.25) for f,w,g in((310,90,.9),(760,170,.75),(1480,260,.55),(2650,420,.34),(4300,700,.16)))+(rng.rand(n)-.5)*.5*np.exp(-t*900);np.add.at(d,(int(round(k*per))+np.arange(n))%L,v*(1+(rng.rand()-.5)*.22))
d=np.tanh(d/abs(d).max()*2.2)*.8
near={0:(.5,1),1:(.35,1),2:(.9,.35),3:(.7,.5),4:(.4,1)}
for s,(a,b) in enumerate(SHOTS):
    n=int((b-a)/24*sr);x=np.zeros((n,2));tt=np.linspace(a,b-1,n)
    for i in range(6):
        v=np.interp(tt,range(a,b),[R[f]['k'][i][12] for f in range(a,b)]);sl=np.gradient(v)*sr;rpm=np.maximum(v/.141*60/6.283*7.35,7000);ph=np.cumsum(rpm/ref)+rng.rand()*L;load=np.clip(.6+sl*.06,.3,1);load=np.convolve(load,np.ones(2000)/2000,'same')
        px=np.array([R[f]['k'][i][:2] for f in range(a,b)]);own=px[len(px)*2//3] if s in(0,1,4) else None
        if own is not None:
            lead=np.array(R[a+(b-a)*3//4]['k'][0][:2]);D=np.hypot(*(np.c_[np.interp(tt,range(a,b),px[:,0]),np.interp(tt,range(a,b),px[:,1])]-lead).T);g=6/(6+D);rv=np.gradient(D)*sr;rv=np.convolve(rv,np.ones(3000)/3000,'same');ph=np.cumsum(rpm/ref*(1-np.clip(rv,-40,40)/343))+i*999
        else:
            me=np.array([sorted(R[f]['k'],key=lambda k:-k[11])[1 if s==2 else 2][:2] for f in range(a,b)]);D=np.hypot(*(np.c_[np.interp(tt,range(a,b),px[:,0]-me[:,0]),np.interp(tt,range(a,b),px[:,1]-me[:,1])]).T);g=4/(4+D)
        w=np.interp(ph%L,np.arange(L),d)*g*load;pan=.5+.12*(i-2.5)/2.5;x+=np.c_[w*(1-pan),w*pan]*2
    wn=rng.normal(size=n);wn=np.convolve(wn,np.ones(40)/40,'same');x+=wn[:,None]*.22;e=np.minimum(1,np.minimum(np.arange(n),np.arange(n)[::-1])/(sr*.02));out.append(x*e[:,None])
x=np.concatenate(out);x=np.tanh(x*.55)*.8;x*=np.minimum(1,np.arange(len(x))[::-1]/(sr*.8))[:,None];w=wave.open('out/film.wav','wb');w.setnchannels(2);w.setsampwidth(2);w.setframerate(sr);w.writeframes((x*32000).astype('<i2').tobytes());w.close();print(len(x)/sr,'s peak',abs(x).max(),'rms',(x**2).mean()**.5)
