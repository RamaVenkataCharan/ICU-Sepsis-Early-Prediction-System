/**
 * build_anatomy_glb.mjs
 *
 * Author: Mekala Rama Venkata Charan (@RamaVenkataCharan)
 * Generates a stylized, multi-part cardiopulmonary GLB asset
 * (`assets/cardiopulmonary_stylized.glb`) with separately named Heart,
 * Lungs, Trachea/Bronchi, and Major Vessels meshes for Three.js GLTFLoader.
 *
 * Origin: Procedurally generated original stylized educational geometry
 * using Three.js BufferGeometry & GLTFExporter (MIT License).
 */

import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";

// Minimal FileReader polyfill for Node.js GLTFExporter binary output
if (typeof globalThis.FileReader === "undefined") {
  globalThis.FileReader = class NodeFileReader {
    readAsArrayBuffer(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          this.result = buf;
          if (typeof this.onloadend === "function") this.onloadend({ target: this });
          if (typeof this.onload === "function") this.onload({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === "function") this.onerror(err);
        });
    }
    readAsDataURL(blob) {
      blob
        .arrayBuffer()
        .then((buf) => {
          const b64 = Buffer.from(buf).toString("base64");
          this.result = `data:${blob.type || "application/octet-stream"};base64,${b64}`;
          if (typeof this.onloadend === "function") this.onloadend({ target: this });
          if (typeof this.onload === "function") this.onload({ target: this });
        })
        .catch((err) => {
          if (typeof this.onerror === "function") this.onerror(err);
        });
    }
  };
}

function makeLungGeometry(sideSign) {
  // sideSign: -1 for anatomical right (viewer left), +1 for anatomical left (viewer right)
  const geo = new THREE.SphereGeometry(1, 36, 28);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);

    // Taper smoothly toward upper apex (y > 0), broaden toward lower base (y < 0)
    const tY = (v.y + 1) * 0.5; // 0 at bottom, 1 at top
    const apexTaper = 1.0 - 0.52 * Math.pow(tY, 1.45);
    let x = v.x * 0.58 * apexTaper;
    let y = v.y * 0.96;
    let z = v.z * 0.50 * (1.0 - 0.36 * Math.pow(tY, 1.6));

    // Flatten diaphragmatic base slightly and hollow slightly downward
    if (v.y < -0.35) {
      const baseFactor = (-0.35 - v.y) / 0.65;
      y += baseFactor * 0.14 * (1 - Math.hypot(v.x, v.z) * 0.55);
    }

    // Flatten medial surface facing mediastinum and carve cardiac notch on left lung
    const isMedial = sideSign < 0 ? v.x > 0 : v.x < 0;
    if (isMedial) {
      x *= 0.56;
      if (sideSign > 0 && v.y < 0.22 && v.y > -0.72) {
        // Cardiac notch on left lung
        const notch = Math.exp(-Math.pow((v.y + 0.24) / 0.34, 2)) * 0.24;
        x += notch;
        z -= notch * 0.18;
      }
    }

    // Subtle lateral rib curvature
    x += sideSign * 0.08 * (1 - tY * 0.6);
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeTube(points, radiusStart, radiusEnd, tubularSegments = 20, radialSegments = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radiusStart, radialSegments, false);
  if (Math.abs(radiusEnd - radiusStart) > 1e-4) {
    const pos = geo.attributes.position;
    const center = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const ringIdx = Math.floor(i / (radialSegments + 1));
      const t = Math.min(1, ringIdx / tubularSegments);
      curve.getPointAt(t, center);
      v.fromBufferAttribute(pos, i).sub(center);
      const scale = (radiusStart + (radiusEnd - radiusStart) * t) / radiusStart;
      v.multiplyScalar(scale).add(center);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
  }
  return geo;
}

function makeHeartBodyGeometry() {
  const geo = new THREE.SphereGeometry(1, 36, 28);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Taper toward lower-right apex (viewer's right = +x)
    const apexT = Math.max(0, -v.y);
    const taper = 1.0 - 0.56 * Math.pow(apexT, 1.35);
    let x = v.x * 0.34 * taper + apexT * 0.14;
    let y = v.y * 0.43;
    let z = v.z * 0.30 * taper;

    // Slight bi-ventricular furrow / asymmetry
    const sulcus = Math.exp(-Math.pow((v.x - 0.05) / 0.16, 2)) * 0.025 * (1 - apexT * 0.4);
    z -= sulcus;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildScene() {
  const root = new THREE.Group();
  root.name = "CardiopulmonaryRoot";

  const matLung = new THREE.MeshStandardMaterial({
    name: "LungIceBlue",
    color: 0x62c4ff,
    roughness: 0.28,
    metalness: 0.05,
    transparent: true,
    opacity: 0.32,
  });

  const matTrachea = new THREE.MeshStandardMaterial({
    name: "TracheaIce",
    color: 0x99dcff,
    roughness: 0.36,
    metalness: 0.08,
    transparent: true,
    opacity: 0.62,
  });

  const matBronchi = new THREE.MeshStandardMaterial({
    name: "BronchiCyan",
    color: 0x7fd8ff,
    roughness: 0.34,
    metalness: 0.06,
    transparent: true,
    opacity: 0.78,
  });

  const matHeart = new THREE.MeshStandardMaterial({
    name: "HeartCoral",
    color: 0xd94646,
    roughness: 0.42,
    metalness: 0.06,
  });

  const matCoronary = new THREE.MeshStandardMaterial({
    name: "HeartCoronary",
    color: 0xff8a7a,
    roughness: 0.35,
    metalness: 0.08,
  });

  const matArtery = new THREE.MeshStandardMaterial({
    name: "VesselArtery",
    color: 0xc9424b,
    roughness: 0.38,
    metalness: 0.08,
  });

  const matVein = new THREE.MeshStandardMaterial({
    name: "VesselVein",
    color: 0x5c7eb8,
    roughness: 0.4,
    metalness: 0.1,
  });

  // ------------------------------------------------------------
  // 1. LungsGroup (Right lung on viewer left, Left lung on viewer right)
  // ------------------------------------------------------------
  const lungsGroup = new THREE.Group();
  lungsGroup.name = "LungsGroup";

  const rightLung = new THREE.Mesh(makeLungGeometry(-1), matLung);
  rightLung.name = "Lung_Right";
  rightLung.position.set(-0.62, 0.02, -0.02);
  lungsGroup.add(rightLung);

  const leftLung = new THREE.Mesh(makeLungGeometry(1), matLung);
  leftLung.name = "Lung_Left";
  leftLung.position.set(0.64, 0.0, -0.02);
  lungsGroup.add(leftLung);

  root.add(lungsGroup);

  // ------------------------------------------------------------
  // 2. TracheaGroup & Branching Bronchial Tree
  // ------------------------------------------------------------
  const tracheaGroup = new THREE.Group();
  tracheaGroup.name = "TracheaGroup";

  const tracheaTube = new THREE.Mesh(
    makeTube([[0, 1.18, -0.06], [0, 0.84, -0.06], [0, 0.52, -0.05]], 0.072, 0.068, 16, 14),
    matTrachea
  );
  tracheaTube.name = "Trachea_Main";
  tracheaGroup.add(tracheaTube);

  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.011, 8, 20), matTrachea);
    ring.name = `Trachea_Ring_${i}`;
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.60 + i * 0.072, -0.055);
    tracheaGroup.add(ring);
  }

  // Right and Left primary + secondary + tertiary bronchi inside lungs
  const bronchiBranches = [
    ["Bronchi_RightMain", [[0, 0.52, -0.05], [-0.24, 0.36, -0.04], [-0.48, 0.22, -0.02]], 0.054, 0.028],
    ["Bronchi_RightUpper", [[-0.28, 0.33, -0.04], [-0.46, 0.48, -0.02], [-0.62, 0.62, 0.02]], 0.026, 0.011],
    ["Bronchi_RightMiddle", [[-0.44, 0.24, -0.02], [-0.66, 0.14, 0.04], [-0.82, -0.02, 0.06]], 0.024, 0.010],
    ["Bronchi_RightLower", [[-0.46, 0.21, -0.02], [-0.58, -0.08, -0.04], [-0.72, -0.44, -0.06]], 0.028, 0.010],
    ["Bronchi_RightLowerSub", [[-0.58, -0.08, -0.04], [-0.46, -0.34, 0.03], [-0.50, -0.58, 0.05]], 0.016, 0.008],
    ["Bronchi_LeftMain", [[0, 0.52, -0.05], [0.26, 0.36, -0.04], [0.54, 0.22, -0.02]], 0.052, 0.027],
    ["Bronchi_LeftUpper", [[0.32, 0.32, -0.04], [0.52, 0.48, -0.01], [0.68, 0.62, 0.02]], 0.025, 0.010],
    ["Bronchi_LeftLingula", [[0.50, 0.24, -0.02], [0.72, 0.12, 0.04], [0.86, -0.04, 0.06]], 0.022, 0.009],
    ["Bronchi_LeftLower", [[0.52, 0.21, -0.02], [0.66, -0.10, -0.04], [0.78, -0.46, -0.06]], 0.026, 0.010],
    ["Bronchi_LeftLowerSub", [[0.66, -0.10, -0.04], [0.56, -0.36, 0.02], [0.62, -0.56, 0.04]], 0.015, 0.008],
  ];

  for (const [name, pts, r0, r1] of bronchiBranches) {
    const branch = new THREE.Mesh(makeTube(pts, r0, r1, 14, 8), matBronchi);
    branch.name = name;
    tracheaGroup.add(branch);
  }

  root.add(tracheaGroup);

  // ------------------------------------------------------------
  // 3. HeartGroup (Positioned between lungs, angled toward viewer right)
  // ------------------------------------------------------------
  const heartGroup = new THREE.Group();
  heartGroup.name = "HeartGroup";
  heartGroup.position.set(0.14, -0.14, 0.18);

  const heartBody = new THREE.Mesh(makeHeartBodyGeometry(), matHeart);
  heartBody.name = "Heart_Myocardium";
  heartBody.rotation.set(0.08, -0.18, -0.12);
  heartGroup.add(heartBody);

  const leftAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.14, 18, 14), matHeart);
  leftAtrium.name = "Heart_AtriumLeft";
  leftAtrium.position.set(0.14, 0.24, -0.06);
  heartGroup.add(leftAtrium);

  const rightAtrium = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), matHeart);
  rightAtrium.name = "Heart_AtriumRight";
  rightAtrium.position.set(-0.18, 0.22, -0.02);
  heartGroup.add(rightAtrium);

  // Modeled coronary arteries on anterior surface
  const lad = new THREE.Mesh(
    makeTube([[0.02, 0.22, 0.25], [0.07, 0.02, 0.27], [0.13, -0.22, 0.20], [0.16, -0.36, 0.11]], 0.014, 0.006, 16, 8),
    matCoronary
  );
  lad.name = "Heart_CoronaryLAD";
  heartGroup.add(lad);

  const lcx = new THREE.Mesh(
    makeTube([[0.04, 0.20, 0.24], [0.18, 0.11, 0.21], [0.27, -0.02, 0.09]], 0.012, 0.006, 12, 8),
    matCoronary
  );
  lcx.name = "Heart_CoronaryLCX";
  heartGroup.add(lcx);

  // ------------------------------------------------------------
  // 4. VesselsGroup (Parented cleanly inside HeartGroup so vessels stay attached)
  // ------------------------------------------------------------
  const vesselsGroup = new THREE.Group();
  vesselsGroup.name = "VesselsGroup";

  const aorticArch = new THREE.Mesh(
    makeTube(
      [
        [0.02, 0.24, 0.04],
        [-0.04, 0.50, 0.05],
        [0.04, 0.64, -0.02],
        [0.14, 0.54, -0.15],
        [0.08, 0.10, -0.22],
        [0.04, -0.45, -0.20],
      ],
      0.074,
      0.064,
      28,
      12
    ),
    matArtery
  );
  aorticArch.name = "Vessel_AorticArch";
  vesselsGroup.add(aorticArch);

  // Superior aortic arch branches
  const brachio = new THREE.Mesh(
    makeTube([[-0.01, 0.58, 0.02], [-0.07, 0.80, 0.01]], 0.028, 0.022, 10, 8),
    matArtery
  );
  brachio.name = "Vessel_Brachiocephalic";
  vesselsGroup.add(brachio);

  const carotid = new THREE.Mesh(
    makeTube([[0.04, 0.63, -0.02], [0.04, 0.84, -0.02]], 0.022, 0.018, 10, 8),
    matArtery
  );
  carotid.name = "Vessel_Carotid";
  vesselsGroup.add(carotid);

  const subclavian = new THREE.Mesh(
    makeTube([[0.10, 0.60, -0.08], [0.16, 0.80, -0.08]], 0.022, 0.018, 10, 8),
    matArtery
  );
  subclavian.name = "Vessel_Subclavian";
  vesselsGroup.add(subclavian);

  // Pulmonary trunk + left/right branches
  const pulmTrunk = new THREE.Mesh(
    makeTube([[-0.06, 0.22, 0.14], [0.02, 0.42, 0.10], [0.04, 0.44, 0.02]], 0.062, 0.056, 14, 10),
    matVein
  );
  pulmTrunk.name = "Vessel_PulmonaryTrunk";
  vesselsGroup.add(pulmTrunk);

  const pulmLeft = new THREE.Mesh(
    makeTube([[0.04, 0.44, 0.02], [0.24, 0.42, -0.02], [0.44, 0.34, -0.06]], 0.044, 0.032, 12, 8),
    matVein
  );
  pulmLeft.name = "Vessel_PulmonaryLeft";
  vesselsGroup.add(pulmLeft);

  const pulmRight = new THREE.Mesh(
    makeTube([[0.04, 0.44, 0.02], [-0.22, 0.41, -0.04], [-0.44, 0.34, -0.06]], 0.044, 0.032, 12, 8),
    matVein
  );
  pulmRight.name = "Vessel_PulmonaryRight";
  vesselsGroup.add(pulmRight);

  // Superior & Inferior Vena Cava
  const svc = new THREE.Mesh(
    makeTube([[-0.20, 0.24, -0.02], [-0.22, 0.56, -0.04], [-0.22, 0.78, -0.04]], 0.054, 0.048, 12, 10),
    matVein
  );
  svc.name = "Vessel_SuperiorVenaCava";
  vesselsGroup.add(svc);

  const ivc = new THREE.Mesh(
    makeTube([[-0.18, 0.08, -0.06], [-0.20, -0.25, -0.08], [-0.20, -0.46, -0.09]], 0.054, 0.050, 10, 10),
    matVein
  );
  ivc.name = "Vessel_InferiorVenaCava";
  vesselsGroup.add(ivc);

  heartGroup.add(vesselsGroup);
  root.add(heartGroup);

  return root;
}

const outDir = path.resolve("assets");
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, "cardiopulmonary_stylized.glb");

const scene = new THREE.Scene();
scene.add(buildScene());

const exporter = new GLTFExporter();
exporter.parse(
  scene,
  (result) => {
    const buf = Buffer.from(result);
    fs.writeFileSync(outPath, buf);
    console.log(`Generated ${outPath} (${buf.byteLength} bytes)`);
  },
  (err) => {
    console.error("GLTFExporter failed:", err);
    process.exit(1);
  },
  { binary: true }
);
