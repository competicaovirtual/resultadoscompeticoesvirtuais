"""Gera raiavirtual/percursos/<lugar>.js e .jpg a partir de dados abertos.
1) numa pasta vazia: python baixa.py 2026-12-16.0 <water|building|segment|land_use|infrastructure|land>  (Overture Maps)
2) na mesma pasta, baixar wc-<folha>.tif (folhas em FT) de https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_<folha>_Map.tif
3) na mesma pasta:   python gera.py <saida> [lugar ...]
Precisa de: pyarrow shapely pillow numpy scipy requests rasterio
Eixos do percurso: x ao longo da raia (0 = largada, 2000 = chegada), z para a direita de quem vai para a chegada, y a partir do nivel da agua."""
import sys,io,math,json,base64,requests,numpy as np,shapely,pyarrow.parquet as pq,concurrent.futures as cf
from shapely import wkb
from PIL import Image,ImageDraw
from scipy import ndimage as nd
import rasterio
from rasterio.windows import from_bounds
LEN=2000
def _d(a):n=math.hypot(*a);return a[0]/n,a[1]/n
JK=_d((1048,578))
L={
 # centro (lat,lon), largada e direcao em metros (leste,norte), malha fina: x0,x1,passo,z0,z1,passo
 'paranoa':dict(c=(-15.823,-47.830),dir=JK,fim=(14-170*JK[0],-115-170*JK[1]),fx=(-900,3300,28),fz=(-1500,1700,24),tex=11000,ext=7600,cred='Lago Paranoá, Brasília'),
 'lagoasanta':dict(c=(-19.637,-43.895),dir=_d((662+733,824+671)),fim=None,meio=((662-733)/2,(824-671)/2),fx=(-250,2350,16),fz=(-900,1000,16),tex=7000,ext=7000,cred='Lagoa Santa, MG'),
 'conceicao':dict(c=(-27.605,-48.465),dir=(0,-1),fim=(1000,-150),fx=(-700,2600,24),fz=(-1700,1200,22),tex=11000,ext=7800,cred='Lagoa da Conceição, SC'),
 'usp':dict(c=(-23.553,-46.727),dir=_d((1396+517,-682-326)),fim=None,meio=((1387.5-514.5)/2,(-682.5+331.5)/2),fx=(-320,2500,20),fz=(-260,330,7),tex=7000,ext=7000,cred='Raia Olímpica da USP, São Paulo'),
}
FT={'paranoa':'S18W048','lagoasanta':'S21W045','conceicao':'S30W051','usp':'S24W048'}
b64=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def eixo(a,b,p,ext,g=1.13,mx=105):
  m=list(np.arange(a,b+p,p));s=p
  while m[-1]<ext+LEN*.5:s=min(mx,s*g);m.append(m[-1]+s)
  s=p;e=[]
  y=a
  while y>-ext:s=min(mx,s*g);y-=s;e.append(y)
  return np.array(e[::-1]+m)
def gera(n,saida):
  P=L[n];la,lo=P['c'];k=math.cos(math.radians(la))*111387;q=110700;dx,dy=P['dir']
  F=P['fim'] or (P['meio'][0]+dx*LEN/2,P['meio'][1]+dy*LEN/2);S=(F[0]-dx*LEN,F[1]-dy*LEN)
  def loc(p):
    e=(p[:,0]-lo)*k-S[0];m=(p[:,1]-la)*q-S[1];return np.c_[e*dx+m*dy,e*dy-m*dx]
  def geo(x,z):
    e=S[0]+x*dx+z*dy;m=S[1]+x*dy-z*dx;return lo+e/k,la+m/q
  ler=lambda t:[(shapely.transform(wkb.loads(r['geometry']),loc),r) for r in pq.read_table(f'{n}-{t}.parquet').to_pylist()]
  ext=P['ext'];ax=eixo(*P['fx'],ext);az=eixo(*P['fz'],ext)
  # relevo
  Z=13;N=2**Z;mx=lambda l:(l+180)/360*N;my=lambda l:(1-math.asinh(math.tan(math.radians(l)))/math.pi)/2*N
  cs=[geo(x,z) for x in(ax[0],ax[-1]) for z in(az[0],az[-1])]
  x0,x1=int(min(mx(c[0]) for c in cs)),int(max(mx(c[0]) for c in cs));y0,y1=int(min(my(c[1]) for c in cs)),int(max(my(c[1]) for c in cs))
  def tl(t):
    r=requests.get(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{Z}/{t[0]}/{t[1]}.png',timeout=60);r.raise_for_status();a=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float);return t,a[...,0]*256+a[...,1]+a[...,2]/256-32768
  M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256))
  with cf.ThreadPoolExecutor(12) as ex:
    for (i,j),a in ex.map(tl,[(i,j) for i in range(x0,x1+1) for j in range(y0,y1+1)]):M[(j-y0)*256:(j-y0+1)*256,(i-x0)*256:(i-x0+1)*256]=a
  M=nd.gaussian_filter(nd.median_filter(M,5),1.4)
  def alt(x,z):
    lg,lt=geo(x,z);return nd.map_coordinates(M,[((1-np.arcsinh(np.tan(np.radians(lt)))/np.pi)/2*N-y0)*256-.5,((lg+180)/360*N-x0)*256-.5],order=1,mode='nearest')
  # agua: distancia ate a margem (positiva em terra)
  px=5.;W=int((ax[-1]-ax[0])/px)+1;H=int((az[-1]-az[0])/px)+1;im=Image.new('1',(W,H));d=ImageDraw.Draw(im);f=lambda c:[((x-ax[0])/px,(z-az[0])/px) for x,z in c]
  ag=[(g,r) for g,r in ler('water') if g.geom_type in('Polygon','MultiPolygon') and r['class']!='swimming_pool' and g.area>1500]
  ag.sort(key=lambda a:-a[0].area)
  for g,_ in ag:
    for p in getattr(g,'geoms',[g]):
      t=Image.new('1',(W,H)) if len(p.interiors) else None
      if t:
        u=ImageDraw.Draw(t);u.polygon(f(p.exterior.coords),fill=1);[u.polygon(f(h.coords),fill=0) for h in p.interiors];im.paste(1,(0,0),t);d=ImageDraw.Draw(im)
      else:d.polygon(f(p.exterior.coords),fill=1)
  A=np.array(im);iz=lambda z:int((z-az[0])/px);ixx=lambda x:int((x-ax[0])/px)
  A[iz(-38):iz(38)+1,ixx(-45):ixx(LEN+55)+1]=True
  sd=nd.distance_transform_edt(~A)*px-nd.distance_transform_edt(A)*px
  dist=lambda x,z:nd.map_coordinates(sd,[(np.asarray(z)-az[0])/px,(np.asarray(x)-ax[0])/px],order=1,mode='nearest')
  X,Y=np.meshgrid(ax,az)
  hx=alt(X,Y);dd=dist(X,Y);core=(dd<-20)&(X>0)&(X<LEN)&(abs(Y)<400);nivel=float(np.median(hx[core])) if core.any() else 0
  if n=='usp':nivel=float(np.percentile(alt(np.linspace(0,2000,99),np.zeros(99)),50))-2
  sm=lambda a,b,v:(lambda t:t*t*(3-2*t))(np.clip((v-a)/(b-a),0,1))
  def solo(x,z):
    D_=dist(x,z);T=np.maximum(alt(x,z)-nivel,1.7);b=np.where(D_<14,.02+D_*.12,1.7);t=sm(12,110,D_);return np.where(D_<=0,np.maximum(-5,D_*.22-.02),b*(1-t)+T*t)
  h=solo(X,Y);lo_,hi_=float(h.min()),float(h.max());print(n,'nivel',round(nivel,1),'malha',h.shape,'alt max',round(hi_))
  # cobertura do solo: R mata, G grama, B cidade, preto = areia/terra/asfalto
  c=P['tex'];tx=(LEN/2-c/2,-c/2,c);R=1024;gx,gz=np.meshgrid(tx[0]+(np.arange(R)+.5)*c/R,tx[1]+(np.arange(R)+.5)*c/R)
  lg,lt=geo(gx,gz)
  with rasterio.open(f'wc-{FT[n]}.tif') as ds:
    w=from_bounds(lg.min()-.001,lt.min()-.001,lg.max()+.001,lt.max()+.001,ds.transform).round_offsets().round_lengths();wc=ds.read(1,window=w,boundless=True,fill_value=80);tr=ds.window_transform(w)
  cls=lambda x,z:(lambda g:wc[np.clip(((g[1]-tr.f)/tr.e).astype(int),0,wc.shape[0]-1),np.clip(((g[0]-tr.c)/tr.a).astype(int),0,wc.shape[1]-1)])(geo(x,z))
  K=cls(gx,gz);print('  cobertura',{int(v):round(float((K==v).mean()),3) for v in np.unique(K)})
  T=np.zeros((R,R,3),np.uint8);T[np.isin(K,(10,95))]=(255,0,0);T[K==20]=(120,135,0);T[np.isin(K,(30,40,90,80))]=(0,255,0);T[K==50]=(0,0,255)
  T=nd.gaussian_filter(T.astype(float),(.8,.8,0));im=Image.fromarray(T.astype(np.uint8));d=ImageDraw.Draw(im);u=lambda c_:[((x-tx[0])/c*R,(z-tx[1])/c*R) for x,z in c_]
  larg={'motorway':3,'trunk':3,'primary':2,'secondary':2,'tertiary':1}
  vias=[(g,r) for g,r in ler('segment') if r['class'] in larg or r['class'] in('residential','unclassified')]
  cor=(0,0,0) if n=='usp' or n=='lagoasanta' else (0,0,255)
  for g,r in vias:
    if r['class'] in larg:d.line(u(g.coords),fill=cor,width=larg[r['class']])
  im.save(f'{saida}/{n}.jpg',quality=86)
  livre=lambda x,z:(((x>LEN-115)&(x<LEN+35)&(z>40)&(z<98))|((x>-35)&(x<115)&(z<-40)&(z>-98)))
  # predios
  rg=np.random.default_rng(7);B=[]
  for g,r in ler('building'):
    if g.area<45:continue
    b=g.minimum_rotated_rectangle
    if b.geom_type!='Polygon':continue
    x,z=b.centroid.coords[0]
    if not(ax[0]<x<ax[-1] and az[0]<z<az[-1]):continue
    e=np.array(b.exterior.coords);v=e[1]-e[0];w,l=np.hypot(*v),np.hypot(*(e[2]-e[1]));a=math.atan2(v[1],v[0])
    if a<0:a+=math.pi
    if a>=math.pi/2:a-=math.pi/2;w,l=l,w
    al=r['height'] or (r['num_floors'] or 0)*3.1 or (rg.uniform(3.2,6.8) if g.area<400 else rg.uniform(5,10))
    al=min(al,150);dm=math.hypot(max(0,-x,x-LEN),z);B.append((al*max(w,l)**.6/(dm+250)**1.15,x,z,min(w,126),min(l,126),al,a))
  B.sort(key=lambda b:-b[0]);X_=np.array([b[1:3] for b in B]);D_=dist(X_[:,0],X_[:,1]);B=[b for b,dq in zip(B,D_) if dq>4 and not livre(b[1],b[2])][:5600]
  B=np.array(B);yb=solo(B[:,1],B[:,2]);bp=np.round(np.c_[B[:,1],yb,B[:,2]]*4).astype('<i2');bs=np.c_[np.round(B[:,3]*2),np.round(B[:,5]/.6),np.round(B[:,4]*2),B[:,6]/(math.pi/2)*255,rg.uniform(0,255,len(B))].clip(1,255).astype(np.uint8)
  ruas=shapely.union_all([g for g,r in vias]);shapely.prepare(ruas)
  # arvores: mais densas perto da raia e da beira
  m=900000;x=rg.uniform(-900,LEN+900,m);z=np.sign(rg.uniform(-1,1,m))*np.abs(rg.uniform(0,1,m))**1.5*2300;dq=dist(x,z);tc=cls(x,z);mt=np.isin(tc,(10,95));o=(dq>5)&(dq<900)&~livre(x,z)&(mt|((dq<45)&(rg.uniform(0,1,m)<P.get('orla',.10)))|(np.isin(tc,(20,30))&(rg.uniform(0,1,m)<.05)))
  x,z,dq=x[o],z[o],dq[o];pr=np.exp(-dq/130)+.12;pr*=1/(1+np.abs(z)/900);ch=np.argsort(-pr*rg.uniform(0,1,len(x))**.35);G={};es=[]
  pc=shapely.STRtree([shapely.box(b[1]-max(b[3],b[4])*.55,b[2]-max(b[3],b[4])*.55,b[1]+max(b[3],b[4])*.55,b[2]+max(b[3],b[4])*.55) for b in B])
  for i in ch:
    kk=(int(x[i]//5),int(z[i]//5))
    if kk in G:continue
    p=shapely.Point(x[i],z[i])
    if ruas.distance(p)<7 or len(pc.query(p)):continue
    G[kk]=1;es.append(i)
    if len(es)>=3800:break
  es=np.array(es);ty=solo(x[es],z[es]);tp=np.round(np.c_[x[es],ty,z[es]]*4).astype('<i2');ts=np.c_[rg.uniform(62,155,len(es)),np.clip(dq[es],0,255)].astype(np.uint8)
  # pontes: eixo de cada uma sobre a agua
  pt=[]
  for g,r in ler('infrastructure'):
    nm=(r['names'] or {}).get('primary') or ''
    if r['subtype']=='bridge' and g.geom_type in('LineString','Polygon','MultiPolygon'):
      if g.geom_type!='LineString':
        b=g.minimum_rotated_rectangle;e=np.array(b.exterior.coords);v=[np.hypot(*(e[i+1]-e[i])) for i in(0,1)];q0,q1=((e[0]+e[1])/2,(e[2]+e[3])/2) if v[0]<v[1] else ((e[1]+e[2])/2,(e[3]+e[0])/2);co=np.array([q0,q1]);wd=min(v)
      else:co=np.array(g.coords);wd=12
      ln=shapely.LineString(co);mo=[ln.interpolate(t,normalized=True).coords[0] for t in np.linspace(0,1,25)];mo=np.array(mo)
      if ln.length>60 and (dist(mo[:,0],mo[:,1])<-4).sum()>3 and abs(mo[12][1])<2500 and -1500<mo[12][0]<3500:pt.append([nm,round(float(wd),1),[[round(float(a),1),round(float(b),1)] for a,b in co]])
  for p in pt:print('  ',p[0],p[1],p[2][0],p[2][-1])
  o=dict(ax=[round(float(v),1) for v in ax],az=[round(float(v),1) for v in az],lo=lo_,hi=hi_,h=b64(np.round((h-lo_)/(hi_-lo_)*65535).astype('<u2')),tex=tx,be=[2,1/.6],bp=b64(bp),bs=b64(bs),tp=b64(tp),ts=b64(ts),pt=pt)
  open(f'{saida}/{n}.js','w').write(f"// {P['cred']}. Margens, ruas, predios e pontes: Overture Maps Foundation e (c) colaboradores do OpenStreetMap (ODbL). Relevo: Terrain Tiles (Mapzen/AWS, SRTM). Cobertura do solo: (c) ESA WorldCover 2021 / Copernicus (CC BY 4.0).\nexport default "+json.dumps(o,ensure_ascii=False,separators=(',',':'))+';\n')
  print('  predios',len(B),'alt max',B[:,5].max(),'arvores',len(es))
  # conferencia: mapa visto de cima
  q_=Image.fromarray((np.dstack([np.where(A,60,150+0*A),np.where(A,120,170+0*A),np.where(A,190,120+0*A)])).astype(np.uint8));d=ImageDraw.Draw(q_);d.line(f([(0,0),(LEN,0)]),fill='red',width=10);[d.point(f([(b[1],b[2])]),fill='white') for b in B];[d.line(f(p[2]),fill='yellow',width=6) for p in pt];a=ixx(-1500),iz(-2300),ixx(3500),iz(2300);q_.crop(a).save(f'/tmp/geo/v-{n}.png')
if __name__=='__main__':
  for n in sys.argv[2:] or L:gera(n,sys.argv[1])
