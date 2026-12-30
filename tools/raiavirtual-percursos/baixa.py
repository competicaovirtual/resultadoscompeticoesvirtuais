# indice: para cada tipo, quais arquivos/grupos de linhas tocam cada lugar
import sys,re,requests,pyarrow.parquet as pq,pyarrow.fs as fs,pyarrow as pa,concurrent.futures as cf,urllib.parse as U,time
rel,typ=sys.argv[1],sys.argv[2]
L={'paranoa':(-47.900,-15.880,-47.770,-15.770),'lagoasanta':(-43.930,-19.675,-43.850,-19.600),'conceicao':(-48.520,-27.680,-48.400,-27.530),'usp':(-46.780,-23.600,-46.680,-23.515)}
th={'water':'base','land_use':'base','infrastructure':'base','land':'base','building':'buildings','segment':'transportation'}[typ]
B='https://overturemaps-us-west-2.s3.amazonaws.com/';ks=[];tok=''
while 1:
  t=requests.get(B+f'?list-type=2&prefix=release/{rel}/theme={th}/type={typ}/'+(f'&continuation-token={U.quote(tok)}' if tok else '')).text
  ks+=re.findall('<Key>([^<]+)',t);m=re.search('<NextContinuationToken>([^<]+)',t)
  if not m:break
  tok=m[1]
S=fs.S3FileSystem(anonymous=True,region='us-west-2',endpoint_override='overturemaps-us-west-2.s3.amazonaws.com') if 0 else fs.S3FileSystem(anonymous=True,region='us-west-2',force_virtual_addressing=True)
def f(k):
  o=[]
  for a in range(4):
    try:
      p=pq.ParquetFile(S.open_input_file('overturemaps-us-west-2/'+k));break
    except Exception as e:
      if a==3:raise
      time.sleep(1)
  md=p.metadata;ix={md.schema.column(i).path:i for i in range(md.num_columns)}
  cs=[ix['bbox.'+c] for c in('xmin','xmax','ymin','ymax')]
  for g in range(md.num_row_groups):
    r=md.row_group(g);s=[r.column(c).statistics for c in cs]
    for n,(a,b,c,d) in L.items():
      if s[0].min<=c and s[1].max>=a and s[2].min<=d and s[3].max>=b:o.append((n,g))
  R=[]
  want=sorted({g for _,g in o})
  if want:
    cols=[c for c in ('id','geometry','bbox','subtype','class','names','height','num_floors','width_rules','source_tags') if c in p.schema_arrow.names]
    for g in want:
      t=p.read_row_group(g,columns=cols);bb=t['bbox'].combine_chunks()
      import pyarrow.compute as pc
      F=lambda c:pc.struct_field(bb,c)
      for n in {n for n,h in o if h==g}:
        a,b,c,d=L[n];mk=pc.and_(pc.and_(pc.less_equal(F('xmin'),c),pc.greater_equal(F('xmax'),a)),pc.and_(pc.less_equal(F('ymin'),d),pc.greater_equal(F('ymax'),b)))
        q=t.filter(mk)
        if q.num_rows:R.append((n,q))
  return R
out={n:[] for n in L}
with cf.ThreadPoolExecutor(24) as ex:
  for R in ex.map(f,ks):
    for n,q in R:out[n].append(q)
for n,q in out.items():
  if q:t=pa.concat_tables(q,promote_options='default');pq.write_table(t,f'{n}-{typ}.parquet');print(typ,n,t.num_rows)
