"""Offline edit of CC0 recordings. Run in the source directory with NumPy and ffmpeg."""
import numpy as np, subprocess as sp, json, wave, hashlib, pathlib as pl, os
here=pl.Path(__file__).resolve().parent
out=here.parent/'pip/public/audio/club'
ff=os.environ.get('FFMPEG','ffmpeg')
sources={}
def read(f,filters='highpass=f=75'):
    sources[f]=hashlib.sha256(pl.Path(f).read_bytes()).hexdigest()
    return np.frombuffer(sp.check_output([ff,'-v','error','-i',f,'-af',filters,'-ac','1','-ar','24000','-f','f32le','-']),np.float32).copy()
def norm(x,peak=1):
    return x*peak/np.max(abs(x))
def fade(x):
    n=min(480,len(x)//4)
    x=x.copy()
    x[:36]*=np.linspace(0,1,36)
    x[-n:]*=np.linspace(1,0,n)
    return x
def trim(x):
    i=np.where(abs(x)>max(abs(x))*.035)[0]
    return norm(fade(x[max(0,i[0]-240):i[-1]+1800]))
def k(name,n):return trim(read(f'pack/Audio/{name}-{n}.ogg'))
def mix(*parts):
    x=np.zeros(max(t*24+len(a) for t,a,g in parts))
    for t,a,g in parts:x[t*24:t*24+len(a)]+=a*g
    return norm(x)
def speed(x,rate):return np.interp(np.arange(0,len(x),rate),np.arange(len(x)),x)
def cut(a,start,end):return norm(fade(a[start*24:end*24]))
index={}
def bank(name,clips):
    pcm=[]
    for cue,variants in clips.items():
        index[cue]=[]
        for x in variants:
            # Limit short-term energy as well as the sample peak.
            rms=max(np.sqrt(np.mean(chunk**2)) for chunk in np.array_split(x,max(1,len(x)//1920)))
            x=fade(x)*min(.74,.135/rms)
            index[cue].append([len(pcm),len(x)])
            pcm.extend(x);pcm.extend([0]*840)
    with wave.open(str(out/(name+'.wav')),'wb') as w:
        w.setparams((1,2,24000,0,'NONE',''))
        w.writeframes((np.array(pcm)*32767).astype('<i2').tobytes())
finger=read('1428.mp3','highpass=f=95,lowpass=f=5200')
taps=[cut(finger,n-10,n+42) for n in [1170,1690,2215,3255,3735,4185,5210,6210]]
check=[mix((0,taps[i],1),(gap,taps[i+4],.82)) for i,gap in enumerate([124,151,137,166])]
lay=[k('chip-lay',i) for i in range(1,4)]
clink=[k('chips-collide',i) for i in range(1,5)]
stack=[k('chips-stack',i) for i in range(1,7)]
handle=[k('chips-handle',i) for i in [1,3,4,5,6]]
drop,raisechip,riff=[trim(read(n+'.flac')) for n in ['drop','raise','shuffle']]
slide=[k('card-slide',i) for i in [1,2,3,5]]
shove=[k('card-shove',i) for i in range(1,5)]
place=[k('card-place',i) for i in range(1,5)]
shuffle=trim(read('shuffle.wav'))
fan=trim(k('card-fan',1))
bridge=trim(read('shuffleandbridge.wav'))
bank('cards',dict(fold=shove,deal=slide,flip=place,shuffle=[shuffle,bridge,fan]))
calls=[];bets=[];raises=[];allins=[];wins=[]
for i in range(4):
    drag=speed(shove[i],.82+i*.035)
    calls.append(mix((0,clink[i],.78),(43+i*7,lay[i%3],1)))
    bets.append(mix((0,drag,.43),(94+i*9,stack[i],.88),(148+i*7,clink[i],.76)))
    raises.append(mix((0,handle[i%3],.6),(65,drag,.38),(123,stack[i+1],1),(166+i*12,raisechip,.7),(201+i*12,clink[i],.63)))
    allins.append(mix((0,drag,.5),(20,handle[3],.65),(65,speed(riff,.92+i*.04),.84),(115,stack[i],.72),(254,clink[i],1),(315+i*10,drop,.57)))
    wins.append(mix((0,handle[4],.7),(24,speed(drag,.7),.45),(115,stack[i+2],.84),(225,handle[i%3],.6),(310+i*20,lay[i%3],1)))
bank('chips',dict(check=check,call=calls,bet=bets,raiseBet=raises,allin=allins,sweep=wins))
room=read('2387.mp3','highpass=f=95,lowpass=f=4300')[24*24000:40*24000]
u=np.linspace(0,np.pi/2,24000)
room[:24000]=room[:24000]*np.sin(u)+room[-24000:]*np.cos(u)
room=norm(room[:-24000],.38)
sp.run([ff,'-v','error','-y','-f','f32le','-ar','24000','-ac','1','-i','-','-b:a','64k',str(out/'room.mp3')],input=room.astype('<f4').tobytes(),check=True)
(here.parent/'pip/src/lib/clubClips.json').write_text(json.dumps(index,indent=2)+'\n')
(here/'sources.sha256').write_text(''.join(f'{h}  {f}\n' for f,h in sorted(sources.items())))
