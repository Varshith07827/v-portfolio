import{_ as e,a as t,c as n,d as r,f as i,g as a,h as o,i as c,l,m,n as h,o as d,p,r as f,s,u,v}from"./main-Dry9kJz1.js";var _=(e,t,n,r)=>{let i=Math.sin(e*127.1+t*311.7+n*74.7+r*53.3)*43758.5453;return i-Math.floor(i)-.5},g=(e,t)=>{let[n,r,i]=e.map(e=>Math.round(e*200)/200);return[e[0]+_(n,r,i,1)*t,e[1]+_(n,r,i,2)*t,e[2]+_(n,r,i,3)*t]};function y(e,t=.38){let n=[];for(let r=0;r<e.length;r+=6){let i=[e[r],e[r+1],e[r+2]],a=[e[r+3],e[r+4],e[r+5]],o=Math.hypot(a[0]-i[0],a[1]-i[1],a[2]-i[2]);if(o<.002)continue;let c=Math.ceil(o/t),l=Math.min(.0125,.0032+o*.011),m=Math.min(.007,o*.05),h=g(i,m);for(let e=1;e<=c;e++){let t=e/c,r=g([i[0]+(a[0]-i[0])*t,i[1]+(a[1]-i[1])*t,i[2]+(a[2]-i[2])*t],m);n.push(...h,...r,l*(1+_(...r,4)*.5)),h=r}}return n}var b=`#D11A1C`,x=`#14100F`,S=`#F6EDDC`,C=new c(`#0d0a09`),w=[`#7a090f`,b,`#e9331f`],T=[`#070505`,x,`#3b0f12`],E=[b,S,`#fffaf0`],D=[`#070505`,x,`#a81418`],O={wall:w,ceil:T,bordeaux:D,dark:D,floor:T,door:T,leather:w,kraft:w,espresso:T,black:T,board:E,paper:E,ivory:w,wine:T,brass:E,alu:E,marble_bust_01:E,glow:[S,`#fff6e2`,`#fff6e2`],glass:[S,S,S],frost:w},k=`vec3 print3(vec3 c) {
  float g = dot(c, vec3(.3, .6, .1)), hi = max(c.r, max(c.g, c.b)), sat = (hi - min(c.r, min(c.g, c.b))) / (hi + .02);
  vec3 grey = mix(vec3(.006, .004, .004), vec3(.92, .84, .71), smoothstep(.03, .92, g)), reds = mix(vec3(.16, .002, .004), mix(vec3(.64, .01, .012), vec3(.89, .07, .03), smoothstep(.3, .55, g)), smoothstep(.03, .16, g));
  return mix(grey, reds, smoothstep(.3, .5, sat) * smoothstep(.015, .05, hi)); }
`,A={value:null},j=`
varying vec3 vP, vN; varying vec2 vUv;
#ifdef LM
  attribute vec2 uv1; varying vec2 vLm;
#endif
void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vUv = uv;
  #ifdef LM
    vLm = uv1;
  #endif
  gl_Position = projectionMatrix * viewMatrix * w; }`,M=k+`
uniform sampler2D uBrush, uMap, uLM, uBump; uniform vec3 uShade, uBase, uLight; varying vec3 vP, vN; varying vec2 vUv;
#ifdef LM
  varying vec2 vLm;
#endif
float cut(float at, float v, float soft) { float e = fwidth(v) + soft; return smoothstep(at - e, at + e, v); }
void main() {
  vec3 n = normalize(vN), a = abs(n);
  #ifdef BUMP // carved features, from the model's own normal map
    vec3 q0 = dFdx(vP), q1 = dFdy(vP); vec2 s0 = dFdx(vUv), s1 = dFdy(vUv); vec3 q1p = cross(q1, n), q0p = cross(n, q0), T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y; float inv = inversesqrt(max(dot(T, T), dot(B, B)));
    vec3 nm = texture2D(uBump, vUv).xyz * 2. - 1.; n = normalize(T * inv * nm.x * 1.6 + B * inv * nm.y * 1.6 + n * nm.z);
  #endif
  vec2 p = a.y > .6 ? vP.xz : a.x > .6 ? vP.zy : vP.xy;
  float fine = texture2D(uBrush, p * .55).r, broad = texture2D(uBrush, p.yx * vec2(.19, .16) + .37).r; vec3 col = uBase; float alpha = 1.;
  #ifdef LM
    float lum = dot(pow(texture2D(uLM, vLm).rgb, vec3(2.2)), vec3(.34, .5, .16)) * 4. * LM;
  #else
    #ifdef BUMP
      float lum = pow(dot(n, normalize(vec3(-.8, .5, .3))) * .5 + .5, 2.) * .62; // the bust is lit hard from the left
    #else
      float lum = pow(dot(n, normalize(vec3(-.35, .8, .5))) * .5 + .5, 2.2) * 1.15; // props: a fixed painter's light from above
    #endif
  #endif
  lum *= exp((fine - .5) * 1.1 + (broad - .5) * .9);
  #ifdef MAP
    vec4 tx = texture2D(uMap, vUv); alpha = tx.a;
    #ifdef TEXT
      col = uBase;
    #elif defined( FROST ) // red glass, lit from the room behind
      float tl = dot(tx.rgb, vec3(.33)); col = mix(vec3(.004), mix(uBase, uLight, cut(.36, tl * exp((broad - .5) * .8 + (fine - .5) * .7), .01)), cut(.04, tl, .004));
    #elif defined( MURAL )
      col = tx.rgb;
    #elif defined( MEDAL )
      col = print3(tx.rgb);
    #else // paper: black on cream, accents in red
      float tl = dot(tx.rgb, vec3(.33)); col = mix(mix(vec3(.006, .004, .004), vec3(.92, .84, .71), smoothstep(.02, PAPER, tl)), vec3(.64, .01, .012), smoothstep(.45, .56, (tx.r - tx.g) / (tx.r + .02)));
    #endif
  #endif
  #ifdef MURAL // paint stops short of the mount, raggedly
    vec2 e = min(vUv, 1. - vUv) * vec2(1.92, 1.08); float edge = min(e.x, e.y); col = mix(uBase, col, cut(.026, edge + (fine - .5) * .05, .002));
  #endif
  #ifdef FLOOR
    float bx = vP.x / .3, id = floor(bx), by = vP.z / 2.6 + fract(sin(id * 12.9) * 437.5), row = floor(by); col *= 1. + (fract(sin(id * 7.3 + row * 3.1) * 91.7) - .5) * .34;
    float dx = min(fract(bx), 1. - fract(bx)) * .3, dy = min(fract(by), 1. - fract(by)) * 2.6, fx = fwidth(vP.x), fy = fwidth(vP.z), w = .0045 * (.5 + fine);
    float line = max((1. - smoothstep(w, w + fx, dx)) * clamp(w * 5. / fx, 0., 1.), (1. - smoothstep(w, w + fy, dy)) * clamp(w * 5. / fy, 0., 1.)); col = mix(col, vec3(.36, .008, .01), line * .8);
    float rough = (broad - .5) * .9 + (fine - .5) * .5, shine = cut(.0, .3 - abs(vP.x) - rough, .004) * cut(.0, 33.2 + vP.z - rough * 2., .004) * cut(.0, -6.3 - vP.z - rough * 3., .004); col = mix(col, vec3(.55, .01, .012), shine * .8); // the ceiling light, painted on the boards
  #endif
  #ifndef FLAT
    float dark = 1. - cut(.13, lum, .008), lit = cut(.62, lum, .02);
    #ifdef MAP
      col *= mix(vec3(1.), vec3(.72, .2, .2), dark);
    #else
      col = mix(mix(col, uShade, dark), uLight, lit * LIT);
    #endif
  #endif
  col *= 1. + (fine - .5) * GRAIN + (broad - .5) * GRAIN * .8;
  #ifdef TEXT // lettering with a dry brush
    alpha = cut(.5, alpha + (texture2D(uBrush, p * 2.3).r - .5) * .36 * step(.01, alpha), .06) * (.98 + min(0., fine - .5) * .5);
  #endif
  #ifdef GLASS
    float g = fract((vP.y * .8 + vP.z + vP.x) * 1.15); alpha = .05 + .3 * (cut(.0, .05 - abs(g - .4) - (fine - .5) * .05, .002) + cut(.0, .018 - abs(g - .52) - (fine - .5) * .03, .002));
  #endif
  gl_FragColor = vec4(max(col, 0.), clamp(alpha, 0., 1.));
  #include <colorspace_fragment>
}`;function N(e,{id:t,map:n,lightmap:r,gain:i=1}){A.value??=function(){let e=1024,t=document.createElement(`canvas`);t.width=t.height=e;let n=t.getContext(`2d`);n.fillStyle=`#808080`,n.fillRect(0,0,e,e);let r=7,i=()=>(r=r*16807%0x7fffffff)/0x7fffffff;for(let t=0;t<900;t++){let t=i()*e,r=i()*e,a=90+i()*260,o=10+i()*34,c=-1.35+(i()-.5)*.7,l=i();for(let m=0;m<o/2;m++){let h=(m-o/4)*2,d=128+(l-.5)*150+(i()-.5)*70,p=a*(.7+i()*.3);n.strokeStyle=`rgba(${d},${d},${d},${.1+i()*.22})`,n.lineWidth=1+i()*2.2;for(let i of[-1024,0,e])for(let a of[-1024,0,e]){let e=t+i-Math.sin(c)*h,o=r+a+Math.cos(c)*h;e<-300||o<-300||e>1324||o>1324||(n.beginPath(),n.moveTo(e,o),n.quadraticCurveTo(e+Math.cos(c)*p*.5+6,o+Math.sin(c)*p*.5,e+Math.cos(c)*p,o+Math.sin(c)*p),n.stroke())}}}let a=new f(t);return a.wrapS=a.wrapT=m,a.anisotropy=8,a}();let a=e.name,l=a===`ink`||/^(badge|hb\d)/.test(t||``),h=/^lc\d/.test(t||``),d=/^shot/.test(t||``),p=l?[S,/^link_/.test(t)?x:S,S]:d?E:O[a]??E,s={PAPER:/^(work|home)$/.test(t||``)?`.22`:`.75`,GRAIN:t&&!d?`.1`:`.42`,LIT:a===`floor`?`.55`:`1.`};r&&(s.LM=i.toFixed(2)),n&&(s.MAP=1),l&&(s.TEXT=1),d&&(s.MURAL=1),h&&(s.MEDAL=1),a===`floor`&&(s.FLOOR=1),a===`glass`&&(s.GLASS=1),a===`marble_bust_01`&&(s.BUMP=1),a===`frost`&&(s.FROST=1),(a===`glow`||a===`frost`||l)&&(s.FLAT=1);let[u,v,_]=p.map(e=>({value:new c(e)})),g=new o({defines:s,vertexShader:j,fragmentShader:M,uniforms:{uBrush:A,uMap:{value:n||null},uLM:{value:r||null},uBump:{value:e.normalMap},uShade:u,uBase:v,uLight:_},side:e.side});return g.name=a,(l||h||a===`glass`)&&Object.assign(g,{transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-1}),g}function P(e,t){let n=new v(1536,864,{type:s,generateMipmaps:!0,minFilter:r,anisotropy:8,depthBuffer:!1}),c=new i(new p(2,2),new o({uniforms:{t:{value:t},px:{value:new a(1/1536,1/864)}},depthTest:!1,vertexShader:`varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0., 1.); }`,fragmentShader:k+`uniform sampler2D t; uniform vec2 px; varying vec2 u;
    void main() { vec3 best = vec3(0.); float low = 1e9; for (int q = 0; q < 4; q++) { vec2 d = vec2(q == 0 || q == 2 ? -1. : 1., q < 2 ? -1. : 1.); vec3 m = vec3(0.), s = vec3(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = texture2D(t, u + d * vec2(i, j) * px).rgb; m += c; s += c * c; } m /= 16.; s = abs(s / 16. - m * m); float v = s.r + s.g + s.b; if (v < low) { low = v; best = m; } }
      gl_FragColor = vec4(print3(best), 1.); }`}));c.frustumCulled=!1;let l=e.getRenderTarget();return e.setRenderTarget(n),e.render(c,new h),e.setRenderTarget(l),c.geometry.dispose(),c.material.dispose(),t.dispose(),n.texture}var F={value:new a(1,1)},I=e=>new o({transparent:!0,depthWrite:!1,side:2,uniforms:{uBrush:A,uInk:{value:e},uRes:F},vertexShader:`
attribute vec3 a, b; attribute float w; uniform vec2 uRes; varying vec3 vS;
void main() {
  vec4 pa = viewMatrix * vec4(a, 1.), pb = viewMatrix * vec4(b, 1.); const float N = .06; if (pa.z > -N && pb.z > -N) { gl_Position = vec4(2., 2., 2., 1.); return; }
  if (pa.z > -N) pa = mix(pa, pb, (pa.z + N) / (pa.z - pb.z)); if (pb.z > -N) pb = mix(pb, pa, (pb.z + N) / (pb.z - pa.z));
  pa.xyz *= 1. - .003 - .005 / length(pa.xyz); pb.xyz *= 1. - .003 - .005 / length(pb.xyz); // lift the ink off the surface
  vec4 ca = projectionMatrix * pa, cb = projectionMatrix * pb, c = mix(ca, cb, position.x); vec2 asp = vec2(uRes.x / uRes.y, 1.), d = (cb.xy / cb.w - ca.xy / ca.w) * asp; d = length(d) < 1e-6 ? vec2(1., 0.) : normalize(d);
  float px = w * projectionMatrix[1][1] / c.w, least = 2.6 / uRes.y; vS = vec3(length(b - a) * position.x + dot(a, vec3(1.7, 2.3, 1.1)), position.y, min(1., px / least)); px = max(px, least);
  c.xy += (vec2(-d.y, d.x) * position.y * .5 + d * (position.x * 2. - 1.) * .4) * px / asp * c.w; gl_Position = c;
}`,fragmentShader:`uniform sampler2D uBrush; uniform vec3 uInk; varying vec3 vS;
void main() { float r = texture2D(uBrush, vec2(vS.x * .9, vS.y * .05 + vS.x * .13)).r - .5, e = abs(vS.y) + r * .9, f = fwidth(vS.y) + .04; gl_FragColor = vec4(uInk, (1. - smoothstep(.86 - f, .86 + f, e)) * vS.z * .94);
  #include <colorspace_fragment>
}`});function L(e,t){let r=new l(new Float32Array(y(e)),7),a=new n;a.setAttribute(`position`,new d([0,-1,0,1,-1,0,1,1,0,0,1,0],3)),a.setIndex([0,1,2,0,2,3]),[`a`,`b`].forEach((e,t)=>a.setAttribute(e,new u(r,3,t*3))),a.setAttribute(`w`,new u(r,1,6)),a.instanceCount=r.count;let o=new i(a,I(t));return o.frustumCulled=!1,o.renderOrder=1,o}function R(n,r,a){let l={open:[],hidden:[],openRed:[],hiddenRed:[]},m=new e,h=new o({side:1,uniforms:{uInk:{value:C}},vertexShader:`void main() { vec4 w = modelMatrix * vec4(position, 1.); w.xyz += normalize(mat3(modelMatrix) * normal) * .0032; gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`uniform vec3 uInk; void main() { gl_FragColor = vec4(uInk, 1.);
#include <colorspace_fragment>
}`}),d=[];n.traverse(e=>e.isMesh&&d.push(e));for(let e of d){let n=e.material.name;if(/^(ink|canvas|glow|glass|frost)$/.test(n)||n===`brass`&&/^(door|awards)/.test(e.userData.hit))continue;let a=l[(r.includes(e)?`hidden`:`open`)+(O[n]===T&&n!==`floor`&&n!==`ceil`?`Red`:``)];if(`_light`in e.geometry.attributes){let t=new i(e.geometry,h);t.matrixAutoUpdate=!1,t.raycast=()=>{},e.add(t)}if(n===`marble_bust_01`)continue;let o=new t(e.geometry,28),c=o.attributes.position;for(let t=0;t<c.count;t++)m.fromBufferAttribute(c,t).applyMatrix4(e.matrixWorld),a.push(m.x,m.y,m.z);o.dispose()}let p=0;for(let[e,t]of Object.entries(l)){if(!t.length)continue;let i=L(t,e.endsWith(`Red`)?new c(b):C);p+=i.geometry.instanceCount,n.parent.add(i),e.startsWith(`hidden`)&&r.push(i)}return{resize(e,t){F.value.set(e,t)},reflect(){},strokes:p}}export{R as finish,N as material,P as mural};