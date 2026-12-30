import * as THREE from 'three';

/**
 * world.js — Expanded New York City Landscape (520x520m):
 * - Manhattan Island + Hudson River (West) + East River (East) + Liberty Island (South-West Harbor)
 * - Brooklyn / DUMBO District across East River
 * - 2 Drivable Bridges with smooth ramp elevation: Brooklyn Bridge (z=120) & Manhattan Bridge (z=0)
 * - Varied NYC Architecture: Art-Deco Empire Spire, Tapered One WTC, Flatiron Triangle,
 *   L-shaped Modern Towers, Brownstones with instanced rooftop water towers
 * - 4 Enterable Mission Buildings (Manhattan + Brooklyn) + 10 Outdoor Nodes + NYC Yellow Cabs
 */
export function createWorld(scene) {
  const WORLD_HALF = 615;
  const colliders = [];
  const nodes = [];
  const buildings = [];
  const nightGlowMaterials = [];

  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;
  scene.add(interiorGroup);

  let activeInterior = null;
  let interiorColliders = [];

  // --- Procedural PBR CanvasTexture Generators (Albedo, Roughness, Bump, Emissive — zero external files) ---
  function configureRepeatTex(canvas, repeatX, repeatY, isSRGB = false) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function createAsphaltPBR() {
    const size = 256;
    const cAlbedo = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cAlbedo.width = cRough.width = cBump.width = size;
    cAlbedo.height = cRough.height = cBump.height = size;

    const aCtx = cAlbedo.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    const aImg = aCtx.createImageData(size, size);
    const rImg = rCtx.createImageData(size, size);
    const bImg = bCtx.createImageData(size, size);

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const grain = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;

        // Clean dry matte asphalt without water puddles
        const baseLum = 44 + grain * 20;
        aImg.data[idx] = baseLum;
        aImg.data[idx + 1] = baseLum + 2;
        aImg.data[idx + 2] = baseLum + 5;
        aImg.data[idx + 3] = 255;

        const roughVal = 212 + grain * 36;
        rImg.data[idx] = rImg.data[idx + 1] = rImg.data[idx + 2] = roughVal;
        rImg.data[idx + 3] = 255;

        const bumpVal = 85 + grain * 145;
        bImg.data[idx] = bImg.data[idx + 1] = bImg.data[idx + 2] = bumpVal;
        bImg.data[idx + 3] = 255;
      }
    }

    aCtx.putImageData(aImg, 0, 0);
    rCtx.putImageData(rImg, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    return {
      map: configureRepeatTex(cAlbedo, 10, 10, true),
      roughnessMap: configureRepeatTex(cRough, 10, 10, false),
      bumpMap: configureRepeatTex(cBump, 10, 10, false),
    };
  }

  function createSidewalkPBR() {
    const size = 128;
    const cAlbedo = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    cAlbedo.width = cRough.width = cBump.width = size;
    cAlbedo.height = cRough.height = cBump.height = size;

    const aCtx = cAlbedo.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');

    aCtx.fillStyle = '#9aa4af';
    aCtx.fillRect(0, 0, size, size);
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, size, size);
    bCtx.fillStyle = '#b4b4b4';
    bCtx.fillRect(0, 0, size, size);

    // Subtle concrete aggregate noise
    for (let i = 0; i < 420; i++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
      aCtx.fillRect(px, py, 2, 2);
    }

    // Concrete slab joints
    aCtx.strokeStyle = 'rgba(40,48,58,0.45)';
    bCtx.strokeStyle = '#303030';
    rCtx.strokeStyle = '#f5f5f5';
    aCtx.lineWidth = bCtx.lineWidth = rCtx.lineWidth = 2;
    for (let g = 0; g <= size; g += 32) {
      aCtx.beginPath(); aCtx.moveTo(g, 0); aCtx.lineTo(g, size); aCtx.stroke();
      aCtx.beginPath(); aCtx.moveTo(0, g); aCtx.lineTo(size, g); aCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(g, 0); bCtx.lineTo(g, size); bCtx.stroke();
      bCtx.beginPath(); bCtx.moveTo(0, g); bCtx.lineTo(size, g); bCtx.stroke();
      rCtx.beginPath(); rCtx.moveTo(g, 0); rCtx.lineTo(g, size); rCtx.stroke();
      rCtx.beginPath(); rCtx.moveTo(0, g); rCtx.lineTo(size, g); rCtx.stroke();
    }

    return {
      map: configureRepeatTex(cAlbedo, 6, 6, true),
      roughnessMap: configureRepeatTex(cRough, 6, 6, false),
      bumpMap: configureRepeatTex(cBump, 6, 6, false),
    };
  }

  function createWaterBumpTexture() {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const wave = 128 + 52 * Math.sin(u * 4 + Math.cos(v * 3)) + 36 * Math.cos(v * 6 - u * 2);
        img.data[idx] = img.data[idx + 1] = img.data[idx + 2] = Math.max(0, Math.min(255, wave));
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return configureRepeatTex(c, 18, 18, false);
  }

  function createFacadePBR(baseHex, litColors, isGlassTower = false) {
    const w = 128;
    const h = 256;
    const cAlbedo = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cEmissive = document.createElement('canvas');
    cAlbedo.width = cRough.width = cBump.width = cEmissive.width = w;
    cAlbedo.height = cRough.height = cBump.height = cEmissive.height = h;

    const aCtx = cAlbedo.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');
    const eCtx = cEmissive.getContext('2d');

    // Matte walls / structural mullions
    aCtx.fillStyle = baseHex;
    aCtx.fillRect(0, 0, w, h);
    rCtx.fillStyle = isGlassTower ? '#909090' : '#dcdcdc';
    rCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(0, 0, w, h);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Vertical facade ribs
    aCtx.fillStyle = 'rgba(0,0,0,0.16)';
    bCtx.fillStyle = '#f5f5f5';
    for (let x = 0; x < w; x += 16) {
      aCtx.fillRect(x, 0, 2, h);
      bCtx.fillRect(x, 0, 2, h);
    }

    // Reflective glass windows (low roughness in roughnessMap, recessed in bumpMap, selective emissiveMap)
    for (let y = 8; y < h - 8; y += 16) {
      for (let x = 4; x < w - 4; x += 16) {
        const isLit = Math.random() < 0.36;
        const litColor = litColors[Math.floor(Math.random() * litColors.length)];

        aCtx.fillStyle = isLit ? litColor : (isGlassTower ? '#1e3a52' : '#182434');
        aCtx.fillRect(x, y, 10, 9);

        // Window glass is very smooth (dark in roughnessMap => mirror-like sky reflection!)
        rCtx.fillStyle = isGlassTower ? '#141414' : '#242424';
        rCtx.fillRect(x, y, 10, 9);

        // Recessed pane depth
        bCtx.fillStyle = '#484848';
        bCtx.fillRect(x, y, 10, 9);

        // Only lit windows glow in emissiveMap
        if (isLit) {
          eCtx.fillStyle = litColor;
          eCtx.fillRect(x, y, 10, 9);
        }
      }
    }

    return {
      map: configureRepeatTex(cAlbedo, 1, 1, true),
      roughnessMap: configureRepeatTex(cRough, 1, 1, false),
      bumpMap: configureRepeatTex(cBump, 1, 1, false),
      emissiveMap: configureRepeatTex(cEmissive, 1, 1, true),
    };
  }

  function createBillboardTexture(bg, accent, label, sub) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = accent;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, 128, 62);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(sub, 128, 96);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // --- Shared PBR Materials ---
  const asphaltPBR = createAsphaltPBR();
  const sidewalkPBR = createSidewalkPBR();
  const waterBump = createWaterBumpTexture();

  const matWater = new THREE.MeshStandardMaterial({
    color: 0x1b5c8a,
    roughness: 0.14,
    metalness: 0.36,
    bumpMap: waterBump,
    bumpScale: 0.18,
    envMapIntensity: 1.3,
  });
  const matAsphalt = new THREE.MeshStandardMaterial({
    map: asphaltPBR.map,
    roughnessMap: asphaltPBR.roughnessMap,
    bumpMap: asphaltPBR.bumpMap,
    bumpScale: 0.08,
    roughness: 1.0,
    metalness: 0.03,
    envMapIntensity: 0.35,
  });
  const matSidewalk = new THREE.MeshStandardMaterial({
    map: sidewalkPBR.map,
    roughnessMap: sidewalkPBR.roughnessMap,
    bumpMap: sidewalkPBR.bumpMap,
    bumpScale: 0.06,
    roughness: 1.0,
    metalness: 0.02,
  });
  const matSeawall = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.05 });
  const matWoodPier = new THREE.MeshStandardMaterial({ color: 0x7c5a43, roughness: 0.9, metalness: 0.0 });
  const matYellowLine = new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.55, metalness: 0.0 });
  const matCrosswalk = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65, metalness: 0.0 });
  const matGrass = new THREE.MeshStandardMaterial({ color: 0x4b8a46, roughness: 0.95, metalness: 0.0 });
  const matParkPath = new THREE.MeshStandardMaterial({ color: 0xc2b29b, roughness: 0.92, metalness: 0.0 });
  const matRoof = new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.82, metalness: 0.1 });
  const matMetal = new THREE.MeshStandardMaterial({ color: 0xd0d9e2, roughness: 0.25, metalness: 0.88, envMapIntensity: 1.35 });
  const matMetalDark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78, envMapIntensity: 1.2 });
  const matCabinet = new THREE.MeshStandardMaterial({ color: 0x2c3e50, roughness: 0.42, metalness: 0.55 });
  const matStoneBridge = new THREE.MeshStandardMaterial({ color: 0xd4c3a3, roughness: 0.88, metalness: 0.04 });
  const matSteelBridge = new THREE.MeshStandardMaterial({ color: 0x4a6fa5, roughness: 0.35, metalness: 0.72, envMapIntensity: 1.2 });
  const matCable = new THREE.MeshStandardMaterial({ color: 0xb8c4cf, roughness: 0.26, metalness: 0.85, envMapIntensity: 1.3 });

  const buildingPalettes = [
    { base: '#4a5568', lit: ['#fde68a', '#bae6fd', '#fef08a'], glass: false }, // Midtown Slate
    { base: '#5c6670', lit: ['#fef3c7', '#93c5fd', '#fed7aa'], glass: false }, // Concrete Steel
    { base: '#7c4d3e', lit: ['#fde68a', '#fca5a5', '#fef9c3'], glass: false }, // NYC Brick / Brownstone
    { base: '#2c4a66', lit: ['#7dd3fc', '#e0f2fe', '#fef08a'], glass: true },  // Glass Tower
    { base: '#8c6a54', lit: ['#fde047', '#fef3c7', '#fed7aa'], glass: false }, // Limestone / Flatiron
    { base: '#6b3e33', lit: ['#fde68a', '#fdba74', '#fef9c3'], glass: false }, // Brooklyn Red Brick
  ];

  const facadeMaterials = buildingPalettes.map((p) => {
    const pbr = createFacadePBR(p.base, p.lit, p.glass);
    const mat = new THREE.MeshStandardMaterial({
      map: pbr.map,
      roughnessMap: pbr.roughnessMap,
      bumpMap: pbr.bumpMap,
      bumpScale: 0.14,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: pbr.emissiveMap,
      emissiveIntensity: 0.25,
      roughness: 1.0,
      metalness: p.glass ? 0.58 : 0.22,
      envMapIntensity: p.glass ? 1.45 : 1.15,
    });
    nightGlowMaterials.push(mat);
    return mat;
  });

  // Deterministic PRNG + 2D Value Noise (fbm2D) for organic procedural city variation
  let seed = 8821;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  function hash2D(ix, iz) {
    let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + 1442695041;
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function noise2D(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = hash2D(ix, iz);
    const b = hash2D(ix + 1, iz);
    const c = hash2D(ix, iz + 1);
    const d = hash2D(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }

  function fbm2D(x, z) {
    return noise2D(x, z) * 0.65 + noise2D(x * 2.1 + 17.3, z * 2.1 - 9.7) * 0.35;
  }

  // --- 1. AAA Spectral Fresnel Water Basin (Hudson River, East River, Harlem River, NY Harbor) ---
  const waterUniforms = {
    uTime: { value: 0.0 },
    uSunDir: { value: new THREE.Vector3(0.45, 0.55, 0.42).normalize() },
    uSunColor: { value: new THREE.Color(0xfff4d6) },
    uSkyTop: { value: new THREE.Color(0x1f6feb) },
    uSkyHorizon: { value: new THREE.Color(0x9bd0f5) },
    uDeepColor: { value: new THREE.Color(0x0b3654) },
    uShallowColor: { value: new THREE.Color(0x185c7a) },
    uNightFactor: { value: 0.0 },
  };
  const matOceanWater = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHorizon;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform float uNightFactor;
      varying vec3 vWorldPos;

      // Multi-directional spectral wave gradient (6 crossed wave bands + micro capillary ripples)
      vec2 waveGrad(vec2 p, float t) {
        vec2 g = vec2(0.0);
        // Band 1-4: medium river swell
        vec2 d1 = vec2(0.86, 0.51); float ph1 = dot(p, d1) * 0.22 + t * 1.15; g += d1 * cos(ph1) * 0.045;
        vec2 d2 = vec2(-0.42, 0.91); float ph2 = dot(p, d2) * 0.31 - t * 1.35; g += d2 * cos(ph2) * 0.038;
        vec2 d3 = vec2(0.95, -0.31); float ph3 = dot(p, d3) * 0.48 + t * 1.75; g += d3 * cos(ph3) * 0.028;
        vec2 d4 = vec2(-0.78, -0.62); float ph4 = dot(p, d4) * 0.67 + t * 2.05; g += d4 * cos(ph4) * 0.022;
        // Band 5-6: crisp surface ripples (attenuated gently at distance)
        vec2 d5 = vec2(0.32, 0.94); float ph5 = dot(p, d5) * 1.45 - t * 2.8; g += d5 * cos(ph5) * 0.016;
        vec2 d6 = vec2(-0.91, 0.41); float ph6 = dot(p, d6) * 2.10 + t * 3.3; g += d6 * cos(ph6) * 0.012;
        return g;
      }

      void main() {
        vec3 viewVec = cameraPosition - vWorldPos;
        float dist = length(viewVec);
        vec3 V = viewVec / max(dist, 0.001);

        // Distance-filtered wave normal (prevents far-field aliasing shimmer!)
        float detailFade = exp(-dist / 260.0);
        vec2 grad = waveGrad(vWorldPos.xz, uTime) * (0.35 + 0.65 * detailFade);
        vec3 N = normalize(vec3(-grad.x, 1.0, -grad.y));

        // Physical Schlick Fresnel reflection
        float ndotv = max(dot(N, V), 0.0);
        float fresnel = 0.03 + 0.97 * pow(1.0 - ndotv, 4.5);

        // Reflected sky gradient
        vec3 R = reflect(-V, N);
        float ry = clamp(R.y, 0.0, 1.0);
        vec3 skyRefl = mix(uSkyHorizon, uSkyTop, pow(ry, 0.55));

        // Subtle water body color (deep -> shallow ripple tint)
        float bodyMix = clamp(0.5 + grad.x * 2.5, 0.0, 1.0);
        vec3 waterBody = mix(uDeepColor, uShallowColor, bodyMix * 0.55);
        vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.92, 0.08, 0.95));

        // HDR Sun Glint / Moonlight Shimmer (feeds smoothly into 6-Level Pyramid Bloom!)
        vec3 sunDir = normalize(uSunDir);
        vec3 H = normalize(sunDir + V);
        float specTight = pow(max(dot(N, H), 0.0), 220.0) * (2.8 - uNightFactor * 1.6);
        float specBroad = pow(max(dot(N, H), 0.0), 28.0) * (0.30 - uNightFactor * 0.16);
        col += uSunColor * (specTight + specBroad);

        // Wind Lanes & Subtle Pulsing Whitecaps (inspired by anggajetfightgame water shader!)
        float windStreak = sin(dot(vWorldPos.xz, vec2(0.42, 0.91)) * 0.14 + uTime * 0.65)
                         * cos(dot(vWorldPos.xz, vec2(-0.88, 0.47)) * 0.06);
        float foamLane = smoothstep(0.68, 0.92, windStreak) * 0.16 * detailFade * (1.0 - uNightFactor * 0.55);
        col = mix(col, vec3(0.84, 0.91, 0.96), foamLane);

        // Aerial perspective fog matching scene.fog (165..680m)
        float fogFactor = clamp((dist - 165.0) / (680.0 - 165.0), 0.0, 1.0);
        col = mix(col, uSkyHorizon, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const ocean = new THREE.Mesh(new THREE.PlaneGeometry(1900, 1900), matOceanWater);
  ocean.rotation.x = -Math.PI / 2;
  ocean.position.y = -2.2;
  worldGroup.add(ocean);

  // --- 2. Landmasses: Manhattan (unchanged) + Brooklyn + New Jersey + The Bronx + Queens + Harbor Islands ---
  // Manhattan Island: x in [-145 .. 95] (w=240), z in [-165 .. 165] (d=330)
  const manhattanBase = new THREE.Mesh(new THREE.BoxGeometry(240, 2.4, 330), matAsphalt);
  manhattanBase.position.set(-25, -1.2, 0);
  manhattanBase.receiveShadow = true;
  worldGroup.add(manhattanBase);

  // Brooklyn / DUMBO + East Brooklyn + Queens Expansion: x in [165 .. 365] (w=200), z in [-340 .. 155] (d=495)
  const eastLandBase = new THREE.Mesh(new THREE.BoxGeometry(200, 2.4, 495), matAsphalt);
  eastLandBase.position.set(265, -1.2, -92.5);
  eastLandBase.receiveShadow = true;
  worldGroup.add(eastLandBase);

  // New Jersey (Hoboken & Jersey City across Hudson River): x in [-365 .. -225] (w=140), z in [-260 .. 200] (d=460)
  const jerseyBase = new THREE.Mesh(new THREE.BoxGeometry(140, 2.4, 460), matAsphalt);
  jerseyBase.position.set(-295, -1.2, -30);
  jerseyBase.receiveShadow = true;
  worldGroup.add(jerseyBase);

  // The Bronx (North across Harlem River): x in [-155 .. 115] (w=270), z in [-355 .. -225] (d=130)
  const bronxBase = new THREE.Mesh(new THREE.BoxGeometry(270, 2.4, 130), matAsphalt);
  bronxBase.position.set(-20, -1.2, -290);
  bronxBase.receiveShadow = true;
  worldGroup.add(bronxBase);

  // Roosevelt Island (smooth elongated green island with sandy shore in East River)
  const rooseveltBeach = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 2.2, 24), new THREE.MeshStandardMaterial({ color: 0xe3c896, roughness: 0.92 }));
  rooseveltBeach.scale.set(1.0, 1.0, 3.4);
  rooseveltBeach.position.set(130, -1.25, -62);
  worldGroup.add(rooseveltBeach);
  const rooseveltIsland = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 10, 2.2, 24), matGrass);
  rooseveltIsland.scale.set(1.0, 1.0, 3.2);
  rooseveltIsland.position.set(130, -0.85, -62);
  worldGroup.add(rooseveltIsland);

  // Governors Island (smooth circular harbor island with sandy beach skirt)
  const govBeach = new THREE.Mesh(new THREE.CylinderGeometry(33, 38, 2.2, 32), new THREE.MeshStandardMaterial({ color: 0xe3c896, roughness: 0.92 }));
  govBeach.position.set(-55, -1.25, 238);
  worldGroup.add(govBeach);
  const govIsland = new THREE.Mesh(new THREE.CylinderGeometry(29, 32, 2.4, 32), matGrass);
  govIsland.position.set(-55, -0.85, 238);
  worldGroup.add(govIsland);
  const govFort = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 5.5, 24), matStoneBridge);
  govFort.position.set(-55, 2.8, 238);
  worldGroup.add(govFort);

  // Invisible Waterfront Boundaries (openings left cleanly at all 5 drivable bridges!)
  function addInvisibleBoundary(x, z, w, d) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  }

  // Manhattan West (Hudson) — openings at z=-120 (GW Bridge) and z=60 (Midtown Hudson Bridge)
  addInvisibleBoundary(-145, -146, 1.6, 38);   // z: -165 .. -127
  addInvisibleBoundary(-145, -30, 1.6, 166);   // z: -113 .. +53
  addInvisibleBoundary(-145, 116, 1.6, 98);    // z: +67 .. +165

  // Manhattan North (Harlem River) — opening at x=0 (Harlem River Bridge)
  addInvisibleBoundary(-76, -165, 138, 1.6);   // x: -145 .. -7
  addInvisibleBoundary(51, -165, 88, 1.6);     // x: +7 .. +95

  // Manhattan South (NY Harbor)
  addInvisibleBoundary(-25, 165, 240, 1.6);

  // Manhattan East (East River) — openings at z=0 (Manhattan Bridge) & z=120 (Brooklyn Bridge)
  addInvisibleBoundary(95, -86, 1.6, 158);
  addInvisibleBoundary(95, 60, 1.6, 106);
  addInvisibleBoundary(95, 146, 1.6, 38);

  // Brooklyn + Queens invisible boundaries (West openings at z=0 and z=120)
  addInvisibleBoundary(165, -173.5, 1.6, 333); // z: -340 .. -7
  addInvisibleBoundary(165, 60, 1.6, 106);     // z: +7 .. +113
  addInvisibleBoundary(165, 141, 1.6, 28);     // z: +127 .. +155
  addInvisibleBoundary(365, -92.5, 1.6, 495);  // Far East edge
  addInvisibleBoundary(265, -340, 200, 1.6);   // Queens North edge
  addInvisibleBoundary(265, 155, 200, 1.6);    // Brooklyn South edge

  // New Jersey invisible boundaries (East openings at z=-120 & z=60; West opening at z=-120 for Palisades Overlook!)
  addInvisibleBoundary(-225, -193.5, 1.6, 133); // z: -260 .. -127
  addInvisibleBoundary(-225, -30, 1.6, 166);    // z: -113 .. +53
  addInvisibleBoundary(-225, 133.5, 1.6, 133);  // z: +67 .. +200
  addInvisibleBoundary(-365, -195, 1.6, 130);   // West North of Palisades Gate (z: -260 .. -130)
  addInvisibleBoundary(-365, 45, 1.6, 310);     // West South of Palisades Gate (z: -110 .. +200)
  addInvisibleBoundary(-295, -260, 140, 1.6);
  addInvisibleBoundary(-295, 200, 140, 1.6);

  // The Bronx invisible boundaries (South opening at x=0 for Harlem River Bridge; North opening at x=0 for Bear Mountain Highway!)
  addInvisibleBoundary(-81, -225, 148, 1.6);    // x: -155 .. -7
  addInvisibleBoundary(61, -225, 108, 1.6);     // x: +7 .. +115
  addInvisibleBoundary(-81.5, -355, 147, 1.6);  // North West of Mountain Gate (x: -155 .. -8)
  addInvisibleBoundary(61.5, -355, 107, 1.6);   // North East of Mountain Gate (x: +8 .. +115)
  addInvisibleBoundary(-155, -290, 1.6, 130);
  addInvisibleBoundary(115, -290, 1.6, 130);

  // --- Scenic NYC Waterfront Esplanade (Stone Seawall + Stylish Low Railing + Park Strips) & Select Outer Beaches ---
  const matSand = new THREE.MeshStandardMaterial({ color: 0xe6cd9c, roughness: 0.92 });
  const matBeachOrganic = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.86,
    metalness: 0.02,
  });
  const matRock = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.9 });
  const matPromSeawall = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.82, metalness: 0.08 });
  const matPromenadeStone = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.78,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const matRailIron = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 });
  const matRailCap = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.55, metalness: 0.15 });
  const matWfBench = new THREE.MeshStandardMaterial({ color: 0x7c4a24, roughness: 0.78 });
  const matWfBush = new THREE.MeshStandardMaterial({ color: 0x2d6a3e, roughness: 0.86 });

  const railPostMatrices = [];
  const railBarMatrices = [];
  const railCapMatrices = [];
  const wfBenchMatrices = [];
  const wfBushMatrices = [];
  const promDummy = new THREE.Object3D();

  function addWaterfrontPromenade(x, z, length, orientation, withPark = true) {
    const isNS = orientation === 'north' || orientation === 'south';
    // 1. Solid Stone Seawall extending underwater (hides all asphalt slab edges!)
    const wallW = isNS ? length : 1.8;
    const wallD = isNS ? 1.8 : length;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(wallW, 2.5, wallD), matPromSeawall);
    const outSign = (orientation === 'east' || orientation === 'south') ? 1 : -1;
    const wx = isNS ? x : x + outSign * 0.2;
    const wz = isNS ? z + outSign * 0.2 : z;
    wall.position.set(wx, -0.96, wz);
    wall.receiveShadow = true;
    worldGroup.add(wall);

    // 2. Clean Stone Promenade Walkway right inside the railing (raised top at y=0.32 so ZERO Z-fighting with y=0.26 parks/sidewalks!)
    const walkW = isNS ? length : 4.8;
    const walkD = isNS ? 4.8 : length;
    const walk = new THREE.Mesh(new THREE.BoxGeometry(walkW, 0.28, walkD), matPromenadeStone);
    const walkX = isNS ? x : x - outSign * 2.6;
    const walkZ = isNS ? z - outSign * 2.6 : z;
    walk.position.set(walkX, 0.18, walkZ);
    walk.receiveShadow = true;
    worldGroup.add(walk);

    // 3. Green Waterfront Park Strip (taman pinggir air) cleanly beside walkway (top at y=0.23, zero overlap!)
    if (withPark) {
      const parkW = isNS ? Math.max(4, length - 4) : 5.2;
      const parkD = isNS ? 5.2 : Math.max(4, length - 4);
      const park = new THREE.Mesh(new THREE.BoxGeometry(parkW, 0.22, parkD), matGrass);
      const parkX = isNS ? x : x - outSign * 7.65;
      const parkZ = isNS ? z - outSign * 7.65 : z;
      park.position.set(parkX, 0.12, parkZ);
      park.receiveShadow = true;
      worldGroup.add(park);

      const benchYaw =
        orientation === 'south' ? 0 :
        orientation === 'north' ? Math.PI :
        orientation === 'east' ? Math.PI / 2 : -Math.PI / 2;

      for (let off = -length * 0.42; off <= length * 0.42; off += 18) {
        const bx = isNS ? x + off : x - outSign * 5.2;
        const bz = isNS ? z - outSign * 5.2 : z + off;
        promDummy.position.set(bx, 0.46, bz);
        promDummy.rotation.set(0, benchYaw, 0);
        promDummy.scale.set(1, 1, 1);
        promDummy.updateMatrix();
        wfBenchMatrices.push(promDummy.matrix.clone());
      }
      for (let off = -length * 0.44; off <= length * 0.44; off += 9.5) {
        const sx = isNS ? x + off : x - outSign * 7.8;
        const sz = isNS ? z - outSign * 7.8 : z + off;
        promDummy.position.set(sx, 0.65, sz);
        promDummy.rotation.set(0, off * 0.3, 0);
        const sc = 0.85 + (Math.abs(off) % 3) * 0.18;
        promDummy.scale.set(sc, sc * 0.82, sc);
        promDummy.updateMatrix();
        wfBushMatrices.push(promDummy.matrix.clone());
      }
    }

    // 4. Stylish Low Waterfront Railing (posts + mid bar + warm wood/bronze top cap)
    const railX = isNS ? x : x - outSign * 0.35;
    const railZ = isNS ? z - outSign * 0.35 : z;
    const railYaw = isNS ? 0 : Math.PI / 2;

    // Continuous top handrail cap + mid horizontal iron bar
    promDummy.position.set(railX, 1.18, railZ);
    promDummy.rotation.set(0, railYaw, 0);
    promDummy.scale.set(length, 1, 1);
    promDummy.updateMatrix();
    railCapMatrices.push(promDummy.matrix.clone());

    promDummy.position.set(railX, 0.72, railZ);
    promDummy.updateMatrix();
    railBarMatrices.push(promDummy.matrix.clone());

    // Vertical wrought-iron posts every 3.4m
    const step = 3.4;
    const count = Math.max(2, Math.floor(length / step));
    for (let k = 0; k <= count; k++) {
      const t = -length * 0.5 + (k / count) * length;
      const px = isNS ? railX + t : railX;
      const pz = isNS ? railZ : railZ + t;
      promDummy.position.set(px, 0.72, pz);
      promDummy.rotation.set(0, 0, 0);
      promDummy.scale.set(1, 1, 1);
      promDummy.updateMatrix();
      railPostMatrices.push(promDummy.matrix.clone());
    }
  }

  const beachRockCoords = [];
  const beachUmbrellaCoords = [];
  let beachSeed = 1.0;

  function addBeachShore(x, z, length, width, orientation) {
    beachSeed += 1.73;
    const seed = beachSeed;
    const segL = Math.max(8, Math.floor(length / 7));
    const segW = 8;
    const totalW = width + 11; // overlaps land edge cleanly (+5.5m inward) so ZERO dark asphalt corner shows!
    const geo = new THREE.PlaneGeometry(length, totalW, segL, segW);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const cDry = new THREE.Color(0xe9d2a2);
    const cWet = new THREE.Color(0xc2a16b);
    const cFoam = new THREE.Color(0xdbeff8);
    const tmpC = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const t = (lz + totalW * 0.5) / totalW;
      const endFade = Math.sin(Math.min(1, Math.max(0, (lx + length * 0.5) / length)) * Math.PI);
      const waveOffset = (Math.sin(lx * 0.085 + seed) * 2.4 + Math.cos(lx * 0.19 - seed * 0.7) * 1.0) * endFade * t;

      let y;
      if (t < 0.30) {
        y = 0.20 - (t / 0.30) * 0.12;
      } else {
        const s = (t - 0.30) / 0.70;
        y = 0.08 - (0.5 - 0.5 * Math.cos(s * Math.PI)) * 2.42;
      }

      pos.setZ(i, lz + waveOffset);
      pos.setY(i, y);

      if (y > -0.8) {
        tmpC.copy(cDry);
      } else if (y > -1.65) {
        tmpC.copy(cDry).lerp(cWet, (-0.8 - y) / 0.85);
      } else if (y > -2.02) {
        tmpC.copy(cWet).lerp(cFoam, 0.55);
      } else {
        tmpC.copy(cWet);
      }
      colors[i * 3] = tmpC.r;
      colors[i * 3 + 1] = tmpC.g;
      colors[i * 3 + 2] = tmpC.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, matBeachOrganic);

    const offsetOut = totalW * 0.5 - 5.5;
    if (orientation === 'south') {
      mesh.position.set(x, 0, z + offsetOut);
    } else if (orientation === 'north') {
      mesh.rotation.y = Math.PI;
      mesh.position.set(x, 0, z - offsetOut);
    } else if (orientation === 'east') {
      mesh.rotation.y = Math.PI / 2;
      mesh.position.set(x + offsetOut, 0, z);
    } else if (orientation === 'west') {
      mesh.rotation.y = -Math.PI / 2;
      mesh.position.set(x - offsetOut, 0, z);
    }
    mesh.receiveShadow = true;
    worldGroup.add(mesh);

    for (let r = -length * 0.42; r <= length * 0.42; r += 24) {
      const rx = orientation === 'south' ? x + r : orientation === 'north' ? x - r : orientation === 'east' ? x + 5.2 : x - 5.2;
      const rz = orientation === 'south' ? z + 5.2 : orientation === 'north' ? z - 5.2 : orientation === 'east' ? z - r : z + r;
      beachRockCoords.push([rx, -0.55, rz, 0.8 + (Math.abs(r + seed) % 3) * 0.25]);
    }
    for (let u = -length * 0.38; u <= length * 0.38; u += 18) {
      const ux = orientation === 'south' ? x + u : orientation === 'north' ? x - u : orientation === 'east' ? x + 1.8 : x - 1.8;
      const uz = orientation === 'south' ? z + 1.8 : orientation === 'north' ? z - 1.8 : orientation === 'east' ? z - u : z + u;
      beachUmbrellaCoords.push([ux, 0.08, uz]);
    }
  }

  // --- 1. MANHATTAN (Main Island): Authentic NYC Waterfront Esplanade with Stylish Low Railing & Waterfront Parks! ---
  // West Hudson Esplanade (openings kept clear for GW Bridge z=-120, Midtown Bridge z=60, and 3 Wooden Piers z=-50,20,90)
  addWaterfrontPromenade(-145, -146.5, 37, 'west', true);
  addWaterfrontPromenade(-145, -84, 52, 'west', true);
  addWaterfrontPromenade(-145, -15, 52, 'west', true);
  addWaterfrontPromenade(-145, 40, 22, 'west', true);
  addWaterfrontPromenade(-145, 131.5, 67, 'west', true);
  // North Harlem River Esplanade (opening clear for Harlem Bridge x=0)
  addWaterfrontPromenade(-78, -165, 134, 'north', true);
  addWaterfrontPromenade(53, -165, 84, 'north', true);
  // South Battery Park Harbor Esplanade (full scenic harbor promenade with railing, benches & park facing Statue of Liberty!)
  addWaterfrontPromenade(-25, 165, 240, 'south', true);
  // East River Esplanade (openings clear for Manhattan Bridge z=0 & Brooklyn Bridge z=120)
  addWaterfrontPromenade(95, -87.5, 155, 'east', true);
  addWaterfrontPromenade(95, 60, 100, 'east', true);
  addWaterfrontPromenade(95, 147.5, 35, 'east', true);

  // --- 2. OUTER BOROUGHS: Mix of Scenic Waterfront Promenades & Select Sandy Beaches (Zero Corner Gaps!) ---
  // Brooklyn & Queens: Promenade facing Manhattan + Scenic Beaches on South Coney & North Queens coasts
  addWaterfrontPromenade(165, -175, 330, 'west', true);
  addBeachShore(165, 60, 92, 15, 'west');           // Brooklyn Bridge Park Sandy Cove
  addWaterfrontPromenade(165, 142, 26, 'west', false);
  addWaterfrontPromenade(365, -92.5, 495, 'east', false);
  addBeachShore(265, -340, 184, 16, 'north');       // Queens North Sound Beach
  addBeachShore(265, 155, 184, 17, 'south');        // South Brooklyn Coney-Style Beach

  // New Jersey: Hoboken/JC Promenade facing Manhattan + Liberty State South Beach (West border connects smoothly to Palisades Cliffs!)
  addWaterfrontPromenade(-225, -194, 132, 'east', true);
  addWaterfrontPromenade(-225, -30, 164, 'east', true);
  addWaterfrontPromenade(-225, 134, 132, 'east', true);
  addWaterfrontPromenade(-295, -260, 140, 'north', true);
  addBeachShore(-295, 200, 126, 17, 'south');       // Liberty State Park South Beach

  // The Bronx: Harlem River Promenade (North border connects smoothly to Hudson Highlands & Bear Mountain!)
  addWaterfrontPromenade(-82.5, -225, 145, 'south', true);
  addWaterfrontPromenade(62.5, -225, 105, 'south', true);
  addWaterfrontPromenade(-155, -290, 130, 'west', false);
  addWaterfrontPromenade(115, -290, 130, 'east', false);

  // Build Instanced Waterfront Railings, Benches & Ornamental Shrubs (single batched draw calls!)
  if (railPostMatrices.length > 0) {
    const postInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 6), matRailIron, railPostMatrices.length);
    railPostMatrices.forEach((m, i) => postInst.setMatrixAt(i, m));
    postInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(postInst);
  }
  if (railBarMatrices.length > 0) {
    const barInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.08, 0.08), matRailIron, railBarMatrices.length);
    railBarMatrices.forEach((m, i) => barInst.setMatrixAt(i, m));
    barInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(barInst);
  }
  if (railCapMatrices.length > 0) {
    const capInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.11, 0.16), matRailCap, railCapMatrices.length);
    railCapMatrices.forEach((m, i) => capInst.setMatrixAt(i, m));
    capInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(capInst);
  }
  if (wfBenchMatrices.length > 0) {
    const benchInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.45, 0.62), matWfBench, wfBenchMatrices.length);
    wfBenchMatrices.forEach((m, i) => benchInst.setMatrixAt(i, m));
    benchInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(benchInst);
  }
  if (wfBushMatrices.length > 0) {
    const bushInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.68, 1), matWfBush, wfBushMatrices.length);
    wfBushMatrices.forEach((m, i) => bushInst.setMatrixAt(i, m));
    bushInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(bushInst);
  }

  // Instanced Coastal Boulders & Colorful Beach Umbrellas (ultra-fast single draw calls!)
  if (beachRockCoords.length > 0) {
    const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.0, 1), matRock, beachRockCoords.length);
    const rDum = new THREE.Object3D();
    beachRockCoords.forEach(([rx, ry, rz, rs], i) => {
      rDum.position.set(rx, ry, rz);
      rDum.scale.set(rs * 1.2, rs * 0.72, rs);
      rDum.rotation.set(i * 0.7, i * 1.3, 0);
      rDum.updateMatrix();
      rockInst.setMatrixAt(i, rDum.matrix);
    });
    rockInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(rockInst);
  }
  if (beachUmbrellaCoords.length > 0) {
    const umbPoleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
    const umbTopMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
    const umbPoles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 6), umbPoleMat, beachUmbrellaCoords.length);
    const umbTops = new THREE.InstancedMesh(new THREE.ConeGeometry(1.45, 0.55, 10), umbTopMat, beachUmbrellaCoords.length);
    const umbPalette = [0xef4444, 0x3b82f6, 0xf59e0b, 0x10b981, 0xec4899, 0x06b6d4];
    const uDum = new THREE.Object3D();
    const uCol = new THREE.Color();
    beachUmbrellaCoords.forEach(([ux, uy, uz], i) => {
      uDum.position.set(ux, uy + 1.1, uz);
      uDum.rotation.set(0, i * 0.8, 0.08);
      uDum.scale.set(1, 1, 1);
      uDum.updateMatrix();
      umbPoles.setMatrixAt(i, uDum.matrix);

      uDum.position.set(ux, uy + 2.25, uz);
      uDum.updateMatrix();
      umbTops.setMatrixAt(i, uDum.matrix);
      umbTops.setColorAt(i, uCol.setHex(umbPalette[i % umbPalette.length]));
    });
    umbPoles.instanceMatrix.needsUpdate = true;
    umbTops.instanceMatrix.needsUpdate = true;
    if (umbTops.instanceColor) umbTops.instanceColor.needsUpdate = true;
    worldGroup.add(umbPoles, umbTops);
  }

  // Hudson River Wooden Piers + Instanced Pier Pilings
  const pierPilingCoords = [];
  for (const pz of [-50, 20, 90]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(24, 0.7, 10), matWoodPier);
    pier.position.set(-157, -0.1, pz);
    worldGroup.add(pier);
    for (let px = -148; px >= -167; px -= 4.7) {
      pierPilingCoords.push([px, pz - 4.4], [px, pz + 4.4]);
    }
  }
  const pilingInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.32, 3.2, 6),
    matWoodPier,
    pierPilingCoords.length
  );
  const pDummy = new THREE.Object3D();
  pierPilingCoords.forEach(([px, pz], i) => {
    pDummy.position.set(px, -1.2, pz);
    pDummy.updateMatrix();
    pilingInst.setMatrixAt(i, pDummy.matrix);
  });
  worldGroup.add(pilingInst);

  // Waterfront Promenades & Sidewalk Registry (used to lock pedestrians 100% onto sidewalks!)
  const sidewalkRects = [];
  function addSidewalk(x, z, w, d) {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), matSidewalk);
    sw.position.set(x, 0.11, z);
    sw.receiveShadow = true;
    worldGroup.add(sw);
    sidewalkRects.push({ minX: x - w * 0.5 + 0.65, maxX: x + w * 0.5 - 0.65, minZ: z - d * 0.5 + 0.65, maxZ: z + d * 0.5 - 0.65 });
  }
  // Hudson West Promenade split around GW Bridge (z=-120) and Midtown Hudson Bridge (z=60)
  addSidewalk(-136, -146, 18, 38);    // z: -165 .. -127
  addSidewalk(-136, -30, 18, 166);    // z: -113 .. +53
  addSidewalk(-136, 116, 18, 98);     // z: +67 .. +165
  // Upper Manhattan North Edge split around Harlem River Bridge (x=0)
  addSidewalk(-76, -146, 136, 38);    // x: -144 .. -8
  addSidewalk(51, -146, 86, 38);      // x: +8 .. +94
  // Battery Park South Edge
  addSidewalk(-25, 146, 240, 38);

  // Battery Park Green Lawn (South tip of Manhattan overlooking NY Harbor)
  const batteryLawn = new THREE.Mesh(new THREE.BoxGeometry(110, 0.26, 28), matGrass);
  batteryLawn.position.set(-60, 0.13, 148);
  batteryLawn.receiveShadow = true;
  worldGroup.add(batteryLawn);

  // Brooklyn Bridge Park (Waterfront green park between the 2 bridges)
  const bkPark = new THREE.Mesh(new THREE.BoxGeometry(24, 0.26, 104), matGrass);
  bkPark.position.set(179, 0.13, 60);
  bkPark.receiveShadow = true;
  worldGroup.add(bkPark);

  // --- 3. Five Drivable Bridges connecting Manhattan, Brooklyn/Queens, New Jersey & The Bronx ---
  const BRIDGES = [
    // East River Bridges (Manhattan <-> Brooklyn/Queens)
    { name: 'Manhattan Bridge',         axis: 'x', cross: 0,    halfW: 6.5, start: 78,   deckStart: 104,  deckEnd: 156,  end: 182,  deckH: 6.4, style: 'steel' },
    { name: 'Brooklyn Bridge',          axis: 'x', cross: 120,  halfW: 6.5, start: 78,   deckStart: 104,  deckEnd: 156,  end: 182,  deckH: 7.2, style: 'stone' },
    // Hudson River Bridges (New Jersey <-> Manhattan)
    { name: 'George Washington Bridge', axis: 'x', cross: -120, halfW: 6.5, start: -242, deckStart: -216, deckEnd: -154, end: -128, deckH: 8.2, style: 'steel' },
    { name: 'Midtown Hudson Bridge',    axis: 'x', cross: 60,   halfW: 6.5, start: -242, deckStart: -216, deckEnd: -154, end: -128, deckH: 7.2, style: 'stone' },
    // Harlem River Bridge (The Bronx <-> Upper Manhattan)
    { name: 'Harlem River Bridge',      axis: 'z', cross: 0,    halfW: 6.5, start: -242, deckStart: -216, deckEnd: -174, end: -148, deckH: 6.6, style: 'steel' },
  ];

  function getBridgeHeight(x, z) {
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const along = b.axis === 'x' ? x : z;
      const perp = b.axis === 'x' ? z : x;
      if (Math.abs(perp - b.cross) <= b.halfW + 0.6 && along >= b.start && along <= b.end) {
        if (along < b.deckStart) {
          return ((along - b.start) / (b.deckStart - b.start)) * b.deckH;
        }
        if (along > b.deckEnd) {
          return ((b.end - along) / (b.end - b.deckEnd)) * b.deckH;
        }
        return b.deckH;
      }
    }
    return 0;
  }

  // --- 3b. Hudson Highlands / Bear Mountain & Palisades Cliffs — Procedural Terrain, Mountain Pass & Realistic Nature ---
  function mHash(ix, iz) {
    const n = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  }
  function mValNoise(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const fx = x - ix;
    const fz = z - iz;
    const ux = fx * fx * (3 - 2 * fx);
    const uz = fz * fz * (3 - 2 * fz);
    const a = mHash(ix, iz);
    const b = mHash(ix + 1, iz);
    const c = mHash(ix, iz + 1);
    const d = mHash(ix + 1, iz + 1);
    return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
  }
  function mFbm(x, z) {
    return (
      mValNoise(x, z) * 0.55 +
      mValNoise(x * 2.07 + 13.4, z * 2.07 - 7.1) * 0.28 +
      mValNoise(x * 4.31 - 5.2, z * 4.31 + 19.8) * 0.17
    );
  }
  function mSmoothstep(e0, e1, v) {
    const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
    return t * t * (3 - 2 * t);
  }

  // Bear Mountain Switchback Highway (ends cleanly flush at the Bear Mountain Plaza outer rim — ZERO asphalt cutting across the plaza!)
  const bearRoadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, -354),
    new THREE.Vector3(0, 1.4, -376),
    new THREE.Vector3(36, 6.2, -406),
    new THREE.Vector3(64, 12.6, -442),
    new THREE.Vector3(24, 19.8, -476),
    new THREE.Vector3(-44, 27.5, -490),
    new THREE.Vector3(-68, 32.8, -518),
    new THREE.Vector3(-58, 34.0, -530),
    new THREE.Vector3(-49.2, 34.0, -535.6),
  ]);
  const BEAR_ROAD_SAMPLES = [];
  for (let i = 0; i <= 150; i++) {
    const p = bearRoadCurve.getPoint(i / 150);
    BEAR_ROAD_SAMPLES.push({ x: p.x, y: p.y, z: p.z });
  }

  // Palisades Full Summit Highway (ends cleanly flush at the Palisades Plaza outer rim — ZERO asphalt cutting across the plaza!)
  const palisadesRoadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-363, 0.0, -120),
    new THREE.Vector3(-384, 2.2, -120),
    new THREE.Vector3(-412, 8.8, -100),
    new THREE.Vector3(-442, 17.5, -78),
    new THREE.Vector3(-468, 25.5, -78),
    new THREE.Vector3(-478, 28.0, -84),
    new THREE.Vector3(-483.2, 28.0, -91.5),
  ]);
  const PALISADES_ROAD_SAMPLES = [];
  for (let i = 0; i <= 110; i++) {
    const p = palisadesRoadCurve.getPoint(i / 110);
    PALISADES_ROAD_SAMPLES.push({ x: p.x, y: p.y, z: p.z });
  }

  // Exact Continuous Segment Projection (eliminates discrete stepping & bumpy/wavy mountain roads!)
  function closestRoadSample(samples, x, z) {
    let bestD2 = Infinity;
    let bestY = 0;
    let bestCx = x;
    let bestCz = z;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const lenSq = abx * abx + abz * abz;
      let t = 0;
      if (lenSq > 0.00001) {
        t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / lenSq));
      }
      const cx = a.x + abx * t;
      const cz = a.z + abz * t;
      const dx = x - cx;
      const dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        bestD2 = d2;
        bestY = a.y + (b.y - a.y) * t;
        bestCx = cx;
        bestCz = cz;
      }
    }
    return { dist: Math.sqrt(bestD2), y: bestY, cx: bestCx, cz: bestCz };
  }

  function getMountainHeight(x, z, forTerrainMesh = false) {
    let h = 0;

    // Region 1: Hudson Highlands & Bear Mountain (North of The Bronx: z <= -354, x in [-162..120], keeping Hudson & East Rivers 100% open for ships!)
    if (z <= -354 && x >= -162 && x <= 120) {
      const edgeNorth = mSmoothstep(-354, -386, z);
      const edgeWest = mSmoothstep(-162, -134, x);
      const edgeEast = mSmoothstep(120, 92, x);
      const edgeFar = mSmoothstep(-612, -570, z);
      const mask = edgeNorth * edgeWest * edgeEast * edgeFar;

      const n = mFbm(x * 0.011, z * 0.011);
      const ridge = 1.0 - Math.abs(mFbm(x * 0.008 + 4.1, z * 0.008 - 2.3) * 2.0 - 1.0);
      const peakBear = Math.exp(-(((x + 75) * (x + 75) + (z + 558) * (z + 558)) / (85 * 85))) * 34;
      const peakStorm = Math.exp(-(((x - 68) * (x - 68) + (z + 528) * (z + 528)) / (76 * 76))) * 31;
      const peakWaterfall = Math.exp(-(((x - 86) * (x - 86) + (z + 448) * (z + 448)) / (42 * 42))) * 26;

      let mh = (n * 24 + ridge * 16 + peakBear + peakStorm + peakWaterfall) * mask;

      // Carve serene Alpine Lake basin around (62, -405)
      const lakeDist = Math.hypot(x - 62, z + 405);
      if (lakeDist < 38) {
        const lakeBlend = 1.0 - mSmoothstep(20, 38, lakeDist);
        mh = mh * (1.0 - lakeBlend) + 0.35 * lakeBlend;
      }

      // Flatten Bear Mountain Summit Overlook & BTS Plaza at (-32, -546)
      const plazaDist = Math.hypot(x + 32, z + 546);
      if (plazaDist < 38) {
        const pBlend = 1.0 - mSmoothstep(22, 38, plazaDist);
        const targetPlazaY = forTerrainMesh ? 33.65 : 34.18;
        mh = mh * (1.0 - pBlend) + targetPlazaY * pBlend;
      }

      // Smoothly carve Bear Mountain Switchback Highway (exact flat asphalt height on road, carved below for terrain mesh!)
      const rd = closestRoadSample(BEAR_ROAD_SAMPLES, x, z);
      if (!forTerrainMesh && rd.dist <= 5.6) {
        return rd.y + 0.24;
      }
      if (rd.dist < 18) {
        const rBlend = 1.0 - mSmoothstep(6.2, 18, rd.dist);
        const roadTargetY = forTerrainMesh ? Math.max(0, rd.y - 0.32) : (rd.y + 0.24);
        mh = mh * (1.0 - rBlend) + roadTargetY * rBlend;
      }

      if (z > -364 && Math.abs(x) < 14) {
        mh *= mSmoothstep(-354, -364, z);
      }
      h = Math.max(h, mh);
    }

    // Region 2: Palisades Cliffs & West Mountain Ridge (West of New Jersey: x <= -364, z in [-365..205])
    if (x <= -364 && z >= -365 && z <= 205) {
      const edgeEast = mSmoothstep(-364, -396, x);
      const edgeWest = mSmoothstep(-592, -548, x);
      const edgeNorth = mSmoothstep(-365, -320, z);
      const edgeSouth = mSmoothstep(205, 160, z);
      const mask = edgeEast * edgeWest * edgeNorth * edgeSouth;

      const n = mFbm(x * 0.012 + 8.5, z * 0.012 - 3.2);
      const cliffBand = mSmoothstep(-374, -432, x) * 22;
      const peakPali1 = Math.exp(-(((x + 520) * (x + 520) + (z + 195) * (z + 195)) / (95 * 95))) * 30;
      const peakPali2 = Math.exp(-(((x + 515) * (x + 515) + (z - 45) * (z - 45)) / (90 * 90))) * 26;
      let ph = (n * 22 + cliffBand + peakPali1 + peakPali2) * mask;

      // Flatten Palisades Summit Overlook & BTS Plaza at (-492, -108) (wide plateau so terrain never pokes into BTS fence!)
      const ovDist = Math.hypot(x + 492, z + 108);
      if (ovDist < 36) {
        const oBlend = 1.0 - mSmoothstep(21.5, 36, ovDist);
        const targetOvY = forTerrainMesh ? 27.65 : 28.18;
        ph = ph * (1.0 - oBlend) + targetOvY * oBlend;
      }

      // Smoothly carve Palisades Summit Highway
      const prd = closestRoadSample(PALISADES_ROAD_SAMPLES, x, z);
      if (!forTerrainMesh && prd.dist <= 5.4) {
        return prd.y + 0.24;
      }
      if (prd.dist < 17) {
        const rBlend = 1.0 - mSmoothstep(5.8, 17, prd.dist);
        const roadTargetY = forTerrainMesh ? Math.max(0, prd.y - 0.32) : (prd.y + 0.24);
        ph = ph * (1.0 - rBlend) + roadTargetY * rBlend;
      }
      if (x > -374 && Math.abs(z + 120) < 12) {
        ph *= mSmoothstep(-364, -374, x);
      }
      h = Math.max(h, ph);
    }

    return h;
  }

  function getGroundHeight(x, z) {
    if (activeInterior) return 0;
    const bh = getBridgeHeight(x, z);
    const mh = getMountainHeight(x, z, false);
    return Math.max(bh, mh);
  }

  // --- Build 3D Mountain Ranges, Winding Roads, Guardrails, Waterfall, Alpine Lake, Pine Forests & Soaring Birds ---
  const mountainMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.91,
    metalness: 0.03,
    flatShading: false,
  });

  function buildMountainMesh(minX, maxX, minZ, maxZ, segX, segZ, landJoinEdge) {
    const w = maxX - minX;
    const d = maxZ - minZ;
    const geo = new THREE.PlaneGeometry(w, d, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = getMountainHeight(wx, wz, true);
      // Smooth natural seabed slope on water-facing edges (zero harsh cliff cut!); flush at y=0 along Bronx & NJ borders!
      const isJoinedEdge =
        (landJoinEdge === 'south' && wz > maxZ - 16 && wx > -156 && wx < 116) ||
        (landJoinEdge === 'east' && wx > maxX - 16 && wz > -260 && wz < 200);
      let finalY = wy;
      if (!isJoinedEdge && wy < 2.2) {
        const seaBlend = 1.0 - mSmoothstep(0.0, 2.2, wy);
        finalY = wy - seaBlend * 3.1;
      }
      pos.setY(i, finalY);
    }
    geo.computeVertexNormals();

    // Realistic Biome Vertex Coloring driven by Elevation + Slope Normal + Natural Rocky/Sandy Shoreline!
    const norm = geo.attributes.normal;
    const cols = new Float32Array(pos.count * 3);
    const cWetRock = new THREE.Color(0x4b535c);
    const cShoreSand = new THREE.Color(0xcab692);
    const cMeadow = new THREE.Color(0x3a7234);
    const cForest = new THREE.Color(0x28542a);
    const cMossRock = new THREE.Color(0x4c5848);
    const cGranite = new THREE.Color(0x646b73);
    const cAlpine = new THREE.Color(0x88919a);
    const cSnow = new THREE.Color(0xdbe6f0);
    const cTmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = pos.getX(i) + cx;
      const wz = pos.getZ(i) + cz;
      const wy = pos.getY(i);
      const ny = norm.getY(i);
      const detail = (mValNoise(wx * 0.06, wz * 0.06) - 0.5) * 0.12;

      if (wy < -1.1) {
        cTmp.copy(cWetRock).offsetHSL(0, 0, detail * 0.6);
      } else if (wy < 0.35) {
        cTmp.copy(cWetRock).lerp(cShoreSand, (wy + 1.1) / 1.45).offsetHSL(0, 0, detail * 0.5);
      } else if (wy < 1.8) {
        cTmp.copy(cShoreSand).lerp(cMeadow, (wy - 0.35) / 1.45).offsetHSL(0.01, 0, detail);
      } else if (wy < 22) {
        cTmp.copy(cMeadow).lerp(cForest, (wy - 1.8) / 20.2).offsetHSL(0, 0, detail);
      } else if (wy < 40) {
        cTmp.copy(cForest).lerp(cMossRock, (wy - 22) / 18).offsetHSL(0, 0, detail);
      } else {
        cTmp.copy(cAlpine).lerp(cSnow, Math.min(1, (wy - 42) / 13));
      }

      // Steep cliff faces turn into rugged exposed Palisades granite rock!
      if (ny < 0.84 && wy > 1.5) {
        const cliffFactor = Math.min(1, (0.84 - ny) / 0.26);
        cTmp.lerp(cGranite, cliffFactor * 0.9);
      }

      cols[i * 3] = cTmp.r;
      cols[i * 3 + 1] = cTmp.g;
      cols[i * 3 + 2] = cTmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

    const mesh = new THREE.Mesh(geo, mountainMat);
    mesh.position.set(cx, 0, cz);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    worldGroup.add(mesh);
  }

  // Hudson Highlands & Bear Mountain (North of The Bronx — strictly within Bronx width so Hudson & East River ships NEVER hit the hill!)
  buildMountainMesh(-165, 124, -616, -354, 112, 86, 'south');
  // Palisades Cliffs & West Mountain Ridge (West of New Jersey — flush along East NJ border!)
  buildMountainMesh(-596, -364, -368, 208, 84, 120, 'east');

  // Asphalt Connectors from Bronx Avenue (x=0, z=-320..-356) & NJ West Gate (x=-312..-366, z=-120)
  const bronxMtnConn = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 38), matAsphalt);
  bronxMtnConn.rotation.x = -Math.PI / 2;
  bronxMtnConn.position.set(0, 0.03, -338);
  bronxMtnConn.receiveShadow = true;
  worldGroup.add(bronxMtnConn);

  const njPaliConn = new THREE.Mesh(new THREE.PlaneGeometry(54, 11.4), matAsphalt);
  njPaliConn.rotation.x = -Math.PI / 2;
  njPaliConn.position.set(-339, 0.03, -120);
  njPaliConn.receiveShadow = true;
  worldGroup.add(njPaliConn);

  // Build Continuous 3D Mountain Highway Ribbon + Dashed Yellow Centerline + Exact Point-to-Point Steel Guardrails
  const matGuardrail = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.72 });
  const matRoadYellow = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const matChevron = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const railDummy = new THREE.Object3D();
  const guardPostMats = [];
  const guardBarMats = [];
  const _railUp = new THREE.Vector3(0, 1, 0);
  const _railDir = new THREE.Vector3();
  const _railMid = new THREE.Vector3();
  const _railQuat = new THREE.Quaternion();
  const _railScale = new THREE.Vector3();
  const _railMat4 = new THREE.Matrix4();

  function buildMountainRoadRibbon(curve, samplesCount, halfW) {
    const verts = [];
    const uvs = [];
    const indices = [];
    const skirtVerts = [];
    const skirtIndices = [];
    const up = new THREE.Vector3(0, 1, 0);
    const right = new THREE.Vector3();
    const leftRailPts = [];
    const rightRailPts = [];

    for (let i = 0; i <= samplesCount; i++) {
      const u = i / samplesCount;
      const p = curve.getPoint(u);
      const tan = curve.getTangent(u).normalize();
      right.crossVectors(tan, up).normalize();
      const yLift = p.y + 0.24;

      const lx = p.x - right.x * halfW;
      const lz = p.z - right.z * halfW;
      const rx = p.x + right.x * halfW;
      const rz = p.z + right.z * halfW;
      verts.push(lx, yLift, lz, rx, yLift, rz);
      uvs.push(0, u * 45, 1, u * 45);

      // Solid stone/concrete embankment skirt down into the slope so road never looks paper-thin or floating!
      skirtVerts.push(
        lx, yLift, lz, lx - right.x * 0.65, yLift - 2.4, lz - right.z * 0.65,
        rx, yLift, rz, rx + right.x * 0.65, yLift - 2.4, rz + right.z * 0.65
      );

      if (i < samplesCount) {
        const idx = i * 2;
        indices.push(idx, idx + 1, idx + 2, idx + 1, idx + 3, idx + 2);
        const sIdx = i * 4;
        skirtIndices.push(
          sIdx, sIdx + 1, sIdx + 4, sIdx + 1, sIdx + 5, sIdx + 4,
          sIdx + 2, sIdx + 6, sIdx + 3, sIdx + 3, sIdx + 6, sIdx + 7
        );
      }

      // Dashed yellow centerline (stop cleanly before summit plazas)
      const inPlaza = Math.hypot(p.x + 32, p.z + 546) < 20.5 || Math.hypot(p.x + 492, p.z + 108) < 18.8;
      if (!inPlaza && i % 3 === 1 && i < samplesCount - 1) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 2.2), matRoadYellow);
        dash.position.set(p.x, yLift + 0.03, p.z);
        dash.rotation.y = Math.atan2(tan.x, tan.z);
        worldGroup.add(dash);
      }

      // Collect exact guardrail post coordinates along both sides (skipping plaza openings so rails never cut across plazas!)
      if (i % 2 === 0 && i > 1 && i < samplesCount - 1 && !inPlaza) {
        leftRailPts.push(new THREE.Vector3(p.x - right.x * (halfW + 0.32), yLift, p.z - right.z * (halfW + 0.32)));
        rightRailPts.push(new THREE.Vector3(p.x + right.x * (halfW + 0.32), yLift, p.z + right.z * (halfW + 0.32)));
      }
    }

    // Build exact point-to-point connected steel guardrail posts & continuous beams (100% straight, zero gaps or crooked segments!)
    for (const sidePts of [leftRailPts, rightRailPts]) {
      for (let k = 0; k < sidePts.length; k++) {
        const pt = sidePts[k];
        railDummy.position.set(pt.x, pt.y + 0.45, pt.z);
        railDummy.rotation.set(0, 0, 0);
        railDummy.scale.set(1, 1, 1);
        railDummy.updateMatrix();
        guardPostMats.push(railDummy.matrix.clone());

        if (k < sidePts.length - 1) {
          const p0 = sidePts[k];
          const p1 = sidePts[k + 1];
          _railDir.subVectors(p1, p0);
          const segLen = _railDir.length();
          if (segLen > 0.1 && segLen < 12.0) {
            _railMid.addVectors(p0, p1).multiplyScalar(0.5);
            _railMid.y += 0.72;
            _railQuat.setFromUnitVectors(_railUp, _railDir.normalize());
            _railScale.set(1, segLen + 0.08, 1);
            _railMat4.compose(_railMid, _railQuat, _railScale);
            guardBarMats.push(_railMat4.clone());
          }
        }
      }
    }

    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    rGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    rGeo.setIndex(indices);
    rGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(rGeo, matAsphalt);
    roadMesh.receiveShadow = true;
    worldGroup.add(roadMesh);

    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtVerts, 3));
    sGeo.setIndex(skirtIndices);
    sGeo.computeVertexNormals();
    const skirtMesh = new THREE.Mesh(sGeo, matPromSeawall);
    skirtMesh.receiveShadow = true;
    worldGroup.add(skirtMesh);
  }

  buildMountainRoadRibbon(bearRoadCurve, 140, 5.4);
  buildMountainRoadRibbon(palisadesRoadCurve, 90, 5.2);

  if (guardPostMats.length > 0) {
    const postInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), matGuardrail, guardPostMats.length);
    const barInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 1.0, 0.22), matGuardrail, guardBarMats.length);
    for (let i = 0; i < guardPostMats.length; i++) postInst.setMatrixAt(i, guardPostMats[i]);
    for (let i = 0; i < guardBarMats.length; i++) barInst.setMatrixAt(i, guardBarMats[i]);
    postInst.instanceMatrix.needsUpdate = true;
    barInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(postInst, barInst);
  }

  // --- Bear Mountain Summit Scenic Overlook Plaza & BTS Tower at (-32, 34, -546) ---
  const summitGroup = new THREE.Group();
  summitGroup.position.set(-32, 34.08, -546);
  worldGroup.add(summitGroup);

  const summitPad = new THREE.Mesh(new THREE.CylinderGeometry(20.8, 22.8, 4.6, 28), matPromenadeStone);
  summitPad.position.y = -2.2;
  summitPad.receiveShadow = true;
  summitGroup.add(summitPad);

  // Panoramic Stone & Wood Overlook Railing strictly along the South-East cliff edge (completely clear of SW driveway!)
  for (let a = -0.35; a <= 1.38; a += 0.22) {
    const rx = Math.cos(a) * 19.6;
    const rz = Math.sin(a) * 19.6;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), matPromSeawall);
    post.position.set(rx, 0.62, rz);
    summitGroup.add(post);
  }
  const overlookArc = new THREE.Mesh(new THREE.TorusGeometry(19.6, 0.14, 6, 26, 1.75), matRailCap);
  overlookArc.rotation.x = Math.PI / 2;
  overlookArc.rotation.z = -0.35;
  overlookArc.position.y = 1.18;
  summitGroup.add(overlookArc);

  // Scenic Brass Binoculars pointing toward Manhattan Skyline
  for (const bx of [2, 7, 12]) {
    const bStand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 1.25, 8), matGuardrail);
    bStand.position.set(bx, 0.68, 15.8 - bx * 0.25);
    const bLens = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.42), matChevron);
    bLens.position.set(bx, 1.38, 15.85 - bx * 0.25);
    summitGroup.add(bStand, bLens);
  }

  // --- Authentic 4-Legged Steel Lattice BTS Cellular & 5G Microwave Tower Builder ---
  const summitBeaconMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff1111,
    emissiveIntensity: 1.2,
  });
  const matBtsSteel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.34, metalness: 0.76 });
  const matBtsRedWhite = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
  const matBtsPanel = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.12 });
  const matBtsRru = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.6 });
  const matBtsFence = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.72 });
  const matBtsGen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.48, metalness: 0.25 });

  // Procedural Galvanized Chain-Link Wire Mesh Texture for Full Realistic BTS Security Fence!
  const chainCanvas = document.createElement('canvas');
  chainCanvas.width = 64; chainCanvas.height = 64;
  const cCtx = chainCanvas.getContext('2d');
  cCtx.clearRect(0, 0, 64, 64);
  cCtx.strokeStyle = 'rgba(203, 213, 225, 0.88)';
  cCtx.lineWidth = 3;
  for (let i = -64; i <= 128; i += 16) {
    cCtx.beginPath(); cCtx.moveTo(i, 0); cCtx.lineTo(i + 64, 64); cCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(i + 64, 0); cCtx.lineTo(i, 64); cCtx.stroke();
  }
  const chainTex = new THREE.CanvasTexture(chainCanvas);
  chainTex.wrapS = chainTex.wrapT = THREE.RepeatWrapping;
  chainTex.repeat.set(8, 2);
  const matChainLink = new THREE.MeshStandardMaterial({
    map: chainTex,
    transparent: true,
    alphaTest: 0.15,
    side: THREE.DoubleSide,
    roughness: 0.4,
    metalness: 0.75,
  });

  function addSteelStrut(parent, p1, p2, radius, mat) {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.01) return;
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
    mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    mesh.castShadow = true;
    parent.add(mesh);
  }

  function buildRealisticBtsTower(parent, ox, oz) {
    const bts = new THREE.Group();
    bts.position.set(ox, 0, oz);
    parent.add(bts);

    // Deep Concrete Foundation Pad (extends below plaza so zero floating/terrain bleed!) & Complete 4-Side Perimeter Fence
    const pad = new THREE.Mesh(new THREE.BoxGeometry(11.6, 1.4, 9.6), matPromenadeStone);
    pad.position.set(0, -0.34, 0);
    pad.receiveShadow = true;
    bts.add(pad);

    // Full Galvanized Chain-Link Security Fence on ALL 4 Sides (Posts + 3 Rails + Wire Mesh Panels + Security Gate!)
    for (let fx = -5.6; fx <= 5.61; fx += 1.86) {
      for (const fz of [-4.6, 4.6]) {
        if (fz > 0 && Math.abs(fx) < 1.35) continue; // Center entry gate opening
        const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.35, 6), matBtsFence);
        fp.position.set(fx, 1.32, fz);
        bts.add(fp);
      }
    }
    for (let fz = -4.6; fz <= 4.61; fz += 1.84) {
      for (const fx of [-5.6, 5.6]) {
        const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 2.35, 6), matBtsFence);
        fp.position.set(fx, 1.32, fz);
        bts.add(fp);
      }
    }
    // 3 Horizontal Steel Rails (Bottom, Mid, Top) on all 4 sides
    for (const fy of [0.45, 1.35, 2.32]) {
      const fenceBack = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.09, 0.08), matBtsFence);
      fenceBack.position.set(0, fy, -4.6);
      const fenceSideL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 9.2), matBtsFence);
      fenceSideL.position.set(-5.6, fy, 0);
      const fenceSideR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 9.2), matBtsFence);
      fenceSideR.position.set(5.6, fy, 0);
      const fenceFrontL = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.09, 0.08), matBtsFence);
      fenceFrontL.position.set(-3.55, fy, 4.6);
      const fenceFrontR = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.09, 0.08), matBtsFence);
      fenceFrontR.position.set(3.55, fy, 4.6);
      bts.add(fenceBack, fenceSideL, fenceSideR, fenceFrontL, fenceFrontR);
    }
    // Full Chain-Link Wire Mesh Panels wrapping all 4 sides cleanly!
    const meshBack = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.1), matChainLink);
    meshBack.position.set(0, 1.32, -4.6);
    const meshSideL = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.1), matChainLink);
    meshSideL.rotation.y = Math.PI / 2;
    meshSideL.position.set(-5.6, 1.32, 0);
    const meshSideR = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.1), matChainLink);
    meshSideR.rotation.y = Math.PI / 2;
    meshSideR.position.set(5.6, 1.32, 0);
    const meshFrontL = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.1), matChainLink);
    meshFrontL.position.set(-3.55, 1.32, 4.6);
    const meshFrontR = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 2.1), matChainLink);
    meshFrontR.position.set(3.55, 1.32, 4.6);
    // Security Gate Frame Pillars + Slightly Open Swing Gate Leaf
    const gatePostL = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 8), matBtsSteel);
    gatePostL.position.set(-1.5, 1.4, 4.6);
    const gatePostR = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 8), matBtsSteel);
    gatePostR.position.set(1.5, 1.4, 4.6);
    const gateHeader = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 0.14), matBtsSteel);
    gateHeader.position.set(0, 2.55, 4.6);
    bts.add(meshBack, meshSideL, meshSideR, meshFrontL, meshFrontR, gatePostL, gatePostR, gateHeader);

    // BTS Equipment Shelter + Dual AC Outdoor Units + Backup Diesel Generator
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.8, 3.6), matPromSeawall);
    shelter.position.set(-2.9, 1.75, -1.6);
    shelter.castShadow = true;
    shelter.receiveShadow = true;
    bts.add(shelter);
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(4.65, 0.22, 3.85), matBtsRru);
    shelterRoof.position.set(-2.9, 3.22, -1.6);
    bts.add(shelterRoof);
    const shelterDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.1, 0.08), matBtsSteel);
    shelterDoor.position.set(-2.9, 1.42, 0.22);
    const shelterStatus = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.08), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
    shelterStatus.position.set(-2.9, 2.72, 0.22);
    bts.add(shelterDoor, shelterStatus);
    for (const acz of [-2.4, -0.8]) {
      const ac = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.95, 0.9), matBtsPanel);
      ac.position.set(-5.35, 1.15, acz);
      bts.add(ac);
    }
    const gen = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.45, 1.3), matBtsGen);
    gen.position.set(-3.2, 1.08, 2.5);
    gen.castShadow = true;
    bts.add(gen);

    // 4-Legged Tapered Steel Lattice Tower (26m tall, 7 X-braced tiers, Aviation Red/White alternating paint!)
    const tx = 2.6;
    const tz = -0.6;
    const towerH = 26.0;
    const tiers = 7;
    const baseHalf = 2.15;
    const topHalf = 0.62;
    const tierCorners = [];

    for (let t = 0; t <= tiers; t++) {
      const frac = t / tiers;
      const y = 0.36 + frac * towerH;
      const hw = baseHalf + (topHalf - baseHalf) * frac;
      tierCorners.push([
        new THREE.Vector3(tx - hw, y, tz - hw),
        new THREE.Vector3(tx + hw, y, tz - hw),
        new THREE.Vector3(tx + hw, y, tz + hw),
        new THREE.Vector3(tx - hw, y, tz + hw),
      ]);
    }

    for (let t = 0; t < tiers; t++) {
      const matTier = (t % 2 === 1 && t >= 3) ? matBtsRedWhite : matBtsSteel;
      const c0 = tierCorners[t];
      const c1 = tierCorners[t + 1];
      for (let side = 0; side < 4; side++) {
        const next = (side + 1) % 4;
        // Corner leg
        addSteelStrut(bts, c0[side], c1[side], 0.11 - t * 0.007, matTier);
        // Horizontal brace
        addSteelStrut(bts, c1[side], c1[next], 0.055, matTier);
        // X-bracing diagonals
        addSteelStrut(bts, c0[side], c1[next], 0.045, matTier);
        addSteelStrut(bts, c0[next], c1[side], 0.045, matTier);
      }
    }

    // Vertical Climbing Ladder & Black RF Feeder Cable Bundle up the center
    const feederBundle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, towerH, 6), matBtsRru);
    feederBundle.position.set(tx - 0.35, 0.36 + towerH * 0.5, tz);
    bts.add(feederBundle);
    // Horizontal Cable Ice-Bridge from Shelter to Tower Base
    const cableBridge = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.22, 0.65), matBtsRru);
    cableBridge.position.set(0.4, 2.45, -1.0);
    bts.add(cableBridge);

    // Upper Maintenance Catwalk Platform & Handrail at y = 21.5m
    const platY = 21.6;
    const platDeck = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.18, 8), matBtsSteel);
    platDeck.position.set(tx, platY, tz);
    const platRail = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.06, 6, 16), matBtsSteel);
    platRail.rotation.x = Math.PI / 2;
    platRail.position.set(tx, platY + 1.05, tz);
    bts.add(platDeck, platRail);

    // 3-Sector 5G / LTE Panel Antennas (6 white radome panels + RRU units at 120 deg azimuths!)
    for (let s = 0; s < 3; s++) {
      const ang = (s * Math.PI * 2) / 3 + 0.3;
      const dirX = Math.sin(ang);
      const dirZ = Math.cos(ang);
      const boom = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 2.2), matBtsSteel);
      boom.position.set(tx + dirX * 1.15, platY + 2.2, tz + dirZ * 1.15);
      boom.rotation.y = ang;
      bts.add(boom);

      for (const offset of [-0.52, 0.52]) {
        const px = tx + dirX * 2.15 + Math.cos(ang) * offset;
        const pz = tz + dirZ * 2.15 - Math.sin(ang) * offset;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 2.35, 0.18), matBtsPanel);
        panel.position.set(px, platY + 2.35, pz);
        panel.rotation.y = ang;
        panel.castShadow = true;
        const rru = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.65, 0.22), matBtsRru);
        rru.position.set(px - dirX * 0.22, platY + 2.15, pz - dirZ * 0.22);
        rru.rotation.y = ang;
        bts.add(panel, rru);
      }
    }

    // 2 Large Parabolic Microwave Backhaul Drums
    for (const [my, mang] of [[17.8, 0.2], [19.4, 2.2]]) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.58, 16), matBtsPanel);
      drum.rotation.x = Math.PI / 2;
      drum.rotation.z = mang;
      drum.position.set(tx + Math.sin(mang) * 1.65, my, tz + Math.cos(mang) * 1.65);
      drum.castShadow = true;
      bts.add(drum);
    }

    // Lightning Arrester Rod + Twin Flashing Red Aviation Obstruction Beacons
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 3.6, 6), matBtsSteel);
    rod.position.set(tx, towerH + 2.15, tz);
    bts.add(rod);
    for (const bx of [-0.45, 0.45]) {
      const bcn = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), summitBeaconMat);
      bcn.position.set(tx + bx, towerH + 0.65, tz);
      bts.add(bcn);
    }
  }

  // Place Authentic BTS Cellular/Microwave Tower on Bear Mountain Summit!
  buildRealisticBtsTower(summitGroup, 0, -7.2);

  // Palisades Summit Scenic Overlook Plaza & BTS Tower at (-492, 28, -108) with deep stone retaining foundation!
  const paliSummitGroup = new THREE.Group();
  paliSummitGroup.position.set(-492, 28.08, -108);
  worldGroup.add(paliSummitGroup);
  const paliDeck = new THREE.Mesh(new THREE.CylinderGeometry(19.0, 21.2, 4.8, 28), matPromenadeStone);
  paliDeck.position.y = -2.3;
  paliDeck.receiveShadow = true;
  paliSummitGroup.add(paliDeck);
  buildRealisticBtsTower(paliSummitGroup, -2.0, -3.5);

  // Solid normal AABB colliders around Bear Mountain & Palisades BTS fenced compounds (normal stop, zero bounce!)
  colliders.push(
    { minX: -32 - 5.9, maxX: -32 + 5.9, minZ: -546 - 7.2 - 4.9, maxZ: -546 - 7.2 + 4.9 },
    { minX: -492 - 2.0 - 5.9, maxX: -492 - 2.0 + 5.9, minZ: -108 - 3.5 - 4.9, maxZ: -108 - 3.5 + 4.9 }
  );

  // Interactive Mountain BTS Microwave Calibration Stations ([E] triggers Full-Screen 3D Antenna Pointing!)
  const mountainBtsStations = [
    { id: 'bts_bear', name: 'Menara BTS Bear Mountain', pos: new THREE.Vector3(-32, 34.2, -546.5), calibrated: false, ringMat: null },
    { id: 'bts_palisades', name: 'Menara BTS Palisades Summit', pos: new THREE.Vector3(-494, 28.2, -104.5), calibrated: false, ringMat: null },
  ];
  for (const st of mountainBtsStations) {
    const rMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.05, 24), rMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(st.pos.x, st.pos.y + 0.08, st.pos.z);
    worldGroup.add(ring);
    st.ringMat = rMat;
  }

  // --- Realistic Multi-Layered 3D Cliff Waterfall & Crystal Alpine Lake at (62, -405) ---
  const alpineLake = new THREE.Mesh(
    new THREE.CircleGeometry(30, 36),
    new THREE.MeshStandardMaterial({
      color: 0x168aad,
      roughness: 0.12,
      metalness: 0.28,
      transparent: true,
      opacity: 0.9,
    })
  );
  alpineLake.rotation.x = -Math.PI / 2;
  alpineLake.position.set(62, 1.85, -405);
  worldGroup.add(alpineLake);

  const waterfallUniforms = { uTime: { value: 0 } };
  const matWaterfall = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: waterfallUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        float t = uTime;
        float s1 = sin(vUv.x * 32.0 + sin(vUv.y * 10.0 - t * 5.2)) * 0.5 + 0.5;
        float s2 = sin(vUv.y * 28.0 + t * 10.5 + vUv.x * 14.0) * 0.5 + 0.5;
        float s3 = sin(vUv.x * 58.0 - vUv.y * 18.0 - t * 13.0) * 0.5 + 0.5;
        float foam = smoothstep(0.28, 0.92, s1 * 0.45 + s2 * 0.35 + s3 * 0.25);
        float edgeFade = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x);
        float topCrest = smoothstep(0.86, 1.0, vUv.y) * 0.65;
        float bottomSplash = smoothstep(0.26, 0.0, vUv.y);
        vec3 deepWater = vec3(0.24, 0.66, 0.86);
        vec3 whiteFoam = vec3(0.96, 0.99, 1.0);
        vec3 col = mix(deepWater, whiteFoam, clamp(foam * 0.78 + topCrest + bottomSplash * 0.92, 0.0, 1.0));
        float alpha = (0.64 + foam * 0.30 + bottomSplash * 0.22) * edgeFade;
        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.95));
      }
    `,
  });

  // Sculpted Stepped Dark Wet-Granite Cliff Alcove embedding the waterfall seamlessly into the mountain!
  const wfGroup = new THREE.Group();
  wfGroup.position.set(80, 1.85, -428);
  wfGroup.rotation.y = -0.58;
  worldGroup.add(wfGroup);

  const wfWetRockMat = new THREE.MeshStandardMaterial({ color: 0x3f4750, roughness: 0.62, metalness: 0.08, flatShading: true });
  const wfMossRockMat = new THREE.MeshStandardMaterial({ color: 0x4b5c4a, roughness: 0.88, flatShading: true });

  // Stepped cliff wall + left/right rock buttresses + upper ledge
  const wfBackWall = new THREE.Mesh(new THREE.BoxGeometry(22, 24, 10), wfWetRockMat);
  wfBackWall.position.set(0, 10.5, -5.5);
  wfBackWall.receiveShadow = true;
  wfGroup.add(wfBackWall);

  for (const [rx, ry, rz, sx, sy, sz, mossy] of [
    [-9.5, 11, -1.2, 6.2, 12.5, 5.5, true],
    [9.5, 11.5, -1.2, 6.5, 13.0, 5.5, true],
    [-6.2, 3.2, 2.2, 4.2, 3.8, 4.2, false],
    [6.5, 3.0, 2.4, 4.5, 3.6, 4.0, false],
    [0, 20.5, -3.5, 11.5, 2.6, 5.5, true],
    [-3.5, 11.5, -0.4, 3.5, 2.2, 2.5, false],
    [3.8, 7.5, 0.4, 3.2, 2.0, 2.4, false],
  ]) {
    const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(1.0, 1), mossy ? wfMossRockMat : wfWetRockMat);
    crag.position.set(rx, ry, rz);
    crag.scale.set(sx, sy, sz);
    crag.castShadow = true;
    crag.receiveShadow = true;
    wfGroup.add(crag);
  }

  // Upper cliff-top stream feeding the waterfall
  const topStream = new THREE.Mesh(
    new THREE.PlaneGeometry(9.2, 7.5),
    new THREE.MeshStandardMaterial({ color: 0x2299c2, roughness: 0.15, metalness: 0.25 })
  );
  topStream.rotation.x = -Math.PI / 2;
  topStream.position.set(0, 21.95, -4.5);
  wfGroup.add(topStream);

  // Curved 3D Parabolic Water Ribbon Builder (arcs naturally off the cliff lip & plunges into the lake!)
  function createCurvedWaterfallRibbon(width, topY, arcOutZ, xOff, zOff) {
    const segW = 8;
    const segH = 22;
    const geo = new THREE.PlaneGeometry(width, topY, segW, segH);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const ly = pos.getY(i);
      // t = 0 at top lip, t = 1 at plunge pool surface
      const t = 0.5 - ly / topY;
      const y = (1.0 - t) * topY;
      // Smooth parabolic arc forward from cliff lip
      const z = Math.sin(t * Math.PI * 0.55) * arcOutZ + Math.cos(lx * 0.7) * 0.25;
      pos.setXYZ(i, lx + xOff, y, z + zOff);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, matWaterfall);
    return m;
  }
  // 3 Layered Cascading Streams (Wide Center Curtain + Left & Right Split Falls)
  wfGroup.add(
    createCurvedWaterfallRibbon(7.8, 22.0, 4.6, 0.0, -0.5),
    createCurvedWaterfallRibbon(3.6, 21.4, 5.2, -3.6, -0.2),
    createCurvedWaterfallRibbon(3.4, 21.2, 5.0, 3.8, -0.3)
  );

  // Animated Plunge-Pool Foam Ring & Rising Mist Puffs
  const wfFoamRing = new THREE.Mesh(
    new THREE.RingGeometry(2.5, 7.2, 24),
    new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false })
  );
  wfFoamRing.rotation.x = -Math.PI / 2;
  wfFoamRing.position.set(0, 0.12, 4.4);
  wfGroup.add(wfFoamRing);

  const wfMistPuffs = [];
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xe6f4ff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  for (let m = 0; m < 8; m++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(2.1 + (m % 3) * 0.85, 8, 8), mistMat);
    puff.scale.set(1.45, 0.75, 1.45);
    const baseX = (m - 3.5) * 1.65;
    const baseZ = 4.2 + (m % 2) * 1.4;
    puff.position.set(baseX, 0.9, baseZ);
    wfGroup.add(puff);
    wfMistPuffs.push({ mesh: puff, baseX, baseZ, phase: m * 0.85 });
  }

  // --- Instanced Realistic Mountain Flora & Geology + Solid Anti-Pass-Through Mountain Colliders ---
  const mountainColliders = [];
  const pineTrunkMats = [];
  const pineTier1Mats = [];
  const pineTier2Mats = [];
  const pineTier3Mats = [];
  const mapleTrunkMats = [];
  const mapleCrownMats = [];
  const mapleColors = [];
  const boulderMats = [];
  const shrubMats = [];
  const natDummy = new THREE.Object3D();

  function isClearForNature(x, z) {
    if (Math.hypot(x + 32, z + 546) < 25) return false;   // Bear Mountain Summit Plaza
    if (Math.hypot(x - 62, z + 405) < 32) return false;   // Alpine Lake
    if (Math.hypot(x + 492, z + 108) < 22) return false;  // Palisades Summit Overlook & BTS Plaza
    if (z <= -355 && closestRoadSample(BEAR_ROAD_SAMPLES, x, z).dist < 10.5) return false;
    if (x <= -365 && closestRoadSample(PALISADES_ROAD_SAMPLES, x, z).dist < 9.5) return false;
    return true;
  }

  function scatterNatureZone(minX, maxX, minZ, maxZ, pineCount, mapleCount, boulderCount, shrubCount, seedOff) {
    for (let i = 0; i < pineCount; i++) {
      const rx = minX + mHash(i + seedOff, 11.3) * (maxX - minX);
      const rz = minZ + mHash(i + seedOff, 29.7) * (maxZ - minZ);
      const ry = getMountainHeight(rx, rz);
      if (ry < 1.8 || ry > 43 || !isClearForNature(rx, rz)) continue;
      const sc = 0.78 + mHash(i + seedOff, 53.1) * 0.72;
      const rotY = mHash(i + seedOff, 71.9) * Math.PI * 2;

      natDummy.position.set(rx, ry + 1.4 * sc, rz);
      natDummy.rotation.set(0, rotY, 0);
      natDummy.scale.set(sc, sc, sc);
      natDummy.updateMatrix();
      pineTrunkMats.push(natDummy.matrix.clone());

      natDummy.position.set(rx, ry + 3.5 * sc, rz);
      natDummy.scale.set(sc, sc, sc);
      natDummy.updateMatrix();
      pineTier1Mats.push(natDummy.matrix.clone());

      natDummy.position.set(rx, ry + 5.7 * sc, rz);
      natDummy.scale.set(sc * 0.8, sc * 0.85, sc * 0.8);
      natDummy.updateMatrix();
      pineTier2Mats.push(natDummy.matrix.clone());

      natDummy.position.set(rx, ry + 7.6 * sc, rz);
      natDummy.scale.set(sc * 0.56, sc * 0.72, sc * 0.56);
      natDummy.updateMatrix();
      pineTier3Mats.push(natDummy.matrix.clone());
      mountainColliders.push({ x: rx, z: rz, r: 0.68 * sc });
    }

    const maplePalette = [0x2f7a32, 0x458b34, 0xc27822, 0xb85220, 0xd49b27];
    for (let i = 0; i < mapleCount; i++) {
      const rx = minX + mHash(i + seedOff + 500, 17.1) * (maxX - minX);
      const rz = minZ + mHash(i + seedOff + 500, 41.3) * (maxZ - minZ);
      const ry = getMountainHeight(rx, rz);
      if (ry < 1.2 || ry > 24 || !isClearForNature(rx, rz)) continue;
      const sc = 0.8 + mHash(i + seedOff + 500, 61.7) * 0.65;
      natDummy.position.set(rx, ry + 1.5 * sc, rz);
      natDummy.rotation.set(0, mHash(i, 83.2) * Math.PI * 2, 0);
      natDummy.scale.set(sc, sc, sc);
      natDummy.updateMatrix();
      mapleTrunkMats.push(natDummy.matrix.clone());

      natDummy.position.set(rx, ry + 4.3 * sc, rz);
      natDummy.scale.set(sc * 1.15, sc * 0.95, sc * 1.15);
      natDummy.updateMatrix();
      mapleCrownMats.push(natDummy.matrix.clone());
      mapleColors.push(new THREE.Color(maplePalette[i % maplePalette.length]));
      mountainColliders.push({ x: rx, z: rz, r: 0.6 * sc });
    }

    for (let i = 0; i < boulderCount; i++) {
      const rx = minX + mHash(i + seedOff + 1000, 23.9) * (maxX - minX);
      const rz = minZ + mHash(i + seedOff + 1000, 67.3) * (maxZ - minZ);
      const ry = getMountainHeight(rx, rz);
      if (ry < 0.8 || !isClearForNature(rx, rz)) continue;
      const sx = 1.2 + mHash(i + seedOff, 91.1) * 3.1;
      const sy = 0.8 + mHash(i + seedOff, 97.7) * 2.2;
      const sz = 1.2 + mHash(i + seedOff, 103.3) * 3.1;
      natDummy.position.set(rx, ry + sy * 0.3, rz);
      natDummy.rotation.set(mHash(i, 3.1) * 3, mHash(i, 7.3) * 6, mHash(i, 13.7) * 3);
      natDummy.scale.set(sx, sy, sz);
      natDummy.updateMatrix();
      boulderMats.push(natDummy.matrix.clone());
      mountainColliders.push({ x: rx, z: rz, r: Math.max(sx, sz) * 0.78 });
    }

    for (let i = 0; i < shrubCount; i++) {
      const rx = minX + mHash(i + seedOff + 1500, 31.1) * (maxX - minX);
      const rz = minZ + mHash(i + seedOff + 1500, 59.9) * (maxZ - minZ);
      const ry = getMountainHeight(rx, rz);
      if (ry < 1.2 || ry > 32 || !isClearForNature(rx, rz)) continue;
      const sc = 0.7 + mHash(i + seedOff, 47.3) * 0.9;
      natDummy.position.set(rx, ry + 0.45 * sc, rz);
      natDummy.rotation.set(0, mHash(i, 19.3) * Math.PI * 2, 0);
      natDummy.scale.set(sc * 1.3, sc * 0.75, sc * 1.3);
      natDummy.updateMatrix();
      shrubMats.push(natDummy.matrix.clone());
    }
  }

  scatterNatureZone(-152, 112, -598, -365, 290, 85, 115, 160, 10);
  scatterNatureZone(-575, -378, -345, 185, 220, 65, 110, 120, 400);

  const matPineBark = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const matPineFoliage = new THREE.MeshStandardMaterial({ color: 0x1e4d2b, roughness: 0.84 });
  const matMapleFoliage = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
  const matGraniteRock = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9, flatShading: true });
  const matForestShrub = new THREE.MeshStandardMaterial({ color: 0x2f6b36, roughness: 0.88 });

  if (pineTrunkMats.length > 0) {
    const pTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.46, 3.0, 6), matPineBark, pineTrunkMats.length);
    const pCone = new THREE.ConeGeometry(2.35, 3.8, 7);
    const pT1 = new THREE.InstancedMesh(pCone, matPineFoliage, pineTier1Mats.length);
    const pT2 = new THREE.InstancedMesh(pCone, matPineFoliage, pineTier2Mats.length);
    const pT3 = new THREE.InstancedMesh(pCone, matPineFoliage, pineTier3Mats.length);
    pT1.castShadow = true; pT2.castShadow = true; pT3.castShadow = true;
    for (let i = 0; i < pineTrunkMats.length; i++) {
      pTrunk.setMatrixAt(i, pineTrunkMats[i]);
      pT1.setMatrixAt(i, pineTier1Mats[i]);
      pT2.setMatrixAt(i, pineTier2Mats[i]);
      pT3.setMatrixAt(i, pineTier3Mats[i]);
    }
    pTrunk.instanceMatrix.needsUpdate = true;
    pT1.instanceMatrix.needsUpdate = true;
    pT2.instanceMatrix.needsUpdate = true;
    pT3.instanceMatrix.needsUpdate = true;
    worldGroup.add(pTrunk, pT1, pT2, pT3);
  }

  if (mapleTrunkMats.length > 0) {
    const mTrunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.38, 3.2, 6), matPineBark, mapleTrunkMats.length);
    const mCrown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.2, 1), matMapleFoliage, mapleCrownMats.length);
    mCrown.castShadow = true;
    for (let i = 0; i < mapleTrunkMats.length; i++) {
      mTrunk.setMatrixAt(i, mapleTrunkMats[i]);
      mCrown.setMatrixAt(i, mapleCrownMats[i]);
      mCrown.setColorAt(i, mapleColors[i]);
    }
    mTrunk.instanceMatrix.needsUpdate = true;
    mCrown.instanceMatrix.needsUpdate = true;
    if (mCrown.instanceColor) mCrown.instanceColor.needsUpdate = true;
    worldGroup.add(mTrunk, mCrown);
  }

  if (boulderMats.length > 0) {
    const rockGeo = new THREE.DodecahedronGeometry(1.0, 1);
    const rPos = rockGeo.attributes.position;
    for (let i = 0; i < rPos.count; i++) {
      const vx = rPos.getX(i), vy = rPos.getY(i), vz = rPos.getZ(i);
      const jitter = 0.82 + mHash(Math.round(vx * 10 + vy * 7), Math.round(vz * 13)) * 0.36;
      rPos.setXYZ(i, vx * jitter, vy * jitter, vz * jitter);
    }
    rockGeo.computeVertexNormals();
    const bInst = new THREE.InstancedMesh(rockGeo, matGraniteRock, boulderMats.length);
    bInst.castShadow = true; bInst.receiveShadow = true;
    for (let i = 0; i < boulderMats.length; i++) bInst.setMatrixAt(i, boulderMats[i]);
    bInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(bInst);
  }

  if (shrubMats.length > 0) {
    const sInst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.9, 0), matForestShrub, shrubMats.length);
    for (let i = 0; i < shrubMats.length; i++) sInst.setMatrixAt(i, shrubMats[i]);
    sInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(sInst);
  }

  // --- 14 Animated Soaring Eagles & Seagulls circling Bear Mountain, Palisades & NY Harbor ---
  const soaringBirds = [];
  const matEagle = new THREE.MeshStandardMaterial({ color: 0x3b2f2f, roughness: 0.8 });
  const matGull = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.7 });
  const birdConfigs = [
    { cx: -32, cz: -520, cy: 54, rx: 48, rz: 36, speed: 0.24, eagle: true },
    { cx: -95, cz: -540, cy: 62, rx: 52, rz: 42, speed: -0.21, eagle: true },
    { cx: 105, cz: -420, cy: 42, rx: 38, rz: 32, speed: 0.27, eagle: true },
    { cx: 40,  cz: -475, cy: 48, rx: 45, rz: 30, speed: -0.22, eagle: true },
    { cx: -460, cz: -120, cy: 46, rx: 42, rz: 55, speed: 0.23, eagle: true },
    { cx: -480, cz: -20,  cy: 52, rx: 36, rz: 48, speed: -0.20, eagle: true },
    { cx: -180, cz: 195,  cy: 28, rx: 44, rz: 34, speed: 0.30, eagle: false },
    { cx: -150, cz: 170,  cy: 24, rx: 36, rz: 28, speed: -0.34, eagle: false },
    { cx: 125,  cz: 70,   cy: 26, rx: 30, rz: 45, speed: 0.32, eagle: false },
    { cx: 125,  cz: -50,  cy: 30, rx: 28, rz: 40, speed: -0.28, eagle: false },
    { cx: -185, cz: -40,  cy: 29, rx: 26, rz: 46, speed: 0.31, eagle: false },
    { cx: -30,  cz: 220,  cy: 25, rx: 52, rz: 32, speed: -0.29, eagle: false },
    { cx: 95,   cz: -395, cy: 26, rx: 24, rz: 22, speed: 0.35, eagle: false },
    { cx: -20,  cz: -370, cy: 32, rx: 38, rz: 28, speed: -0.26, eagle: false },
  ];
  for (let i = 0; i < birdConfigs.length; i++) {
    const bc = birdConfigs[i];
    const bGrp = new THREE.Group();
    const bMat = bc.eagle ? matEagle : matGull;
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), bMat);
    body.rotation.x = Math.PI / 2;
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.34), bMat);
    wingL.position.x = -0.58;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 0.34), bMat);
    wingR.position.x = 0.58;
    bGrp.add(body, wingL, wingR);
    if (bc.eagle) bGrp.scale.setScalar(1.35);
    worldGroup.add(bGrp);
    soaringBirds.push({
      ...bc,
      group: bGrp,
      wingL,
      wingR,
      phase: i * 1.15,
      flapSpeed: bc.eagle ? 3.8 : 5.6,
    });
  }

  // --- 3 Animated NYC Helicopters (Patrol / News / Mountain Tour) with Spinning Rotors & Night Searchlight! ---
  const nycHelicopters = [];
  const matHeliWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.25 });
  const matHeliBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.3 });
  const matHeliRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.32, metalness: 0.25 });
  const matHeliGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.8 });
  const matHeliMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const matHeliBeam = new THREE.MeshBasicMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const heliRoutes = [
    { cx: -25,  cz: -10,  cy: 78, rx: 118, rz: 145, speed: 0.16, mat: matHeliBlue },   // Midtown & Central Park NYPD Patrol
    { cx: -110, cz: 175,  cy: 62, rx: 105, rz: 85,  speed: -0.19, mat: matHeliRed },   // Statue of Liberty & NY Harbor News Chopper
    { cx: -50,  cz: -475, cy: 84, rx: 135, rz: 95,  speed: 0.15, mat: matHeliWhite },  // Bear Mountain & Palisades Aerial Patrol
  ];
  for (let i = 0; i < heliRoutes.length; i++) {
    const hr = heliRoutes[i];
    const hGrp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.45, 4.4), hr.mat);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.1, 1.3), matHeliGlass);
    nose.position.set(0, 0.05, 2.35);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 4.6), hr.mat);
    tail.position.set(0, 0.22, -4.1);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.75), hr.mat);
    fin.position.set(0, 0.7, -6.2);
    // Twin landing skids
    for (const sx of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 3.8), matHeliMetal);
      skid.position.set(sx, -1.05, 0.2);
      hGrp.add(skid);
    }
    // Spinning main rotor + tail rotor
    const mainRotor = new THREE.Group();
    mainRotor.position.set(0, 1.15, 0.1);
    const bladeA = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.05, 0.26), matHeliMetal);
    const bladeB = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 8.6), matHeliMetal);
    mainRotor.add(bladeA, bladeB);

    const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.45, 0.16), matHeliMetal);
    tailRotor.position.set(0.26, 0.72, -6.2);

    // Navigation beacons (Port Red / Starboard Green)
    const navL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
    navL.position.set(-0.98, 0.2, 0.5);
    const navR = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 6), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
    navR.position.set(0.98, 0.2, 0.5);

    // Volumetric Night Searchlight Cone
    const searchCone = new THREE.Mesh(new THREE.ConeGeometry(7.5, 42, 14, 1, true), matHeliBeam);
    searchCone.position.set(0, -21.0, 7.5);
    searchCone.rotation.x = -0.34;

    hGrp.add(body, nose, tail, fin, mainRotor, tailRotor, navL, navR, searchCone);
    hGrp.scale.setScalar(1.35);
    worldGroup.add(hGrp);
    nycHelicopters.push({ ...hr, group: hGrp, mainRotor, tailRotor, phase: i * 2.1 });
  }

  // Build 3D Bridge Geometry for all 5 bridges (supports both E-W and N-S orientations)
  for (const b of BRIDGES) {
    const rampLen = b.deckStart - b.start;
    const slopeLen = Math.hypot(rampLen, b.deckH);
    const slopeAngle = Math.atan2(b.deckH, rampLen);
    const deckLen = b.deckEnd - b.deckStart;
    const roadW = b.halfW * 2;
    const midAlong = (b.deckStart + b.deckEnd) / 2;
    const isX = b.axis === 'x';
    const bGrp = new THREE.Group();
    if (isX) {
      bGrp.position.set(midAlong, 0, b.cross);
    } else {
      bGrp.position.set(b.cross, 0, midAlong);
      bGrp.rotation.y = -Math.PI / 2;
    }
    worldGroup.add(bGrp);

    const localStart = b.start - midAlong;
    const localDeckStart = b.deckStart - midAlong;
    const localDeckEnd = b.deckEnd - midAlong;
    const localEnd = b.end - midAlong;

    // West/North ramp
    const rampW = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.5, roadW), matAsphalt);
    rampW.position.set((localStart + localDeckStart) / 2, b.deckH / 2 - 0.22, 0);
    rampW.rotation.z = slopeAngle;
    rampW.receiveShadow = true;
    bGrp.add(rampW);

    // Center deck
    const deck = new THREE.Mesh(new THREE.BoxGeometry(deckLen, 0.6, roadW), matAsphalt);
    deck.position.set(0, b.deckH - 0.28, 0);
    deck.receiveShadow = true;
    bGrp.add(deck);

    // East/South ramp
    const rampE = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.5, roadW), matAsphalt);
    rampE.position.set((localDeckEnd + localEnd) / 2, b.deckH / 2 - 0.22, 0);
    rampE.rotation.z = -slopeAngle;
    rampE.receiveShadow = true;
    bGrp.add(rampE);

    // Center yellow stripe
    const bLine = new THREE.Mesh(new THREE.BoxGeometry(deckLen - 2, 0.06, 0.35), matYellowLine);
    bLine.position.set(0, b.deckH + 0.04, 0);
    bGrp.add(bLine);

    // Guardrail walls + world-space colliders
    const railMat = b.style === 'stone' ? matStoneBridge : matSteelBridge;
    for (const side of [-1, 1]) {
      const rzLocal = side * (b.halfW + 0.35);
      const rMid = new THREE.Mesh(new THREE.BoxGeometry(deckLen, 1.3, 0.6), railMat);
      rMid.position.set(0, b.deckH + 0.55, rzLocal);
      const rW = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 1.2, 0.6), railMat);
      rW.position.set((localStart + localDeckStart) / 2, b.deckH / 2 + 0.5, rzLocal);
      rW.rotation.z = slopeAngle;
      const rE = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 1.2, 0.6), railMat);
      rE.position.set((localDeckEnd + localEnd) / 2, b.deckH / 2 + 0.5, rzLocal);
      rE.rotation.z = -slopeAngle;
      bGrp.add(rMid, rW, rE);

      if (isX) {
        colliders.push({ minX: b.start + 2, maxX: b.end - 2, minZ: b.cross + rzLocal - 0.5, maxZ: b.cross + rzLocal + 0.5 });
      } else {
        colliders.push({ minX: b.cross + rzLocal - 0.5, maxX: b.cross + rzLocal + 0.5, minZ: b.start + 2, maxZ: b.end - 2 });
      }
    }

    // Twin Bridge Towers + 100% connected parabolic main cables & vertical suspenders!
    const towerMat = b.style === 'stone' ? matStoneBridge : matSteelBridge;
    const towerH = b.style === 'stone' ? 28 : 25;
    const towerTopY = towerH - 2.6;
    const tOffset = Math.max(14, deckLen * 0.42);

    // Exact deck/ramp surface height at any local X along the bridge
    function localDeckY(lx) {
      if (lx < localDeckStart) {
        return Math.max(0, ((lx - localStart) / (localDeckStart - localStart)) * b.deckH);
      }
      if (lx > localDeckEnd) {
        return Math.max(0, ((localEnd - lx) / (localEnd - localDeckEnd)) * b.deckH);
      }
      return b.deckH;
    }

    for (const txLocal of [-tOffset, tOffset]) {
      for (const tzSide of [-1, 1]) {
        const legZLocal = tzSide * (b.halfW + 1.2);
        const leg = new THREE.Mesh(new THREE.BoxGeometry(3.6, towerH, 2.4), towerMat);
        leg.position.set(txLocal, towerH / 2 - 2.2, legZLocal);
        leg.castShadow = true;
        bGrp.add(leg);

        if (isX) {
          colliders.push({ minX: midAlong + txLocal - 1.85, maxX: midAlong + txLocal + 1.85, minZ: b.cross + legZLocal - 1.25, maxZ: b.cross + legZLocal + 1.25 });
        } else {
          colliders.push({ minX: b.cross + legZLocal - 1.25, maxX: b.cross + legZLocal + 1.25, minZ: midAlong + txLocal - 1.85, maxZ: midAlong + txLocal + 1.85 });
        }
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 4.2, roadW + 4.8), towerMat);
      lintel.position.set(txLocal, b.deckH + 9.5, 0);
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.6, roadW + 5.2), towerMat);
      topBar.position.set(txLocal, towerTopY, 0);
      bGrp.add(lintel, topBar);
    }

    // Continuous parabolic main suspension cables + vertical suspender cables anchored solidly to the deck!
    for (const side of [-1, 1]) {
      const cz = side * (b.halfW + 0.38);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(localStart + 1.0, localDeckY(localStart + 1.0) + 0.6, cz),
        new THREE.Vector3(-tOffset, towerTopY, cz),
        new THREE.Vector3(0, b.deckH + 3.8, cz),
        new THREE.Vector3(tOffset, towerTopY, cz),
        new THREE.Vector3(localEnd - 1.0, localDeckY(localEnd - 1.0) + 0.6, cz),
      ]);
      const mainCable = new THREE.Mesh(new THREE.TubeGeometry(curve, 36, 0.24, 5, false), matCable);
      bGrp.add(mainCable);

      // Vertical suspender cables sampled directly from the curve down to exact localDeckY(px)
      const suspCount = 16;
      for (let s = 1; s < suspCount; s++) {
        const pt = curve.getPoint(s / suspCount);
        if (Math.abs(pt.x - tOffset) < 2.5 || Math.abs(pt.x + tOffset) < 2.5) continue;
        const deckY = localDeckY(pt.x) + 0.5;
        const hLen = pt.y - deckY;
        if (hLen > 0.6) {
          const vCab = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, hLen, 4), matCable);
          vCab.position.set(pt.x, deckY + hLen / 2, cz);
          bGrp.add(vCab);
        }
      }
    }
  }

  // --- 4. Realistic Sculpted Statue of Liberty Landmark (South-West Harbor) ---
  const libGroup = new THREE.Group();
  libGroup.position.set(-195, -2.0, 185);
  libGroup.rotation.y = 0.55; // Facing Manhattan & NY Harbor

  // Procedural Oxidized Verdigris Copper PBR Material
  const libPatinaCanvas = document.createElement('canvas');
  libPatinaCanvas.width = 128;
  libPatinaCanvas.height = 128;
  const lpCtx = libPatinaCanvas.getContext('2d');
  const lpGrad = lpCtx.createLinearGradient(0, 0, 0, 128);
  lpGrad.addColorStop(0, '#78c7ad');
  lpGrad.addColorStop(0.5, '#59ad94');
  lpGrad.addColorStop(1, '#3d7d6c');
  lpCtx.fillStyle = lpGrad;
  lpCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 420; i++) {
    const px = (i * 47) % 128;
    const py = (i * 83) % 128;
    lpCtx.fillStyle = i % 3 === 0 ? 'rgba(155, 228, 204, 0.28)' : 'rgba(34, 72, 62, 0.25)';
    lpCtx.fillRect(px, py, 3, 10 + (i % 8));
  }
  const libPatinaTex = configureRepeatTex(libPatinaCanvas, 2, 2, true);
  const matLiberty = new THREE.MeshStandardMaterial({
    map: libPatinaTex,
    roughness: 0.48,
    metalness: 0.36,
    envMapIntensity: 0.85,
  });
  const matGranite = new THREE.MeshStandardMaterial({
    color: 0xb8afa3,
    roughness: 0.82,
    metalness: 0.06,
  });
  const matGraniteDark = new THREE.MeshStandardMaterial({
    color: 0x8c857b,
    roughness: 0.88,
    metalness: 0.05,
  });
  const matTorchGold = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffa600,
    emissiveIntensity: 1.65,
    roughness: 0.25,
    metalness: 0.75,
  });
  nightGlowMaterials.push(matTorchGold);

  // 4a. Liberty Island (smooth curved green island + sandy shore skirt)
  const libBeachRing = new THREE.Mesh(new THREE.CylinderGeometry(24, 30, 2.2, 28), matSand);
  libBeachRing.position.y = 0.8;
  libBeachRing.receiveShadow = true;
  libGroup.add(libBeachRing);

  const libGrassIsland = new THREE.Mesh(new THREE.CylinderGeometry(20, 23, 1.8, 28), matGrass);
  libGrassIsland.position.y = 2.0;
  libGrassIsland.receiveShadow = true;
  libGroup.add(libGrassIsland);

  // 4b. Fort Wood (Authentic 11-Pointed Star Base via ExtrudeGeometry with Bevel)
  const starShape = new THREE.Shape();
  const starPoints = 11;
  for (let i = 0; i < starPoints * 2; i++) {
    const r = i % 2 === 0 ? 15.5 : 11.2;
    const a = (i / (starPoints * 2)) * Math.PI * 2;
    const sx = Math.cos(a) * r;
    const sy = Math.sin(a) * r;
    if (i === 0) starShape.moveTo(sx, sy);
    else starShape.lineTo(sx, sy);
  }
  starShape.closePath();
  const fortGeo = new THREE.ExtrudeGeometry(starShape, {
    depth: 3.4,
    bevelEnabled: true,
    bevelThickness: 0.45,
    bevelSize: 0.45,
    bevelSegments: 3,
  });
  fortGeo.rotateX(-Math.PI / 2);
  const fortWood = new THREE.Mesh(fortGeo, matGraniteDark);
  fortWood.position.y = 2.6;
  fortWood.castShadow = true;
  fortWood.receiveShadow = true;
  libGroup.add(fortWood);

  // 4c. Classical Multi-Tiered Pedestal with Colonnade & Observation Balcony
  const pedTier1 = new THREE.Mesh(new THREE.CylinderGeometry(8.6, 9.6, 2.4, 4), matGranite);
  pedTier1.rotation.y = Math.PI / 4;
  pedTier1.position.y = 7.4;
  pedTier1.castShadow = true;
  libGroup.add(pedTier1);

  const pedShaft = new THREE.Mesh(new THREE.BoxGeometry(9.2, 9.2, 9.2), matGranite);
  pedShaft.position.y = 13.0;
  pedShaft.castShadow = true;
  libGroup.add(pedShaft);

  // Upper Colonnade Pillars (3 per side) + Balcony Cornice
  const colGeo = new THREE.CylinderGeometry(0.32, 0.36, 3.0, 10);
  for (let side = 0; side < 4; side++) {
    for (const off of [-2.6, 0, 2.6]) {
      const col = new THREE.Mesh(colGeo, matGraniteDark);
      const ang = (side * Math.PI) / 2;
      col.position.set(
        Math.cos(ang) * 4.75 - Math.sin(ang) * off,
        15.8,
        Math.sin(ang) * 4.75 + Math.cos(ang) * off
      );
      libGroup.add(col);
    }
  }
  const pedCornice = new THREE.Mesh(new THREE.BoxGeometry(10.6, 1.1, 10.6), matGraniteDark);
  pedCornice.position.y = 17.8;
  const pedTopPlinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.5, 7.2), matGranite);
  pedTopPlinth.position.y = 19.0;
  libGroup.add(pedCornice, pedTopPlinth);

  // 4d. Sculpted Draped Robe (LatheGeometry with organic vertical cloth folds)
  const robeProfile = [
    new THREE.Vector2(3.6, 0.0),
    new THREE.Vector2(3.35, 2.0),
    new THREE.Vector2(2.95, 5.0),
    new THREE.Vector2(2.65, 8.0),
    new THREE.Vector2(2.25, 10.8),
    new THREE.Vector2(2.45, 13.0),
    new THREE.Vector2(2.65, 14.8),
    new THREE.Vector2(2.0, 16.0),
    new THREE.Vector2(0.95, 16.7),
  ];
  const robeGeo = new THREE.LatheGeometry(robeProfile, 32);
  const rPos = robeGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const vx = rPos.getX(i);
    const vy = rPos.getY(i);
    const vz = rPos.getZ(i);
    const ang = Math.atan2(vz, vx);
    const rad = Math.hypot(vx, vz);
    if (rad > 0.5) {
      const fold = (Math.sin(ang * 10 + vy * 0.25) * 0.14 + Math.cos(ang * 5 - vy * 0.15) * 0.09) * (1.0 - vy / 22.0);
      const scale = (rad + fold) / rad;
      rPos.setX(i, vx * scale);
      rPos.setZ(i, vz * scale * 0.86); // Natural oval human torso depth
    }
  }
  robeGeo.computeVertexNormals();
  const libRobe = new THREE.Mesh(robeGeo, matLiberty);
  libRobe.position.y = 19.6;
  libRobe.castShadow = true;
  libGroup.add(libRobe);

  // Flowing Toga Sash draped diagonally across chest
  const sashCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.3, 25.0, 1.4),
    new THREE.Vector3(1.1, 29.2, 2.1),
    new THREE.Vector3(-0.9, 32.8, 1.9),
    new THREE.Vector3(-2.3, 35.0, 0.5),
    new THREE.Vector3(-2.1, 33.4, -1.6),
  ]);
  const libSash = new THREE.Mesh(new THREE.TubeGeometry(sashCurve, 24, 0.52, 10, false), matLiberty);
  libGroup.add(libSash);

  // 4e. Head, Classical Hair Bun & Iconic 7-Spike Crown
  const libNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, 1.2, 14), matLiberty);
  libNeck.position.y = 36.6;
  const libHead = new THREE.Mesh(new THREE.SphereGeometry(1.38, 18, 16), matLiberty);
  libHead.scale.set(0.88, 1.12, 0.96);
  libHead.position.set(0, 38.1, 0.15);
  const libHairBun = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 10), matLiberty);
  libHairBun.position.set(0, 37.9, -0.95);
  libGroup.add(libNeck, libHead, libHairBun);

  // Crown Diadem Band + 7 Distinct Spikes
  const crownBand = new THREE.Mesh(new THREE.TorusGeometry(1.32, 0.22, 8, 20, Math.PI * 1.15), matLiberty);
  crownBand.position.set(0, 38.9, 0.25);
  crownBand.rotation.x = Math.PI / 2 - 0.18;
  crownBand.rotation.z = -Math.PI * 0.08;
  libGroup.add(crownBand);

  const spikeGeo = new THREE.ConeGeometry(0.16, 1.85, 6);
  for (let s = 0; s < 7; s++) {
    const t = (s / 6) - 0.5; // -0.5 .. +0.5
    const ang = t * Math.PI * 0.88;
    const spike = new THREE.Mesh(spikeGeo, matLiberty);
    spike.position.set(
      Math.sin(ang) * 1.75,
      39.45 + Math.cos(ang) * 0.48,
      0.35 + Math.cos(ang) * 0.55
    );
    spike.rotation.z = -ang * 0.95;
    spike.rotation.x = 0.22;
    libGroup.add(spike);
  }

  // 4f. Right Arm Raised Holding Golden Flame Torch
  const rightArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.15, 34.8, 0.0),
    new THREE.Vector3(2.85, 38.2, 0.15),
    new THREE.Vector3(3.15, 42.2, 0.25),
    new THREE.Vector3(3.25, 45.2, 0.3),
  ]);
  const libRightArm = new THREE.Mesh(new THREE.TubeGeometry(rightArmCurve, 20, 0.62, 12, false), matLiberty);
  libRightArm.castShadow = true;
  libGroup.add(libRightArm);

  // Torch Handle, Observation Rim & Sculpted Golden Flame
  const torchHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 2.2, 12), matLiberty);
  torchHandle.position.set(3.25, 46.2, 0.3);
  const torchRim = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.55, 0.85, 14), matLiberty);
  torchRim.position.set(3.25, 47.4, 0.3);
  const flameProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.72, 0.5),
    new THREE.Vector2(0.88, 1.2),
    new THREE.Vector2(0.55, 2.1),
    new THREE.Vector2(0.18, 2.9),
    new THREE.Vector2(0.0, 3.4),
  ];
  const libTorch = new THREE.Mesh(new THREE.LatheGeometry(flameProfile, 16), matTorchGold);
  libTorch.position.set(3.25, 47.7, 0.3);
  libGroup.add(torchHandle, torchRim, libTorch);

  // 4g. Left Arm Cradling the Tabula Ansata (Law Tablet)
  const leftArmCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.15, 34.8, 0.0),
    new THREE.Vector3(-2.95, 32.0, 0.7),
    new THREE.Vector3(-2.35, 31.2, 1.65),
  ]);
  const libLeftArm = new THREE.Mesh(new THREE.TubeGeometry(leftArmCurve, 16, 0.58, 10, false), matLiberty);
  libGroup.add(libLeftArm);

  const libTablet = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.65, 0.42), matLiberty);
  libTablet.position.set(-2.2, 32.2, 1.85);
  libTablet.rotation.set(-0.12, -0.35, 0.14);
  libGroup.add(libTablet);

  worldGroup.add(libGroup);

  // --- 5. Manhattan & Brooklyn Road Markings (strictly on valid roadways) ---
  const AVENUES = [-120, -60, 0, 60];
  const STREETS = [-120, -60, 0, 60, 120];
  const BK_AVE = 200;

  const dashMatrices = [];
  const cwMatrices = [];
  const dummy = new THREE.Object3D();

  // Manhattan Avenue centerlines
  for (const ax of AVENUES) {
    for (let z = -112; z <= 112; z += 8) {
      if (ax === 0 && z > -114 && z < -6) continue;
      if (STREETS.some((sz) => Math.abs(z - sz) < 10)) continue;
      dummy.position.set(ax, 0.03, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.35, 1, 3.6);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  // Brooklyn & Queens Avenues centerlines (x = 200, 260, 320)
  const EAST_AVENUES = [200, 260, 320];
  const EAST_STREETS = [-300, -240, -180, -120, -60, 0, 60, 120];
  for (const ax of EAST_AVENUES) {
    for (let z = -316; z <= 132; z += 8) {
      if (EAST_STREETS.some((sz) => Math.abs(z - sz) < 10)) continue;
      dummy.position.set(ax, 0.03, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.35, 1, 3.6);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  for (const sz of EAST_STREETS) {
    for (let x = 192; x <= 348; x += 8) {
      if (EAST_AVENUES.some((ax) => Math.abs(x - ax) < 10)) continue;
      dummy.position.set(x, 0.03, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.6, 1, 0.35);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }

  // New Jersey Avenues & Streets centerlines (x = -252, -312; z = -180, -120, -60, 0, 60, 120)
  const NJ_AVENUES = [-252, -312];
  const NJ_STREETS = [-180, -120, -60, 0, 60, 120];
  for (const ax of NJ_AVENUES) {
    for (let z = -236; z <= 176; z += 8) {
      if (NJ_STREETS.some((sz) => Math.abs(z - sz) < 10)) continue;
      dummy.position.set(ax, 0.03, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.35, 1, 3.6);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  for (const sz of NJ_STREETS) {
    for (let x = -348; x <= -244; x += 8) {
      if (NJ_AVENUES.some((ax) => Math.abs(x - ax) < 10)) continue;
      dummy.position.set(x, 0.03, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.6, 1, 0.35);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }

  // The Bronx Ordered Grid: Streets z = -260 & -320, Avenues x = -120, -60, 0, 60 + Harlem Bridge approach
  const BRONX_AVENUES = [-120, -60, 0, 60];
  const BRONX_STREETS = [-260, -320];
  for (const sz of BRONX_STREETS) {
    for (let x = -140; x <= 104; x += 8) {
      if (BRONX_AVENUES.some((ax) => Math.abs(x - ax) < 10)) continue;
      dummy.position.set(x, 0.03, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.6, 1, 0.35);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  for (const ax of BRONX_AVENUES) {
    for (let z = -312; z <= -268; z += 8) {
      dummy.position.set(ax, 0.03, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(0.35, 1, 3.6);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }
  for (let z = -148; z <= -128; z += 8) {
    dummy.position.set(0, 0.03, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(0.35, 1, 3.6);
    dummy.updateMatrix();
    dashMatrices.push(dummy.matrix.clone());
  }

  // Manhattan Street centerlines (x: -112..52)
  for (const sz of STREETS) {
    for (let x = -112; x <= 52; x += 8) {
      if (sz === -60 && x > -54 && x < 54) continue;
      if (AVENUES.some((ax) => Math.abs(x - ax) < 11)) continue;
      dummy.position.set(x, 0.03, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(3.6, 1, 0.35);
      dummy.updateMatrix();
      dashMatrices.push(dummy.matrix.clone());
    }
  }

  // Crosswalks + Solid White Stop Lines (Garis Henti) at Manhattan intersections
  for (const ax of AVENUES) {
    for (const sz of STREETS) {
      if (ax === 0 && sz === -60) continue;
      for (let s = -4.5; s <= 4.5; s += 2.25) {
        if (sz > -120 && !(ax === 0 && sz === 0)) {
          dummy.position.set(ax + s, 0.035, sz - 7.8);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.0, 1, 2.4);
          dummy.updateMatrix();
          cwMatrices.push(dummy.matrix.clone());
        }
        if (sz < 120 && !(ax === 0 && sz === -120)) {
          dummy.position.set(ax + s, 0.035, sz + 7.8);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1.0, 1, 2.4);
          dummy.updateMatrix();
          cwMatrices.push(dummy.matrix.clone());
        }
        if (ax > -120 && !(ax === 60 && sz === -60)) {
          dummy.position.set(ax - 8.8, 0.035, sz + s);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(2.4, 1, 1.0);
          dummy.updateMatrix();
          cwMatrices.push(dummy.matrix.clone());
        }
        if (ax < 60 && !(ax === -60 && sz === -60)) {
          dummy.position.set(ax + 8.8, 0.035, sz + s);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(2.4, 1, 1.0);
          dummy.updateMatrix();
          cwMatrices.push(dummy.matrix.clone());
        }
      }
      // Solid White Stop Bars (right behind crosswalks so cars stop clearly behind the line!)
      if (sz > -120 && !(ax === 0 && sz === 0)) {
        dummy.position.set(ax + 3.0, 0.038, sz - 9.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(5.4, 1, 0.55);
        dummy.updateMatrix();
        cwMatrices.push(dummy.matrix.clone());
      }
      if (sz < 120 && !(ax === 0 && sz === -120)) {
        dummy.position.set(ax - 3.0, 0.038, sz + 9.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(5.4, 1, 0.55);
        dummy.updateMatrix();
        cwMatrices.push(dummy.matrix.clone());
      }
      if (ax > -120 && !(ax === 60 && sz === -60)) {
        dummy.position.set(ax - 10.8, 0.038, sz - 2.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.55, 1, 5.0);
        dummy.updateMatrix();
        cwMatrices.push(dummy.matrix.clone());
      }
      if (ax < 60 && !(ax === -60 && sz === -60)) {
        dummy.position.set(ax + 10.8, 0.038, sz + 2.8);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.55, 1, 5.0);
        dummy.updateMatrix();
        cwMatrices.push(dummy.matrix.clone());
      }
    }
  }

  const lineGeo = new THREE.BoxGeometry(1, 0.05, 1);
  const dashInst = new THREE.InstancedMesh(lineGeo, matYellowLine, dashMatrices.length);
  dashMatrices.forEach((m, i) => dashInst.setMatrixAt(i, m));
  worldGroup.add(dashInst);

  const cwInst = new THREE.InstancedMesh(lineGeo, matCrosswalk, cwMatrices.length);
  cwMatrices.forEach((m, i) => cwInst.setMatrixAt(i, m));
  worldGroup.add(cwInst);

  // --- 6. Central Park (x: -51..51, z: -112..-8) ---
  addSidewalk(0, -60, 102, 104);
  const parkGrass = new THREE.Mesh(new THREE.BoxGeometry(96, 0.26, 98), matGrass);
  parkGrass.position.set(0, 0.13, -60);
  parkGrass.receiveShadow = true;
  worldGroup.add(parkGrass);

  const pathNS = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.28, 98), matParkPath);
  pathNS.position.set(0, 0.14, -60);
  worldGroup.add(pathNS);
  const pathEW = new THREE.Mesh(new THREE.BoxGeometry(96, 0.28, 5.5), matParkPath);
  pathEW.position.set(0, 0.14, -60);
  worldGroup.add(pathEW);

  // --- 6b. Realistic Organic Central Park Pond, Animated Water Shader, Fountain, Mini Bow Bridge & Swans ---
  const pondCX = -22, pondCZ = -78;
  const pondGroup = new THREE.Group();
  pondGroup.position.set(pondCX, 0, pondCZ);
  worldGroup.add(pondGroup);

  // Organic curved lagoon shape (no boxy rectangle!)
  const pondPts = [];
  const pondSegs = 40;
  for (let i = 0; i < pondSegs; i++) {
    const a = (i / pondSegs) * Math.PI * 2;
    const rx = 14.2 + Math.sin(a * 2.0 + 0.4) * 1.45 + Math.cos(a * 3.0) * 0.75;
    const rz = 9.8 + Math.cos(a * 2.0 - 0.5) * 1.15 + Math.sin(a * 3.0 + 1.1) * 0.55;
    pondPts.push(new THREE.Vector2(Math.cos(a) * rx, Math.sin(a) * rz));
  }
  const pondShape = new THREE.Shape(pondPts);

  // 1. Stone Perimeter Promenade Border (slightly larger than water, sits cleanly above grass at y=0.29)
  const rimPts = pondPts.map((p) => new THREE.Vector2(p.x * 1.075, p.y * 1.09));
  const rimShape = new THREE.Shape(rimPts);
  const rimGeo = new THREE.ShapeGeometry(rimShape, 24);
  const matPondStone = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.86, metalness: 0.06 });
  const pondRim = new THREE.Mesh(rimGeo, matPondStone);
  pondRim.rotation.x = -Math.PI / 2;
  pondRim.position.y = 0.285;
  pondRim.receiveShadow = true;
  pondGroup.add(pondRim);

  // 2. Submerged Sandy/Pebble Basin Floor (visible near shallow edges)
  const bedGeo = new THREE.ShapeGeometry(pondShape, 24);
  const matPondBed = new THREE.MeshStandardMaterial({ color: 0x164e63, roughness: 0.95 });
  const pondBed = new THREE.Mesh(bedGeo, matPondBed);
  pondBed.rotation.x = -Math.PI / 2;
  pondBed.position.y = 0.305;
  pondGroup.add(pondBed);

  // 3. Realistic Animated Pond Water Surface (Fresnel sky reflection + ripples + fountain rings + depth tint)
  const matPondWater = new THREE.ShaderMaterial({
    uniforms: {
      uTime: waterUniforms.uTime,
      uSkyColor: waterUniforms.uSkyHorizon,
      uSunDir: waterUniforms.uSunDir,
      uSunColor: waterUniforms.uSunColor,
    },
    transparent: true,
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vLocalXZ = position.xy;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      varying vec3 vWorldPos;
      varying vec2 vLocalXZ;
      void main() {
        float distC = length(vLocalXZ * vec2(0.072, 0.105));
        float depth = clamp(1.0 - smoothstep(0.35, 1.02, distC), 0.0, 1.0);
        float t = uTime;
        // Multi-directional gentle wind ripples + radial fountain rings
        float w1 = sin(vLocalXZ.x * 1.9 + t * 2.1) * cos(vLocalXZ.y * 1.7 - t * 1.6);
        float w2 = sin((vLocalXZ.x * 1.2 - vLocalXZ.y * 1.5) * 2.3 + t * 2.7);
        float rDist = length(vLocalXZ);
        float ring = sin(rDist * 3.8 - t * 5.2) * exp(-rDist * 0.22);
        vec3 N = normalize(vec3((w1 * 0.06 + w2 * 0.04 + ring * 0.11), 1.0, (w2 * 0.06 - w1 * 0.04 + ring * 0.11)));
        vec3 V = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);
        vec3 shallowCol = vec3(0.10, 0.44, 0.48);
        vec3 deepCol    = vec3(0.03, 0.19, 0.29);
        vec3 waterBody  = mix(shallowCol, deepCol, depth);
        vec3 skyRefl    = mix(uSkyColor * 0.92, vec3(0.75, 0.90, 1.0), 0.22);
        vec3 col = mix(waterBody, skyRefl, clamp(fresnel * 0.88 + 0.10, 0.10, 0.90));
        // Sun specular sparkles
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        col += uSunColor * spec * 1.25;
        // Subtle foam around center fountain & shallow shoreline
        float centerFoam = smoothstep(2.6, 1.45, rDist) * (0.55 + 0.45 * sin(t * 6.0 + rDist * 4.0));
        float edgeFoam   = smoothstep(0.88, 1.02, distC) * 0.28;
        col = mix(col, vec3(0.92, 0.97, 1.0), clamp(centerFoam * 0.5 + edgeFoam, 0.0, 0.72));
        gl_FragColor = vec4(col, mix(0.84, 0.96, depth));
      }
    `,
  });
  const pondWater = new THREE.Mesh(bedGeo, matPondWater);
  pondWater.rotation.x = -Math.PI / 2;
  pondWater.position.y = 0.345;
  pondWater.renderOrder = 2;
  pondGroup.add(pondWater);

  // 4. Natural Shoreline Rocks, Coping Curbs & Reeds around the perimeter
  const matBoulder = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
  const matBoulderDark = new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.94 });
  const matReed = new THREE.MeshStandardMaterial({ color: 0x3f6e33, roughness: 0.85 });
  const matCattail = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const rockGeo = new THREE.DodecahedronGeometry(0.65, 1);

  for (let i = 0; i < pondPts.length; i++) {
    const p = pondPts[i];
    const pNext = pondPts[(i + 1) % pondPts.length];
    // Low carved stone curbing segment
    const midX = (p.x + pNext.x) * 0.52;
    const midZ = -(p.y + pNext.y) * 0.52;
    const segLen = Math.hypot(pNext.x - p.x, pNext.y - p.y) * 1.06;
    const segAng = Math.atan2(-(pNext.y - p.y), pNext.x - p.x);
    const curb = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.24, 0.55), matPondStone);
    curb.position.set(midX, 0.36, midZ);
    curb.rotation.y = -segAng;
    curb.castShadow = true;
    curb.receiveShadow = true;
    pondGroup.add(curb);

    // Clustered natural boulders & reeds on scenic corners (skip east bridge landing area)
    if (i % 3 === 0 && !(midX > 8 && Math.abs(midZ) < 4.5)) {
      const rock = new THREE.Mesh(rockGeo, i % 6 === 0 ? matBoulder : matBoulderDark);
      const sx = 0.85 + ((i * 19) % 7) * 0.14;
      const sy = 0.48 + ((i * 11) % 5) * 0.11;
      const sz = 0.78 + ((i * 13) % 6) * 0.13;
      rock.scale.set(sx, sy, sz);
      rock.position.set(midX * 0.98, 0.38 + sy * 0.18, midZ * 0.98);
      rock.rotation.set(0.2 * i, i * 0.7, 0.15);
      rock.castShadow = true;
      pondGroup.add(rock);

      // Reeds / Cattails beside boulders
      for (let r = 0; r < 4; r++) {
        const rx = midX * 0.93 + Math.cos(r * 1.7 + i) * 0.55;
        const rz = midZ * 0.93 + Math.sin(r * 1.7 + i) * 0.55;
        const h = 0.75 + (r % 3) * 0.22;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, h, 5), matReed);
        stalk.position.set(rx, 0.34 + h * 0.5, rz);
        stalk.rotation.z = (r - 1.5) * 0.08;
        pondGroup.add(stalk);
        if (r === 1) {
          const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6), matCattail);
          tip.position.set(rx, 0.34 + h - 0.1, rz);
          pondGroup.add(tip);
        }
      }
    }
  }

  // 5. Classic Central Park Tiered Stone Fountain + Arching Water Jets & Warm Night Glow
  const matFountainStone = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72, metalness: 0.08 });
  const matFountainGlow = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.45 });
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.45, 0.55, 20), matFountainStone);
  fBase.position.y = 0.55;
  fBase.castShadow = true;
  pondGroup.add(fBase);
  const fGlowRing = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.08, 8, 28), matFountainGlow);
  fGlowRing.rotation.x = Math.PI / 2;
  fGlowRing.position.y = 0.42;
  pondGroup.add(fGlowRing);
  const fPed1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 1.35, 14), matFountainStone);
  fPed1.position.y = 1.45;
  pondGroup.add(fPed1);
  const fBowl1 = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 0.55, 0.38, 18), matFountainStone);
  fBowl1.position.y = 2.08;
  pondGroup.add(fBowl1);
  const fPed2 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 0.95, 12), matFountainStone);
  fPed2.position.y = 2.68;
  pondGroup.add(fPed2);
  const fBowl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.28, 0.28, 16), matFountainStone);
  fBowl2.position.y = 3.12;
  pondGroup.add(fBowl2);

  // Arching Parabolic Water Jets (12 streams) + Animated Splash Droplets
  const matJet = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.68 });
  for (let j = 0; j < 10; j++) {
    const ang = (j / 10) * Math.PI * 2;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(ang) * 0.22, 3.25, Math.sin(ang) * 0.22),
      new THREE.Vector3(Math.cos(ang) * 1.15, 4.15, Math.sin(ang) * 1.15),
      new THREE.Vector3(Math.cos(ang) * 2.15, 0.40, Math.sin(ang) * 2.15)
    );
    const jetMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.045, 5, false), matJet);
    pondGroup.add(jetMesh);
  }
  const pondFountainPuffs = [];
  const puffGeo = new THREE.SphereGeometry(0.22, 7, 6);
  const matPuff = new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0.55 });
  for (let p = 0; p < 12; p++) {
    const m = new THREE.Mesh(puffGeo, matPuff);
    const ang = (p / 12) * Math.PI * 2;
    pondGroup.add(m);
    pondFountainPuffs.push({ mesh: m, ang, phase: (p / 12) * Math.PI * 2 });
  }

  // 6. Floating Water Lilies & Lotus Blossoms (West Cove)
  const matLily = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.72 });
  const matLotus = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0x831843, emissiveIntensity: 0.18, roughness: 0.5 });
  const lilyCoords = [
    [-8.5, -2.2, 0.62, true], [-9.6, -1.0, 0.48, false], [-7.4, -3.4, 0.55, true],
    [-6.2, 3.8, 0.58, false], [-7.6, 4.4, 0.50, true], [-5.2, 4.8, 0.42, false],
    [5.8, -5.2, 0.54, true], [7.0, -4.6, 0.44, false],
  ];
  for (const [lx, lz, lr, hasFlower] of lilyCoords) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.04, 12, 1, false, 0, Math.PI * 1.85), matLily);
    pad.position.set(lx, 0.37, lz);
    pad.rotation.y = lx * 1.3;
    pondGroup.add(pad);
    if (hasFlower) {
      const fl = new THREE.Mesh(new THREE.ConeGeometry(lr * 0.36, 0.22, 6), matLotus);
      fl.position.set(lx, 0.46, lz);
      fl.rotation.x = Math.PI;
      pondGroup.add(fl);
    }
  }

  // 7. Arched Mini Bow Bridge (East Cove Viewing Deck + Twin Warm Lanterns)
  const matBridgeWood = new THREE.MeshStandardMaterial({ color: 0x7c4a28, roughness: 0.85 });
  const matBridgeIron = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.75 });
  const matLampBulb = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const brGroup = new THREE.Group();
  brGroup.position.set(10.6, 0, 0);
  pondGroup.add(brGroup);
  for (let s = -4; s <= 4; s++) {
    const tNorm = s / 4;
    const archY = 0.48 + (1 - tNorm * tNorm) * 0.95;
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 0.92), matBridgeWood);
    plank.position.set(0, archY, s * 0.98);
    plank.rotation.x = tNorm * 0.22;
    plank.castShadow = true;
    plank.receiveShadow = true;
    brGroup.add(plank);
    // Wrought-iron side posts
    if (s % 2 === 0) {
      for (const side of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.95, 6), matBridgeIron);
        post.position.set(side, archY + 0.48, s * 0.98);
        brGroup.add(post);
      }
    }
  }
  // Curved handrails & end lanterns
  for (const side of [-1.25, 1.25]) {
    const railCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(side, 1.42, -4.0),
      new THREE.Vector3(side, 2.52, 0),
      new THREE.Vector3(side, 1.42, 4.0)
    );
    brGroup.add(new THREE.Mesh(new THREE.TubeGeometry(railCurve, 14, 0.055, 6, false), matBridgeIron));
  }
  for (const lz of [-4.2, 4.2]) {
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 2.2, 8), matBridgeIron);
    lp.position.set(1.55, 1.4, lz);
    brGroup.add(lp);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), matLampBulb);
    bulb.position.set(1.55, 2.55, lz);
    brGroup.add(bulb);
  }

  // 8. Three Animated White Swans Gliding on the Pond
  const pondSwans = [];
  const matSwan = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 });
  const matBeak = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
  const swanConfigs = [
    { cx: -4.2, cz: 0.8, rx: 4.4, rz: 3.1, speed: 0.34, phase: 0.0 },
    { cx: 3.6,  cz: -2.2, rx: 3.8, rz: 2.6, speed: -0.28, phase: 2.1 },
    { cx: -1.5, cz: 4.2, rx: 3.5, rz: 2.2, speed: 0.31, phase: 4.3 },
  ];
  for (const sc of swanConfigs) {
    const sg = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), matSwan);
    body.scale.set(1.35, 0.72, 0.88);
    body.position.y = 0.16;
    sg.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.10, 0.48, 8), matSwan);
    neck.position.set(0.34, 0.44, 0);
    neck.rotation.z = -0.22;
    sg.add(neck);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), matSwan);
    head.position.set(0.42, 0.68, 0);
    sg.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), matBeak);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.57, 0.65, 0);
    sg.add(beak);
    pondGroup.add(sg);
    pondSwans.push({ group: sg, ...sc });
  }

  colliders.push({ minX: -36.5, maxX: -7.5, minZ: -88.5, maxZ: -67.5 });

  // --- 7. Varied Procedural NYC Architecture Builder (Noise-Driven Shapes & Rooftop Props) ---
  // Procedural Ground-Floor Storefront / Granite Lobby PBR (replaces plain black podium boxes!)
  function createPodiumLobbyPBR() {
    const w = 256;
    const h = 128;
    const cAlbedo = document.createElement('canvas');
    const cRough = document.createElement('canvas');
    const cBump = document.createElement('canvas');
    const cEmissive = document.createElement('canvas');
    cAlbedo.width = cRough.width = cBump.width = cEmissive.width = w;
    cAlbedo.height = cRough.height = cBump.height = cEmissive.height = h;

    const aCtx = cAlbedo.getContext('2d');
    const rCtx = cRough.getContext('2d');
    const bCtx = cBump.getContext('2d');
    const eCtx = cEmissive.getContext('2d');

    // Warm architectural granite/limestone facade
    aCtx.fillStyle = '#5a6370';
    aCtx.fillRect(0, 0, w, h);
    rCtx.fillStyle = '#c8c8c8';
    rCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = '#dcdcdc';
    bCtx.fillRect(0, 0, w, h);
    eCtx.fillStyle = '#000000';
    eCtx.fillRect(0, 0, w, h);

    // Top cornice band & bottom granite plinth
    aCtx.fillStyle = '#47505c';
    aCtx.fillRect(0, 0, w, 16);
    aCtx.fillRect(0, h - 14, w, 14);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(0, 0, w, 16);
    bCtx.fillRect(0, h - 14, w, 14);

    // 4 Wide Tall Storefront Glass Bays separated by stone columns
    for (let i = 0; i < 4; i++) {
      const bx = 10 + i * 62;
      const bw = 46;
      const by = 24;
      const bh = 86;

      // Dark aluminum window frame
      aCtx.fillStyle = '#26303d';
      aCtx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);

      // Warm lit lobby / shop interior gradient behind reflective glass
      const winGrad = aCtx.createLinearGradient(bx, by, bx, by + bh);
      const isWarmBay = i % 2 === 0;
      winGrad.addColorStop(0, isWarmBay ? '#243b53' : '#1b2e44');
      winGrad.addColorStop(0.55, isWarmBay ? '#4a5d70' : '#2a4158');
      winGrad.addColorStop(1, isWarmBay ? '#8c7a5b' : '#3a4f63');
      aCtx.fillStyle = winGrad;
      aCtx.fillRect(bx, by, bw, bh);

      // Smooth reflective glass in roughnessMap + recessed depth in bumpMap
      rCtx.fillStyle = '#141414';
      rCtx.fillRect(bx, by, bw, bh);
      bCtx.fillStyle = '#404040';
      bCtx.fillRect(bx, by, bw, bh);

      // Interior ceiling lights & subtle mullions
      aCtx.fillStyle = '#1e293b';
      aCtx.fillRect(bx + bw / 2 - 1, by, 2, bh);
      aCtx.fillRect(bx, by + 26, bw, 2);

      // Soft warm emissive interior glow (brightens nicely at dusk/night)
      eCtx.fillStyle = isWarmBay ? '#e8c488' : '#7ea8c9';
      eCtx.fillRect(bx + 3, by + 4, bw - 6, 18);
      eCtx.fillStyle = isWarmBay ? '#8c6d3f' : '#36526b';
      eCtx.fillRect(bx + 3, by + 30, bw - 6, bh - 34);
    }

    return {
      map: configureRepeatTex(cAlbedo, 1, 1, true),
      roughnessMap: configureRepeatTex(cRough, 1, 1, false),
      bumpMap: configureRepeatTex(cBump, 1, 1, false),
      emissiveMap: configureRepeatTex(cEmissive, 1, 1, true),
    };
  }

  const podiumPBR = createPodiumLobbyPBR();
  const matPodiumLobby = new THREE.MeshStandardMaterial({
    map: podiumPBR.map,
    roughnessMap: podiumPBR.roughnessMap,
    bumpMap: podiumPBR.bumpMap,
    bumpScale: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: podiumPBR.emissiveMap,
    emissiveIntensity: 0.25,
    roughness: 1.0,
    metalness: 0.28,
    envMapIntensity: 1.35,
  });
  nightGlowMaterials.push(matPodiumLobby);

  const waterTowerPositions = [];
  const hvacPositions = [];
  const antennaPositions = [];
  const buildingFootprints = [];

  function addVariedBuilding(x, z, w, h, d, matIdx, style = 'auto') {
    const mat = facadeMaterials[matIdx % facadeMaterials.length];
    const nVal = fbm2D(x * 0.025, z * 0.025);
    const resolvedStyle = style === 'auto'
      ? (h >= 34 ? 'artdeco'
        : h >= 28 && nVal > 0.54 ? 'octagon'
        : h >= 23 && nVal < 0.48 ? 'terraced'
        : h >= 22 ? 'lshape'
        : h <= 16 ? 'brownstone'
        : 'box')
      : style;

    if (resolvedStyle === 'flatiron') {
      const radius = Math.min(w, d) * 0.56;
      const tri = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 3), mat);
      tri.position.set(x, h / 2 + 0.2, z);
      tri.rotation.y = Math.PI / 6;
      tri.castShadow = true;
      tri.receiveShadow = true;
      worldGroup.add(tri);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius + 0.2, radius + 0.2, 0.5, 3), matRoof);
      cap.position.set(x, h + 0.45, z);
      cap.rotation.y = Math.PI / 6;
      worldGroup.add(cap);
    } else if (resolvedStyle === 'onewtc') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, 8, d), matPodiumLobby);
      base.position.set(x, 4.2, z);
      base.castShadow = true;
      base.receiveShadow = true;
      worldGroup.add(base);
      const baseTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.45, d + 0.4), matRoof);
      baseTrim.position.set(x, 8.3, z);
      worldGroup.add(baseTrim);

      const tower = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.38, w * 0.62, h, 4), mat);
      tower.position.set(x, 8 + h / 2, z);
      tower.rotation.y = Math.PI / 4;
      tower.castShadow = true;
      worldGroup.add(tower);

      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, 22, 6), matMetal);
      spire.position.set(x, 8 + h + 11, z);
      worldGroup.add(spire);
    } else if (resolvedStyle === 'octagon') {
      // Procedural Chamfered Octagonal Glass Skyscraper with realistic glass lobby podium
      const radius = Math.min(w, d) * 0.54;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(w, 5.5, d), matPodiumLobby);
      pod.position.set(x, 2.95, z);
      pod.castShadow = true;
      pod.receiveShadow = true;
      worldGroup.add(pod);
      const podTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35), matRoof);
      podTrim.position.set(x, 5.8, z);
      worldGroup.add(podTrim);

      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.92, radius, h - 5.5, 8), mat);
      shaft.position.set(x, 5.7 + (h - 5.5) / 2, z);
      shaft.rotation.y = Math.PI / 8;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      worldGroup.add(shaft);

      const crown = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.6, radius * 0.92, 3.2, 8), matRoof);
      crown.position.set(x, h + 1.6, z);
      crown.rotation.y = Math.PI / 8;
      worldGroup.add(crown);
      antennaPositions.push([x, h + 3.2, z]);
    } else if (resolvedStyle === 'terraced') {
      // Twin-Step Asymmetric Terraced Tower
      const h1 = h * 0.55;
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(w, h1, d), mat);
      b1.position.set(x, h1 / 2 + 0.2, z);
      b1.castShadow = true;
      b1.receiveShadow = true;
      worldGroup.add(b1);

      const h2 = h * 0.45;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, h2, d * 0.82), mat);
      b2.position.set(x - w * 0.16, h1 + h2 / 2 + 0.2, z);
      b2.castShadow = true;
      worldGroup.add(b2);

      hvacPositions.push([x + w * 0.25, h1 + 0.7, z]);
      antennaPositions.push([x - w * 0.16, h + 0.4, z]);
    } else if (resolvedStyle === 'artdeco') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.58, d), mat);
      base.position.set(x, (h * 0.58) / 2 + 0.2, z);
      base.castShadow = true;
      base.receiveShadow = true;
      worldGroup.add(base);

      const midH = h * 0.3;
      const mid = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, midH, d * 0.7), mat);
      mid.position.set(x, h * 0.58 + midH / 2 + 0.2, z);
      mid.castShadow = true;
      worldGroup.add(mid);

      const topH = h * 0.16;
      const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.44, topH, d * 0.44), matRoof);
      top.position.set(x, h * 0.88 + topH / 2 + 0.2, z);
      worldGroup.add(top);

      antennaPositions.push([x, h * 1.04 + 0.2, z]);
    } else if (resolvedStyle === 'cylinder') {
      // Cylindrical Glass Skyscraper with Granite Lobby Podium & Crown Ring
      const pod = new THREE.Mesh(new THREE.BoxGeometry(w, 5.5, d), matPodiumLobby);
      pod.position.set(x, 2.95, z);
      pod.castShadow = true;
      worldGroup.add(pod);
      const radius = Math.min(w, d) * 0.48;
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.04, h - 5.5, 16), mat);
      cyl.position.set(x, 5.7 + (h - 5.5) / 2, z);
      cyl.castShadow = true;
      cyl.receiveShadow = true;
      worldGroup.add(cyl);
      const ringCap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.06, 0.7, 16), matMetal);
      ringCap.position.set(x, h + 0.35, z);
      worldGroup.add(ringCap);
      antennaPositions.push([x, h + 0.7, z]);
    } else if (resolvedStyle === 'twin') {
      // Twin Towers linked by an elevated Glass Skybridge
      const pod = new THREE.Mesh(new THREE.BoxGeometry(w, 5.2, d), matPodiumLobby);
      pod.position.set(x, 2.8, z);
      pod.castShadow = true;
      worldGroup.add(pod);
      const tW = w * 0.4;
      const tH = h - 5.2;
      for (const sx of [-w * 0.27, w * 0.27]) {
        const tw = new THREE.Mesh(new THREE.BoxGeometry(tW, tH, d * 0.82), mat);
        tw.position.set(x + sx, 5.4 + tH / 2, z);
        tw.castShadow = true;
        worldGroup.add(tw);
      }
      const skyBridge = new THREE.Mesh(
        new THREE.BoxGeometry(w * 0.45, 2.6, d * 0.38),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.75 })
      );
      skyBridge.position.set(x, 5.4 + tH * 0.65, z);
      worldGroup.add(skyBridge);
    } else if (resolvedStyle === 'chrysler') {
      // Crowned Art-Deco Tower (Chrysler Building inspired stepped metallic cone crown)
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h * 0.72, d), mat);
      base.position.set(x, (h * 0.72) / 2 + 0.2, z);
      base.castShadow = true;
      worldGroup.add(base);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, h * 0.2, d * 0.72), mat);
      neck.position.set(x, h * 0.72 + (h * 0.2) / 2 + 0.2, z);
      worldGroup.add(neck);
      const crown1 = new THREE.Mesh(new THREE.ConeGeometry(w * 0.46, h * 0.22, 8), matMetal);
      crown1.position.set(x, h * 0.92 + (h * 0.22) / 2 + 0.2, z);
      worldGroup.add(crown1);
      antennaPositions.push([x, h * 1.12, z]);
    } else if (resolvedStyle === 'warehouse') {
      // Industrial Sawtooth-Roof Warehouse (Jersey City / Queens waterfront)
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.set(x, h / 2 + 0.2, z);
      body.castShadow = true;
      body.receiveShadow = true;
      worldGroup.add(body);
      const ridges = 3;
      const rW = w / ridges;
      for (let r = 0; r < ridges; r++) {
        const ridge = new THREE.Mesh(new THREE.BoxGeometry(rW * 0.95, 1.8, d), matRoof);
        ridge.position.set(x - w / 2 + rW * (r + 0.5), h + 0.8, z);
        ridge.rotation.z = 0.28;
        worldGroup.add(ridge);
      }
      hvacPositions.push([x, h + 1.6, z]);
    } else if (resolvedStyle === 'civic') {
      // Classical Granite Civic Building with Dome (Bronx / Queens Hall)
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), matPodiumLobby);
      body.position.set(x, h / 2 + 0.2, z);
      body.castShadow = true;
      worldGroup.add(body);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.28, w * 0.3, 3.8, 12), matStoneBridge);
      drum.position.set(x, h + 2.1, z);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w * 0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), matMetal);
      dome.position.set(x, h + 4.0, z);
      worldGroup.add(drum, dome);
    } else if (resolvedStyle === 'lshape') {
      const podH = 6.5;
      const pod = new THREE.Mesh(new THREE.BoxGeometry(w, podH, d), matPodiumLobby);
      pod.position.set(x, podH / 2 + 0.2, z);
      pod.castShadow = true;
      pod.receiveShadow = true;
      worldGroup.add(pod);
      const podTrim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.35, 0.38, d + 0.35), matRoof);
      podTrim.position.set(x, podH + 0.35, z);
      worldGroup.add(podTrim);

      const tH = h - podH;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, tH, d * 0.72), mat);
      tower.position.set(x + w * 0.1, podH + tH / 2 + 0.2, z - d * 0.1);
      tower.castShadow = true;
      worldGroup.add(tower);
      hvacPositions.push([x - w * 0.22, podH + 0.7, z + d * 0.22]);
    } else {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      body.position.set(x, h / 2 + 0.2, z);
      body.castShadow = true;
      body.receiveShadow = true;
      worldGroup.add(body);

      const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.45, d + 0.3), matRoof);
      roof.position.set(x, h + 0.4, z);
      worldGroup.add(roof);

      if (resolvedStyle === 'brownstone' && nVal > 0.38) {
        waterTowerPositions.push([x + w * 0.22, h + 0.65, z - d * 0.2]);
      } else {
        hvacPositions.push([x - w * 0.18, h + 0.9, z + d * 0.15]);
      }
    }

    const fp = {
      x,
      z,
      w,
      d,
      minX: x - w / 2,
      maxX: x + w / 2,
      minZ: z - d / 2,
      maxZ: z + d / 2,
    };
    buildingFootprints.push(fp);
    colliders.push({
      minX: fp.minX,
      maxX: fp.maxX,
      minZ: fp.minZ,
      maxZ: fp.maxZ,
    });
  }

  const lampPositions = [];
  const treePositions = [];

  // Manhattan Interior Blocks
  const MANHATTAN_BLOCKS_X = [-90, -30, 30];
  const MANHATTAN_BLOCKS_Z = [-90, -30, 30, 90];

  for (const bx of MANHATTAN_BLOCKS_X) {
    for (const bz of MANHATTAN_BLOCKS_Z) {
      if ((bx === -30 || bx === 30) && (bz === -90 || bz === -30)) continue; // Central Park

      addSidewalk(bx, bz, 44, 46);
      lampPositions.push([bx - 21, bz - 22], [bx + 21, bz + 22]);

      // Landmark Empire State Tower at (30, 90)
      if (bx === 30 && bz === 90) {
        addVariedBuilding(bx, bz, 26, 56, 26, 0, 'artdeco');
        continue;
      }
      // Landmark Flatiron Building at (30, 30) corner!
      if (bx === 30 && bz === 30) {
        addVariedBuilding(bx - 9, bz - 10, 17, 30, 17, 4, 'flatiron');
        addVariedBuilding(bx + 10, bz - 10, 16, 26, 16, 3, 'lshape');
        addVariedBuilding(bx - 10, bz + 10.5, 16, 22, 16, 1, 'box');
        addVariedBuilding(bx + 10, bz + 10.5, 16, 34, 16, 3, 'artdeco');
        continue;
      }

      const subOffsets = [[-10, -10.5], [10, -10.5], [-10, 10.5], [10, 10.5]];
      for (const [ox, oz] of subOffsets) {
        const px = bx + ox;
        const pz = bz + oz;
        const nHeight = fbm2D(px * 0.018 + 3.1, pz * 0.018 - 1.7);
        const nWidth = noise2D(px * 0.07, pz * 0.07);
        const w = 14.5 + nWidth * 3.8;
        const d = 14.5 + (1 - nWidth) * 3.8;
        const nearMidtown = Math.abs(bx) <= 30 && bz >= 0;
        const h = nearMidtown ? 19 + nHeight * 30 : 10 + nHeight * 22;
        const matIdx = Math.floor(noise2D(px * 0.11, pz * 0.11) * 5);
        addVariedBuilding(px, pz, w, h, d, matIdx, 'auto');
      }
    }
  }

  // Landmark One World Trade Center in Lower Manhattan South
  addVariedBuilding(22, 146, 24, 62, 24, 3, 'onewtc');

  // Manhattan East Waterfront Strip (between Ave x=60 and East River x=95; keep z=0 and z=120 clear for bridges!)
  for (const bz of [-90, -30, 30, 90]) {
    addSidewalk(81, bz, 26, 44);
    lampPositions.push([69, bz - 20], [69, bz + 20]);
    addVariedBuilding(82, bz - 10, 16, 14 + rand() * 16, 16, Math.floor(rand() * 5), 'auto');
    addVariedBuilding(82, bz + 10, 16, 14 + rand() * 16, 16, Math.floor(rand() * 5), 'auto');
  }

  // Upper Manhattan North Edge Skyline (z = -146, leaving x=0 clear for Harlem River Bridge!)
  for (const nx of [-115, -80, -45, -22, 28, 60]) {
    addVariedBuilding(nx, -147, 19, 12 + rand() * 14, 19, 2, 'brownstone');
  }

  // Brooklyn / DUMBO Core Blocks (between x=200 & x=260, clear of streets z=-120, 0, 60, 120)
  for (const bz of [-90, -30, 30, 90]) {
    addSidewalk(230, bz, 44, 44);
    lampPositions.push([210, bz - 20], [250, bz + 20]);
    addVariedBuilding(228, bz - 10, 22, 10 + rand() * 9, 16, 5, 'brownstone');
    addVariedBuilding(228, bz + 10, 22, 9 + rand() * 10, 16, 2, 'brownstone');
  }
  for (const bz of [-90, -30]) {
    addSidewalk(179, bz, 24, 42);
    addVariedBuilding(179, bz, 16, 11 + rand() * 7, 26, 5, 'warehouse');
  }

  // --- EXPANSION A: Queens / Long Island City & Far East Brooklyn (strictly aligned between Avenues 200/260/320 & Streets) ---
  const queensStyles = ['cylinder', 'twin', 'chrysler', 'warehouse', 'lshape', 'brownstone'];
  // North Queens blocks between x=200..260 (center 230) and all East blocks between x=260..320 (center 290)
  for (const qz of [-270, -210, -150]) {
    // Waterfront strip x=179
    addSidewalk(179, qz, 24, 42);
    addVariedBuilding(179, qz, 16, 16 + rand() * 14, 24, 3, qz === -210 ? 'chrysler' : 'cylinder');
    // Inner Queens block x=230
    addSidewalk(230, qz, 44, 44);
    lampPositions.push([210, qz - 20]);
    const st = queensStyles[Math.floor(noise2D(230 * 0.05, qz * 0.05) * queensStyles.length)];
    addVariedBuilding(230, qz, 26, 20 + rand() * 18, 26, Math.floor(rand() * 6), st);
  }
  for (const qz of [-270, -210, -150, -90, -30, 30, 90]) {
    // Between Ave 260 and Ave 320 -> center 290
    addSidewalk(290, qz, 44, 44);
    lampPositions.push([270, qz - 20], [310, qz + 20]);
    const st1 = queensStyles[Math.floor(noise2D(290 * 0.05, qz * 0.05) * queensStyles.length)];
    addVariedBuilding(290, qz, 26, 14 + fbm2D(290 * 0.02, qz * 0.02) * 24, 26, Math.floor(rand() * 6), st1);
    // East of Ave 320 -> center 346
    addSidewalk(346, qz, 32, 44);
    const st2 = queensStyles[Math.floor(noise2D(346 * 0.05, qz * 0.05) * queensStyles.length)];
    addVariedBuilding(346, qz, 22, 12 + rand() * 16, 26, Math.floor(rand() * 6), st2);
  }

  // --- EXPANSION B: New Jersey — Hoboken & Jersey City (aligned between Avenues -252 & -312 & Streets) ---
  // Hoboken Waterfront Park split cleanly around GW Bridge (z=-120) and Midtown Hudson Bridge (z=60)
  for (const [pz, pd] of [[-190, 122], [-30, 162], [130, 122]]) {
    const pStrip = new THREE.Mesh(new THREE.BoxGeometry(18, 0.26, pd), matGrass);
    pStrip.position.set(-236, 0.13, pz);
    pStrip.receiveShadow = true;
    worldGroup.add(pStrip);
  }

  const njStyles = ['cylinder', 'twin', 'chrysler', 'warehouse', 'octagon', 'brownstone'];
  for (const nz of [-210, -150, -90, -30, 30, 90, 150]) {
    // Between Ave -252 and Ave -312 -> center -282
    addSidewalk(-282, nz, 44, 44);
    lampPositions.push([-262, nz - 20], [-302, nz + 20]);
    const st1 = njStyles[Math.floor(noise2D(-282 * 0.04, nz * 0.04) * njStyles.length)];
    const h1 = (nz > -100 && nz < 40) ? 24 + fbm2D(-282 * 0.02, nz * 0.02) * 26 : 12 + rand() * 14;
    addVariedBuilding(-282, nz, 26, h1, 26, Math.floor(rand() * 6), st1);

    // West of Ave -312 -> center -342 (44m wide so Ave -312 matches standard 16m width & lamps sit on sidewalk!)
    addSidewalk(-342, nz, 44, 44);
    const st2 = njStyles[Math.floor(noise2D(-342 * 0.04, nz * 0.04) * njStyles.length)];
    addVariedBuilding(-342, nz, 22, 12 + rand() * 16, 26, Math.floor(rand() * 6), st2);
  }

  // --- EXPANSION C: The Bronx (North across Harlem River, cleanly split around x=0 & z=-260 Boulevard) ---
  const bronxParkW = new THREE.Mesh(new THREE.BoxGeometry(132, 0.26, 22), matGrass);
  bronxParkW.position.set(-76, 0.13, -240);
  bronxParkW.receiveShadow = true;
  const bronxParkE = new THREE.Mesh(new THREE.BoxGeometry(92, 0.26, 22), matGrass);
  bronxParkE.position.set(56, 0.13, -240);
  bronxParkE.receiveShadow = true;
  worldGroup.add(bronxParkW, bronxParkE);

  // Bronx South Waterfront Sidewalks & North Foothill Park (cleanly split around x=0 Bear Mountain Highway!)
  addSidewalk(-78, -242, 134, 20);
  addSidewalk(58, -242, 98, 20);
  addSidewalk(-82, -340, 136, 22);
  addSidewalk(58, -340, 96, 22);
  const bronxNorthLawnW = new THREE.Mesh(new THREE.BoxGeometry(128, 0.26, 14), matGrass);
  bronxNorthLawnW.position.set(-82, 0.13, -342);
  bronxNorthLawnW.receiveShadow = true;
  const bronxNorthLawnE = new THREE.Mesh(new THREE.BoxGeometry(88, 0.26, 14), matGrass);
  bronxNorthLawnE.position.set(58, 0.13, -342);
  bronxNorthLawnE.receiveShadow = true;
  worldGroup.add(bronxNorthLawnW, bronxNorthLawnE);

  // Ordered Bronx City Blocks strictly aligned to BRONX_AVENUES [-120,-60,0,60] & BRONX_STREETS [-260,-320]
  // 1. West Riverdale Block (x: -142, z: -290)
  addSidewalk(-141, -290, 24, 44);
  addVariedBuilding(-141, -290, 16, 18, 28, 5, 'brownstone');
  lampPositions.push([-130, -271], [-130, -309]);

  // 2. Bronx Tech Campus Block (x: -90, z: -290)
  addSidewalk(-90, -290, 44, 44);
  addVariedBuilding(-100, -290, 16, 30, 28, 3, 'twin');
  addVariedBuilding(-80, -290, 16, 24, 28, 0, 'octagon');
  lampPositions.push([-108, -271], [-72, -271], [-108, -309], [-72, -309]);

  // 3. Central Bronx Square Block (x: -30, z: -290)
  addSidewalk(-30, -290, 44, 44);
  addVariedBuilding(-40, -290, 16, 26, 26, 2, 'chrysler');
  addVariedBuilding(-20, -290, 16, 22, 26, 5, 'brownstone');
  lampPositions.push([-48, -271], [-12, -271], [-48, -309], [-12, -309]);

  // 4. Bronx Civic & Broadcast Plaza Block (x: +30, z: -290)
  addSidewalk(30, -290, 44, 44);
  addVariedBuilding(20, -290, 16, 30, 26, 1, 'chrysler');
  addVariedBuilding(41, -290, 18, 20, 28, 4, 'civic');
  lampPositions.push([12, -271], [48, -271], [12, -309], [48, -309]);

  // 5. East Pelham District Block (x: +90, z: -290)
  addSidewalk(90, -290, 42, 44);
  addVariedBuilding(80, -290, 16, 28, 26, 2, 'twin');
  addVariedBuilding(100, -290, 16, 22, 26, 0, 'octagon');
  lampPositions.push([72, -271], [104, -271], [72, -309], [104, -309]);

  // --- 8. Instanced Rooftop Wooden Water Towers (Signature NYC Silhouette) ---
  if (waterTowerPositions.length > 0) {
    const wtTankInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1.15, 1.15, 2.2, 8),
      matWoodPier,
      waterTowerPositions.length
    );
    const wtRoofInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.3, 1.1, 8),
      matRoof,
      waterTowerPositions.length
    );
    waterTowerPositions.forEach(([wx, wy, wz], i) => {
      dummy.position.set(wx, wy + 1.4, wz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      wtTankInst.setMatrixAt(i, dummy.matrix);

      dummy.position.set(wx, wy + 3.05, wz);
      dummy.updateMatrix();
      wtRoofInst.setMatrixAt(i, dummy.matrix);
    });
    worldGroup.add(wtTankInst, wtRoofInst);
  }

  // Instanced Rooftop HVAC Units & Comms Antennas (zero extra draw calls per building)
  if (hvacPositions.length > 0) {
    const hvacInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(2.2, 1.0, 1.6),
      matMetal,
      hvacPositions.length
    );
    hvacPositions.forEach(([hx, hy, hz], i) => {
      dummy.position.set(hx, hy, hz);
      dummy.rotation.set(0, (i % 2) * (Math.PI / 2), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      hvacInst.setMatrixAt(i, dummy.matrix);
    });
    worldGroup.add(hvacInst);
  }

  if (antennaPositions.length > 0) {
    const antennaInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.12, 0.36, 13, 6),
      matMetal,
      antennaPositions.length
    );
    antennaPositions.forEach(([ax, ay, az], i) => {
      dummy.position.set(ax, ay + 6.5, az);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      antennaInst.setMatrixAt(i, dummy.matrix);
    });
    worldGroup.add(antennaInst);
  }

  // --- 8b. Fill Outer Empty Edges of Queens, Brooklyn South & New Jersey with Lush Waterfront Parks ---
  const outerParks = [
    [265, -324, 184, 24],  // Queens North Waterfront Park (z: -336..-312)
    [265, 142, 184, 22],   // South Brooklyn Promenade Park (z: 131..153)
    [-295, -246, 126, 22], // Fort Lee North NJ Park (z: -257..-235)
    [-295, 186, 126, 22],  // Liberty State South NJ Park (z: 175..197)
  ];
  for (const [px, pz, pw, pd] of outerParks) {
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.26, pd), matGrass);
    lawn.position.set(px, 0.13, pz);
    lawn.receiveShadow = true;
    worldGroup.add(lawn);
  }

  // --- 9. Glowing Billboards (Times Square + New Borough Crowd Hubs: Jersey City, Queens, The Bronx!) ---
  const billboardSpecs = [
    // Times Square (Manhattan)
    { x: -11.5, y: 11, z: 18, rotY: Math.PI / 2, bg: '#0f172a', accent: '#38bdf8', t1: '5G METRO', t2: 'NYC FIBER GRID' },
    { x: 11.5, y: 12, z: 18, rotY: -Math.PI / 2, bg: '#2e1065', accent: '#f472b6', t1: 'TIMES SQ', t2: 'LIVE NETWORK' },
    { x: -20, y: 10, z: 11.2, rotY: Math.PI, bg: '#450a0a', accent: '#facc15', t1: 'NYC TECH', t2: '99.9% UPTIME' },
    { x: 20, y: 13, z: 11.2, rotY: Math.PI, bg: '#064e3b', accent: '#34d399', t1: 'NETCORE', t2: 'DISPATCH 24/7' },
    // Jersey City Exchange Square (New Jersey Crowd Hub)
    { x: -268, y: 11, z: -30, rotY: Math.PI / 2, bg: '#1e1b4b', accent: '#fb7185', t1: 'JERSEY HUB', t2: 'FINANCIAL FIBER' },
    { x: -268, y: 12, z: 30, rotY: Math.PI / 2, bg: '#0f172a', accent: '#38bdf8', t1: 'HUDSON 5G', t2: 'HOBOKEN LIVE' },
    // Queens Plaza Hub (Queens Crowd Hub)
    { x: 244, y: 11, z: -210, rotY: Math.PI / 2, bg: '#064e3b', accent: '#34d399', t1: 'QUEENS LIC', t2: 'OPTICAL CORE' },
    { x: 276, y: 12, z: -150, rotY: -Math.PI / 2, bg: '#451a03', accent: '#f59e0b', t1: 'EAST METRO', t2: 'HIGH SPEED NET' },
    // Bronx Broadcast Square (The Bronx Crowd Hub)
    { x: 18, y: 12, z: -294, rotY: 0, bg: '#082f49', accent: '#22d3ee', t1: 'BRONX LIVE', t2: 'BROADCAST TV' },
    { x: -58, y: 11, z: -294, rotY: 0, bg: '#3b0764', accent: '#e879f9', t1: 'BRONX TECH', t2: 'CAMPUS GRID' },
  ];
  for (const bb of billboardSpecs) {
    // Snap every billboard strictly flush onto the nearest host building wall so ZERO billboards ever float in mid-air!
    let host = null;
    let bestD = Infinity;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const fp = buildingFootprints[i];
      const d = Math.hypot(fp.x - bb.x, fp.z - bb.z);
      if (d < bestD) { bestD = d; host = fp; }
    }
    if (!host || bestD > 26) continue;

    const tex = createBillboardTexture(bb.bg, bb.accent, bb.t1, bb.t2);
    const bGrp = new THREE.Group();
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(10.6, 5.2, 0.45),
      matMetalDark
    );
    const faceMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(10.2, 4.8),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    faceMesh.position.z = 0.24;
    bGrp.add(frameMesh, faceMesh);

    // Mount flush onto the wall facing the billboard's target direction
    const cosR = Math.cos(bb.rotY);
    const sinR = Math.sin(bb.rotY);
    let bx = host.x, bz = host.z;
    if (Math.abs(sinR) > 0.7) {
      // Facing +X (east) or -X (west)
      bx = sinR > 0 ? host.maxX + 0.24 : host.minX - 0.24;
      bz = host.z;
    } else {
      // Facing +Z (south) or -Z (north)
      bx = host.x;
      bz = cosR > 0 ? host.maxZ + 0.24 : host.minZ - 0.24;
    }
    bGrp.position.set(bx, Math.min(bb.y, 11.5), bz);
    bGrp.rotation.y = bb.rotY;
    worldGroup.add(bGrp);
  }

  // --- 9b. Park & Plaza Props Placed BEFORE Trees (with propZones[] so trees NEVER overlap fountains/courts!) ---
  const propZones = [];

  function addBasketballCourt(cx, cz) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.27, cz);
    const court = new THREE.Mesh(
      new THREE.BoxGeometry(16, 0.08, 10),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.85 })
    );
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const midLine = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 9.6), lineMat);
    const rimMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
    grp.add(court, midLine);

    for (const sx of [-7.4, 7.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.2, 6), matMetalDark);
      post.position.set(sx, 1.6, 0);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 1.6), lineMat);
      board.position.set(sx - Math.sign(sx) * 0.25, 2.9, 0);
      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 6, 12), rimMat);
      hoop.rotation.x = Math.PI / 2;
      hoop.position.set(sx - Math.sign(sx) * 0.58, 2.55, 0);
      grp.add(post, board, hoop);
    }
    worldGroup.add(grp);
    propZones.push({ x: cx, z: cz, rx: 10.5, rz: 7.5 });
  }

  function addFountain(fx, fz) {
    const grp = new THREE.Group();
    grp.position.set(fx, 0.25, fz);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.5, 0.75, 16), matStoneBridge);
    basin.position.y = 0.38;
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3.7, 3.7, 0.12, 16), matWater);
    pool.position.y = 0.72;
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 2.2, 10), matStoneBridge);
    col.position.y = 1.4;
    const jet = new THREE.Mesh(
      new THREE.ConeGeometry(0.75, 1.4, 8),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.65 })
    );
    jet.position.y = 2.9;
    grp.add(basin, pool, col, jet);
    worldGroup.add(grp);
    colliders.push({ minX: fx - 4.3, maxX: fx + 4.3, minZ: fz - 4.3, maxZ: fz + 4.3 });
    propZones.push({ x: fx, z: fz, rx: 7.2, rz: 7.2 });
  }

  function addFoodStand(sx, sz, rotY = 0) {
    const grp = new THREE.Group();
    grp.position.set(sx, 0.22, sz);
    grp.rotation.y = rotY;
    const cart = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.15, 1.1),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.4 })
    );
    cart.position.y = 0.65;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(2.24, 0.3, 1.14),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.5 })
    );
    stripe.position.y = 0.85;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), matMetal);
    pole.position.y = 1.7;
    const umbrella = new THREE.Mesh(
      new THREE.ConeGeometry(1.75, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 })
    );
    umbrella.position.y = 2.95;
    grp.add(cart, stripe, pole, umbrella);
    worldGroup.add(grp);
    colliders.push({ minX: sx - 1.1, maxX: sx + 1.1, minZ: sz - 0.8, maxZ: sz + 0.8 });
    propZones.push({ x: sx, z: sz, rx: 3.8, rz: 3.8 });
  }

  addBasketballCourt(26, -32);     // Central Park SE Court
  addBasketballCourt(-55, -240);   // Bronx Waterfront Court
  addBasketballCourt(179, 86);     // Brooklyn Bridge Park Court
  addBasketballCourt(265, 142);    // South Brooklyn Park Court
  addBasketballCourt(-295, 186);   // Liberty State NJ Park Court

  addFountain(-60, 148);           // Battery Park Fountain
  addFountain(-24, -32);           // Central Park SW Fountain
  addFountain(-236, -30);          // Hoboken Waterfront Fountain
  addFountain(265, -324);          // Queens North Waterfront Fountain
  addFountain(48, -240);           // Bronx Waterfront Fountain

  addFoodStand(-10.5, 42, Math.PI / 2);
  addFoodStand(10.5, -10.5, 0);
  addFoodStand(-38, 136, 0);
  addFoodStand(-240, 12, Math.PI / 2);
  addFoodStand(-261, -12, Math.PI / 2); // Jersey City Exchange Square
  addFoodStand(184, 52, -Math.PI / 2);
  addFoodStand(244, -192, Math.PI / 2); // Queens Plaza Hub
  addFoodStand(28, -248, 0);            // Bronx Broadcast Square

  // --- 9c. Outer-Borough Urban Infill Facilities (Tennis Courts, EV/Gas Stations, Parking Lots, Street Markets & Tower Cranes!) ---
  const matTennisBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.82 });
  const matTennisGreen = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.84 });
  const matEvCanopy = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.18 });
  const matEvTrim = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const matCraneYellow = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.35 });
  const matLotAsphalt = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.9 });
  const matParkedGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.78 });
  const parkedCarColors = [0x94a3b8, 0x991b1b, 0x1e3a8a, 0x27272a, 0xfacc15, 0x0f766e];

  function addTennisCourt(cx, cz) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.27, cz);
    const outer = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.08, 11.4), matTennisGreen);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.10, 8.2), matTennisBlue);
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    for (const lz of [-4.05, 4.05]) {
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.12, 0.1), lineMat);
      sideL.position.z = lz; grp.add(sideL);
    }
    for (const lx of [-7.25, -3.6, 3.6, 7.25]) {
      const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 8.2), lineMat);
      baseL.position.x = lx; grp.add(baseL);
    }
    const srvCenter = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 0.1), lineMat);
    grp.add(outer, inner, srvCenter);

    const netMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 8.8), matChainLink);
    netMesh.position.y = 0.54;
    const netTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 8.9), lineMat);
    netTop.position.y = 1.02;
    for (const nz of [-4.45, 4.45]) {
      const np = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.12, 6), matMetalDark);
      np.position.set(0, 0.56, nz); grp.add(np);
    }
    const umpSeat = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.75), matTennisBlue);
    umpSeat.position.set(0, 1.55, -5.0);
    const umpLegs = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.65), matMetal);
    umpLegs.position.set(0, 0.78, -5.0);
    grp.add(netMesh, netTop, umpSeat, umpLegs);

    for (const sx of [-8.8, 8.8]) {
      const fence = new THREE.Mesh(new THREE.PlaneGeometry(11.2, 2.6), matChainLink);
      fence.rotation.y = Math.PI / 2;
      fence.position.set(sx, 1.35, 0);
      grp.add(fence);
      for (const fz of [-5.5, 0, 5.5]) {
        const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 6), matMetalDark);
        fp.position.set(sx, 1.35, fz); grp.add(fp);
      }
    }
    worldGroup.add(grp);
    propZones.push({ x: cx, z: cz, rx: 10.8, rz: 7.8 });
  }

  function addGasEvStation(cx, cz, rotY = 0) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.25, cz);
    grp.rotation.y = rotY;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.12, 11.0), matLotAsphalt);
    const evBayMat = new THREE.MeshBasicMaterial({ color: 0x16a34a });
    for (const bx of [-3.4, -1.0, 1.4]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 3.6), evBayMat);
      bay.position.set(bx, 0.01, 2.3); grp.add(bay);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.65, 6.8), matEvCanopy);
    canopy.position.set(-1.0, 4.45, 0);
    canopy.castShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(12.38, 0.22, 6.98), matEvTrim);
    trim.position.set(-1.0, 4.48, 0);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.55, 0.16), new THREE.MeshBasicMaterial({ color: 0x0284c7 }));
    signBoard.position.set(-1.0, 4.95, 3.45);
    grp.add(pad, canopy, trim, signBoard);

    for (const [px, pz] of [[-5.8, -2.3], [-5.8, 2.3], [3.8, -2.3], [3.8, 2.3]]) {
      const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 4.3, 10), matEvCanopy);
      pil.position.set(px, 2.2, pz);
      const baseBumper = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.45, 10), matCraneYellow);
      baseBumper.position.set(px, 0.25, pz);
      grp.add(pil, baseBumper);
    }
    for (const dx of [-3.4, -1.0, 1.4]) {
      const island = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 2.0), matPromenadeStone);
      island.position.set(dx, 0.14, 0);
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.82, 1.85, 0.58), matCabinet);
      pump.position.set(dx, 1.05, 0);
      const screen = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.42, 0.62), matEvTrim);
      screen.position.set(dx, 1.45, 0);
      for (const bz of [-0.82, 0.82]) {
        const bol = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.85, 8), matCraneYellow);
        bol.position.set(dx, 0.52, bz); grp.add(bol);
      }
      grp.add(island, pump, screen);
    }
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.15, 5.6), matPromSeawall);
    kiosk.position.set(5.6, 1.62, 0);
    kiosk.castShadow = true;
    const kioskWin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 4.2), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    kioskWin.position.set(3.76, 1.45, 0);
    const kioskAwning = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 4.8), new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
    kioskAwning.position.set(3.45, 2.55, 0);
    const kioskAc = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.65, 1.4), matMetal);
    kioskAc.position.set(5.6, 3.5, -1.1);
    grp.add(kiosk, kioskWin, kioskAwning, kioskAc);
    worldGroup.add(grp);
    colliders.push({ minX: cx - 7.5, maxX: cx + 7.5, minZ: cz - 5.4, maxZ: cz + 5.4 });
    propZones.push({ x: cx, z: cz, rx: 9.8, rz: 7.8 });
  }

  function addParkingLot(cx, cz, cols = 4) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.25, cz);
    const lotW = cols * 4.0 + 3.6;
    const lotD = 12.6;
    const base = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.1, lotD), matLotAsphalt);
    grp.add(base);
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.9 });
    const wheelGeoP = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 10);
    wheelGeoP.rotateZ(Math.PI / 2);
    const headMatP = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
    const tailMatP = new THREE.MeshBasicMaterial({ color: 0x991b1b });

    const booth = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.75, 1.1), matEvCanopy);
    booth.position.set(-lotW * 0.5 + 0.9, 0.92, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 3.2), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    arm.position.set(-lotW * 0.5 + 1.4, 1.05, 1.9);
    const lPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 6.8, 6), matMetalDark);
    lPole.position.set(0, 3.4, 0);
    const lHead = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.45), new THREE.MeshBasicMaterial({ color: 0xfef3c7 }));
    lHead.position.set(0, 6.85, 0);
    grp.add(booth, arm, lPole, lHead);

    for (let i = 0; i <= cols; i++) {
      const sx = -lotW * 0.5 + 1.8 + i * 4.0;
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 4.8), stripeMat);
      line.position.set(sx, 0.03, -3.1);
      const line2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 4.8), stripeMat);
      line2.position.set(sx, 0.03, 3.1);
      grp.add(line, line2);
      if (i < cols) {
        for (const [rowZ, seed] of [[-3.1, i * 3 + 1], [3.1, i * 5 + 2]]) {
          if ((seed + Math.round(cx)) % 4 === 0) continue;
          const cxCar = sx + 2.0;
          const cMat = new THREE.MeshStandardMaterial({
            color: parkedCarColors[(seed + Math.abs(Math.round(cz))) % parkedCarColors.length],
            roughness: 0.28,
            metalness: 0.38,
          });
          const car = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 3.95), cMat);
          car.position.set(cxCar, 0.58, rowZ);
          car.castShadow = true;
          const cab = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.52, 1.95), matParkedGlass);
          cab.position.set(cxCar, 1.12, rowZ - 0.12);
          const hl = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 0.08), headMatP);
          hl.position.set(cxCar, 0.62, rowZ + 1.98);
          const tl = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.16, 0.08), tailMatP);
          tl.position.set(cxCar, 0.62, rowZ - 1.98);
          grp.add(car, cab, hl, tl);
          for (const [wx, wz] of [[-0.92, 1.2], [0.92, 1.2], [-0.92, -1.2], [0.92, -1.2]]) {
            const wh = new THREE.Mesh(wheelGeoP, tireMat);
            wh.position.set(cxCar + wx, 0.34, rowZ + wz);
            grp.add(wh);
          }
        }
      }
    }
    worldGroup.add(grp);
    colliders.push({ minX: cx - lotW * 0.5, maxX: cx + lotW * 0.5, minZ: cz - lotD * 0.5, maxZ: cz + lotD * 0.5 });
    propZones.push({ x: cx, z: cz, rx: lotW * 0.5 + 2.2, rz: lotD * 0.5 + 2.2 });
  }

  function addStreetMarket(cx, cz) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.25, cz);
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.12, 11.0), matPromenadeStone);
    grp.add(plaza);
    const tentCols = [0xef4444, 0x0ea5e9, 0xf59e0b, 0x10b981];
    const crateCols = [0xf97316, 0x84cc16, 0xfacc15, 0xec4899];

    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    for (let bx = -7.2; bx <= 7.2; bx += 2.4) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), bulbMat);
      bulb.position.set(bx, 3.35, 0.2);
      grp.add(bulb);
    }

    for (let i = 0; i < 4; i++) {
      const tx = -6.3 + i * 4.2;
      const tentTop = new THREE.Mesh(new THREE.ConeGeometry(2.0, 0.95, 4), new THREE.MeshStandardMaterial({ color: tentCols[i], roughness: 0.6 }));
      tentTop.rotation.y = Math.PI / 4;
      tentTop.position.set(tx, 2.78, -2.4);
      tentTop.castShadow = true;
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 2.8), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 }));
      fascia.position.set(tx, 2.26, -2.4);
      const counter = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.95, 1.15), matRailCap);
      counter.position.set(tx, 0.52, -2.4);
      grp.add(tentTop, fascia, counter);
      for (let c = -1; c <= 1; c++) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.28, 0.55), new THREE.MeshStandardMaterial({ color: crateCols[(i + c + 4) % 4] }));
        crate.position.set(tx + c * 0.78, 1.12, -2.4);
        grp.add(crate);
      }
      for (const [px, pz] of [[-1.18, -3.45], [1.18, -3.45], [-1.18, -1.35], [1.18, -1.35]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6), matMetal);
        leg.position.set(tx + px, 1.2, pz);
        grp.add(leg);
      }
    }
    for (let u = 0; u < 3; u++) {
      const ux = -4.8 + u * 4.8;
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.88, 0.12, 12), matRailCap);
      tbl.position.set(ux, 0.82, 2.5);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 6), matMetal);
      pole.position.set(ux, 1.32, 2.5);
      const umb = new THREE.Mesh(new THREE.ConeGeometry(1.5, 0.55, 8), new THREE.MeshStandardMaterial({ color: tentCols[(u + 1) % 4], roughness: 0.6 }));
      umb.position.set(ux, 2.7, 2.5);
      grp.add(tbl, pole, umb);
      for (const [chx, chz] of [[-1.15, 0], [1.15, 0], [0, -1.15], [0, 1.15]]) {
        const chair = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.42), matCabinet);
        chair.position.set(ux + chx, 0.28, 2.5 + chz);
        grp.add(chair);
      }
    }
    worldGroup.add(grp);
    colliders.push({ minX: cx - 8.8, maxX: cx + 8.8, minZ: cz - 4.8, maxZ: cz - 0.5 });
    propZones.push({ x: cx, z: cz, rx: 11.2, rz: 7.4 });
  }

  function addConstructionSite(cx, cz) {
    const grp = new THREE.Group();
    grp.position.set(cx, 0.25, cz);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.24, 11.6), matPromSeawall);
    grp.add(slab);

    for (let bx = -6.0; bx <= 6.0; bx += 2.4) {
      const bar = new THREE.Mesh(
        new THREE.BoxGeometry(1.85, 0.85, 0.42),
        new THREE.MeshStandardMaterial({ color: (Math.round(bx) % 2 === 0) ? 0xef4444 : 0xf8fafc, roughness: 0.7 })
      );
      bar.position.set(bx, 0.48, 5.4);
      grp.add(bar);
    }

    for (const fy of [3.2, 6.4, 9.6]) {
      const fl = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.28, 7.2), matPromenadeStone);
      fl.position.set(-1.6, fy, -0.5);
      grp.add(fl);
    }
    for (const px of [-6.2, -1.6, 3.0]) {
      for (const pz of [-3.8, 2.8]) {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 11.2, 0.42), matMetalDark);
        col.position.set(px, 5.6, pz);
        grp.add(col);
      }
    }
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.4, 2.1), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 }));
    trailer.position.set(-4.2, 1.32, 3.8);
    grp.add(trailer);

    const tx = 5.4; const tz = -3.0;
    for (const [lx, lz] of [[-0.55, -0.55], [0.55, -0.55], [0.55, 0.55], [-0.55, 0.55]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 28, 0.14), matCraneYellow);
      leg.position.set(tx + lx, 14.0, tz + lz);
      leg.castShadow = true;
      grp.add(leg);
    }
    for (let y = 2.0; y <= 27.0; y += 2.5) {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.12, 1.22), matCraneYellow);
      ring.position.set(tx, y, tz);
      grp.add(ring);
    }
    const jibTop = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.18, 0.85), matCraneYellow);
    jibTop.position.set(0.6, 28.2, tz);
    const jibBot = new THREE.Mesh(new THREE.BoxGeometry(21.5, 0.18, 0.95), matCraneYellow);
    jibBot.position.set(0.6, 27.2, tz);
    const counterWt = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.4, 1.5), matPromSeawall);
    counterWt.position.set(9.4, 27.8, tz);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.85, 1.65), matEvCanopy);
    cab.position.set(4.5, 26.2, tz + 1.15);
    const craneBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), summitBeaconMat);
    craneBeacon.position.set(tx, 29.8, tz);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 11.0, 6), matMetalDark);
    cable.position.set(-5.8, 22.0, tz);
    const hookLoad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.55, 1.2), matMetal);
    hookLoad.position.set(-5.8, 16.5, tz);
    grp.add(jibTop, jibBot, counterWt, cab, craneBeacon, cable, hookLoad);

    worldGroup.add(grp);
    colliders.push({ minX: cx - 7.3, maxX: cx + 7.3, minZ: cz - 5.6, maxZ: cz + 5.6 });
    propZones.push({ x: cx, z: cz, rx: 9.8, rz: 8.2 });
  }

  // Place Urban Infill Facilities across ALL 4 Outer Boroughs (Zero Overlap with Roads/Buildings/Existing Courts!)
  addTennisCourt(212, -324);          // Queens North Recreation Park
  addTennisCourt(212, 142);           // South Brooklyn Park
  addTennisCourt(-328, -246);         // Fort Lee North NJ Park

  addGasEvStation(-114, -342, 0);     // The Bronx North EV & Service Station
  addGasEvStation(326, -324, 0);      // Queens North-East EV & Service Station
  addGasEvStation(-252, 186, 0);      // Liberty State NJ EV & Service Station

  addParkingLot(326, 142, 4);         // South Brooklyn Commuter Parking Lot
  addParkingLot(76, -342, 4);         // The Bronx North-East Parking Lot
  addParkingLot(-266, -246, 4);       // Fort Lee NJ Commuter Parking Lot

  addStreetMarket(-108, -240);        // The Bronx South-West Open-Air Market
  addStreetMarket(-332, 186);         // Liberty State NJ Waterfront Market
  addStreetMarket(184, -324);         // Queens North-West Street Market

  addConstructionSite(296, -324);     // Queens North High-Rise Construction + Tower Crane
  addConstructionSite(296, 142);      // South Brooklyn High-Rise Construction + Tower Crane

  // --- 10. Instanced Trees with Strict Road, Bridge & Building Clearance Guard ---
  function isOnRoadOrBridge(tx, tz, margin = 2.4) {
    const roadHalf = 8.2 + margin;
    // Check all 5 bridges + approaches
    for (let i = 0; i < BRIDGES.length; i++) {
      const b = BRIDGES[i];
      const along = b.axis === 'x' ? tx : tz;
      const perp = b.axis === 'x' ? tz : tx;
      if (Math.abs(perp - b.cross) <= b.halfW + margin + 1.2 && along >= b.start - 14 && along <= b.end + 14) {
        return true;
      }
    }
    // Manhattan roads
    if (tx >= -145 && tx <= 95 && tz >= -165 && tz <= 165) {
      if (AVENUES.some((ax) => Math.abs(tx - ax) < roadHalf) && !(Math.abs(tx) < 12 && tz > -114 && tz < -6)) return true;
      if (STREETS.some((sz) => Math.abs(tz - sz) < roadHalf) && !(Math.abs(tz + 60) < 12 && tx > -54 && tx < 54)) return true;
      if (Math.abs(tx) < roadHalf && tz <= -120) return true; // Harlem Bridge approach
    }
    // Brooklyn & Queens roads
    if (tx >= 165 && tx <= 365 && tz >= -340 && tz <= 155) {
      if (EAST_AVENUES.some((ax) => Math.abs(tx - ax) < roadHalf)) return true;
      if (EAST_STREETS.some((sz) => Math.abs(tz - sz) < roadHalf)) return true;
    }
    // New Jersey roads
    if (tx >= -365 && tx <= -225 && tz >= -260 && tz <= 200) {
      if (NJ_AVENUES.some((ax) => Math.abs(tx - ax) < roadHalf)) return true;
      if (NJ_STREETS.some((sz) => Math.abs(tz - sz) < roadHalf)) return true;
    }
    // The Bronx ordered grid roads (z = -260 & -320, x = -120, -60, 0, 60)
    if (tx >= -155 && tx <= 115 && tz >= -355 && tz <= -225) {
      if (Math.abs(tz + 260) < roadHalf || Math.abs(tz + 320) < roadHalf) return true;
      if (tz >= -328 && tz <= -252 && BRONX_AVENUES.some((ax) => Math.abs(tx - ax) < roadHalf)) return true;
      if (Math.abs(tx) < roadHalf && tz >= -270) return true;
    }
    // Building footprints
    for (let i = 0; i < buildingFootprints.length; i++) {
      const fp = buildingFootprints[i];
      if (tx >= fp.minX - 1.5 && tx <= fp.maxX + 1.5 && tz >= fp.minZ - 1.5 && tz <= fp.maxZ + 1.5) return true;
    }
    return false;
  }

  function addTree(tx, tz) {
    if (isOnRoadOrBridge(tx, tz, 2.5)) return;
    // Never overlap fountains, basketball courts, or food stands!
    for (let i = 0; i < propZones.length; i++) {
      const z = propZones[i];
      if (Math.abs(tx - z.x) < z.rx && Math.abs(tz - z.z) < z.rz) return;
    }
    // Enforce minimum 4.4m spacing so trees never clip into each other
    for (let i = 0; i < treePositions.length; i++) {
      const dx = tx - treePositions[i][0];
      const dz = tz - treePositions[i][1];
      if (dx * dx + dz * dz < 19.36) return;
    }
    treePositions.push([tx, tz, 0.85 + rand() * 0.45]);
    colliders.push({ minX: tx - 0.52, maxX: tx + 0.52, minZ: tz - 0.52, maxZ: tz + 0.52 });
  }

  // Central Park (rich urban forest, clear of paths & lake)
  for (let i = 0; i < 82; i++) {
    const tx = -45 + rand() * 90;
    const tz = -106 + rand() * 92;
    if (Math.abs(tx) < 5.8 || Math.abs(tz + 60) < 5.8) continue;
    if (tx > -39 && tx < -5 && tz > -91 && tz < -65) continue;
    if (Math.hypot(tx - 16, tz + 15) < 5.5 || Math.hypot(tx - 20, tz + 50) < 5.5) continue;
    addTree(tx, tz);
  }

  // Hudson West Promenade (tree-lined waterfront)
  for (let z = -152; z <= 152; z += 11) {
    if (Math.abs(z + 50) < 7 || Math.abs(z - 20) < 8 || Math.abs(z - 90) < 7) continue; // skip piers & N8
    addTree(-136 - (z % 2 === 0 ? 4 : 0), z);
  }

  // Battery Park South Grove (lush park facing Liberty Island)
  for (let i = 0; i < 36; i++) {
    const bx = -132 + rand() * 116;
    const bz = 136 + rand() * 24;
    if (Math.hypot(bx + 10.2, bz - 136) < 6) continue;
    addTree(bx, bz);
  }

  // Upper Manhattan North Edge Greenery (only on far northern strip z=-160, never near z=-120 road!)
  for (let x = -128; x <= 84; x += 14) {
    addTree(x, -160);
  }

  // Manhattan East Waterfront (between buildings & East River, clear of bridges z=0 and z=120)
  for (let z = -154; z <= 154; z += 12) {
    if (Math.abs(z) < 14 || Math.abs(z - 120) < 14) continue;
    addTree(92.2, z);
  }

  // Brooklyn Bridge Park Dense Grove (East River waterfront)
  for (let i = 0; i < 34; i++) {
    const bx = 169 + rand() * 19;
    const bz = 14 + rand() * 94;
    if (Math.hypot(bx - 186, bz - 32) < 6) continue;
    addTree(bx, bz);
  }

  // Roosevelt Island & Governors Island greenery
  for (let z = -96; z <= -28; z += 11) {
    addTree(130 + (z % 2 === 0 ? 3 : -3), z);
  }
  for (let a = 0; a < 10; a++) {
    const ang = (a / 10) * Math.PI * 2;
    addTree(-55 + Math.cos(ang) * 20, 238 + Math.sin(ang) * 20);
  }
  // New Jersey Waterfront Park & Bronx Waterfront Park trees
  for (let z = -104; z <= 44; z += 12) {
    addTree(-236, z);
  }
  for (let z = -238; z <= -138; z += 14) {
    addTree(-236, z);
  }
  for (let z = 78; z <= 180; z += 14) {
    addTree(-236, z);
  }
  for (let x = -135; x <= 95; x += 16) {
    if (Math.abs(x) < 14) continue;
    addTree(x, -240);
  }
  // Fill new outer parks (Queens North, South Brooklyn, Fort Lee NJ, Liberty State NJ)
  for (let x = 180; x <= 350; x += 14) {
    addTree(x, -326);
    addTree(x + 6, 144);
  }
  for (const x of [-352, -320, -288, -256, -240]) {
    addTree(x, -248);
    addTree(x + 5, 186);
  }

  // Interspersed Urban Street Trees along Sidewalk Curbs in Manhattan & All Outer Boroughs (zero road/building overlap!)
  for (let i = 0; i < buildingFootprints.length; i++) {
    const bf = buildingFootprints[i];
    const bw = bf.maxX - bf.minX;
    const bd = bf.maxZ - bf.minZ;
    if (bw < 10 || bd < 10) continue;
    const corners = [
      [bf.minX - 2.6, bf.minZ - 2.6],
      [bf.maxX + 2.6, bf.maxZ + 2.6],
      [bf.minX - 2.6, bf.maxZ + 2.6],
      [bf.maxX + 2.6, bf.minZ - 2.6],
    ];
    for (let c = 0; c < corners.length; c++) {
      if ((i + c) % 2 !== 0) continue;
      const [tx, tz] = corners[c];
      addTree(tx, tz, 0.68 + ((i + c) % 3) * 0.08);
    }
  }

  // --- Strict Land & Mission-Door Protection Helpers (ZERO lamps in water, ZERO props/trees blocking entrances!) ---
  function isOnSolidCityLand(x, z, margin = 1.8) {
    // Reject Central Park Pond water area
    if (x > -37.8 && x < -6.2 && z > -89.8 && z < -66.2) return false;
    // Manhattan
    if (x >= -145 + margin && x <= 95 - margin && z >= -165 + margin && z <= 165 - margin) return true;
    // Brooklyn & Queens
    if (x >= 165 + margin && x <= 365 - margin && z >= -340 + margin && z <= 155 - margin) return true;
    // New Jersey
    if (x >= -365 + margin && x <= -225 - margin && z >= -260 + margin && z <= 200 - margin) return true;
    // The Bronx
    if (x >= -155 + margin && x <= 115 - margin && z >= -355 + margin && z <= -225 - margin) return true;
    return false;
  }

  // Pre-compute exact entrance aprons for all 6 Enterable Mission Buildings so NO lamp/tree/prop EVER blocks a door!
  const missionDoorZones = [];
  const earlyDoorSpecs = [
    { approxX: -80, approxZ: -79.5, face: 'east' },
    { approxX: -80, approxZ: 79.5,  face: 'east' },
    { approxX: 82,  approxZ: -20,   face: 'west' },
    { approxX: 228, approxZ: 78,    face: 'west' },
    { approxX: -282, approxZ: -30,  face: 'east' },
    { approxX: 55,  approxZ: -308,  face: 'south' },
  ];
  for (const ds of earlyDoorSpecs) {
    let host = buildingFootprints[0];
    let bestD = Infinity;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const fp = buildingFootprints[i];
      const d = Math.hypot(fp.x - ds.approxX, fp.z - ds.approxZ);
      if (d < bestD) { bestD = d; host = fp; }
    }
    if (host) {
      const isSouth = ds.face === 'south';
      const outDirX = isSouth ? 0 : (ds.face === 'east' ? 1 : -1);
      const outDirZ = isSouth ? 1 : 0;
      const dx = isSouth ? host.x : (ds.face === 'east' ? host.maxX : host.minX);
      const dz = isSouth ? host.maxZ : host.z;
      missionDoorZones.push({ x: dx + outDirX * 2.8, z: dz + outDirZ * 2.8, r: 7.2 });
      missionDoorZones.push({ x: dx, z: dz, r: 5.5 });
    }
  }

  function isDoorClear(x, z, extraRad = 0) {
    for (let i = 0; i < missionDoorZones.length; i++) {
      const dz = missionDoorZones[i];
      const lim = dz.r + extraRad;
      if ((x - dz.x) * (x - dz.x) + (z - dz.z) * (z - dz.z) < lim * lim) return false;
    }
    return true;
  }

  // Prune any tree that landed too close to a mission building door or Central Park Pond
  for (let i = treePositions.length - 1; i >= 0; i--) {
    const [tx, tz] = treePositions[i];
    if (!isDoorClear(tx, tz, 1.5) || (tx > -38.5 && tx < -5.5 && tz > -90.5 && tz < -65.5)) {
      treePositions.splice(i, 1);
    }
  }

  // Extra Street Lamps across Darker Outer Boroughs & Waterfronts (strictly filtered to solid land + clear of doors!)
  for (const bx of [-90, -30, 30, 81, 230, 290, 346, -282, -342]) {
    for (const bz of [-270, -210, -150, -90, -30, 30, 90, 150]) {
      lampPositions.push([bx - 20.5, bz], [bx + 20.5, bz], [bx, bz - 20.5], [bx, bz + 20.5]);
    }
  }
  for (const bx of [-90, -30, 30, 90]) {
    lampPositions.push([bx - 19, -270], [bx + 19, -310], [bx, -330], [bx, -248]);
  }
  for (let z = -150; z <= 150; z += 30) {
    lampPositions.push([-140, z], [90, z], [-234, z], [172, z]);
  }
  for (let x = -130; x <= 90; x += 28) {
    lampPositions.push([x, 146], [x, -156]);
  }

  // Back-Lit 3-Tier Layered Foliage Material (vertical AO + golden subsurface sun glow through leaves!)
  function makeBacklitFoliageMat(rough) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough, metalness: 0.02 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uSunDir = waterUniforms.uSunDir;
      shader.uniforms.uSunCol = waterUniforms.uSunColor;
      shader.uniforms.uNight = waterUniforms.uNightFactor;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vFolWorldPos;\nvarying float vFolLocalY;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFolLocalY = position.y;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFolWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 uSunDir;\nuniform vec3 uSunCol;\nuniform float uNight;\nvarying vec3 vFolWorldPos;\nvarying float vFolLocalY;')
        .replace(
          '#include <dithering_fragment>',
          `
          // Vertical canopy AO (darker underside -> bright sun-kissed crown) + golden back-lit leaf translucency!
          float crownGrad = mix(0.62, 1.18, clamp((vFolLocalY + 1.8) / 3.6, 0.0, 1.0));
          vec3 vDir = normalize(vFolWorldPos - cameraPosition);
          float backLit = pow(max(dot(vDir, normalize(uSunDir)), 0.0), 4.0) * (1.0 - uNight * 0.85);
          gl_FragColor.rgb = gl_FragColor.rgb * crownGrad + gl_FragColor.rgb * uSunCol * backLit * 0.72;
          #include <dithering_fragment>
          `
        );
    };
    return m;
  }

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.26, 0.42, 2.8, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.92 }),
    treePositions.length
  );
  // Smooth multi-tier layered canopy (higher subdivision + back-lit translucency shader!)
  const crownLowerInst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.82, 1),
    makeBacklitFoliageMat(0.84),
    treePositions.length
  );
  const crownUpperInst = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.28, 1),
    makeBacklitFoliageMat(0.80),
    treePositions.length
  );
  trunkInst.castShadow = true;
  crownLowerInst.castShadow = true;
  crownUpperInst.castShadow = true;

  const foliagePalette = [
    new THREE.Color(0x2d6a38), // Deep forest green
    new THREE.Color(0x3f8f47), // Vibrant park green
    new THREE.Color(0x528f44), // Warm summer olive
    new THREE.Color(0xd99b26), // Central Park autumn gold
  ];

  treePositions.forEach(([tx, tz, sc], i) => {
    dummy.position.set(tx, 1.35 * sc, tz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const nCol = noise2D(tx * 0.08, tz * 0.08);
    const colIdx = nCol > 0.78 ? 3 : nCol > 0.5 ? 1 : nCol > 0.25 ? 2 : 0;
    const col = foliagePalette[colIdx];

    dummy.position.set(tx, 3.25 * sc, tz);
    dummy.rotation.set((i % 3) * 0.25, (i % 7) * 0.45, 0);
    dummy.scale.set(sc * 1.05, sc * 0.88, sc * 1.05);
    dummy.updateMatrix();
    crownLowerInst.setMatrixAt(i, dummy.matrix);
    crownLowerInst.setColorAt(i, col);

    dummy.position.set(tx + Math.sin(i) * 0.3 * sc, 4.45 * sc, tz + Math.cos(i) * 0.3 * sc);
    dummy.rotation.set(0.3, (i % 5) * 0.6, 0.2);
    dummy.scale.set(sc * 0.95, sc * 0.9, sc * 0.95);
    dummy.updateMatrix();
    crownUpperInst.setMatrixAt(i, dummy.matrix);
    crownUpperInst.setColorAt(i, col);
  });
  if (crownLowerInst.instanceColor) crownLowerInst.instanceColor.needsUpdate = true;
  if (crownUpperInst.instanceColor) crownUpperInst.instanceColor.needsUpdate = true;
  worldGroup.add(trunkInst, crownLowerInst, crownUpperInst);

  // Instanced Park Benches along Central Park paths & Battery Park
  const benchCoords = [
    [-4.2, -84, Math.PI / 2], [4.2, -84, -Math.PI / 2],
    [-4.2, -36, Math.PI / 2], [4.2, -36, -Math.PI / 2],
    [-28, -55.8, 0], [28, -55.8, 0],
    [-80, 138, 0], [-50, 138, 0], [-25, 138, 0],
    [172, 42, -Math.PI / 2], [172, 78, -Math.PI / 2],
  ];
  const benchSeatInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 0.16, 0.65),
    matWoodPier,
    benchCoords.length
  );
  const benchBackInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(2.1, 0.45, 0.12),
    matWoodPier,
    benchCoords.length
  );
  benchCoords.forEach(([bx, bz, rot], i) => {
    dummy.position.set(bx, 0.56, bz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    benchSeatInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(bx - Math.sin(rot) * 0.28, 0.85, bz - Math.cos(rot) * 0.28);
    dummy.updateMatrix();
    benchBackInst.setMatrixAt(i, dummy.matrix);
  });
  worldGroup.add(benchSeatInst, benchBackInst);

  // --- 11. Instanced NYC Gooseneck Street Lamps + Night Light Pools + Traffic Signal Poles ---
  const lampBulbMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

  // Soft radial light pool texture for warm sidewalk glow at sunset/night
  const poolCanvas = document.createElement('canvas');
  poolCanvas.width = 64;
  poolCanvas.height = 64;
  const pCtx = poolCanvas.getContext('2d');
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 224, 130, 0.95)');
  pGrad.addColorStop(0.5, 'rgba(255, 196, 80, 0.35)');
  pGrad.addColorStop(1, 'rgba(255, 180, 60, 0.0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const poolTex = new THREE.CanvasTexture(poolCanvas);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: poolTex,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  // Strictly filter EVERY streetlamp: MUST be on solid island land, NOT on roads/bridges, NOT inside buildings, NOT blocking doors, and well-spaced!
  const validLamps = [];
  for (let i = 0; i < lampPositions.length; i++) {
    const [lx, lz] = lampPositions[i];
    if (!isOnSolidCityLand(lx, lz, 2.4)) continue;
    if (isOnRoadOrBridge(lx, lz, 0.9)) continue;
    if (!isDoorClear(lx, lz, 0.8)) continue;
    let blocked = false;
    for (let b = 0; b < buildingFootprints.length; b++) {
      const bf = buildingFootprints[b];
      if (lx >= bf.minX - 0.85 && lx <= bf.maxX + 0.85 && lz >= bf.minZ - 0.85 && lz <= bf.maxZ + 0.85) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (let j = 0; j < validLamps.length; j++) {
      const dx = lx - validLamps[j][0];
      const dz = lz - validLamps[j][1];
      if (dx * dx + dz * dz < 16.0) { blocked = true; break; }
    }
    if (!blocked) validLamps.push([lx, lz]);
  }
  const poleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.11, 0.16, 6.2, 6),
    matMetalDark,
    validLamps.length
  );
  const armInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.4, 0.14, 0.14),
    matMetalDark,
    validLamps.length
  );
  const bulbInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.55, 0.26, 0.42),
    lampBulbMat,
    validLamps.length
  );
  const poolGeo = new THREE.PlaneGeometry(8.8, 8.8);
  poolGeo.rotateX(-Math.PI / 2);
  const lampPoolInst = new THREE.InstancedMesh(poolGeo, lampPoolMat, validLamps.length);

  validLamps.forEach(([lx, lz], i) => {
    const dir = lx < 0 ? 1 : -1;
    dummy.position.set(lx, 3.2, lz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + dir * 0.65, 6.25, lz);
    dummy.updateMatrix();
    armInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + dir * 1.25, 6.1, lz);
    dummy.updateMatrix();
    bulbInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(lx + dir * 1.25, 0.26, lz);
    dummy.updateMatrix();
    lampPoolInst.setMatrixAt(i, dummy.matrix);

    colliders.push({ minX: lx - 0.22, maxX: lx + 0.22, minZ: lz - 0.22, maxZ: lz + 0.22 });
  });
  worldGroup.add(poleInst, armInst, bulbInst, lampPoolInst);

  // Instanced Realistic 3-Lens Traffic Signal Poles (Red Top / Yellow Mid / Green Bottom, N-S & E-W across all boroughs!)
  const signalCoords = [];
  for (const ax of AVENUES) {
    for (const sz of STREETS) {
      if (ax === 0 && sz === -60) continue;
      const sx = ax + 8.6;
      const szPos = sz + 7.6;
      if (!isOnRoadOrBridge(sx, szPos, 0.1)) signalCoords.push([sx, szPos]);
    }
  }
  for (const ax of EAST_AVENUES) {
    for (const sz of [-240, -180, -120, -60, 0, 60, 120]) {
      const sx = ax + 8.6;
      const szPos = sz + 7.6;
      if (!isOnRoadOrBridge(sx, szPos, 0.1)) signalCoords.push([sx, szPos]);
    }
  }
  for (const ax of NJ_AVENUES) {
    for (const sz of [-180, -120, -60, 0, 60, 120]) {
      const sx = ax + 8.6;
      const szPos = sz + 7.6;
      if (!isOnRoadOrBridge(sx, szPos, 0.1)) signalCoords.push([sx, szPos]);
    }
  }
  for (const ax of BRONX_AVENUES) {
    for (const sz of BRONX_STREETS) {
      const sx = ax + 8.6;
      const szPos = sz + 7.6;
      if (!isOnRoadOrBridge(sx, szPos, 0.1)) signalCoords.push([sx, szPos]);
    }
  }

  const signalPoleInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.12, 0.16, 5.5, 6),
    matMetalDark,
    signalCoords.length
  );
  const signalHeadInst = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.52, 1.42, 0.52),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 }),
    signalCoords.length
  );

  // Separate Red / Yellow / Green lens materials for N-S and E-W directions
  const sigNsRedMat = new THREE.MeshBasicMaterial({ color: 0x3b0d0d });
  const sigNsYelMat = new THREE.MeshBasicMaterial({ color: 0x3b310a });
  const sigNsGrnMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const sigEwRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const sigEwYelMat = new THREE.MeshBasicMaterial({ color: 0x3b310a });
  const sigEwGrnMat = new THREE.MeshBasicMaterial({ color: 0x0b3b1e });

  const lensNsGeo = new THREE.BoxGeometry(0.28, 0.28, 0.56);
  const lensEwGeo = new THREE.BoxGeometry(0.56, 0.28, 0.28);

  const sigNsRedInst = new THREE.InstancedMesh(lensNsGeo, sigNsRedMat, signalCoords.length);
  const sigNsYelInst = new THREE.InstancedMesh(lensNsGeo, sigNsYelMat, signalCoords.length);
  const sigNsGrnInst = new THREE.InstancedMesh(lensNsGeo, sigNsGrnMat, signalCoords.length);
  const sigEwRedInst = new THREE.InstancedMesh(lensEwGeo, sigEwRedMat, signalCoords.length);
  const sigEwYelInst = new THREE.InstancedMesh(lensEwGeo, sigEwYelMat, signalCoords.length);
  const sigEwGrnInst = new THREE.InstancedMesh(lensEwGeo, sigEwGrnMat, signalCoords.length);

  signalCoords.forEach(([sx, sz], i) => {
    dummy.position.set(sx, 2.75, sz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    signalPoleInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 5.2, sz);
    dummy.updateMatrix();
    signalHeadInst.setMatrixAt(i, dummy.matrix);

    // Top = Red (5.58), Middle = Yellow (5.20), Bottom = Green (4.82)
    dummy.position.set(sx, 5.58, sz);
    dummy.updateMatrix();
    sigNsRedInst.setMatrixAt(i, dummy.matrix);
    sigEwRedInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 5.20, sz);
    dummy.updateMatrix();
    sigNsYelInst.setMatrixAt(i, dummy.matrix);
    sigEwYelInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(sx, 4.82, sz);
    dummy.updateMatrix();
    sigNsGrnInst.setMatrixAt(i, dummy.matrix);
    sigEwGrnInst.setMatrixAt(i, dummy.matrix);

    colliders.push({ minX: sx - 0.22, maxX: sx + 0.22, minZ: sz - 0.22, maxZ: sz + 0.22 });
  });
  worldGroup.add(
    signalPoleInst,
    signalHeadInst,
    sigNsRedInst,
    sigNsYelInst,
    sigNsGrnInst,
    sigEwRedInst,
    sigEwYelInst,
    sigEwGrnInst
  );

  // --- 11a-extra. Zero-Overlap NYC Street Furniture, Harbor Containers & Park Gazebos (InstancedMesh, 60 FPS!) ---
  function isPropSpotFree(px, pz, rad) {
    if (!isOnSolidCityLand(px, pz, rad + 1.8)) return false;
    if (!isDoorClear(px, pz, rad + 0.5)) return false;
    if (isOnRoadOrBridge(px, pz, rad + 0.9)) return false;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const bf = buildingFootprints[i];
      if (px >= bf.minX - rad - 0.55 && px <= bf.maxX + rad + 0.55 && pz >= bf.minZ - rad - 0.55 && pz <= bf.maxZ + rad + 0.55) {
        return false;
      }
    }
    for (let i = 0; i < propZones.length; i++) {
      const z = propZones[i];
      if (Math.abs(px - z.x) < z.rx + rad && Math.abs(pz - z.z) < z.rz + rad) return false;
    }
    for (let i = 0; i < treePositions.length; i++) {
      const dx = px - treePositions[i][0];
      const dz = pz - treePositions[i][1];
      if (dx * dx + dz * dz < (rad + 2.2) * (rad + 2.2)) return false;
    }
    for (let i = 0; i < validLamps.length; i++) {
      const dx = px - validLamps[i][0];
      const dz = pz - validLamps[i][1];
      if (dx * dx + dz * dz < (rad + 1.6) * (rad + 1.6)) return false;
    }
    return true;
  }

  const hydrantCoords = [];
  const mailboxCoords = [];
  const trashCoords = [];
  const shelterCoords = [];
  const planterCoords = [];
  const containerCoords = [];
  const gazeboCoords = [];

  // 1. Scan all sidewalk blocks to place Fire Hydrants, Blue USPS Mailboxes, Trash Bins & Planters at curb edges
  const blockAnchors = [
    // Manhattan
    [-90, -90], [-90, -30], [-90, 30], [-90, 90],
    [-30, 30], [-30, 90], [30, 30], [30, 90],
    [81, -90], [81, -30], [81, 30], [81, 90],
    // Brooklyn & Queens
    [230, -270], [230, -210], [230, -150], [230, -90], [230, -30], [230, 30], [230, 90],
    [290, -270], [290, -210], [290, -150], [290, -90], [290, -30], [290, 30], [290, 90],
    [346, -270], [346, -150], [346, -30], [346, 90],
    // New Jersey
    [-282, -210], [-282, -150], [-282, -90], [-282, -30], [-282, 30], [-282, 90], [-282, 150],
    [-342, -150], [-342, -30], [-342, 90],
    // The Bronx
    [-90, -290], [-30, -290], [30, -290], [90, -290],
  ];

  blockAnchors.forEach(([bx, bz], idx) => {
    // Hydrant at SW corner of block sidewalk
    const hx = bx - 20.4, hz = bz + 20.4;
    if (isPropSpotFree(hx, hz, 0.7)) {
      hydrantCoords.push([hx, hz]);
      propZones.push({ x: hx, z: hz, rx: 0.9, rz: 0.9 });
    }
    // USPS Mailbox + Trash Bin at NE corner
    const mx = bx + 20.4, mz = bz - 20.4;
    if (isPropSpotFree(mx, mz, 0.9)) {
      mailboxCoords.push([mx, mz]);
      propZones.push({ x: mx, z: mz, rx: 1.0, rz: 1.0 });
    }
    const tx = bx - 20.4, tz = bz - 20.4;
    if (isPropSpotFree(tx, tz, 0.8)) {
      trashCoords.push([tx, tz]);
      propZones.push({ x: tx, z: tz, rx: 0.9, rz: 0.9 });
    }
    // Concrete Planter Box on east/west sidewalk midpoint
    const px = bx + 20.5, pz = bz + 4;
    if (isPropSpotFree(px, pz, 1.3)) {
      planterCoords.push([px, pz]);
      propZones.push({ x: px, z: pz, rx: 1.4, rz: 1.4 });
    }
    // MTA Glass Bus Shelter on every 3rd block facing the avenue
    if (idx % 3 === 0) {
      const sx = bx - 20.2, sz = bz - 2;
      if (isPropSpotFree(sx, sz, 2.2)) {
        shelterCoords.push([sx, sz, Math.PI / 2]);
        propZones.push({ x: sx, z: sz, rx: 2.3, rz: 2.3 });
      }
    }
  });

  // 2. Realistic Corrugated Shipping Containers placed ONLY on industrial concrete dock edges (NEVER on parks or under bridges!)
  const harborSpots = [
    [175, -280, 0], [175, -268, 0], [175, -195, 0], [175, -183, 0],
    [-354, -85, Math.PI / 2], [-354, 45, Math.PI / 2],
  ];
  harborSpots.forEach(([cx, cz, ry], idx) => {
    if (isPropSpotFree(cx, cz, 4.5)) {
      containerCoords.push([cx, cz, ry, idx]);
      propZones.push({ x: cx, z: cz, rx: 4.5, rz: 4.5 });
    }
  });

  // 3. Park Gazebos in open green park spaces across all boroughs
  const gazeboSpots = [
    [-24, -42], [28, -82], [-78, 146], [265, -326], [265, 142], [-295, -246], [-295, 186], [-95, -240], [72, -342],
  ];
  gazeboSpots.forEach(([gx, gz]) => {
    if (isPropSpotFree(gx, gz, 3.4)) {
      gazeboCoords.push([gx, gz]);
      propZones.push({ x: gx, z: gz, rx: 3.6, rz: 3.6 });
    }
  });

  // Build Batched InstancedMeshes for all Street Furniture & Land Fillers
  const propDum = new THREE.Object3D();
  if (hydrantCoords.length > 0) {
    const hydMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42, metalness: 0.35 });
    const hydInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.22, 0.85, 8), hydMat, hydrantCoords.length);
    hydrantCoords.forEach(([x, z], i) => {
      propDum.position.set(x, 0.64, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      hydInst.setMatrixAt(i, propDum.matrix);
    });
    hydInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(hydInst);
  }
  if (mailboxCoords.length > 0) {
    const mailMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.4 });
    const mailInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 1.15, 0.55), mailMat, mailboxCoords.length);
    mailboxCoords.forEach(([x, z], i) => {
      propDum.position.set(x, 0.8, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      mailInst.setMatrixAt(i, propDum.matrix);
    });
    mailInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(mailInst);
  }
  if (trashCoords.length > 0) {
    const trashMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.4 });
    const trashInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.24, 0.88, 8), trashMat, trashCoords.length);
    trashCoords.forEach(([x, z], i) => {
      propDum.position.set(x, 0.66, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      trashInst.setMatrixAt(i, propDum.matrix);
    });
    trashInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(trashInst);
  }
  if (planterCoords.length > 0) {
    const potMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85 });
    const potInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.55, 1.4), potMat, planterCoords.length);
    const shrubInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.68, 1), shrubMat, planterCoords.length);
    planterCoords.forEach(([x, z], i) => {
      propDum.position.set(x, 0.48, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      potInst.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.05, z);
      propDum.updateMatrix();
      shrubInst.setMatrixAt(i, propDum.matrix);
    });
    potInst.instanceMatrix.needsUpdate = true;
    shrubInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(potInst, shrubInst);
  }
  if (shelterCoords.length > 0) {
    const shFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.6 });
    const shGlassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, roughness: 0.15 });
    const shRoofInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.16, 1.4), shFrameMat, shelterCoords.length);
    const shBackInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 2.2, 0.12), shGlassMat, shelterCoords.length);
    shelterCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 2.55, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      shRoofInst.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.35, z);
      propDum.updateMatrix();
      shBackInst.setMatrixAt(i, propDum.matrix);
    });
    shRoofInst.instanceMatrix.needsUpdate = true;
    shBackInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(shRoofInst, shBackInst);
  }
  if (containerCoords.length > 0) {
    // Procedural Corrugated Metal Shipping Container Texture (vertical ribs + corner frame!)
    const contC = document.createElement('canvas');
    contC.width = 128; contC.height = 64;
    const cCtx = contC.getContext('2d');
    cCtx.fillStyle = '#e2e8f0'; cCtx.fillRect(0, 0, 128, 64);
    for (let x = 4; x < 124; x += 6) {
      cCtx.fillStyle = 'rgba(0,0,0,0.22)'; cCtx.fillRect(x, 6, 2, 52);
      cCtx.fillStyle = 'rgba(255,255,255,0.25)'; cCtx.fillRect(x + 2, 6, 1, 52);
    }
    cCtx.strokeStyle = 'rgba(0,0,0,0.45)'; cCtx.lineWidth = 4; cCtx.strokeRect(2, 2, 124, 60);
    const contTex = new THREE.CanvasTexture(contC);
    contTex.colorSpace = THREE.SRGBColorSpace;
    const contMat = new THREE.MeshStandardMaterial({ map: contTex, color: 0xffffff, roughness: 0.65, metalness: 0.32 });
    const contInst = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 2.6, 6.2), contMat, containerCoords.length);
    const contColors = [0xb91c1c, 0x0369a1, 0xc2410c, 0x15803d, 0x334155];
    const cc = new THREE.Color();
    containerCoords.forEach(([x, z, ry, idx], i) => {
      propDum.position.set(x, 1.5, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      contInst.setMatrixAt(i, propDum.matrix);
      contInst.setColorAt(i, cc.setHex(contColors[idx % contColors.length]));
    });
    contInst.instanceMatrix.needsUpdate = true;
    if (contInst.instanceColor) contInst.instanceColor.needsUpdate = true;
    worldGroup.add(contInst);
  }
  if (gazeboCoords.length > 0) {
    const gzBaseMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });
    const gzRoofMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55 });
    const gzBaseInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(2.6, 2.8, 0.35, 8), gzBaseMat, gazeboCoords.length);
    const gzRoofInst = new THREE.InstancedMesh(new THREE.ConeGeometry(3.1, 1.4, 8), gzRoofMat, gazeboCoords.length);
    gazeboCoords.forEach(([x, z], i) => {
      propDum.position.set(x, 0.38, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      gzBaseInst.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 3.25, z);
      propDum.updateMatrix();
      gzRoofInst.setMatrixAt(i, propDum.matrix);
    });
    gzBaseInst.instanceMatrix.needsUpdate = true;
    gzRoofInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(gzBaseInst, gzRoofInst);
  }

  // --- 11a-bldgside. Building-Side Sidewalk Details (Benches, Boxwood Planters, CitiBike Racks, Newsstands & Sidewalk Cafes — InstancedMesh 60 FPS!) ---
  const bBenchCoords = [];
  const bPlanterCoords = [];
  const bBikeCoords = [];
  const bKioskCoords = [];
  const bCafeCoords = [];

  for (let i = 0; i < buildingFootprints.length; i++) {
    const bf = buildingFootprints[i];
    const bw = bf.maxX - bf.minX;
    const bd = bf.maxZ - bf.minZ;
    if (bw < 10 || bd < 10) continue;
    const cx = (bf.minX + bf.maxX) * 0.5;
    const cz = (bf.minZ + bf.maxZ) * 0.5;

    // 4 candidate spots hugging the sidewalk margins around each building
    const sideSpots = [
      { x: bf.minX - 2.3, z: cz, ry: -Math.PI / 2 },
      { x: bf.maxX + 2.3, z: cz, ry: Math.PI / 2 },
      { x: cx, z: bf.minZ - 2.3, ry: Math.PI },
      { x: cx, z: bf.maxZ + 2.3, ry: 0 },
    ];

    for (let s = 0; s < sideSpots.length; s++) {
      const sp = sideSpots[s];
      const kind = (i * 5 + s) % 6;
      if (kind === 0 || kind === 3) {
        // Ornate Stone Planter Box with Green Hedge beside building wall
        if (isPropSpotFree(sp.x, sp.z, 1.35)) {
          bPlanterCoords.push([sp.x, sp.z, sp.ry]);
          propZones.push({ x: sp.x, z: sp.z, rx: 1.4, rz: 1.4 });
        }
      } else if (kind === 1) {
        // Wooden Sidewalk Bench facing the street
        if (isPropSpotFree(sp.x, sp.z, 1.4)) {
          bBenchCoords.push([sp.x, sp.z, sp.ry]);
          propZones.push({ x: sp.x, z: sp.z, rx: 1.5, rz: 1.5 });
        }
      } else if (kind === 2) {
        // CitiBike-Style Blue Commuter Bike-Share Rack
        if (isPropSpotFree(sp.x, sp.z, 1.9)) {
          bBikeCoords.push([sp.x, sp.z, sp.ry]);
          propZones.push({ x: sp.x, z: sp.z, rx: 2.0, rz: 2.0 });
        }
      } else if (kind === 4) {
        // Sidewalk Bistro Cafe Table with Umbrella
        if (isPropSpotFree(sp.x, sp.z, 1.75)) {
          bCafeCoords.push([sp.x, sp.z, i + s]);
          propZones.push({ x: sp.x, z: sp.z, rx: 1.85, rz: 1.85 });
        }
      } else if (kind === 5 && i % 2 === 0) {
        // Classic NYC Green Newsstand / Coffee Kiosk
        if (isPropSpotFree(sp.x, sp.z, 2.05)) {
          bKioskCoords.push([sp.x, sp.z, sp.ry]);
          propZones.push({ x: sp.x, z: sp.z, rx: 2.1, rz: 2.1 });
        }
      }
    }
  }

  if (bPlanterCoords.length > 0) {
    const bpBox = new THREE.InstancedMesh(new THREE.BoxGeometry(2.1, 0.62, 0.95), matPromenadeStone, bPlanterCoords.length);
    const bpHedge = new THREE.InstancedMesh(new THREE.BoxGeometry(1.9, 0.68, 0.78), matWfBush, bPlanterCoords.length);
    bPlanterCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 0.52, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      bpBox.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.02, z);
      propDum.updateMatrix();
      bpHedge.setMatrixAt(i, propDum.matrix);
    });
    bpBox.instanceMatrix.needsUpdate = true;
    bpHedge.instanceMatrix.needsUpdate = true;
    worldGroup.add(bpBox, bpHedge);
  }

  if (bBenchCoords.length > 0) {
    const bbSeat = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.14, 0.68), matWfBench, bBenchCoords.length);
    const bbBack = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 0.52, 0.12), matWfBench, bBenchCoords.length);
    bBenchCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 0.56, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      bbSeat.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x - Math.sin(ry) * 0.28, 0.86, z - Math.cos(ry) * 0.28);
      propDum.updateMatrix();
      bbBack.setMatrixAt(i, propDum.matrix);
    });
    bbSeat.instanceMatrix.needsUpdate = true;
    bbBack.instanceMatrix.needsUpdate = true;
    worldGroup.add(bbSeat, bbBack);
  }

  if (bBikeCoords.length > 0) {
    const dockInst = new THREE.InstancedMesh(new THREE.BoxGeometry(3.4, 0.16, 0.65), matMetalDark, bBikeCoords.length);
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.4 });
    const bikeInst = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 0.78, 1.35), bikeMat, bBikeCoords.length * 3);
    bBikeCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 0.28, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      dockInst.setMatrixAt(i, propDum.matrix);
      const cosR = Math.cos(ry);
      const sinR = Math.sin(ry);
      for (let b = -1; b <= 1; b++) {
        propDum.position.set(x + cosR * (b * 1.05), 0.74, z - sinR * (b * 1.05));
        propDum.rotation.set(0, ry, 0);
        propDum.updateMatrix();
        bikeInst.setMatrixAt(i * 3 + (b + 1), propDum.matrix);
      }
    });
    dockInst.instanceMatrix.needsUpdate = true;
    bikeInst.instanceMatrix.needsUpdate = true;
    worldGroup.add(dockInst, bikeInst);
  }

  if (bCafeCoords.length > 0) {
    const tblInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 10), matRailCap, bCafeCoords.length);
    const poleInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 2.35, 6), matMetal, bCafeCoords.length);
    const umbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.58 });
    const umbInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1.38, 0.5, 8), umbMat, bCafeCoords.length);
    const umbColors = [0xdc2626, 0x0284c7, 0xd97706, 0x0f766e, 0x7c3aed];
    const uc = new THREE.Color();
    bCafeCoords.forEach(([x, z, seed], i) => {
      propDum.position.set(x, 0.85, z);
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      tblInst.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.35, z);
      propDum.updateMatrix();
      poleInst.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 2.62, z);
      propDum.updateMatrix();
      umbInst.setMatrixAt(i, propDum.matrix);
      umbInst.setColorAt(i, uc.setHex(umbColors[seed % umbColors.length]));
    });
    tblInst.instanceMatrix.needsUpdate = true;
    poleInst.instanceMatrix.needsUpdate = true;
    umbInst.instanceMatrix.needsUpdate = true;
    if (umbInst.instanceColor) umbInst.instanceColor.needsUpdate = true;
    worldGroup.add(tblInst, poleInst, umbInst);
  }

  if (bKioskCoords.length > 0) {
    const kBodyMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55, metalness: 0.25 });
    const kWinMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const kBody = new THREE.InstancedMesh(new THREE.BoxGeometry(2.8, 2.25, 1.45), kBodyMat, bKioskCoords.length);
    const kRoof = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.22, 1.95), matMetalDark, bKioskCoords.length);
    const kWin = new THREE.InstancedMesh(new THREE.BoxGeometry(2.15, 0.95, 0.12), kWinMat, bKioskCoords.length);
    bKioskCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 1.34, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      kBody.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 2.55, z);
      propDum.updateMatrix();
      kRoof.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x + Math.sin(ry) * 0.72, 1.55, z + Math.cos(ry) * 0.72);
      propDum.updateMatrix();
      kWin.setMatrixAt(i, propDum.matrix);
    });
    kBody.instanceMatrix.needsUpdate = true;
    kRoof.instanceMatrix.needsUpdate = true;
    kWin.instanceMatrix.needsUpdate = true;
    worldGroup.add(kBody, kRoof, kWin);
  }

  // --- 11a-pocketparks. Mini City Parks on Every Block Sidewalk (Lush Grass Beds + Stone Trim — InstancedMesh 60 FPS!) ---
  const pocketParkCoords = [];
  blockAnchors.forEach(([bx, bz]) => {
    for (const [px, pz, ry] of [
      [bx - 20.6, bz - 10.5, Math.PI / 2],
      [bx + 20.6, bz + 10.5, Math.PI / 2],
      [bx - 10.5, bz + 20.6, 0],
      [bx + 10.5, bz - 20.6, 0],
    ]) {
      if (isPropSpotFree(px, pz, 2.0)) {
        pocketParkCoords.push([px, pz, ry]);
        propZones.push({ x: px, z: pz, rx: 2.2, rz: 1.4 });
      }
    }
  });
  if (pocketParkCoords.length > 0) {
    const ppCurb = new THREE.InstancedMesh(new THREE.BoxGeometry(5.2, 0.24, 2.1), matPromenadeStone, pocketParkCoords.length);
    const ppGrass = new THREE.InstancedMesh(new THREE.BoxGeometry(4.7, 0.28, 1.65), matGrass, pocketParkCoords.length);
    const ppShrub = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.48, 0), matWfBush, pocketParkCoords.length * 2);
    pocketParkCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 0.28, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      ppCurb.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 0.30, z);
      propDum.updateMatrix();
      ppGrass.setMatrixAt(i, propDum.matrix);
      const cosR = Math.cos(ry), sinR = Math.sin(ry);
      for (const [idxOff, sx] of [[0, -1.35], [1, 1.35]]) {
        propDum.position.set(x + cosR * sx, 0.62, z - sinR * sx);
        propDum.scale.set(1.1, 0.85, 1.1);
        propDum.updateMatrix();
        ppShrub.setMatrixAt(i * 2 + idxOff, propDum.matrix);
      }
    });
    ppCurb.instanceMatrix.needsUpdate = true;
    ppGrass.instanceMatrix.needsUpdate = true;
    ppShrub.instanceMatrix.needsUpdate = true;
    worldGroup.add(ppCurb, ppGrass, ppShrub);
  }

  // --- 11a-ships. Realistic Sculpted NYC Waterway Fleet (Open-Sea Spawn & Despawn beyond Fog!) ---
  const ships = [];
  const matFerryOrange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.36, metalness: 0.14 });
  const matShipWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.28, metalness: 0.12 });
  const matShipHull = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.48, metalness: 0.28 });
  const matHullRed = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.15 });
  const matTeakDeck = new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.72 });
  const matShipGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.85 });
  const matShipWin = new THREE.MeshStandardMaterial({ color: 0xffe4a0, emissive: 0xffb703, emissiveIntensity: 0.75 });
  const matNavRed = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const matNavGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  nightGlowMaterials.push(matShipWin);
  // Soft Feathered Seafoam V-Wake CanvasTexture (realistic churning froth & spray, zero harsh flat rectangles!)
  const wakeCanvas = document.createElement('canvas');
  wakeCanvas.width = 128; wakeCanvas.height = 256;
  const wCtx = wakeCanvas.getContext('2d');
  wCtx.clearRect(0, 0, 128, 256);
  // Twin V-shaped soft foam arms fading smoothly toward the tail
  for (let y = 0; y < 256; y++) {
    const t = y / 255; // 0 = near stern, 1 = far tail
    const alpha = Math.pow(1 - t, 1.45) * 0.72;
    const spread = 14 + t * 44;
    const gL = wCtx.createRadialGradient(64 - spread, y, 1, 64 - spread, y, 10 + t * 14);
    gL.addColorStop(0, `rgba(235, 248, 255, ${alpha})`);
    gL.addColorStop(1, 'rgba(235, 248, 255, 0)');
    wCtx.fillStyle = gL;
    wCtx.fillRect(0, y, 128, 2);

    const gR = wCtx.createRadialGradient(64 + spread, y, 1, 64 + spread, y, 10 + t * 14);
    gR.addColorStop(0, `rgba(235, 248, 255, ${alpha})`);
    gR.addColorStop(1, 'rgba(235, 248, 255, 0)');
    wCtx.fillStyle = gR;
    wCtx.fillRect(0, y, 128, 2);
  }
  // Bubbly white turbulent spray specks in the center wake
  for (let i = 0; i < 240; i++) {
    const t = (i * 0.618) % 1;
    const sy = t * 220;
    const sx = 64 + (Math.sin(i * 19.7) * (10 + t * 38));
    wCtx.fillStyle = `rgba(255, 255, 255, ${(1 - t) * 0.42})`;
    wCtx.beginPath();
    wCtx.arc(sx, sy, 1.5 + (i % 4), 0, Math.PI * 2);
    wCtx.fill();
  }
  const wakeTex = new THREE.CanvasTexture(wakeCanvas);
  wakeTex.colorSpace = THREE.SRGBColorSpace;
  const matWakeFoam = new THREE.MeshBasicMaterial({
    map: wakeTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  function makeHullGeo(halfW, halfL, height, doubleEnded = false) {
    const s = new THREE.Shape();
    if (doubleEnded) {
      s.moveTo(0, halfL);
      s.quadraticCurveTo(halfW * 0.92, halfL * 0.62, halfW, halfL * 0.28);
      s.lineTo(halfW, -halfL * 0.28);
      s.quadraticCurveTo(halfW * 0.92, -halfL * 0.62, 0, -halfL);
      s.quadraticCurveTo(-halfW * 0.92, -halfL * 0.62, -halfW, -halfL * 0.28);
      s.lineTo(-halfW, halfL * 0.28);
      s.quadraticCurveTo(-halfW * 0.92, halfL * 0.62, 0, halfL);
    } else {
      s.moveTo(0, halfL);
      s.quadraticCurveTo(halfW * 0.96, halfL * 0.55, halfW, halfL * 0.05);
      s.lineTo(halfW * 0.88, -halfL);
      s.lineTo(-halfW * 0.88, -halfL);
      s.lineTo(-halfW, halfL * 0.05);
      s.quadraticCurveTo(-halfW * 0.96, halfL * 0.55, 0, halfL);
    }
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: 0.18,
      bevelSize: 0.16,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);
    return geo;
  }

  function makeVWake(width, len) {
    const geo = new THREE.PlaneGeometry(width * 2.1, len);
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, matWakeFoam);
    m.position.set(0, 0.08, -len * 0.5);
    return m;
  }

  const ferryHullGeo = makeHullGeo(3.2, 9.6, 1.4, true);
  const ferryDeckGeo = makeHullGeo(3.0, 8.2, 1.55, true);
  const ferryDeck2Geo = makeHullGeo(2.45, 6.2, 1.35, true);
  const yachtHullGeo = makeHullGeo(1.65, 5.2, 1.15, false);
  const tugHullGeo = makeHullGeo(2.05, 4.2, 1.35, false);

  function createShipMesh(shipType) {
    const g = new THREE.Group();
    if (shipType === 'ferry') {
      // Iconic Realistic Double-Ended Orange Staten Island Ferry
      const waterline = new THREE.Mesh(ferryHullGeo, matHullRed);
      waterline.position.y = -0.35;
      const hull = new THREE.Mesh(ferryHullGeo, matShipHull);
      hull.position.y = 0.25;
      const deck1 = new THREE.Mesh(ferryDeckGeo, matFerryOrange);
      deck1.position.y = 1.65;
      const win1 = new THREE.Mesh(new THREE.BoxGeometry(5.95, 0.62, 11.4), matShipWin);
      win1.position.y = 2.45;
      const deck2 = new THREE.Mesh(ferryDeck2Geo, matFerryOrange);
      deck2.position.y = 3.25;
      const win2 = new THREE.Mesh(new THREE.BoxGeometry(4.85, 0.56, 8.2), matShipWin);
      win2.position.y = 3.95;
      // Twin Pilothouses (front & rear) + Smokestack + Radar Mast
      for (const pz of [3.2, -3.2]) {
        const pilot = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 2.2), matShipWhite);
        pilot.position.set(0, 5.1, pz);
        const pGlass = new THREE.Mesh(new THREE.BoxGeometry(3.28, 0.48, 2.26), matShipGlass);
        pGlass.position.set(0, 5.2, pz);
        g.add(pilot, pGlass);
      }
      const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 2.0, 12), matShipHull);
      funnel.position.set(0, 5.5, 0);
      const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.65, 0.45, 12), matFerryOrange);
      funnelBand.position.set(0, 5.9, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), matShipWhite);
      mast.position.set(0, 6.8, 1.8);
      // Port (Red) & Starboard (Green) Navigation Lights
      const navL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), matNavRed);
      navL.position.set(-2.6, 4.6, 3.2);
      const navR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), matNavGreen);
      navR.position.set(2.6, 4.6, 3.2);
      const wake = makeVWake(5.6, 18);
      wake.position.z = -9.2;
      g.add(waterline, hull, deck1, win1, deck2, win2, funnel, funnelBand, mast, navL, navR, wake);
    } else if (shipType === 'barge') {
      // Sculpted Tugboat pushing a Ribbed Container Cargo Barge
      const bargeHull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 13.5), matShipHull);
      bargeHull.position.set(0, 0.45, 2.5);
      const bargeRim = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.25, 13.7), matHullRed);
      bargeRim.position.set(0, 1.2, 2.5);
      const cPalette = [0xdc2626, 0x0284c7, 0xea580c, 0x15803d];
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 2; c++) {
          const box = new THREE.Mesh(
            new THREE.BoxGeometry(2.15, 2.1, 5.4),
            new THREE.MeshStandardMaterial({ color: cPalette[r * 2 + c], roughness: 0.55 })
          );
          box.position.set(c === 0 ? -1.18 : 1.18, 2.3, r === 0 ? 5.6 : -0.4);
          g.add(box);
        }
      }
      // Sculpted Tugboat at Stern
      const tugHull = new THREE.Mesh(tugHullGeo, matHullRed);
      tugHull.position.set(0, -0.05, -7.8);
      const tugCab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.8, 3.2), matShipWhite);
      tugCab.position.set(0, 2.1, -8.2);
      const tugWin = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.55, 2.6), matShipWin);
      tugWin.position.set(0, 2.35, -8.0);
      const tugStack = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.6, 10), matShipHull);
      tugStack.position.set(0, 3.5, -8.9);
      const wake = makeVWake(4.6, 15);
      wake.position.z = -12.0;
      g.add(bargeHull, bargeRim, tugHull, tugCab, tugWin, tugStack, wake);
    } else {
      // Sleek Pointed NYC Water Taxi (Yellow) or Luxury White Yacht
      const isTaxi = shipType === 'taxi';
      const hullMat = isTaxi ? new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.15 }) : matShipWhite;
      const hull = new THREE.Mesh(yachtHullGeo, hullMat);
      hull.position.y = -0.15;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(3.25, 0.2, 6.2), isTaxi ? matShipHull : new THREE.MeshStandardMaterial({ color: 0x0284c7 }));
      stripe.position.set(0, 0.85, -1.2);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 4.0), matTeakDeck);
      deck.position.set(0, 1.05, -2.4);
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.05, 4.2), matShipWhite);
      cabin.position.set(0, 1.55, -0.3);
      const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.65, 1.1), matShipGlass);
      windshield.position.set(0, 1.65, 1.65);
      windshield.rotation.x = -0.55;
      const sideWin = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.42, 3.0), isTaxi ? matShipWin : matShipGlass);
      sideWin.position.set(0, 1.65, -0.4);
      const radarArch = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 6, 14, Math.PI), matShipWhite);
      radarArch.position.set(0, 2.1, -1.4);
      const navL = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), matNavRed);
      navL.position.set(-1.3, 1.8, 0.6);
      const navR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), matNavGreen);
      navR.position.set(1.3, 1.8, 0.6);
      const wake = makeVWake(2.6, 11);
      wake.position.z = -5.2;
      g.add(hull, stripe, deck, cabin, windshield, sideWin, radarArch, navL, navR, wake);
    }
    return g;
  }

  // Open-Sea Shipping Lanes: EVERY ship has its own dedicated separate parallel channel (ZERO head-on overlaps!)
  const shipRoutes = [
    // NY Harbor Staten Island Ferries (Open Sea West <-> Open Sea East across Harbor, 22m apart)
    { type: 'ferry', axis: 'x', fixed: 194, min: -495, max: 495, pos: -40, dir: 1, spd: 8.0 },
    { type: 'ferry', axis: 'x', fixed: 216, min: -495, max: 495, pos: 140, dir: -1, spd: 7.4 },
    // Hudson River Barges & Yachts (3 separate parallel channels: -168, -184, -202!)
    { type: 'yacht', axis: 'z', fixed: -168, min: -495, max: 495, pos: -220, dir: 1, spd: 10.5 },
    { type: 'barge', axis: 'z', fixed: -184, min: -495, max: 495, pos: -80, dir: 1, spd: 6.0 },
    { type: 'barge', axis: 'z', fixed: -202, min: -495, max: 495, pos: 120, dir: -1, spd: 5.6 },
    // East River Water Taxis, Yachts & Barges (4 separate parallel channels: 108, 118, 142, 154!)
    { type: 'taxi',  axis: 'z', fixed: 108, min: -495, max: 495, pos: -30, dir: 1, spd: 10.0 },
    { type: 'yacht', axis: 'z', fixed: 118, min: -495, max: 495, pos: 160, dir: -1, spd: 9.4 },
    { type: 'taxi',  axis: 'z', fixed: 142, min: -495, max: 495, pos: -190, dir: 1, spd: 9.8 },
    { type: 'barge', axis: 'z', fixed: 154, min: -495, max: 495, pos: 60, dir: -1, spd: 6.2 },
  ];

  shipRoutes.forEach((sr, idx) => {
    const mesh = createShipMesh(sr.type);
    const sx = sr.axis === 'x' ? sr.pos : sr.fixed;
    const sz = sr.axis === 'z' ? sr.pos : sr.fixed;
    const yaw = sr.axis === 'z' ? (sr.dir > 0 ? 0 : Math.PI) : (sr.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    mesh.position.set(sx, -2.15, sz);
    mesh.rotation.y = yaw;
    worldGroup.add(mesh);
    ships.push({ ...sr, mesh, yaw, phase: idx * 1.4 });
  });

  // --- 11a-lively. Multi-Element Sidewalk Life: NYC Hotdog Carts, Newspaper Dispenser Clusters & Street Bollards ---
  const hotdogCoords = [];
  const newsBoxCoords = [];
  const bollardCoords = [];
  for (let i = 0; i < blockAnchors.length; i++) {
    const [bx, bz] = blockAnchors[i];
    // Iconic NYC Hotdog / Street Food Cart on alternate avenue corners
    if (i % 2 === 0) {
      const cx = bx - 20.2, cz = bz - 10.5;
      if (isPropSpotFree(cx, cz, 1.9)) {
        hotdogCoords.push([cx, cz, (i % 4) * (Math.PI / 2)]);
        propZones.push({ x: cx, z: cz, rx: 2.1, rz: 2.1 });
      }
    }
    // Colorful Newspaper / Magazine Dispenser Trio along sidewalk curb
    const nx = bx + 20.2, nz = bz + 10.5;
    if (isPropSpotFree(nx, nz, 1.35)) {
      newsBoxCoords.push([nx, nz, Math.PI / 2]);
      propZones.push({ x: nx, z: nz, rx: 1.5, rz: 1.5 });
    }
    // Decorative Sidewalk Bollards along opposite curb
    const px = bx - 10.5, pz = bz + 20.2;
    if (isPropSpotFree(px, pz, 1.1)) {
      bollardCoords.push([px, pz], [px + 2.2, pz]);
      propZones.push({ x: px + 1.1, z: pz, rx: 2.2, rz: 1.0 });
    }
  }

  if (hotdogCoords.length > 0) {
    const cartMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.72 });
    const cartBody = new THREE.InstancedMesh(new THREE.BoxGeometry(1.75, 1.15, 0.95), cartMat, hotdogCoords.length);
    const cartPole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 2.2, 6), matMetalDark, hotdogCoords.length);
    const cartUmb = new THREE.InstancedMesh(
      new THREE.ConeGeometry(1.35, 0.48, 8),
      new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.55 }),
      hotdogCoords.length
    );
    const cartTrim = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.82, 0.22, 1.02),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
      hotdogCoords.length
    );
    hotdogCoords.forEach(([x, z, ry], i) => {
      propDum.position.set(x, 0.82, z);
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.updateMatrix();
      cartBody.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.32, z);
      propDum.updateMatrix();
      cartTrim.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.85, z);
      propDum.updateMatrix();
      cartPole.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 2.95, z);
      propDum.updateMatrix();
      cartUmb.setMatrixAt(i, propDum.matrix);
      colliders.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.65, maxZ: z + 0.65 });
    });
    cartBody.instanceMatrix.needsUpdate = true;
    cartTrim.instanceMatrix.needsUpdate = true;
    cartPole.instanceMatrix.needsUpdate = true;
    cartUmb.instanceMatrix.needsUpdate = true;
    worldGroup.add(cartBody, cartTrim, cartPole, cartUmb);
  }

  if (newsBoxCoords.length > 0) {
    const nbGeo = new THREE.BoxGeometry(0.58, 1.15, 0.52);
    const nbRed = new THREE.InstancedMesh(nbGeo, new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 }), newsBoxCoords.length);
    const nbBlue = new THREE.InstancedMesh(nbGeo, new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.5 }), newsBoxCoords.length);
    const nbYel = new THREE.InstancedMesh(nbGeo, new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 }), newsBoxCoords.length);
    newsBoxCoords.forEach(([x, z, ry], i) => {
      propDum.rotation.set(0, ry, 0);
      propDum.scale.set(1, 1, 1);
      propDum.position.set(x, 0.80, z - 0.64); propDum.updateMatrix(); nbRed.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 0.80, z);        propDum.updateMatrix(); nbBlue.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 0.80, z + 0.64); propDum.updateMatrix(); nbYel.setMatrixAt(i, propDum.matrix);
    });
    nbRed.instanceMatrix.needsUpdate = true;
    nbBlue.instanceMatrix.needsUpdate = true;
    nbYel.instanceMatrix.needsUpdate = true;
    worldGroup.add(nbRed, nbBlue, nbYel);
  }

  if (bollardCoords.length > 0) {
    const bolPost = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, 0.92, 8), matMetalDark, bollardCoords.length);
    const bolCap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 8), new THREE.MeshBasicMaterial({ color: 0xfacc15 }), bollardCoords.length);
    bollardCoords.forEach(([x, z], i) => {
      propDum.rotation.set(0, 0, 0);
      propDum.scale.set(1, 1, 1);
      propDum.position.set(x, 0.68, z); propDum.updateMatrix(); bolPost.setMatrixAt(i, propDum.matrix);
      propDum.position.set(x, 1.05, z); propDum.updateMatrix(); bolCap.setMatrixAt(i, propDum.matrix);
    });
    bolPost.instanceMatrix.needsUpdate = true;
    bolCap.instanceMatrix.needsUpdate = true;
    worldGroup.add(bolPost, bolCap);
  }

  // --- 11b. Crowded Articulated Sidewalk & Beach Pedestrians (550+ NPCs via InstancedMesh — 7 draw calls total!) ---
  const pedestrians = [];
  const pedShirtColors = [
    0xef4444, 0x3b82f6, 0x10b981, 0xf59e0b, 0x8b5cf6, 0xec4899,
    0xe2e8f0, 0x14b8a6, 0xf97316, 0x06b6d4, 0x84cc16, 0xf43f5e, 0x6366f1,
  ];
  const pedPantsColors = [0x1e293b, 0x334155, 0x1d4ed8, 0x3f3f46, 0x44403c, 0x0f172a];
  const pedSkinColors = [0xf5cfa0, 0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524];
  const pedHairColors = [0x1c1917, 0x451a03, 0x78350f, 0xd97706, 0x475569, 0x9a3412];

  // Smooth rounded geometries (less boxy!) with hip/shoulder pivot pre-translated
  const pedTorsoGeo = new THREE.CylinderGeometry(0.24, 0.22, 0.58, 10);
  const pedLegGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.64, 8);
  pedLegGeo.translate(0, -0.32, 0); // Pivot at hip
  const pedArmGeo = new THREE.CylinderGeometry(0.075, 0.068, 0.52, 8);
  pedArmGeo.translate(0, -0.24, 0); // Pivot at shoulder
  const pedHeadGeo = new THREE.SphereGeometry(0.20, 10, 8);
  const pedHairGeo = new THREE.SphereGeometry(0.215, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);

  const basePedRoutes = [
    // Times Square & Midtown sidewalks (very busy Manhattan!)
    { axis: 'z', fixed: -8.6, min: 10, max: 52, pos: 14, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: 8.6, min: 10, max: 52, pos: 16, dir: -1, spd: 2.2 },
    { axis: 'x', fixed: 8.2, min: -52, max: -12, pos: -22, dir: -1, spd: 2.0 },
    { axis: 'x', fixed: 8.2, min: 12, max: 52, pos: 22, dir: 1, spd: 2.1 },
    { axis: 'x', fixed: 51.5, min: -52, max: -12, pos: -30, dir: 1, spd: 1.9 },
    { axis: 'x', fixed: 51.5, min: 12, max: 52, pos: 35, dir: -1, spd: 2.0 },
    { axis: 'x', fixed: 68.5, min: -52, max: -12, pos: -40, dir: -1, spd: 2.1 },
    { axis: 'x', fixed: 68.5, min: 12, max: 52, pos: 20, dir: 1, spd: 1.8 },
    // Central Park paths (lively joggers & strollers)
    { axis: 'z', fixed: -1.6, min: -102, max: -14, pos: -24, dir: -1, spd: 2.5 },
    { axis: 'z', fixed: 1.6, min: -102, max: -14, pos: -46, dir: 1, spd: 2.2 },
    { axis: 'x', fixed: -61.5, min: -44, max: 44, pos: -18, dir: 1, spd: 2.1 },
    { axis: 'x', fixed: -58.5, min: -44, max: 44, pos: 24, dir: -1, spd: 2.2 },
    { axis: 'z', fixed: -51.5, min: -102, max: -16, pos: -55, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: 51.5, min: -102, max: -16, pos: -72, dir: -1, spd: 1.9 },
    // Upper West, SoHo & Lower Manhattan
    { axis: 'z', fixed: -68.5, min: -105, max: -68, pos: -86, dir: 1, spd: 1.9 },
    { axis: 'z', fixed: -68.5, min: -50, max: -12, pos: -32, dir: -1, spd: 2.1 },
    { axis: 'z', fixed: -68.5, min: 12, max: 52, pos: 30, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: -68.5, min: 68, max: 105, pos: 90, dir: -1, spd: 2.0 },
    { axis: 'z', fixed: 68.5, min: -50, max: -12, pos: -30, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: 68.5, min: 12, max: 52, pos: 35, dir: -1, spd: 2.0 },
    { axis: 'z', fixed: -8.6, min: 68, max: 108, pos: 84, dir: 1, spd: 1.8 },
    { axis: 'z', fixed: 8.6, min: 68, max: 108, pos: 96, dir: -1, spd: 2.0 },
    { axis: 'z', fixed: -51.5, min: 12, max: 52, pos: 24, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: 51.5, min: 12, max: 52, pos: 38, dir: -1, spd: 2.2 },
    { axis: 'x', fixed: -128.5, min: -110, max: -20, pos: -65, dir: 1, spd: 2.0 },
    // Hudson River Esplanade, East River Esplanade, Harlem Esplanade & Battery Park Promenade Strollers
    { axis: 'z', fixed: -142.2, min: -108, max: -60, pos: -85, dir: 1, spd: 2.0 },   // West Hudson Esplanade North
    { axis: 'z', fixed: -142.2, min: -38, max: 10, pos: -14, dir: -1, spd: 2.1 },    // West Hudson Esplanade Mid
    { axis: 'z', fixed: -142.2, min: 100, max: 158, pos: 128, dir: 1, spd: 1.9 },    // West Hudson Esplanade South
    { axis: 'z', fixed: 92.2, min: -155, max: -14, pos: -80, dir: -1, spd: 2.0 },    // East River Esplanade North
    { axis: 'z', fixed: 92.2, min: 14, max: 106, pos: 60, dir: 1, spd: 2.1 },        // East River Esplanade Mid
    { axis: 'x', fixed: -162.2, min: -135, max: -14, pos: -72, dir: 1, spd: 1.9 },   // Harlem River Esplanade
    { axis: 'z', fixed: -131, min: -40, max: 40, pos: -10, dir: 1, spd: 2.2 },
    { axis: 'x', fixed: 133, min: -115, max: 65, pos: -55, dir: 1, spd: 1.9 },
    { axis: 'x', fixed: 162.4, min: -135, max: 85, pos: -20, dir: -1, spd: 1.8 },    // Battery Park Esplanade Strollers
    // Brooklyn & Queens Sidewalks, Plazas & Beaches
    { axis: 'z', fixed: 191, min: 14, max: 104, pos: 45, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: 208.5, min: 68, max: 108, pos: 88, dir: -1, spd: 1.8 },
    { axis: 'z', fixed: 208.5, min: -95, max: 45, pos: -18, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: 208.5, min: -290, max: -140, pos: -210, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: 251.5, min: -230, max: -155, pos: -205, dir: 1, spd: 2.0 }, // Queens Plaza Hub
    { axis: 'z', fixed: 268.5, min: -280, max: -130, pos: -180, dir: -1, spd: 1.9 },
    { axis: 'z', fixed: 268.5, min: -105, max: 45, pos: -25, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: 328.5, min: -240, max: 45, pos: -110, dir: -1, spd: 1.9 },
    { axis: 'x', fixed: -128.5, min: 208, max: 310, pos: 245, dir: 1, spd: 1.8 },
    { axis: 'x', fixed: -188.5, min: 210, max: 310, pos: 265, dir: -1, spd: 2.0 },
    { axis: 'x', fixed: 148, min: 185, max: 345, pos: 260, dir: 1, spd: 1.7 },   // South Brooklyn Beachgoers
    { axis: 'x', fixed: -332, min: 185, max: 345, pos: 240, dir: -1, spd: 1.8 }, // Queens North Beachgoers
    // New Jersey (Hoboken, Jersey City Exchange Square & Liberty State Beach)
    { axis: 'z', fixed: -242, min: -220, max: -135, pos: -170, dir: -1, spd: 2.0 },
    { axis: 'z', fixed: -242, min: -105, max: 45, pos: -40, dir: 1, spd: 2.1 },
    { axis: 'z', fixed: -242, min: 75, max: 165, pos: 120, dir: 1, spd: 2.2 },
    { axis: 'z', fixed: -260.5, min: -220, max: -135, pos: -175, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: -260.5, min: -52, max: -8, pos: -42, dir: 1, spd: 2.1 },  // JC Exchange Hub
    { axis: 'z', fixed: -260.5, min: 8, max: 52, pos: 26, dir: 1, spd: 2.0 },
    { axis: 'z', fixed: -260.5, min: 75, max: 170, pos: 115, dir: -1, spd: 2.0 },
    { axis: 'z', fixed: -320.5, min: -105, max: 45, pos: -15, dir: 1, spd: 1.8 },
    { axis: 'z', fixed: -320.5, min: 70, max: 165, pos: 110, dir: 1, spd: 2.0 },
    { axis: 'x', fixed: 192, min: -350, max: -240, pos: -295, dir: 1, spd: 1.7 }, // Liberty State Beachgoers
    // The Bronx Ordered Grid Sidewalks (Boulevard South/North, North Ave z=-320 & North Park Promenade!)
    { axis: 'x', fixed: -249.5, min: -140, max: -14, pos: -75, dir: 1, spd: 2.0 },
    { axis: 'x', fixed: -249.5, min: 14, max: 102, pos: 52, dir: -1, spd: 1.9 },
    { axis: 'x', fixed: -270.5, min: -145, max: 105, pos: -80, dir: 1, spd: 2.0 },
    { axis: 'x', fixed: -270.5, min: -145, max: 105, pos: 35, dir: -1, spd: 2.1 },
    { axis: 'x', fixed: -309.5, min: -145, max: 105, pos: -35, dir: 1, spd: 1.9 },
    { axis: 'x', fixed: -309.5, min: -145, max: 105, pos: 75, dir: -1, spd: 2.0 },
    { axis: 'x', fixed: -331.5, min: -140, max: 100, pos: -10, dir: -1, spd: 1.8 }, // Bronx North Waterfront Promenade
    { axis: 'x', fixed: -234.0, min: -138, max: -18, pos: -68, dir: 1, spd: 1.8 },  // Bronx Harlem River Park Walk
    { axis: 'x', fixed: -234.0, min: 18, max: 100, pos: 58, dir: -1, spd: 1.9 },    // Bronx East River Park Walk
    // Extra Outer-Borough Crowd Routes (Queens, Brooklyn, New Jersey & The Bronx — evenly bustling everywhere!)
    { axis: 'x', fixed: -248.5, min: 205, max: 342, pos: 265, dir: 1, spd: 2.0 },   // Queens North Mid Stroll
    { axis: 'x', fixed: -68.5,  min: 205, max: 342, pos: 245, dir: -1, spd: 2.1 },  // Queens/Brooklyn Mid Blvd
    { axis: 'x', fixed: 8.5,    min: 205, max: 342, pos: 280, dir: 1, spd: 2.0 },   // Brooklyn Bridge Blvd
    { axis: 'x', fixed: 68.5,   min: 205, max: 342, pos: 255, dir: -1, spd: 1.9 },  // Brooklyn South Blvd
    { axis: 'z', fixed: 311.5,  min: -290, max: 115, pos: -80, dir: 1, spd: 2.0 },  // East Queens/Brooklyn Ave
    { axis: 'z', fixed: 251.5,  min: -110, max: 115, pos: 15, dir: -1, spd: 2.1 },  // Central Brooklyn Ave
    { axis: 'x', fixed: -128.5, min: -348, max: -244, pos: -295, dir: 1, spd: 2.0 }, // NJ North Blvd
    { axis: 'x', fixed: -8.5,   min: -348, max: -244, pos: -280, dir: -1, spd: 2.1 }, // Hoboken Central St
    { axis: 'x', fixed: 68.5,   min: -348, max: -244, pos: -305, dir: 1, spd: 2.0 },  // Jersey City South St
    { axis: 'z', fixed: -303.5, min: -220, max: 165, pos: -40, dir: -1, spd: 2.0 },   // NJ West Avenue
    { axis: 'z', fixed: -111.5, min: -315, max: -265, pos: -290, dir: 1, spd: 1.9 },  // Bronx West Ave
    { axis: 'z', fixed: -51.5,  min: -315, max: -265, pos: -285, dir: -1, spd: 2.0 }, // Bronx Mid-West Ave
    { axis: 'z', fixed: 51.5,   min: -315, max: -265, pos: -295, dir: 1, spd: 2.0 },  // Bronx East Ave
  ];

  // Bulletproof Sidewalk-Only Checker: guarantees ZERO pedestrians ever step onto asphalt roads or inside buildings!
  function isOnSafeSidewalk(wx, wz) {
    if (isOnRoadOrBridge(wx, wz, 0.85)) return false;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const bf = buildingFootprints[i];
      if (wx >= bf.minX - 0.45 && wx <= bf.maxX + 0.45 && wz >= bf.minZ - 0.45 && wz <= bf.maxZ + 0.45) {
        return false;
      }
    }
    for (let i = 0; i < sidewalkRects.length; i++) {
      const sr = sidewalkRects[i];
      if (wx >= sr.minX && wx <= sr.maxX && wz >= sr.minZ && wz <= sr.maxZ) return true;
    }
    // Also allow Manhattan waterfront esplanade walkways & beach promenades
    if (Math.abs(wx - -142.2) < 2.2 && wz > -162 && wz < 162) return true;
    if (Math.abs(wx - 92.2) < 2.2 && wz > -162 && wz < 162) return true;
    if (Math.abs(wz - 162.4) < 2.2 && wx > -142 && wx < 92) return true;
    if (Math.abs(wz - -162.2) < 2.2 && wx > -142 && wx < 92) return true;
    return false;
  }

  // Slice every base route into contiguous 100%-sidewalk sub-segments (auto-skips intersections & asphalt!)
  const CROWD_MULT = 10;
  basePedRoutes.forEach((br, rIdx) => {
    // Nudge routes slightly inward off the curb (min 9.4m from nearest road center)
    const testFixed = br.fixed;
    const segments = [];
    let segStart = null;
    for (let p = br.min; p <= br.max; p += 1.5) {
      const wx = br.axis === 'x' ? p : testFixed;
      const wz = br.axis === 'z' ? p : testFixed;
      if (isOnSafeSidewalk(wx, wz)) {
        if (segStart === null) segStart = p;
      } else if (segStart !== null) {
        if (p - 1.5 - segStart >= 7.0) segments.push([segStart + 0.8, p - 2.3]);
        segStart = null;
      }
    }
    if (segStart !== null && br.max - segStart >= 7.0) {
      segments.push([segStart + 0.8, br.max - 0.8]);
    }
    if (segments.length === 0) return;

    const perSeg = Math.max(2, Math.round(CROWD_MULT / segments.length));
    segments.forEach(([sMin, sMax], sIdx) => {
      const span = sMax - sMin;
      for (let k = 0; k < perSeg; k++) {
        const idx = pedestrians.length;
        const frac = ((k + 0.5) / perSeg + ((rIdx + sIdx) * 0.11 % 0.1)) % 1;
        const pos = sMin + frac * span;
        const dir = k % 2 === 0 ? br.dir : -br.dir;
        // Keep lateral jitter tiny (±0.32m) and verify it stays strictly on sidewalk
        let lat = ((k % 3) - 1) * 0.32;
        const candFx = br.axis === 'x' ? pos : testFixed + lat;
        const candFz = br.axis === 'z' ? pos : testFixed + lat;
        if (!isOnSafeSidewalk(candFx, candFz)) lat = 0;
        const spd = br.spd * (0.84 + ((idx * 17) % 10) * 0.035);
        const yaw = br.axis === 'z' ? (dir > 0 ? 0 : Math.PI) : (dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        pedestrians.push({
          axis: br.axis,
          fixed: testFixed + lat,
          min: sMin,
          max: sMax,
          pos,
          dir,
          spd,
          yaw,
          phase: idx * 0.93,
        });
      }
    });
  });

  const pedCount = Math.max(1, pedestrians.length);
  const pedInstMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const pedTorsoInst = new THREE.InstancedMesh(pedTorsoGeo, pedInstMat, pedCount);
  const pedHeadInst = new THREE.InstancedMesh(pedHeadGeo, pedInstMat, pedCount);
  const pedHairInst = new THREE.InstancedMesh(pedHairGeo, pedInstMat, pedCount);
  const pedLeftLegInst = new THREE.InstancedMesh(pedLegGeo, pedInstMat, pedCount);
  const pedRightLegInst = new THREE.InstancedMesh(pedLegGeo, pedInstMat, pedCount);
  const pedLeftArmInst = new THREE.InstancedMesh(pedArmGeo, pedInstMat, pedCount);
  const pedRightArmInst = new THREE.InstancedMesh(pedArmGeo, pedInstMat, pedCount);

  // Disabled castShadow on 300+ instanced NPCs for a huge shadow-pass FPS boost!
  pedTorsoInst.castShadow = false;
  pedTorsoInst.frustumCulled = false;
  pedHeadInst.frustumCulled = false;
  pedHairInst.frustumCulled = false;
  pedLeftLegInst.frustumCulled = false;
  pedRightLegInst.frustumCulled = false;
  pedLeftArmInst.frustumCulled = false;
  pedRightArmInst.frustumCulled = false;

  const pedDummy = new THREE.Object3D();
  pedDummy.rotation.order = 'YXZ';
  const pedCol = new THREE.Color();

  for (let i = 0; i < pedCount; i++) {
    pedTorsoInst.setColorAt(i, pedCol.setHex(pedShirtColors[i % pedShirtColors.length]));
    pedLeftArmInst.setColorAt(i, pedCol);
    pedRightArmInst.setColorAt(i, pedCol);
    pedHeadInst.setColorAt(i, pedCol.setHex(pedSkinColors[i % pedSkinColors.length]));
    pedHairInst.setColorAt(i, pedCol.setHex(pedHairColors[i % pedHairColors.length]));
    pedLeftLegInst.setColorAt(i, pedCol.setHex(pedPantsColors[i % pedPantsColors.length]));
    pedRightLegInst.setColorAt(i, pedCol);
  }
  [pedTorsoInst, pedHeadInst, pedHairInst, pedLeftLegInst, pedRightLegInst, pedLeftArmInst, pedRightArmInst].forEach((inst) => {
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    worldGroup.add(inst);
  });

  function writePedestrianMatrices(i, wx, wy, wz, yaw, swing) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);

    pedDummy.scale.set(1, 1, 1);
    pedDummy.rotation.set(0, yaw, 0);

    pedDummy.position.set(wx, wy + 0.98, wz);
    pedDummy.updateMatrix();
    pedTorsoInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.position.set(wx, wy + 1.48, wz);
    pedDummy.updateMatrix();
    pedHeadInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.position.set(wx - sinY * 0.02, wy + 1.54, wz - cosY * 0.02);
    pedDummy.updateMatrix();
    pedHairInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.rotation.set(swing, yaw, 0);
    pedDummy.position.set(wx - 0.13 * cosY, wy + 0.68, wz + 0.13 * sinY);
    pedDummy.updateMatrix();
    pedLeftLegInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.rotation.set(-swing, yaw, 0);
    pedDummy.position.set(wx + 0.13 * cosY, wy + 0.68, wz - 0.13 * sinY);
    pedDummy.updateMatrix();
    pedRightLegInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.rotation.set(-swing * 0.8, yaw, 0);
    pedDummy.position.set(wx - 0.31 * cosY, wy + 1.22, wz + 0.31 * sinY);
    pedDummy.updateMatrix();
    pedLeftArmInst.setMatrixAt(i, pedDummy.matrix);

    pedDummy.rotation.set(swing * 0.8, yaw, 0);
    pedDummy.position.set(wx + 0.31 * cosY, wy + 1.22, wz - 0.31 * sinY);
    pedDummy.updateMatrix();
    pedRightArmInst.setMatrixAt(i, pedDummy.matrix);
  }

  // Initialize all pedestrian matrices once so none start at origin
  for (let i = 0; i < pedCount; i++) {
    const p = pedestrians[i];
    const wx = p.axis === 'x' ? p.pos : p.fixed;
    const wz = p.axis === 'z' ? p.pos : p.fixed;
    writePedestrianMatrices(i, wx, 0.22, wz, p.yaw, 0);
  }
  pedTorsoInst.instanceMatrix.needsUpdate = true;
  pedHeadInst.instanceMatrix.needsUpdate = true;
  pedHairInst.instanceMatrix.needsUpdate = true;
  pedLeftLegInst.instanceMatrix.needsUpdate = true;
  pedRightLegInst.instanceMatrix.needsUpdate = true;
  pedLeftArmInst.instanceMatrix.needsUpdate = true;
  pedRightArmInst.instanceMatrix.needsUpdate = true;

  // --- 12. Outdoor NYC Network Nodes (Guaranteed Clear Open Parks & Waterfronts — ZERO overlap with buildings/roads/trees/props!) ---
  const nodeSpecs = [
    { id: 'N1', name: 'Central Park South Fiber Box', type: 'cabinet', x: -24.0, z: -20.0 },
    { id: 'N2', name: 'Central Park North BTS',       type: 'tower',   x: 34.0,  z: -96.0 },
    { id: 'N3', name: 'Central Park East Lawn Hub',   type: 'cabinet', x: 30.0,  z: -42.0 },
    { id: 'N4', name: 'Central Park West Lawn Box',   type: 'cabinet', x: -34.0, z: -42.0 },
    { id: 'N5', name: 'Battery Park West Relay',      type: 'tower',   x: -92.0, z: 148.0 },
    { id: 'N6', name: 'Battery Park East Cabinet',    type: 'cabinet', x: -16.0, z: 148.0 },
    { id: 'N7', name: 'Brooklyn Park North BTS',      type: 'tower',   x: 179.0, z: 24.0 },
    { id: 'N8', name: 'Brooklyn Park South Node',     type: 'cabinet', x: 179.0, z: 94.0 },
    { id: 'N9', name: 'Bronx Waterfront Park Tower',  type: 'tower',   x: -72.0, z: -242.0 },
    { id: 'N10', name: 'New Jersey Waterfront BTS',   type: 'tower',   x: -238.0, z: -38.0 },
  ];

  const placedNodeCoords = [];
  function isNodeSpotClear(cx, cz) {
    if (!isOnSolidCityLand(cx, cz, 3.4)) return false;
    if (isOnRoadOrBridge(cx, cz, 3.2)) return false;
    if (!isDoorClear(cx, cz, 4.0)) return false;
    // Keep well clear of Central Park organic pond & bow bridge
    if (cx > -40.5 && cx < -4.0 && cz > -92.0 && cz < -64.0) return false;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const bf = buildingFootprints[i];
      if (cx >= bf.minX - 4.0 && cx <= bf.maxX + 4.0 && cz >= bf.minZ - 4.0 && cz <= bf.maxZ + 4.0) {
        return false;
      }
    }
    for (let i = 0; i < treePositions.length; i++) {
      const dx = cx - treePositions[i][0];
      const dz = cz - treePositions[i][1];
      if (dx * dx + dz * dz < 16.0) return false; // 4m clearance from trees
    }
    for (let i = 0; i < propZones.length; i++) {
      const pz = propZones[i];
      if (Math.abs(cx - pz.x) < pz.rx + 2.8 && Math.abs(cz - pz.z) < pz.rz + 2.8) return false;
    }
    for (let i = 0; i < validLamps.length; i++) {
      const dx = cx - validLamps[i][0];
      const dz = cz - validLamps[i][1];
      if (dx * dx + dz * dz < 10.24) return false; // 3.2m clearance from streetlamps
    }
    for (let i = 0; i < placedNodeCoords.length; i++) {
      const dx = cx - placedNodeCoords[i][0];
      const dz = cz - placedNodeCoords[i][1];
      if (dx * dx + dz * dz < 324.0) return false; // Min 18m spacing between nodes
    }
    return true;
  }

  function findCleanNodeSpot(prefX, prefZ) {
    if (isNodeSpotClear(prefX, prefZ)) return [prefX, prefZ];
    for (let r = 3; r <= 48; r += 3) {
      const steps = Math.max(8, Math.round(r * 1.6));
      for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        const cx = prefX + Math.cos(a) * r;
        const cz = prefZ + Math.sin(a) * r;
        if (isNodeSpotClear(cx, cz)) return [cx, cz];
      }
    }
    return [prefX, prefZ];
  }

  for (const spec of nodeSpecs) {
    const [nx, nz] = findCleanNodeSpot(spec.x, spec.z);
    spec.x = nx;
    spec.z = nz;
    placedNodeCoords.push([nx, nz]);
    propZones.push({ x: nx, z: nz, rx: 3.4, rz: 3.4 });

    const group = new THREE.Group();
    group.position.set(spec.x, 0.15, spec.z);

    const pad = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 3.6), matSidewalk);
    pad.position.y = 0.1;
    group.add(pad);

    let indicatorY = 3.2;
    if (spec.type === 'tower') {
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.8, 1.6), matCabinet);
      base.position.y = 1.0;
      base.castShadow = true;
      group.add(base);

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 10.5, 6), matMetal);
      mast.position.y = 6.2;
      mast.castShadow = true;
      group.add(mast);

      const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 0.22), matMetalDark);
      bar.position.y = 10.5;
      group.add(bar);
      indicatorY = 11.7;
    } else {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.3, 1.3), matCabinet);
      cab.position.y = 1.25;
      cab.castShadow = true;
      group.add(cab);

      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.4, 6), matMetal);
      ant.position.set(0.6, 3.4, 0);
      group.add(ant);
      indicatorY = 3.3;
    }

    const lampMat = new THREE.MeshBasicMaterial({ color: 0x2ecc71 });
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), lampMat);
    lamp.position.y = indicatorY;
    group.add(lamp);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xff4757,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.9, 58, 8, 1, true), beamMat);
    beam.position.y = 29;
    beam.visible = false;
    group.add(beam);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x2ecc71,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.8, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);

    worldGroup.add(group);
    colliders.push({
      minX: spec.x - 1.0,
      maxX: spec.x + 1.0,
      minZ: spec.z - 1.0,
      maxZ: spec.z + 1.0,
    });

    nodes.push({
      ...spec,
      position: new THREE.Vector3(spec.x, 0, spec.z),
      status: 'online',
      repairProgress: 0,
      group,
      lamp,
      lampMat,
      beam,
      beamMat,
      ring,
      ringMat,
      indicatorY,
    });
  }

  // --- 13. 4 Enterable Mission Buildings (Snapped flush onto actual host building walls!) ---
  const buildingSpecs = [
    {
      id: 'B1',
      level: 1,
      levelLabel: 'Level 1 • Pemula',
      name: 'Sekolah Manhattan (Upper West)',
      roomType: 'school',
      issueType: 'cable_t568b',
      approxX: -80,
      approxZ: -79.5,
      face: 'east',
      signColor: 0x38bdf8,
    },
    {
      id: 'B2',
      level: 2,
      levelLabel: 'Level 2 • Menengah',
      name: 'Kafe & Co-Working SoHo (SW)',
      roomType: 'cafe',
      issueType: 'dhcp_gateway',
      approxX: -80,
      approxZ: 79.5,
      face: 'east',
      signColor: 0xf59e0b,
    },
    {
      id: 'B3',
      level: 3,
      levelLabel: 'Level 3 • Lanjutan',
      name: 'Gedung Kantor Midtown (Upper East)',
      roomType: 'office',
      issueType: 'ip_conflict',
      approxX: 82,
      approxZ: -20,
      face: 'west',
      signColor: 0xa855f7,
    },
    {
      id: 'B4',
      level: 4,
      levelLabel: 'Level 4 • Ahli',
      name: 'Klinik & Data Center Brooklyn (DUMBO)',
      roomType: 'clinic',
      issueType: 'wan_dns',
      approxX: 228,
      approxZ: 78,
      face: 'west',
      signColor: 0x10b981,
    },
    {
      id: 'B5',
      level: 5,
      levelLabel: 'Level 5 • Spesialis',
      name: 'Bursa Keuangan Jersey City (NJ)',
      roomType: 'trading',
      issueType: 'firewall_vlan',
      approxX: -282,
      approxZ: -30,
      face: 'east',
      signColor: 0xf43f5e,
    },
    {
      id: 'B6',
      level: 6,
      levelLabel: 'Level 6 • Master',
      name: 'Stasiun Siaran The Bronx',
      roomType: 'broadcast',
      issueType: 'bgp_fiber',
      approxX: 55,
      approxZ: -308,
      face: 'south',
      signColor: 0x06b6d4,
    },
  ];

  const doorGlassMat = new THREE.MeshStandardMaterial({
    color: 0x0b1726,
    roughness: 0.1,
    metalness: 0.8,
  });

  for (const bs of buildingSpecs) {
    // Snap entrance door flush onto the exact street-facing wall of its host building
    let host = buildingFootprints[0];
    let bestD = Infinity;
    for (let i = 0; i < buildingFootprints.length; i++) {
      const fp = buildingFootprints[i];
      const d = Math.hypot(fp.x - bs.approxX, fp.z - bs.approxZ);
      if (d < bestD) {
        bestD = d;
        host = fp;
      }
    }

    const isSouth = bs.face === 'south';
    const outDirX = isSouth ? 0 : (bs.face === 'east' ? 1 : -1);
    const outDirZ = isSouth ? 1 : 0;
    const doorX = isSouth ? host.x : (bs.face === 'east' ? host.maxX + 0.08 : host.minX - 0.08);
    const doorZ = isSouth ? host.maxZ + 0.08 : host.z;
    const exitX = doorX + outDirX * 2.2;
    const exitZ = doorZ + outDirZ * 2.2;

    const portalGroup = new THREE.Group();
    portalGroup.position.set(doorX, 0.22, doorZ);
    if (isSouth) portalGroup.rotation.y = -Math.PI / 2; // Rotate local +X outward to +Z (South)!
    const localOut = isSouth ? 1 : outDirX;

    const frameMat = new THREE.MeshStandardMaterial({ color: bs.signColor, roughness: 0.35, metalness: 0.4 });
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), frameMat);
    leftPost.position.set(0, 1.6, -1.15);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), frameMat);
    rightPost.position.set(0, 1.6, 1.15);
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 2.62), frameMat);
    topBar.position.set(0, 3.3, 0);
    // Recessed double glass entrance door flush on building wall
    const glassDoor = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.05, 2.05), doorGlassMat);
    glassDoor.position.set(-localOut * 0.04, 1.52, 0);
    const doorMullion = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.05, 0.08), matMetal);
    doorMullion.position.set(localOut * 0.02, 1.52, 0);
    portalGroup.add(leftPost, rightPost, topBar, glassDoor, doorMullion);

    // Storefront awning canopy + glowing neon mission sign flush on the building facade
    const awning = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 3.2), frameMat);
    awning.position.set(localOut * 0.62, 3.25, 0);
    awning.rotation.z = -localOut * 0.22;
    portalGroup.add(awning);

    const signLabels = {
      B1: ['MANHATTAN SCHOOL', 'LVL 1 • LAB KOMPUTER', '#38bdf8'],
      B2: ['SOHO CAFE & HUB', 'LVL 2 • WI-FI / DHCP', '#f59e0b'],
      B3: ['MIDTOWN TOWER', 'LVL 3 • SERVER ROOM', '#c084fc'],
      B4: ['BROOKLYN CLINIC', 'LVL 4 • DATA CENTER', '#34d399'],
      B5: ['JERSEY EXCHANGE', 'LVL 5 • FIREWALL/VLAN', '#fb7185'],
      B6: ['BRONX BROADCAST', 'LVL 6 • BGP / FIBER', '#22d3ee'],
    };
    const [sTitle, sSub, sAccent] = signLabels[bs.id] || [bs.name, bs.levelLabel, '#38bdf8'];
    const signTex = createBillboardTexture('#0f172a', sAccent, sTitle, sSub);
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 1.45, 4.4),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    signMesh.position.set(localOut * 0.18, 4.45, 0);
    portalGroup.add(signMesh);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff4757,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.55, 24), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(localOut * 1.65, 0.08, 0);
    portalGroup.add(ring);

    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.0, 68, 8, 1, true), beamMat);
    beam.position.set(localOut * 1.65, 34, 0);
    portalGroup.add(beam);

    worldGroup.add(portalGroup);

    buildings.push({
      ...bs,
      doorX,
      doorZ,
      exitX,
      exitZ,
      doorPos: new THREE.Vector3(doorX + outDirX * 1.4, 0, doorZ + outDirZ * 1.4),
      exitPos: new THREE.Vector3(exitX, 0, exitZ),
      status: 'fault',
      attempts: 0,
      portalGroup,
      ring,
      ringMat,
      beam,
      beamMat,
    });
  }

  // --- 14. Rich Procedural 3D Interior Room Builder ---
  const interiorTexCache = {};

  function getInteriorFloorTex(roomType) {
    if (interiorTexCache[roomType]) return interiorTexCache[roomType];
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');

    if (roomType === 'cafe') {
      // Warm wooden planks
      ctx.fillStyle = '#7c5338';
      ctx.fillRect(0, 0, 128, 128);
      for (let y = 0; y < 128; y += 16) {
        ctx.fillStyle = y % 32 === 0 ? '#8c5e3f' : '#6f4830';
        ctx.fillRect(0, y, 128, 15);
        ctx.fillStyle = 'rgba(20,10,5,0.35)';
        ctx.fillRect(0, y + 15, 128, 1);
      }
    } else if (roomType === 'office') {
      // Server-room raised perforated tiles
      ctx.fillStyle = '#2b3440';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = '#18202a';
      ctx.lineWidth = 2;
      for (let g = 0; g <= 128; g += 32) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 128); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(128, g); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(56,189,248,0.16)';
      for (let y = 12; y < 128; y += 32) {
        for (let x = 12; x < 128; x += 32) ctx.fillRect(x, y, 8, 8);
      }
    } else {
      // Glossy ceramic floor tiles (school / clinic)
      ctx.fillStyle = roomType === 'clinic' ? '#e8eff5' : '#dcd6c8';
      ctx.fillRect(0, 0, 128, 128);
      ctx.strokeStyle = 'rgba(100,116,139,0.28)';
      ctx.lineWidth = 2;
      for (let g = 0; g <= 128; g += 32) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 128); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(128, g); ctx.stroke();
      }
    }
    const tex = configureRepeatTex(c, 5, 4, true);
    interiorTexCache[roomType] = tex;
    return tex;
  }

  function createSkylineWindowTex() {
    if (interiorTexCache.skylineWin) return interiorTexCache.skylineWin;
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#1e40af');
    g.addColorStop(0.55, '#60a5fa');
    g.addColorStop(1, '#dbeafe');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Manhattan skyline silhouettes outside window
    ctx.fillStyle = '#1e293b';
    const bHeights = [52, 80, 44, 96, 62, 74, 48, 88, 56, 68, 42, 78];
    bHeights.forEach((bh, i) => {
      const bx = i * 22;
      ctx.fillRect(bx, 128 - bh, 19, bh);
      ctx.fillStyle = '#fde68a';
      for (let wy = 128 - bh + 8; wy < 120; wy += 10) {
        for (let wx = bx + 4; wx < bx + 15; wx += 6) {
          if ((wx + wy) % 3 !== 0) ctx.fillRect(wx, wy, 3, 4);
        }
      }
      ctx.fillStyle = '#1e293b';
    });
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    interiorTexCache.skylineWin = tex;
    return tex;
  }

  function createWallBoardTex(bg, border, title, line1, line2) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = border;
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = border;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 128, 36);
    ctx.fillStyle = bg === '#f8fafc' ? '#334155' : '#e2e8f0';
    ctx.font = 'bold 14px ui-monospace, monospace';
    ctx.fillText(line1, 128, 72);
    ctx.fillText(line2, 128, 98);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function clearGroup(grp) {
    while (grp.children.length > 0) grp.remove(grp.children[0]);
  }

  // Procedural Exposed Brick Wall Texture for SoHo Cafe
  function createBrickWallTex() {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#4a2c22';
    ctx.fillRect(0, 0, 256, 256);
    const bh = 20, bw = 48;
    for (let row = 0; row < 14; row++) {
      const off = (row % 2) * (bw / 2);
      for (let col = -1; col < 7; col++) {
        const shade = 115 + ((row * 31 + col * 17) % 38);
        ctx.fillStyle = `rgb(${shade}, ${Math.floor(shade * 0.48)}, ${Math.floor(shade * 0.36)})`;
        ctx.fillRect(col * bw + off + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 2);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function buildInteriorScene(building) {
    clearGroup(interiorGroup);
    interiorColliders = [];
    const roomMonitors = [];
    const roomLeds = [];
    const rackBlinkLeds = [];
    const isFault = building.status === 'fault';
    const rt = building.roomType || 'school';

    // Distinct room dimensions, palettes & atmosphere per building
    const roomDims = {
      school:    { w: 24, d: 18, h: 4.6, wall: 0xf5efe0, ceil: 0xfaf7ef, light: 0xfffdf5 },
      cafe:      { w: 20, d: 16, h: 4.5, wall: 0x6b3e2e, ceil: 0x291c16, light: 0xffc87c },
      office:    { w: 28, d: 20, h: 4.8, wall: 0xe2e8f0, ceil: 0xf1f5f9, light: 0xeef6ff },
      clinic:    { w: 24, d: 18, h: 4.6, wall: 0xcbd5e1, ceil: 0xdbe2ea, light: 0xdff2ef },
      trading:   { w: 30, d: 22, h: 6.4, wall: 0x111827, ceil: 0x090d16, light: 0xcbe5ff },
      broadcast: { w: 28, d: 20, h: 5.4, wall: 0x111827, ceil: 0x090d16, light: 0xdbeafe },
    };
    const cfg = roomDims[rt] || roomDims.school;
    const roomW = cfg.w, roomD = cfg.d, roomH = cfg.h;
    const halfW = roomW / 2, halfD = roomD / 2;

    // Themed Floor & Wall Materials
    const floorMat = new THREE.MeshStandardMaterial({
      map: getInteriorFloorTex(rt),
      roughness: rt === 'cafe' ? 0.52 : rt === 'clinic' ? 0.48 : rt === 'office' ? 0.72 : 0.34,
      metalness: rt === 'clinic' ? 0.04 : 0.05,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.3, roomD), floorMat);
    floor.position.y = -0.15;
    floor.receiveShadow = true;
    interiorGroup.add(floor);

    const wallMat = rt === 'cafe'
      ? new THREE.MeshStandardMaterial({ map: createBrickWallTex(), roughness: 0.88 })
      : new THREE.MeshStandardMaterial({ color: cfg.wall, roughness: 0.82 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: cfg.ceil, roughness: 0.9 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.3 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.62 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4a2e1b, roughness: 0.65 });
    const deskMat = new THREE.MeshStandardMaterial({ color: rt === 'cafe' ? 0x8d5b3c : rt === 'school' ? 0xd6b588 : 0x64748b, roughness: 0.58 });
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 });
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.24, roughness: 0.1, metalness: 0.45 });
    const screenLiveMat = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x2ecc71 });
    roomMonitors.push(screenLiveMat);

    // Outer Shell
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.3), wallMat);
    backWall.position.set(0, roomH / 2, -halfD);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, roomH, roomD), wallMat);
    leftWall.position.set(-halfW, roomH / 2, 0);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.3, roomH, roomD), wallMat);
    rightWall.position.set(halfW, roomH / 2, 0);
    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(roomW, roomH, 0.3), wallMat);
    frontWall.position.set(0, roomH / 2, halfD);
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.2, roomD), ceilMat);
    ceiling.position.set(0, roomH + 0.05, 0);
    interiorGroup.add(backWall, leftWall, rightWall, frontWall, ceiling);

    // Primary Interior Lighting (balanced to prevent HDR bloom washout in light rooms like Clinic)
    const mainIntensity = rt === 'clinic' ? 11.5 : rt === 'cafe' ? 18 : 22;
    const backIntensity = rt === 'clinic' ? 8.5 : 14;
    const mainLight = new THREE.PointLight(cfg.light, mainIntensity, roomW + 10, 1.35);
    mainLight.position.set(0, roomH - 0.7, halfD * 0.2);
    interiorGroup.add(mainLight);
    const backLight = new THREE.PointLight(rt === 'trading' || rt === 'broadcast' ? 0x38bdf8 : cfg.light, backIntensity, roomW + 6, 1.45);
    backLight.position.set(0, roomH - 0.8, -halfD * 0.45);
    interiorGroup.add(backLight);

    // Helpers
    function addRoomSign(x, y, z, text, accent = '#38bdf8', rotY = 0) {
      const c = document.createElement('canvas');
      c.width = 384; c.height = 64;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 384, 64);
      ctx.strokeStyle = accent; ctx.lineWidth = 4; ctx.strokeRect(3, 3, 378, 58);
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 21px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(text, 192, 33);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.58, 0.1), new THREE.MeshBasicMaterial({ map: tex }));
      sign.position.set(x, y, z);
      sign.rotation.y = rotY;
      interiorGroup.add(sign);
    }

    const cableLiveMat = new THREE.MeshStandardMaterial({
      color: isFault ? 0xef4444 : 0x06b6d4,
      emissive: new THREE.Color(isFault ? 0xef4444 : 0x06b6d4),
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    roomLeds.push(cableLiveMat);
    function addCableCurve(pts) {
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.045, 5, false), cableLiveMat);
      interiorGroup.add(tube);
    }
    function addPlant(px, pz) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.26, 0.58, 8), matWoodPier);
      pot.position.set(px, 0.29, pz);
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: 0x2f855a, roughness: 0.85 }));
      leaf.position.set(px, 0.92, pz);
      interiorGroup.add(pot, leaf);
    }

    // Live Canvas Status Monitor Texture
    const liveMonCanvas = document.createElement('canvas');
    liveMonCanvas.width = 256; liveMonCanvas.height = 144;
    const liveMonCtx = liveMonCanvas.getContext('2d');
    const liveMonTex = new THREE.CanvasTexture(liveMonCanvas);
    liveMonTex.colorSpace = THREE.SRGBColorSpace;
    const liveMonMat = new THREE.MeshBasicMaterial({ map: liveMonTex });

    function drawLiveMonitor(mode) {
      liveMonCtx.fillStyle = mode === 'online' ? '#052e16' : mode === 'ups_off' ? '#271a03' : '#2a0a0f';
      liveMonCtx.fillRect(0, 0, 256, 144);
      liveMonCtx.strokeStyle = mode === 'online' ? '#22c55e' : mode === 'ups_off' ? '#f59e0b' : '#ef4444';
      liveMonCtx.lineWidth = 4; liveMonCtx.strokeRect(6, 6, 244, 132);
      liveMonCtx.fillStyle = mode === 'online' ? '#4ade80' : mode === 'ups_off' ? '#fbbf24' : '#fb7185';
      liveMonCtx.font = 'bold 20px monospace'; liveMonCtx.textAlign = 'center';
      liveMonCtx.fillText(mode === 'online' ? 'NETWORK ONLINE' : mode === 'ups_off' ? 'UPS POWER TRIPPED' : 'LINK DOWN / ERROR', 128, 54);
      liveMonCtx.fillStyle = '#e2e8f0'; liveMonCtx.font = '14px monospace';
      liveMonCtx.fillText(mode === 'online' ? '1000 Mbps • Ping 4ms ✓' : mode === 'ups_off' ? 'Nyalakan Panel UPS dulu!' : `${building.levelLabel} • Periksa`, 128, 92);
      liveMonCtx.fillStyle = '#94a3b8'; liveMonCtx.font = '12px monospace';
      liveMonCtx.fillText(building.name.slice(0, 28), 128, 120);
      liveMonTex.needsUpdate = true;
    }

    const needsUpsReset = isFault && ['office', 'clinic', 'trading', 'broadcast'].includes(rt);
    drawLiveMonitor(isFault ? (needsUpsReset ? 'ups_off' : 'fault') : 'online');

    // Exit Door (Front Wall)
    const exitDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 2.85, 0.25),
      new THREE.MeshStandardMaterial({ color: rt === 'cafe' ? 0x7c4a24 : 0x0ea5e9, roughness: 0.35 })
    );
    exitDoor.position.set(0, 1.42, halfD - 0.2);
    interiorGroup.add(exitDoor);
    addRoomSign(0, 3.25, halfD - 0.25, 'PINTU KELUAR • NYC', '#38bdf8');
    const exitDoorPos = new THREE.Vector3(0, 0, halfD - 1.4);
    const spawnPos = new THREE.Vector3(0, 0, halfD - 2.6);
    const exitRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.25, 20), new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }));
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.04, exitDoorPos.z);
    interiorGroup.add(exitRing);

    // Per-building interactive coordinates (customized to fit each building's real architecture!)
    let workstationPos, clientCheckPos, upsPos = null, npcXY = [3.5, halfD - 3.0];
    let monitor = null, targetRing = null, clientCheckRing = null, upsRing = null, upsLedMat = null;

    function placeTargetRing(x, z, col) {
      const r = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.38, 22), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
      r.rotation.x = -Math.PI / 2; r.position.set(x, 0.05, z);
      interiorGroup.add(r);
      return r;
    }
    function placeUpsCabinet(ux, uz, ringOffX, ringOffZ) {
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.85, 0.9), rackMat);
      cab.position.set(ux, 0.925, uz);
      upsLedMat = new THREE.MeshBasicMaterial({ color: needsUpsReset ? 0xff4757 : 0x22c55e });
      const led = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.24, 0.08), upsLedMat);
      led.position.set(ux, 1.45, uz + 0.48);
      interiorGroup.add(cab, led);
      addRoomSign(ux, 2.45, uz + 0.2, 'PANEL UPS / MCB', '#f97316');
      interiorColliders.push({ minX: ux - 0.7, maxX: ux + 0.7, minZ: uz - 0.5, maxZ: uz + 0.5 });
      upsPos = new THREE.Vector3(ux + ringOffX, 0, uz + ringOffZ);
      upsRing = placeTargetRing(upsPos.x, upsPos.z, needsUpsReset ? 0xf97316 : 0x2ecc71);
    }

    // =========================================================================
    // 1. SEKOLAH MANHATTAN — Locker Hallway + Classroom Computer Lab (NO glass server room!)
    // =========================================================================
    if (rt === 'school') {
      // Classroom Partition Wall separating Front Locker Corridor (z > 4.2) from Computer Lab (z < 4.2)
      for (const side of [-1, 1]) {
        const pw = 9.5;
        const px = side * (2.5 + pw * 0.5);
        const pWall = new THREE.Mesh(new THREE.BoxGeometry(pw, roomH, 0.24), wallMat);
        pWall.position.set(px, roomH / 2, 4.2);
        interiorGroup.add(pWall);
        interiorColliders.push({ minX: px - pw / 2, maxX: px + pw / 2, minZ: 4.02, maxZ: 4.38 });
      }
      addRoomSign(0, 3.5, 4.2, 'LAB KOMPUTER SEKOLAH', '#38bdf8');

      // Blue Student Lockers lining Front Hallway
      const lockerMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.45, metalness: 0.35 });
      for (const side of [-1, 1]) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.1, 4.0), lockerMat);
        row.position.set(side * (halfW - 0.55), 1.05, 6.6);
        interiorGroup.add(row);
        interiorColliders.push({ minX: side * (halfW - 0.95), maxX: side * (halfW - 0.15), minZ: 4.5, maxZ: 8.7 });
      }

      // Classic Green Chalkboard + Round Wall Clock + Raised Teacher Podium at Back Wall!
      const chalkBoard = new THREE.Mesh(new THREE.BoxGeometry(8.4, 2.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 }));
      chalkBoard.position.set(-1.5, 2.4, -halfD + 0.22);
      const chalkFrame = new THREE.Mesh(new THREE.BoxGeometry(8.7, 2.55, 0.08), woodMat);
      chalkFrame.position.set(-1.5, 2.4, -halfD + 0.18);
      const clockFace = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 16), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      clockFace.rotation.x = Math.PI / 2; clockFace.position.set(4.5, 3.4, -halfD + 0.22);
      const podium = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 2.4), woodMat);
      podium.position.set(-1.5, 0.12, -6.8);
      const teacherDesk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.82, 1.1), woodMat);
      teacherDesk.position.set(-1.5, 0.65, -6.6);
      interiorGroup.add(chalkFrame, chalkBoard, clockFace, podium, teacherDesk);
      interiorColliders.push({ minX: -2.9, maxX: -0.1, minZ: -7.2, maxZ: -6.0 });

      // 4 Neat Student Computer Lab Desks
      for (const [rx, rz] of [[-6.8, -2.6], [4.2, -2.6], [-6.8, 1.0], [4.2, 1.0]]) {
        const d = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.78, 1.15), deskMat);
        d.position.set(rx, 0.39, rz);
        interiorGroup.add(d);
        for (const mx of [-1.1, 1.1]) {
          const mon = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.5, 0.08), screenLiveMat);
          mon.position.set(rx + mx, 1.1, rz - 0.2);
          const ch = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.48, 0.5), chairMat);
          ch.position.set(rx + mx, 0.26, rz + 0.8);
          interiorGroup.add(mon, ch);
        }
        interiorColliders.push({ minX: rx - 2.05, maxX: rx + 2.05, minZ: rz - 0.6, maxZ: rz + 0.75 });
      }

      // Compact Wall-Mounted School Network Switch Cabinet in Back-Right Corner (NOT a giant 42U rack!)
      const wallBox = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.5, 0.75), new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.4 }));
      wallBox.position.set(8.6, 1.65, -halfD + 0.55);
      monitor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.76, 0.1), liveMonMat);
      monitor.position.set(8.6, 1.7, -halfD + 0.96);
      const ledB = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x22c55e });
      rackBlinkLeds.push(ledB);
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.08), ledB);
      ledStrip.position.set(8.6, 1.1, -halfD + 0.95);
      interiorGroup.add(wallBox, monitor, ledStrip);
      addRoomSign(8.6, 3.0, -halfD + 0.3, 'SWITCH LAB T568B', '#facc15');
      workstationPos = new THREE.Vector3(8.6, 0, -6.4);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      // Client Inspection PC on Left Wall Bench
      const cDesk = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.78, 1.2), deskMat);
      cDesk.position.set(-10.8, 0.39, -5.8);
      const cMon = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.58, 0.92), liveMonMat);
      cMon.position.set(-10.4, 1.12, -5.8);
      interiorGroup.add(cDesk, cMon);
      interiorColliders.push({ minX: -11.6, maxX: -10.0, minZ: -6.5, maxZ: -5.1 });
      clientCheckPos = new THREE.Vector3(-8.8, 0, -5.8);
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      // Neat wall-and-baseboard structured cable conduit (ZERO floating mid-air cables!)
      const conduitPts = [
        [-10.8, 0.72, -5.8],
        [-11.72, 0.06, -5.8],
        [-11.72, 0.06, -8.72],
        [8.6, 0.06, -8.72],
        [8.6, 1.0, -8.72],
      ];
      for (let i = 0; i < conduitPts.length - 1; i++) {
        const a = new THREE.Vector3(...conduitPts[i]);
        const b = new THREE.Vector3(...conduitPts[i + 1]);
        const len = a.distanceTo(b);
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, len, 6), cableLiveMat);
        seg.position.copy(a).add(b).multiplyScalar(0.5);
        seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
        interiorGroup.add(seg);
      }
      npcXY = [2.8, 6.2];

    // =========================================================================
    // 2. KAFE SOHO — Exposed Brick Coffee Shop, L-Bar, Pastry Case, Sofas & Wall Router!
    // =========================================================================
    } else if (rt === 'cafe') {
      // L-Shaped Wooden Barista Counter (Left Side) + Chrome Espresso Machine + Glass Pastry Case
      const barMain = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.08, 7.6), darkWoodMat);
      barMain.position.set(-6.4, 0.54, -1.2);
      const barTop = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 7.8), woodMat);
      barTop.position.set(-6.4, 1.12, -1.2);
      const barReturn = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.08, 1.3), darkWoodMat);
      barReturn.position.set(-8.1, 0.54, 2.2);
      const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.72, 1.25), matMetal);
      espresso.position.set(-6.4, 1.52, -2.6);
      const pastryGlass = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 1.8), glassMat);
      pastryGlass.position.set(-6.35, 1.54, 0.4);
      // Colorful pastries inside display case
      for (const [py, pz, col] of [[1.3, 0.0, 0xf59e0b], [1.3, 0.6, 0xec4899], [1.62, 0.3, 0x92400e]]) {
        const donut = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.07, 6, 10), new THREE.MeshStandardMaterial({ color: col }));
        donut.rotation.x = Math.PI / 2; donut.position.set(-6.35, py, pz);
        interiorGroup.add(donut);
      }
      interiorGroup.add(barMain, barTop, barReturn, espresso, pastryGlass);
      interiorColliders.push({ minX: -7.2, maxX: -5.6, minZ: -5.1, maxZ: 2.7 });
      interiorColliders.push({ minX: -9.8, maxX: -6.4, minZ: 1.5, maxZ: 2.9 });

      // Giant Chalkboard Coffee Menu on Left-Back Wall
      const menuTex = createWallBoardTex('#1c1917', '#f59e0b', 'SOHO ARTISAN COFFEE', 'ESPRESSO $4 • LATTE $5 • CROISSANT $4', 'FREE WI-FI: SoHo_Cafe • 192.168.1.1');
      const menuBoard = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.0, 0.1), new THREE.MeshBasicMaterial({ map: menuTex }));
      menuBoard.position.set(-4.2, 2.65, -halfD + 0.22);
      interiorGroup.add(menuBoard);

      // Cozy Brown Leather Sofas + Round Cafe Tables + 3D Coffee Mugs + Warm Edison Pendant Lights
      const leatherMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.55 });
      const mugMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25 });
      const edisonMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      for (const [tx, tz] of [[4.2, -0.4], [4.2, 3.4], [-0.4, 0.8]]) {
        const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.92, 0.78, 14), woodMat);
        tbl.position.set(tx, 0.39, tz);
        const mug = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.14, 8), mugMat);
        mug.position.set(tx + 0.25, 0.86, tz + 0.15);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.8, 4), trimMat);
        cord.position.set(tx, roomH - 0.9, tz);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), edisonMat);
        bulb.position.set(tx, roomH - 1.82, tz);
        interiorGroup.add(tbl, mug, cord, bulb);
        interiorColliders.push({ minX: tx - 0.96, maxX: tx + 0.96, minZ: tz - 0.96, maxZ: tz + 0.96 });
      }
      // Leather Sofa against right wall
      const sofa = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 4.4), leatherMat);
      sofa.position.set(8.8, 0.48, 1.4);
      interiorGroup.add(sofa);
      interiorColliders.push({ minX: 8.1, maxX: 9.5, minZ: -0.9, maxZ: 3.7 });

      // Compact Wooden Staff Desk & Tabletop Wi-Fi Router in Back-Right Corner (NO server rack!)
      const staffDesk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.86, 1.2), darkWoodMat);
      staffDesk.position.set(5.4, 0.43, -6.5);
      const routerBox = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.55), rackMat);
      routerBox.position.set(5.4, 0.96, -6.5);
      for (const ax of [-0.3, 0.3]) {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.45, 6), rackMat);
        ant.position.set(5.4 + ax, 1.25, -6.65);
        interiorGroup.add(ant);
      }
      monitor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.72, 0.1), liveMonMat);
      monitor.position.set(5.4, 1.75, -7.2);
      const ledC = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x22c55e });
      rackBlinkLeds.push(ledC);
      const rLed = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.08), ledC);
      rLed.position.set(5.4, 0.98, -6.2);
      interiorGroup.add(staffDesk, routerBox, monitor, rLed);
      addRoomSign(5.4, 2.8, -halfD + 0.25, 'MEJA ROUTER WI-FI', '#f59e0b');
      interiorColliders.push({ minX: 4.0, maxX: 6.8, minZ: -7.2, maxZ: -5.8 });
      workstationPos = new THREE.Vector3(5.4, 0, -4.9);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      // Customer Laptop Inspection Point on Front-Left Table
      clientCheckPos = new THREE.Vector3(-2.6, 0, 4.4);
      const lapTbl = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.78, 12), woodMat);
      lapTbl.position.set(-4.2, 0.39, 4.4);
      const lapScr = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.36, 0.06), liveMonMat);
      lapScr.position.set(-4.2, 0.98, 4.4); lapScr.rotation.y = Math.PI / 2;
      interiorGroup.add(lapTbl, lapScr);
      interiorColliders.push({ minX: -5.1, maxX: -3.3, minZ: 3.5, maxZ: 5.3 });
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      addPlant(-8.8, 6.8); addPlant(8.8, 6.8);
      npcXY = [-4.2, -3.6];

    // =========================================================================
    // 3. KANTOR MIDTOWN — Marble Lobby + Glass Meeting Room (Left) + Cubicles + Corner NOC!
    // =========================================================================
    } else if (rt === 'office') {
      // Front-Center Marble Reception Desk
      const rec = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.08, 1.1), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 }));
      rec.position.set(0, 0.54, 4.8);
      interiorGroup.add(rec);
      interiorColliders.push({ minX: -2.4, maxX: 2.4, minZ: 4.2, maxZ: 5.4 });

      // Left-Side Glass-Walled Conference / Meeting Room (x: -13.8..-4.6, z: -4.0..+3.5)
      const meetGlass = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.4, 7.5), glassMat);
      meetGlass.position.set(-4.6, 1.75, -0.25);
      const confTbl = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 5.4), darkWoodMat);
      confTbl.position.set(-9.4, 0.4, -0.25);
      const confTv = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.4, 2.6), screenLiveMat);
      confTv.position.set(-13.7, 2.1, -0.25);
      interiorGroup.add(meetGlass, confTbl, confTv);
      addRoomSign(-4.6, 3.7, -0.25, 'MEETING ROOM', '#38bdf8', Math.PI / 2);
      interiorColliders.push({ minX: -11.0, maxX: -7.8, minZ: -3.1, maxZ: 2.6 });

      // Right-Side Open-Plan Cubicles
      for (const cz of [-1.2, 2.2]) {
        const cub = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 1.4), deskMat);
        cub.position.set(8.6, 0.4, cz);
        const part = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.35, 0.12), trimMat);
        part.position.set(8.6, 0.68, cz - 0.68);
        const mon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.52, 0.08), screenLiveMat);
        mon.position.set(8.6, 1.1, cz - 0.3);
        interiorGroup.add(cub, part, mon);
        interiorColliders.push({ minX: 6.3, maxX: 10.9, minZ: cz - 0.8, maxZ: cz + 0.8 });
      }

      // Back-Right Corner Glass NOC Server Room (x: +2.0..+13.8, z: -9.8..-4.5)
      const nocFrontGlass = new THREE.Mesh(new THREE.BoxGeometry(7.6, 3.6, 0.12), glassMat);
      nocFrontGlass.position.set(9.8, 1.85, -4.5);
      interiorGroup.add(nocFrontGlass);
      interiorColliders.push({ minX: 6.0, maxX: 13.6, minZ: -4.65, maxZ: -4.35 });
      addRoomSign(4.2, 3.6, -4.5, 'RUANG SERVER NOC', '#38bdf8');

      // 42U NOC Rack + Side Rack in Back-Right Corner
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 1.4), rackMat);
      rack.position.set(5.4, 1.4, -8.5);
      monitor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 0.12), liveMonMat);
      monitor.position.set(5.4, 2.1, -7.76);
      interiorGroup.add(rack, monitor);
      for (let r = 0; r < 5; r++) {
        const lm = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x22c55e });
        rackBlinkLeds.push(lm);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.08), lm);
        bar.position.set(5.4, 0.5 + r * 0.3, -7.76);
        interiorGroup.add(bar);
      }
      interiorColliders.push({ minX: 4.0, maxX: 6.8, minZ: -9.3, maxZ: -7.7 });
      workstationPos = new THREE.Vector3(5.4, 0, -6.5);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      placeUpsCabinet(10.8, -8.5, 0, 1.8);

      // Finance PC Inspection Station in Back-Left
      const finDesk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1.1), deskMat);
      finDesk.position.set(-7.2, 0.4, -7.6);
      const finMon = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.08), liveMonMat);
      finMon.position.set(-7.2, 1.14, -7.6);
      interiorGroup.add(finDesk, finMon);
      interiorColliders.push({ minX: -8.4, maxX: -6.0, minZ: -8.2, maxZ: -7.0 });
      clientCheckPos = new THREE.Vector3(-7.2, 0, -5.8);
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      npcXY = [4.4, 5.6];

    // =========================================================================
    // 4. KLINIK BROOKLYN — Clean Medical Clinic, Waiting Area, Curtained Exam Bays!
    // =========================================================================
    } else if (rt === 'clinic') {
      const tealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.45 });
      const curtainMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.72, side: THREE.DoubleSide });

      // Big Glowing Green Medical Cross on Back Wall
      const crossMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
      const cV = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.6, 0.1), crossMat);
      cV.position.set(-1.5, 3.0, -halfD + 0.22);
      const cH = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 0.1), crossMat);
      cH.position.set(-1.5, 3.0, -halfD + 0.22);
      interiorGroup.add(cV, cH);

      // Curved Nurse Reception Desk (Front-Left) + Patient Waiting Chairs (Right)
      const nurseDesk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 1.05, 16, 1, false, 0, Math.PI), tealMat);
      nurseDesk.position.set(-5.8, 0.52, 4.4);
      interiorGroup.add(nurseDesk);
      interiorColliders.push({ minX: -8.1, maxX: -3.5, minZ: 3.3, maxZ: 5.5 });

      for (const wz of [1.2, 3.4, 5.6]) {
        const row = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.58, 0.75), tealMat);
        row.position.set(7.6, 0.29, wz);
        interiorGroup.add(row);
        interiorColliders.push({ minX: 5.8, maxX: 9.4, minZ: wz - 0.42, maxZ: wz + 0.42 });
      }

      // 2 Medical Exam Bays on Left with Hanging Privacy Curtains, Beds & IV Stands
      for (const bz of [-4.8, -0.6]) {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.82, 1.35), new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.55 }));
        bed.position.set(-8.6, 0.41, bz);
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.9), new THREE.MeshStandardMaterial({ color: 0xffffff }));
        pil.position.set(-9.6, 0.94, bz);
        const ivPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.9, 6), matMetal);
        ivPole.position.set(-7.0, 0.95, bz - 0.8);
        const curtain = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.6), curtainMat);
        curtain.position.set(-8.6, 2.1, bz + 1.4);
        interiorGroup.add(bed, pil, ivPole, curtain);
        interiorColliders.push({ minX: -10.1, maxX: -7.1, minZ: bz - 0.72, maxZ: bz + 0.72 });
      }

      // Medical Records & ISP Modem Station (Back-Center) + UPS (Back-Right)
      const medDesk = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.95, 1.3), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 }));
      medDesk.position.set(1.5, 0.48, -7.4);
      monitor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.88, 0.1), liveMonMat);
      monitor.position.set(1.5, 1.45, -7.6);
      const lm = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x22c55e });
      rackBlinkLeds.push(lm);
      const modem = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.24, 0.55), rackMat);
      modem.position.set(1.5, 1.08, -7.1);
      const mLed = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.08, 0.08), lm);
      mLed.position.set(1.5, 1.1, -6.8);
      interiorGroup.add(medDesk, monitor, modem, mLed);
      addRoomSign(1.5, 2.8, -halfD + 0.25, 'MODEM ISP & REKAM MEDIS', '#10b981');
      interiorColliders.push({ minX: -0.1, maxX: 3.1, minZ: -8.1, maxZ: -6.7 });
      workstationPos = new THREE.Vector3(1.5, 0, -5.6);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      placeUpsCabinet(8.6, -7.4, 0, 1.7);

      // Nurse Records PC Inspection Point
      clientCheckPos = new THREE.Vector3(-2.6, 0, 4.4);
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      npcXY = [3.6, 6.2];

    // =========================================================================
    // 5. BURSA JERSEY CITY — Soaring Double-Height Trading Hall + 360° Suspended Ticker Ring!
    // =========================================================================
    } else if (rt === 'trading') {
      // Suspended 360° Octagonal Glowing Stock Ticker Ring Overhead!
      const tickerMat = new THREE.MeshBasicMaterial({ color: isFault ? 0xf43f5e : 0x22c55e, side: THREE.DoubleSide });
      roomMonitors.push(tickerMat);
      const tickerRing = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 1.1, 8, 1, true), tickerMat);
      tickerRing.position.set(0, 4.8, 0.8);
      const pitStage = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.22, 8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4 }));
      pitStage.position.set(0, 0.11, 0.8);
      interiorGroup.add(tickerRing, pitStage);

      // 4 Long Triple-Monitor Trading Desks flanking the Trading Pit
      for (const [tx, tz] of [[-9.6, -1.6], [9.6, -1.6], [-9.6, 3.8], [9.6, 3.8]]) {
        const td = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.84, 1.5), deskMat);
        td.position.set(tx, 0.42, tz);
        interiorGroup.add(td);
        for (const mx of [-1.7, 0, 1.7]) {
          const mon = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.65, 0.08), screenLiveMat);
          mon.position.set(tx + mx, 1.2, tz - 0.25);
          interiorGroup.add(mon);
        }
        interiorColliders.push({ minX: tx - 2.75, maxX: tx + 2.75, minZ: tz - 0.8, maxZ: tz + 0.8 });
      }

      // Neon-Blue Firewall & VLAN Data Center Wall in Rear
      const rack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.2, 1.5), rackMat);
      rack.position.set(0, 1.6, -9.4);
      monitor = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.1, 0.12), liveMonMat);
      monitor.position.set(0, 2.35, -8.62);
      interiorGroup.add(rack, monitor);
      for (let r = 0; r < 6; r++) {
        const lm = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x38bdf8 });
        rackBlinkLeds.push(lm);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.08), lm);
        bar.position.set(0, 0.5 + r * 0.3, -8.62);
        interiorGroup.add(bar);
      }
      addRoomSign(0, 4.2, -halfD + 0.3, 'EXCHANGE FIREWALL & VLAN 20', '#38bdf8');
      interiorColliders.push({ minX: -1.75, maxX: 1.75, minZ: -10.2, maxZ: -8.6 });
      workstationPos = new THREE.Vector3(0, 0, -7.2);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      placeUpsCabinet(10.8, -9.4, 0, 1.8);
      clientCheckPos = new THREE.Vector3(-6.2, 0, 5.8);
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      npcXY = [4.4, 7.6];

    // =========================================================================
    // 6. STASIUN SIARAN THE BRONX — Split Left TV Studio (ON AIR) + Right Master Control Room!
    // =========================================================================
    } else {
      // Soundproof Studio Glass Wall splitting LEFT (TV Studio) & RIGHT (Master Control Room) at x = -1.2
      const studioGlass = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.2, 11.6), glassMat);
      studioGlass.position.set(-1.2, 2.1, -3.6);
      interiorGroup.add(studioGlass);
      interiorColliders.push({ minX: -1.35, maxX: -1.05, minZ: -9.5, maxZ: 2.2 });

      // LEFT SIDE: Dramatic TV Broadcast Studio (Raised Stage, Anchor Desk, 2 Cameras, Lighting Truss, ON AIR Sign!)
      const stage = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.1, 0.32, 20), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 }));
      stage.position.set(-7.8, 0.16, -2.5);
      const anchorDesk = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.95, 16, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3 }));
      anchorDesk.position.set(-7.8, 0.8, -2.8);
      const truss = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.25, 0.25), matMetal);
      truss.position.set(-7.8, 4.6, -1.0);
      for (const cx of [-10.2, -5.4]) {
        const tri = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.45, 1.4, 6), trimMat);
        tri.position.set(cx, 0.7, 1.6);
        const cam = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.9), rackMat);
        cam.position.set(cx, 1.6, 1.6);
        interiorGroup.add(tri, cam);
        interiorColliders.push({ minX: cx - 0.55, maxX: cx + 0.55, minZ: 1.0, maxZ: 2.2 });
      }
      addRoomSign(-7.8, 3.8, -halfD + 0.3, isFault ? '● OFF AIR — SIGNAL LOST' : '● ON AIR — LIVE NYC', isFault ? '#ef4444' : '#22c55e');
      interiorGroup.add(stage, anchorDesk, truss);
      interiorColliders.push({ minX: -10.1, maxX: -5.5, minZ: -4.0, maxZ: -1.6 });

      // RIGHT SIDE: Master Control Room (MCR) — 6-Screen Broadcast Wall + Mixer Console + BGP Fiber Rack + UPS
      const mixer = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.92, 1.4), rackMat);
      mixer.position.set(6.4, 0.46, 0.6);
      interiorGroup.add(mixer);
      interiorColliders.push({ minX: 3.9, maxX: 8.9, minZ: -0.15, maxZ: 1.35 });
      for (let m = 0; m < 6; m++) {
        const tv = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.85, 0.1), screenLiveMat);
        tv.position.set(3.2 + (m % 3) * 1.9, m < 3 ? 2.6 : 1.55, -2.0);
        interiorGroup.add(tv);
      }

      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.8, 1.4), rackMat);
      rack.position.set(4.5, 1.4, -8.4);
      monitor = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 0.12), liveMonMat);
      monitor.position.set(4.5, 2.1, -7.65);
      interiorGroup.add(rack, monitor);
      for (let r = 0; r < 5; r++) {
        const lm = new THREE.MeshBasicMaterial({ color: isFault ? 0xff4757 : 0x22d3ee });
        rackBlinkLeds.push(lm);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), lm);
        bar.position.set(4.5, 0.5 + r * 0.3, -7.65);
        interiorGroup.add(bar);
      }
      addRoomSign(4.5, 3.6, -halfD + 0.3, 'MASTER FIBER & BGP CORE', '#22d3ee');
      interiorColliders.push({ minX: 3.0, maxX: 6.0, minZ: -9.2, maxZ: -7.6 });
      workstationPos = new THREE.Vector3(4.5, 0, -6.4);
      targetRing = placeTargetRing(workstationPos.x, workstationPos.z, isFault ? 0xfacc15 : 0x2ecc71);

      placeUpsCabinet(10.6, -8.4, 0, 1.8);
      clientCheckPos = new THREE.Vector3(6.4, 0, 2.4);
      clientCheckRing = placeTargetRing(clientCheckPos.x, clientCheckPos.z, isFault ? 0x38bdf8 : 0x2ecc71);
      npcXY = [3.6, 6.6];
    }

    // Themed 3D NPC
    const npcProfiles = {
      school: { name: 'Pak Budi (Guru Lab)', shirt: 0x1d4ed8, pants: 0x1e293b, quoteFault: '"Halo teknisi! Semua PC lab tiba-tiba offline sejak kabel tersangkut pagi tadi."', quoteOnline: '"Mantap! Semua komputer siswa sudah tersambung kembali. Terima kasih!"' },
      cafe: { name: 'Sarah (Barista SoHo)', shirt: 0x15803d, pants: 0x292524, quoteFault: '"Pelanggan bisa konek Wi-Fi, tapi tidak ada yang bisa browsing. Tolong cek router di pojok!"', quoteOnline: '"Wi-Fi kafe lancar lagi! Kopi gratis buat teknisi terbaik NYC!"' },
      office: { name: 'Alex (Admin IT Midtown)', shirt: 0x6d28d9, pants: 0x1e293b, quoteFault: '"PC Keuangan terus bentrok IP dengan Server Absensi. Cek Panel UPS di ruang NOC dulu!"', quoteOnline: '"IP conflict beres total! Server absensi dan keuangan stabil 100%."'},
      clinic: { name: 'Dr. Maya (Kepala Klinik)', shirt: 0xf8fafc, pants: 0x0f766e, quoteFault: '"Sistem rekam medis klinik.nyc tidak bisa dibuka setelah modem dipindahkan."', quoteOnline: '"Sistem rekam medis kembali online! Terima kasih sudah jauh-jauh ke Brooklyn!"' },
      trading: { name: 'Kevin (Infra Bursa Jersey City)', shirt: 0xbe123c, pants: 0x18181b, quoteFault: '"Terminal trading terblokir! Firewall memblokir HTTPS 443 dan VLAN salah."', quoteOnline: '"Trading floor Jersey City kembali live! Latency 1ms, mantap!"' },
      broadcast: { name: 'Rina (Chief Engineer Bronx)', shirt: 0x0369a1, pants: 0x0f172a, quoteFault: '"Fiber utama The Bronx putus! Tolong nyalakan UPS & aktifkan Backup Fiber BGP segera!"', quoteOnline: '"Siaran TV & radio The Bronx kembali mengudara! Kerja luar biasa!"' },
    };
    const npcCfg = npcProfiles[rt] || npcProfiles.school;
    const [npcX, npcZ] = npcXY;
    const npcGroup = new THREE.Group();
    npcGroup.position.set(npcX, 0, npcZ);
    npcGroup.rotation.y = npcX > 0 ? -0.75 : 0.75;

    const npcShirtMat = new THREE.MeshStandardMaterial({ color: npcCfg.shirt, roughness: 0.72 });
    const npcPantsMat = new THREE.MeshStandardMaterial({ color: npcCfg.pants, roughness: 0.85 });
    const npcSkinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
    for (const lx of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.72, 0.22), npcPantsMat);
      leg.position.set(lx, 0.36, 0); npcGroup.add(leg);
    }
    const npcTorso = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.3), npcShirtMat);
    npcTorso.position.y = 1.03; npcGroup.add(npcTorso);
    const npcLeftArm = new THREE.Group(); npcLeftArm.position.set(-0.35, 1.28, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.54, 0.18), npcShirtMat); lArmMesh.position.y = -0.25;
    npcLeftArm.add(lArmMesh); npcGroup.add(npcLeftArm);
    const npcRightArm = new THREE.Group(); npcRightArm.position.set(0.35, 1.28, 0);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.54, 0.18), npcShirtMat); rArmMesh.position.y = -0.25;
    npcRightArm.add(rArmMesh); npcGroup.add(npcRightArm);
    const npcHead = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.4, 0.38), npcSkinMat);
    npcHead.position.y = 1.58; npcGroup.add(npcHead);
    const npcBadge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.26), new THREE.MeshBasicMaterial({ color: isFault ? 0xfacc15 : 0x2ecc71 }));
    npcBadge.position.y = 2.18; npcGroup.add(npcBadge);
    interiorGroup.add(npcGroup);
    interiorColliders.push({ minX: npcX - 0.28, maxX: npcX + 0.28, minZ: npcZ - 0.28, maxZ: npcZ + 0.28 });

    activeInterior = {
      building,
      roomHalfW: halfW,
      roomHalfD: halfD,
      spawnPos,
      monitor,
      targetRing,
      roomMonitors,
      roomLeds,
      rackBlinkLeds,
      drawLiveMonitor,
      upsLedMat,
      upsRing,
      clientCheckRing,
      upsOnline: !needsUpsReset,
      clientChecked: !isFault,
      npcGroup,
      npcHead,
      npcRightArm,
      npcLeftArm,
      npcBadge,
      npcProfile: npcCfg,
      npcPos: new THREE.Vector3(npcX, 0, npcZ),
      workstationPos,
      clientCheckPos,
      upsPos,
      apPos: new THREE.Vector3(workstationPos.x, 3.4, workstationPos.z),
      exitDoorPos,
    };
  }

  function enterBuilding(building) {
    buildInteriorScene(building);
    worldGroup.visible = false;
    interiorGroup.visible = true;
    return activeInterior;
  }

  function exitBuilding() {
    const prev = activeInterior;
    activeInterior = null;
    interiorGroup.visible = false;
    worldGroup.visible = true;
    return prev;
  }

  function updateBuildingVisuals(time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.5);
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.status === 'fault') {
        b.beam.visible = true;
        b.beamMat.opacity = 0.16 + pulse * 0.18;
        b.ringMat.color.setHex(pulse > 0.5 ? 0xfacc15 : 0xff4757);
        const s = 1 + pulse * 0.15;
        b.ring.scale.set(s, s, 1);
      } else {
        b.beam.visible = false;
        b.ringMat.color.setHex(0x2ecc71);
        b.ring.scale.set(1, 1, 1);
      }
    }
    if (activeInterior) {
      const isFault = activeInterior.building.status === 'fault';
      const upsOn = activeInterior.upsOnline !== false;
      const monState = !isFault ? 'online' : (!upsOn ? 'ups_off' : 'fault');
      if (activeInterior._lastMonState !== monState && activeInterior.drawLiveMonitor) {
        activeInterior.drawLiveMonitor(monState);
        activeInterior._lastMonState = monState;
      }
      if (activeInterior.roomMonitors) {
        for (let i = 0; i < activeInterior.roomMonitors.length; i++) {
          activeInterior.roomMonitors[i].color.setHex(
            !isFault ? 0x2ecc71 : (!upsOn ? 0xf59e0b : (pulse > 0.5 ? 0xff4757 : 0xe11d48))
          );
        }
      }
      if (activeInterior.rackBlinkLeds) {
        for (let r = 0; r < activeInterior.rackBlinkLeds.length; r++) {
          const blink = Math.sin(time * (isFault ? 9.0 : 3.2) + r * 1.4) > 0;
          if (!upsOn) {
            activeInterior.rackBlinkLeds[r].color.setHex(0x1f2937);
          } else if (isFault) {
            activeInterior.rackBlinkLeds[r].color.setHex(blink ? (r % 2 === 0 ? 0xff4757 : 0xf59e0b) : 0x450a0a);
          } else {
            activeInterior.rackBlinkLeds[r].color.setHex(blink ? 0x22c55e : 0x06b6d4);
          }
        }
      }
      if (activeInterior.upsLedMat) {
        activeInterior.upsLedMat.color.setHex(upsOn ? 0x22c55e : (pulse > 0.5 ? 0xff4757 : 0x7f1d1d));
      }
      if (activeInterior.upsRing) {
        activeInterior.upsRing.material.color.setHex(upsOn ? 0x2ecc71 : (pulse > 0.5 ? 0xf97316 : 0xff4757));
      }
      if (activeInterior.clientCheckRing) {
        activeInterior.clientCheckRing.material.color.setHex(
          activeInterior.clientChecked ? 0x2ecc71 : (pulse > 0.5 ? 0x38bdf8 : 0x0ea5e9)
        );
      }
      if (activeInterior.roomLeds) {
        for (let i = 0; i < activeInterior.roomLeds.length; i++) {
          const mat = activeInterior.roomLeds[i];
          const cHex = !isFault ? 0x06b6d4 : (!upsOn ? 0xf59e0b : (pulse > 0.5 ? 0xff4757 : 0x991b1b));
          mat.color.setHex(cHex);
          if (mat.emissive) mat.emissive.setHex(cHex);
        }
      }
      activeInterior.targetRing.material.color.setHex(!isFault ? 0x2ecc71 : (!upsOn ? 0xf97316 : 0xfacc15));
      if (activeInterior.npcBadge) {
        activeInterior.npcBadge.material.color.setHex(isFault ? 0xfacc15 : 0x2ecc71);
        activeInterior.npcBadge.rotation.y = time * 2.2;
        activeInterior.npcBadge.position.y = 2.18 + Math.sin(time * 4) * 0.08;
      }
      if (activeInterior.npcRightArm && activeInterior.npcHead) {
        if (isFault) {
          // Wave right arm to call the technician over
          activeInterior.npcRightArm.rotation.z = -2.4 + Math.sin(time * 7.0) * 0.32;
          activeInterior.npcHead.rotation.y = Math.sin(time * 1.8) * 0.2;
        } else {
          // Relaxed happy nod once online
          activeInterior.npcRightArm.rotation.z = -0.12;
          activeInterior.npcHead.rotation.x = Math.sin(time * 3.5) * 0.12;
          activeInterior.npcHead.rotation.y = 0;
        }
      }
    }
  }

  // --- 15. Diverse NYC Traffic Fleet (5 Vehicle Types: Yellow Cab, MTA Bus, NYPD Police, Box Truck, Civilian Sedan) ---
  const traffic = [];
  const matCabYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.18 });
  const matBusWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.12 });
  const matBusBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.2 });
  const matTruckOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45 });
  const sedanMats = [
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.45 }), // Silver
    new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.28, metalness: 0.3 }),  // Burgundy
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.28, metalness: 0.35 }), // Navy
    new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.25, metalness: 0.4 }),  // Charcoal
  ];
  const matCabGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.78 });
  const matCabTrim = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.65 });
  const matCabTire = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.88 });
  const matCabHead = new THREE.MeshBasicMaterial({ color: 0xfff8d6 });
  const matPoliceRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const matPoliceBlue = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const cabWheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 12);
  cabWheelGeo.rotateZ(Math.PI / 2);
  const cabRimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 8);
  cabRimGeo.rotateZ(Math.PI / 2);

  function createTrafficVehicleMesh(vType, idx) {
    const g = new THREE.Group();
    const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });

    if (vType === 'bus') {
      // MTA NYC City Bus (long white & blue transit bus)
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.25, 1.95, 6.4), matBusWhite);
      body.position.y = 1.38;
      body.castShadow = true;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.42, 6.42), matBusBlue);
      stripe.position.y = 0.88;
      const winBand = new THREE.Mesh(new THREE.BoxGeometry(2.29, 0.68, 5.6), matCabGlass);
      winBand.position.set(0, 1.68, 0.15);
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.75, 0.1), matCabGlass);
      frontWin.position.set(0, 1.68, 3.18);
      g.add(body, stripe, winBand, frontWin);
      for (const sx of [-0.78, 0.78]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), matCabHead);
        hl.position.set(sx, 0.72, 3.21);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.08), tailMat);
        tl.position.set(sx, 0.78, -3.21);
        g.add(hl, tl);
      }
      for (const [wx, wz] of [[-1.12, 2.0], [1.12, 2.0], [-1.12, -2.0], [1.12, -2.0]]) {
        const tire = new THREE.Mesh(cabWheelGeo, matCabTire);
        tire.position.set(wx, 0.36, wz);
        const rim = new THREE.Mesh(cabRimGeo, matMetal);
        rim.position.set(wx, 0.36, wz);
        g.add(tire, rim);
      }
      return { group: g, tailMat };
    }

    if (vType === 'truck') {
      // Delivery Box Truck (cab + tall cargo container)
      const cabMat = idx % 2 === 0 ? matBusWhite : matTruckOrange;
      const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.18, 2.05, 3.8), matBusWhite);
      cargo.position.set(0, 1.52, -0.75);
      cargo.castShadow = true;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.02, 1.32, 1.55), cabMat);
      cab.position.set(0, 1.12, 1.92);
      cab.castShadow = true;
      const win = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.52, 0.1), matCabGlass);
      win.position.set(0, 1.42, 2.68);
      g.add(cargo, cab, win);
      for (const sx of [-0.72, 0.72]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.08), matCabHead);
        hl.position.set(sx, 0.78, 2.71);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.08), tailMat);
        tl.position.set(sx, 0.72, -2.66);
        g.add(hl, tl);
      }
      for (const [wx, wz] of [[-1.08, 1.85], [1.08, 1.85], [-1.08, -1.65], [1.08, -1.65]]) {
        const tire = new THREE.Mesh(cabWheelGeo, matCabTire);
        tire.position.set(wx, 0.36, wz);
        const rim = new THREE.Mesh(cabRimGeo, matMetal);
        rim.position.set(wx, 0.36, wz);
        g.add(tire, rim);
      }
      return { group: g, tailMat };
    }

    // Sedan-based vehicles: Yellow Cab, NYPD Police Cruiser, or Civilian Sedan
    const bodyMat = vType === 'cab' ? matCabYellow
      : vType === 'police' ? matBusWhite
      : sedanMats[idx % sedanMats.length];

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.68, 4.25), bodyMat);
    body.position.y = 0.64;
    body.castShadow = true;
    g.add(body);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.16, 1.15), bodyMat);
    hood.position.set(0, 0.96, 1.48);
    hood.rotation.x = 0.14;
    g.add(hood);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 2.05), bodyMat);
    cabin.position.set(0, 1.24, -0.15);
    cabin.castShadow = true;
    g.add(cabin);

    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 1.85), matCabGlass);
    glass.position.set(0, 1.24, -0.15);
    g.add(glass);

    const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.2), matCabTrim);
    fBump.position.set(0, 0.42, 2.12);
    const rBump = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 0.2), matCabTrim);
    rBump.position.set(0, 0.42, -2.12);
    g.add(fBump, rBump);

    if (vType === 'cab') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.28), matCabHead);
      sign.position.set(0, 1.62, 0.05);
      g.add(sign);
    } else if (vType === 'police') {
      const pStripe = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.22, 4.26), matBusBlue);
      pStripe.position.y = 0.66;
      const barL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), matPoliceRed);
      barL.position.set(-0.24, 1.6, 0.0);
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), matPoliceBlue);
      barR.position.set(0.24, 1.6, 0.0);
      g.add(pStripe, barL, barR);
    }

    for (const sx of [-0.64, 0.64]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.08), matCabHead);
      hl.position.set(sx, 0.68, 2.13);
      g.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.08), tailMat);
      tl.position.set(sx, 0.7, -2.13);
      g.add(tl);
    }

    for (const [wx, wz] of [[-0.95, 1.3], [0.95, 1.3], [-0.95, -1.28], [0.95, -1.28]]) {
      const tire = new THREE.Mesh(cabWheelGeo, matCabTire);
      tire.position.set(wx, 0.35, wz);
      const rim = new THREE.Mesh(cabRimGeo, matMetal);
      rim.position.set(wx, 0.35, wz);
      g.add(tire, rim);
    }
    return { group: g, tailMat };
  }

  const cabRoutes = [
    // Manhattan Avenues (dense multi-vehicle NYC traffic!)
    { type: 'cab',    axis: 'z', laneCoord: -120 + 3.2, dir: 1, pos: -90, min: -120, max: 120, speed: 12 },
    { type: 'bus',    axis: 'z', laneCoord: -120 + 3.2, dir: 1, pos: 35, min: -120, max: 120, speed: 9.5 },
    { type: 'sedan',  axis: 'z', laneCoord: -120 - 3.2, dir: -1, pos: 80, min: -120, max: 120, speed: 13 },
    { type: 'truck',  axis: 'z', laneCoord: -120 - 3.2, dir: -1, pos: -30, min: -120, max: 120, speed: 10 },
    { type: 'cab',    axis: 'z', laneCoord: -60 + 3.2, dir: 1, pos: -40, min: -120, max: 120, speed: 12 },
    { type: 'police', axis: 'z', laneCoord: -60 + 3.2, dir: 1, pos: 65, min: -120, max: 120, speed: 14 },
    { type: 'sedan',  axis: 'z', laneCoord: -60 - 3.2, dir: -1, pos: 110, min: -120, max: 120, speed: 13 },
    { type: 'bus',    axis: 'z', laneCoord: -60 - 3.2, dir: -1, pos: -20, min: -120, max: 120, speed: 9.5 },
    { type: 'cab',    axis: 'z', laneCoord: 0 + 3.2, dir: 1, pos: 25, min: 4, max: 120, speed: 11 },
    { type: 'sedan',  axis: 'z', laneCoord: 0 + 3.2, dir: 1, pos: 75, min: 4, max: 120, speed: 12 },
    { type: 'police', axis: 'z', laneCoord: 0 - 3.2, dir: -1, pos: 95, min: 4, max: 120, speed: 13 },
    { type: 'cab',    axis: 'z', laneCoord: 0 - 3.2, dir: -1, pos: 45, min: 4, max: 120, speed: 12 },
    { type: 'cab',    axis: 'z', laneCoord: 60 + 3.2, dir: 1, pos: -80, min: -120, max: 120, speed: 12 },
    { type: 'bus',    axis: 'z', laneCoord: 60 + 3.2, dir: 1, pos: 20, min: -120, max: 120, speed: 10 },
    { type: 'sedan',  axis: 'z', laneCoord: 60 - 3.2, dir: -1, pos: -70, min: -120, max: 120, speed: 13 },
    { type: 'truck',  axis: 'z', laneCoord: 60 - 3.2, dir: -1, pos: 55, min: -120, max: 120, speed: 10.5 },
    // Brooklyn & Queens Avenues (x = 200, 260, 320)
    { type: 'cab',    axis: 'z', laneCoord: 200 + 3.2, dir: 1, pos: -80, min: -290, max: 120, speed: 12 },
    { type: 'bus',    axis: 'z', laneCoord: 200 + 3.2, dir: 1, pos: -220, min: -290, max: 120, speed: 10 },
    { type: 'sedan',  axis: 'z', laneCoord: 200 - 3.2, dir: -1, pos: 60, min: -290, max: 120, speed: 12 },
    { type: 'police', axis: 'z', laneCoord: 200 - 3.2, dir: -1, pos: -140, min: -290, max: 120, speed: 13 },
    { type: 'truck',  axis: 'z', laneCoord: 260 + 3.0, dir: 1, pos: -220, min: -310, max: 130, speed: 10.5 },
    { type: 'sedan',  axis: 'z', laneCoord: 260 + 3.0, dir: 1, pos: 10, min: -310, max: 130, speed: 13 },
    { type: 'cab',    axis: 'z', laneCoord: 260 - 3.0, dir: -1, pos: -60, min: -310, max: 130, speed: 12 },
    { type: 'bus',    axis: 'z', laneCoord: 320 + 3.0, dir: 1, pos: -150, min: -310, max: 130, speed: 10 },
    { type: 'sedan',  axis: 'z', laneCoord: 320 - 3.0, dir: -1, pos: 40, min: -310, max: 130, speed: 13 },
    // Cross-Bridge Routes (Manhattan <-> Brooklyn & Manhattan <-> New Jersey!)
    { type: 'cab',    axis: 'x', laneCoord: 0 - 2.8, dir: 1, pos: 95, min: -115, max: 330, speed: 13 },
    { type: 'truck',  axis: 'x', laneCoord: 0 - 2.8, dir: 1, pos: -45, min: -115, max: 330, speed: 10.5 },
    { type: 'sedan',  axis: 'x', laneCoord: 0 + 2.8, dir: -1, pos: 150, min: -115, max: 330, speed: 12 },
    { type: 'bus',    axis: 'x', laneCoord: 0 + 2.8, dir: -1, pos: 270, min: -115, max: 330, speed: 10 },
    { type: 'cab',    axis: 'x', laneCoord: 120 - 2.8, dir: 1, pos: 120, min: -115, max: 330, speed: 13 },
    { type: 'police', axis: 'x', laneCoord: 120 - 2.8, dir: 1, pos: -30, min: -115, max: 330, speed: 14 },
    { type: 'sedan',  axis: 'x', laneCoord: 120 + 2.8, dir: -1, pos: 40, min: -115, max: 330, speed: 12 },
    { type: 'truck',  axis: 'x', laneCoord: 120 + 2.8, dir: -1, pos: 230, min: -115, max: 330, speed: 10.5 },
    { type: 'cab',    axis: 'x', laneCoord: 60 - 2.8, dir: 1, pos: -180, min: -335, max: 55, speed: 12 },
    { type: 'bus',    axis: 'x', laneCoord: 60 - 2.8, dir: 1, pos: -290, min: -335, max: 55, speed: 10 },
    { type: 'sedan',  axis: 'x', laneCoord: 60 + 2.8, dir: -1, pos: -60, min: -335, max: 55, speed: 13 },
    { type: 'truck',  axis: 'x', laneCoord: -120 + 2.8, dir: -1, pos: -160, min: -335, max: 55, speed: 11 },
    { type: 'police', axis: 'x', laneCoord: -120 - 2.8, dir: 1, pos: -240, min: -335, max: 55, speed: 14 },
    { type: 'cab',    axis: 'x', laneCoord: -120 - 2.8, dir: 1, pos: -80, min: -335, max: 55, speed: 12 },
    // Harlem River Bridge (Manhattan <-> The Bronx!) — matched to standard Z-axis lanes (dir +1 on +3.0, dir -1 on -3.0) & connected cleanly to z=-260 and z=-120!
    { type: 'cab',    axis: 'z', laneCoord: 0 - 3.0, dir: -1, pos: -185, min: -260, max: -120, speed: 12 },
    { type: 'bus',    axis: 'z', laneCoord: 0 + 3.0, dir: 1,  pos: -225, min: -260, max: -120, speed: 10 },
    { type: 'sedan',  axis: 'x', laneCoord: -260 - 2.8, dir: 1, pos: -90, min: -135, max: 100, speed: 12 },
    { type: 'police', axis: 'x', laneCoord: -260 - 2.8, dir: 1, pos: 15, min: -135, max: 100, speed: 13 },
    { type: 'cab',    axis: 'x', laneCoord: -260 + 2.8, dir: -1, pos: 45, min: -135, max: 100, speed: 12 },
    { type: 'truck',  axis: 'x', laneCoord: -260 + 2.8, dir: -1, pos: -60, min: -135, max: 100, speed: 10 },
    // New Jersey Avenues (x = -252 & x = -312)
    { type: 'cab',    axis: 'z', laneCoord: -252 + 3.0, dir: 1, pos: -120, min: -230, max: 165, speed: 12 },
    { type: 'sedan',  axis: 'z', laneCoord: -252 + 3.0, dir: 1, pos: 30, min: -230, max: 165, speed: 13 },
    { type: 'bus',    axis: 'z', laneCoord: -252 - 3.0, dir: -1, pos: 40, min: -230, max: 165, speed: 10 },
    { type: 'police', axis: 'z', laneCoord: -252 - 3.0, dir: -1, pos: -150, min: -230, max: 165, speed: 14 },
    { type: 'truck',  axis: 'z', laneCoord: -312 + 3.0, dir: 1, pos: -40, min: -230, max: 165, speed: 10.5 },
    { type: 'sedan',  axis: 'z', laneCoord: -312 - 3.0, dir: -1, pos: 90, min: -230, max: 165, speed: 12 },
    // Queens Cross Streets & Extra Rush-Hour NYC Multi-Borough Fleet (~88 active vehicles!)
    { type: 'cab',    axis: 'x', laneCoord: -240 - 2.8, dir: 1, pos: 210, min: 195, max: 345, speed: 12 },
    { type: 'sedan',  axis: 'x', laneCoord: -240 + 2.8, dir: -1, pos: 310, min: 195, max: 345, speed: 13 },
    { type: 'bus',    axis: 'x', laneCoord: -180 - 2.8, dir: 1, pos: 225, min: 195, max: 345, speed: 10 },
    { type: 'cab',    axis: 'x', laneCoord: -180 + 2.8, dir: -1, pos: 320, min: 195, max: 345, speed: 12 },
    { type: 'truck',  axis: 'x', laneCoord: -120 + 2.8, dir: -1, pos: 290, min: 195, max: 345, speed: 11 },
    { type: 'police', axis: 'x', laneCoord: -120 - 2.8, dir: 1, pos: 215, min: 195, max: 345, speed: 14 },
    { type: 'sedan',  axis: 'x', laneCoord: -60 - 2.8, dir: 1, pos: 240, min: 195, max: 345, speed: 12 },
    { type: 'cab',    axis: 'x', laneCoord: -60 + 2.8, dir: -1, pos: 315, min: 195, max: 345, speed: 12 },
    { type: 'sedan',  axis: 'x', laneCoord: -300 - 2.8, dir: 1, pos: 230, min: 195, max: 345, speed: 12 },
    { type: 'cab',    axis: 'x', laneCoord: -300 + 2.8, dir: -1, pos: 305, min: 195, max: 345, speed: 12 },
    // Extra Manhattan Rush-Hour Fleet (strictly on asphalt roads — NEVER crossing Central Park!)
    { type: 'cab',    axis: 'z', laneCoord: -120 + 3.2, dir: 1, pos: -20, min: -120, max: 120, speed: 12 },
    { type: 'sedan',  axis: 'z', laneCoord: -60 + 3.2, dir: 1, pos: 15, min: -120, max: 120, speed: 13 },
    { type: 'cab',    axis: 'z', laneCoord: 60 + 3.2, dir: 1, pos: 85, min: -120, max: 120, speed: 12 },
    { type: 'police', axis: 'x', laneCoord: -60 - 2.8, dir: 1, pos: -102, min: -115, max: -66, speed: 13 },
    { type: 'cab',    axis: 'x', laneCoord: -60 + 2.8, dir: -1, pos: -78, min: -115, max: -66, speed: 12 },
    { type: 'sedan',  axis: 'x', laneCoord: 60 - 2.8, dir: 1, pos: -45, min: -115, max: 55, speed: 13 },
    { type: 'bus',    axis: 'x', laneCoord: 60 + 2.8, dir: -1, pos: 35, min: -115, max: 55, speed: 10 },
    // Extra Brooklyn & Queens North-South Fleet
    { type: 'sedan',  axis: 'z', laneCoord: 200 + 3.2, dir: 1, pos: 40, min: -290, max: 120, speed: 13 },
    { type: 'cab',    axis: 'z', laneCoord: 260 - 3.0, dir: -1, pos: -195, min: -310, max: 130, speed: 12 },
    { type: 'police', axis: 'z', laneCoord: 320 + 3.0, dir: 1, pos: -270, min: -310, max: 130, speed: 14 },
    { type: 'truck',  axis: 'z', laneCoord: 320 - 3.0, dir: -1, pos: -80, min: -310, max: 130, speed: 10.5 },
    // Extra New Jersey Cross Streets & Avenues
    { type: 'cab',    axis: 'z', laneCoord: -252 + 3.0, dir: 1, pos: -200, min: -230, max: 165, speed: 12 },
    { type: 'sedan',  axis: 'z', laneCoord: -252 - 3.0, dir: -1, pos: 130, min: -230, max: 165, speed: 13 },
    { type: 'bus',    axis: 'z', laneCoord: -312 + 3.0, dir: 1, pos: -170, min: -230, max: 165, speed: 10 },
    { type: 'cab',    axis: 'z', laneCoord: -312 - 3.0, dir: -1, pos: -60, min: -230, max: 165, speed: 12 },
    { type: 'sedan',  axis: 'x', laneCoord: -180 - 2.8, dir: 1, pos: -325, min: -340, max: -245, speed: 12 },
    { type: 'cab',    axis: 'x', laneCoord: 0 + 2.8, dir: -1, pos: -260, min: -340, max: -245, speed: 12 },
    { type: 'truck',  axis: 'x', laneCoord: 120 - 2.8, dir: 1, pos: -315, min: -340, max: -245, speed: 10.5 },
    // Extra Bronx Ordered Grid Fleet (z = -260, z = -320, and Avenues x = -60, 0, 60)
    { type: 'bus',    axis: 'x', laneCoord: -260 - 2.8, dir: 1, pos: -35, min: -135, max: 100, speed: 10 },
    { type: 'sedan',  axis: 'x', laneCoord: -260 + 2.8, dir: -1, pos: 85, min: -135, max: 100, speed: 13 },
    { type: 'cab',    axis: 'x', laneCoord: -320 - 2.8, dir: 1, pos: -95, min: -135, max: 100, speed: 12 },
    { type: 'police', axis: 'x', laneCoord: -320 + 2.8, dir: -1, pos: 45, min: -135, max: 100, speed: 13 },
    { type: 'cab',    axis: 'z', laneCoord: -60 + 3.1, dir: 1, pos: -295, min: -318, max: -262, speed: 11 },
    { type: 'sedan',  axis: 'z', laneCoord: 60 - 3.1, dir: -1, pos: -285, min: -318, max: -262, speed: 11 },
  ];

  cabRoutes.forEach((r, idx) => {
    const cab = createTrafficVehicleMesh(r.type || 'cab', idx);
    const mesh = cab.group;
    const x = r.axis === 'x' ? r.pos : r.laneCoord;
    const z = r.axis === 'z' ? r.pos : r.laneCoord;
    const yaw = r.axis === 'z' ? (r.dir > 0 ? 0 : Math.PI) : (r.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    const halfLen = r.type === 'bus' ? 3.55 : r.type === 'truck' ? 3.05 : 2.18;
    const laneOffset = r.axis === 'z' ? 3.1 : 2.8;
    const roadCenter = r.axis === 'z' ? r.laneCoord - r.dir * laneOffset : r.laneCoord + r.dir * laneOffset;
    mesh.position.set(x, getBridgeHeight(x, z), z);
    mesh.rotation.y = yaw;

    // Prevent initial overlapping cars on frame 0: if too close to an already-placed car, start hidden for clean off-screen spawn!
    let startVisible = true;
    for (let j = 0; j < traffic.length; j++) {
      if (!traffic[j].mesh.visible) continue;
      const dx = x - traffic[j].position.x;
      const dz = z - traffic[j].position.z;
      if (dx * dx + dz * dz < 400) { // < 20m
        startVisible = false;
        break;
      }
    }
    mesh.visible = startVisible;
    worldGroup.add(mesh);
    traffic.push({
      ...r,
      halfLen,
      laneOffset,
      roadCenter,
      stuckTime: 0,
      mesh,
      tailMat: cab.tailMat,
      currentSpeed: r.speed,
      yaw,
      position: mesh.position,
    });
  });

  // Frustum-Aware & Collision-Free Traffic Streaming Helpers (zero per-frame GC)
  const trafficFrustum = new THREE.Frustum();
  const trafficProjScreenMatrix = new THREE.Matrix4();
  const trafficCheckSphere = new THREE.Sphere(new THREE.Vector3(), 12.0);
  let trafficRespawnCursor = 0;

  function isVisibleToCamera(x, y, z, refPos, camera, margin = 18.0) {
    const dist = refPos ? Math.hypot(x - refPos.x, z - refPos.z) : 999;
    // Deep inside distant fog -> completely invisible regardless of direction
    if (dist > 285) return false;
    // Never despawn/vanish any car within 135m of player (prevents vanishing beside bridges or building gaps!)
    if (dist < 135) return true;
    if (camera) {
      trafficCheckSphere.center.set(x, y + 1.4, z);
      trafficCheckSphere.radius = margin;
      return trafficFrustum.intersectsSphere(trafficCheckSphere);
    }
    return dist < 240;
  }

  // Find a perpendicular connecting road at the end of a route so cars TURN naturally at corners instead of U-turning!
  function tryTurnOntoCrossRoad(c, skipIdx) {
    const perpAxis = c.axis === 'z' ? 'x' : 'z';
    const curAlong = c.axis === 'z' ? c.position.z : c.position.x;
    const curPerp = c.axis === 'z' ? c.position.x : c.position.z;

    let bestRoute = null;
    let bestDist = 11.0;
    for (let k = 0; k < cabRoutes.length; k++) {
      const r = cabRoutes[k];
      if (r.axis !== perpAxis) continue;
      // Check if this perpendicular road passes right at the current route end
      const dEnd = Math.abs(r.laneCoord - curAlong);
      if (dEnd > bestDist) continue;
      // Check that our current cross-coordinate is inside the new road's span and can drive forward at least 18m!
      if (curPerp < r.min + 2 || curPerp > r.max - 2) continue;
      const roomAhead = r.dir > 0 ? (r.max - curPerp) : (curPerp - r.min);
      if (roomAhead < 18) continue;

      const nx = perpAxis === 'x' ? curPerp : r.laneCoord;
      const nz = perpAxis === 'z' ? curPerp : r.laneCoord;
      // Verify the turn lane is clear of other vehicles
      let clear = true;
      for (let j = 0; j < traffic.length; j++) {
        if (j === skipIdx || !traffic[j].mesh.visible) continue;
        const o = traffic[j];
        if ((nx - o.position.x) ** 2 + (nz - o.position.z) ** 2 < 144) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      bestDist = dEnd;
      bestRoute = r;
    }

    if (!bestRoute) return false;
    c.axis = bestRoute.axis;
    c.laneCoord = bestRoute.laneCoord;
    c.dir = bestRoute.dir;
    c.min = bestRoute.min;
    c.max = bestRoute.max;
    c.laneOffset = bestRoute.axis === 'z' ? 3.1 : 2.8;
    c.roadCenter = bestRoute.axis === 'z'
      ? bestRoute.laneCoord - bestRoute.dir * c.laneOffset
      : bestRoute.laneCoord + bestRoute.dir * c.laneOffset;
    c.yaw = bestRoute.axis === 'z' ? (bestRoute.dir > 0 ? 0 : Math.PI) : (bestRoute.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
    if (bestRoute.axis === 'z') c.position.x = bestRoute.laneCoord;
    else c.position.z = bestRoute.laneCoord;
    c.currentSpeed = Math.min(c.currentSpeed, c.speed * 0.65);
    return true;
  }

  function isNearIntersection(x, z) {
    const onX =
      STREETS.some((s) => Math.abs(z - s) < 12) ||
      EAST_STREETS.some((s) => Math.abs(z - s) < 12) ||
      NJ_STREETS.some((s) => Math.abs(z - s) < 12) ||
      Math.abs(z - -260) < 12;
    const onZ =
      AVENUES.some((a) => Math.abs(x - a) < 12) ||
      EAST_AVENUES.some((a) => Math.abs(x - a) < 12) ||
      NJ_AVENUES.some((a) => Math.abs(x - a) < 12);
    return onX && onZ;
  }

  function isSpawnSlotClear(sx, sz, skipIdx, refPos, vanPos) {
    // Never spawn inside Central Park or off asphalt roadways
    if (sx > -54 && sx < 54 && sz > -114 && sz < -6) return false;
    if (!isOnRoadOrBridge(sx, sz, 0.0)) return false;
    if (refPos) {
      const dp = Math.hypot(sx - refPos.x, sz - refPos.z);
      if (dp < 60 || dp > 240) return false;
    }
    if (vanPos) {
      const dv = Math.hypot(sx - vanPos.x, sz - vanPos.z);
      if (dv < 32) return false;
    }
    if (isNearIntersection(sx, sz)) return false;

    // Ensure >= 24m clearance from every other active vehicle so cars never overlap or collide on spawn
    for (let j = 0; j < traffic.length; j++) {
      if (j === skipIdx) continue;
      const o = traffic[j];
      if (!o.mesh.visible) continue;
      const dx = sx - o.position.x;
      const dz = sz - o.position.z;
      if (dx * dx + dz * dz < 576) return false; // 24^2 = 576
    }
    return true;
  }

  function tryRespawnVehicleOffscreen(c, idx, refPos, vanPos, camera) {
    if (!refPos) return false;
    const nRoutes = cabRoutes.length;
    const tries = 18;
    for (let t = 0; t < tries; t++) {
      trafficRespawnCursor = (trafficRespawnCursor + 1) % nRoutes;
      const r = cabRoutes[(trafficRespawnCursor + idx * 5) % nRoutes];
      const span = r.max - r.min;
      if (span < 28) continue;

      // Pick candidate positions along this route near the player's active ring (80m..215m)
      const refAlong = r.axis === 'z' ? refPos.z : refPos.x;
      const refPerp = r.axis === 'z' ? refPos.x : refPos.z;
      if (Math.abs(r.laneCoord - refPerp) > 225) continue;

      const offsetSign = (t % 2 === 0 ? 1 : -1) * r.dir;
      const ringDist = 142 + ((trafficRespawnCursor * 37 + t * 29) % 85);
      let candPos = refAlong - offsetSign * ringDist;
      candPos = Math.max(r.min + 10, Math.min(r.max - 10, candPos));

      const sx = r.axis === 'x' ? candPos : r.laneCoord;
      const sz = r.axis === 'z' ? candPos : r.laneCoord;
      const sy = getBridgeHeight(sx, sz);

      if (isVisibleToCamera(sx, sy, sz, refPos, camera, 15.0)) continue;
      if (!isSpawnSlotClear(sx, sz, idx, refPos, vanPos)) continue;

      // Safe, off-screen, collision-free, direction-aligned spawn!
      c.axis = r.axis;
      c.laneCoord = r.laneCoord;
      c.dir = r.dir;
      c.min = r.min;
      c.max = r.max;
      c.speed = r.speed;
      c.laneOffset = r.axis === 'z' ? 3.1 : 2.8;
      c.roadCenter = r.axis === 'z' ? r.laneCoord - r.dir * c.laneOffset : r.laneCoord + r.dir * c.laneOffset;
      c.stuckTime = 0;
      c.yaw = r.axis === 'z' ? (r.dir > 0 ? 0 : Math.PI) : (r.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      c.position.set(sx, sy, sz);
      c.mesh.rotation.y = c.yaw;
      c.currentSpeed = c.speed * 0.85;
      c.mesh.visible = true;
      return true;
    }
    return false;
  }

  function updateTraffic(dt, playerPos, vanPos, time = 0, camera = null) {
    // Update camera frustum once per frame for strict off-screen spawn/despawn checks
    if (camera) {
      camera.updateMatrixWorld();
      trafficProjScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      trafficFrustum.setFromProjectionMatrix(trafficProjScreenMatrix);
    }

    // Realistic 22-Second 4-Phase Traffic Light Cycle with All-Red Clearance (prevents intersection collisions & jams!)
    // 0.0..8.5: NS Green | 8.5..10.2: NS Yellow | 10.2..11.0: All-Red | 11.0..19.5: EW Green | 19.5..21.2: EW Yellow | 21.2..22.0: All-Red
    const cycle = time % 22.0;
    const nsGreen = cycle < 8.5;
    const nsYellow = cycle >= 8.5 && cycle < 10.2;
    const ewGreen = cycle >= 11.0 && cycle < 19.5;
    const ewYellow = cycle >= 19.5 && cycle < 21.2;

    sigNsRedMat.color.setHex(!nsGreen && !nsYellow ? 0xff2b2b : 0x3b0d0d);
    sigNsYelMat.color.setHex(nsYellow ? 0xfacc15 : 0x3b310a);
    sigNsGrnMat.color.setHex(nsGreen ? 0x22c55e : 0x0b3b1e);
    sigEwRedMat.color.setHex(!ewGreen && !ewYellow ? 0xff2b2b : 0x3b0d0d);
    sigEwYelMat.color.setHex(ewYellow ? 0xfacc15 : 0x3b310a);
    sigEwGrnMat.color.setHex(ewGreen ? 0x22c55e : 0x0b3b1e);

    const refPos = playerPos || vanPos;
    let respawnsThisFrame = 0;
    let visibleTrafficCount = 0;
    for (let i = 0; i < traffic.length; i++) {
      if (traffic[i].mesh.visible) visibleTrafficCount++;
    }
    const MAX_VISIBLE_TRAFFIC = 36; // Keeps roads around player lively while cutting ~450 GPU draw calls!

    // Pre-pass: Deadlock Priority Breaker (Layer 4) — pick at most ONE vehicle stuck > 5.5s in cross-traffic to clear the box!
    let deadlockWinnerIdx = -1;
    let maxCrossStuck = 5.5;
    for (let i = 0; i < traffic.length; i++) {
      const vc = traffic[i];
      if (!vc.mesh.visible) continue;
      if ((vc.crossStuckTime || 0) > maxCrossStuck) {
        maxCrossStuck = vc.crossStuckTime;
        deadlockWinnerIdx = i;
      }
    }
    if (deadlockWinnerIdx >= 0) {
      traffic[deadlockWinnerIdx].priorityClearTimer = 2.4;
      traffic[deadlockWinnerIdx].crossStuckTime = 0;
    }

    let jammedCount = 0;
    let nearestHornDist = 999;
    let angryJam = false;

    for (let i = 0; i < traffic.length; i++) {
      const c = traffic[i];
      if (c.priorityClearTimer > 0) c.priorityClearTimer = Math.max(0, c.priorityClearTimer - dt);

      // If currently despawned (hidden), quietly try to respawn off-screen near player (up to active cap)
      if (!c.mesh.visible) {
        if (visibleTrafficCount < MAX_VISIBLE_TRAFFIC && respawnsThisFrame < 3 && tryRespawnVehicleOffscreen(c, i, refPos, vanPos, camera)) {
          respawnsThisFrame++;
          visibleTrafficCount++;
        }
        continue;
      }

      const distPlayer = refPos ? Math.hypot(c.position.x - refPos.x, c.position.z - refPos.z) : 999;

      // Despawn vehicles far from player (> 195m) ONLY when strictly NOT visible to player's camera
      if (distPlayer > 195 && !isVisibleToCamera(c.position.x, c.position.y, c.position.z, refPos, camera, 12.0)) {
        c.mesh.visible = false;
        visibleTrafficCount--;
        if (visibleTrafficCount < MAX_VISIBLE_TRAFFIC && respawnsThisFrame < 3 && tryRespawnVehicleOffscreen(c, i, refPos, vanPos, camera)) {
          respawnsThisFrame++;
          visibleTrafficCount++;
        }
        continue;
      }

      let blockedBySignal = false;
      let blockedByVehicle = false;
      const fwdX = Math.sin(c.yaw);
      const fwdZ = Math.cos(c.yaw);

      // 1. Obey Red / Yellow lights STRICTLY BEHIND the white stop line + "Don't Block the Box" (Layer 1 Anti-Gridlock)
      const mustStopSignal = c.axis === 'z' ? !nsGreen : !ewGreen;
      let crossLines = null;
      if (c.position.x >= -145 && c.position.x <= 95 && c.position.z >= -165 && c.position.z <= 165) {
        crossLines = c.axis === 'z' ? STREETS : AVENUES;
      } else if (c.position.x >= -155 && c.position.x <= 115 && c.position.z <= -225) {
        crossLines = c.axis === 'z' ? BRONX_STREETS : BRONX_AVENUES;
      } else if (c.position.x >= 165 && c.position.x <= 365) {
        crossLines = c.axis === 'z' ? EAST_STREETS : EAST_AVENUES;
      } else if (c.position.x >= -365 && c.position.x <= -225) {
        crossLines = c.axis === 'z' ? NJ_STREETS : NJ_AVENUES;
      }
      if (crossLines) {
        const coord = c.axis === 'z' ? c.position.z : c.position.x;
        const stopBarDist = (c.axis === 'z' ? 9.8 : 10.8) + (c.halfLen || 2.2) + 0.65;
        for (let k = 0; k < crossLines.length; k++) {
          const distAhead = (crossLines[k] - coord) * c.dir;
          if (distAhead >= stopBarDist - 0.8 && distAhead <= stopBarDist + 5.2) {
            if (mustStopSignal) {
              blockedBySignal = true;
              break;
            }
            // Don't Block the Box: if green light, check if exit across intersection is already clogged by stopped cars!
            let exitClogged = false;
            for (let j = 0; j < traffic.length; j++) {
              if (j === i || !traffic[j].mesh.visible) continue;
              const o = traffic[j];
              if (o.currentSpeed > 1.8) continue;
              const odx = o.position.x - c.position.x;
              const odz = o.position.z - c.position.z;
              const fDot = odx * fwdX + odz * fwdZ;
              const sDot = Math.abs(odx * fwdZ - odz * fwdX);
              if (fDot > distAhead + 5.0 && fDot < distAhead + 22.0 && sDot < 2.6) {
                exitClogged = true;
                break;
              }
            }
            if (exitClogged) {
              blockedBySignal = true;
              break;
            }
          }
        }
      }

      // 2. Brake for player or service van ahead (+ Smooth Overtake Trigger if stuck > 3.6s!)
      let blockedByPlayer = false;
      if (!blockedBySignal) {
        for (const target of [playerPos, vanPos]) {
          if (!target) continue;
          const dx = target.x - c.position.x;
          const dz = target.z - c.position.z;
          const distSq = dx * dx + dz * dz;
          if (distSq < 100) {
            const forwardDot = dx * fwdX + dz * fwdZ;
            const sideDot = Math.abs(dx * fwdZ - dz * fwdX);
            if (forwardDot > (c.halfLen || 2.2) && forwardDot < (c.halfLen || 2.2) + 7.5 && sideDot < 2.45) {
              blockedByVehicle = true;
              blockedByPlayer = true;
              break;
            }
          }
        }
      }

      // Layer 3: Smooth Lane-Shift Overtake when player blocks the road > 3.6s
      c.overtakeOffset = c.overtakeOffset || 0;
      c.targetOvertakeOffset = c.targetOvertakeOffset || 0;
      if (blockedByPlayer && (c.stuckTime || 0) > 3.6 && Math.abs(c.targetOvertakeOffset) < 0.1) {
        // Pick the side opposite the lane edge (towards road center) and verify it is clear
        const shiftDir = c.axis === 'z' ? -c.dir : c.dir;
        const testOffset = shiftDir * 3.85;
        const tx = c.position.x + (c.axis === 'z' ? testOffset : 0);
        const tz = c.position.z + (c.axis === 'x' ? testOffset : 0);
        let sideClear = true;
        for (let j = 0; j < traffic.length; j++) {
          if (j === i || !traffic[j].mesh.visible) continue;
          const o = traffic[j];
          if ((tx - o.position.x) ** 2 + (tz - o.position.z) ** 2 < 42) {
            sideClear = false;
            break;
          }
        }
        if (sideClear) {
          c.targetOvertakeOffset = testOffset;
          c.overtakeHoldTimer = 4.2;
        }
      }
      if (c.overtakeHoldTimer > 0) {
        c.overtakeHoldTimer -= dt;
        if (c.overtakeHoldTimer <= 0) c.targetOvertakeOffset = 0;
      }
      const prevOff = c.overtakeOffset;
      c.overtakeOffset += (c.targetOvertakeOffset - c.overtakeOffset) * Math.min(1, dt * 3.2);
      const dOff = c.overtakeOffset - prevOff;
      if (Math.abs(dOff) > 0.0001) {
        if (c.axis === 'z') c.position.x += dOff;
        else c.position.z += dOff;
      }

      // 3. Strict Anti-Merge Car-Following & Crossing Yield (with Layer 4 Priority Clear Override)
      let hardStop = false;
      let blockedByCross = false;
      if (!blockedBySignal && !blockedByVehicle) {
        for (let j = 0; j < traffic.length; j++) {
          if (j === i) continue;
          const other = traffic[j];
          if (!other.mesh.visible) continue;
          const dx = other.position.x - c.position.x;
          const dz = other.position.z - c.position.z;
          const distSq = dx * dx + dz * dz;
          if (distSq > 324) continue; // > 18m

          const sameDir = other.axis === c.axis && other.dir === c.dir;
          const forwardDot = dx * fwdX + dz * fwdZ;
          const sideDot = Math.abs(dx * fwdZ - dz * fwdX);
          const minBodyGap = (c.halfLen || 2.2) + (other.halfLen || 2.2);
          const safeGap = minBodyGap + 3.6;

          if (sameDir && forwardDot > 0.2 && forwardDot < safeGap + 2.8 && sideDot < 2.2) {
            blockedByVehicle = true;
            if (forwardDot < minBodyGap + 1.4) hardStop = true;
            break;
          } else if (other.axis !== c.axis && forwardDot > 0.5 && forwardDot < safeGap + 2.0 && sideDot < 3.4) {
            if (c.priorityClearTimer > 0 && forwardDot > minBodyGap + 0.6) {
              // Priority deadlock breaker creeps past cross-traffic safely!
              continue;
            }
            blockedByVehicle = true;
            blockedByCross = true;
            if (forwardDot < minBodyGap + 1.2) hardStop = true;
            break;
          }
        }
      }

      // Track Jam Duration, NPC Horns & Safe Off-Screen Deadlock Recycling
      if (blockedByVehicle && !blockedBySignal) {
        c.stuckTime = (c.stuckTime || 0) + dt;
        c.crossStuckTime = blockedByCross ? (c.crossStuckTime || 0) + dt : 0;

        // If near player and stuck > 2.8s, count toward live NYC Traffic Jam & trigger directional horn!
        if (c.stuckTime > 2.8 && distPlayer < 58) {
          jammedCount++;
          if (distPlayer < nearestHornDist) nearestHornDist = distPlayer;
          if (c.stuckTime > 6.5 || jammedCount >= 3) angryJam = true;
        }

        // Layer 3 Detour: if stuck > 5.0s near an intersection, try turning onto a clear cross-road!
        if (c.stuckTime > 5.0 && !blockedByPlayer && Math.random() < dt * 0.8) {
          if (tryTurnOntoCrossRoad(c, i)) {
            c.stuckTime = 0;
            c.crossStuckTime = 0;
            c.overtakeOffset = 0;
            c.targetOvertakeOffset = 0;
          }
        }

        // Layer 4 Safety Net: Recycle strictly off-screen if stuck > 14s
        if (c.stuckTime > 14.0 && !isVisibleToCamera(c.position.x, c.position.y, c.position.z, refPos, camera, 14.0)) {
          c.mesh.visible = false;
          visibleTrafficCount--;
          c.stuckTime = 0;
          c.crossStuckTime = 0;
          c.overtakeOffset = 0;
          c.targetOvertakeOffset = 0;
          continue;
        }
      } else {
        c.stuckTime = 0;
        c.crossStuckTime = 0;
      }

      const blocked = blockedBySignal || blockedByVehicle;
      const targetSpeed = blocked ? 0 : (c.priorityClearTimer > 0 ? Math.min(c.speed, 4.8) : c.speed);
      const accelRate = blocked ? 10.5 : 4.5;
      c.currentSpeed += (targetSpeed - c.currentSpeed) * Math.min(1, dt * accelRate);
      if (hardStop || (c.currentSpeed < 0.1 && blocked)) c.currentSpeed = 0;
      if (c.tailMat) {
        // Brake lights glow bright red when stopped; flash hazard pulse when stuck in jam > 4s
        const hazardFlash = c.stuckTime > 4.0 && Math.floor(time * 4) % 2 === 0;
        c.tailMat.color.setHex(blocked ? (hazardFlash ? 0xfacc15 : 0xff2a2a) : 0x991b1b);
      }

      // 4. Move vehicle & handle route ends seamlessly:
      // - Off-screen -> silently despawn & recycle
      // - On-screen at intersection/corner -> TURN 90° onto connecting cross-road!
      // - On-screen at true dead end (jalan buntu) -> clean U-turn onto opposite lane
      if (c.axis === 'z') {
        c.position.z += c.dir * c.currentSpeed * dt;
        if (c.position.z > c.max || c.position.z < c.min) {
          c.position.z = Math.max(c.min, Math.min(c.max, c.position.z));
          if (!isVisibleToCamera(c.position.x, c.position.y, c.position.z, refPos, camera, 18.0)) {
            c.mesh.visible = false;
            visibleTrafficCount--;
            if (visibleTrafficCount < MAX_VISIBLE_TRAFFIC && respawnsThisFrame < 3 && tryRespawnVehicleOffscreen(c, i, refPos, vanPos, camera)) {
              respawnsThisFrame++;
              visibleTrafficCount++;
            }
            continue;
          } else if (!tryTurnOntoCrossRoad(c, i)) {
            // True dead end -> U-turn cleanly onto opposite lane only if clear
            const nextDir = -c.dir;
            const nextX = c.roadCenter + nextDir * (c.laneOffset || 3.1);
            let laneFree = true;
            for (let j = 0; j < traffic.length; j++) {
              if (j === i || !traffic[j].mesh.visible) continue;
              const o = traffic[j];
              if ((nextX - o.position.x) ** 2 + (c.position.z - o.position.z) ** 2 < 144) {
                laneFree = false;
                break;
              }
            }
            if (laneFree) {
              c.dir = nextDir;
              c.yaw = c.dir > 0 ? 0 : Math.PI;
              c.position.x = nextX;
              c.laneCoord = nextX;
            }
          }
        }
      } else {
        c.position.x += c.dir * c.currentSpeed * dt;
        if (c.position.x > c.max || c.position.x < c.min) {
          c.position.x = Math.max(c.min, Math.min(c.max, c.position.x));
          if (!isVisibleToCamera(c.position.x, c.position.y, c.position.z, refPos, camera, 18.0)) {
            c.mesh.visible = false;
            visibleTrafficCount--;
            if (visibleTrafficCount < MAX_VISIBLE_TRAFFIC && respawnsThisFrame < 3 && tryRespawnVehicleOffscreen(c, i, refPos, vanPos, camera)) {
              respawnsThisFrame++;
              visibleTrafficCount++;
            }
            continue;
          } else if (!tryTurnOntoCrossRoad(c, i)) {
            // True dead end -> U-turn cleanly onto opposite lane only if clear
            const nextDir = -c.dir;
            const nextZ = c.roadCenter - nextDir * (c.laneOffset || 2.8);
            let laneFree = true;
            for (let j = 0; j < traffic.length; j++) {
              if (j === i || !traffic[j].mesh.visible) continue;
              const o = traffic[j];
              if ((c.position.x - o.position.x) ** 2 + (nextZ - o.position.z) ** 2 < 144) {
                laneFree = false;
                break;
              }
            }
            if (laneFree) {
              c.dir = nextDir;
              c.yaw = c.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
              c.position.z = nextZ;
              c.laneCoord = nextZ;
            }
          }
        }
      }
      // Align vehicle height & slope pitch to bridge ramps (front & rear wheels stay 100% flush on asphalt!)
      const wb = Math.max(1.4, (c.halfLen || 2.2) * 0.65);
      const vFwdX = Math.sin(c.yaw);
      const vFwdZ = Math.cos(c.yaw);
      const yFront = getBridgeHeight(c.position.x + vFwdX * wb, c.position.z + vFwdZ * wb);
      const yBack = getBridgeHeight(c.position.x - vFwdX * wb, c.position.z - vFwdZ * wb);
      c.position.y = (yFront + yBack) * 0.5;
      c.mesh.rotation.set(Math.atan2(yBack - yFront, wb * 2), c.yaw, 0, 'YXZ');
    }

    // Update 392 Instanced Articulated Sidewalk & Beach Pedestrians (distance-culled matrix updates for 60 FPS!)
    const pxRef = playerPos ? playerPos.x : 0;
    const pzRef = playerPos ? playerPos.z : 0;
    let pedDirty = false;
    for (let i = 0; i < pedestrians.length; i++) {
      const p = pedestrians[i];
      p.pos += p.dir * p.spd * dt;
      if (p.pos > p.max) {
        p.pos = p.max;
        p.dir = -1;
        p.yaw = p.axis === 'z' ? Math.PI : -Math.PI / 2;
      } else if (p.pos < p.min) {
        p.pos = p.min;
        p.dir = 1;
        p.yaw = p.axis === 'z' ? 0 : Math.PI / 2;
      }
      const wx = p.axis === 'x' ? p.pos : p.fixed;
      const wz = p.axis === 'z' ? p.pos : p.fixed;
      const dSq = (wx - pxRef) * (wx - pxRef) + (wz - pzRef) * (wz - pzRef);
      if (dSq < 210 * 210) {
        p.phase += dt * 7.5;
        const swing = Math.sin(p.phase) * 0.55;
        const bob = Math.abs(Math.sin(p.phase)) * 0.055;
        writePedestrianMatrices(i, wx, 0.22 + bob, wz, p.yaw, swing);
        pedDirty = true;
      }
    }
    if (pedDirty) {
      pedTorsoInst.instanceMatrix.needsUpdate = true;
      pedHeadInst.instanceMatrix.needsUpdate = true;
      pedHairInst.instanceMatrix.needsUpdate = true;
      pedLeftLegInst.instanceMatrix.needsUpdate = true;
      pedRightLegInst.instanceMatrix.needsUpdate = true;
      pedLeftArmInst.instanceMatrix.needsUpdate = true;
      pedRightArmInst.instanceMatrix.needsUpdate = true;
    }
    return { jammedCount, nearestHornDist, angryJam };
  }

  function updateWater(dt) {
    waterBump.offset.x = (waterBump.offset.x + dt * 0.045) % 1;
    waterBump.offset.y = (waterBump.offset.y + dt * 0.025) % 1;
    waterUniforms.uTime.value += dt;
    const t = waterUniforms.uTime.value;

    // Animate Moving NYC Ships: separate channels + harbor crossing yield so ZERO ships ever collide!
    for (let i = 0; i < ships.length; i++) {
      const s = ships[i];
      const curX = s.axis === 'x' ? s.pos : s.fixed;
      const curZ = s.axis === 'z' ? s.pos : s.fixed;
      let yieldSlow = 1.0;
      // N-S river vessels yield cleanly to E-W Staten Island Ferries in NY Harbor
      if (s.axis === 'z' && curZ > 165 && curZ < 245) {
        for (let j = 0; j < ships.length; j++) {
          if (ships[j].axis !== 'x') continue;
          const fx = ships[j].pos;
          const fz = ships[j].fixed;
          if (Math.hypot(curX - fx, curZ - fz) < 34) {
            yieldSlow = 0.0;
            break;
          }
        }
      }
      s.pos += s.dir * s.spd * yieldSlow * dt;
      if (s.dir > 0 && s.pos > s.max) {
        s.pos = s.min;
      } else if (s.dir < 0 && s.pos < s.min) {
        s.pos = s.max;
      }
      const sx = s.axis === 'x' ? s.pos : s.fixed;
      const sz = s.axis === 'z' ? s.pos : s.fixed;
      const bob = Math.sin(t * 2.0 + s.phase) * 0.14;
      const roll = Math.sin(t * 1.45 + s.phase) * 0.035;
      const pitch = Math.cos(t * 1.7 + s.phase) * 0.02;
      s.mesh.position.set(sx, -2.12 + bob, sz);
      s.mesh.rotation.set(pitch, s.yaw, roll, 'YXZ');
    }

    // Animate Central Park Pond Fountain Mist/Splash & Gliding Swans
    for (let i = 0; i < pondFountainPuffs.length; i++) {
      const fp = pondFountainPuffs[i];
      const cyc = (t * 1.15 + fp.phase) % 1.0;
      const r = 0.35 + cyc * 1.95;
      const y = 3.22 + Math.sin(cyc * Math.PI) * 1.15 - cyc * cyc * 2.75;
      fp.mesh.position.set(Math.cos(fp.ang) * r, Math.max(0.42, y), Math.sin(fp.ang) * r);
      const ps = 0.55 + (1.0 - Math.abs(cyc - 0.5) * 2.0) * 0.65;
      fp.mesh.scale.setScalar(ps);
    }
    for (let i = 0; i < pondSwans.length; i++) {
      const sw = pondSwans[i];
      const a = t * sw.speed + sw.phase;
      const nx = sw.cx + Math.cos(a) * sw.rx;
      const nz = sw.cz + Math.sin(a) * sw.rz;
      const dx = -Math.sin(a) * sw.rx * sw.speed;
      const dz = Math.cos(a) * sw.rz * sw.speed;
      sw.group.position.set(nx, 0.34 + Math.sin(t * 2.8 + sw.phase) * 0.03, nz);
      sw.group.rotation.y = Math.atan2(-dz, dx);
    }

    // Animate Mountain Waterfall shader, pulsing splash foam/mist, summit relay beacon & soaring eagles/seagulls
    waterfallUniforms.uTime.value = t;
    const foamPulse = 1.0 + Math.sin(t * 3.6) * 0.14;
    wfFoamRing.scale.set(foamPulse, foamPulse, 1);
    for (let i = 0; i < wfMistPuffs.length; i++) {
      const mp = wfMistPuffs[i];
      const lift = (t * 0.9 + mp.phase) % 1.0;
      mp.mesh.position.set(mp.baseX + Math.sin(t + mp.phase) * 0.6, 0.6 + lift * 2.8, mp.baseZ + lift * 1.2);
      const s = 0.85 + lift * 0.8;
      mp.mesh.scale.set(1.45 * s, 0.72 * s, 1.45 * s);
    }
    summitBeaconMat.emissiveIntensity = 0.7 + Math.sin(t * 4.5) * 0.55;
    for (let i = 0; i < soaringBirds.length; i++) {
      const b = soaringBirds[i];
      const ang = t * b.speed + b.phase;
      const bx = b.cx + Math.cos(ang) * b.rx;
      const bz = b.cz + Math.sin(ang) * b.rz;
      const by = b.cy + Math.sin(t * 0.9 + b.phase) * 2.2;
      b.group.position.set(bx, by, bz);
      const tx = -Math.sin(ang) * b.rx;
      const tz = Math.cos(ang) * b.rz;
      b.group.rotation.y = Math.atan2(tx, tz);
      const flap = Math.sin(t * b.flapSpeed + b.phase) * 0.42;
      b.wingL.rotation.z = flap;
      b.wingR.rotation.z = -flap;
    }

    // Animate 3 NYC Helicopters (smooth banking, fast rotors) & Elevated MTA Subway Train
    for (let i = 0; i < nycHelicopters.length; i++) {
      const h = nycHelicopters[i];
      const ang = t * h.speed + h.phase;
      const hx = h.cx + Math.cos(ang) * h.rx;
      const hz = h.cz + Math.sin(ang) * h.rz;
      const hy = h.cy + Math.sin(t * 0.65 + h.phase) * 2.4;
      h.group.position.set(hx, hy, hz);
      const tx = -Math.sin(ang) * h.rx * Math.sign(h.speed);
      const tz = Math.cos(ang) * h.rz * Math.sign(h.speed);
      h.group.rotation.set(0.08, Math.atan2(tx, tz), -0.14 * Math.sign(h.speed), 'YXZ');
      h.mainRotor.rotation.y += dt * 28.0;
      h.tailRotor.rotation.x += dt * 36.0;
    }
  }

  const waterDayColor = new THREE.Color(0x1b5c8a);
  const waterSunsetColor = new THREE.Color(0x2b4560);
  const waterNightColor = new THREE.Color(0x0b2239);
  const skyTopDay = new THREE.Color(0x1f6feb);
  const skyTopSunset = new THREE.Color(0x2d2458);
  const skyTopNight = new THREE.Color(0x060b1c);
  const skyHorDay = new THREE.Color(0x9bd0f5);
  const skyHorSunset = new THREE.Color(0xf97316);
  const skyHorNight = new THREE.Color(0x16223d);
  const sunColDay = new THREE.Color(0xfff5dc);
  const sunColSunset = new THREE.Color(0xffa45b);
  const sunColNight = new THREE.Color(0x88b4e8);

  function setTimeOfDayContinuous(nightFactor, sunsetFactor) {
    const glow = 0.2 + sunsetFactor * 0.52 + nightFactor * 1.15;
    matHeliBeam.opacity = Math.min(0.24, sunsetFactor * 0.10 + nightFactor * 0.22);
    for (let i = 0; i < nightGlowMaterials.length; i++) {
      nightGlowMaterials[i].emissiveIntensity = glow;
    }
    matAsphalt.envMapIntensity = 0.35;
    matWater.color.copy(waterDayColor).lerp(waterSunsetColor, sunsetFactor).lerp(waterNightColor, nightFactor);
    matWater.envMapIntensity = 1.25 + nightFactor * 0.1;

    // Sync Spectral Fresnel Ocean Water with live sky & sun angle!
    waterUniforms.uNightFactor.value = nightFactor;
    waterUniforms.uDeepColor.value.setHex(0x0b3654).lerp(waterSunsetColor, sunsetFactor * 0.6).lerp(waterNightColor, nightFactor);
    waterUniforms.uSkyTop.value.copy(skyTopDay).lerp(skyTopSunset, sunsetFactor).lerp(skyTopNight, nightFactor);
    waterUniforms.uSkyHorizon.value.copy(skyHorDay).lerp(skyHorSunset, sunsetFactor).lerp(skyHorNight, nightFactor);
    waterUniforms.uSunColor.value.copy(sunColDay).lerp(sunColSunset, sunsetFactor).lerp(sunColNight, nightFactor);
    const sunElev = Math.max(0.14, 0.72 - sunsetFactor * 0.52 - nightFactor * 0.35);
    waterUniforms.uSunDir.value.set(0.55, sunElev, 0.48).normalize();

    lampPoolMat.opacity = Math.min(0.68, sunsetFactor * 0.28 + nightFactor * 0.68);
    lampBulbMat.color.setHex(nightFactor > 0.35 || sunsetFactor > 0.35 ? 0xffe066 : 0xe2e8f0);
  }

  function setTimeOfDayVisuals(mode) {
    if (mode === 'night') setTimeOfDayContinuous(1.0, 0.0);
    else if (mode === 'sunset') setTimeOfDayContinuous(0.15, 1.0);
    else setTimeOfDayContinuous(0.0, 0.0);
  }

  function resolveCircleCollision(pos, radius) {
    // 3-pass iterative solver prevents corner-clipping & wall tunneling
    if (activeInterior) {
      let hit = false;
      const maxX = (activeInterior.roomHalfW || 7.6) - 0.35 - radius;
      const maxZ = (activeInterior.roomHalfD || 5.5) - 0.35 - radius;
      for (let iter = 0; iter < 3; iter++) {
        let iterHit = false;
        if (pos.x < -maxX) { pos.x = -maxX; iterHit = true; }
        if (pos.x > maxX)  { pos.x = maxX;  iterHit = true; }
        if (pos.z < -maxZ) { pos.z = -maxZ; iterHit = true; }
        if (pos.z > maxZ)  { pos.z = maxZ;  iterHit = true; }

        for (let i = 0; i < interiorColliders.length; i++) {
          const c = interiorColliders[i];
          const cx = Math.max(c.minX, Math.min(pos.x, c.maxX));
          const cz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
          const dx = pos.x - cx;
          const dz = pos.z - cz;
          const dSq = dx * dx + dz * dz;
          if (dSq < radius * radius) {
            iterHit = true;
            if (dSq > 0.00001) {
              const d = Math.sqrt(dSq);
              pos.x += (dx / d) * (radius - d);
              pos.z += (dz / d) * (radius - d);
            } else {
              const pL = Math.abs(pos.x - c.minX);
              const pR = Math.abs(c.maxX - pos.x);
              const pT = Math.abs(pos.z - c.minZ);
              const pB = Math.abs(c.maxZ - pos.z);
              const mP = Math.min(pL, pR, pT, pB);
              if (mP === pL) pos.x = c.minX - radius;
              else if (mP === pR) pos.x = c.maxX + radius;
              else if (mP === pT) pos.z = c.minZ - radius;
              else pos.z = c.maxZ + radius;
            }
          }
        }
        if (iterHit) hit = true;
        else break;
      }
      return hit;
    }

    let hit = false;
    const limit = WORLD_HALF - 4 - radius;

    for (let iter = 0; iter < 3; iter++) {
      let iterHit = false;
      if (pos.x < -limit) { pos.x = -limit; iterHit = true; }
      if (pos.x > limit)  { pos.x = limit;  iterHit = true; }
      if (pos.z < -limit) { pos.z = -limit; iterHit = true; }
      if (pos.z > limit)  { pos.z = limit;  iterHit = true; }

      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        const closestX = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const closestZ = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          iterHit = true;
          if (distSq > 0.00001) {
            const dist = Math.sqrt(distSq);
            const overlap = radius - dist;
            pos.x += (dx / dist) * overlap;
            pos.z += (dz / dist) * overlap;
          } else {
            const penLeft = Math.abs(pos.x - c.minX);
            const penRight = Math.abs(c.maxX - pos.x);
            const penTop = Math.abs(pos.z - c.minZ);
            const penBottom = Math.abs(c.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penTop, penBottom);
            if (minPen === penLeft) pos.x = c.minX - radius;
            else if (minPen === penRight) pos.x = c.maxX + radius;
            else if (minPen === penTop) pos.z = c.minZ - radius;
            else pos.z = c.maxZ + radius;
          }
        }
      }
      if (iterHit) hit = true;
      else break;
    }

    // Solid anti-pass-through collision against Mountain Pines, Maples & Granite Boulders (only checked when in mountain zones!)
    if (pos.z < -354 || pos.x < -364) {
      for (let i = 0; i < mountainColliders.length; i++) {
        const mc = mountainColliders[i];
        const minR = radius + mc.r;
        const dx = pos.x - mc.x;
        const dz = pos.z - mc.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = minR - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
          hit = true;
        }
      }
    }

    // Keep vehicles (radius > 1.2) smoothly inside paved Mountain Highways & Summit Plazas (push gently to CLOSEST boundary — ZERO teleport/bounce!)
    if (radius > 1.2) {
      if (pos.z < -355) {
        const pDx = pos.x - (-32);
        const pDz = pos.z - (-546);
        const pDist = Math.hypot(pDx, pDz);
        const plazaMaxR = 18.6;
        const rd = closestRoadSample(BEAR_ROAD_SAMPLES, pos.x, pos.z);
        const roadMaxOff = 4.3;

        if (pDist > plazaMaxR && rd.dist > roadMaxOff) {
          const penPlaza = pDist - plazaMaxR;
          const penRoad = rd.dist - roadMaxOff;
          if (penPlaza < penRoad) {
            const d = Math.max(0.001, pDist);
            pos.x = -32 + (pDx / d) * plazaMaxR;
            pos.z = -546 + (pDz / d) * plazaMaxR;
          } else {
            const dx = pos.x - rd.cx;
            const dz = pos.z - rd.cz;
            const d = Math.max(0.001, Math.hypot(dx, dz));
            pos.x = rd.cx + (dx / d) * roadMaxOff;
            pos.z = rd.cz + (dz / d) * roadMaxOff;
          }
          hit = true;
        }
      } else if (pos.x < -365) {
        const pDx = pos.x - (-492);
        const pDz = pos.z - (-108);
        const pDist = Math.hypot(pDx, pDz);
        const plazaMaxR = 16.8;
        const prd = closestRoadSample(PALISADES_ROAD_SAMPLES, pos.x, pos.z);
        const roadMaxOff = 4.1;

        if (pDist > plazaMaxR && prd.dist > roadMaxOff) {
          const penPlaza = pDist - plazaMaxR;
          const penRoad = prd.dist - roadMaxOff;
          if (penPlaza < penRoad) {
            const d = Math.max(0.001, pDist);
            pos.x = -492 + (pDx / d) * plazaMaxR;
            pos.z = -108 + (pDz / d) * plazaMaxR;
          } else {
            const dx = pos.x - prd.cx;
            const dz = pos.z - prd.cz;
            const d = Math.max(0.001, Math.hypot(dx, dz));
            pos.x = prd.cx + (dx / d) * roadMaxOff;
            pos.z = prd.cz + (dz / d) * roadMaxOff;
          }
          hit = true;
        }
      }
    }

    // Soft push against active visible traffic vehicles ONLY (skip despawned/hidden cars!)
    const cabRadius = 1.75;
    const minDist = radius + cabRadius;
    const minDistSq = minDist * minDist;
    // Pre-pass: Deadlock Priority Breaker (Layer 4) — pick at most ONE vehicle stuck > 5.5s in cross-traffic to clear the box!
    let deadlockWinnerIdx = -1;
    let maxCrossStuck = 5.5;
    for (let i = 0; i < traffic.length; i++) {
      const vc = traffic[i];
      if (!vc.mesh.visible) continue;
      if ((vc.crossStuckTime || 0) > maxCrossStuck) {
        maxCrossStuck = vc.crossStuckTime;
        deadlockWinnerIdx = i;
      }
    }
    if (deadlockWinnerIdx >= 0) {
      traffic[deadlockWinnerIdx].priorityClearTimer = 2.4;
      traffic[deadlockWinnerIdx].crossStuckTime = 0;
    }

    let jammedCount = 0;
    let nearestHornDist = 999;
    let angryJam = false;

    for (let i = 0; i < traffic.length; i++) {
      const c = traffic[i];
      if (c.priorityClearTimer > 0) c.priorityClearTimer = Math.max(0, c.priorityClearTimer - dt);
      if (!c.mesh.visible) continue;
      const dx = pos.x - c.position.x;
      const dz = pos.z - c.position.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < minDistSq && distSq > 0.0001) {
        hit = true;
        const dist = Math.sqrt(distSq);
        const push = minDist - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
    return hit;
  }

  return {
    WORLD_HALF,
    AVENUES,
    STREETS,
    BRIDGES,
    nodes,
    buildings,
    buildingFootprints,
    mountainBtsStations,
    traffic,
    colliders,
    getGroundHeight,
    enterBuilding,
    exitBuilding,
    getActiveInterior: () => activeInterior,
    updateBuildingVisuals,
    updateWater,
    updateTraffic,
    setTimeOfDayContinuous,
    setTimeOfDayVisuals,
    resolveCircleCollision,
  };
}
