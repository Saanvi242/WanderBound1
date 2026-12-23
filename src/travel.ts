import airports from "./airports.json" with { type: "json" };
export { airports };
export type Airport = (typeof airports)[number];
export type Location = Pick<Airport, "lat" | "lon">;
import world from "./world.json" with {type:"json"}
const lookup=new Map([...world,...airports].map(a=>[a.code,a]))
export const catalog=[...lookup.values()]
export const airport=(code:string)=>lookup.get(code)!
export type Place=Location & {id:string|number;city:string;country:string;continent:string;pin?:Location;water?:boolean;offset?:number;kind?:string;territory?:string}
export const nearby=(p:Location,exclude="")=>catalog.filter(a=>a.code!==exclude).map(a=>({a,d:distance(a,p)})).sort((a,b)=>a.d-b.d).slice(0,12)
export const apiEnabled =
  import.meta.env?.VITE_STATIC !== "true" &&
  (import.meta.env?.VITE_API === "true" ||
    (typeof window !== "undefined" &&
      ["localhost", "127.0.0.1", "::1"].includes(window.location.hostname)));
const escXml = (s: string) =>
  s.replace(/[<>&'"]/g, (c) =>
    ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!,
  );
function chartFallback(lat: number, lon: number, label: string) {
  const ns = `${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? "N" : "S"}`;
  const ew = `${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? "E" : "W"}`;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="840" viewBox="0 0 1440 840">` +
    `<defs>` +
    `<radialGradient id="sky" cx="50%" cy="46%" r="68%">` +
    `<stop offset="0%" stop-color="#1A2E44"/><stop offset="55%" stop-color="#0E1B2B"/><stop offset="100%" stop-color="#070C15"/>` +
    `</radialGradient>` +
    `<pattern id="g" width="90" height="84" patternUnits="userSpaceOnUse">` +
    `<path d="M0 84V0H90" stroke="#A6C4D8" stroke-opacity=".14" fill="none"/></pattern>` +
    `</defs>` +
    `<rect width="1440" height="840" fill="url(#sky)"/>` +
    `<rect width="1440" height="840" fill="url(#g)"/>` +
    `<g fill="none" stroke="#E9D5AF" stroke-opacity=".22">` +
    `<circle cx="720" cy="400" r="240" stroke-dasharray="4 10"/>` +
    `<circle cx="720" cy="400" r="150"/>` +
    `<line x1="0" y1="400" x2="1440" y2="400" stroke-opacity=".12"/>` +
    `<line x1="720" y1="0" x2="720" y2="840" stroke-opacity=".12"/>` +
    `</g>` +
    `<g fill="none" stroke="#E9D5AF" stroke-width="2.5">` +
    `<circle cx="720" cy="400" r="32"/><circle cx="720" cy="400" r="6" fill="#E9D5AF"/>` +
    `<path d="M720 338v38m0 48v38m-62-62h38m48 0h38"/>` +
    `</g>` +
    `<text x="720" y="486" text-anchor="middle" fill="#F5F5F2" fill-opacity=".86" font-family="Georgia, serif" font-size="30" letter-spacing="4">${escXml(label.toUpperCase())}</text>` +
    `<text x="720" y="520" text-anchor="middle" fill="#E9D5AF" fill-opacity=".75" font-family="monospace" font-size="14" letter-spacing="3">${ns}  ·  ${ew}</text>` +
    `</svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
export function photo(a:Airport,place?:Place){
 if(airports.some(b=>b.code===a.code&&b.city===a.city&&b.country===a.country))return "/cities/"+a.code+".jpg"
 const point=place||a
 if(!apiEnabled)return chartFallback(point.lat,point.lon,place?.city||a.city)
 return "/api/chart?lat="+point.lat+"&lon="+point.lon
}
const rad = Math.PI / 180;
export function distance(a: Location, b: Location) {
  const h =
    Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) *
      Math.sin(((a.lon - b.lon) * rad) / 2) ** 2;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.min(1, h))));
}
export interface Booking {
  passenger: string;
  flight: string;
  from: Airport;
  to: Airport;
  date: string;
  estimatedMinutes: number;
  seat: string;
  gate: string;
  subject: string;
  studyMinutes: number;
  status: "reserved" | "studying" | "paused" | "arrived";
}
export interface Simulation {
  booking: Booking;
  camera: "tracking" | "global" | "orbit" | "follow" | "window";
  sampleGreatCircle(completedStudySeconds: number): Location & {
    altitudeMeters: number;
    heading: number;
    pitch: number;
    roll: number;
    phase: "takeoff" | "climb" | "cruise" | "descent" | "landing";
  };
}
