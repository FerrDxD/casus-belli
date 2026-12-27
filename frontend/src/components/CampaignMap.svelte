<!--
  CampaignMap.svelte — peta dunia 3D Benua Retorika.
  Canvas fixed di belakang, kamera mengikuti scroll antar-bab (overview + 5 kerajaan).
  Mode Jelajah Bebas menyalakan OrbitControls. Fallback memanggil onFail.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import * as THREE from 'three';
  import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
  import { gs } from '../lib/gameState.svelte.js';
  import { CAMPAIGN_KINGDOMS, kingdomWorld } from '../lib/campaignKingdoms.js';
  import {
    generateCameraKeyframes,
    interpolateKeyframes,
    moodColor,
    lerp,
    type CameraKeyframe,
    type Mood,
  } from '../lib/campaignMap/camera.js';
  import { getTerrainHeight, buildTerrainField } from '../lib/campaignMap/terrain.js';

  let {
    freeOrbit = $bindable(false),
    onSelect = (_i: number) => {},
    onFail = () => {},
  }: {
    freeOrbit?: boolean;
    onSelect?: (index: number) => void;
    onFail?: () => void;
  } = $props();

  let canvasEl: HTMLCanvasElement | undefined = $state();

  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let controls: OrbitControls | null = null;
  let sun: THREE.DirectionalLight | null = null;
  let ambient: THREE.HemisphereLight | null = null;
  let seaMat: THREE.MeshStandardMaterial | null = null;
  let fog: THREE.FogExp2 | null = null;

  const keyframes = generateCameraKeyframes(CAMPAIGN_KINGDOMS);
  const CHAPTERS = keyframes.length; // 6

  interface Beacon {
    index: number;
    group: THREE.Group;
    beam: THREE.Mesh;
    beamMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshStandardMaterial;
    flagMat: THREE.MeshStandardMaterial;
  }
  let beacons: Beacon[] = [];

  let reducedMotion = false;
  let raf = 0;
  let chapterFloat = 0;
  let lastTime = performance.now();
  let elapsedTime = 0;

  // Target kamera yang di-damping
  const camPos = new THREE.Vector3(0, 46, 68);
  const camTarget = new THREE.Vector3(0, 0, 0);
  let camFov = 42;

  function makeBeacon(index: number): Beacon {
    const k = CAMPAIGN_KINGDOMS[index];
    const w = kingdomWorld(k);
    const y = getTerrainHeight(w.x, w.z);
    const color = new THREE.Color(k.aiColor);

    const group = new THREE.Group();
    group.position.set(w.x, y, w.z);

    // Sinar vertikal
    const beamMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.9,
      transparent: true,
      opacity: 0.85,
      roughness: 0.4,
      metalness: 0.1,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 7, 8), beamMat);
    beam.position.y = 3.5;
    beam.userData.kingdomIndex = index;
    group.add(beam);

    // Cincin pangkalan
    const ringMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.6,
      roughness: 0.5,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.14, 8, 32), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.12;
    ring.userData.kingdomIndex = index;
    group.add(ring);

    // Bendera / prisma di puncak
    const flagMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.5,
      roughness: 0.5,
      metalness: 0.2,
    });
    const flag = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), flagMat);
    flag.position.y = 7.4;
    flag.userData.kingdomIndex = index;
    group.add(flag);

    // Silinder tak terlihat untuk klik yang lebih mudah
    const hit = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 1.8, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hit.position.y = 4;
    hit.userData.kingdomIndex = index;
    group.add(hit);

    return { index, group, beam, beamMat, ringMat, flagMat };
  }

  function applyConqueredState() {
    for (const b of beacons) {
      const k = CAMPAIGN_KINGDOMS[b.index];
      const conquered = gs.conqueredKingdoms.includes(k.aiKingdomName);
      const c = new THREE.Color(conquered ? '#f5c842' : k.aiColor);
      b.beamMat.color.copy(c);
      b.beamMat.emissive.copy(c);
      b.beamMat.emissiveIntensity = conquered ? 1.3 : 0.9;
      b.ringMat.color.copy(c);
      b.ringMat.emissive.copy(c);
      b.flagMat.color.copy(c);
      b.flagMat.emissive.copy(c);
    }
  }

  // Reaktif terhadap progres penaklukan
  $effect(() => {
    void gs.conqueredKingdoms.length;
    if (beacons.length) applyConqueredState();
  });

  function init() {
    if (!canvasEl) return;

    try {
      renderer = new THREE.WebGLRenderer({
        canvas: canvasEl,
        antialias: true,
        powerPreference: 'high-performance',
        // Dipakai untuk pembacaan piksel (QA) dan rAF; biaya rendah untuk scene kecil ini.
        preserveDrawingBuffer: true,
      });
    } catch (err) {
      console.warn('WebGL tidak tersedia untuk peta campaign:', err);
      onFail();
      return;
    }

    const mobile = window.matchMedia('(max-width: 768px)').matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0f1c');
    fog = new THREE.FogExp2('#0d1220', 0.0075);
    scene.fog = fog;

    camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);
    camera.position.copy(camPos);

    // Cahaya
    sun = new THREE.DirectionalLight(0xffd98a, 2.0);
    sun.position.set(60, 90, 40);
    scene.add(sun);
    ambient = new THREE.HemisphereLight(0x8899bb, 0x1a1410, 0.6);
    scene.add(ambient);

    // Laut
    seaMat = new THREE.MeshStandardMaterial({
      color: '#0c1a26',
      roughness: 0.35,
      metalness: 0.35,
      transparent: true,
      opacity: 0.92,
    });
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), seaMat);
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = 0;
    scene.add(sea);

    // Terrain dengan vertex color (heightfield dihitung sekali, lalu dipetakan ke vertex)
    const seg = mobile ? 88 : 150;
    const field = buildTerrainField(seg);
    const geo = new THREE.PlaneGeometry(100, 100, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, field.heights[i]);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(field.colors, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });
    const terrain = new THREE.Mesh(geo, mat);
    scene.add(terrain);

    // Penanda kerajaan
    beacons = CAMPAIGN_KINGDOMS.map((_, i) => makeBeacon(i));
    for (const b of beacons) scene.add(b.group);
    applyConqueredState();

    // OrbitControls untuk mode jelajah bebas
    controls = new OrbitControls(camera, canvasEl);
    controls.enabled = false;
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 12;
    controls.maxDistance = 95;
    controls.maxPolarAngle = 1.42;
    controls.minPolarAngle = 0.25;
    controls.enablePan = true;
    controls.screenSpacePanning = false;

    handleResize();
    updateChapterFloat();
    loop();
  }

  function updateChapterFloat() {
    const scrollTop = window.scrollY;

    // Utamakan posisi section nyata (tahan terhadap tinggi section yang tidak seragam)
    const sections = document.querySelectorAll<HTMLElement>('[data-chapter]');
    if (sections.length >= CHAPTERS) {
      let i = 0;
      while (i < CHAPTERS - 2 && scrollTop >= sections[i + 1].offsetTop) i++;
      const a = sections[i].offsetTop;
      const b = sections[i + 1].offsetTop;
      const t = Math.max(0, Math.min(1, (scrollTop - a) / Math.max(1, b - a)));
      chapterFloat = i + t;
      return;
    }

    const max = document.documentElement.scrollHeight - window.innerHeight;
    if (max <= 0) {
      chapterFloat = 0;
      return;
    }
    const p = Math.max(0, Math.min(1, scrollTop / max));
    chapterFloat = p * (CHAPTERS - 1);
  }

  function updateCamera(dt: number, elapsed: number) {
    if (!camera) return;

    const idx = Math.min(Math.floor(chapterFloat), CHAPTERS - 1);
    const nextIdx = Math.min(idx + 1, CHAPTERS - 1);
    const t = idx === nextIdx ? 0 : chapterFloat - idx;

    const a = keyframes[idx];
    const b = keyframes[nextIdx];
    const interp = interpolateKeyframes(a, b, t);

    // Orbit mikro halus di sekitar kerajaan (kecuali reduced motion)
    if (!reducedMotion) {
      const sway = Math.sin(elapsed * 0.35 + a.swayPhase) * 0.9;
      interp.position.x += sway;
      interp.position.y += Math.sin(elapsed * 0.27 + a.swayPhase * 2) * 0.35;
    }

    const k = reducedMotion ? 1 : 1 - Math.exp(-dt * 5.5);
    camPos.lerp(new THREE.Vector3(interp.position.x, interp.position.y, interp.position.z), k);
    camTarget.lerp(new THREE.Vector3(interp.target.x, interp.target.y, interp.target.z), k);
    camFov = lerp(camFov, interp.fov, k);

    camera.position.copy(camPos);
    camera.fov = camFov;
    camera.updateProjectionMatrix();
    camera.lookAt(camTarget);

    // Mood: interpolasi antara dua keyframe
    applyMood(a.mood, b.mood, t);
  }

  const curlTmp = { a: [0, 0, 0] as [number, number, number], b: [0, 0, 0] as [number, number, number] };

  function applyMood(a: Mood, b: Mood, t: number) {
    if (!sun || !ambient || !fog || !scene || !seaMat || !renderer) return;

    const az = lerp(a.sunAzimuth, b.sunAzimuth, t);
    const el = lerp(a.sunElevation, b.sunElevation, t);
    const r = 130;
    sun.position.set(
      Math.cos(az) * Math.cos(el) * r,
      Math.sin(el) * r,
      Math.sin(az) * Math.cos(el) * r
    );

    sun.color.setRGB(
      ...(lerpColor(a.sunColor, b.sunColor, t, curlTmp.a))
    );
    sun.intensity = lerp(a.sunIntensity, b.sunIntensity, t);

    const ac = lerpColor(a.ambientColor, b.ambientColor, t, curlTmp.b);
    ambient.color.setRGB(ac[0], ac[1], ac[2]);
    ambient.intensity = lerp(a.ambientIntensity, b.ambientIntensity, t);

    const fc = lerpColor(a.fogColor, b.fogColor, t, curlTmp.a);
    fog.color.setRGB(fc[0], fc[1], fc[2]);
    fog.density = lerp(a.fogDensity, b.fogDensity, t);

    const sc = lerpColor(a.skyColor, b.skyColor, t, curlTmp.b);
    (scene.background as THREE.Color).setRGB(sc[0], sc[1], sc[2]);

    const sea = lerpColor(a.seaColor, b.seaColor, t, curlTmp.a);
    seaMat.color.setRGB(sea[0], sea[1], sea[2]);
  }

  function lerpColor(
    a: string,
    b: string,
    t: number,
    out: [number, number, number]
  ): [number, number, number] {
    const ca = moodColor(a);
    const cb = moodColor(b);
    out[0] = lerp(ca[0], cb[0], t);
    out[1] = lerp(ca[1], cb[1], t);
    out[2] = lerp(ca[2], cb[2], t);
    return out;
  }

  let lastChapter = -1;
  function loop() {
    raf = requestAnimationFrame(loop);
    if (!renderer || !scene || !camera) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsedTime += dt;
    const elapsed = elapsedTime;

    if (freeOrbit && controls) {
      controls.update();
    } else {
      updateCamera(dt, elapsed);
    }

    // Denyut penanda
    if (!reducedMotion) {
      for (const b of beacons) {
        const pulse = 1 + Math.sin(elapsed * 2.2 + b.index * 1.1) * 0.06;
        b.beam.scale.x = pulse;
        b.beam.scale.z = pulse;
        b.group.children[2]?.position.setY(7.4 + Math.sin(elapsed * 1.6 + b.index) * 0.25);
      }
    }

    renderer.render(scene, camera);

    const idx = Math.min(Math.floor(chapterFloat), CHAPTERS - 1);
    if (idx !== lastChapter) lastChapter = idx;
  }

  function handleResize() {
    if (!canvasEl || !renderer || !camera) return;
    const w = canvasEl.clientWidth || window.innerWidth;
    const h = canvasEl.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function handleScroll() {
    if (freeOrbit) return;
    updateChapterFloat();
  }

  // Klik pada penanda kerajaan (raycast)
  let downX = 0;
  let downY = 0;
  function handlePointerDown(e: PointerEvent) {
    downX = e.clientX;
    downY = e.clientY;
  }
  function handlePointerUp(e: PointerEvent) {
    if (!canvasEl || !camera || !renderer) return;
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (moved > 8) return; // seretan orbit, bukan klik

    const rect = canvasEl.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(beacons.map(b => b.group), true);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.kingdomIndex;
      if (typeof idx === 'number') onSelect(idx);
    }
  }

  // Toggle mode jelajah bebas
  $effect(() => {
    const orbit = freeOrbit;
    if (!controls || !camera) return;

    if (orbit) {
      // Fokus orbit ke kerajaan yang sedang dilihat
      const idx = Math.min(Math.floor(chapterFloat), CHAPTERS - 1);
      const kf = keyframes[idx];
      controls.target.set(kf.target.x, kf.target.y, kf.target.z);
      controls.enabled = true;
      controls.update();
    } else {
      controls.enabled = false;
      // Lanjutkan tur dari posisi kamera saat ini (tanpa lompatan)
      camPos.copy(camera.position);
      camTarget.copy(controls.target);
      camFov = camera.fov;
      updateChapterFloat();
    }
  });

  // Kembalikan kursor sesuai mode
  $effect(() => {
    if (!canvasEl) return;
    canvasEl.style.cursor = freeOrbit ? 'grab' : 'default';
  });

  // Fallback saat WebGL context hilang (mis. tab inactive lalu kembali)
  function handleContextLost() {
    onFail();
  }

  onMount(() => {
    reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    init();

    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleScroll, { passive: true });
    canvasEl?.addEventListener('pointerdown', handlePointerDown);
    canvasEl?.addEventListener('pointerup', handlePointerUp);
    canvasEl?.addEventListener('webglcontextlost', handleContextLost);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleScroll);
      canvasEl?.removeEventListener('pointerdown', handlePointerDown);
      canvasEl?.removeEventListener('pointerup', handlePointerUp);
      canvasEl?.removeEventListener('webglcontextlost', handleContextLost);
      controls?.dispose();
      renderer?.dispose();
    };
  });
</script>

<canvas bind:this={canvasEl} class="map-canvas" class:orbit={freeOrbit} aria-hidden="true"></canvas>

<style>
  .map-canvas {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 0;
    display: block;
    touch-action: pan-y;
  }

  .map-canvas.orbit {
    touch-action: none;
  }
</style>