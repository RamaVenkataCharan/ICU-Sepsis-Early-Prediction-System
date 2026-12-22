# 3D Asset & Library Credits

## Bundled 3D Model (`assets/cardiopulmonary_stylized.glb`)
- **Author:** Mekala Rama Venkata Charan ([@RamaVenkataCharan](https://github.com/RamaVenkataCharan))
- **Origin:** Original stylized cardiopulmonary mesh procedurally sculpted in-repo via [`assets_src/build_anatomy_glb.mjs`](../assets_src/build_anatomy_glb.mjs) using Three.js geometry primitives (`SphereGeometry`, `TubeGeometry`, `TorusGeometry`).
- **License:** MIT License (same as Three.js & project tooling).
- **Named Hierarchy:**
  - `LungsGroup` (`Lung_Right`, `Lung_Left`)
  - `TracheaGroup` (`Trachea_Main`, `Trachea_Ring_*`, `Bronchi_*`)
  - `HeartGroup` (`Heart_Myocardium`, `Heart_AtriumLeft`, `Heart_AtriumRight`, `Heart_CoronaryLAD`, `Heart_CoronaryLCX`)
  - `VesselsGroup` (`Vessel_AorticArch`, `Vessel_Brachiocephalic`, `Vessel_Carotid`, `Vessel_Subclavian`, `Vessel_PulmonaryTrunk`, `Vessel_PulmonaryLeft`, `Vessel_PulmonaryRight`, `Vessel_SuperiorVenaCava`, `Vessel_InferiorVenaCava`)
- **Fidelity Limitation:** Stylized educational 3D geometry designed exclusively for visual navigation cues (highlighting heart, lungs/bronchi, or great vessels) in this educational UI demo. It is **not** a patient-specific anatomical scan, clinical segmentation, or diagnostic visualization.

## Bundled 3D Runtime
- **Three.js** (`three`, `OrbitControls`, `GLTFLoader`) — MIT License ([https://threejs.org/](https://threejs.org/)).
- **esbuild** — MIT License (dev bundler used to produce `assets/sepsislens_3d.bundle.js` with zero external CDN dependencies).
