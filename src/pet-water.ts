import * as T from 'three'
import { V, group, clamp, PI } from './form'
import { BowlWaves, N, nozzle, flight, type Bowl, type Refill } from './bowl-flow'

const surfaceVertex = `
uniform sampler2D waves;
uniform float radius,h;
varying vec3 local,eye;
varying vec2 coord;
void main(){
  coord=position.xy;
  vec2 st=.5+coord*(35./73.);
  float dy=(texture2D(waves,st).b*255.-128.)*.007/126.;
  float edge=smoothstep(.951,1.,length(coord));
  local=vec3(coord.x*radius,max(.00009-h,dy*(1.-edge*.8))+edge*edge*.0024,coord.y*radius);
  vec4 view=modelViewMatrix*vec4(local,1.);
  eye=(-view.xyz)*mat3(modelViewMatrix);
  gl_Position=projectionMatrix*view;
}`
const surfaceFragment = `
uniform sampler2D waves;
uniform float h,radius,clock,impact,jetZ,baseRadius,tapHeight;
uniform bool steel;
uniform vec3 light;
varying vec3 local,eye;
varying vec2 coord;
float band(float d,float w){return 1.-smoothstep(w,w+.00088,abs(d));}
void main(){
  vec2 p=local.xz;
  vec2 st=.5+coord*(35./73.);
  vec4 wave=texture2D(waves,st);
  float edge=length(coord);
  vec2 slope=(wave.rg*255.-128.)*(.71/126.);
  float wet=smoothstep(.956,.999,edge);
  slope-=.48*wet*coord;
  vec2 centre=p-vec2(0.,jetZ);
  float d=length(centre);
  float t=clock;
  slope+=.037*impact*exp(-21.*d)*vec2(sin(219.*d-t*21.+cos(264.*p.y+t*18.)),cos(252.*d-27.*t+sin(170.*p.x-t*14.)));
  slope+=.003*vec2(cos(63.*p.x+31.*p.y+.7*t),sin(41.*p.y-24.*p.x+.65*t));
  vec3 n=normalize(vec3(slope.x,1.,slope.y)), v=normalize(eye);
  vec3 ray=refract(-v,n,1./1.333);
  // Ray exit through a truncated cone or the glazed bottom, whichever is nearer.
  float len=(h+local.y)/max(.08,-ray.y);
  float aa=dot(ray.xz,ray.xz)-.04*ray.y*ray.y;
  float bb=dot(p,ray.xz)-.2*radius*ray.y;
  float cc=dot(p,p)-radius*radius;
  float wall=-cc/max(.00001,bb+sqrt(max(0.,bb*bb-aa*cc)));
  float dist=min(len,wall);
  vec2 uv=p+ray.xz*dist;
  float radial=length(uv);
  float base=smoothstep(-.0002,.002,wall-len);
  vec3 porcelain=mix(vec3(.51,.63,.60),vec3(.83,.88,.79),base);
  porcelain*=.64+.29*smoothstep(-.13,.07,uv.y)+.10*uv.x/baseRadius;
  porcelain*=1.-.23*exp(-abs(radial-baseRadius+.001)*172.)-.12*exp(-dot(uv-vec2(0.,-.06),uv-vec2(0.,-.06))*305.);
  if(steel){
    // Concentric brushing on the base and the soft window reflection on the steel wall.
    float grain=.021*sin(1550.*radial+1.3*sin(280.*uv.y))+.019*cos(3020.*radial);
    float stripe=pow(max(0.,.5+.5*cos(atan(uv.y,uv.x)*5.-.66)),4.);
    vec3 wallColour=mix(vec3(.145,.177,.198),vec3(.87,.845,.785),stripe);
    porcelain=mix(wallColour,vec3(.55,.605,.618)*(.84+.24*stripe),base)+grain;
    porcelain*=1.-.39*exp(-abs(radial-baseRadius+.004)*250.);
  }else{
  // Two underglaze pinstripes make lensing and the contact line legible at rest.
  porcelain=mix(porcelain,vec3(.155,.38,.35),base*(.66*band(radial-.093,.001)+.55*band(radial-.098,.00045)));
  }
  float focus=clamp((dFdx(slope.x)+dFdy(slope.y))*3.2,-.26,.41);
  float ripple=sin(uv.x*110.+uv.y*61.+sin(uv.y*140.-t*.8)+.9*t)+sin(uv.y*147.-uv.x*80.-t);
  porcelain*=1.+focus+.045*ripple+(.04+.34*impact)*pow(max(0.,ripple*.5),5.);
  vec3 glass=mix(vec3(.018,.26,.285),porcelain,exp(-dist*vec3(13.5,5.1,4.7)));
  vec3 r=reflect(-v,n);
  vec2 panel=p+r.xz*(.244-h)/max(.04,r.y);
  vec3 mirror=mix(vec3(.24,.123,.052),vec3(.81,.775,.63),smoothstep(.25,.8,r.y));
  mirror*=.83+.17*cos(54.*panel.x);
  float window=(1.-smoothstep(.092,.11,abs(panel.x+.116)))*(1.-smoothstep(.087,.104,abs(panel.y+.264)));
  window*=smoothstep(.003,.006,abs(panel.x+.116))*smoothstep(.003,.006,abs(panel.y+.265));
  mirror+=vec3(1.61,1.88,1.97)*window;
  // Reflect the spout and the rear reservoir in the moving surface.
  vec2 back=p+r.xz*max(0.,(tapHeight-h)/max(.06,r.y));
  float tap=(1.-smoothstep(.028,.032,abs(back.x)))*smoothstep(-.22,-.20,back.y)*(1.-smoothstep(jetZ+.008,jetZ+.012,back.y));
  mirror=mix(mirror,vec3(.32,.185,.08),tap);
  float fresnel=.048+.91*pow(1.-clamp(dot(n,v),0.,1.),4.);
  vec3 col=mix(glass,mirror,fresnel);
  vec3 sun=normalize(vec3(-.26,.58,-.77));
  float sheen=pow(max(0.,dot(r,sun)),380.);
  float strip=exp(-abs(r.x+.14)*78.)*smoothstep(.5,.8,r.y);
  col+=vec3(1.,.955,.81)*(1.25*sheen+.76*strip);
  col*=1.-.18*smoothstep(.92,.988,edge)-.39*impact*exp(-d*d*7800.);
  col+=vec3(.75,.95,1.)*(.31*wet+.6*wave.a*impact+.12*impact*exp(-d*32.));
  gl_FragColor=vec4(col*light,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
const streamVertex = `
uniform float clock,fall,age,run;
varying float a,y,flux;
void main(){
  y=1.-uv.y;
  float drop=fall*y;
  float vel=sqrt(.91*.91+19.62*drop);
  float emit=age-(vel-.91)/9.81;
  flux=smoothstep(0.,.24,emit)*smoothstep(0.,.24,run-emit);
  a=uv.x*6.283185;
  float s=sqrt(.91/vel*flux);
  float phase=drop*132.-clock*27.;
  s*=1.+y*(.063*sin(phase+2.*a)+.042*cos(phase*1.76+3.*a));
  vec3 p=vec3(position.x*s,-drop,position.z*s);
  p.xz+=vec2(sin(phase*.55),cos(phase*.75))*.00063*y;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const streamFragment = `
uniform float clock;
varying float a,y,flux;
void main(){
  if(flux<.002)discard;
  float x=a+.066*sin(23.*y-31.*clock+2.*a)+.055*sin(38.*y-43.*clock);
  float glint=pow(.5+.5*sin(5.*x),9.);
  float line=pow(.5+.5*cos(9.*x+.22*sin(58.*y-50.*clock)),15.);
  vec3 c=mix(vec3(.07,.16,.17),vec3(.54,.77,.77),.5+.5*sin(3.*x));
  c+=vec3(.91,.99,1.)*(1.7*glint+.88*line);
  gl_FragColor=vec4(c,.45+.44*glint+.12*line+.12*sin(3.*x));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function bowlWater(parent: T.Group, x: number, z: number, bowl: Bowl) {
  const { spout, bottom, jetZ, radiusAt, depthAt } = bowl
  const root = group(parent, x, 0, z)
  root.name = 'bowlWater'
  const sim = new BowlWaves(bowl)
  const texture = new T.DataTexture(sim.pixels, N, N, T.RGBAFormat, T.UnsignedByteType)
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  const uniforms = {
    waves: { value: texture },
    radius: { value: bowl.baseRadius },
    steel: { value: bowl.metal },
    baseRadius: { value: bowl.baseRadius },
    jetZ: { value: jetZ },
    tapHeight: { value: spout - bottom },
    h: { value: 0 },
    impact: { value: 0 },
    light: { value: V(1, 1, 1) },
    clock: { value: 0 },
    age: { value: 1 },
    run: { value: 100 },
    fall: { value: 0.16 },
  }
  const surface = new T.Mesh(
    new T.RingGeometry(0.00001, 1, 128, 40),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      side: T.DoubleSide,
    }),
  )
  surface.name = 'waterSurface'
  surface.geometry.boundingSphere = new T.Sphere(V(), radiusAt(bowl.fullDepth) + 0.005)
  surface.raycast = () => {}
  const stream = new T.Mesh(
    new T.CylinderGeometry(nozzle, nozzle, 1, 36, 54, true),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: streamVertex,
      fragmentShader: streamFragment,
      transparent: true,
      depthWrite: false,
    }),
  )
  stream.position.set(0, spout, jetZ)
  stream.renderOrder = 1
  stream.name = 'waterJet'
  const spray = new T.InstancedMesh(
    new T.SphereGeometry(1, 10, 8),
    new T.MeshPhysicalMaterial({
      color: 0xc9efec,
      roughness: 0.09,
      metalness: 0.11,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      clearcoat: 1,
    }),
    54,
  )
  spray.name = 'splash'
  spray.frustumCulled = false
  spray.renderOrder = 2
  root.add(surface, stream, spray)
  const mat = new T.Matrix4()
  let last = 0,
    tail = 0
  return (time: number, level: number, on: boolean, cycle?: Refill, mode = 0) => {
    const u = uniforms,
      h = depthAt(level),
      rise = bottom + h,
      travel = flight(spout - rise)
    const dt = clamp(time - last, 0, 0.12)
    last = time
    surface.position.y = rise
    surface.visible = h > 0.0003
    u.clock.value = time
    u.h.value = h
    u.radius.value = radiusAt(h) + 0.00038
    u.fall.value = spout - rise + 0.003
    u.age.value = cycle?.age ?? 1
    u.run.value = cycle?.run ?? 100
    if (mode === 2) u.light.value.set(0.36, 0.48, 0.66)
    else if (mode === 1) u.light.value.set(0.92, 0.73, 0.58)
    else u.light.value.set(1, 1, 1)
    const f = u.age.value - travel
    const power = on ? clamp(Math.min(f, u.run.value - f) / 0.24, 0, 1) : 0
    u.impact.value = power
    if (sim.step(dt, h, power)) texture.needsUpdate = true
    stream.visible = on && u.age.value > 0 && f < u.run.value
    tail = power > 0 ? power : Math.max(0, tail - dt * 3.6)
    spray.visible = tail > 0
    if (!spray.visible) return
    // Short ballistic splashes and small surface air bubbles advected away from the jet.
    for (let i = 0; i < 54; i++) {
      const bubble = i >= 16,
        a = i * 2.39996 + 0.52 * Math.sin(time * 2.1 + i)
      const phase = (time * (bubble ? 1.4 + (i % 7) * 0.13 : 5.6 + (i % 4) * 0.9) + i * 0.618) % 1
      const t = phase * (0.086 + (i % 5) * 0.012)
      const dist = 0.006 + (bubble ? phase * (0.037 + 0.02 * Math.sin(i)) : t * (0.15 + 0.135 * Math.sin(i)))
      const b = bubble ? 0.00055 : 0.5 * 9.81 * t * (0.086 + (i % 5) * 0.012 - t)
      const r = (0.00135 + 0.00084 * Math.sin(i * 4.4)) * Math.sin(PI * phase) ** 0.48 * tail
      mat.makeScale(r, (bubble ? 0.72 : 1.45) * r, r)
      mat.setPosition(dist * Math.cos(a), rise + b, jetZ + dist * Math.sin(a))
      spray.setMatrixAt(i, mat)
    }
    spray.instanceMatrix.needsUpdate = true
  }
}
