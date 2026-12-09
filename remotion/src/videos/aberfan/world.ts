// Aberfan Disaster (1966): Welsh mining village below Merthyr Mountain,
// Pantglas Junior School, seven colliery spoil tips, Tip 7 over springs,
// rain, a distant slurry slide (never an impact close-up, no bodies),
// rescue digging by hand, tribunal, tips removed, memorial garden.
// Bridge look values unchanged: day az75/el48, golden az6/el7, ink
// #030303, plum #241726, grain OFF. update(id,f,camera) is pure.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, house, tri, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD, brick } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private village = new THREE.Group(); private tribunal = new THREE.Group();
  private school = new THREE.Group(); private tips = new THREE.Group();
  private greenTips = new THREE.Group(); private slurry = new THREE.Group();
  private rain = new THREE.Group(); private castle = new THREE.Group();
  private springs = new THREE.Group(); private candles = new THREE.Group();
  private rescue = new THREE.Group(); private removal = new THREE.Group();
  private garden = new THREE.Group(); private mist = new THREE.Group();
  private petition = new THREE.Group(); private cart = new THREE.Group(); private tramway = new THREE.Group();
  private diggerArm = new THREE.Group(); private wheel = new THREE.Group();
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = false; // village casters off; enabled only for tribunal in update (hidden-set shadow band) this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a");
    const slate = lam("slateRoof", () => ({ map: roofHD("#5a6474", true) }));
    const brickM = lam("schoolBrick", () => ({ map: brick() }));
    const spoil = M("spoil", "#655a4e"), spoil2 = M("spoil2", "#756657"), slurryM = M("slurry", "#5d4c3c");
    const hillM = M("hillGreen", "#6f9455"), hillM2 = M("hillGreen2", "#7fa35e");
    const sandM = M("sand", "#e3c184"), waterM = M("springWater", "#5fa8c9");

    // ---------- village ground, road, mountain ----------
    {
      const G = this.village, b = new Batch();
      G.add(bx(lam("aberGrass", () => ({ map: grassHD() })), -70, -0.12, -60, 70, -0.06, 34));
      G.add(bx(M("playground", "#b3aa9c"), -24, -0.05, -3.4, 24, 0, 7.5)); // school yard / Moy Road
      G.add(bx(M("road", "#6a6a72"), -24, 0, 5.2, 24, 0.02, 7.5));
      for (let i = 0; i < 10; i++) b.add(quadUp(-20 + i * 4.4, -18.4 + i * 4.4, 6.25, 6.5, 1, 1, 0.04), white);
      // terraced houses either side + behind, chapel right
      for (let i = 0; i < 4; i++) {
        house(b, -17.5 + i * 0.2, -8 - i * 6.5, Math.PI / 2, 6, 5, 5.6, i);
        house(b, 17.5 - i * 0.2, -8 - i * 6.5, -Math.PI / 2, 6, 5, 5.6, i + 3);
      }
      for (let i = 0; i < 5; i++) {
        if (Math.abs(-20 + i * 10) < 9) continue;
        house(b, -20 + i * 10, -15.5, 0, 7, 5.5, 6, i + 1);
      }
      for (let i = 0; i < 14; i++) {
        const x = -26 + i * 4.1, z = i % 2 ? 10.5 : -17 - (i % 3) * 2;
        if (Math.abs(x) < 19 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_cone", x, 0, z, 5.5 + (i % 4));
      }
      b.build(G, false);
      G.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) mm.receiveShadow = false; }); // ground: no black shadow band across the yard
      // Merthyr Mountain behind
      const hill = sph(hillM, 24, -8, -9, -38, 1.5, 0.62, 0.8); hill.castShadow = false; G.add(hill);
      const hill2 = sph(hillM2, 20, 20, -8, -36, 1.3, 0.58, 0.75); hill2.castShadow = false; G.add(hill2);
      const hill3 = sph(hillM, 16, -30, -7, -30, 1.2, 0.55, 0.7); hill3.castShadow = false; G.add(hill3);
      // chapel
      const chapel = new THREE.Group(); chapel.position.set(13.5, 0, -6);
      chapel.add(bx(cream, -2.4, 0, -3, 2.4, 5.2, 3));
      const croof = mesh(new THREE.ConeGeometry(3.9, 2.4, 4), slate, 0, 6.4, 0); croof.rotation.y = Math.PI / 4; croof.scale.set(0.85, 1, 1.05); chapel.add(croof);
      for (const wx of [-1.2, 1.2]) chapel.add(bx(glassSolid, wx - 0.42, 1.6, 3, wx + 0.42, 4.1, 3.14));
      chapel.add(cyl(steelD, 0.06, 0.06, 1.6, 0, 8.2, 0, 8));
      chapel.add(bx(steelD, -0.45, 8.55, -0.05, 0.45, 8.68, 0.05));
      G.add(chapel);
      R.add(G);
    }
    // ---------- Pantglas Junior School ----------
    {
      const S = this.school; S.position.set(0, 0, -6.5);
      S.add(bx(brickM, -5.8, 0, -2.6, 5.8, 4.6, 2.6));
      S.add(bx(cream, -6.0, 4.6, -2.8, 6.0, 4.95, 2.8)); // cornice
      for (const sz of [-1, 1]) {
        const slab = bx(slate, -6.3, -0.09, -1.85, 6.3, 0.09, 1.85);
        slab.position.set(0, 5.85, sz * 1.32); slab.rotation.x = sz * 0.62; S.add(slab);
        const gable = mesh(tri(V(sz * 5.8, 4.95, -2.6), V(sz * 5.8, 4.95, 2.6), V(sz * 5.8, 6.75, 0)), brickM);
        S.add(gable);
      }
      for (let i = 0; i < 6; i++) {
        const x = -4.7 + i * 1.88;
        if (i === 2 || i === 3) continue;
        S.add(bx(white, x - 0.62, 1.5, 2.6, x + 0.62, 3.9, 2.72));
        S.add(bx(glassSolid, x - 0.5, 1.62, 2.72, x + 0.5, 3.78, 2.8));
        S.add(bx(white, x - 0.06, 1.62, 2.8, x + 0.06, 3.78, 2.86));
      }
      S.add(bx(M("schoolDoor", "#2f5f6a"), -0.85, 0, 2.6, 0.85, 3.1, 2.78));
      S.add(bx(glassSolid, -0.6, 1.9, 2.78, 0.6, 2.85, 2.84));
      S.add(bx(stone, -1.3, 0, 2.78, 1.3, 0.22, 3.6)); // step
      for (const cx of [-4.2, 4.2]) { S.add(bx(brickM, cx - 0.45, 6.4, -0.45, cx + 0.45, 8.0, 0.45)); S.add(cyl(M("chimPot2", "#b8684a"), 0.2, 0.24, 0.55, cx, 8.25, 0, 10)); }
      // playground fence + gate
      for (let i = 0; i < 13; i++) S.add(bx(steelD, -7.2 + i * 1.2 - 0.05, 0, 5.4, -7.2 + i * 1.2 + 0.05, 1.05, 5.5));
      S.add(bx(steelD, -7.3, 0.95, 5.4, 7.3, 1.05, 5.5));
      S.traverse((o) => { o.frustumCulled = false; const mm = o as THREE.Mesh; if (mm.isMesh) mm.castShadow = false; });
      this.village.add(S);
    }
    // ---------- colliery: headgear, chimney, sheds, spoil cart ----------
    {
      const G = this.village;
      const col = new THREE.Group(); col.position.set(-14.5, 0, -13);
      for (const sx of [-1, 1]) {
        const leg = cyl(steelD, 0.18, 0.24, 9.5, sx * 1.7, 4.4, 0, 10); leg.rotation.z = sx * 0.24; col.add(leg);
        const leg2 = cyl(steelD, 0.14, 0.18, 9.5, sx * 1.7, 4.4, -1.6, 10); leg2.rotation.z = sx * 0.24; col.add(leg2);
      }
      col.add(bx(steelD, -2.4, 8.5, -1.9, 2.4, 8.9, 0.4));
      const W = this.wheel; W.position.set(0, 7.6, 0.55);
      W.add(mesh(new THREE.TorusGeometry(1.55, 0.14, 10, 28), steelD));
      for (let i = 0; i < 3; i++) { const sp = cyl(steelD, 0.07, 0.07, 3.0, 0, 0, 0, 8); sp.rotation.z = (i / 3) * Math.PI; W.add(sp); }
      W.add(sph(yellow, 0.28, 0, 0, 0));
      col.add(W);
      col.add(cyl(brickM, 0.85, 1.15, 11, 4.6, 5.5, -2.5, 18));
      col.add(cyl(black, 0.95, 0.95, 0.7, 4.6, 11.2, -2.5, 18));
      col.add(bx(M("shed", "#8a7a62"), -4.5, 0, -3.4, 1.5, 3.2, 0.6));
      const sroof = mesh(new THREE.ConeGeometry(4.4, 1.6, 4), slate, -1.5, 4.0, -1.4); sroof.rotation.y = Math.PI / 4; sroof.scale.set(1.05, 1, 0.72); col.add(sroof);
      G.add(col);
      const C = this.cart;
      C.add(bx(steelD, -1.1, 0.55, -0.7, 1.1, 1.45, 0.7));
      C.add(sph(spoil, 0.95, 0, 1.45, 0, 1.15, 0.5, 0.72));
      for (const [wx, wz] of [[-0.8, 0.72], [0.8, 0.72], [-0.8, -0.72], [0.8, -0.72]] as const) {
        const wh = cyl(black, 0.34, 0.34, 0.16, wx, 0.34, wz, 14); wh.rotation.x = Math.PI / 2; C.add(wh);
      }
      C.position.set(-7.5, 0, 1.5); G.add(C);
      // tramway rails toward the tips
      this.tramway.add(cableBetween(steelD, V(-8.2, 0.12, 1.5), V(-3, 3.2, -17), 0.06));
      this.tramway.add(cableBetween(steelD, V(-6.8, 0.12, 1.5), V(-1.6, 3.2, -17), 0.06));
      G.add(this.tramway);
    }
    // ---------- seven spoil tips + green replacements ----------
    {
      const tipData: [number, number, number, number][] = [
        [-17, -27, 6.5, 5], [-11, -29, 8, 6], [-5, -27.5, 7, 5.5], [1.5, -25.5, 9, 8.5],
        [8.5, -28, 7.5, 6], [14, -27, 6.5, 5], [19, -29, 8, 5.5],
      ];
      tipData.forEach(([x, z, r, h], i) => {
        const tip = cyl(i === 3 ? spoil : spoil2, r * 0.16, r, h, x, h / 2 - 0.4, z, 22);
        this.tips.add(tip);
        this.tips.add(sph(i === 3 ? spoil : spoil2, r * 0.2, x, h - 0.4, z, 1, 0.42, 1));
        for (let k = 0; k < 5; k++) {
          const a = k * 1.7 + i, rr = r * (0.45 + (k % 3) * 0.18);
          this.tips.add(sph(spoil2, 0.7 + (k % 3) * 0.3, x + Math.cos(a) * rr, h * (0.25 + (k % 2) * 0.22), z + Math.sin(a) * rr * 0.5, 1.3, 0.55, 1));
        }
        const green = cyl(i % 2 ? hillM : hillM2, r * 0.4, r * 0.92, h * 0.62, x, h * 0.31 - 0.4, z, 22);
        this.greenTips.add(green);
      });
      this.village.add(this.tips, this.greenTips);
    }
    // ---------- slurry tongue (distant, no bodies) ----------
    {
      for (let i = 0; i < 16; i++) {
        const u = i / 15, x = Math.sin(i * 1.9) * 2.2 * (1 - u * 0.4), z = -u * 8, y = 0.35 + (1 - u) * 0.9;
        this.slurry.add(sph(i % 2 ? slurryM : spoil, 1.05 + (i % 4) * 0.3, x, y, z, 1.55, 0.45, 1.15));
      }
      for (let i = 0; i < 8; i++) this.slurry.add(sph(spoil2, 0.55 + (i % 3) * 0.22, -4 + i * 1.15, 0.35, 0.8 + (i % 2) * 0.7, 1.3, 0.55, 1));
      this.slurry.traverse((o) => { o.frustumCulled = false; const mm = o as THREE.Mesh; if (mm.isMesh) mm.castShadow = false; });
      this.village.add(this.slurry);
    }
    // ---------- springs, rain, mist, sandcastle, petition, candles ----------
    {
      for (let i = 0; i < 4; i++) {
        const stream = bx(waterM, -0.36, 0, -1.1, 0.36, 0.1, 1.1);
        stream.position.set(7.6 + i * 1.5, 0.14, -10.8); stream.rotation.x = 0.05;
        this.springs.add(stream);
        const puddle = cyl(waterM, 1.15, 1.15, 0.07, 7.6 + i * 1.5, 0.06, -9.6, 18); puddle.scale.z = 0.62;
        this.springs.add(puddle);
      }
      this.village.add(this.springs);
      const rainMat = new THREE.MeshBasicMaterial({ color: "#bcd9ea", transparent: true, opacity: 0.55 });
      for (let i = 0; i < 110; i++) {
        const drop = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.85, 5), rainMat,
          -15 + ((i * 61) % 300) / 10, 1 + ((i * 47) % 90) / 10, -13 + ((i * 37) % 190) / 10);
        drop.rotation.z = 0.16; drop.castShadow = false; drop.layers.set(NOINK);
        this.rain.add(drop);
      }
      this.village.add(this.rain);
      const mistMat = new THREE.MeshBasicMaterial({ color: "#e8eef2", transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
      for (let i = 0; i < 5; i++) {
        const m = mesh(new THREE.PlaneGeometry(17 - i * 1.6, 2.6), mistMat, -6 + i * 3.2, 1.5 + (i % 2) * 0.8, -9 - i * 1.3);
        m.castShadow = false; m.layers.set(NOINK); this.mist.add(m);
      }
      this.village.add(this.mist);
      const CA = this.castle; CA.position.set(-3.1, 0, 5.6);
      CA.add(cyl(sandM, 0.55, 1.25, 1.5, 0, 0.75, 0, 18));
      for (const [tx, tz] of [[-1.05, 0.35], [1.05, 0.35], [0, -0.85]] as const) {
        CA.add(cyl(sandM, 0.34, 0.46, 1.15, tx, 0.57, tz, 14));
        CA.add(mesh(new THREE.ConeGeometry(0.42, 0.55, 14), sandM, tx, 1.42, tz));
      }
      CA.add(bx(M("castleDoor", "#8a6a44"), -0.28, 0, 0.92, 0.28, 0.72, 1.05));
      const bucket = cyl(red, 0.42, 0.32, 0.62, 2.0, 0.31, 0.7, 16); CA.add(bucket);
      const puddle = cyl(waterM, 1.7, 1.7, 0.06, 0, 0.04, 0.9, 20); puddle.scale.z = 0.6; CA.add(puddle);
      this.village.add(CA);
      const P = this.petition; P.position.set(2.0, 1.15, 4.9); P.scale.setScalar(1.05); P.rotation.x = -0.22;
      P.add(bx(white, -0.62, -0.45, -0.03, 0.62, 0.45, 0.03));
      for (let i = 0; i < 5; i++) P.add(bx(M("petitionLine", "#8a94a8"), -0.48, 0.3 - i * 0.15, 0.03, 0.48 - (i % 2) * 0.22, 0.35 - i * 0.15, 0.05));
      this.village.add(P);
      for (let i = 0; i < 9; i++) {
        const x = -4.4 + i * 1.1;
        this.candles.add(cyl(cream, 0.11, 0.13, 0.55 + (i % 3) * 0.14, x, 0.3, 6.7, 10));
        const flame = sph(new THREE.MeshBasicMaterial({ color: "#ffcf7a" }), 0.11, x, 0.72 + (i % 3) * 0.14, 6.7, 0.75, 1.5, 0.75);
        flame.castShadow = false; flame.layers.set(NOINK); this.candles.add(flame);
        this.candles.add(sph(M("flower" + (i % 3), ["#c25a7a", "#e8b93a", "#f2e3c2"][i % 3]), 0.2, x + 0.42, 0.16, 6.45, 1, 0.7, 1));
      }
      this.village.add(this.candles);
    }
    // ---------- rescue props + removal machines ----------
    {
      for (let i = 0; i < 6; i++) {
        const x = -5.5 + i * 2.1, sh = new THREE.Group(); sh.position.set(x, 0.75, -0.6 - (i % 2) * 0.8); sh.rotation.z = 0.55; sh.rotation.x = -0.3;
        sh.add(cyl(wood, 0.05, 0.05, 1.7, 0, 0.4, 0, 8));
        sh.add(bx(steelD, -0.2, -0.75, -0.04, 0.2, -0.28, 0.04));
        this.rescue.add(sh);
        this.rescue.add(cyl(i % 2 ? steelD : yellow, 0.34, 0.27, 0.55, x + 0.75, 0.28, 1.6 + (i % 2) * 0.7, 14));
      }
      const barrow = new THREE.Group(); barrow.position.set(6.8, 0, 2.2); barrow.rotation.y = -0.5;
      barrow.add(bx(M("barrow", "#3e7d4a"), -0.95, 0.55, -0.55, 0.95, 1.05, 0.55));
      barrow.add(sph(spoil, 0.7, 0, 1.05, 0, 1.25, 0.45, 0.7));
      const bw = cyl(black, 0.36, 0.36, 0.16, 1.05, 0.36, 0, 14); bw.rotation.x = Math.PI / 2; barrow.add(bw);
      this.rescue.add(barrow);
      this.village.add(this.rescue);
      const digger = new THREE.Group(); digger.position.set(-6.6, 0, 3.0); digger.rotation.y = 0.85;
      digger.add(bx(black, -1.5, 0, -0.95, 1.5, 0.65, -0.45)); digger.add(bx(black, -1.5, 0, 0.45, 1.5, 0.65, 0.95));
      digger.add(bx(yellow, -1.35, 0.65, -0.95, 1.1, 1.75, 0.95));
      digger.add(bx(glassSolid, -1.2, 1.75, -0.75, 0.1, 2.75, 0.75));
      digger.add(bx(yellow, -1.35, 2.75, -0.9, 0.25, 2.95, 0.9));
      const A = this.diggerArm; A.position.set(1.1, 1.7, 0);
      const arm1 = bx(yellow, 0, -0.22, -0.2, 3.1, 0.22, 0.2); arm1.rotation.z = 0.5; arm1.position.set(1.25, 0.72, 0); A.add(arm1);
      const arm2 = bx(yellow, 0, -0.17, -0.16, 2.5, 0.17, 0.16); arm2.rotation.z = -0.85; arm2.position.set(3.35, 0.65, 0); A.add(arm2);
      A.add(bx(steelD, 4.15, -0.85, -0.55, 4.95, -0.15, 0.55));
      digger.add(A); this.removal.add(digger);
      const truck = new THREE.Group(); truck.position.set(7.0, 0, 3.2); truck.rotation.y = -0.45;
      truck.add(bx(M("truckCab", "#2f6a8c"), 1.5, 0.55, -0.95, 3.0, 2.25, 0.95));
      truck.add(bx(glassSolid, 2.35, 1.45, -0.8, 3.02, 2.05, 0.8));
      truck.add(bx(steelD, -2.6, 0.75, -1.05, 1.4, 2.15, 1.05));
      truck.add(sph(spoil, 1.15, -0.6, 2.15, 0, 1.7, 0.42, 0.85));
      for (const [wx, wz] of [[-1.8, 1.05], [2.0, 1.05], [-1.8, -1.05], [2.0, -1.05]] as const) {
        const wh = cyl(black, 0.52, 0.52, 0.24, wx, 0.52, wz, 16); wh.rotation.x = Math.PI / 2; truck.add(wh);
      }
      this.removal.add(truck);
      this.village.add(this.removal);
    }
    // ---------- memorial garden ----------
    {
      const G = this.garden, b = new Batch();
      G.add(bx(lam("gardenGrass", () => ({ map: grassHD() })), -13, -0.02, -11, 13, 0.03, 8));
      for (let i = 0; i < 8; i++) {
        const x = i % 2 ? 10.5 : -10.5, z = -9 + Math.floor(i / 2) * 4.5;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 4.2 + (i % 3));
      }
      for (let i = 0; i < 16; i++) {
        const x = -8.4 + (i % 8) * 2.4, z = -3.5 + Math.floor(i / 8) * 5.5;
        prop(b, kit, ["flower_redA", "flower_yellowA", "flower_purpleA"][i % 3], x, 0.12, z, 0.85);
      }
      b.build(G, false);
      G.add(bx(cream, -0.85, 0.05, -10, 0.85, 0.14, 7.5)); // central path
      G.add(bx(cream, -9, 0.05, -0.7, 9, 0.14, 0.7));
      for (const [x, z] of [[-5.2, -5.5], [5.2, -5.5], [-5.2, 2.8], [5.2, 2.8]] as const) {
        G.add(bx(M("bedSoil", "#5a4632"), x - 3.1, 0, z - 1.7, x + 3.1, 0.34, z + 1.7));
        for (let i = 0; i < 14; i++) {
          G.add(sph(M("gflower" + (i % 4), ["#c25a7a", "#e8b93a", "#f2e3c2", "#a87fc9"][i % 4]), 0.24,
            x - 2.6 + (i % 7) * 0.86, 0.52, z - 0.9 + Math.floor(i / 7) * 1.7, 1, 0.75, 1));
          G.add(cyl(M("stem", "#3e7d4a"), 0.035, 0.035, 0.42, x - 2.6 + (i % 7) * 0.86, 0.3, z - 0.9 + Math.floor(i / 7) * 1.7, 6));
        }
      }
      // memorial plaque + low wall + rows of small white stones
      G.add(bx(stone, -2.3, 0, -8.6, 2.3, 1.65, -7.9));
      G.add(bx(M("plaque", "#3d444c"), -1.8, 0.45, -7.9, 1.8, 1.35, -7.78));
      for (let i = 0; i < 4; i++) G.add(bx(yellow, -1.45, 1.12 - i * 0.2, -7.78, 1.45 - (i % 2) * 0.5, 1.17 - i * 0.2, -7.72));
      G.add(bx(stone, -10, 0, 7.6, 10, 0.75, 8.1));
      for (let i = 0; i < 36; i++) {
        G.add(sph(white, 0.3, -7.7 + (i % 12) * 1.4, 0.14, -6.6 + Math.floor(i / 12) * 0.95, 1.25, 0.45, 0.85));
      }
      G.traverse((o) => { o.frustumCulled = false; });
      this.village.add(G);
    }
    // ---------- tribunal interior ----------
    {
      const G = this.tribunal;
      G.add(bx(planks, -18, -0.35, -9, 18, 0, 11));
      G.add(bx(M("tribWall", "#f0dfbc"), -18, 0, -9.2, 18, 11, -8.4));
      G.add(bx(wood, -18, 0, -8.45, 18, 3.1, -8.25));
      for (let i = 0; i < 7; i++) G.add(bx(wood, -15 + i * 5 - 0.35, 0, -8.3, -15 + i * 5 + 0.35, 9.5, -8.05));
      for (const wx of [-6.2, 6.2]) {
        G.add(bx(glassSolid, wx - 1.7, 4.2, -8.35, wx + 1.7, 8.6, -8.2));
        G.add(bx(white, wx - 0.09, 4.2, -8.2, wx + 0.09, 8.6, -8.12));
        G.add(bx(white, wx - 1.7, 6.3, -8.2, wx + 1.7, 6.48, -8.12));
      }
      G.add(bx(wood, -7.5, 0.9, -5.6, 7.5, 2.15, -3.6)); // bench
      G.add(bx(cream, -7.7, 2.15, -5.8, 7.7, 2.38, -3.4));
      for (const cx of [-3.2, 0, 3.2]) {
        G.add(bx(M("benchChair", "#7a5638"), cx - 0.62, 2.3, -5.5, cx + 0.62, 3.7, -5.2));
        G.add(bx(white, cx - 0.55, 2.38, -4.25, cx + 0.55, 2.52, -3.65)); // papers
      }
      for (let i = 0; i < 6; i++) G.add(bx(white, -6.4 + i * 0.24, 2.38 + i * 0.09, -4.5, -5.1 + i * 0.24, 2.47 + i * 0.09, -3.8));
      const gavel = new THREE.Group(); gavel.position.set(1.9, 2.55, -3.85); gavel.rotation.z = 0.5;
      gavel.add(cyl(wood, 0.06, 0.06, 1.05, 0, 0, 0, 8));
      const gh = cyl(wood, 0.19, 0.19, 0.62, 0, 0.55, 0, 12); gh.rotation.x = Math.PI / 2; gavel.add(gh);
      G.add(gavel);
      G.add(bx(wood, -6.5, 0, 0.8, 6.5, 1.05, 2.2)); // counsel table
      for (let i = 0; i < 5; i++) G.add(bx(white, -5.4 + i * 2.6, 1.05, 1.05, -4.1 + i * 2.6, 1.2, 1.95));
      for (const lx of [-6.5, 6.5]) {
        G.add(cyl(steelD, 0.05, 0.05, 1.5, lx, 8.9, -2, 8));
        G.add(mesh(new THREE.ConeGeometry(0.8, 0.75, 16), M("lampShade", "#3e7d4a"), lx, 8.0, -2));
        const bulb = sph(new THREE.MeshBasicMaterial({ color: "#ffe2a8" }), 0.3, lx, 7.7, -2); bulb.castShadow = false; G.add(bulb);
      }
      G.traverse((o) => { o.frustumCulled = false; });
      R.add(G);
    }
    this.village.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) mm.castShadow = false; });
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }

  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(L.az), el = THREE.MathUtils.degToRad(L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id !== 10;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.village.visible = id !== 10;
    this.sun.castShadow = id === 10;
    this.tribunal.visible = id === 10;
    this.school.visible = id !== 12 && id !== 13;
    this.garden.visible = id === 12 || id === 13;
    this.tips.visible = id !== 12 && id !== 13;
    this.greenTips.visible = id === 11 || id === 12 || id === 13;
    this.slurry.visible = id === 1 || id === 7 || id === 8 || id === 9;
    this.rain.visible = id === 6 || id === 7;
    this.castle.visible = id === 6;
    this.springs.visible = id === 5 || id === 6;
    this.petition.visible = id === 5;
    this.candles.visible = id === 8 || id === 12;
    this.rescue.visible = id === 9;
    this.removal.visible = id === 11;
    this.mist.visible = id === 7 || id === 8;
    this.cart.visible = id === 2 || id === 4;
    this.tramway.visible = id === 2 || id === 4;
    this.wheel.rotation.z = id === 4 ? t * 1.6 : t * 0.5;

    // ---- hero posing (anchors from hand-checked words.json) ----
    if (id === 1) { // hook: slurry tongue already at the school side, distant
      this.slurry.position.set(5.6, 0, -4.6); this.slurry.scale.set(1, 1, 1);
    } else if (id === 4) { // spoil cart trundles toward the tips
      const u = smooth((tau - 13.45) / 4.4);
      this.cart.position.set(-7.5 + u * 3.6, u * 1.1, 1.5 - u * 7.5);
      this.cart.rotation.y = 0.35 * u;
    } else if (id === 6) { // rain soaks tip; sandcastle walls give way on the analogy
      const collapse = smooth((tau - 26.4) / 1.5);
      this.castle.scale.set(1 + collapse * 0.16, 1 - collapse * 0.45, 1 + collapse * 0.16);
      this.slurry.visible = false;
    } else if (id === 7) { // tip sank 29.88, slurry races downhill through fog, stops at school side
      const u = smooth((tau - 29.88) / 3.4);
      this.slurry.position.set(5.6, 2.2 - u * 2.2, -13.5 + u * 8.9);
      this.slurry.scale.set(0.75 + u * 0.25, 0.8 + u * 0.2, 0.8 + u * 0.2);
    } else if (id === 8 || id === 9) { // aftermath / rescue: mound against the school side, still
      this.slurry.position.set(5.6, 0, -4.6); this.slurry.scale.set(1, 1, 1);
    } else if (id === 11) { // remaining tips removed, green returns
      const u = smooth((tau - 50.92) / 4.4);
      this.tips.scale.set(1, 1 - u * 0.82, 1);
      this.greenTips.scale.set(1, 0.25 + u * 0.75, 1);
      this.diggerArm.rotation.z = Math.sin(t * 1.7) * 0.16;
    } else {
      this.tips.scale.set(1, 1, 1); this.greenTips.scale.set(1, 1, 1);
    }
    if (this.rain.visible) {
      this.rain.children.forEach((drop, i) => {
        const base = 1 + ((i * 47) % 90) / 10;
        drop.position.y = 0.4 + ((base - t * 6.5) % 9 + 9) % 9;
      });
    }
    if (this.mist.visible) this.mist.children.forEach((m, i) => { m.position.x = -6 + i * 3.2 + Math.sin(t * 0.35 + i) * 0.8; });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
