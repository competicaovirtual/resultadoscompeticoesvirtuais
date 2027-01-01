# Ciclos médios de passada a partir da CMU Motion Capture Database (mocap.cs.cmu.edu), em séries de Fourier, no referencial do corredor: frente -x, cima y, esquerda +z
import sys,glob,json,base64;sys.path.insert(0,'/home/claude/mocap')
from le import le
import numpy as np
from scipy.ndimage import gaussian_filter1d as gs
GR={'anda':['35_01','35_02','35_03','07_01','07_02'],'trota':['16_35','16_36','16_55','16_56','02_03'],'corre':['35_17','35_18','35_19','35_20','35_21','35_22','35_23','35_24','35_25','35_26'],'rapido':['09_01','09_02','09_03','09_04','09_05','09_06','09_07','09_08','09_09','09_11']}
H=7
ROT=[('pel','Hips'),('sp1','LowerBack'),('sp2','Spine'),('che','Spine1'),('neck','Neck1'),('head','Head')]
SEG=[('cla','Shoulder','Arm'),('ua','Arm','ForeArm'),('fa','ForeArm','Hand'),('hand','Hand','HandIndex1'),('th','UpLeg','Leg'),('sh','Leg','Foot'),('foot','Foot','ToeBase')]
out={}
for g,fs in GR.items():
    cic=[];vs=[];Ts=[]
    for f in fs:
        p=glob.glob(f'/home/claude/mocap/r/**/{f}.bvh',recursive=True)[0];N,X,G,dt=le(p);X=X[:,1:];G=G[:,1:];I=N.index;X=gs(X,1.2,axis=1)
        leg=(np.linalg.norm(X[I('LeftLeg')]-X[I('LeftUpLeg')],axis=1).mean()+np.linalg.norm(X[I('LeftFoot')]-X[I('LeftLeg')],axis=1).mean());X=X/leg
        r=X[0];n=len(r);d=(r[-1]-r[0]);d[1]=0;d/=np.linalg.norm(d)
        Bw=np.array([-d,[0,1,0],np.cross(d,[0,1,0])*-1])   # linhas: eixos do app em coordenadas do mundo
        # esquerda = cima x frente
        Bw[2]=np.cross([0,1,0],d);Br=np.array([[0,0,-1.],[0,1,0],[1,0,0]])
        Y=np.einsum('ij,anj->ani',Bw,X);Rr=np.einsum('ij,anjk,lk->anil',Bw,G,Br)
        for lado in(0,1):
            LR=('Left','Right') if lado==0 else ('Right','Left');sg=np.array([1,1,1.]) if lado==0 else np.array([1,1,-1.])
            pe=Y[I(LR[0]+'Foot')]-Y[0];ponta=0
            # toque do pé esquerdo: quando o tornozelo está mais à frente do quadril
            fr=-gs(pe[:,0],3);ks=[k for k in range(2,n-2) if fr[k]>fr[k-1] and fr[k]>=fr[k+1] and fr[k]>.18]
            for a,b in zip(ks,ks[1:]):
                T=(b-a)*dt
                if not .5<T<1.5:continue
                t=np.linspace(a,b,64,endpoint=False);S=lambda s:np.stack([np.interp(t,np.arange(n),s[:,c]) for c in range(s.shape[1])],1)
                v=-(Y[0][b,0]-Y[0][a,0])/T;q=[]
                pos=S(Y[0]);ch=min(Y[I('LeftToeBase')][a:b,1].min(),Y[I('RightToeBase')][a:b,1].min());u=(t-a)/(b-a)
                px=pos[:,0]+v*T*u;px-=px.mean();pz=pos[:,2];pz=pz-np.linspace(pz[0],pz[-1]+(pz[-1]-pz[-2]),64,endpoint=False);pz-=pz.mean();q.append(np.stack([px,pos[:,1]-ch,pz],1))
                for _,j in ROT:
                    m=Rr[I(j)];q.append(S(m[:,:,0]));q.append(S(m[:,:,1]))
                for L in LR:
                    for _,A,B in SEG:
                        w=Y[I(L+B)]-Y[I(L+A)];q.append(S(w/np.linalg.norm(w,axis=1,keepdims=True)))
                    q.append(S(-Rr[I(L+'Hand')][:,:,0]*-1) if 0 else S(np.einsum('nij,j->ni',Rr[I(L+'Hand')],np.array([1.,0,0]))))
                cic.append(np.concatenate([w*sg for w in q],1));vs.append(v);Ts.append(T)
    C=np.array(cic);md=np.median(C,0);e=np.sqrt(((C-md)**2).mean((1,2)));ok=e<np.percentile(e,80);M=C[ok].mean(0)
    F=np.fft.rfft(M,axis=0)/64;co=[F[0].real]+[x for h in range(1,H+1) for x in(2*F[h].real,-2*F[h].imag)];co=np.array(co)   # (1+2H) x canais
    out[g]=dict(v=float(np.mean(vs)),T=float(np.mean(Ts)),c=co);r=sum((np.outer(np.cos(2*np.pi*h*np.arange(64)/64),co[2*h-1])+np.outer(np.sin(2*np.pi*h*np.arange(64)/64),co[2*h])) for h in range(1,H+1))+co[0]
    print(g,'ciclos',len(C),'v/perna',round(out[g]['v'],2),'≈ km/h',round(out[g]['v']*.86*3.6,1),'T',round(out[g]['T'],3),'passos/min',round(120/out[g]['T']),'erro serie',round(np.abs(r-M).max(),3),'quadril',M[:,1].min().round(3),M[:,1].max().round(3),'cabeça pitch',round(float(M[:,3+5*6+1].mean()),3),'peito',round(float(M[:,3+3*6+1].mean()),3))
q=max(np.abs(o['c']).max() for o in out.values());J={k:dict(v=round(o['v'],3),T=round(o['T'],3),c=base64.b64encode((o['c']/q*32767).round().astype('<i2').tobytes()).decode()) for k,o in out.items()}
open('/home/claude/corrida/src/passada.js','w').write('// Passadas médias de corredores reais: CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu). Gerado por ciclos.py\nexport default '+json.dumps(dict(H=H,esc=q,g=J),separators=(',',':')))
import os;print(os.path.getsize('/home/claude/corrida/src/passada.js'),next(iter(out.values()))['c'].shape)
