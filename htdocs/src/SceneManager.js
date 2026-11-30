import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/* Height-aware atmospheric fog for every built-in material.
   THREE.Fog's near/far uniforms are re-purposed: near = density × 1e4, far = fog base height. */
let fogPatched = false;
export function patchFog() {
  if (fogPatched) return; fogPatched = true;
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG\n varying float vFogDepth; varying vec3 vFogWorld;\n#endif`;
  C.fog_vertex = `#ifdef USE_FOG
    vFogDepth = - mvPosition.z;
    #ifdef USE_INSTANCING
      vFogWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
    #else
      vFogWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;
    #endif
  #endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
    uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogWorld;
    uniform float fogNear; uniform float fogFar;
  #endif`;
  C.fog_fragment = `#ifdef USE_FOG
    float kkD = fogNear * 0.0001;
    float kkH1 = max(vFogWorld.y - fogFar, 0.0), kkH2 = max(cameraPosition.y - fogFar, 0.0);
    float kkDen = kkD * 0.5 * (exp(-kkH1 * 0.0075) + exp(-kkH2 * 0.0075));
    float fogFactor = 1.0 - exp(-kkDen * vFogDepth);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp(fogFactor, 0.0, 1.0));
  #endif`;
}

export class HeightFog extends THREE.Fog {
  constructor(color, density = 3.2, base = 20) { super(color, density, base); this.isHeightFog = true; }
  get density() { return this.near; } set density(v) { this.near = v; }
  get base() { return this.far; } set base(v) { this.far = v; }
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uVignette: { value: 0.32 }, uSat: { value: 1.06 },
    uLift: { value: new THREE.Vector3(0.0, 0.0, 0.0) }, uGain: { value: new THREE.Vector3(1, 1, 1) }, uGrain: { value: 0.035 }, uFade: { value: 0 }, uFadeColor: { value: new THREE.Color(0xeef2f7) },
  },
  vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVignette, uSat, uGrain, uFade; uniform vec3 uLift, uGain, uFadeColor; varying vec2 vUv;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uGain + uLift * (1.0 - c.rgb);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSat);
      vec2 d = vUv - 0.5; col *= 1.0 - uVignette * dot(d, d) * 1.8;
      col += (hash(vUv * 1000.0 + uTime) - 0.5) * uGrain * (0.3 + l);
      col = mix(col, uFadeColor * 2.0, uFade);
      gl_FragColor = vec4(col, c.a);
    }`,
};

export class SceneManager {
  constructor(canvas, perf) {
    patchFog();
    this.canvas = canvas; this.perf = perf;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: perf.preset.msaaNative, powerPreference: "high-performance", stencil: false }));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.62;
    renderer.shadowMap.enabled = perf.preset.shadows > 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(perf.pixelRatio);

    this.scene = new THREE.Scene();
    this.scene.fog = new HeightFog(0xb9c7d6, 3.2, 20);
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.3, 16000);
    this.camera.position.set(0, 60, 200);
    this.clock = new THREE.Clock();
    this.buildComposer();
    this.resize();
    window.addEventListener("resize", this._onResize = () => this.resize());
  }

  buildComposer() {
    this.composer?.dispose?.();
    const p = this.perf.preset;
    if (!p.post) { this.composer = null; return; }
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x || 1, size.y || 1, { type: THREE.HalfFloatType, samples: p.msaa });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (p.bloom) { this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.6, 0.9); this.composer.addPass(this.bloom); } else this.bloom = null;
    this.grade = new ShaderPass(GradeShader); this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  applyQuality() {
    const p = this.perf.preset;
    this.renderer.setPixelRatio(this.perf.pixelRatio);
    this.renderer.shadowMap.enabled = p.shadows > 0;
    this.buildComposer(); this.resize();
    this.scene.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => (m.needsUpdate = true)); });
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setPixelRatio(this.perf.pixelRatio);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(this.perf.pixelRatio); this.composer.setSize(w, h); }
    if (this.bloom) this.bloom.resolution.set(w / 2, h / 2);
  }

  setFade(v) { if (this.grade) this.grade.uniforms.uFade.value = v; this.fade = v; }

  render(time) {
    if (this.composer) { this.grade.uniforms.uTime.value = time % 100; this.composer.render(); }
    else this.renderer.render(this.scene, this.camera);
  }

  dispose() { window.removeEventListener("resize", this._onResize); this.composer?.dispose?.(); this.renderer.dispose(); }
}
