import { route } from "./path";
import { PolylineCollection } from "cesium";
import { airspace } from "./airspace";
import type { Trip, View } from "./journey";
import {
  PerspectiveFrustum,
  Scene,
  Color,
  Primitive,
  GeometryInstance,
  EllipsoidGeometry,
  MaterialAppearance,
  Material,
  Cartesian3,
  Cartesian2,
  SceneTransforms,
  Ellipsoid,
} from "cesium";
import {segment} from "./journey"; import { airport, type Location } from "./travel";

const shader = `
czm_material czm_getMaterial(czm_materialInput i){
 czm_material m=czm_getDefaultMaterial(i);
 vec3 n=normalize(czm_inverseViewRotation*i.normalEC);
 vec2 uv=vec2(fract(atan(n.y,n.x)/6.2831853+.5+cloudDrift),asin(n.z)/3.14159265+.5);
 vec2 surfUv=vec2(atan(n.y,n.x)/6.2831853+.5,asin(n.z)/3.14159265+.5);
 float light=dot(n,normalize(sunDir));
 float day=smoothstep(-.18,.38,light);
 float twilight=exp(-pow((light+.02)/.14,2.));
 vec3 surface=texture(dayMap,surfUv).rgb;
 float cloud=texture(cloudMap,uv).r;
 if(detailLevel>0.){
 vec2 localUV=fract(uv*17.);
 float wisps=texture(cloudMap,localUV).r;
 cloud=clamp(cloud*.83+wisps*(.32+cloud*.42),0.,1.);
 }
 cloud*=cloudAmount;
 vec3 night=texture(nightMap,surfUv).rgb;
 float rim=haze*pow(1.-max(0.,dot(i.normalEC,normalize(i.positionToEyeEC))),2.8);
 vec3 dayCol=mix(surface*vec3(.92,.98,1.06),vec3(.97,.98,1.),cloud*.78)*(.46+.68*max(light,0.));
 vec3 dawnGlow=vec3(.92,.54,.28)*twilight*.28;
 vec3 dark=night*vec3(1.75,1.28,.76)+surface*.055+vec3(.006,.019,.045);
 m.diffuse=mix(dark,dayCol,day)+dawnGlow+vec3(.31,.60,.95)*rim*(.28+.72*day);
 return m;
}`;
const home = { lon: 78.5, lat: 20, z: 1 };
const homeSun = new Cartesian3(0.76, 0.59, 0.28);
const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export function earth(canvas: HTMLCanvasElement, low: boolean) {
  const scene = new Scene({
    canvas,
    creditContainer: document.getElementById("credits")!,
    contextOptions: { webgl: { alpha: true } },
    scene3DOnly: true,
  });
  scene.backgroundColor = Color.TRANSPARENT;
  scene.screenSpaceCameraController.enableInputs = false;
  scene.highDynamicRange = false;
  const camera = scene.camera;
  const air = airspace(scene);
  const paths: PolylineCollection = scene.primitives.add(
    new PolylineCollection(),
  );
  let atlasCodes = new Set<string>();
  let atlasDistance = 1;
  let idleSpin = true;

  let progress = () => 0;
  let balanced = false,
    adaptive = 1,
    frameCost = 0,
    frameCount = 0;
  let manual = false,
    rendered = -1;

  // Decode local imagery before showing the first frame to avoid placeholder textures.
  const maps = ["daymap", "nightmap", "clouds"].map((name) => {
    const image = new Image();
    image.src = "/earth_" + name + ".webp";
    return image;
  });
  let ready = false;
  canvas.parentElement!.style.transition = "opacity 0.55s ease";
  canvas.parentElement!.style.opacity = "0";
  Promise.all(maps.map((m) => m.decode()))
    .then(() => {
      ready = true;
    })
    .catch(() => {
      canvas.parentElement!.style.opacity = "1";
      canvas.replaceWith("Earth imagery could not load. Please reload.");
    });
  let reducedOverride = false;
  const material = new Material({
    fabric: {
      type: "EarthSurface",
      uniforms: {
        detailLevel: 0,
        cloudAmount: 1,
        cloudDrift: 0,
        sunDir: homeSun.clone(),
        haze: 1,
        dayMap: maps[0],
        nightMap: maps[1],
        cloudMap: maps[2],
      },
      source: shader,
    },
    translucent: false,
  });
  scene.primitives.add(
    new Primitive({
      geometryInstances: new GeometryInstance({
        geometry: new EllipsoidGeometry({
          radii: Ellipsoid.WGS84.radii,
          stackPartitions: 192,
          slicePartitions: 384,
          vertexFormat:
            MaterialAppearance.MaterialSupport.TEXTURED.vertexFormat,
        }),
      }),
      appearance: new MaterialAppearance({
        material,
        flat: true,
        closed: true,
        translucent: false,
      }),
      compressVertices: false,
      asynchronous: false,
    }),
  );
  const pos = { ...home };
  let vx = 0,
    vy = 0,
    target = 1,
    frame = 0,
    last = 0,
    dirty = true;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const isReduced = () => reduced.matches || reducedOverride;
  let move: ((time: number) => void) | undefined;
  function fly(to: Location, spin = false, done?: () => void, z = 1.85) {
    const a = { ...pos },
      delta = ((((to.lon - a.lon) % 360) + 540) % 360) - 180;
    const travel = spin ? 540 + ((delta + 360) % 360) : delta;
    let start: number | undefined;
    vx = vy = 0;
    move = (time) => {
      start ??= time;
      const t = clamp(
        (time - start) / (isReduced() ? 1 : spin ? 5200 : 1700),
        0,
        1,
      );
      const smooth = (x: number) => x * x * (3 - 2 * x);
      const u = 1 - (1 - t) ** 2.6;
      const f = spin ? u * u * (3 - 2 * u) : smooth(t);
      pos.lon = a.lon + travel * f;
      pos.lat = a.lat + (to.lat - a.lat) * (spin ? smooth(t) : f);
      pos.z = target = spin
        ? a.z +
          (0.95 - a.z) * smooth(Math.min(1, t * 2.8)) +
          (z - 0.95) * smooth(Math.max(0, (t - 0.58) / 0.42))
        : a.z + (z - a.z) * f;
      if (t === 1) {
        move = undefined;
        if (done) requestAnimationFrame(done);
      }
    };
  }
  const pointers = new Map<number, PointerEvent>();
  const gap = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  };
  function zoom(scale: number) {
    if (air.close()) {
      dirty = true;
      air.zoom(scale);
      return;
    }
    if (air.active) manual = true;
    if (!move) target = clamp(target * scale, 0.77, 7);
  }
  canvas.onwheel = (e) => {
    e.preventDefault();
    zoom(Math.exp(-e.deltaY * 0.0016));
  };
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
    vx = vy = 0;
  };
  canvas.onlostpointercapture = (e) => {
    pointers.delete(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    const p = pointers.get(e.pointerId);
    if (!p || move) return;
    const d = pointers.size === 2 ? gap() : 0;
    pointers.set(e.pointerId, e);
    if (d) {
      zoom(gap() / d);
      return;
    }
    if (air.close()) {
      dirty = true;
      air.orbit(p.clientX - e.clientX, e.clientY - p.clientY);
      return;
    }
    if (air.active) manual = true;
    const scale =
      (143 * (air.active ? air.sensitivity : 1)) /
      Math.min(canvas.clientWidth * 0.75, canvas.clientHeight) /
      pos.z;
    const dx = (p.clientX - e.clientX) * scale,
      dy = (e.clientY - p.clientY) * scale;
    pos.lon += dx;
    pos.lat += dy;
    dirty = true;
    vx = (dx * 16) / Math.max(10, e.timeStamp - p.timeStamp);
    vy = (dy * 16) / Math.max(10, e.timeStamp - p.timeStamp);
  };
  function getPins(){return Array.from(document.querySelectorAll<HTMLElement>(".planet .marker"),el=>{
 const a=airport(el.id)
 return {el,a,point:Cartesian3.fromDegrees(a.lon,a.lat)}
 })}
 let pins=getPins()
 const observer=new MutationObserver(()=>{pins=getPins();dirty=true})
 observer.observe(canvas.parentElement!,{childList:true})
  const readout = document.querySelector<HTMLElement>("#coords")!;
  const pixel = new Cartesian2();
  const resize = new ResizeObserver(() => (dirty = true));
  resize.observe(canvas);
  let warmup = 4;
  function draw(time: number) {
    frame = requestAnimationFrame(draw);
    if (!ready || air.hidden || !canvas.clientWidth || !canvas.clientHeight)
      return;
    const dt = Math.min(3, (time - last) / 16.67);
    if (low && dt < 1.8) return;
    // Change resolution in steps after sustained load, never on each individual frame.
    if (
      balanced &&
      air.active &&
      time - last < 100 &&
      rendered !== progress()
    ) {
      frameCost += time - last;
      if (++frameCount >= 45) {
        const mean = frameCost / frameCount;
        adaptive = clamp(
          adaptive + (mean > 21 ? -0.1 : mean < 17 ? 0.05 : 0),
          0.68,
          1.2,
        );
        frameCount = 0;
        frameCost = 0;
      }
    }
    last = time;
    const size = Math.round(
      canvas.clientWidth *
        (low ? 0.72 : balanced ? adaptive : Math.min(devicePixelRatio, 1.65)),
    );
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const h = Math.round(size / aspect);
    if (size !== canvas.width || h !== canvas.height) {
      canvas.width = size;
      canvas.height = h;
      dirty = true;
    }
    if (move) {
      move(time);
      dirty = true;
    } else {
      if (pointers.size) {
        vx *= 0.85 ** dt;
        vy *= 0.85 ** dt;
      }
      if (
        !pointers.size &&
        !isReduced() &&
        Math.abs(vx) + Math.abs(vy) > 0.001
      ) {
        pos.lon += vx * dt;
        pos.lat += vy * dt;
        vx *= 0.93 ** dt;
        vy *= 0.93 ** dt;
        dirty = true;
      }
      if (Math.abs(target - pos.z) > 0.0001) {
        pos.z += (target - pos.z) * (isReduced() ? 1 : 1 - 0.82 ** dt);
        dirty = true;
      }
      if (
        idleSpin &&
        !air.active &&
        !atlasCodes.size &&
        !pointers.size &&
        !isReduced() &&
        Math.abs(vx) + Math.abs(vy) < 0.02
      ) {
        pos.lon += 0.022 * dt;
        dirty = true;
      }
    }
    const current = air.active ? progress() : 0;
    if (
      !dirty &&
      warmup === 0 &&
      (!air.active || (current === rendered && air.settled))
    )
      return;
    rendered = current;
    dirty = false;
    if (!air.active) pos.lat = clamp(pos.lat, -89, 89);
    // Keep the projected radius proportional to zoom as camera altitude changes.
    // Pull back for longer arcs but preserve projected radius via the field of view.
    const height =
      6378137 * (Math.sqrt(1 + (4.65 * atlasDistance ** 2) / pos.z ** 2) - 1);
    const lens = camera.frustum as PerspectiveFrustum;
    lens.aspectRatio = aspect;
    const reference = Math.min(
      canvas.clientWidth * 0.75,
      canvas.clientHeight * 0.9,
    );
    lens.fov =
      2 *
      Math.atan(
        Math.max(canvas.clientWidth, canvas.clientHeight) /
          reference /
          atlasDistance /
          Math.sqrt(3),
      );
    camera.setView({
      destination: Cartesian3.fromDegrees(pos.lon, pos.lat, height),
    });
    material.uniforms.detailLevel = air.close() ? 1 : 0;
    if (air.active && !isReduced()) {
      const sunAngle = -1.1 + current * Math.PI * 1.45;
      material.uniforms.sunDir = new Cartesian3(
        Math.cos(sunAngle),
        Math.sin(sunAngle),
        0.26,
      );
      material.uniforms.cloudDrift = ((time * 0.000004) % 1);
    } else if (!air.active) {
      material.uniforms.sunDir = homeSun;
      material.uniforms.cloudDrift = 0;
    }
    air.draw(current, manual ? pos : undefined);
    (scene as Scene & { initializeFrame(): void }).initializeFrame();
    scene.render();
    if (warmup > 0 && --warmup === 0) canvas.parentElement!.style.opacity = "1";
    const labels: { x: number; y: number; width: number }[] = [];
    for (const { a, point, el } of pins) {
      const visible =
        !air.close() &&
        Cartesian3.dot(camera.position, point) >
          Cartesian3.magnitudeSquared(point) * (air.active ? 1 : 1.025);
      const pt =
        visible &&
        SceneTransforms.worldToWindowCoordinates(scene, point, pixel);
      el.hidden = !pt || (atlasCodes.size > 0 && !atlasCodes.has(a.code));
      el.dataset.atlas = String(atlasCodes.has(a.code));
      if (air.active) {
        el.dataset.endpoint =
          air.origin === a.code
            ? "origin"
            : air.destination === a.code
              ? "target"
              : "other";
      } else delete el.dataset.endpoint;
      if (pt) {
        if (atlasCodes.has(a.code)) {
          const width = a.city.length * 7 + 17;
          const crowded = labels.some(
            (l) =>
              Math.abs(l.y - pt.y) < 19 &&
              pt.x < l.x + l.width &&
              l.x < pt.x + width,
          );
          el.classList.toggle("dotOnly", crowded);
          if (!crowded) labels.push({ x: pt.x, y: pt.y, width });
        } else el.classList.remove("dotOnly");
        el.style.transform = "translate(" + pt.x + "px," + pt.y + "px)";
        el.classList.toggle(
          "detail",
          pos.z > 2.6 || !["EDI", "CDG", "FCO", "IST"].includes(a.code),
        );
      }
    }
    const lon = (((pos.lon % 360) + 540) % 360) - 180;
    readout.textContent =
      Math.abs(pos.lat).toFixed(2) +
      "° " +
      (pos.lat >= 0 ? "N" : "S") +
      "   " +
      Math.abs(lon).toFixed(2) +
      "° " +
      (lon >= 0 ? "E" : "W");
  }
  frame = requestAnimationFrame(draw);
  return {
    fly,
    pick(){
      const p=scene.camera.pickEllipsoid(new Cartesian2(canvas.clientWidth/2,canvas.clientHeight/2),Ellipsoid.WGS84)
      if(!p)return
      const c=Ellipsoid.WGS84.cartesianToCartographic(p)
      return {lat:c.latitude*180/Math.PI,lon:c.longitude*180/Math.PI}
    },
    setIdle(value: boolean) {
      idleSpin = value;
      if (value) dirty = true;
    },
    zoom,
    atlas(list: Trip[], codes: Set<string>, focus?: Location) {
      move = undefined;
      vx = vy = 0;
      manual = false;
      air.clear();
      paths.removeAll();
      atlasCodes = codes;
      atlasDistance = 1;
      const routes = new Set<string>();
      for (const trip of list.flatMap(t=>t.plan?.legs.map(({from,to})=>({from,to}))||[{from:t.from,to:t.to}])) {
        const key = [trip.from.code, trip.to.code].sort().join("-");
        if (routes.has(key)) continue;
        routes.add(key);
        const path = route(trip.from, trip.to);
        const n = Math.max(42, Math.ceil(path.angle * 190));
        const positions = Array.from({ length: n + 1 }, (_, i) => {
          const point = path.sample(i / n);
          return Cartesian3.fromDegrees(point.lon, point.lat, point.alt + 500);
        });
        paths.add({
          positions,
          width: 2.2,
          material: Material.fromType("Color", {
            color: Color.fromCssColorString("#E9D5AF"),
          }),
        });
      }
      if (import.meta.env.DEV) canvas.dataset.routes = String(paths.length);
      dirty = true;
      if (focus && routes.size === 1) {
        const path = route(list[0].from, list[0].to);
        atlasDistance = Math.max(
          1,
          0.57 / Math.max(0.01, Math.cos(path.angle / 2)),
        );
        fly(path.sample(0.5), false, undefined, 1);
      } else if (focus) fly(focus, false, undefined, 1);
    },
    flight(t: Trip | undefined, v: View, getProgress: () => number) {
      let index=-1
 const update=(value:number)=>{
 if(!t)return 0
 const leg=segment(t,value)
 if(index!==leg.index){
 index=leg.index
 air.set(leg.trip,v)
 paths.removeAll()
 t.plan?.legs.forEach((l,i)=>{
 if(i===index)return
 const r=route(l.from,l.to)
 paths.add({positions:Array.from({length:501},(_,j)=>r.sample(j/500).position),width:1.7,material:Material.fromType("Color",{color:Color.fromCssColorString(i<index?"#dec193":"#7999af")})})
 })
 }
 return leg.progress
 }
 progress=()=>update(getProgress());
      manual = false;
      rendered = -1;
      if(t)update(getProgress());else{air.clear();paths.removeAll()}
      dirty = true;
      if (t) {
        move = undefined;
        vx = vy = 0;
        Object.assign(pos, air.center());
        target = pos.z;
      }
    },
    setQuality(
      value: boolean,
      medium = false,
      cloud = true,
      atmosphere = true,
      motionReduced = false,
    ) {
      balanced = medium;
      material.uniforms.cloudAmount = Number(cloud);
      material.uniforms.haze = Number(atmosphere);
      reducedOverride = motionReduced;
      low = value;
      dirty = true;
    },
    reset: () => fly(home, false, undefined, 1),
    destroy() {
      resize.disconnect();
      cancelAnimationFrame(frame);
      observer.disconnect();air.destroy();
      scene.destroy();
    },
  };
}
