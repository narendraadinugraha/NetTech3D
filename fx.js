import * as THREE from 'three';

/**
 * fx.js — Lightweight pooled particle bursts, signal waves, and animated node beacons (60 FPS friendly).
 */
export function createFX(scene) {
  const MAX_PARTICLES = 90;
  const particles = [];
  const particleGeo = new THREE.BoxGeometry(0.24, 0.24, 0.24);

  const fxGroup = new THREE.Group();
  scene.add(fxGroup);

  // --- 3D Floating GPS Waypoint Arrow (above player/van outdoors) ---
  const gpsGroup = new THREE.Group();
  const gpsMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const gpsCone = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.95, 4), gpsMat);
  gpsCone.rotation.x = Math.PI / 2;
  gpsCone.position.z = 0.45;
  const gpsShaft = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.55), gpsMat);
  gpsShaft.position.z = -0.2;
  gpsGroup.add(gpsCone, gpsShaft);
  gpsGroup.visible = false;
  fxGroup.add(gpsGroup);

  // --- Web Audio API Procedural Sound Engine (Zero external audio files) ---
  let audioCtx = null;
  let audioMuted = false;
  let engineOsc = null;
  let engineSubOsc = null;
  let engineHarmOsc = null;
  let engineRoadGain = null;
  let engineFilter = null;
  let engineGain = null;

  function ensureAudio() {
    if (audioMuted) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      audioCtx = new AC();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', vol = 0.08, freqEnd = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSfx(name) {
    if (audioMuted) return;
    if (name === 'jump') {
      playTone(210, 0.14, 'triangle', 0.07, 420);
    } else if (name === 'door') {
      playTone(340, 0.12, 'sine', 0.06, 520);
    } else if (name === 'click') {
      playTone(620, 0.055, 'triangle', 0.05, 760);
    } else if (name === 'error') {
      playTone(175, 0.22, 'sawtooth', 0.06, 120);
    } else if (name === 'success') {
      playTone(523.25, 0.14, 'triangle', 0.08);
      setTimeout(() => playTone(659.25, 0.14, 'triangle', 0.08), 110);
      setTimeout(() => playTone(783.99, 0.24, 'triangle', 0.09), 220);
    } else if (name === 'horn') {
      // Realistic Dual-Tone NYC Service Van Horn (F4 + A4 + warm lowpass brass resonance)
      const ctx = ensureAudio();
      if (!ctx) return;
      const now = ctx.currentTime;
      const hornFilter = ctx.createBiquadFilter();
      hornFilter.type = 'bandpass';
      hornFilter.frequency.setValueAtTime(1050, now);
      hornFilter.Q.value = 0.7;
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(0.0001, now);
      hGain.gain.linearRampToValueAtTime(0.24, now + 0.02);
      hGain.gain.setValueAtTime(0.22, now + 0.24);
      hGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      hornFilter.connect(hGain);
      hGain.connect(ctx.destination);
      for (const freq of [349.23, 440.0, 698.46]) {
        const o = ctx.createOscillator();
        o.type = freq > 500 ? 'triangle' : 'sawtooth';
        o.frequency.setValueAtTime(freq, now);
        o.connect(hornFilter);
        o.start(now);
        o.stop(now + 0.36);
      }
    }
  }

  // --- 5-Track Rotating No-Copyright Backsound Radio (Web Audio API, 0 external files) ---
  const RADIO_TRACKS = [
    {
      name: 'Midtown Lo-Fi Chill',
      bpm: 78,
      type: 'triangle',
      chords: [
        [261.63, 329.63, 392.0, 493.88], // Cmaj7
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [196.0, 246.94, 293.66, 392.0],  // G6
      ],
      melody: [523.25, 0, 659.25, 587.33, 493.88, 0, 440.0, 392.0],
    },
    {
      name: 'Hudson Sunset Synth',
      bpm: 96,
      type: 'sine',
      chords: [
        [220.0, 261.63, 329.63], // Am
        [174.61, 220.0, 261.63], // F
        [261.63, 329.63, 392.0], // C
        [196.0, 246.94, 293.66], // G
      ],
      melody: [440.0, 523.25, 659.25, 523.25, 587.33, 659.25, 783.99, 659.25],
    },
    {
      name: 'Brooklyn Night Jazz',
      bpm: 84,
      type: 'triangle',
      chords: [
        [146.83, 220.0, 261.63, 329.63], // Dm9
        [196.0, 246.94, 349.23, 440.0],  // G13
        [130.81, 196.0, 246.94, 329.63], // Cmaj7
        [164.81, 246.94, 293.66, 392.0], // Em7
      ],
      melody: [329.63, 0, 392.0, 440.0, 0, 493.88, 440.0, 349.23],
    },
    {
      name: 'Fiber Grid Ambient',
      bpm: 72,
      type: 'sine',
      chords: [
        [196.0, 293.66, 392.0, 493.88],  // Gmaj7
        [164.81, 246.94, 329.63, 392.0], // Em7
        [130.81, 196.0, 261.63, 329.63], // Cmaj7
        [146.83, 220.0, 293.66, 369.99], // D6
      ],
      melody: [587.33, 0, 493.88, 0, 659.25, 587.33, 0, 392.0],
    },
    {
      name: 'Central Park Morning',
      bpm: 102,
      type: 'triangle',
      chords: [
        [293.66, 369.99, 440.0], // D
        [246.94, 293.66, 369.99],// Bm
        [196.0, 246.94, 293.66], // G
        [220.0, 277.18, 329.63], // A
      ],
      melody: [587.33, 659.25, 739.99, 0, 880.0, 739.99, 659.25, 587.33],
    },
  ];

  let radioEnabled = false;
  let trackIndex = 0;
  let trackElapsed = 0;
  let stepTimer = 0;
  let stepCount = 0;
  const TRACK_DURATION = 68; // Automatically switches to next track every 68 seconds

  function playMusicNote(freq, dur, type, vol) {
    const ctx = ensureAudio();
    if (!ctx || freq <= 0) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);
    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function startRadio() {
    radioEnabled = true;
    ensureAudio();
    return RADIO_TRACKS[trackIndex].name;
  }

  function nextTrack() {
    trackIndex = (trackIndex + 1) % RADIO_TRACKS.length;
    trackElapsed = 0;
    stepCount = 0;
    stepTimer = 0;
    return RADIO_TRACKS[trackIndex].name;
  }

  function getCurrentTrackName() {
    return RADIO_TRACKS[trackIndex].name;
  }

  function updateMusic(dt) {
    if (!radioEnabled || audioMuted) return null;
    const track = RADIO_TRACKS[trackIndex];
    trackElapsed += dt;
    let switchedName = null;
    if (trackElapsed >= TRACK_DURATION) {
      switchedName = nextTrack();
    }

    const activeTrack = RADIO_TRACKS[trackIndex];
    const stepLen = 60 / activeTrack.bpm / 2; // 8th-note step
    stepTimer += dt;
    if (stepTimer >= stepLen) {
      stepTimer -= stepLen;
      const chordIdx = Math.floor(stepCount / 8) % activeTrack.chords.length;
      const chord = activeTrack.chords[chordIdx];

      // Play warm mellow chord pad on downbeat of each bar
      if (stepCount % 8 === 0) {
        for (let i = 0; i < chord.length; i++) {
          playMusicNote(chord[i], stepLen * 7.2, activeTrack.type, 0.014);
        }
        // Soft sub bass note
        playMusicNote(chord[0] * 0.5, stepLen * 3.8, 'sine', 0.026);
      } else if (stepCount % 4 === 0) {
        playMusicNote(chord[0] * 0.5, stepLen * 2.5, 'sine', 0.018);
      }

      // Play gentle melody note
      const melNote = activeTrack.melody[stepCount % activeTrack.melody.length];
      if (melNote > 0) {
        playMusicNote(melNote, stepLen * 1.9, 'sine', 0.016);
      }
      stepCount++;
    }
    return switchedName;
  }

  function updateEngineAudio(isDriving, speedAbs) {
    if (audioMuted || !isDriving) {
      if (engineGain && audioCtx) {
        engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
      }
      if (engineRoadGain && audioCtx) {
        engineRoadGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
      }
      return;
    }
    const ctx = ensureAudio();
    if (!ctx) return;
    if (!engineOsc) {
      // Smooth modern van engine: warm fundamental (sine) + mid body (triangle) + harmonic (sine) + soft road-air noise
      engineOsc = ctx.createOscillator();
      engineSubOsc = ctx.createOscillator();
      engineHarmOsc = ctx.createOscillator();
      engineFilter = ctx.createBiquadFilter();
      engineGain = ctx.createGain();
      engineRoadGain = ctx.createGain();

      engineOsc.type = 'triangle';
      engineOsc.frequency.value = 72;
      engineSubOsc.type = 'sine';
      engineSubOsc.frequency.value = 48;
      engineHarmOsc.type = 'sine';
      engineHarmOsc.frequency.value = 144;

      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      engineFilter.Q.value = 0.45; // Gentle, non-resonant (eliminates buzzing/farting!)

      const subG = ctx.createGain(); subG.gain.value = 0.55;
      const midG = ctx.createGain(); midG.gain.value = 0.32;
      const harmG = ctx.createGain(); harmG.gain.value = 0.14;

      engineSubOsc.connect(subG); subG.connect(engineFilter);
      engineOsc.connect(midG); midG.connect(engineFilter);
      engineHarmOsc.connect(harmG); harmG.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineGain.gain.value = 0.0001;

      // Soft rolling tire/wind noise buffer for genuine vehicle speed sensation
      const nLen = ctx.sampleRate * 2;
      const nBuf = ctx.createBuffer(1, nLen, ctx.sampleRate);
      const nData = nBuf.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < nLen; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.04 * white) / 1.04; // Smooth brown/pink roll-off
        nData[i] = lastOut * 2.4;
      }
      const nSrc = ctx.createBufferSource();
      nSrc.buffer = nBuf;
      nSrc.loop = true;
      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'lowpass';
      nFilter.frequency.value = 420;
      engineRoadGain.gain.value = 0.0001;
      nSrc.connect(nFilter);
      nFilter.connect(engineRoadGain);
      engineRoadGain.connect(ctx.destination);

      engineOsc.start();
      engineSubOsc.start();
      engineHarmOsc.start();
      nSrc.start();
    }
    const norm = Math.min(1, speedAbs / 30);
    // Smooth continuous RPM pitch curve (no abrupt % 1 drop or clipping at top speed!)
    const rpmCurve = Math.pow(norm, 0.85);
    const baseFreq = 64 + rpmCurve * 92;
    const targetFilter = 220 + rpmCurve * 440;
    const targetVol = 0.06 + rpmCurve * 0.075;
    const roadVol = 0.008 + norm * norm * 0.085;
    engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.75, ctx.currentTime, 0.08);
    engineOsc.frequency.setTargetAtTime(baseFreq, ctx.currentTime, 0.08);
    engineHarmOsc.frequency.setTargetAtTime(baseFreq * 2.0, ctx.currentTime, 0.08);
    engineFilter.frequency.setTargetAtTime(targetFilter, ctx.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.09);
    if (engineRoadGain) engineRoadGain.gain.setTargetAtTime(roadVol, ctx.currentTime, 0.1);
  }

  function toggleMute() {
    audioMuted = !audioMuted;
    if (audioMuted && engineGain && audioCtx) {
      engineGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.04);
    }
    if (audioMuted && engineRoadGain && audioCtx) {
      engineRoadGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.04);
    }
    return audioMuted;
  }

  function updateGpsArrow(originPos, targetPos, isDriving, time) {
    if (!targetPos || !gpuOutdoorGroup.visible) {
      gpsGroup.visible = false;
      return;
    }
    const dx = targetPos.x - originPos.x;
    const dz = targetPos.z - originPos.z;
    if (dx * dx + dz * dz < 16) {
      gpsGroup.visible = false;
      return;
    }
    gpsGroup.visible = true;
    const yOff = (isDriving ? 3.25 : 2.65) + Math.sin(time * 5.0) * 0.14;
    gpsGroup.position.set(originPos.x, originPos.y + yOff, originPos.z);
    gpsGroup.rotation.y = Math.atan2(dx, dz);
  }

  // --- GPU Particles (Level 5): 100% Vertex/Fragment Shader driven (zero JS position loop) ---
  const gpuOutdoorGroup = new THREE.Group();
  fxGroup.add(gpuOutdoorGroup);

  const sharedFogUniforms = {
    uTime: { value: 0 },
    uFogColor: { value: new THREE.Color(0x9bd0f5) },
    uFogNear: { value: 140 },
    uFogFar: { value: 460 },
  };

  // 2) GPU Rain Streaks (900 particles wrapped around player/camera — 100% GPU shader, zero JS loop)
  const RAIN_COUNT = 900;
  const rainPos = new Float32Array(RAIN_COUNT * 3);
  const rainSeed = new Float32Array(RAIN_COUNT * 2);
  for (let i = 0; i < RAIN_COUNT; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 72;
    rainPos[i * 3 + 1] = Math.random() * 34;
    rainPos[i * 3 + 2] = (Math.random() - 0.5) * 72;
    rainSeed[i * 2] = Math.random();
    rainSeed[i * 2 + 1] = Math.random();
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  rainGeo.setAttribute('aSeed', new THREE.BufferAttribute(rainSeed, 2));

  const rainMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedFogUniforms.uTime,
      uFogColor: sharedFogUniforms.uFogColor,
      uFogNear: sharedFogUniforms.uFogNear,
      uFogFar: sharedFogUniforms.uFogFar,
      uRainCenter: { value: new THREE.Vector3() },
      uIntensity: { value: 0.0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute vec2 aSeed;
      uniform float uTime;
      uniform vec3 uRainCenter;
      uniform float uIntensity;
      varying float vAlpha;
      varying float vFogDist;

      void main() {
        float fallSpeed = 24.0 + aSeed.x * 12.0;
        vec3 local = position;
        local.y = mod(position.y - uTime * fallSpeed, 34.0);
        local.x = mod(position.x - uTime * (2.5 + uIntensity * 3.5) + 36.0, 72.0) - 36.0;
        vec3 worldPos = vec3(uRainCenter.x + local.x, local.y, uRainCenter.z + local.z);

        vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
        gl_Position = projectionMatrix * mvPos;
        vFogDist = -mvPos.z;

        gl_PointSize = clamp((7.0 + aSeed.y * 5.0) * (65.0 / max(-mvPos.z, 1.0)), 2.0, 14.0) * step(0.05, uIntensity);
        vAlpha = uIntensity * smoothstep(0.0, 3.0, local.y) * smoothstep(34.0, 26.0, local.y) * 0.55;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      varying float vAlpha;
      varying float vFogDist;

      void main() {
        if (vAlpha <= 0.01) discard;
        // Vertical rain streak shape inside point quad
        vec2 uv = gl_PointCoord - vec2(0.5);
        float streak = smoothstep(0.16, 0.02, abs(uv.x)) * smoothstep(0.5, 0.1, abs(uv.y));
        if (streak < 0.02) discard;
        float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);
        vec3 col = mix(vec3(0.78, 0.88, 1.0), uFogColor, fogFactor);
        gl_FragColor = vec4(col, vAlpha * streak * (1.0 - fogFactor * 0.85));
      }
    `,
  });

  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.frustumCulled = false;
  rainPoints.visible = false;
  gpuOutdoorGroup.add(rainPoints);

  function setRain(intensity, centerPos) {
    rainMat.uniforms.uIntensity.value = intensity;
    rainPoints.visible = intensity > 0.01;
    if (centerPos) rainMat.uniforms.uRainCenter.value.copy(centerPos);
  }

  // 1) Faulted Network Node GPU Electric Sparks & Smoke (Single draw call each, 100% GPU animated)
  const MAX_NODES = 10;
  const faultMask = new Float32Array(MAX_NODES);
  const SPARKS_PER_NODE = 28;
  const SMOKE_PER_NODE = 18;
  let gpuNodesInitialized = false;

  let sparkPoints = null;
  let smokePoints = null;
  let sparkMat = null;
  let smokeMat = null;

  function initNodeGpuParticles(nodes) {
    if (gpuNodesInitialized || !nodes || nodes.length === 0) return;
    gpuNodesInitialized = true;
    const nodeCount = Math.min(nodes.length, MAX_NODES);

    // --- Electric Sparks ---
    const totalSparks = nodeCount * SPARKS_PER_NODE;
    const sPos = new Float32Array(totalSparks * 3);
    const sBirth = new Float32Array(totalSparks);
    const sSeed = new Float32Array(totalSparks * 3);
    const sNodeIdx = new Float32Array(totalSparks);

    for (let n = 0; n < nodeCount; n++) {
      const node = nodes[n];
      const baseY = node.type === 'tower' ? 2.1 : 1.7;
      for (let k = 0; k < SPARKS_PER_NODE; k++) {
        const idx = n * SPARKS_PER_NODE + k;
        sPos[idx * 3] = node.position.x;
        sPos[idx * 3 + 1] = baseY;
        sPos[idx * 3 + 2] = node.position.z;
        sBirth[idx] = Math.random() * 1.1;
        sSeed[idx * 3] = Math.random();
        sSeed[idx * 3 + 1] = Math.random();
        sSeed[idx * 3 + 2] = Math.random();
        sNodeIdx[idx] = n;
      }
    }

    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sparkGeo.setAttribute('aBirthTime', new THREE.BufferAttribute(sBirth, 1));
    sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 3));
    sparkGeo.setAttribute('aNodeIdx', new THREE.BufferAttribute(sNodeIdx, 1));

    sparkMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedFogUniforms.uTime,
        uFogColor: sharedFogUniforms.uFogColor,
        uFogNear: sharedFogUniforms.uFogNear,
        uFogFar: sharedFogUniforms.uFogFar,
        uFaultMask: { value: faultMask },
        uLife: { value: 1.1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aBirthTime;
        attribute vec3 aSeed;
        attribute float aNodeIdx;
        uniform float uTime;
        uniform float uLife;
        uniform float uFaultMask[${MAX_NODES}];
        varying float vAlpha;
        varying float vFogDist;
        varying float vColorMix;

        void main() {
          int nIdx = int(aNodeIdx + 0.5);
          float active = uFaultMask[nIdx];
          float age = mod(uTime + aBirthTime, uLife);
          float t = age / uLife;

          float theta = aSeed.x * 6.28318;
          float spd = 2.0 + aSeed.y * 3.4;
          vec3 vel = vec3(cos(theta) * spd, 2.2 + aSeed.z * 3.6, sin(theta) * spd);

          // Ballistic arc with gravity computed on GPU
          vec3 pos = position + vel * age + vec3(0.0, -4.9 * age * age, 0.0);
          pos.y = max(0.15, pos.y);

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          vFogDist = -mvPos.z;
          vColorMix = aSeed.y;

          gl_PointSize = clamp((10.0 * (1.0 - t * 0.6)) * (120.0 / max(-mvPos.z, 1.0)), 1.5, 22.0) * active;
          vAlpha = active * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.25, t);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying float vAlpha;
        varying float vFogDist;
        varying float vColorMix;

        void main() {
          if (vAlpha <= 0.01) discard;
          // Velocity-stretched electric spark streak shape (sharper, glowing HDR core for Pyramid Bloom!)
          vec2 p = gl_PointCoord - vec2(0.5);
          float streak = length(vec2(p.x * 2.4, p.y * 0.95));
          if (streak > 0.5) discard;
          float core = smoothstep(0.5, 0.02, streak);
          float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);

          vec3 sparkCol = mix(vec3(1.1, 4.4, 7.2), vec3(6.8, 3.6, 0.85), vColorMix) * (0.65 + core * 0.85);
          vec3 col = mix(sparkCol, uFogColor, fogFactor);
          gl_FragColor = vec4(col, vAlpha * core * (1.0 - fogFactor));
        }
      `,
    });

    sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    gpuOutdoorGroup.add(sparkPoints);

    // --- Fault Smoke Plumes ---
    const totalSmoke = nodeCount * SMOKE_PER_NODE;
    const mPos = new Float32Array(totalSmoke * 3);
    const mBirth = new Float32Array(totalSmoke);
    const mSeed = new Float32Array(totalSmoke * 3);
    const mNodeIdx = new Float32Array(totalSmoke);

    for (let n = 0; n < nodeCount; n++) {
      const node = nodes[n];
      const baseY = node.type === 'tower' ? 2.4 : 2.1;
      for (let k = 0; k < SMOKE_PER_NODE; k++) {
        const idx = n * SMOKE_PER_NODE + k;
        mPos[idx * 3] = node.position.x + (Math.random() - 0.5) * 0.6;
        mPos[idx * 3 + 1] = baseY;
        mPos[idx * 3 + 2] = node.position.z + (Math.random() - 0.5) * 0.6;
        mBirth[idx] = Math.random() * 3.4;
        mSeed[idx * 3] = Math.random();
        mSeed[idx * 3 + 1] = Math.random();
        mSeed[idx * 3 + 2] = Math.random();
        mNodeIdx[idx] = n;
      }
    }

    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    smokeGeo.setAttribute('aBirthTime', new THREE.BufferAttribute(mBirth, 1));
    smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 3));
    smokeGeo.setAttribute('aNodeIdx', new THREE.BufferAttribute(mNodeIdx, 1));

    smokeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: sharedFogUniforms.uTime,
        uFogColor: sharedFogUniforms.uFogColor,
        uFogNear: sharedFogUniforms.uFogNear,
        uFogFar: sharedFogUniforms.uFogFar,
        uFaultMask: { value: faultMask },
        uLife: { value: 3.4 },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
        attribute float aBirthTime;
        attribute vec3 aSeed;
        attribute float aNodeIdx;
        uniform float uTime;
        uniform float uLife;
        uniform float uFaultMask[${MAX_NODES}];
        varying float vAlpha;
        varying float vFogDist;

        void main() {
          int nIdx = int(aNodeIdx + 0.5);
          float active = uFaultMask[nIdx];
          float age = mod(uTime + aBirthTime, uLife);
          float t = age / uLife;

          float swirl = aSeed.x * 6.28318 + age * 1.2;
          vec3 pos = position;
          pos.y += age * (1.8 + aSeed.z * 0.9);
          pos.x += cos(swirl) * t * 1.1 + t * 0.8;
          pos.z += sin(swirl) * t * 1.1;

          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          gl_Position = projectionMatrix * mvPos;
          vFogDist = -mvPos.z;

          float size = mix(16.0, 56.0, t) * active;
          gl_PointSize = clamp(size * (130.0 / max(-mvPos.z, 1.0)), 1.5, 92.0) * active;
          vAlpha = active * smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.3, t) * 0.42;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;
        varying float vAlpha;
        varying float vFogDist;

        void main() {
          if (vAlpha <= 0.01) discard;
          vec2 q = gl_PointCoord - vec2(0.5);
          float d = length(q);
          if (d > 0.5) discard;
          // Billowing self-shadowed smoke puff (sun-lit top rim, shadowed underside!)
          float puffNoise = 0.5 + 0.5 * sin(q.x * 16.0 + q.y * 11.0) * cos(q.y * 14.0 - q.x * 9.0);
          float soft = smoothstep(0.5, 0.08, d + (puffNoise - 0.5) * 0.14);
          float shade = smoothstep(0.35, -0.35, q.y) * 0.55 + 0.45;
          float fogFactor = smoothstep(uFogNear, uFogFar, vFogDist);
          vec3 smokeLit = mix(vec3(0.14, 0.16, 0.20), vec3(0.42, 0.44, 0.48), shade);
          vec3 col = mix(smokeLit, uFogColor, fogFactor);
          gl_FragColor = vec4(col, vAlpha * soft * (1.0 - fogFactor * 0.9));
        }
      `,
    });

    smokePoints = new THREE.Points(smokeGeo, smokeMat);
    smokePoints.frustumCulled = false;
    gpuOutdoorGroup.add(smokePoints);
  }

  for (let i = 0; i < MAX_PARTICLES; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1,
    });
    const mesh = new THREE.Mesh(particleGeo, mat);
    mesh.visible = false;
    fxGroup.add(mesh);
    particles.push({
      mesh,
      mat,
      active: false,
      life: 0,
      maxLife: 1,
      vx: 0,
      vy: 0,
      vz: 0,
      gravity: 9.8,
      scaleStart: 1,
      scaleEnd: 0.1,
    });
  }

  // Expanding ground rings for completed repairs
  const waves = [];
  const waveGeo = new THREE.RingGeometry(1.2, 1.55, 28);
  for (let i = 0; i < 6; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x2ecc71,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(waveGeo, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    fxGroup.add(mesh);
    waves.push({ mesh, mat, active: false, life: 0, maxLife: 0.9 });
  }

  let cursor = 0;
  function spawnParticle(x, y, z, vx, vy, vz, color, maxLife, gravity, scaleStart, scaleEnd) {
    const p = particles[cursor];
    cursor = (cursor + 1) % MAX_PARTICLES;

    p.active = true;
    p.life = 0;
    p.maxLife = maxLife;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.gravity = gravity;
    p.scaleStart = scaleStart;
    p.scaleEnd = scaleEnd;

    p.mat.color.setHex(color);
    p.mat.opacity = 1;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(scaleStart);
    p.mesh.visible = true;
  }

  function emitJumpDust(pos) {
    playSfx('jump');
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 1.4 + Math.random() * 1.2;
      spawnParticle(
        pos.x + Math.cos(a) * 0.25,
        0.18,
        pos.z + Math.sin(a) * 0.25,
        Math.cos(a) * spd,
        1.1 + Math.random() * 0.7,
        Math.sin(a) * spd,
        0xd9d2c5,
        0.45,
        3.5,
        0.9,
        0.15
      );
    }
  }

  function emitVehicleDust(pos, yaw) {
    const backX = pos.x - Math.sin(yaw) * 2.1;
    const backZ = pos.z - Math.cos(yaw) * 2.1;
    const side = (Math.random() - 0.5) * 1.2;
    const perpX = Math.cos(yaw) * side;
    const perpZ = -Math.sin(yaw) * side;
    spawnParticle(
      backX + perpX,
      0.25,
      backZ + perpZ,
      (Math.random() - 0.5) * 0.8,
      0.8 + Math.random() * 0.7,
      (Math.random() - 0.5) * 0.8,
      0xc7c0b4,
      0.42,
      1.2,
      1.0,
      1.8
    );
  }

  function emitRepairSpark(pos) {
    const colors = [0x00d2ff, 0x2ecc71, 0xffd32a];
    for (let i = 0; i < 2; i++) {
      const c = colors[Math.floor(Math.random() * colors.length)];
      spawnParticle(
        pos.x + (Math.random() - 0.5) * 1.4,
        1.5 + Math.random() * 1.2,
        pos.z + (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 3.0,
        2.5 + Math.random() * 2.5,
        (Math.random() - 0.5) * 3.0,
        c,
        0.45,
        7.5,
        0.75,
        0.1
      );
    }
  }

  function emitRepairComplete(pos) {
    playSfx('success');
    const colors = [0x2ecc71, 0x00f5d4, 0xffffff];
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 4.5;
      const c = colors[i % colors.length];
      spawnParticle(
        pos.x,
        1.8,
        pos.z,
        Math.cos(a) * spd,
        4.0 + Math.random() * 4.0,
        Math.sin(a) * spd,
        c,
        0.85,
        9.0,
        1.1,
        0.1
      );
    }

    // Trigger expanding signal wave
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      if (!w.active) {
        w.active = true;
        w.life = 0;
        w.mesh.position.set(pos.x, 0.22, pos.z);
        w.mesh.scale.setScalar(1);
        w.mat.opacity = 0.9;
        w.mesh.visible = true;
        break;
      }
    }
  }

  function updateNodeVisuals(nodes, time) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6.0);
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      if (n.status === 'fault') {
        const isRepairing = n.repairProgress > 0;
        n.lampMat.color.setHex(isRepairing ? 0xffd32a : (pulse > 0.5 ? 0xff4757 : 0xff7f50));
        n.lamp.rotation.y = time * 2.5;
        n.lamp.scale.setScalar(1 + pulse * 0.25);

        n.beam.visible = true;
        n.beamMat.color.setHex(isRepairing ? 0xffd32a : 0xff4757);
        n.beamMat.opacity = 0.14 + pulse * 0.18;

        n.ringMat.color.setHex(isRepairing ? 0xffd32a : 0xff4757);
        const s = 1 + pulse * 0.18;
        n.ring.scale.set(s, s, 1);
      } else {
        n.lampMat.color.setHex(0x2ecc71);
        n.lamp.rotation.y = time * 0.8;
        n.lamp.scale.setScalar(1);

        n.beam.visible = false;
        n.ringMat.color.setHex(0x2ecc71);
        n.ring.scale.set(1, 1, 1);
      }
    }
  }

  function setIndoors(indoors) {
    gpuOutdoorGroup.visible = !indoors;
  }

  function update(dt, time, nodes) {
    // Update GPU Particle uniforms only (no per-particle JS loop!)
    sharedFogUniforms.uTime.value = time;
    if (scene.fog) {
      sharedFogUniforms.uFogColor.value.copy(scene.fog.color);
      sharedFogUniforms.uFogNear.value = scene.fog.near;
      sharedFogUniforms.uFogFar.value = scene.fog.far;
    }

    if (nodes) {
      if (!gpuNodesInitialized) initNodeGpuParticles(nodes);
      for (let i = 0; i < nodes.length && i < MAX_NODES; i++) {
        faultMask[i] = nodes[i].status === 'fault' ? 1.0 : 0.0;
      }
    }

    // Update particles
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = particles[i];
      if (!p.active) continue;

      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }

      const t = p.life / p.maxLife;
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.08, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += dt * 4;
      p.mesh.rotation.y += dt * 3;

      const s = p.scaleStart + (p.scaleEnd - p.scaleStart) * t;
      p.mesh.scale.setScalar(s);
      p.mat.opacity = 1 - t;
    }

    // Update expanding signal waves
    for (let i = 0; i < waves.length; i++) {
      const w = waves[i];
      if (!w.active) continue;
      w.life += dt;
      if (w.life >= w.maxLife) {
        w.active = false;
        w.mesh.visible = false;
        continue;
      }
      const t = w.life / w.maxLife;
      const scale = 1 + t * 9.5;
      w.mesh.scale.set(scale, scale, 1);
      w.mat.opacity = (1 - t) * 0.85;
    }

    if (nodes) {
      updateNodeVisuals(nodes, time);
    }
  }

  let lastNpcHornAt = 0;
  function playNpcHorn(dist = 18, angry = false) {
    if (muted || dist > 62) return;
    const nowMs = performance.now();
    const minGap = angry ? 1050 : 1900;
    if (nowMs - lastNpcHornAt < minGap) return;
    lastNpcHornAt = nowMs;
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const atten = Math.max(0.03, Math.min(0.18, (1 - dist / 62) * 0.19));
    const basePitch = 0.86 + Math.random() * 0.34;
    const blasts = angry ? [0, 0.22] : [0];

    for (const offset of blasts) {
      const dur = angry ? 0.16 : 0.24;
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(980 * basePitch, now + offset);
      filt.Q.value = 0.85;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(atten, now + offset + 0.018);
      g.gain.setValueAtTime(atten * 0.9, now + offset + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);
      filt.connect(g);
      g.connect(ctx.destination);
      for (const f of [370 * basePitch, 466.16 * basePitch]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, now + offset);
        o.connect(filt);
        o.start(now + offset);
        o.stop(now + offset + dur + 0.02);
      }
    }
  }

  return {
    emitJumpDust,
    emitVehicleDust,
    emitRepairSpark,
    emitRepairComplete,
    playSfx,
    playNpcHorn,
    startRadio,
    nextTrack,
    getCurrentTrackName,
    updateMusic,
    updateEngineAudio,
    toggleMute,
    updateGpsArrow,
    setRain,
    setIndoors,
    update,
  };
}
