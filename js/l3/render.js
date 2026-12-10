// =====================================================================
//  APEX UDVAR 3D — képalkotási lánc: környezeti fény (IBL), utófeldolgozás.
//
//   fő jelenet ─► [GTAO árnyékolás a sarkokban] ─► belső nézetes fegyver
//              ─► [fénylés (bloom)] ─► tónusleképezés + sRGB ─► vignetta
//
//  A minőségi beállítás (GFX) dönti el, mi fut: Alacsony = egyszerű,
//  közvetlen rajzolás; Közepes = + fénylés + élsimítás; Magas = + GTAO.
// =====================================================================
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// enyhe vignetta + telítettség: a kép széle sötétebb, a színek élénkebbek
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uVig: { value: .32 }, uSat: { value: 1.08 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uVig; uniform float uSat; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(.2126, .7152, .0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      vec2 d = vUv - .5; float v = smoothstep(.85, .25, length(d * vec2(1.15, 1.0)));
      c.rgb *= mix(1.0, v, uVig);
      gl_FragColor = c;
    }`,
};

export function createPipeline({ renderer, scene, camera }) {
  // környezeti fény egy szoba-mintából: a PBR anyagok így kapnak tükröződést és szórt fényt
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), .04).texture;
  scene.environment = env; scene.environmentIntensity = .4;
  pmrem.dispose();

  let composer = null, gtao = null, bloom = null, vmPass = null, mode = null, w = 1, h = 1, vm = null;

  function build(GFX) {
    composer?.dispose(); gtao?.dispose?.(); bloom?.dispose?.();
    composer = gtao = bloom = vmPass = null;
    mode = GFX.post ? 'post' : 'direct';
    if (mode === 'direct') return;
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: GFX.aa ? 4 : 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    if (GFX.ao) {
      gtao = new GTAOPass(scene, camera, w, h);
      gtao.output = GTAOPass.OUTPUT.Default; gtao.blendIntensity = .85;
      gtao.updateGtaoMaterial({ radius: .55, distanceExponent: 1.4, thickness: 1.2, scale: 1 });
      composer.addPass(gtao);
    }
    // a belső nézetes fegyver a sarok-árnyékolás után, de a fénylés előtt (a torkolattűz is fénylik)
    if (vm) {
      vmPass = new RenderPass(vm.scene, vm.camera);
      vmPass.clear = false; vmPass.clearDepth = true; vmPass.enabled = false;
      composer.addPass(vmPass);
    }
    if (GFX.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(w, h), .25, .4, 1.8); composer.addPass(bloom); }
    composer.addPass(new OutputPass());
    composer.addPass(new ShaderPass(GradeShader));
    composer.setSize(w, h);
  }

  return {
    get bloom() { return bloom; }, get gtao() { return gtao; }, get grade() { return composer?.passes.at(-1); },
    setViewmodel(v) { vm = v; v.scene.environment = env; v.scene.environmentIntensity = .6; },
    setQuality(GFX) { build(GFX); },
    setSize(width, height) { w = width; h = height; composer?.setSize(w, h); },
    // a fénylés éjjel erősebb (lámpák, ablakok)
    setNight(night) { scene.environmentIntensity = night ? .1 : .4; if (bloom) { bloom.strength = night ? .55 : .25; bloom.threshold = night ? .7 : 1.8; } },
    render(fpsOn) {
      if (mode === 'direct') { renderer.render(scene, camera); if (fpsOn && vm) vm.render(renderer); return; }
      if (vmPass) vmPass.enabled = !!fpsOn;
      composer.render();
    },
    dispose() { composer?.dispose(); gtao?.dispose?.(); bloom?.dispose?.(); env.dispose(); scene.environment = null; },
  };
}
