/**
 * anatomy3d.mjs
 *
 * Author: Mekala Rama Venkata Charan (@RamaVenkataCharan)
 * Three.js WebGL stage controller for SepsisLens.
 * Loads the bundled local GLB asset via GLTFLoader, provides OrbitControls,
 * organ raycasting (click vs drag), subtle cycle-timed motion, ResizeObserver,
 * offscreen/visibility pause, on-demand idle rendering, resource disposal,
 * and an accessible illustrated SVG fallback when WebGL is unavailable.
 */

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import glbBytes from "../assets/cardiopulmonary_stylized.glb";
import { DEFAULT_CAMERA_POSE } from "./state.mjs";

const CLICK_MAX_DIST_PX = 5;
const CLICK_MAX_TIME_MS = 450;

function detectWebGL() {
  try {
    const c = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (c.getContext("webgl2") || c.getContext("webgl") || c.getContext("experimental-webgl"))
    );
  } catch {
    return false;
  }
}

function organFromMeshName(name) {
  if (!name) return null;
  if (name.startsWith("Heart_")) return "HR";
  if (name.startsWith("Lung_") || name.startsWith("Bronchi_") || name.startsWith("Trachea_")) {
    return "Resp";
  }
  if (name.startsWith("Vessel_")) return "MAP";
  return null;
}

export function createFallbackAnatomySvg(activeGroup, onSelectMetric) {
  const ns = "http://www.w3.org/2000/svg";
  const wrap = document.createElement("div");
  wrap.className = "sl-anatomy-fallback";
  wrap.innerHTML = `
    <svg viewBox="0 0 340 340" role="img" aria-label="Illustrative heart, lungs, and major vessels diagram (WebGL fallback)" class="sl-fallback-svg">
      <defs>
        <radialGradient id="fbGlow" cx="50%" cy="46%" r="50%">
          <stop offset="0%" stop-color="#194162" stop-opacity="0.55" />
          <stop offset="100%" stop-color="#071421" stop-opacity="0" />
        </radialGradient>
      </defs>
      <circle cx="170" cy="164" r="145" fill="url(#fbGlow)" />
      <ellipse cx="170" cy="296" rx="110" ry="12" fill="none" stroke="#356891" stroke-opacity="0.5" stroke-width="1.5" />
      <g class="fb-part fb-lungs" tabindex="0" role="button" aria-label="Select Respiratory rate via lungs illustration" data-metric="Resp">
        <path d="M168 42 v48 M168 88 l-42 28 M168 88 l44 28" stroke="#8ad8ff" stroke-width="7" stroke-linecap="round" fill="none" />
        <path d="M150 90 C115 92, 74 148, 72 224 C70 264, 96 276, 134 268 C154 262, 158 214, 154 144 Z" fill="rgba(92,196,255,0.22)" stroke="#62c4ff" stroke-width="2.2" />
        <path d="M190 90 C225 92, 266 148, 268 224 C270 264, 244 276, 204 268 C188 262, 198 222, 190 144 Z" fill="rgba(92,196,255,0.22)" stroke="#62c4ff" stroke-width="2.2" />
      </g>
      <g class="fb-part fb-vessels" tabindex="0" role="button" aria-label="Select MAP via major vessels illustration" data-metric="MAP">
        <path d="M174 152 C170 112, 196 108, 204 144" stroke="#d04a53" stroke-width="9" stroke-linecap="round" fill="none" />
        <path d="M148 110 v62" stroke="#5d86c2" stroke-width="8" stroke-linecap="round" fill="none" />
      </g>
      <g class="fb-part fb-heart" tabindex="0" role="button" aria-label="Select Heart rate via heart illustration" data-metric="HR">
        <path d="M174 142 C154 134, 146 164, 160 194 C172 218, 196 232, 208 216 C222 198, 212 146, 174 142 Z" fill="#d94646" stroke="#ff968a" stroke-width="2" />
      </g>
    </svg>
    <p class="sl-fallback-note">Illustrated fallback active (WebGL unavailable). Click or press Enter on heart, lungs, or vessels.</p>
  `;
  wrap.querySelectorAll("[data-metric]").forEach((el) => {
    const pick = () => onSelectMetric(el.getAttribute("data-metric"));
    el.addEventListener("click", pick);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        pick();
      }
    });
  });
  return wrap;
}

export function mountAnatomyViewer({
  container,
  loadingEl,
  onSelectMetric,
  onHoverMetric,
  onCameraChange,
}) {
  let disposed = false;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let modelRoot = null;
  let heartGroup = null;
  let lungsGroup = null;
  let lungOutlineMeshes = [];
  let meshesByOrgan = { HR: [], Resp: [], MAP: [] };
  let originalColors = new Map();

  let rafId = null;
  let isVisible = true;
  let isTabVisible = !document.hidden;
  let hoverOrgan = null;
  let currentCue = {
    organGroup: "heart",
    hrCycleSec: null,
    respCycleSec: null,
  };
  let autoRotate = false;
  let activeTween = null;

  const isMobileScreen = () => (container.clientWidth || window.innerWidth) < 640;

  function showFallback(reason) {
    if (loadingEl) loadingEl.style.display = "none";
    const oldCanvas = container.querySelector("canvas");
    if (oldCanvas) oldCanvas.remove();
    const existingFb = container.querySelector(".sl-anatomy-fallback");
    if (!existingFb) {
      const fb = createFallbackAnatomySvg(currentCue.organGroup, onSelectMetric);
      fb.dataset.reason = reason || "fallback";
      container.appendChild(fb);
    }
    updateFallbackHighlight();
  }

  function updateFallbackHighlight() {
    const fb = container.querySelector(".sl-anatomy-fallback");
    if (!fb) return;
    fb.querySelectorAll("[data-metric]").forEach((el) => {
      const m = el.getAttribute("data-metric");
      const active =
        (m === "HR" && currentCue.organGroup === "heart") ||
        (m === "Resp" &&
          (currentCue.organGroup === "lungs" || currentCue.organGroup === "lungs_outline")) ||
        (m === "MAP" && currentCue.organGroup === "vessels");
      el.classList.toggle("is-active", active);
    });
  }

  if (!detectWebGL()) {
    showFallback("no-webgl");
    return {
      updateCue(cue) {
        currentCue = cue;
        updateFallbackHighlight();
      },
      setAutoRotate() {},
      zoomBy() {},
      resetCamera() {},
      focusOrgan() {},
      dispose() {
        disposed = true;
      },
    };
  }

  // Initialize Three.js WebGL stage
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (err) {
    showFallback(err?.message || "webgl-init-failed");
    return {
      updateCue(cue) {
        currentCue = cue;
        updateFallbackHighlight();
      },
      setAutoRotate() {},
      zoomBy() {},
      resetCamera() {},
      focusOrgan() {},
      dispose() {
        disposed = true;
      },
    };
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.domElement.className = "sl-webgl-canvas";
  renderer.domElement.setAttribute("tabindex", "-1");
  renderer.domElement.setAttribute("aria-label", "Interactive 3D heart and lungs anatomy model");

  const updateSize = () => {
    if (!renderer || !camera || disposed) return;
    const w = Math.max(180, container.clientWidth);
    const h = Math.max(220, container.clientHeight);
    const maxDpr = isMobileScreen() ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Slight distance adjustment on narrow viewports so heart/lungs stay cleanly framed
    camera.fov = w < 380 ? 44 : 38;
    camera.updateProjectionMatrix();
    requestFrame();
  };

  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(
    38,
    Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
    0.1,
    30
  );
  camera.position.set(...DEFAULT_CAMERA_POSE.position);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...DEFAULT_CAMERA_POSE.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  // Prevent accidental wheel scroll hijacking; zoom via buttons, pinch, or Ctrl+wheel
  controls.enableZoom = false;
  controls.minDistance = 1.65;
  controls.maxDistance = 4.9;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI - 0.35;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 1.15;

  // Restrained studio lighting (key + fill + rim + soft shadow + faint elliptical base)
  const hemi = new THREE.HemisphereLight(0xa7d5ff, 0x0b1622, 0.88);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff5ec, 1.85);
  keyLight.position.set(2.3, 3.6, 3.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 12;
  keyLight.shadow.camera.left = -2;
  keyLight.shadow.camera.right = 2;
  keyLight.shadow.camera.top = 2;
  keyLight.shadow.camera.bottom = -2;
  keyLight.shadow.bias = -0.0005;
  scene.add(keyLight);

  const fillLight = new THREE.DirectionalLight(0x5ab2f2, 0.65);
  fillLight.position.set(-3.0, 1.2, 1.8);
  scene.add(fillLight);

  const rimLight = new THREE.DirectionalLight(0x88e1ff, 1.15);
  rimLight.position.set(0.0, 2.0, -3.4);
  scene.add(rimLight);

  // Faint elliptical base + soft shadow receiver
  const shadowFloor = new THREE.Mesh(
    new THREE.CircleGeometry(1.55, 48),
    new THREE.ShadowMaterial({ opacity: 0.32 })
  );
  shadowFloor.rotation.x = -Math.PI / 2;
  shadowFloor.position.set(0, -1.04, 0);
  shadowFloor.receiveShadow = true;
  scene.add(shadowFloor);

  const baseRingGeo = new THREE.RingGeometry(1.06, 1.09, 64);
  const baseRingMat = new THREE.MeshBasicMaterial({
    color: 0x3b78a8,
    transparent: true,
    opacity: 0.36,
    side: THREE.DoubleSide,
  });
  const baseRing = new THREE.Mesh(baseRingGeo, baseRingMat);
  baseRing.rotation.x = -Math.PI / 2;
  baseRing.scale.set(1.05, 0.72, 1);
  baseRing.position.set(0, -1.035, 0);
  scene.add(baseRing);

  // Load local stylized GLB asset asynchronously
  const loader = new GLTFLoader();
  const glbBuffer = glbBytes.buffer.slice(glbBytes.byteOffset, glbBytes.byteOffset + glbBytes.byteLength);

  loader.parse(
    glbBuffer,
    "",
    (gltf) => {
      if (disposed) return;
      modelRoot = gltf.scene;
      heartGroup = modelRoot.getObjectByName("HeartGroup");
      lungsGroup = modelRoot.getObjectByName("LungsGroup");

      modelRoot.traverse((obj) => {
        if (!obj.isMesh) return;
        const organ = organFromMeshName(obj.name);
        if (organ) {
          meshesByOrgan[organ].push(obj);
        }

        if (obj.name.startsWith("Lung_")) {
          obj.material = new THREE.MeshPhysicalMaterial({
            color: 0x5cc4ff,
            emissive: 0x0b2a47,
            emissiveIntensity: 0.45,
            roughness: 0.22,
            metalness: 0.04,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
            clearcoat: 0.72,
            clearcoatRoughness: 0.2,
          });
          obj.renderOrder = 2;

          // Subtle outline wireframe mesh revealed when SpO2 is selected
          const outlineMat = new THREE.MeshBasicMaterial({
            color: 0x50e6ca,
            wireframe: true,
            transparent: true,
            opacity: 0.0,
            depthWrite: false,
          });
          const outlineMesh = new THREE.Mesh(obj.geometry, outlineMat);
          outlineMesh.scale.setScalar(1.018);
          outlineMesh.renderOrder = 3;
          obj.add(outlineMesh);
          lungOutlineMeshes.push(outlineMesh);
        } else if (obj.name.startsWith("Bronchi_") || obj.name.startsWith("Trachea_")) {
          obj.material = new THREE.MeshStandardMaterial({
            color: 0x8fdcff,
            emissive: 0x164a70,
            emissiveIntensity: 0.4,
            roughness: 0.34,
            metalness: 0.08,
            transparent: true,
            opacity: obj.name.startsWith("Trachea_") ? 0.68 : 0.82,
          });
          obj.renderOrder = 1;
        } else if (obj.name.startsWith("Heart_")) {
          const isCoronary = obj.name.includes("Coronary");
          obj.material = new THREE.MeshStandardMaterial({
            color: isCoronary ? 0xff9280 : 0xd94545,
            emissive: isCoronary ? 0x3b1212 : 0x260808,
            emissiveIntensity: 0.28,
            roughness: isCoronary ? 0.32 : 0.4,
            metalness: 0.08,
          });
          obj.castShadow = true;
        } else if (obj.name.startsWith("Vessel_")) {
          const isArtery =
            obj.name.includes("Aort") ||
            obj.name.includes("Brachio") ||
            obj.name.includes("Carotid") ||
            obj.name.includes("Subclavian");
          obj.material = new THREE.MeshStandardMaterial({
            color: isArtery ? 0xc73e48 : 0x587fb8,
            emissive: isArtery ? 0x24080b : 0x0b1a30,
            emissiveIntensity: 0.28,
            roughness: 0.36,
            metalness: 0.1,
          });
          obj.castShadow = true;
        }

        originalColors.set(obj.uuid, {
          emissive: obj.material.emissive ? obj.material.emissive.clone() : new THREE.Color(0),
          emissiveIntensity: obj.material.emissiveIntensity ?? 0.3,
          opacity: obj.material.opacity ?? 1,
        });
      });

      scene.add(modelRoot);
      if (loadingEl) loadingEl.style.display = "none";
      container.appendChild(renderer.domElement);
      updateSize();
      applyHighlights();
      requestFrame();
    },
    () => {
      if (!disposed) showFallback("glb-load-error");
    }
  );

  // ------------------------------------------------------------
  // Organ Highlighting (Navigation cues only)
  // ------------------------------------------------------------
  function applyHighlights() {
    if (!modelRoot) return;
    const grp = currentCue.organGroup;

    for (const organ of ["HR", "Resp", "MAP"]) {
      for (const mesh of meshesByOrgan[organ]) {
        const orig = originalColors.get(mesh.uuid);
        if (!orig || !mesh.material) continue;

        let selected = false;
        if (grp === "heart" && organ === "HR") selected = true;
        if ((grp === "lungs" || grp === "lungs_outline") && organ === "Resp") selected = true;
        if (grp === "vessels" && organ === "MAP") selected = true;

        const isHovered = hoverOrgan === organ;

        if (selected) {
          if (organ === "HR") {
            mesh.material.emissive.setHex(0x8c1e24);
            mesh.material.emissiveIntensity = 0.72;
          } else if (organ === "Resp") {
            mesh.material.emissive.setHex(grp === "lungs_outline" ? 0x168077 : 0x1c79b5);
            mesh.material.emissiveIntensity = mesh.name.startsWith("Lung_") ? 0.75 : 0.85;
          } else {
            mesh.material.emissive.setHex(0x289088);
            mesh.material.emissiveIntensity = 0.75;
          }
        } else if (isHovered) {
          mesh.material.emissive.copy(orig.emissive);
          mesh.material.emissiveIntensity = orig.emissiveIntensity + 0.35;
        } else {
          mesh.material.emissive.copy(orig.emissive);
          mesh.material.emissiveIntensity = orig.emissiveIntensity;
        }
      }
    }

    const showOutline = grp === "lungs_outline";
    for (const om of lungOutlineMeshes) {
      om.material.opacity = showOutline ? 0.24 : hoverOrgan === "Resp" ? 0.09 : 0.0;
    }
  }

  // ------------------------------------------------------------
  // Raycasting Click vs Drag & Scroll Prevention
  // ------------------------------------------------------------
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  let downTime = 0;

  function pickOrgan(clientX, clientY) {
    if (!modelRoot || !camera || !renderer) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObject(modelRoot, true);
    for (const hit of hits) {
      if (hit.object.material && hit.object.material.wireframe) continue;
      const organ = organFromMeshName(hit.object.name);
      if (organ) return organ;
    }
    return null;
  }

  const onPointerDown = (e) => {
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    // Enable pinch-zoom for multi-touch gestures only
    controls.enableZoom = e.pointerType === "touch";
    requestFrame();
  };

  const onPointerMove = (e) => {
    requestFrame();
    if (e.buttons !== 0) {
      if (hoverOrgan !== null) {
        hoverOrgan = null;
        applyHighlights();
      }
      return;
    }
    const picked = pickOrgan(e.clientX, e.clientY);
    if (picked !== hoverOrgan) {
      hoverOrgan = picked;
      renderer.domElement.style.cursor = picked ? "pointer" : "grab";
      applyHighlights();
      if (typeof onHoverMetric === "function") onHoverMetric(picked);
    }
  };

  const onPointerUp = (e) => {
    const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
    const dt = performance.now() - downTime;
    if (dist <= CLICK_MAX_DIST_PX && dt <= CLICK_MAX_TIME_MS) {
      const picked = pickOrgan(e.clientX, e.clientY);
      if (picked && typeof onSelectMetric === "function") {
        onSelectMetric(picked);
      }
    }
    if (typeof onCameraChange === "function" && camera && controls) {
      onCameraChange({
        position: camera.position.toArray(),
        target: controls.target.toArray(),
      });
    }
    requestFrame();
  };

  const onPointerLeave = () => {
    if (hoverOrgan !== null) {
      hoverOrgan = null;
      applyHighlights();
      if (typeof onHoverMetric === "function") onHoverMetric(null);
    }
    renderer.domElement.style.cursor = "grab";
  };

  const onWheel = (e) => {
    // Only capture wheel zoom if user holds Ctrl/Meta; normal wheel scrolls page
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      zoomBy(e.deltaY > 0 ? 1.12 : 0.89);
    }
  };

  const domEl = renderer.domElement;
  domEl.addEventListener("pointerdown", onPointerDown);
  domEl.addEventListener("pointermove", onPointerMove);
  domEl.addEventListener("pointerup", onPointerUp);
  domEl.addEventListener("pointerleave", onPointerLeave);
  domEl.addEventListener("wheel", onWheel, { passive: false });

  // ------------------------------------------------------------
  // Rendering Loop (Single RAF, On-Demand Idle, Visibility/Offscreen Pause)
  // ------------------------------------------------------------
  let controlsSettling = false;
  controls.addEventListener("start", () => {
    activeTween = null;
    controlsSettling = true;
    requestFrame();
  });
  controls.addEventListener("change", () => {
    controlsSettling = true;
    requestFrame();
  });

  function hasContinuousMotion() {
    if (autoRotate) return true;
    if (activeTween) return true;
    if (currentCue.hrCycleSec !== null || currentCue.respCycleSec !== null) return true;
    return false;
  }

  function animateCameraTween(now) {
    if (!activeTween) return false;
    const t = Math.min(1, (now - activeTween.start) / activeTween.duration);
    const eased = 1 - Math.pow(1 - t, 3);
    camera.position.lerpVectors(activeTween.fromPos, activeTween.toPos, eased);
    controls.target.lerpVectors(activeTween.fromTarget, activeTween.toTarget, eased);
    if (t >= 1) activeTween = null;
    return true;
  }

  function stepAnimation(now) {
    rafId = null;
    if (disposed || !isVisible || !isTabVisible) return;

    const tweening = animateCameraTween(now);

    // Subtle anatomically plausible motion (vessels remain attached to HeartGroup)
    const sec = now * 0.001;
    if (heartGroup) {
      if (currentCue.hrCycleSec) {
        const phase = (sec % currentCue.hrCycleSec) / currentCue.hrCycleSec;
        // Double systolic contraction envelope
        const systole =
          Math.exp(-Math.pow((phase - 0.14) / 0.075, 2)) +
          0.45 * Math.exp(-Math.pow((phase - 0.34) / 0.085, 2));
        const s = 1 + 0.024 * systole;
        heartGroup.scale.set(s, 1 + 0.016 * systole, s);
      } else {
        heartGroup.scale.set(1, 1, 1);
      }
    }

    if (lungsGroup) {
      if (currentCue.respCycleSec) {
        const phase = (sec % currentCue.respCycleSec) / currentCue.respCycleSec;
        const breath = 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
        lungsGroup.scale.set(1 + 0.022 * breath, 1 + 0.016 * breath, 1 + 0.024 * breath);
      } else {
        lungsGroup.scale.set(1, 1, 1);
      }
    }

    const moved = controls.update();
    if (!moved && !tweening) controlsSettling = false;

    renderer.render(scene, camera);

    if (hasContinuousMotion() || controlsSettling || tweening) {
      rafId = requestAnimationFrame(stepAnimation);
    }
  }

  function requestFrame() {
    if (disposed || !isVisible || !isTabVisible) return;
    if (rafId === null) {
      rafId = requestAnimationFrame(stepAnimation);
    }
  }

  const resizeObserver = new ResizeObserver(() => updateSize());
  resizeObserver.observe(container);

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((entry) => entry.isIntersecting);
      if (isVisible) requestFrame();
    },
    { threshold: 0.05 }
  );
  intersectionObserver.observe(container);

  const onVisibilityChange = () => {
    isTabVisible = !document.hidden;
    if (isTabVisible) requestFrame();
  };
  document.addEventListener("visibilitychange", onVisibilityChange);

  function tweenCamera(toPosArr, toTargetArr, duration = 220) {
    if (!camera || !controls) return;
    activeTween = {
      start: performance.now(),
      duration,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(...toPosArr),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(...toTargetArr),
    };
    requestFrame();
  }

  function zoomBy(factor) {
    if (!camera || !controls) return;
    const offset = camera.position.clone().sub(controls.target);
    const nextDist = Math.max(controls.minDistance, Math.min(controls.maxDistance, offset.length() * factor));
    offset.setLength(nextDist);
    const nextPos = controls.target.clone().add(offset);
    tweenCamera(nextPos.toArray(), controls.target.toArray(), 180);
  }

  return {
    updateCue(cue) {
      currentCue = cue;
      applyHighlights();
      requestFrame();
    },
    setAutoRotate(enabled) {
      autoRotate = Boolean(enabled);
      controls.autoRotate = autoRotate;
      requestFrame();
    },
    zoomBy,
    resetCamera() {
      tweenCamera(DEFAULT_CAMERA_POSE.position, DEFAULT_CAMERA_POSE.target, 220);
    },
    focusOrgan(organMetric) {
      if (organMetric === "HR") {
        tweenCamera([0.24, -0.02, 2.45], [0.12, -0.1, 0.14], 220);
      } else if (organMetric === "Resp" || organMetric === "O2Sat") {
        tweenCamera([0, 0.14, 2.85], [0, 0.05, 0], 220);
      } else if (organMetric === "MAP" || organMetric === "SBP" || organMetric === "DBP") {
        tweenCamera([0.1, 0.35, 2.45], [0.02, 0.25, 0], 220);
      } else {
        tweenCamera(DEFAULT_CAMERA_POSE.position, DEFAULT_CAMERA_POSE.target, 220);
      }
    },
    dispose() {
      disposed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      domEl.removeEventListener("pointerdown", onPointerDown);
      domEl.removeEventListener("pointermove", onPointerMove);
      domEl.removeEventListener("pointerup", onPointerUp);
      domEl.removeEventListener("pointerleave", onPointerLeave);
      domEl.removeEventListener("wheel", onWheel);
      if (controls) controls.dispose();
      if (scene) {
        scene.traverse((obj) => {
          if (obj.geometry) obj.geometry.dispose();
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            mats.forEach((m) => m.dispose());
          }
        });
      }
      if (renderer) renderer.dispose();
    },
  };
}
