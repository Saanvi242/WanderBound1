import { createStore, promisifyRequest } from "idb-keyval";
import { destinationKey,pause, total, type Trip } from "./journey.ts";
import { distance } from "./travel.ts";

export type Entry = {
  studied: string;
  topics: string;
  reflections: string;
  concepts: string;
  questions: string;
  productivity: string;
  notes: string;
};
export type Profile = {
  number: string;
  name: string;
  home:string;homeCity?:string;
  photo: string;
  sound: boolean;
  notes: Record<string, string>;
  entries: Record<string, Entry>;
};
export type Reward = {
  id: string;
  flightId: string;
  at: number;
  miles: number;
  kind: "focus";
};
export const eligible = (x: Trip) =>
  !x.preview &&
  x.status === "arrived" &&
  !!x.finished &&
  x.studyMinutes > 0 &&
  x.focus >= total(x);
export const km = (x: Trip) => x.plan?.legs.reduce((sum,l)=>sum+distance(l.from,l.to),0)??distance(x.from,x.to);
export const dateOf = (x: Trip) =>
  new Date(x.finished!).toLocaleDateString("en-GB", {
    timeZone: x.to.zone,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
export const tiers = [
  ["Explorer", 0, 0],
  ["Voyager", 60, 2],
  ["Navigator", 300, 5],
  ["Ambassador", 900, 12],
  ["Wanderbound Elite", 2400, 30],
] as const;
// Materialized projections of immutable completions. Older log records use the same IDs.
export function ledger(log: Trip[]) {
  const trips = [
    ...new Map(log.filter(eligible).map((t) => [t.id, t])).values(),
  ].sort((a, b) => a.finished! - b.finished!);
  const cities: Record<
    string,
    { first: string; visits: string[]; postcard: string; souvenir: string }
  > = {};
  const countries = new Set<string>(),
    continents = new Set<string>(),
    days = new Set<string>();
  const stamps: Record<string, { id: string; airport: string; at: number }> =
    {};
  const transactions: Reward[] = [];
  let longest: Trip | undefined,
    miles = 0,
    distance = 0;
  for (const x of trips) {
    const code = destinationKey(x);
    const city = (cities[code] ??= {
      first: x.id,
      visits: [],
      postcard: "card-" + code,
      souvenir: "object-" + code,
    });
    city.visits.push(x.id);
    countries.add(x.to.country);
    continents.add(x.to.continent);
    days.add(new Date(x.finished!).toISOString().slice(0, 10));
    stamps[x.id] = { id: "stamp-" + x.id, airport:x.to.code, at: x.finished! };
    const credit = Math.floor(x.focus / 60000);
    transactions.push({
      id: "focus-" + x.id,
      flightId: x.id,
      miles: credit,
      at: x.finished!,
      kind: "focus",
    });
    miles += credit;
    distance += km(x);
    if (!longest || km(x) > km(longest)) longest = x;
  }
  const tier = tiers
    .filter(([, m, d]) => miles >= m && days.size >= d)
    .at(-1)![0];
  return {
    version: 1,
    cities,
    countries: [...countries],
    continents: [...continents],
    days: days.size,
    stamps,
    transactions,
    miles,
    distance,
    tier,
    longest: longest?.id,
    international: trips.find((x) => x.from.country !== x.to.country)?.id,
    order: trips.map((x) => x.id),
  };
}
export type Ledger = ReturnType<typeof ledger>;
// Same database as Phase 2. Serialize read/modify/write across tabs, including the location.
const db = createStore("keyval-store", "keyval");
export function storeFlight(trip?: Trip) {
  return db("readwrite", (store) => {
    const tx = promisifyRequest(store.transaction);
    const read = store.get("log"),
      prefs = store.get("travel"),
      profile = store.getKey("profile");
    profile.onsuccess = () => {
      let list: Trip[] = read.result || [];
      if (trip) {
        if (
          trip.preview ||
          list.some(
            (t) =>
              t.id === trip.id &&
              (t.status === "arrived" || t.status === "cancelled"),
          )
        )
          return;
        list = [pause(trip), ...list.filter((t) => t.id !== trip.id)];
        store.put(list, "log");
        if (!eligible(trip)) return;
      }
      const data = ledger(list);
      store.put(data, "ledger");
      const first = list.find((t) => t.id === data.order[0]);
      const last = list.find((t) => t.id === data.order.at(-1));
      const p = prefs.result || {};
      if (!profile.result)
        store.put(
          {
            number: "WB-" + crypto.randomUUID().slice(0, 8).toUpperCase(),
            home: first?.from.code || p.from || "LHR",
            name: "",
            photo: "", place:undefined,
            sound: false,
            entries: {},
            notes: {},
          },
          "profile",
        );
      if (trip)
        store.put(
          {
            ...p,
            from: trip.to.code,
            location: trip.to.code,
            to: "", place:undefined,
            accepted: false,
          },
          "travel",
        );
      else if (!p.location)
        store.put(
          { ...p, location: last?.to.code || p.from || "LHR" },
          "travel",
        );
    };
    return tx;
  });
}

export const count = (n: number, noun: string, plural = noun + "s") =>
  n.toLocaleString() + " " + (n === 1 ? noun : plural);
