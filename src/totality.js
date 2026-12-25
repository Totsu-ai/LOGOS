// A periodic lattice is addressed by a 3D texture. The fourth coordinate
// translates and warps its arguments. It is generated once per GPU context.
export const VERSION = "logos-field-1.0";
export const LATTICE_SIZE = 64;
export function latticeByte(i) {
  let h = Math.imul(i ^ 0x62df03b1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 24;
}
export const FIELD = `
float n(vec3 p) {
  vec3 i=floor(p), f=fract(p);
  vec3 q=i+f*f*(3.-2.*f);
  return texture(noiseMap,(q+.5)/64.).r;
}
float turbulence(vec3 p) {
  return n(p)*.53+n(p*2.07+7.)*.267+n(p*4.21+13.)*.134+n(p*8.53+23.)*.069;
}
// A single immutable vector field: folded shells, standing waves, gyroid
// interference and fine material coordinates. No uniforms except the lattice.
void totality(vec4 p, out vec3 levels, out vec4 material) {
  vec3 a=vec3(p.xy,p.z)+vec3(.37,-.18,.28)*p.w;
  a.xy+=.13*sin(p.w*.75)*vec2(sin(a.y+a.z),cos(a.x-a.z));
  float r=length(a.xy), theta=r>1e-7?atan(a.y,a.x):0.;
  float b=turbulence(a*2.65+vec3(4.3,2.7,7.1));
  float c=turbulence(a*4.2+vec3(15.4,3.2,11.1)+b*1.6);
  float fold=.094*sin(theta*3.+a.z*.7)+.047*sin(theta*5.-1.+a.z)+.035*cos(theta*8.+a.z*2.);
  float shell=r-.96-fold-(b-.5)*.56;
  float lattice=cos(4.9*a.x+1.1*a.z)+cos(4.9*a.y-.8*a.z);
  float gyroid=sin(a.x*4.+b*3.)*cos(a.y*4.)+sin(a.y*4.)*cos(a.z*3.+a.x*1.5)+sin(a.z*3.+c*4.)*cos(a.x*4.);
  levels=vec3(shell,lattice*.49,gyroid*.52);
  material=vec4(b,c,theta,r);
}
// Sparse maxima of a fixed planar lattice, modulated along z and w.
float nuclei(vec4 p) {
 vec2 q=p.xy*12.,i=floor(q),v=fract(q);
 float h=n(vec3(i,31.));
 vec2 ctr=.16+.68*vec2(n(vec3(i,2.)),n(vec3(i,17.)));
 float r=length(v-ctr);
 float amp=smoothstep(.68,.98,h)*(.55+.45*sin(p.z+p.w+h*6.));
 return amp*(exp(-r*r*2400.)+.15*exp(-r*r*135.));
}
`;
function fingerprint() {
  let h = 2166136261;
  const definition = VERSION + LATTICE_SIZE + FIELD.replace(/\s/g, "");
  for (const c of definition) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  for (let i = 0; i < LATTICE_SIZE ** 3; i++)
    h = Math.imul(h ^ latticeByte(i), 16777619);
  return (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
}
export const FINGERPRINT = fingerprint();
