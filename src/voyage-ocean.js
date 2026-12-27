import * as T from 'three'

export const tide = -3.24
// World coordinates anchor the little foam lines while the sea and sky follow the camera.
export function ocean(scene, time, sunset) {
  const shader = (fragmentShader, sky = false) =>
    new T.ShaderMaterial({
      uniforms: { time, sunset },
      side: sky ? T.BackSide : T.DoubleSide,
      depthWrite: !sky,
      vertexShader: `
      varying vec3 p;
      varying vec2 st;
      void main(){
        st=uv;
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }
    `,
      fragmentShader:
        `
      varying vec3 p;
      varying vec2 st;
      uniform float time,sunset;
    ` + fragmentShader,
    })
  const dome = new T.Mesh(
    new T.SphereGeometry(148, 32, 22),
    shader(
      `
    void main(){
      vec3 dir=normalize(p-cameraPosition);
      float h=smoothstep(-.13,.27,dir.y);
      vec3 day=mix(vec3(.96,.994,.894),vec3(.082,.674,.989),h);
      day=mix(day,vec3(.76,.926,.985),1.-smoothstep(-.24,-.028,dir.y));
      day=mix(day,vec3(.029,.335,.89),smoothstep(.24,.82,dir.y));
      vec3 night=mix(vec3(1.,.94,.685),vec3(1.,.574,.466),smoothstep(-.06,.1,dir.y));
      night=mix(night,vec3(.33,.31,.76),smoothstep(.07,.43,dir.y));
      float dist=distance(dir,normalize(vec3(-.42,.12,-1.)));
      night=mix(night,vec3(.94,.544,.705),1.-smoothstep(-.22,-.04,dir.y));
      night+=vec3(1.,.84,.41)*(1.-smoothstep(.059,.06,dist)+.65*exp(-8.*dist));
      gl_FragColor=vec4(mix(day,night,sunset),1.);
    }
  `,
      true,
    ),
  )
  dome.renderOrder = -5
  const sea = new T.Mesh(
    new T.PlaneGeometry(285, 285),
    shader(`
    float hash(vec2 p) {
      vec3 a=fract(p.xyx*vec3(.1073,.1031,.0973));
      a+=dot(a,a.yzx+33.31);
      return fract((a.x+a.y)*a.z);
    }
    float wave(vec2 p){
      vec2 i=floor(p), k=fract(p); k=k*k*(3.-2.*k);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),k.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),k.x),k.y);
    }
    void main(){
      vec3 d=p-cameraPosition;
      float dist=length(d);
      vec2 uv=p.xz*vec2(.93,2.);
      float t=time*.62;
      float w=wave(uv*.37+vec2(.3*t,-.21*t));
      float k=wave(uv+vec2(t*.2,t+.73*w));
      float v=wave(uv*2.7+vec2(-t*.4,t*.38+k));
      float surf=smoothstep(.689,.759,w*.4+k*.41+v*.19);
      vec3 c=mix(vec3(.026,.69,.88),vec3(.054,.967,.826),smoothstep(.15,.88,w));
      c=mix(c,vec3(.062,.56,.85),smoothstep(15.,60.,dist)*.9);
      c=mix(c,vec3(.84,.995,1.),surf*.89+.24*smoothstep(.80,.91,v));
      c=mix(c,vec3(.76,.926,.985),smoothstep(41.,108.,dist));
      vec3 late=mix(c*vec3(.91,.67,.84),vec3(.94,.544,.705),smoothstep(22.,72.,dist));
      float glow=abs(normalize(d).x+.388+(v-.5)*.3);
      late+=vec3(.86,.61,.23)*exp(-8.*glow)*smoothstep(7.,27.,dist)*(1.-smoothstep(56.,119.,dist));
      gl_FragColor=vec4(mix(c,late,sunset),1.);
    }
  `),
  )
  sea.rotation.x = -Math.PI / 2
  scene.add(dome, sea)
  const spray = shader(`
    void main() {
      float s=st.x, h=st.y;
      float w=sin(s*31.)+sin(s*44.);
      float l=pow(.5+.5*cos(10.*h+6.4*time+w),5.);
      float q=.27+.14*w+.46*l+.52*pow(abs(2.*s-1.),4.)+.52*pow(abs(h*2.-1.),5.);
      vec3 tint=mix(vec3(.12,.76,.93),vec3(.898,1.,1.),clamp(q,0.,1.));
      gl_FragColor=vec4(mix(tint,mix(vec3(.64,.917,.994),vec3(1.,.697,.748),sunset),
        smoothstep(22.,89.,distance(cameraPosition,p))),1.);
    }
  `)
  const ribbon = new T.PlaneGeometry(4.6, 12.4, 8, 12)
  const pos = ribbon.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const t = 0.5 + pos.getY(i) / 12.4
    pos.setZ(i, 0.34 * Math.sin(t * 3.1) - 1.84 * t ** 11 + 0.12 * Math.cos(pos.getX(i) * 3.2))
  }
  return {
    falls: () => new T.Mesh(ribbon, spray),
    update(p) {
      dome.position.copy(p)
      sea.position.set(p.x, tide, p.z)
    },
  }
}
