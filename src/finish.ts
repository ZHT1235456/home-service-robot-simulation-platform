import * as T from 'three'

// The player's view gets screen-space contact shading; the RGB-D camera
// always receives the calibrated image, without vignette or post effects.
export class Finish {
  target: T.WebGLRenderTarget
  pass = new T.Scene()
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  active = true
  shader: T.ShaderMaterial
  constructor(private r: T.WebGLRenderer) {
    this.active = r.extensions.has('EXT_color_buffer_float')
    this.target = new T.WebGLRenderTarget(1, 1, {
      type: T.HalfFloatType,
      samples: 4,
      depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
    })
    this.shader = new T.ShaderMaterial({
      uniforms: {
        image: { value: this.target.texture },
        zbuf: { value: this.target.depthTexture },
        params: { value: new T.Vector4() },
        pixel: { value: new T.Vector2() },
      },
      vertexShader: 'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `varying vec2 v;
   uniform sampler2D image;
   uniform sampler2D zbuf;
   uniform vec4 params;
   uniform vec2 pixel;
   vec3 pos(vec2 uv){
    float z=texture2D(zbuf,uv).r;
    float d=params.z*params.w/(params.w-z*(params.w-params.z));
    return vec3((uv*2.-1.)*params.xy,-1.)*d;
   }
   void main(){
    vec3 p=pos(v);
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    vec3 light=texture2D(image,v).rgb;
    float occlusion=0.;
    if(p.z>-12.){
     vec2 scale=.21/(params.xy * max(-p.z,1.2));
     float angle=dot(floor(gl_FragCoord.xy),vec2(2.8,3.7));
     vec2 dir=vec2(cos(angle),sin(angle));
     for(int i=0;i<18;i++){
      float f=(float(i)+.55)/18.;
      vec3 delta=pos(v+dir*scale*(.04+.96*f*f))-p;
      float d=length(delta)+.0002;
      occlusion+=max(0.,dot(n,delta)/d-.12)*(1.-smoothstep(.02,.46,d));
      dir=mat2(-.7374,.6755,-.6755,-.7374)*dir;
     }
    }
    float ao=clamp(1.-occlusion*.152,.46,1.);
    vec2 q=v-.5;
    light*=ao*(1.025-.29*dot(q,q));
    light=pow(max(light,vec3(.0)),vec3(1.056));
    gl_FragColor=vec4(light,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`,
    })
    this.pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), this.shader))
  }
  draw(scene: T.Scene, camera: T.PerspectiveCamera) {
    if (!this.active) {
      this.r.render(scene, camera)
      return
    }
    const c = this.r.domElement
    if (this.target.width !== c.width || this.target.height !== c.height)
      this.target.setSize(c.width, c.height)
    const m = camera.projectionMatrix.elements
    this.shader.uniforms.params.value.set(1 / m[0], 1 / m[5], camera.near, camera.far)
    this.shader.uniforms.pixel.value.set(1 / c.width, 1 / c.height)
    this.r.setRenderTarget(this.target)
    this.r.render(scene, camera)
    this.r.setRenderTarget(null)
    this.r.render(this.pass, this.ortho)
  }
}
