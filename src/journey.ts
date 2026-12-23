import { airports, catalog, distance, type Place, type Airport, type Booking } from "./travel.ts";
export const fleet = {
  A320: ["Airbus A320", "a320-hero", 38],
  A350: ["Airbus A350", "a350-hero-light", 67],
  B737: ["Boeing 737", "b737-hero", 38],
  B787: ["Boeing 787 Dreamliner", "b787-hero-light", 57],
} as const;
export const cameras = [
  "Global",
  "Route",
  "Follow",
  "Orbit",
  "Window",
  "Focus",
] as const;
export type View = (typeof cameras)[number];
export type Leg={from:Airport;to:Airport;depart:string;arrive:string;minutes:number;layover:number;flight?:string;airline?:string;aircraft?:string}
export type Plan={legs:Leg[];focus:number;total:number;date:string;source:string;retrieved:string;searched?:string;cached?:boolean}
export const viewModes = [
  "Window",
  "POV",
  "Business",
  "Globe",
  "Exterior",
  "Seatback",
  "Zen",
] as const;
export type ViewMode = (typeof viewModes)[number];
export const duration=(m:number)=>[m>=60?Math.floor(m/60)+"h":"",m%60?m%60+"m":""].filter(Boolean).join(" ")||"0m"
export const destinationKey=(t:Trip)=>t.place&&t.place.id!==t.to.code?"place-"+t.place.id:t.to.code
export function flightMinutes(km: number) {
  if (km <= 0) return 35;
  if (km < 600) return Math.max(35, Math.ceil(((km / 540) * 60 + 25) / 5) * 5);
  if (km < 2500) return Math.ceil(((km / 760) * 60 + 30) / 5) * 5;
  return Math.ceil(((km / 840) * 60 + 35) / 5) * 5;
}
function zoneOffsetMinutes(utcMs: number, zone: string) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = Object.fromEntries(dtf.formatToParts(utcMs).map((p) => [p.type, p.value]));
  const hour = parts.hour === "24" ? "00" : parts.hour;
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - utcMs) / 60000);
}
function localStamp(utcMs: number, zone: string) {
  const dtf = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return dtf.format(utcMs).replace(",", "").slice(0, 16);
}
function localToUtc(date: string, hour: number, minute: number, zone: string) {
  const [y, m, d] = date.split("-").map(Number);
  const naive = Date.UTC(y, m - 1, d, hour, minute);
  const off1 = zoneOffsetMinutes(naive, zone);
  const pass1 = naive - off1 * 60000;
  const off2 = zoneOffsetMinutes(pass1, zone);
  return naive - off2 * 60000;
}
export function modelFor(l:Leg,fallback:Trip["model"]){
 const n=l.aircraft?.toUpperCase().replaceAll(" ","")||""
 return (Object.keys(fleet) as Trip["model"][]).find(k=>n.includes(k.startsWith("B")?k.slice(1):k))||fallback
}
export type Trip = Omit<Booking, "status"> & {
  id: string;
  model: keyof typeof fleet;
  mode:string;plan?:Plan;place?:Place;legIndex?:number;connection?:boolean;visualOverride?:boolean;
  block: number;
  rest: number;
  topic: string;
  goal: string;
  notes?: string;
  tasks: string[];
  checked: number[];
  focusMode: "Standard" | "Deep focus";
  status:
    "reserved" | "studying" | "paused" | "break" | "arrived" | "cancelled";
  focus: number;
  breakTime: number;
  restLeft: number;
  nextStop: number;
  finished?: number;
  departed?: number;
  preview: boolean;
};
export const estimated = (p?: Plan) => !!p?.source.startsWith("Estimated");
export function estimate(
  from: Airport,
  to: Airport,
  date: string,
  studyMinutes?: number,
): Plan {
  const km = distance(from, to);
  const flight = flightMinutes(km);
  const focus = Math.min(1440, Math.max(1, Math.round(studyMinutes ?? flight)));
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? date
    : new Date().toISOString().slice(0, 10);
  const departUtc = localToUtc(validDate, 9, 0, from.zone);
  const depart = localStamp(departUtc, from.zone);
  const arrive = localStamp(departUtc + flight * 60000, to.zone);
  const num =
    100 +
    ((from.code.charCodeAt(0) * 17 +
      from.code.charCodeAt(1) * 7 +
      to.code.charCodeAt(0) * 13 +
      to.code.charCodeAt(1) * 3) %
      899);
  return {
    legs: [
      {
        from,
        to,
        depart,
        arrive,
        minutes: flight,
        layover: 0,
        flight: "WB " + num,
        airline: "WanderBound",
        aircraft: km > 4500 ? "Airbus A350" : km > 2500 ? "Boeing 787" : "Airbus A320",
      },
    ],
    focus,
    total: flight,
    date: validDate,
    source: "Estimated · great-circle",
    retrieved: new Date().toISOString(),
  };
}
export function pickDestination(
  from: Airport,
  budgetMinutes: number,
  exclude = "",
): Airport | undefined {
  if (budgetMinutes <= 0) return undefined;
  const minM = budgetMinutes >= 360 ? 300 : budgetMinutes >= 180 ? 170 : Math.max(35, budgetMinutes * 0.45);
  const maxM = budgetMinutes >= 180 ? 1500 : budgetMinutes + 25;
  const inBand = (list: Airport[]) =>
    list.filter((a) => {
      if (a.code === from.code || a.code === exclude) return false;
      const m = flightMinutes(distance(from, a));
      return m >= minM && m <= maxM;
    });
  const curatedPool = inBand(airports);
  const globalPool = inBand(catalog);
  const pool =
    curatedPool.length && (Math.random() < 0.6 || !globalPool.length)
      ? curatedPool
      : globalPool;
  if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  const fallback = catalog
    .filter((a) => a.code !== from.code && a.code !== exclude)
    .sort(
      (a, b) =>
        Math.abs(flightMinutes(distance(from, a)) - budgetMinutes) -
        Math.abs(flightMinutes(distance(from, b)) - budgetMinutes),
    )
    .slice(0, 12);
  return fallback[Math.floor(Math.random() * fallback.length)];
}
export function draft(from:Airport,airport:Airport,plan:Plan,place?:Place,passenger="Guest"):Trip{
 const id=crypto.randomUUID().toUpperCase()
 const to=place?{...airport,city:place.city,country:place.country,continent:place.continent}:airport
 const estimatedMinutes=plan.total
 return {from,to,id,estimatedMinutes,plan,place,legIndex:0,flight:plan.legs[0].flight||"—",gate:"—",
    seat: "12A",
    passenger: passenger.trim() || "Guest",
    subject: "Independent study",
    topic: "",
    goal: "",
    notes: "",
    tasks: [],
    checked: [],
    studyMinutes: plan.focus,
    model:modelFor(plan.legs[0],estimatedMinutes>360?"A350":estimatedMinutes>180?"B787":"A320"),
    mode:estimated(plan)?"Estimated flight":"Scheduled study",
    block: 0,
    rest: 5,
    focusMode: "Standard",
    date: new Date().toISOString(),
    status: "reserved",
    focus: 0,
    breakTime: 0,
    restLeft: 0,
    nextStop: 0,
    preview: false,
  };
}
export const total = (t: Trip) => (t.preview ? 45000 : t.studyMinutes * 60000);
export const ratio = (t: Trip) => Math.min(1, t.focus / total(t));
export const interval = (t: Trip) =>
  t.block ? (t.preview ? 15000 : t.block * 60000) : total(t);
export const running = (t: Trip) =>
  t.status === "studying" || t.status === "break";
export const pause = (t: Trip): Trip =>
  running(t) ? { ...t, status: "paused" } : t;
export function segment(t:Trip,progress=ratio(t)){
 const legs=t.plan?.legs
 if(!legs||legs.length===1)return {index:0,trip:t,progress,end:total(t)}
 const elapsed=progress*t.studyMinutes
 let start=0,index=0
 while(index<legs.length-1&&(elapsed>start+legs[index].minutes+1e-9||Math.abs(elapsed-start-legs[index].minutes)<1e-9&&(t.legIndex||0)>index)){
 start+=legs[index++].minutes
 }
 const l=legs[index]
 return {index,trip:{...t,id:t.id+"-"+index,from:l.from,to:l.to,model:t.visualOverride?t.model:modelFor(l,t.model),flight:l.flight||"—"},progress:Math.min(1,Math.max(0,(elapsed-start)/l.minutes)),end:t.preview?45000*(start+l.minutes)/t.studyMinutes:(start+l.minutes)*60000}
}
export function advance(t: Trip, ms: number): Trip {
  if (t.connection || !running(t) || ms <= 0) return t;
  if (t.status === "break") {
    const used = Math.min(t.restLeft, ms);
    return {
      ...t,
      restLeft: t.restLeft - used,
      breakTime: t.breakTime + used,
      status: used === t.restLeft ? "paused" : "break",
    };
  }
  const {end}=segment(t);const focus = Math.min(end, t.nextStop, t.focus + ms);
  if (focus >= total(t))
    return { ...t, focus, status: "arrived", finished: Date.now() };
  if(focus>=end)return {...t,focus,status:"paused",connection:true,nextStop:focus+interval(t)}
  if (focus < t.nextStop) return { ...t, focus };
  const expedition = !t.plan && t.mode==="Multi-session Expedition";
  const stopped: Trip = {
    ...t,
    focus,
    status: expedition ? "paused" : "break",
    restLeft: expedition ? 0 : t.preview ? 5000 : t.rest * 60000,
    nextStop: focus + interval(t),
  };
  return advance(stopped, ms - (focus - t.focus));
}
export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .slice(s >= 3600 ? 0 : 1)
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
}
export function local(date: number | string, zone: string) {
  return new Date(date).toLocaleString("en-GB", {
    timeZone: zone,
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}
