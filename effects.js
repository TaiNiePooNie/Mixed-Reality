export const effects = `
uniform sampler2D previousImage;
uniform vec2 pixels, settings;
uniform int effect, variant;
uniform float time;
vec3 imageAt(vec2 uv) { return texture(previousImage,clamp(uv,vec2(0.),vec2(1.))).rgb; }
float luma(vec3 c) { return dot(c,vec3(.2126,.7152,.0722)); }
float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
vec3 ramp(vec3 a,vec3 b,vec3 c,float value) {
  return mix(mix(a,b,smoothstep(0.,.55,value)),c,smoothstep(.55,1.,value));
}
float edges(vec2 uv,float radius) {
  vec2 stepUV=radius/pixels;
  float x=luma(imageAt(uv+vec2(stepUV.x,0.)))-luma(imageAt(uv-vec2(stepUV.x,0.)));
  float y=luma(imageAt(uv+vec2(0.,stepUV.y)))-luma(imageAt(uv-vec2(0.,stepUV.y)));
  return length(vec2(x,y));
}
float glyph(int i,vec2 local) {
  const uint bits[8]=uint[8](0u,2u,146u,1710u,14835u,23405u,31599u,32767u);
  ivec2 cell=ivec2(clamp(local,vec2(0.),vec2(.999))*vec2(3,5));
  return float((bits[i] >> uint(cell.y*3+cell.x)) & 1u);
}
vec3 applyEffect(vec2 uv) {
  vec3 c=imageAt(uv);
  float l=luma(c);
  float a=settings.x,b=settings.y;
  if(effect==0) {
    l=clamp((l-.5)*mix(.65,1.35,a)+.5+(b-.5)*.24,0.,1.);
    float ink=floor(min(sqrt(l),.9999)*6.)/5.;
    if(variant==1) ink=1.-ink;
    if(variant==2) ink=1.-clamp(l/.287009,0.,1.);
    if(variant==3) ink=clamp((l-.637463)/(.957704-.637463),0.,1.);
    return vec3(.08+.85*ink);
  }
  if(effect==1) {
    vec2 grid=pixels/mix(6.,24.,a);
    if(variant==1) grid*=1.34;
    grid=max(floor(grid*vec2(1.,.72)),vec2(1.));
    vec2 cell=uv*grid;
    float ink=luma(imageAt((floor(cell)+.5)/grid));
    int value=int(clamp((ink-.5)*mix(.65,1.65,b)+.5,0.,.9999)*8.);
    float mark=glyph(value,fract(cell));
    return variant==2?mix(vec3(.83,.79,.69),vec3(.08,.07,.06),mark):mix(vec3(.06,.046,.039),vec3(1.,.73,.42),mark);
  }
  if(effect==2) {
    vec2 cell=floor(uv*vec2(18.,variant==1?80.:32.));
    float jump=hash(vec2(cell.y,floor(time*(3.+15.*b))));
    float dx=mix(.001,.043,a);
    float tear=variant==0?0.:(jump>.71?(jump-.5)*dx*2.:0.);
    if(variant==2) tear*=step(.5,hash(cell));
    vec2 shifted=uv+vec2(tear,0.);
    return vec3(imageAt(shifted+vec2(dx*.5,0.)).r,imageAt(shifted).g,imageAt(shifted-vec2(dx*.5,0.)).b);
  }
  if(effect==3) {
    float wave=variant==2?sin(uv.y*60.+time*5.)*.014*b:0.;
    vec2 q=uv+vec2(wave,0.);
    float bleed=mix(.001,.012,b)*(variant==1?1.7:1.);
    vec3 rgb=vec3(imageAt(q+vec2(bleed,0.)).r,imageAt(q).g,imageAt(q-vec2(bleed,0.)).b);
    float scan=.5+.5*cos(uv.y*pixels.y*2.094);
    float mask=.86+.14*cos((uv.x*pixels.x+vec3(0.,1.,2.))*2.094).r;
    return rgb*mix(1.,.56,scan*a)*(variant==0?mask:1.)+.04;
  }
  if(effect==4) {
    vec2 grid=max(pixels/mix(2.,16.,a),vec2(1.));
    float tone=luma(imageAt((floor(uv*grid)+.5)/grid));
    tone=floor(clamp(tone+(b-.5)*.6,0.,.9999)*4.)/3.;
    if(variant==2) tone=1.-tone;
    return mix(vec3(.075,.16,.09),variant==1?vec3(.79,.83,.63):vec3(.62,.73,.32),tone);
  }
  if(effect==5) {
    float value=clamp((l-.5)*mix(.62,2.1,b)+.5+(a-.5)*.46,0.,1.);
    if(variant==1) return vec3(value);
    if(variant==2) return ramp(vec3(.02,.09,.22),vec3(.12,.65,.82),vec3(.9,1.,.86),value);
    return ramp(vec3(.07,.016,.19),vec3(.98,.15,.13),vec3(1.,.94,.41),value);
  }
  if(effect==6) {
    vec2 grid=max(pixels/mix(4.,17.,a),vec2(1.));
    vec2 cell=uv*grid;
    float dot1=1.-smoothstep(.1,.53,length(fract(cell)-.5)+(l-.5)*.62);
    float dot2=1.-smoothstep(.1,.5,length(fract(cell+vec2(.2+b*.35,variant==2?.43:.19))-.5)+(c.g-.5)*.65);
    vec3 paper=vec3(.95,.88,.74);
    vec3 ink=mix(paper,vec3(.77,.18,.27),dot1);
    return variant==1?ink:mix(ink,ink*vec3(.17,.61,.57),dot2*.72);
  }
  if(effect==7 || effect==8) {
    float e=edges(uv,mix(1.,4.,a)*(variant==1?1.6:1.));
    float line=smoothstep(.04+b*.25,.13+b*.34,e);
    if(effect==7){
      vec2 dots=fract(uv*pixels/6.)-.5;
      float shade=variant==2?(1.-smoothstep(.16,.3,length(dots)))*(1.-l)*.6:0.;
      return mix(vec3(.96,.95,.90),vec3(.055,.058,.07),max(line,shade));
    }
    vec2 lines=fract(uv*mix(12.,60.,b));
    float grid=step(.965,max(lines.x,lines.y))*(variant==2?.52:.17);
    return variant==1?mix(vec3(.78,.93,.95),vec3(.045,.17,.33),line+grid*(1.-line))
      :mix(vec3(.035,.16,.31),vec3(.48,.95,1.),max(line,grid));
  }
  if(effect==9) {
    float noise=(hash(floor(uv*pixels*.7)+floor(time*13.))-.5)*b*(variant==2?.49:.18);
    float gain=clamp(l*mix(.85,2.95,a)+noise,0.,1.);
    float falloff=1.-.52*dot(uv-.5,uv-.5);
    return (variant==1?vec3(.88,.91,.94):vec3(.32,1.,.46))*gain*falloff;
  }
  if(effect==10) {
    vec2 p=uv-.5;
    p.x*=pixels.x/pixels.y;
    float wedges=floor(mix(3.,12.,a));
    float angle=atan(p.y,p.x);
    float arc=6.283185/wedges;
    angle=variant==1?mod(angle,arc):abs(mod(angle+arc*.5,arc)-arc*.5);
    vec2 q=length(p)*vec2(cos(angle),sin(angle));
    q.x*=pixels.y/pixels.x;
    q=q+.5;
    float dx=(variant==2?.048:.014)*b;
    return vec3(imageAt(q+vec2(dx,0.)).r,imageAt(q).g,imageAt(q-vec2(dx,0.)).b);
  }
  float contour=smoothstep(.05,.4,edges(uv,mix(1.,4.,a)));
  float density=clamp((1.-l)*mix(.64,1.36,b),0.,1.);
  if(variant==1) density=mix(density*.48,1.,contour);
  if(variant==2) density=floor(density*6.)/5.;
  return ramp(vec3(.025,.075,.105),vec3(.26,.65,.73),vec3(.88,1.,.97),density);
}
`;
