export const waterSurfaceShader = {
  uniforms: {
    uTime: { value: 0 },
    uDeep: { value: null },
    uShallow: { value: null },
    uBrightness: { value: 1 },
  },
  vertexShader: `
    uniform float uTime;
    varying vec2 vUv;
    varying float vWave;
    varying vec3 vWorldPosition;

    void main() {
      vUv = uv;
      vec3 p = position;
      float wave = sin(p.x * 1.35 + uTime * 0.72) * 0.055;
      wave += sin(p.y * 2.15 - uTime * 0.91) * 0.035;
      wave += sin((p.x + p.y) * 2.8 + uTime * 0.43) * 0.018;
      p.z += wave;
      vWave = wave;
      vec4 world = modelMatrix * vec4(p, 1.0);
      vWorldPosition = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform float uBrightness;
    varying vec2 vUv;
    varying float vWave;
    varying vec3 vWorldPosition;

    void main() {
      vec3 viewDir = normalize(cameraPosition - vWorldPosition);
      vec3 normal = normalize(vec3(vWave * 5.0, 1.0, vWave * 3.0));
      float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.4);
      float ripples = sin(vWorldPosition.x * 3.2 + uTime) * sin(vWorldPosition.z * 4.1 - uTime * 0.8);
      float glint = pow(max(0.0, ripples), 12.0);
      vec3 color = mix(uDeep, uShallow, fresnel * 0.72 + vWave * 2.0);
      color += vec3(0.32, 0.85, 0.78) * glint * 0.42;
      float alpha = 0.16 + fresnel * 0.3 + glint * 0.12;
      gl_FragColor = vec4(color * uBrightness, alpha);
    }
  `,
};

export const sandShader = {
  uniforms: {
    uTime: { value: 0 },
    uBrightness: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vWorldPosition;

    void main() {
      vUv = uv;
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorldPosition = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uBrightness;
    varying vec2 vUv;
    varying vec3 vWorldPosition;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float caustic(vec2 uv, float time) {
      vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
      vec2 i = p;
      float c = 1.0;
      float intensity = 0.0045;
      for (int n = 0; n < 4; n++) {
        float t = time * (1.0 - 3.5 / float(n + 1));
        i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
        c += 1.0 / length(vec2(p.x / (sin(i.x + t) / intensity), p.y / (cos(i.y + t) / intensity)));
      }
      c /= 4.0;
      c = 1.17 - pow(c, 1.4);
      return pow(abs(c), 7.0);
    }

    void main() {
      vec2 flow = vWorldPosition.xz * 0.16;
      flow.x += sin(uTime * 0.16) * 0.08;
      flow.y += cos(uTime * 0.13) * 0.06;
      float lights = clamp(caustic(flow, uTime * 0.52), 0.0, 1.8);
      float grain = hash(floor(vWorldPosition.xz * 95.0));
      float ripples = sin(vWorldPosition.x * 2.4 + sin(vWorldPosition.z * 1.7)) * 0.5 + 0.5;
      vec3 sand = mix(vec3(0.16, 0.25, 0.21), vec3(0.31, 0.39, 0.29), ripples * 0.32 + grain * 0.18);
      vec3 causticColor = vec3(0.34, 0.92, 0.72) * lights * 0.72;
      float distanceFade = smoothstep(8.0, 2.0, abs(vWorldPosition.x));
      vec3 color = sand + causticColor * (0.45 + distanceFade * 0.55);
      gl_FragColor = vec4(color * uBrightness, 1.0);
    }
  `,
};

export const fishShader = {
  uniforms: {
    uTime: { value: 0 },
    uColor: { value: null },
    uAccent: { value: null },
    uBrightness: { value: 1 },
  },
  vertexShader: `
    varying vec3 vLocal;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vLocal = position;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vViewPosition = -mvPosition.xyz;
      vNormal = normalize(normalMatrix * normal);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorldPosition = world.xyz;
      gl_Position = projectionMatrix * mvPosition;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uColor;
    uniform vec3 uAccent;
    uniform float uBrightness;
    varying vec3 vLocal;
    varying vec3 vNormal;
    varying vec3 vViewPosition;
    varying vec3 vWorldPosition;

    void main() {
      vec3 N = normalize(vNormal);
      vec3 V = normalize(vViewPosition);
      vec3 L = normalize(vec3(-0.35, 0.75, 0.55));
      float diffuse = max(0.0, dot(N, L));
      float fresnel = pow(1.0 - abs(dot(N, V)), 2.6);
      vec2 scaleUv = vec2(vLocal.x * 8.5, vLocal.y * 12.0);
      float row = floor(scaleUv.y);
      scaleUv.x += mod(row, 2.0) * 0.5;
      vec2 cell = fract(scaleUv) - 0.5;
      float d = length(cell * vec2(0.92, 1.28));
      float scaleFace = 1.0 - smoothstep(0.3, 0.53, d);
      float scaleRim = smoothstep(0.32, 0.43, d) * (1.0 - smoothstep(0.43, 0.55, d));
      float gradient = smoothstep(-0.9, 0.85, vLocal.x);
      vec3 base = mix(uAccent, uColor, gradient);
      vec3 iridescence = 0.5 + 0.5 * cos(6.28318 * (vec3(0.0, 0.33, 0.67) + fresnel * 1.25 + vLocal.x * 0.12 + uTime * 0.025));
      float specular = pow(max(0.0, dot(reflect(-L, N), V)), 38.0);
      float caustic = pow(max(0.0, sin(vWorldPosition.x * 2.1 + uTime * 0.7) * sin(vWorldPosition.y * 3.4 - uTime * 0.5)), 10.0);
      vec3 color = base * (0.42 + diffuse * 0.58);
      color *= 0.78 + scaleFace * 0.28;
      color += base * scaleRim * 0.32;
      color += iridescence * (0.07 + fresnel * 0.34);
      color += vec3(0.65, 0.95, 0.88) * specular * 0.55;
      color += vec3(0.18, 0.55, 0.42) * caustic * 0.28;
      gl_FragColor = vec4(color * uBrightness, 1.0);
    }
  `,
};

export const plantShader = {
  uniforms: {
    uTime: { value: 0 },
    uPhase: { value: 0 },
    uCurrent: { value: 0.45 },
    uBend: { value: 0 },
    uColorA: { value: null },
    uColorB: { value: null },
    uBrightness: { value: 1 },
  },
  vertexShader: `
    uniform float uTime;
    uniform float uPhase;
    uniform float uCurrent;
    uniform float uBend;
    attribute float aT;
    attribute float aSide;
    varying float vT;
    varying float vSide;
    varying vec3 vWorldPosition;

    void main() {
      vT = aT;
      vSide = aSide;
      vec3 p = position;
      float t = aT;
      float speed = 0.62 + uCurrent * 0.62;
      p.x += sin(uTime * speed + uPhase + t * 2.3) * (0.1 + uCurrent * 0.2) * t * t;
      p.z += cos(uTime * speed * 0.73 + uPhase + t * 1.8) * (0.12 + uCurrent * 0.14) * t * t;
      p.x += uBend * t * t;
      vec4 world = modelMatrix * vec4(p, 1.0);
      vWorldPosition = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform vec3 uColorA;
    uniform vec3 uColorB;
    uniform float uBrightness;
    varying float vT;
    varying float vSide;
    varying vec3 vWorldPosition;

    void main() {
      float vein = 1.0 - smoothstep(0.015, 0.09, abs(vSide));
      float edge = 1.0 - smoothstep(0.78, 1.0, abs(vSide));
      float shimmer = sin(vWorldPosition.y * 2.8 + uTime * 0.7 + vWorldPosition.x) * 0.5 + 0.5;
      vec3 color = mix(uColorA, uColorB, pow(vT, 1.4));
      color += vec3(0.08, 0.2, 0.12) * vein * 0.55;
      color += vec3(0.04, 0.13, 0.1) * shimmer * 0.22;
      gl_FragColor = vec4(color * uBrightness, edge * 0.94);
    }
  `,
};

export const rayShader = {
  uniforms: {
    uTime: { value: 0 },
    uOpacity: { value: 0.12 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uOpacity;
    varying vec2 vUv;
    void main() {
      float side = pow(sin(vUv.x * 3.14159), 2.2);
      float fade = smoothstep(0.0, 0.28, vUv.y) * (1.0 - smoothstep(0.65, 1.0, vUv.y));
      float pulse = 0.72 + sin(uTime * 0.35 + vUv.x * 4.0) * 0.28;
      gl_FragColor = vec4(0.32, 0.86, 0.76, side * fade * pulse * uOpacity);
    }
  `,
};

export const backgroundShader = {
  uniforms: {
    uTime: { value: 0 },
    uBrightness: { value: 1 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uBrightness;
    varying vec2 vUv;
    void main() {
      vec2 p = vUv - 0.5;
      float glow = exp(-dot(p * vec2(1.1, 1.5), p * vec2(1.1, 1.5)) * 5.0);
      float top = smoothstep(0.15, 1.0, vUv.y);
      vec3 color = mix(vec3(0.008, 0.035, 0.043), vec3(0.025, 0.16, 0.17), glow);
      color += vec3(0.015, 0.07, 0.075) * top;
      float shimmer = sin(vUv.x * 18.0 + uTime * 0.08) * sin(vUv.y * 12.0 - uTime * 0.06);
      color += vec3(0.005, 0.018, 0.017) * shimmer;
      gl_FragColor = vec4(color * uBrightness, 1.0);
    }
  `,
};

export const postShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: null },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    varying vec2 vUv;

    float random(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 centered = vUv - 0.5;
      float aberration = dot(centered, centered) * 0.0035;
      vec3 color;
      color.r = texture2D(tDiffuse, vUv + centered * aberration).r;
      color.g = texture2D(tDiffuse, vUv).g;
      color.b = texture2D(tDiffuse, vUv - centered * aberration).b;
      float vignette = smoothstep(0.18, 0.72, length(centered * vec2(0.92, 1.08)));
      color *= 1.0 - vignette * 0.52;
      color += vec3(0.002, 0.012, 0.014);
      color += (random(vUv * uResolution + uTime) - 0.5) * 0.012;
      gl_FragColor = vec4(color, 1.0);
    }
  `,
};
