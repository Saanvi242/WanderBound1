import csv,json,zipfile,sqlite3,sys,math,pathlib
p=pathlib.Path(sys.argv[1])
countries={r[0]:[r[4],dict(NA='North America',SA='South America',AS='Asia',AF='Africa',EU='Europe',OC='Oceania',AN='Antarctica').get(r[8],'')] for r in csv.reader(open(p/'countryInfo.txt'),delimiter='\t') if len(r)>10 and not r[0].startswith('#')}
json.dump(countries,open('data/countries.json','w'))
ports=[]
for r in csv.DictReader(open(sys.argv[2])):
 if len(r['iata_code'])==3 and r['scheduled_service']=='yes' and r['type']!='closed':
  country,continent=countries.get(r['iso_country'],[r['iso_country'],''])
  ports.append(dict(code=r['iata_code'],city=r['municipality'] or r['name'],name=r['name'],lat=float(r['latitude_deg']),lon=float(r['longitude_deg']),country=country,continent=continent))
json.dump(ports,open('data/ports.json','w'))
polys=[]
for f in json.load(open(p/'map.geojson'))['features']:
 a=f['properties'];g=f['geometry']
 for rings in g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]:
  x,y=zip(*rings[0]);polys.append([min(x),min(y),max(x),max(y),a['ISO_A2_EH'],a['GEOUNIT'],rings])
json.dump(polys,open('data/land.json','w'),separators=(',',':'))
db=sqlite3.connect('data/world.sqlite')
db.executescript('pragma journal_mode=off;pragma synchronous=off;pragma cache_size=-190000;drop table if exists places; create table places(id integer primary key,name,ascii,lat,lon,kind,cc,pop,cell);')
def rows():
 for line in zipfile.ZipFile(p/'allCountries.zip').open('allCountries.txt'):
  r=line.decode().split('\t');k=r[7]
  if r[6] in ('P','T','S','L','H','A') and k not in ('PPLH','PPLQ','PPLW','ADM3','ADM4','ADM5','WLL','STM','BLDG'):
   x,y=map(float,r[4:6]);yield int(r[0]),r[1],r[2].lower(),x,y,k,r[8],int(r[14] or 0),math.floor(x)*360+math.floor(y)%360
db.executemany('insert into places values(?,?,?,?,?,?,?,?,?)',rows())
db.executescript('create index spatial on places(cell);create index names on places(ascii);')
print(len(ports),db.execute('select count(*) from places').fetchone())
