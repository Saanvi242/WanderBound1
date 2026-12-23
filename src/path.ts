import { Cartesian3 as V, Math as C, Ellipsoid } from "cesium";
import { distance, type Location } from "./travel.ts";
// Geodetic surface normals form a unit sphere, independent of WGS84 flattening.
const normal = (a: Location) =>
  Ellipsoid.WGS84.geodeticSurfaceNormal(V.fromDegrees(a.lon, a.lat), new V());
export const mul = (v: V, s: number) => V.multiplyByScalar(v, s, new V());
export const add = (a: V, b: V) => V.add(a, b, new V());
export const cross = (a: V, b: V) => V.cross(a, b, new V());
export const norm = (a: V) => V.normalize(a, new V());
const smooth = (t: number) => t * t * (3 - 2 * t);
export function route(a: Location, b: Location) {
  const start = normal(a),
    end = normal(b),
    angle = V.angleBetween(start, end);
  const axis = cross(start, end);
  const side = norm(
    V.magnitude(axis) < 1e-10
      ? cross(start, V.mostOrthogonalAxis(start, new V()))
      : axis,
  );
  const tangent = cross(side, start);
  const km = distance(a, b),
    cruise = Math.min(11200, km * 23);
  const leg = Math.min(0.28, Math.max(0.055, 185 / km));
  const vector = (t: number) =>
    add(mul(start, Math.cos(t * angle)), mul(tangent, Math.sin(t * angle)));
  function sample(t: number) {
    const up = vector(t),
      forward = cross(side, up);
    const lon = C.toDegrees(Math.atan2(up.y, up.x)),
      lat = C.toDegrees(Math.atan2(up.z, Math.hypot(up.x, up.y)));
    const q = Math.min(1, t / leg, (1 - t) / leg);
    const alt = cruise * smooth(q);
    const pitch =
      Math.atan2(6 * q * (1 - q) * cruise, leg * km * 1000) *
      (t < 0.5 ? 1 : -1);
    const east = norm(
      new V(-Math.sin(C.toRadians(lon)), Math.cos(C.toRadians(lon)), 0),
    );
    const heading = Math.atan2(
      V.dot(forward, east),
      V.dot(forward, cross(up, east)),
    );
    const roll =
      0.085 *
      Math.tanh(Math.sin(heading) * Math.tan(C.toRadians(lat)) * 0.6) *
      Math.sin(Math.PI * t);
    const phase =
      t === 0
        ? "Departure"
        : t === 1
          ? "Arrival"
          : t < 0.015
            ? "Takeoff"
            : t < leg
              ? "Climb"
              : t > 1 - leg
                ? "Descent"
                : "Cruise";
    return {
      lat,
      lon,
      alt,
      heading,
      pitch,
      roll,
      phase,
      up,
      forward,
      side,
      position: V.fromDegrees(lon, lat, alt),
    };
  }
  return { sample, angle, km };
}
