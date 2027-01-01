import numpy as np,sys,glob,os
def le(f):
    L=open(f).read().split();i=0;J=[];pil=[];ch=[]
    while L[i]!='MOTION':
        t=L[i]
        if t in('ROOT','JOINT'):J.append([L[i+1],pil[-1] if pil else -1,None]);cur=len(J)-1;i+=2;continue
        if t=='End':J.append([J[cur][0]+'_fim',cur,None]);cur=len(J)-1;i+=2;continue
        if t=='{':pil.append(cur)
        if t=='}':pil.pop();cur=pil[-1] if pil else 0
        if t=='OFFSET':J[cur][2]=np.array(list(map(float,L[i+1:i+4])));i+=4;continue
        if t=='CHANNELS':
            n=int(L[i+1]);ch+=[(cur,c) for c in L[i+2:i+2+n]];i+=2+n;continue
        i+=1
    n=int(L[i+2]);dt=float(L[i+5]);D=np.array(L[i+6:],float).reshape(n,-1)
    def R(ax,a):
        a=np.radians(a);c,s=np.cos(a),np.sin(a);o,z=np.ones_like(a),np.zeros_like(a)
        m={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax];return np.moveaxis(np.array(m),2,0)
    loc=[np.tile(np.eye(3),(n,1,1)) for _ in J];tr=[np.tile(j[2],(n,1)) for j in J]
    for k,(j,c) in enumerate(ch):
        if 'position' in c:tr[j][:,'XYZ'.index(c[0])]=D[:,k]+(0 if j==0 else 0)
        else:loc[j]=loc[j]@R(c[0],D[:,k])
    G=[];Pp=[]
    for j,(nm,p,_) in enumerate(J):
        if p<0:G.append(loc[j]);Pp.append(tr[j])
        else:G.append(G[p]@loc[j]);Pp.append(Pp[p]+np.einsum('nij,nj->ni',G[p],tr[j]))
    return [j[0] for j in J],np.array(Pp),np.array(G),dt   # J,n,3
if __name__=='__main__':
    fs=sorted(glob.glob('/home/claude/mocap/r/**/*.bvh',recursive=True))
    for q,f in enumerate(fs):
        N,X,G,dt=le(f)
        if q==0:print(N)
        h=X[N.index('Head')][:,1]; leg=np.linalg.norm(X[N.index('LeftLeg')]-X[N.index('LeftUpLeg')],axis=1).mean()+np.linalg.norm(X[N.index('LeftFoot')]-X[N.index('LeftLeg')],axis=1).mean()
        r=X[0];d=np.linalg.norm((r[-1]-r[1])[[0,2]]);T=dt*(len(r)-2);path=np.linalg.norm(np.diff(r[1:,[0,2]],axis=0),axis=1).sum()
        print(os.path.basename(f),len(r),round(dt,4),'perna',round(leg,1),'v m/s',round(path/T*.85/leg,2),'reto',round(d/path,2))
