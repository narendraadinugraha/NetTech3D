import * as THREE from 'three';

/**
 * pipeline.js — Level 3 Rendering Pipeline:
 * - Atmospheric Scattering Sky Dome (Rayleigh + Mie scattering driven by sun direction)
 * - Aerial Perspective (horizon-matched fog) + PMREMGenerator Environment Map
 * - HDR WebGLRenderTarget (HalfFloatType) -> Soft Bloom -> ACES Filmic Tone Mapping
 * - 60 FPS loop with dynamic shadow focus & clean resize/disposal
 */
export function createPipeline(container) {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.22,
    1450
  );
  camera.position.set(0, 8, 22);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  let dpr = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // Tone mapping & sRGB output are handled in the HDR composite pass
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;

  container.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('webglcontextlost', (ev) => {
    ev.preventDefault();
    console.warn('[NetTraceHero] Main WebGL context lost — awaiting automatic restore.');
  }, false);

  // --- Lights ---
  const hemiLight = new THREE.HemisphereLight(0xdff2ff, 0x4b5563, 0.85);
  hemiLight.position.set(0, 90, 0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e5, 1.5);
  sunLight.position.set(50, 85, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 230;
  const shadowExtent = 68;
  sunLight.shadow.camera.left = -shadowExtent;
  sunLight.shadow.camera.right = shadowExtent;
  sunLight.shadow.camera.top = shadowExtent;
  sunLight.shadow.camera.bottom = -shadowExtent;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunOffset = new THREE.Vector3(50, 85, 40);

  // --- 1. Atmospheric Scattering Sky Dome (Rayleigh + Mie) ---
  const skyUniforms = {
    uSunDir: { value: sunOffset.clone().normalize() },
    uZenithColor: { value: new THREE.Color(0x1f6feb) },
    uHorizonColor: { value: new THREE.Color(0x9bd0f5) },
    uMieColor: { value: new THREE.Color(0xfff1c9) },
    uNightFactor: { value: 0.0 },
    uSkyExposure: { value: 1.15 },
  };

  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = position;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uZenithColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uMieColor;
      uniform float uNightFactor;
      uniform float uSkyExposure;
      varying vec3 vWorldDir;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        vec3 sunDir = normalize(uSunDir);
        float h = clamp(dir.y, 0.0, 1.0);
        float cosTheta = dot(dir, sunDir);

        // Rayleigh + Ozone sunset twilight scattering (deep indigo-violet-gold sky transition!)
        float rayleighPhase = 0.75 * (1.0 + cosTheta * cosTheta);
        float horizonBlend = pow(1.0 - h, 2.8);
        vec3 sky = mix(uZenithColor, uHorizonColor, horizonBlend);
        float ozoneBand = exp(-abs(h - 0.18) * 9.0) * (1.0 - uNightFactor * 0.7) * (1.0 - clamp(sunDir.y, 0.0, 1.0));
        sky += vec3(0.08, 0.02, 0.14) * ozoneBand;
        sky *= mix(0.85, 1.12, rayleighPhase * 0.5);

        // Mie forward scattering (Henyey-Greenstein g = 0.76) + crisp solar disk
        float g = 0.76;
        float g2 = g * g;
        float mieDenom = max(1.0 + g2 - 2.0 * g * cosTheta, 0.002);
        float miePhase = (1.0 - g2) / pow(mieDenom, 1.5);
        float sunElevationBoost = 1.0 + (1.0 - clamp(sunDir.y, 0.0, 1.0)) * 1.4;
        vec3 mieScatter = uMieColor * miePhase * 0.055 * sunElevationBoost * (1.0 - uNightFactor * 0.85);

        // Bright HDR sun disc for subtle bloom + golden horizon warm-shift & multiple-scatter fill
        float sunDisc = smoothstep(0.9982, 0.9995, cosTheta) * (1.0 - uNightFactor * 0.7);
        vec3 sunGlow = uMieColor * sunDisc * 3.8;
        float warmHoriz = exp(-h * 2.2) * (1.0 - uNightFactor * 0.85) * (0.35 + 0.65 * (1.0 - clamp(sunDir.y, 0.0, 1.0)));
        float skyLuma = dot(sky, vec3(0.3, 0.5, 0.2));
        sky = mix(sky, vec3(skyLuma) * vec3(1.28, 0.94, 0.72), 0.32 * warmHoriz);
        sky += vec3(0.014, 0.032, 0.068) * (1.0 - 0.5 * exp(-h * 3.0)) * (1.0 - uNightFactor * 0.6);

        // Subtle stars at night
        if (uNightFactor > 0.1 && dir.y > 0.06) {
          vec3 grid = floor(dir * 260.0);
          float s = hash31(grid);
          if (s > 0.9965) {
            float twinkle = (s - 0.9965) / 0.0035;
            sky += vec3(0.85, 0.92, 1.0) * twinkle * uNightFactor * smoothstep(0.06, 0.35, dir.y) * 1.6;
          }
        }

        vec3 finalSky = (sky + mieScatter + sunGlow) * uSkyExposure;
        gl_FragColor = vec4(finalSky, 1.0);
      }
    `,
  });

  const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(1250, 32, 20), skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);

  // Aerial perspective fog (color synced with atmospheric horizon)
  const fog = new THREE.Fog(0x9bd0f5, 165, 680);
  scene.fog = fog;
  scene.background = new THREE.Color(0x9bd0f5);

  // --- 2. HDR Render Targets (HalfFloatType) & Soft Bloom Post-Processing ---
  function getTargetSize() {
    return {
      w: Math.max(1, Math.floor(window.innerWidth * dpr)),
      h: Math.max(1, Math.floor(window.innerHeight * dpr)),
    };
  }

  const initSize = getTargetSize();
  const hdrDepthTex = new THREE.DepthTexture(initSize.w, initSize.h, THREE.UnsignedIntType);
  hdrDepthTex.minFilter = THREE.NearestFilter;
  hdrDepthTex.magFilter = THREE.NearestFilter;

  const msaaSamples = renderer.capabilities.isWebGL2 ? 2 : 0;
  const hdrTarget = new THREE.WebGLRenderTarget(initSize.w, initSize.h, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthTexture: hdrDepthTex,
    samples: msaaSamples,
  });

  const bloomW = Math.max(2, Math.floor(initSize.w / 2));
  const bloomH = Math.max(2, Math.floor(initSize.h / 2));
  // 6-Level Pyramid Bloom Mip Chain (1/2 -> 1/4 -> 1/8 -> 1/16 -> 1/32 -> 1/64)
  const bloomMips = [1, 2, 3, 4, 5, 6].map((shift) => new THREE.WebGLRenderTarget(
    Math.max(2, initSize.w >> shift),
    Math.max(2, initSize.h >> shift),
    {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
    }
  ));
  const cloudTarget = new THREE.WebGLRenderTarget(bloomW, bloomH, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const ldrTarget = new THREE.WebGLRenderTarget(initSize.w, initSize.h, {
    type: THREE.UnsignedByteType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });

  const prevViewProj = new THREE.Matrix4();
  const currentViewProj = new THREE.Matrix4();
  let hasPrevFrame = false;
  let vehicleSpeedNorm = 0;
  let targetRainWet = 0.0;
  let currentRainWet = 0.0;
  let indoorRenderMode = false;

  const fsCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsGeo = new THREE.PlaneGeometry(2, 2);
  const fsScene = new THREE.Scene();

  // 13-Tap Downsample Shader (with soft HDR threshold & firefly clamp on level 0)
  const bloomDownMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTexelStep: { value: new THREE.Vector2(1 / initSize.w, 1 / initSize.h) },
      uFirst: { value: 1.0 },
      uThreshold: { value: 0.92 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexelStep;
      uniform float uFirst;
      uniform float uThreshold;
      varying vec2 vUv;
      vec3 S(vec2 o) {
        vec3 c = min(texture2D(tDiffuse, clamp(vUv + o * uTexelStep, 0.001, 0.999)).rgb, vec3(18.0));
        if (uFirst > 0.5) {
          float l = max(c.r, max(c.g, c.b));
          c *= smoothstep(uThreshold * 0.72, uThreshold * 1.45, l);
          c /= 1.0 + l * 0.06;
        }
        return c;
      }
      void main() {
        vec3 sum = S(vec2(0.0)) * 0.25
          + (S(vec2(1.0, 1.0)) + S(vec2(-1.0, 1.0)) + S(vec2(1.0, -1.0)) + S(vec2(-1.0, -1.0))) * 0.125
          + (S(vec2(2.0, 0.0)) + S(vec2(-2.0, 0.0)) + S(vec2(0.0, 2.0)) + S(vec2(0.0, -2.0))) * 0.0625;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });

  // Additive 3x3 Tent Upsample Shader (recombines pyramid back to smooth wide cinema glow!)
  const bloomUpMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTexelStep: { value: new THREE.Vector2(1 / bloomW, 1 / bloomH) },
    },
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexelStep;
      varying vec2 vUv;
      void main() {
        vec3 s = texture2D(tDiffuse, vUv).rgb * 4.0;
        s += (texture2D(tDiffuse, vUv + vec2(1.0, 0.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(-1.0, 0.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(0.0, 1.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(0.0, -1.0) * uTexelStep).rgb) * 2.0;
        s += (texture2D(tDiffuse, vUv + vec2(1.0, 1.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(-1.0, 1.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(1.0, -1.0) * uTexelStep).rgb
            + texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * uTexelStep).rgb);
        gl_FragColor = vec4((s / 16.0) * 0.85, 1.0);
      }
    `,
  });

  // --- 2b. Half-Res Volumetric Clouds Shader (3D FBM Ray Marching + Depth Buffer Occlusion) ---
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: {
      tDepth: { value: hdrDepthTex },
      uInvProjection: { value: new THREE.Matrix4() },
      uCameraMatrixWorld: { value: new THREE.Matrix4() },
      uCameraPos: { value: new THREE.Vector3() },
      uSunDir: { value: sunOffset.clone().normalize() },
      uSunColor: { value: new THREE.Color(0xfff6e5) },
      uSkyAmbient: { value: new THREE.Color(0x9bd0f5) },
      uHorizonColor: { value: new THREE.Color(0x9bd0f5) },
      uNightFactor: { value: 0.0 },
      uCloudCoverage: { value: 0.47 },
      uTime: { value: 0.0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDepth;
      uniform mat4 uInvProjection;
      uniform mat4 uCameraMatrixWorld;
      uniform vec3 uCameraPos;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyAmbient;
      uniform vec3 uHorizonColor;
      uniform float uNightFactor;
      uniform float uCloudCoverage;
      uniform float uTime;
      varying vec2 vUv;

      float hash31(vec3 p) {
        p = fract(p * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }

      float noise3D(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash31(i + vec3(0,0,0)), hash31(i + vec3(1,0,0)), f.x),
              mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
              mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm3(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        for (int i = 0; i < 3; i++) {
          v += a * noise3D(p);
          p = p * 2.06 + vec3(13.1, 7.7, 5.3);
          a *= 0.48;
        }
        return v;
      }

      float sampleCloudDensity(vec3 pos, float bottomY, float topY) {
        float h = (pos.y - bottomY) / (topY - bottomY);
        // Rounded cumulus profile: flat dark base, billowy top
        float heightMask = smoothstep(0.0, 0.2, h) * smoothstep(1.0, 0.62, h);
        vec3 windPos = pos * 0.018 + vec3(uTime * 0.09, 0.0, uTime * 0.045);
        float baseNoise = fbm3(windPos);
        float coverage = uCloudCoverage;
        float d = smoothstep(coverage, coverage + 0.32, baseNoise) * heightMask;
        // Detail erosion on edges
        float detail = noise3D(pos * 0.055 - vec3(uTime * 0.14, 0.0, 0.0));
        return max(0.0, d - (1.0 - detail) * 0.18) * 1.35;
      }

      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159 * pow(max(1.0 + g2 - 2.0 * g * cosTheta, 0.005), 1.5));
      }

      void main() {
        // Reconstruct world ray from UV
        vec4 ndc = vec4(vUv * 2.0 - 1.0, 1.0, 1.0);
        vec4 viewFar = uInvProjection * ndc;
        vec3 rayView = normalize(viewFar.xyz / viewFar.w);
        vec3 rayDir = normalize((uCameraMatrixWorld * vec4(rayView, 0.0)).xyz);

        // Reconstruct geometry distance from Depth Buffer so clouds stop behind tall skyscrapers
        float rawDepth = texture2D(tDepth, vUv).r;
        float maxDist = 650.0;
        if (rawDepth < 0.99995) {
          vec4 geomNdc = vec4(vUv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
          vec4 geomView = uInvProjection * geomNdc;
          maxDist = length(geomView.xyz / geomView.w);
        }

        const float CLOUD_BOTTOM = 95.0;
        const float CLOUD_TOP = 148.0;

        if (abs(rayDir.y) < 0.005) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }

        float t0 = (CLOUD_BOTTOM - uCameraPos.y) / rayDir.y;
        float t1 = (CLOUD_TOP - uCameraPos.y) / rayDir.y;
        float tStart = max(0.0, min(t0, t1));
        float tEnd = min(max(t0, t1), min(maxDist, 540.0));

        if (tEnd <= tStart) {
          gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
          return;
        }

        const int STEPS = 18;
        float stepLen = (tEnd - tStart) / float(STEPS);
        float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float t = tStart + stepLen * jitter;

        vec3 sunDir = normalize(uSunDir);
        float cosTheta = dot(rayDir, sunDir);
        // Forward scattering silver lining + isotropic ambient term
        float phase = mix(hgPhase(cosTheta, 0.72) * 3.2, 0.65, 0.32);

        vec3 accumLight = vec3(0.0);
        float transmittance = 1.0;

        for (int i = 0; i < STEPS; i++) {
          vec3 pos = uCameraPos + rayDir * t;
          float dens = sampleCloudDensity(pos, CLOUD_BOTTOM, CLOUD_TOP);

          if (dens > 0.004) {
            // 2-step directional shadow ray toward sun (bright top/edges, dark underside)
            float sunOpt = 0.0;
            sunOpt += sampleCloudDensity(pos + sunDir * 8.0, CLOUD_BOTTOM, CLOUD_TOP) * 8.0;
            sunOpt += sampleCloudDensity(pos + sunDir * 20.0, CLOUD_BOTTOM, CLOUD_TOP) * 12.0;

            float sunTrans = exp(-sunOpt * 0.11);
            // Powder-sugar silver-lining boost on thin cloud edges
            float powder = 1.0 - exp(-dens * stepLen * 0.16);
            float hFrac = clamp((pos.y - CLOUD_BOTTOM) / (CLOUD_TOP - CLOUD_BOTTOM), 0.0, 1.0);

            vec3 directCol = uSunColor * sunTrans * phase * (1.2 + powder * 1.4) * (1.0 - uNightFactor * 0.78);
            vec3 darkBottom = mix(uSkyAmbient * 0.32, uSkyAmbient * 0.85, hFrac);
            vec3 stepCol = directCol + darkBottom * (1.0 - uNightFactor * 0.55);

            // Aerial perspective fade at far horizon
            float distFade = smoothstep(520.0, 220.0, t);
            stepCol = mix(uHorizonColor, stepCol, distFade);

            float stepTrans = exp(-dens * stepLen * 0.085);
            accumLight += transmittance * (1.0 - stepTrans) * stepCol;
            transmittance *= stepTrans;

            if (transmittance < 0.02) {
              transmittance = 0.0;
              break;
            }
          }
          t += stepLen;
        }

        gl_FragColor = vec4(accumLight, transmittance);
      }
    `,
  });

  const compositeMat = new THREE.ShaderMaterial({
    uniforms: {
      tHdr: { value: hdrTarget.texture },
      tDepth: { value: hdrDepthTex },
      tCloud: { value: cloudTarget.texture },
      tBloom: { value: bloomMips[0].texture },
      uInvProjection: { value: new THREE.Matrix4() },
      uCameraMatrixWorld: { value: new THREE.Matrix4() },
      uPrevViewProj: { value: new THREE.Matrix4() },
      uMotionScale: { value: 0.0 },
      uBloomStrength: { value: 0.24 },
      uExposure: { value: 1.05 },
      uSsaoStrength: { value: 0.42 },
      uTexelSize: { value: new THREE.Vector2(1 / initSize.w, 1 / initSize.h) },
      uTime: { value: 0.0 },
      uWet: { value: 0.0 },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tHdr;
      uniform sampler2D tDepth;
      uniform sampler2D tCloud;
      uniform sampler2D tBloom;
      uniform mat4 uInvProjection;
      uniform mat4 uCameraMatrixWorld;
      uniform mat4 uPrevViewProj;
      uniform float uMotionScale;
      uniform float uBloomStrength;
      uniform float uExposure;
      uniform float uSsaoStrength;
      uniform vec2 uTexelSize;
      uniform float uTime;
      uniform float uWet;
      varying vec2 vUv;

      // Subtle, sparse Screen-Space Camera Raindrops Refraction (keeps screen clean & readable!)
      vec2 rainDrops(vec2 u, float scale, float seed) {
        vec2 p = u * vec2(10.0, 6.5) * scale;
        float col = floor(p.x);
        p.y += uTime * (0.22 + 0.42 * fract(sin(col * 17.3 + seed) * 917.0));
        vec2 id = floor(p);
        vec2 f = fract(p) - 0.5;
        vec4 h = fract(sin(vec4(
          dot(id, vec2(127.1, 311.7)),
          dot(id, vec2(269.5, 183.3)),
          dot(id, vec2(419.2, 371.9)),
          dot(id, vec2(97.3, 157.1))
        ) + seed) * 43758.5453);
        if (h.w > uWet) return vec2(0.0);
        float r = (0.07 + 0.12 * h.z * h.z) * smoothstep(0.0, 0.25, uWet - h.w + 0.08);
        vec2 d = (f - (h.xy - 0.5) * 0.55) / r;
        float l = dot(d, d);
        return l < 1.0 ? -d * sqrt(1.0 - l) * 0.014 / scale : vec2(0.0);
      }

      float linearizeViewZ(float d, vec2 uv) {
        vec4 p = uInvProjection * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return -p.z / p.w;
      }

      float hash12(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }

      vec3 acesFilmic(vec3 x) {
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }

      void main() {
        // 0. Subtle Screen-Space Camera Lens Raindrops during rain/storm
        vec2 uv = vUv;
        if (uWet > 0.01) {
          uv = clamp(vUv + rainDrops(vUv, 1.0, 3.0), 0.001, 0.999);
        }

        // 1. Depth-aware Camera Motion Blur via previous frame reprojection
        float rawDepth = texture2D(tDepth, uv).r;
        vec4 geomNdc = vec4(uv * 2.0 - 1.0, rawDepth * 2.0 - 1.0, 1.0);
        vec4 geomView = uInvProjection * geomNdc;
        geomView.xyz /= geomView.w;
        float viewDist = length(geomView.xyz);

        // Keep nearby player & service van sharp (fade blur in only beyond 8.5m..19m)
        float fgMask = rawDepth >= 0.99995 ? 1.0 : smoothstep(8.5, 19.0, viewDist);
        vec4 worldPos = uCameraMatrixWorld * vec4(geomView.xyz, 1.0);
        vec4 prevClip = uPrevViewProj * worldPos;
        vec2 prevUv = (prevClip.xy / max(prevClip.w, 0.0001)) * 0.5 + 0.5;
        vec2 vel = clamp((uv - prevUv) * uMotionScale * fgMask, vec2(-0.024), vec2(0.024));

        vec3 hdr = vec3(0.0);
        const int BLUR_TAPS = 6;
        if (dot(vel, vel) > 0.000001) {
          for (int i = 0; i < BLUR_TAPS; i++) {
            float f = (float(i) / float(BLUR_TAPS - 1)) - 0.5;
            hdr += texture2D(tHdr, clamp(uv + vel * f, 0.001, 0.999)).rgb;
          }
          hdr /= float(BLUR_TAPS);
        } else {
          hdr = texture2D(tHdr, uv).rgb;
        }

        // 2. Subtle Edge Chromatic Aberration
        vec2 centerVec = uv - 0.5;
        float edgeDist2 = dot(centerVec, centerVec);
        vec2 caOffset = centerVec * edgeDist2 * 0.0045;
        hdr.r = mix(hdr.r, texture2D(tHdr, clamp(uv + caOffset, 0.001, 0.999)).r, 0.65);
        hdr.b = mix(hdr.b, texture2D(tHdr, clamp(uv - caOffset, 0.001, 0.999)).b, 0.65);

        // 2b. Lightweight 6-Tap Screen-Space Ambient Occlusion (SSAO) on nearby geometry corners
        if (uSsaoStrength > 0.01 && rawDepth < 0.9999 && viewDist < 95.0) {
          float centerZ = -geomView.z;
          float ao = 0.0;
          float radiusPx = clamp(240.0 / max(centerZ, 4.0), 3.0, 16.0);
          float angle = hash12(gl_FragCoord.xy) * 6.28318;
          for (int i = 0; i < 6; i++) {
            float a = angle + float(i) * 1.0471975;
            vec2 off = vec2(cos(a), sin(a)) * radiusPx * uTexelSize;
            vec2 sUv = clamp(vUv + off, 0.001, 0.999);
            float sDepth = texture2D(tDepth, sUv).r;
            float sZ = linearizeViewZ(sDepth, sUv);
            float dz = centerZ - sZ;
            if (dz > 0.12 && dz < 3.2) {
              ao += smoothstep(3.2, 0.12, dz);
            }
          }
          float aoFactor = 1.0 - (ao / 6.0) * uSsaoStrength * smoothstep(95.0, 25.0, viewDist);
          hdr *= aoFactor;
        }

        // 3. Bilateral Depth-Aware Cloud Upsample (eliminates halo edges around tall skyscrapers!) + Pyramid Bloom + ACES
        vec2 cStep = uTexelSize * 2.0;
        vec4 cSum = vec4(0.0);
        float wSum = 0.0;
        for (int cx = -1; cx <= 1; cx += 2) {
          for (int cy = -1; cy <= 1; cy += 2) {
            vec2 sUv = clamp(vUv + vec2(float(cx), float(cy)) * cStep * 0.5, 0.001, 0.999);
            float sD = texture2D(tDepth, sUv).r;
            float w = 1.0 / (0.002 + abs(sD - rawDepth) * 40.0);
            cSum += texture2D(tCloud, sUv) * w;
            wSum += w;
          }
        }
        vec4 cloud = cSum / max(wSum, 0.0001);
        hdr = hdr * cloud.a + cloud.rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 mapped = acesFilmic((hdr + bloom * uBloomStrength) * uExposure);

        // 4. Cinematic Color Grading: Crisp Saturation + Teal Shadows / Warm Highlights + Filmic S-Curve
        float luma = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
        mapped = mix(vec3(luma), mapped, 1.08);
        mapped += mix(vec3(-0.016, 0.005, 0.024), vec3(0.028, 0.005, -0.022), smoothstep(0.16, 0.74, luma));

        vec3 sCurve = mapped * mapped * (3.0 - 2.0 * mapped);
        mapped = mix(mapped, sCurve, 0.26);

        // 5. Thin Vignette & Fine Animated Film Grain
        float vignette = mix(1.0, smoothstep(0.98, 0.34, length(centerVec)), 0.22);
        mapped *= vignette;

        vec3 srgb = pow(clamp(mapped, 0.0, 1.0), vec3(1.0 / 2.2));
        float grain = (hash12(vUv * 512.0 + fract(uTime) * 43.0) - 0.5) * 0.016;
        gl_FragColor = vec4(clamp(srgb + grain, 0.0, 1.0), 1.0);
      }
    `,
  });

  // --- 2d. FXAA Anti-Aliasing Pass ---
  const fxaaMat = new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: ldrTarget.texture },
      uTexelSize: { value: new THREE.Vector2(1 / initSize.w, 1 / initSize.h) },
    },
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexelSize;
      varying vec2 vUv;

      float luma(vec3 c) {
        return dot(c, vec3(0.299, 0.587, 0.114));
      }

      void main() {
        vec3 rgbM  = texture2D(tDiffuse, vUv).rgb;
        vec3 rgbNW = texture2D(tDiffuse, vUv + vec2(-1.0, -1.0) * uTexelSize).rgb;
        vec3 rgbNE = texture2D(tDiffuse, vUv + vec2( 1.0, -1.0) * uTexelSize).rgb;
        vec3 rgbSW = texture2D(tDiffuse, vUv + vec2(-1.0,  1.0) * uTexelSize).rgb;
        vec3 rgbSE = texture2D(tDiffuse, vUv + vec2( 1.0,  1.0) * uTexelSize).rgb;

        float lM  = luma(rgbM);
        float lNW = luma(rgbNW);
        float lNE = luma(rgbNE);
        float lSW = luma(rgbSW);
        float lSE = luma(rgbSE);

        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        float range = lMax - lMin;

        if (range < max(0.0312, lMax * 0.125)) {
          gl_FragColor = vec4(rgbM, 1.0);
          return;
        }

        vec2 dir;
        dir.x = -((lNW + lNE) - (lSW + lSE));
        dir.y =  ((lNW + lSW) - (lNE + lSE));

        float dirReduce = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        float rcpDirMin = 1.0 / (min(abs(dir.x), abs(dir.y)) + dirReduce);
        dir = clamp(dir * rcpDirMin, vec2(-8.0), vec2(8.0)) * uTexelSize;

        vec3 rgbA = 0.5 * (
          texture2D(tDiffuse, vUv + dir * (1.0 / 3.0 - 0.5)).rgb +
          texture2D(tDiffuse, vUv + dir * (2.0 / 3.0 - 0.5)).rgb
        );
        vec3 rgbB = rgbA * 0.5 + 0.25 * (
          texture2D(tDiffuse, vUv + dir * -0.5).rgb +
          texture2D(tDiffuse, vUv + dir *  0.5).rgb
        );

        float lB = luma(rgbB);
        gl_FragColor = vec4((lB < lMin || lB > lMax) ? rgbA : rgbB, 1.0);
      }
    `,
  });

  const fsQuad = new THREE.Mesh(fsGeo, compositeMat);
  fsQuad.frustumCulled = false;
  fsScene.add(fsQuad);

  // --- 3. Procedural Environment Map (PMREMGenerator) ---
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  pmremGenerator.compileEquirectangularShader();
  const envCache = {};

  function buildEnvMap(mode) {
    if (envCache[mode]) return envCache[mode];

    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    if (mode === 'day') {
      grad.addColorStop(0.0, '#1f6feb');
      grad.addColorStop(0.45, '#7cc0f0');
      grad.addColorStop(0.54, '#dbeeff');
      grad.addColorStop(0.62, '#6c7a89');
      grad.addColorStop(1.0, '#2c353d');
    } else if (mode === 'sunset') {
      grad.addColorStop(0.0, '#282356');
      grad.addColorStop(0.35, '#9d4edd');
      grad.addColorStop(0.5, '#ff7b47');
      grad.addColorStop(0.58, '#ffd166');
      grad.addColorStop(0.68, '#4a3b47');
      grad.addColorStop(1.0, '#1a1a24');
    } else {
      grad.addColorStop(0.0, '#040814');
      grad.addColorStop(0.45, '#101d3b');
      grad.addColorStop(0.54, '#213663');
      grad.addColorStop(0.62, '#1c2433');
      grad.addColorStop(1.0, '#090d16');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 128);

    if (mode === 'night') {
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 224, 102, 0.75)' : 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(Math.random() * 256, 56 + Math.random() * 14, 2 + Math.random() * 5, 2);
      }
    } else {
      ctx.fillStyle = mode === 'sunset' ? 'rgba(255, 210, 140, 0.65)' : 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(mode === 'sunset' ? 58 : 178, mode === 'sunset' ? 52 : 30, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    const eqTex = new THREE.CanvasTexture(c);
    eqTex.mapping = THREE.EquirectangularReflectionMapping;
    eqTex.colorSpace = THREE.SRGBColorSpace;
    const rt = pmremGenerator.fromEquirectangular(eqTex);
    eqTex.dispose();

    envCache[mode] = rt;
    return rt;
  }

  // --- 4. Continuous 24-Hour GTA-Style Day/Night Cycle (Pagi -> Siang -> Sore -> Malam) ---
  let clockHours = 8.5; // Start at 08:30 AM (Pagi)
  const HOURS_PER_SEC = 24 / 210; // Full 24h cycle in ~3.5 minutes real time
  let currentEnvBand = 'day';
  let weatherDarken = 0.0; // 0 = clear, 0.35 = rain, 0.65 = storm
  let targetWeatherDarken = 0.0;
  let targetCloudCoverage = 0.47;
  let lightningFlash = 0.0;

  const cZenith = new THREE.Color();
  const cHorizon = new THREE.Color();
  const cMie = new THREE.Color();
  const cHemiSky = new THREE.Color();
  const cHemiGround = new THREE.Color();
  const cSun = new THREE.Color();

  // Keyframe colors for smooth 24h interpolation
  const KF = {
    night:   { zenith: new THREE.Color(0x050a18), horizon: new THREE.Color(0x14213d), mie: new THREE.Color(0x7aa2f7), hemiSky: new THREE.Color(0x3b4d7a), hemiGnd: new THREE.Color(0x111827), sun: new THREE.Color(0x93c5fd) },
    sunrise: { zenith: new THREE.Color(0x2b508a), horizon: new THREE.Color(0xf2a679), mie: new THREE.Color(0xffcf87), hemiSky: new THREE.Color(0xffd6ba), hemiGnd: new THREE.Color(0x463f4c), sun: new THREE.Color(0xffc994) },
    noon:    { zenith: new THREE.Color(0x1e66d0), horizon: new THREE.Color(0x9bd0f5), mie: new THREE.Color(0xfff3d1), hemiSky: new THREE.Color(0xdff2ff), hemiGnd: new THREE.Color(0x4b5563), sun: new THREE.Color(0xfff6e5) },
    sunset:  { zenith: new THREE.Color(0x26295c), horizon: new THREE.Color(0xe67e51), mie: new THREE.Color(0xffa947), hemiSky: new THREE.Color(0xffb4a2), hemiGnd: new THREE.Color(0x3d3448), sun: new THREE.Color(0xff9f43) },
  };
  const stormTint = new THREE.Color(0x2c3847);

  function getClockLabel(h) {
    const hh = Math.floor(h) % 24;
    const mm = Math.floor((h - Math.floor(h)) * 60);
    const pad = (n) => (n < 10 ? '0' + n : '' + n);
    const phase = (h >= 5.5 && h < 10.5) ? 'PAGI'
      : (h >= 10.5 && h < 16.0) ? 'SIANG'
      : (h >= 16.0 && h < 19.5) ? 'SORE'
      : 'MALAM';
    return `${pad(hh)}:${pad(mm)} ${phase}`;
  }

  function updateClockVisuals(dt) {
    clockHours = (clockHours + dt * HOURS_PER_SEC) % 24;
    weatherDarken += (targetWeatherDarken - weatherDarken) * Math.min(1, dt * 1.4);
    cloudMat.uniforms.uCloudCoverage.value += (targetCloudCoverage - cloudMat.uniforms.uCloudCoverage.value) * Math.min(1, dt * 1.2);

    const h = clockHours;
    // Compute smooth blend weights between Night, Sunrise (6:00), Noon (12:00), Sunset (18:00)
    let nightFactor = 0;
    let sunsetFactor = 0;
    let kA = KF.noon;
    let kB = KF.noon;
    let t = 0;

    if (h >= 5 && h < 7.5) {
      // Night -> Sunrise
      t = (h - 5) / 2.5;
      kA = KF.night; kB = KF.sunrise;
      nightFactor = 1 - t;
      sunsetFactor = t * 0.7;
    } else if (h >= 7.5 && h < 11.0) {
      // Sunrise -> Noon
      t = (h - 7.5) / 3.5;
      kA = KF.sunrise; kB = KF.noon;
      nightFactor = 0;
      sunsetFactor = (1 - t) * 0.7;
    } else if (h >= 11.0 && h < 16.0) {
      // Noon plateau
      t = 0;
      kA = KF.noon; kB = KF.noon;
      nightFactor = 0;
      sunsetFactor = 0;
    } else if (h >= 16.0 && h < 18.5) {
      // Noon -> Sunset (Sore)
      t = (h - 16.0) / 2.5;
      kA = KF.noon; kB = KF.sunset;
      nightFactor = t * 0.15;
      sunsetFactor = t;
    } else if (h >= 18.5 && h < 20.5) {
      // Sunset -> Night
      t = (h - 18.5) / 2.0;
      kA = KF.sunset; kB = KF.night;
      nightFactor = 0.15 + t * 0.85;
      sunsetFactor = 1 - t;
    } else {
      // Deep Night (20:30 .. 05:00)
      t = 0;
      kA = KF.night; kB = KF.night;
      nightFactor = 1.0;
      sunsetFactor = 0;
    }

    cZenith.copy(kA.zenith).lerp(kB.zenith, t).lerp(stormTint, weatherDarken * 0.65);
    cHorizon.copy(kA.horizon).lerp(kB.horizon, t).lerp(stormTint, weatherDarken * 0.75);
    cMie.copy(kA.mie).lerp(kB.mie, t);
    cHemiSky.copy(kA.hemiSky).lerp(kB.hemiSky, t).lerp(stormTint, weatherDarken * 0.5);
    cHemiGround.copy(kA.hemiGnd).lerp(kB.hemiGnd, t);
    cSun.copy(kA.sun).lerp(kB.sun, t);

    // Sun orbital arc: rises East (+X) at 6:00, zenith at 12:00, sets West (-X) at 18:00
    if (nightFactor < 0.85) {
      const sunAngle = ((h - 6) / 12) * Math.PI; // 0 .. PI
      const sx = Math.cos(sunAngle) * 115;
      const sy = Math.max(12, Math.sin(sunAngle) * 95);
      sunOffset.set(sx, sy, 42);
    } else {
      // Moonlight angle at night
      sunOffset.set(-45, 72, -48);
    }

    // Indoor Mode Isolation: keep interior lighting crisp, clean, & 100% unaffected by outdoor rain/storm/fog/night!
    if (indoorRenderMode) {
      fog.near = 180;
      fog.far = 520;
      fog.color.setHex(0x111827);
      scene.background.setHex(0x0b1120);
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x475569);
      hemiLight.intensity = 0.72;
      sunLight.intensity = 0.22;
      compositeMat.uniforms.uExposure.value = 1.04;
      compositeMat.uniforms.uBloomStrength.value = 0.16;
      return {
        hours: clockHours,
        label: getClockLabel(clockHours),
        nightFactor,
        sunsetFactor,
        mode: currentEnvBand,
      };
    }

    // Apply to Sky Dome, Fog (Aerial Perspective), Lights, Clouds & HDR Bloom
    fog.color.copy(cHorizon);
    fog.near = 165 - weatherDarken * 60 - nightFactor * 20;
    fog.far = 680 - weatherDarken * 190 - nightFactor * 65;
    scene.background.copy(cHorizon);

    skyUniforms.uSunDir.value.copy(sunOffset).normalize();
    skyUniforms.uZenithColor.value.copy(cZenith);
    skyUniforms.uHorizonColor.value.copy(cHorizon);
    skyUniforms.uMieColor.value.copy(cMie);
    skyUniforms.uNightFactor.value = nightFactor;

    const baseSkyExp = (1.12 - nightFactor * 0.18) * (1.0 - weatherDarken * 0.25);
    const baseSunInt = (1.52 - nightFactor * 1.05) * (1.0 - weatherDarken * 0.55);

    hemiLight.color.copy(cHemiSky);
    hemiLight.groundColor.copy(cHemiGround);
    hemiLight.intensity = (0.86 - nightFactor * 0.42) * (1.0 - weatherDarken * 0.2);
    sunLight.color.copy(cSun);

    // Automatic Visual-Only Cloud Lightning Flashes during Storm (no annoying thunder SFX!)
    if (targetWeatherDarken >= 0.7) {
      if (typeof window.__stormLightningTimer !== 'number') window.__stormLightningTimer = 4.0;
      window.__stormLightningTimer -= dt;
      if (window.__stormLightningTimer <= 0) {
        lightningFlash = 0.85 + Math.random() * 0.45;
        window.__stormLightningTimer = 4.5 + Math.random() * 6.5;
      }
    }

    // Lightning flash overlay (illuminates sky, volumetric clouds & ambient light!)
    if (lightningFlash > 0.005) {
      lightningFlash = Math.max(0, lightningFlash - dt * 3.8);
      const flicker = lightningFlash * (0.75 + Math.sin(clockHours * 9500) * 0.25);
      sunLight.intensity = baseSunInt + flicker * 3.4;
      hemiLight.intensity += flicker * 1.15;
      skyUniforms.uSkyExposure.value = baseSkyExp + flicker * 1.35;
    } else {
      sunLight.intensity = baseSunInt;
      skyUniforms.uSkyExposure.value = baseSkyExp;
    }

    compositeMat.uniforms.uExposure.value = 1.05 + nightFactor * 0.1;
    compositeMat.uniforms.uBloomStrength.value = 0.18 + sunsetFactor * 0.08 + nightFactor * 0.16;
    bloomDownMat.uniforms.uThreshold.value = 0.95 - nightFactor * 0.2;

    cloudMat.uniforms.uSunDir.value.copy(sunOffset).normalize();
    cloudMat.uniforms.uSunColor.value.copy(cMie);
    cloudMat.uniforms.uSkyAmbient.value.copy(cHemiSky);
    cloudMat.uniforms.uHorizonColor.value.copy(cHorizon);
    cloudMat.uniforms.uNightFactor.value = nightFactor;

    // Update PMREM env map band smoothly when crossing day/sunset/night thresholds
    const band = nightFactor > 0.6 ? 'night' : sunsetFactor > 0.4 ? 'sunset' : 'day';
    if (band !== currentEnvBand) {
      currentEnvBand = band;
      const envRT = buildEnvMap(band);
      scene.environment = envRT.texture;
    }

    return {
      hours: clockHours,
      label: getClockLabel(clockHours),
      nightFactor,
      sunsetFactor,
      mode: currentEnvBand,
    };
  }

  // Initialize environment & starting morning lighting
  scene.environment = buildEnvMap('day').texture;
  if ('environmentIntensity' in scene) scene.environmentIntensity = 1.0;
  updateClockVisuals(0);

  function setWeatherAtmosphere(weatherMode) {
    if (weatherMode === 'storm') {
      targetWeatherDarken = 0.65;
      targetCloudCoverage = 0.24; // Thick stormy overcast clouds
    } else if (weatherMode === 'rain') {
      targetWeatherDarken = 0.35;
      targetCloudCoverage = 0.33; // Dense rainy clouds
    } else {
      targetWeatherDarken = 0.0;
      targetCloudCoverage = 0.47; // Scattered fair-weather cumulus
    }
  }

  function cycleTimeOfDay() {
    // Jump ahead to next distinct phase: Pagi (7:30) -> Siang (12:30) -> Sore (17:45) -> Malam (22:30)
    if (clockHours >= 5.5 && clockHours < 10.5) clockHours = 12.5;
    else if (clockHours >= 10.5 && clockHours < 16.0) clockHours = 17.75;
    else if (clockHours >= 16.0 && clockHours < 19.5) clockHours = 22.5;
    else clockHours = 7.5;
    return updateClockVisuals(0);
  }

  function getTimeOfDay() {
    return {
      hours: clockHours,
      label: getClockLabel(clockHours),
      mode: currentEnvBand,
    };
  }

  let lastShadowX = 1e9;
  let lastShadowZ = 1e9;
  function updateShadowFocus(targetPos) {
    // Snap to 2.5m grid so shadow frustum doesn't thrash every frame at high driving speeds
    const sx = Math.round(targetPos.x / 2.5) * 2.5;
    const sz = Math.round(targetPos.z / 2.5) * 2.5;
    if (sx === lastShadowX && sz === lastShadowZ) return;
    lastShadowX = sx;
    lastShadowZ = sz;
    sunLight.target.position.set(sx, 0, sz);
    sunLight.position.set(sx + sunOffset.x, sunOffset.y, sz + sunOffset.z);
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
  }

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);

    const sz = getTargetSize();
    hdrTarget.setSize(sz.w, sz.h);
    ldrTarget.setSize(sz.w, sz.h);
    fxaaMat.uniforms.uTexelSize.value.set(1 / sz.w, 1 / sz.h);
    compositeMat.uniforms.uTexelSize.value.set(1 / sz.w, 1 / sz.h);
    const bw = Math.max(2, Math.floor(sz.w / 2));
    const bh = Math.max(2, Math.floor(sz.h / 2));
    for (let i = 0; i < bloomMips.length; i++) {
      bloomMips[i].setSize(Math.max(2, sz.w >> (i + 1)), Math.max(2, sz.h >> (i + 1)));
    }
    cloudTarget.setSize(bw, bh);
  }
  window.addEventListener('resize', onResize);

  let rafId = null;
  let lastTime = performance.now();
  let fpsSmoothed = 60;

  let qualityMode = 'high'; // 'high' | 'medium' | 'low'
  let enableClouds = true;
  let enableMotionBlur = true;
  let skipWorldRender = false;
  let shadowFrameCounter = 0;
  let lowFpsTimer = 0;

  function setWorldRenderSkipped(skip) {
    skipWorldRender = Boolean(skip);
  }

  function setQuality(mode) {
    qualityMode = mode;
    if (mode === 'high') {
      dpr = Math.min(window.devicePixelRatio, 1.5);
      enableClouds = true;
      enableMotionBlur = true;
      compositeMat.uniforms.uSsaoStrength.value = 0.42;
      renderer.shadowMap.enabled = true;
      camera.far = 1450;
    } else if (mode === 'medium') {
      dpr = Math.min(window.devicePixelRatio, 1.2);
      enableClouds = false;
      enableMotionBlur = true;
      compositeMat.uniforms.uSsaoStrength.value = 0.0;
      renderer.shadowMap.enabled = true;
      camera.far = 820;
    } else {
      dpr = 1.0;
      enableClouds = false;
      enableMotionBlur = false;
      compositeMat.uniforms.uSsaoStrength.value = 0.0;
      renderer.shadowMap.enabled = false;
      camera.far = 560;
    }
    camera.updateProjectionMatrix();
    if (renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = true;
    onResize();
    return qualityMode;
  }

  function triggerLightningFlash() {
    lightningFlash = 1.0;
  }

  function renderHDRWithBloom(timeSec, dt) {
    // Refresh shadow map at ~20 Hz (every 3rd frame) -> 66% less shadow GPU cost, visually identical!
    if (renderer.shadowMap.enabled) {
      shadowFrameCounter = (shadowFrameCounter + 1) % 3;
      if (shadowFrameCounter === 0) renderer.shadowMap.needsUpdate = true;
    }

    // Ultra-fast direct render on LOW mode (skips multi-pass HDR/Bloom/FXAA for 60 FPS on entry hardware)
    if (qualityMode === 'low') {
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      return;
    }

    // 1. Render 3D scene into HalfFloat HDR target (with depthTexture)
    renderer.setRenderTarget(hdrTarget);
    renderer.clear();
    renderer.render(scene, camera);

    // 2. Ray-march Volumetric Clouds at half resolution (disabled indoors or on Medium/Low!)
    if (enableClouds && !indoorRenderMode) {
      cloudMat.uniforms.uInvProjection.value.copy(camera.projectionMatrixInverse);
      cloudMat.uniforms.uCameraMatrixWorld.value.copy(camera.matrixWorld);
      cloudMat.uniforms.uCameraPos.value.copy(camera.position);
      cloudMat.uniforms.uTime.value = timeSec;
      fsQuad.material = cloudMat;
      renderer.setRenderTarget(cloudTarget);
      renderer.render(fsScene, fsCamera);
    } else {
      renderer.setRenderTarget(cloudTarget);
      renderer.setClearColor(0x000000, 1);
      renderer.clearColor();
    }

    // 3. Crisp 4-Level (High) / 3-Level (Medium) Pyramid Bloom — saves 4 shader passes/frame with crisp glow!
    const mipLevels = qualityMode === 'high' ? 4 : 3;
    let prevTex = hdrTarget.texture;
    let prevW = hdrTarget.width;
    let prevH = hdrTarget.height;
    fsQuad.material = bloomDownMat;
    for (let i = 0; i < mipLevels; i++) {
      bloomDownMat.uniforms.tDiffuse.value = prevTex;
      bloomDownMat.uniforms.uTexelStep.value.set(1 / prevW, 1 / prevH);
      bloomDownMat.uniforms.uFirst.value = i === 0 ? 1.0 : 0.0;
      renderer.setRenderTarget(bloomMips[i]);
      renderer.render(fsScene, fsCamera);
      prevTex = bloomMips[i].texture;
      prevW = bloomMips[i].width;
      prevH = bloomMips[i].height;
    }

    renderer.autoClear = false;
    fsQuad.material = bloomUpMat;
    for (let i = mipLevels - 1; i > 0; i--) {
      bloomUpMat.uniforms.tDiffuse.value = bloomMips[i].texture;
      bloomUpMat.uniforms.uTexelStep.value.set(1 / bloomMips[i].width, 1 / bloomMips[i].height);
      renderer.setRenderTarget(bloomMips[i - 1]);
      renderer.render(fsScene, fsCamera);
    }
    renderer.autoClear = true;

    // Smooth camera raindrop wetness
    currentRainWet += (targetRainWet - currentRainWet) * Math.min(1, dt * 1.6);
    compositeMat.uniforms.uWet.value = currentRainWet;

    // 5. Composite HDR + Motion Blur + SSAO + Clouds + Bloom + ACES Filmic + Color Grading -> LDR target
    currentViewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    if (!hasPrevFrame) {
      prevViewProj.copy(currentViewProj);
      hasPrevFrame = true;
    }
    compositeMat.uniforms.uInvProjection.value.copy(camera.projectionMatrixInverse);
    compositeMat.uniforms.uCameraMatrixWorld.value.copy(camera.matrixWorld);
    compositeMat.uniforms.uPrevViewProj.value.copy(prevViewProj);
    compositeMat.uniforms.uMotionScale.value = enableMotionBlur ? (0.08 + vehicleSpeedNorm * 0.65) : 0.0;
    compositeMat.uniforms.uTime.value = timeSec;

    fsQuad.material = compositeMat;
    renderer.setRenderTarget(ldrTarget);
    renderer.render(fsScene, fsCamera);

    // 6. FXAA Anti-Aliasing -> Screen
    fsQuad.material = fxaaMat;
    renderer.setRenderTarget(null);
    renderer.render(fsScene, fsCamera);

    prevViewProj.copy(currentViewProj);
  }

  let activeFrameFn = null;
  let paused = false;

  function start(onTick) {
    lastTime = performance.now();

    function frame(now) {
      if (paused) { rafId = null; return; }
      rafId = requestAnimationFrame(frame);
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const instantFps = rawDt > 0 ? 1 / rawDt : 60;
      fpsSmoothed = fpsSmoothed * 0.92 + Math.min(instantFps, 144) * 0.08;

      const timeSec = now / 1000;
      try {
        onTick(dt, timeSec, Math.round(fpsSmoothed));
      } catch (err) {
        console.error('[NetTraceHero] Tick error recovered:', err);
      }

      // Keep sky dome centered on camera & render main NYC world only when not covered by full-screen lab/OS
      if (!skipWorldRender) {
        skyMesh.position.copy(camera.position);
        renderHDRWithBloom(timeSec, dt);

        // Gentle Auto-FPS Governor: only steps down DPR slightly if FPS stays < 34 for 3.5s
        if (fpsSmoothed < 34 && dpr > 0.9) {
          lowFpsTimer += dt;
          if (lowFpsTimer >= 3.5) {
            lowFpsTimer = 0;
            dpr = Math.max(0.85, Math.round((dpr - 0.15) * 100) / 100);
            onResize();
          }
        } else {
          lowFpsTimer = Math.max(0, lowFpsTimer - dt * 0.5);
        }
      }
    }

    activeFrameFn = frame;
    paused = false;
    rafId = requestAnimationFrame(frame);
  }

  function pause() {
    paused = true;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function resume() {
    if (!paused) return;
    paused = false;
    lastTime = performance.now();
    fpsSmoothed = 60;
    onResize();
    if (activeFrameFn && rafId === null) {
      rafId = requestAnimationFrame(activeFrameFn);
    }
  }

  function stop() {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    window.removeEventListener('resize', onResize);
    hdrDepthTex.dispose();
    hdrTarget.dispose();
    ldrTarget.dispose();
    cloudTarget.dispose();
    for (let i = 0; i < bloomMips.length; i++) bloomMips[i].dispose();
    fsGeo.dispose();
    cloudMat.dispose();
    bloomDownMat.dispose();
    bloomUpMat.dispose();
    compositeMat.dispose();
    fxaaMat.dispose();
    skyMesh.geometry.dispose();
    skyMat.dispose();
    for (const k in envCache) {
      envCache[k].dispose();
    }
    pmremGenerator.dispose();
  }

  function setMotionSpeed(speedMetersPerSec) {
    vehicleSpeedNorm = Math.min(1.0, Math.abs(speedMetersPerSec) / 28.0);
  }

  function setRainLensWetness(wet) {
    targetRainWet = indoorRenderMode ? 0.0 : Math.max(0, Math.min(0.26, wet));
  }

  function setIndoorMode(indoor) {
    indoorRenderMode = Boolean(indoor);
    skyMesh.visible = !indoorRenderMode;
    if (indoorRenderMode) {
      targetRainWet = 0.0;
      currentRainWet = 0.0;
      compositeMat.uniforms.uWet.value = 0.0;
    }
  }

  return {
    scene,
    camera,
    renderer,
    domElement: renderer.domElement,
    updateClockVisuals,
    setWeatherAtmosphere,
    setRainLensWetness,
    setIndoorMode,
    cycleTimeOfDay,
    getTimeOfDay,
    setQuality,
    getQuality: () => qualityMode,
    setWorldRenderSkipped,
    triggerLightningFlash,
    setMotionSpeed,
    updateShadowFocus,
    start,
    pause,
    resume,
    isPaused: () => paused,
    stop,
  };
}
