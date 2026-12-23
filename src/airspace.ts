import {
  Quaternion,
  CustomShader,
  Axis,
  Cartesian3 as V,
  Color,
  DirectionalLight,
  Material,
  Matrix3,
  Matrix4,
  Model,
  PolylineCollection,
  Scene,
  PerspectiveFrustum,
} from "cesium";
import { fleet, type Trip, type View } from "./journey";
import { route, add, mul, norm, cross } from "./path";

export function airspace(scene: Scene) {
  const livery = new CustomShader({
    fragmentShaderText: `
 void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
 vec3 c=material.diffuse;
 float tint=smoothstep(0.003,.03,c.g-max(c.r,c.b));
 material.diffuse=mix(c,vec3(.91,.79,.56),tint);
 material.emissive+=material.diffuse*.24;
 }`,
  });
  const lines: PolylineCollection = scene.primitives.add(
    new PolylineCollection(),
  );
  function line(hex: string) {
    return lines.add({
      show: false,
      width: 2.5,
      positions: [],
      material: Material.fromType("Color", {
        color: Color.fromCssColorString(hex),
      }),
    });
  }
  const done = line("#E9D5AF"),
    ahead = line("rgba(245, 245, 242, 0.32)");
  let plane: Model | undefined,
    version = 0,
    postLoadFrames = 0,
    active: Trip | undefined,
    path: ReturnType<typeof route> | undefined;
  let points: V[] = [],
    last = -1,
    yaw = 0.52,
    elevation = 0.29,
    range = 1,
    view: View = "Global";
  const light = new DirectionalLight({
    direction: new V(-1, 0, 0),
    intensity: 2.7,
  });
  scene.light = light;
  const canvas = scene.canvas;
  function clear() {
    version++;
    if (plane) scene.primitives.remove(plane);
    plane = undefined;
    active = undefined;
    path = undefined;
    done.show = ahead.show = false;
    delete canvas.dataset.aircraft;
  }
  function set(t: Trip | undefined, v: View) {
    if (!t) {
      clear();
      return;
    }
    if (active?.id !== t.id || active.model !== t.model) {
      clear();
      const key = version;
      path = route(t.from, t.to);
      const r = path;
      const count = Math.max(50, Math.ceil(r.angle * 190));
      points = Array.from(
        { length: count + 1 },
        (_, i) => r.sample(i / count).position,
      );
      last = -1;
      Model.fromGltfAsync({
        url: "/fleet/" + t.model + "_nologo.glb",
        customShader: livery,
        forwardAxis: Axis.X,
        allowPicking: false,
        incrementallyLoadTextures: false,
      })
        .then((model) => {
          if (key !== version || scene.isDestroyed()) {
            model.destroy();
            return;
          }
          plane = scene.primitives.add(model);
          // Cesium signals ready before submitting the first visible draw commands.
          model.readyEvent.addEventListener(() => {
            postLoadFrames = 3;
          });
        })
        .catch((err) => {
          console.error(err);
          canvas.dispatchEvent(new Event("aircraft-error"));
        });
    }
    active = t;
    if (v !== view) {
      yaw = v === "Orbit" ? 1.15 : 0.52;
      elevation = v === "Orbit" ? 0.48 : 0.29;
      range = 1;
    }
    view = v;
  }
  function close() {
    return active && (view === "Follow" || view === "Orbit");
  }
  function draw(
    progress: number,
    manual?: { lat: number; lon: number; z: number },
  ) {
    if (!path || !active) return;
    const s = path.sample(progress);
    const { position, up, side, forward, pitch, roll } = s;
    const cam = scene.camera;
    const lens = cam.frustum as PerspectiveFrustum;
    const following = close();
    if (following) {
      const lateral = add(
        mul(forward, -Math.cos(yaw)),
        mul(side, Math.sin(yaw)),
      );
      const away = add(
        mul(lateral, Math.cos(elevation)),
        mul(up, Math.sin(elevation)),
      );
      const right = norm(cross(up, away));
      lens.fov = 0.82;
      cam.setView({
        destination: add(position, mul(away, range * 370000)),
        orientation: { direction: mul(away, -1), up: cross(away, right) },
      });
    } else if (view === "Route" || view === "Global") {
      const middle = path.sample(0.5);
      const half = path.angle / 2;
      // Keep both airports on the visible hemisphere even for near-antipodal routes.
      const radius = 6378137;
      const d = Math.max(
        (1 / Math.max(0.001, Math.cos(half))) * 1.02,
        view === "Global" ? 2.55 : 1.015 + Math.sin(half) * 1.5,
      );
      let vf =
        view === "Global"
          ? Math.asin(1 / d) * 1.55
          : Math.atan2(Math.sin(half), d - Math.cos(half)) * 1.54;
      if (manual) vf = Math.atan(Math.tan(vf) / manual.z);
      lens.fov = Math.min(
        2.6,
        2 *
          Math.atan(
            Math.tan(vf) *
              Math.max(Number(lens.aspectRatio), 1 / Number(lens.aspectRatio)),
          ),
      );
      // Look across the route plane so the geodesic arc stays visible.
      const offset = view === "Route" ? 0.39 : 0.2;
      const eye = add(
        add(middle.position, mul(middle.up, radius * (d - 1))),
        mul(middle.side, offset * radius * (d - 1)),
      );
      const direction =
        view === "Global"
          ? norm(mul(eye, -1))
          : norm(add(mul(middle.up, -1), mul(middle.side, -offset)));
      const screenUp =
        view === "Route"
          ? middle.side
          : norm(cross(middle.up, norm(cross(V.UNIT_Z, middle.up))));
      const north = norm(cross(cross(direction, screenUp), direction));
      if (manual) {
        const yaw = Quaternion.fromAxisAngle(
          north,
          ((manual.lon - middle.lon) * Math.PI) / 180,
        );
        const tilt = Quaternion.fromAxisAngle(
          cross(direction, north),
          ((middle.lat - manual.lat) * Math.PI) / 180,
        );
        const rotation = Matrix3.fromQuaternion(
          Quaternion.multiply(yaw, tilt, new Quaternion()),
        );
        const turn = (v: V) => Matrix3.multiplyByVector(rotation, v, new V());
        cam.setView({
          destination: turn(eye),
          orientation: { direction: turn(direction), up: turn(north) },
        });
      } else
        cam.setView({
          destination: eye,
          orientation: { direction, up: north },
        });
    }
    const width = scene.canvas.clientWidth,
      height = scene.canvas.clientHeight;
    const metersPerPixel =
      (2 *
        V.distance(cam.position, position) *
        Math.tan(Number(lens.fov) / 2)) /
      Math.max(width, height);
    const span = following
      ? Math.min(145000, Math.min(width, height) * 0.53 * metersPerPixel)
      : Math.max(55, metersPerPixel * 34);
    if (plane) {
      if (plane.ready && postLoadFrames > 0 && --postLoadFrames === 0)
        canvas.dataset.aircraft = active.model;
      const nose = add(mul(forward, Math.cos(pitch)), mul(up, Math.sin(pitch)));
      const wing = add(
        mul(side, Math.cos(roll)),
        mul(cross(nose, side), Math.sin(roll)),
      );
      const top = cross(nose, wing);
      const basis = new Matrix3(
        nose.x,
        wing.x,
        top.x,
        nose.y,
        wing.y,
        top.y,
        nose.z,
        wing.z,
        top.z,
      );
      // The mesh origin follows the WGS84 route. Lift the enlarged display mesh just enough to clear the surface.
      plane.scale = Math.max(1, span / fleet[active.model][2]);
      plane.modelMatrix = Matrix4.fromRotationTranslation(
        basis,
        add(position, mul(up, 0.095 * span)),
      );
      plane.show = active.status !== "reserved" || following === true;
      const sunMix = Math.cos(progress * Math.PI * 1.4);
      light.direction = norm(
        add(
          mul(up, -0.72 - 0.28 * sunMix),
          add(mul(side, -0.58 * Math.sin(progress * Math.PI)), mul(forward, 0.35)),
        ),
      );
      light.intensity = 1.9 + 1.1 * Math.max(0, sunMix);
    }
    lines.show = !following;
    if (!following && progress !== last) {
      const ix = progress * (points.length - 1);
      done.show = progress > 0;
      ahead.show = progress < 1;
      if (done.show)
        done.positions = [...points.slice(0, Math.ceil(ix)), position];
      if (ahead.show)
        ahead.positions = [position, ...points.slice(Math.floor(ix) + 1)];
      last = progress;
    }
    if (import.meta.env.DEV)
      canvas.dataset.pose = JSON.stringify([s.lat, s.lon, s.alt, progress]);
  }
  return {
    destroy() {
      clear();
      livery.destroy();
    },
    draw,
    set,
    close,
    clear,
    center: () => ({ ...path!.sample(0.5), z: 1 }),
    get settled() {
      return plane?.ready === true && postLoadFrames === 0;
    },
    get origin() {
      return active?.from.code;
    },
    get destination() {
      return active?.to.code;
    },
    get sensitivity() {
      return view === "Route" && path ? Math.min(1, path.angle * 0.64) : 1;
    },
    get active() {
      return !!active;
    },
    get hidden() {
      return active && (view === "Focus" || view === "Window");
    },
    orbit(x: number, y: number) {
      yaw += x * 0.012;
      elevation = Math.min(1.48, Math.max(0.14, elevation + y * 0.009));
    },
    zoom(factor: number) {
      range = Math.min(3, Math.max(0.00055, range / factor));
    },
  };
}
