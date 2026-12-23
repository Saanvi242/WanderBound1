const ports=require('../data/ports.json'),tz=require('tz-lookup')
for(const a of ports)a.zone=tz(a.lat,a.lon)
require('fs').writeFileSync('src/world.json',JSON.stringify(ports))
console.log(ports.length,new Set(ports.map(a=>a.code)).size)
