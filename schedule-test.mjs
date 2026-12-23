import assert from 'node:assert/strict'
import {normalize,geography,schedules} from './server/api.mjs'
import {draft,advance,segment,pause,total} from './src/journey.ts'
import {route} from './src/path.ts'
import {ledger} from './src/ledger.ts'
import {airport,distance,nearby} from './src/travel.ts'
export const date='2023-10-03'
// Published SerpApi Google Flights example. Dates and flight minutes are local provider fields.
const raw={search_metadata:{status:'Success'},other_flights:[{flights:[
 ['PEK','ICN','03 10:40','03 13:50',130,'OZ 332','Airbus A330'],
 ['ICN','SFO','03 20:55','03 15:30',635,'OZ 212','Airbus A350'],
 ['SFO','AUS','04 07:40','04 13:10',210,'AS 512','Boeing 737']
].map(([from,to,d,a,duration,flight_number,airplane])=>({departure_airport:{id:from,time:'2023-10-'+d},arrival_airport:{id:to,time:'2023-10-'+a},duration,flight_number,airplane})),layovers:[{id:'ICN',duration:425},{id:'SFO',duration:970}],total_duration:2370}]}
export const [plan]=normalize(raw,'PEK','AUS',date)
assert.equal(plan.focus,975)
assert.equal(plan.total,2370)
assert.deepEqual(normalize(raw,'PEK','JFK',date),[])
const t={...draft(airport('PEK'),airport('AUS'),plan),status:'studying',nextStop:Infinity}
let x=advance(t,130*60000*2)
assert(x.connection&&x.focus===130*60000)
assert.equal(segment(x).progress,1)
assert.equal(advance(x,864000000).focus,x.focus)
x=advance({...x,status:'studying',legIndex:1,connection:false},635*30000)
assert.equal(segment(x).progress,.5)
assert.equal(advance(pause(x),864000000).focus,x.focus)
x=advance(x,total(t))
assert.equal(segment(x).index,1)
x=advance({...x,status:'studying',legIndex:2,connection:false},total(t))
assert.equal(x.status,'arrived')
const log=ledger([x,x,{...x,id:'p',preview:true},{...x,id:'c',status:'cancelled'}])
assert.equal(log.miles,975)
assert.deepEqual(Object.keys(log.cities),['AUS'])
const rest=advance({...t,block:1,nextStop:60000},70000)
assert.equal(rest.breakTime,10000)
assert.equal(rest.focus,60000)
for(const [from,to] of [['LHR','EDI'],['JFK','HNL'],['SYD','LAX'],['LHR','SIN'],['ICN','SFO']]){
 const r=route(airport(from),airport(to))
 assert.equal(distance(r.sample(1),airport(to)),0)
 assert(Math.abs(distance(r.sample(.5),airport(to))-r.km/2)<2)
}
for(const [lat,lon] of [[71,-42],[0,-145],[-89,40],[-50.33,-72.26],[46.62,12.3],[27.988,86.925]]){
 const p=geography({lat:String(lat),lon:String(lon)})
 assert(p.city&&p.country)
 assert.deepEqual(p.pin,{lat,lon})
 console.log(p.city,p.country,nearby(p)[0].a.code,p.offset)
}
assert(geography({q:'Zermatt'}).some(a=>a.city==='Zermatt'))
const query={from:'PEK',to:'AUS',date:new Date(Date.now()+86400000).toISOString().slice(0,10)}
const mock=(status=200,r={})=>async()=>new Response(JSON.stringify(r),{status})
const env={SERPAPI_KEY:'fixture',SERPAPI_CACHE:'1'}
for(const status of [429,401,500])assert.equal((await schedules(env,mock(status))(query))[0],status===429?429:502)
assert.equal((await schedules({})(query))[0],503)
assert.equal((await schedules(env,mock())({...query,date:'x'}))[0],400)
const test=schedules(env,mock(200,JSON.parse(JSON.stringify(raw).replaceAll(date,query.date))))
assert.equal((await test(query))[1].offers[0].focus,975)
assert.equal((await test(query))[1].cached,true)
const empty=schedules(env,mock(200,{search_metadata:{status:'Success'}}))
for(let n=0;n<50;n++)assert.deepEqual((await empty(query))[1].offers,[])
assert.equal((await empty(query))[0],429)
console.log('Schedule tests passed')
