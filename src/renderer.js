import { FIELD, LATTICE_SIZE, latticeByte } from "./totality.js";
const vertex = `#version 300 es
void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0,1);}`;
const fragment = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform sampler3D noiseMap;
uniform vec2 res;
uniform vec4 lens,readout,obs;
uniform vec3 detail;
uniform vec4 timePath;
uniform float zoom;
out vec4 frag;
${FIELD}
vec3 hueRotate(vec3 c,float h) {
 vec3 k=normalize(vec3(1.));return c*cos(h)+cross(k,c)*sin(h)+k*dot(k,c)*(1.-cos(h));
}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*res)/min(res.x,res.y);
 float ang=radians(lens.x), offs=lens.y, th=lens.z, spacing=lens.w;
 float scale=readout.x,freq=readout.y,bias=readout.z,phase=readout.w;

 vec2 xy=uv*3.24*scale/zoom;
 float ca=cos(ang),sa=sin(ang);
 vec2 q=mat2(ca,-sa,sa,ca)*xy;
 q.y*=1.20+.16*cos(ang);
 vec4 p=vec4(q.x*freq,q.y,mix(q.x,q.y,sin(ang)*.45+.5)*sin(ang)*.45+offs,phase);
 p+=timePath;
 vec3 lev,nearby;vec4 m,nearMaterial;
 totality(p,lev,m);
 totality(p+spacing*vec4(.09,-.06,.22,.14),nearby,nearMaterial);
 lev=mix(lev,nearby,.27);
 m.xy=mix(m.xy,nearMaterial.xy,.27);
 float w=abs(bias), balance=smoothstep(.0,.93,w);
 float d=mix(lev.x,mix(lev.y,lev.z,smoothstep(-.35,.35,bias)),balance);
 float b=m.x,c=m.y,theta=m.z;
 // Further reads across a shallow slab expose overlapping contours.
 float f=n(vec3(p.xy*19.,p.z*2.)+c*3.);
 float fine=n(vec3(p.xy*65.,p.z)+b*8.);
 float grain=n(vec3(p.xy*310.,p.w)+c*2.);
 float ridge=0.,mist=0.,strands=0.;
 float width=mix(.32,.085,th);
 for(int j=0;j<10;j++){
   float z=float(j)/9.;
   float turn=theta+z*2.4;
   float fan=.26*sin(turn*2.+b*3.5+z)+.19*cos(theta+z*3.)+.12*sin(turn*3.+c*3.);
   float s=d+mix(fan*(.45+.75*z),.13*(c-.5)*z,balance)+.012*(f-.5);
   float env=exp(-s*s/(width*width*(.35+1.65*b)));
   float phaseLine=s*(84.+63./(spacing+.25))+(b-.5)*10.+c*8.+z*2.4;
   float line=pow(.5+.5*cos(phaseLine),12.);
   float filament=pow(.5+.5*sin(phaseLine*.368+f*2.4),4.);
   ridge+=env*line*(.20+.80*filament)*(.09+.18*z);
   mist+=env*.09;
   strands+=env*exp(-abs(s+.041*sin(theta*6.+z*2.))*115.)*(.14+.12*z);
 }
 float region=mix(1.,1.-smoothstep(.83,1.92,length(uv*3.25*scale/zoom)),balance*.62);
 float shape=(.35+.95*b+.43*c)*region;
 float stars=pow(max(0.,(grain-.67)/.33),4.)*1.5;
 float pores=pow(max(0.,(fine-.38)*1.9),2.);
 float small=.45+.55*grain;
 vec3 mint=vec3(.22,.86,.70),amber=vec3(1.,.65,.34),violet=vec3(.51,.38,.71);
 float longitude=theta+.85*(b-.5)+.18*sin(p.z);
 vec3 col=mix(mint,amber,smoothstep(-.15,.80,sin(longitude)));
 col=mix(col,violet,smoothstep(.03,.87,-cos(longitude+.16))*.92);
 vec3 mineral=mix(vec3(.19,.64,.83),vec3(.64,.48,.85),smoothstep(.78,.99,-bias));
 vec3 organic=mix(vec3(.94,.66,.31),vec3(.28,.75,.55),smoothstep(.50,.88,bias));
 vec3 spectral=mix(mineral,organic,smoothstep(-.5,.5,bias));
 spectral=mix(spectral,vec3(.79,.83,.77),.22*c);
 col=mix(col,spectral,balance*.93);
 float quiet=1.-smoothstep(.72,.98,th)*.991;
 vec3 light=col*(ridge*2.8*detail.y+mist*(.11+.26*pores)*detail.x+strands*.65)*shape;
 light+=mix(col,vec3(1.,.91,.78),.35)*mist*(.65*stars+pores*.23)*small;
 light+=col*exp(-abs(d)*3.)*pores*.095*detail.x;
 float filamentCloud=turbulence(vec3(p.xy*10.,p.z*2.)+vec3(b*7.+c*3.));
 float veil=exp(-abs(d+.21*sin(theta*2.+b*3.))*3.8)*pow(filamentCloud,2.7);
 light+=col*veil*(.6+1.4*pores)*detail.x;
 light+=mix(col,vec3(.95,.92,.82),.55)*mist*pow(max(0.,(grain-.53)/.47),3.)*1.8;
 // Grazing contours gather light where neighbouring readings converge.
 float crest=d+.19*sin(2.*theta+2.1*b)+.15*cos(3.*theta+c*2.)+.18*(b-.5);
 float glow=exp(-abs(crest)*(14.+13.*th));
 float fibres=pow(.5+.5*cos(crest*260.+c*9.),6.);
 float facing=.35+1.2*pow(.5+.5*cos(2.*theta-1.),2.);
 light+=col*glow*(.22*detail.x+fibres*(.46+.76*f)*detail.y)*facing*region;
 light+=mix(col,vec3(1.,.94,.87),.45)*strands*(.4+1.7*pores)*facing;
 float cores=nuclei(p);
 light*=quiet;
 light+=mix(vec3(.68,.76,.81),col,.35)*cores*(.52+3.*mist)*(.3+.7*quiet);
 vec3 bg=vec3(.011,.020,.027)+vec3(.008,.014,.017)*b;
 light+=mix(vec3(.47,.57,.65),col,.43)*stars*(.20+.32*mist)*(.45+.55*quiet);
 vec3 color=bg+light;
 color=1.-exp(-color*1.7);
 color=hueRotate(color,radians(obs.x));
 color=mix(vec3(dot(color,vec3(.2126,.7152,.0722))),color,obs.y);
 color=pow(max(color*obs.z,vec3(0.)),vec3(obs.w));
 frag=vec4(color,1.);
}`;
export class Renderer {
  constructor(canvas, onChange = () => {}) {
    this.canvas = canvas;
    this.onChange = onChange;
    this.gl = canvas.getContext("webgl2", {
      alpha: false,
      antialias: false,
      depth: false,
      preserveDrawingBuffer: false,
      powerPreference: "low-power",
    });
    if (!this.gl) throw Error("WebGL 2.0 を有効にして再読み込みしてください。");
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
      onChange("描画を復旧しています…");
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.init();
      this.lost = false;
      onChange("描画を復旧しました。");
    });
    this.init();
  }
  init() {
    const gl = this.gl,
      prog = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
        throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    this.u = Object.fromEntries(
      ["res", "lens", "readout", "obs", "detail", "timePath", "zoom"].map(
        (k) => [k, gl.getUniformLocation(prog, k)],
      ),
    );
    let s = LATTICE_SIZE,
      bytes = Uint8Array.from({ length: s ** 3 }, (_, i) => latticeByte(i));
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_3D, tex);
    gl.texImage3D(
      gl.TEXTURE_3D,
      0,
      gl.R8,
      s,
      s,
      s,
      0,
      gl.RED,
      gl.UNSIGNED_BYTE,
      bytes,
    );
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  }
  draw(w, width, height) {
    if (this.lost) return false;
    let cv = this.canvas,
      gl = this.gl,
      u = this.u,
      l = w.logos,
      o = w.display;
    if (cv.width !== width) cv.width = width;
    if (cv.height !== height) cv.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(u.res, width, height);
    gl.uniform4f(u.lens, l.angle, l.offset, l.threshold, l.step);
    gl.uniform4f(u.readout, l.scale, l.frequency, l.bias, l.phase);
    gl.uniform4f(u.obs, o.hue, o.saturation, o.brightness, o.contrast);
    gl.uniform3f(u.detail, o.glow, o.contour, 0);
    const t = w.time * 0.028,
      direction = l.temporal;
    gl.uniform4f(
      u.timePath,
      0.18 * Math.sin(t) * Math.sin(direction * 3),
      0.16 * Math.sin(t * 0.83) * Math.cos(direction * 3),
      0.92 * Math.sin(t * 0.62) * Math.cos(direction * 2),
      0.83 * Math.sin(t * 0.74) * Math.sin(direction * 2),
    );
    gl.uniform1f(u.zoom, o.zoom);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
