import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const ports=new Map([...read('src/world.json'),...read('src/airports.json')].map(a=>[a.code,a]))
let db,land,countries
function inside(x,y,ring){
 let hit=false
 for(let i=0,j=ring.length-1;i<ring.length;j=i++){
 const [a,b]=ring[i],[c,d]=ring[j]
 if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)hit=!hit
 }
 return hit
}
function territory(x,y){
 land??=read('data/land.json')
 return land.find(([l,b,r,t,,,rings])=>x>=l&&x<=r&&y>=b&&y<=t&&inside(x,y,rings[0])&&!rings.slice(1).some(h=>inside(x,y,h)))
}
const rad=Math.PI/180
const km=(x,y,a)=>12742*Math.asin(Math.min(1,Math.hypot(Math.sin((a.lat-y)*rad/2),Math.sqrt(Math.cos(y*rad)*Math.cos(a.lat*rad))*Math.sin((a.lon-x)*rad/2))))
export function geography(q){
 db??=new DatabaseSync('data/world.sqlite',{readOnly:true})
 countries??=read('data/countries.json')
 const format=a=>({id:a.id,city:a.name,lat:a.lat,lon:a.lon,kind:a.kind,country:countries[a.cc]?.[0]||a.cc,continent:countries[a.cc]?.[1]||''})
 if(q.q){
 const s=q.q.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
 if(s.length<2||s.length>90)return []
 return db.prepare('select * from places where ascii>=? and ascii<? order by ascii=? desc,pop desc limit 16').all(s,s+'\uffff',s).map(format)
 }
 const x=Number(q.lon),y=Number(q.lat)
 if(!(Math.abs(x)<=180&&Math.abs(y)<=90)||!q.lon||!q.lat)return null
 const region=territory(x,y)
 let best=q.id?db.prepare('select * from places where id=? and lat=? and lon=?').get(+q.id,y,x):null
 let min=Infinity
 if(!best){
 const cells=db.prepare('select * from places where cell=?')
 const seen=new Set()
 for(let radius=0;radius<=45;radius++){
 const width=Math.min(180,Math.ceil((radius+1)/Math.max(.001,Math.cos(Math.min(90,Math.abs(y)+radius+1)*rad))))
 for(let i=Math.max(-90,Math.floor(y)-radius);i<=Math.min(90,Math.floor(y)+radius);i++)
 for(let j=-width;j<=width;j++){
 const cell=i*360+(Math.floor(x)+j+360)%360
 if(seen.has(cell))continue
 seen.add(cell)
 for(const a of cells.all(cell)){
 if(!a.cc||region&&region[4]!=='-99'&&region[4]!==a.cc)continue
 if(!/^(PPL|ISL|MT|PK|CAPE|BCH|GLCR|RGN|CST|MNMT|CSTL|MUS|HLL|VLC|LK|PLAT|ATOL|BAY|VAL)/.test(a.kind))continue
 if(!region&&!/^(PPL|ISL|CAPE|BCH|ATOL)/.test(a.kind))continue
 const d=km(x,y,a)
 if(d<min){min=d;best=a}
 }
 }
 if(min<radius*110)break
 }
 }
 const place=best?format(best):{city:region?.[5]||'Open ocean',country:countries[region?.[4]]?.[0]||region?.[5]||'',continent:countries[region?.[4]]?.[1]||'',lat:y,lon:x,id:y+','+x}
 return {...place,pin:{lat:y,lon:x},offset:Math.round(km(x,y,place)),water:!region&&!q.id,territory:region?.[5]}
}
const valid=n=>Number.isSafeInteger(n)&&n>0
const stamp=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(s)&&Number.isFinite(Date.parse(s.replace(' ','T')+'Z'))
export function normalize(raw,from,to,date){
 const results=new Map()
 for(const offer of [...raw.best_flights||[],...raw.other_flights||[]]){
 if(!Array.isArray(offer.flights)||!offer.flights.length)continue
 const legs=offer.flights.map((f,i)=>({
 from:ports.get(f.departure_airport?.id),to:ports.get(f.arrival_airport?.id),depart:f.departure_airport?.time,arrive:f.arrival_airport?.time,minutes:f.duration,airline:f.airline,flight:f.flight_number,aircraft:f.airplane,layover:i===offer.flights.length-1?0:offer.layovers?.[i]?.duration
 }))
 if(legs.some((l,i)=>!l.from||!l.to||l.from===l.to||!stamp(l.depart)||!stamp(l.arrive)||!valid(l.minutes)||(i>0&&l.from!==legs[i-1].to)||(i<legs.length-1&&(!valid(l.layover)||offer.layovers[i].id!==l.to.code))))continue
 if(legs[0].from.code!==from||legs.at(-1).to.code!==to||!legs[0].depart.startsWith(date))continue
 const focus=legs.reduce((a,b)=>a+b.minutes,0),total=legs.reduce((a,b)=>a+b.layover,focus)
 if(total!==offer.total_duration)continue
 const key=legs.map(l=>l.depart+l.to.code+l.flight).join()
 results.set(key,{legs,focus,total,date,source:'Google Flights via SerpApi',retrieved:new Date().toISOString(),searched:raw.search_metadata?.created_at})
 }
 return [...results.values()].sort((a,b)=>Number(b.legs.length===1)-Number(a.legs.length===1)||a.total-b.total).slice(0,12)
}
export function schedules(env,request=fetch){
 const cache=new Map(),pending=new Map(),times=[]
 return async ({from,to,date})=>{
 if(!ports.has(from)||!ports.has(to)||from===to||!/^\d{4}-\d\d-\d\d$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date||Date.parse(date)<Date.now()-172800000||Date.parse(date)>Date.now()+366*86400000)return [400,{error:'Check airports and departure date.'}]
 if(!env.SERPAPI_KEY)return [503,{error:'Schedule verification requires a SerpApi key on the local server. You can still explore worldwide.'}]
 const key=from+to+date,now=Date.now(),cached=cache.get(key)
 if(cached?.expires>now)return [200,{offers:cached.offers,cached:true}]
 if(pending.has(key))return pending.get(key)
 while(times.length&&times[0]<now-3600000)times.shift()
 if(times.length>=50)return [429,{error:'Local search limit reached. Try again in an hour.'}]
 times.push(now)
 const task=(async()=>{
 try{
 const params=new URLSearchParams({engine:'google_flights',api_key:env.SERPAPI_KEY,departure_id:from,arrival_id:to,outbound_date:date,type:'2',hl:'en',gl:'us'})
 const response=await request('https://serpapi.com/search.json?'+params,{signal:AbortSignal.timeout(35000),redirect:'error'})
 if(response.status===429)return [429,{error:'Provider quota reached. Retry later.'}]
 if(!response.ok)return [502,{error:response.status===401?'Check the server API key.':'Schedule provider could not verify this search.'}]
 const raw=await response.json()
 if(raw.error||raw.search_metadata?.status!=='Success')return [502,{error:'No verified provider response. Try another date or airport.'}]
 const offers=normalize(raw,from,to,date)
 if(env.SERPAPI_CACHE==='1'&&offers.length){
 if(cache.size>=128)cache.delete(cache.keys().next().value)
 cache.set(key,{offers,expires:now+3600000})
 }
 return [200,{offers}]
 }catch{return [502,{error:'Unable to reach the schedule service. Please retry.'}]}
 })()
 pending.set(key,task)
 try{return await task}finally{pending.delete(key)}
 }
}
export function middleware(env){
 const lookup=schedules(env)
 let start=0,n=0
 return async(req,res,next)=>{
 if(!req.url.startsWith('/api/'))return next()
 if(req.url.startsWith('/api/chart?')&&req.method==='GET'){
 const q=new URL(req.url,'http://localhost').searchParams
 const x=Number(q.get('lon')),y=Number(q.get('lat'))
 if(Math.abs(x)<=180&&Math.abs(y)<=90){
 res.writeHead(200,{'Content-Type':'image/svg+xml','Cache-Control':'private,max-age=86400'})
 return res.end(chart(x,y))
 }
 }
 const send=(s,v)=>{res.writeHead(s,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(v))}
 if(req.method!=='GET'||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||req.headers['x-wanderbound']!=='local'||req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')return send(403,{error:'Local use only.'})
 if(Date.now()-start>60000){start=Date.now();n=0}
 if(++n>100)return send(429,{error:'Too many requests. Retry in one minute.'})
 try{
 const url=new URL(req.url,'http://localhost'),q=Object.fromEntries(url.searchParams)
 if(url.pathname==='/api/schedules')return send(...await lookup(q))
 if(url.pathname==='/api/place'){const p=geography(q);return p?send(200,p):send(400,{error:'Invalid coordinates.'})}
 send(404,{})
 }catch{send(503,{error:'Geographic index unavailable. Check local data setup.'})}
 }
}

function chart(x,y){
 land??=read('data/land.json')
 const scale=30*Math.max(.24,Math.cos(y*rad))
 const paths=[]
 for(const shift of [-360,0,360])for(const [l,b,r,t,,,rings] of land){
 if(t<y-14||b>y+14||(l+shift-x)*scale>720||(r+shift-x)*scale< -720)continue
 paths.push('<path d="'+rings.map(r=> 'M'+r.map(([a,h])=>Math.round(720+(a+shift-x)*scale)+','+Math.round(420+(y-h)*30)).join(' ')+'Z').join('')+'"/>')
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="840"><defs><pattern id="g" width="90" height="84" patternUnits="userSpaceOnUse"><path d="M0 84V0H90" stroke="#b8d2de" stroke-opacity=".3" fill="none"/></pattern></defs><rect width="100%" height="100%" fill="#13293e"/><g fill="#486777" fill-rule="evenodd" stroke="#adc0ba" stroke-width="1.8">'+paths.join('')+'</g><rect width="100%" height="100%" fill="url(#g)"/><g fill="none" stroke="#f3cf8e" stroke-width="4"><circle cx="720" cy="420" r="40"/><circle cx="720" cy="420" r="9" fill="#f3cf8e"/><path d="M720 345v48m0 54v48m-75-75h48m54 0h48"/></g></svg>'
}
