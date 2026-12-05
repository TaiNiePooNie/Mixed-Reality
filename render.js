import {loadCard} from './card.js?v=1.0.0';
import {effects} from './effects.js?v=1.0.0';
import {cameraOrientations} from './calibration.js?v=1.0.0';
import {printLabels} from './panels.js?v=1.0.0';
import {WIDTH,identity,offsetPose,screenBounds} from './geometry.js?v=1.0.0';

const header = '#version 300 es\nprecision highp float;\nprecision highp int;\n';
const quad = `
vec2 quadUV() { return vec2(gl_VertexID & 1, (gl_VertexID >> 1) & 1); }
`;
const fullscreen = quad + `
out vec2 uv;
void main(){
  uv=quadUV();
  gl_Position=vec4(uv*2.-1.,0.,1.);
}`;
const geometry = `
uniform mat4 projection, view, model;
uniform vec3 scale;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
out vec3 local;
out vec3 surfaceNormal;
out float eyeDepth;
void main(){
  local=position;
  surfaceNormal=mat3(model)*normal;
  vec4 eyePoint=view*model*vec4(position*scale,1.);
  eyeDepth=-eyePoint.z;
  gl_Position=projection*eyePoint;
}`;

function program(gl,vertex,fragment) {
  function compile(type,source) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,header+source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const p=gl.createProgram();
  const v=compile(gl.VERTEX_SHADER,vertex),f=compile(gl.FRAGMENT_SHADER,fragment);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
  gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
  const uniforms=new Map();
  return {use:()=>gl.useProgram(p),loc(name){
    if(!uniforms.has(name)) uniforms.set(name,gl.getUniformLocation(p,name));
    return uniforms.get(name);
  }};
}

const sourceShader = `
in vec2 uv;
out vec4 color;
uniform sampler2D cameraTex;
uniform mat2 orientation;
uniform vec2 shift;
uniform int live, fixture;
uniform float zoom;
vec3 scene(vec2 p) {
  vec3 wall=mix(vec3(.15,.23,.22),vec3(.69,.74,.58),p.y);
  vec2 grid=abs(fract(p*vec2(16.,10.)-.5)-.5);
  wall+=.046*(1.-smoothstep(.0,.04,min(grid.x,grid.y)));
  vec2 q=(p-vec2(.31,.53))*vec2(1.48,1.);
  float sphere=length(q);
  vec3 ball=mix(vec3(.55,.14,.12),vec3(1.,.75,.39),clamp(.65-q.x*3.+q.y*2.,0.,1.));
  wall=mix(wall,ball,1.-smoothstep(.127,.131,sphere));
  vec2 rect=abs(p-vec2(.63,.49));
  if(rect.x<.108 && rect.y<.19) {
    float bands=.47+.53*sin((p.x+p.y*.38)*460.);
    wall=mix(vec3(.025,.25,.27),vec3(.52,.9,.80),bands);
  }
  if(p.y<.25) wall=mix(vec3(.1,.13,.12),vec3(.48,.43,.31),.30+.7*step(.5,fract(p.x*19.)));
  if(fixture==1) wall*=.48;
  if(fixture==2) wall*=.72+.28*sin(p.x*720.+p.y*660.);
  return wall;
}
void main() {
  vec2 cameraUV=vec2(.5)+orientation*((uv-shift-vec2(.5))/zoom);
  color=vec4(live==1?texture(cameraTex,clamp(cameraUV,vec2(0.),vec2(1.))).rgb:scene(uv),1.);
}`;

const sensorOcclusion = `
in float eyeDepth;
uniform sampler2D liveDepth;
uniform mat4 depthUV;
uniform float depthScale;
bool hiddenByRoom(vec2 eyeUV) {
  if(depthScale<=0.) return false;
  vec4 uv=depthUV*vec4(eyeUV.x,1.-eyeUV.y,0.,1.);
  vec2 p=uv.xy/uv.w;
  if(any(lessThan(p,vec2(0.))) || any(greaterThan(p,vec2(1.)))) return false;
  float meters=texture(liveDepth,p).r*depthScale;
  return meters>0. && eyeDepth>meters+.015;
}
`;

const peelShader = effects + sensorOcclusion + `
layout(location=0) out vec4 color;
layout(location=1) out vec4 rankColor;
uniform sampler2D lastDepth,lastRank,foreground;
uniform int occlusion;
uniform int first, order;
vec3 encode(int n) { return vec3(n & 255,(n>>8) & 255,(n>>16) & 255)/255.; }
int decode(vec3 value) {
  ivec3 b=ivec3(value*255.+.5);
  return b.x+(b.y<<8)+(b.z<<16);
}
void main() {
  ivec2 at=ivec2(gl_FragCoord.xy);
  if(hiddenByRoom(gl_FragCoord.xy/pixels)) discard;
  if(occlusion==1 && gl_FragCoord.z>=texelFetch(foreground,at,0).r) discard;
  if(first==0) {
    float previous=texelFetch(lastDepth,at,0).r;
    float difference=gl_FragCoord.z-previous;
    if(previous<=0. || difference>1e-7) discard;
    if(abs(difference)<=1e-7 && order>=decode(texelFetch(lastRank,at,0).rgb)) discard;
  }
  color=vec4(clamp(applyEffect(gl_FragCoord.xy/pixels),0.,1.),1.);
  rankColor=vec4(encode(order),1.);
}`;

const visibleShader = sensorOcclusion + `
in vec3 local, surfaceNormal;
out vec4 color;
uniform sampler2D filtered,foreground;
uniform int occlusion;
uniform vec4 viewport;
uniform vec3 baseColor, accent;
uniform int aperture, available, split, housing, highlight;
float flake(vec2 p) { return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main() {
  vec2 uv=(gl_FragCoord.xy-viewport.xy)/viewport.zw;
  if(hiddenByRoom(uv)) discard;
  if(occlusion==1 && gl_FragCoord.z>=texture(foreground,uv).r) discard;
  if(aperture==1){
    if(split==1){
      vec2 d=abs(local.xy/.032);
      if(min(d.x,d.y)<.003 && max(d.x,d.y)<.045){color=vec4(.45,1.,.68,1.);return;}
      if(local.x<0.) discard;
    }
    if(available==0) discard;
    color=texture(filtered,uv);
    return;
  }
  vec3 n=normalize(surfaceNormal);
  float lighting=.52+.48*abs(dot(n,normalize(vec3(-.46,.65,.82))));
  float sheen=pow(abs(dot(n,normalize(vec3(.2,.6,1.)))),12.);
  vec3 metal=sqrt(baseColor);
  if(housing==1){
    vec2 cell=floor(local.xy*20700.+local.z*591.);
    float wear=step(.992,flake(cell))*.58 + step(.997,flake(floor(local.xy*vec2(1600.,30200.))))*.48;
    metal=mix(accent*.72,vec3(.79,.81,.76),clamp(wear,0.,1.));
    metal=mix(metal,accent,.19*abs(n.y));
    metal+=float(highlight)*.16;
  }
  color=vec4(metal*lighting+.14*sheen,1.);
}`;

const overlayVertex = quad + `
uniform mat4 projection,view,model;
uniform vec2 size;
out vec2 uv;
void main(){
  uv=quadUV();
  gl_Position=projection*view*model*vec4((uv-.5)*size,0.,1.);
}`;
const overlayShader = `
in vec2 uv;
out vec4 color;
uniform sampler2D image;
uniform int style, label;
uniform float progress;
void main(){
  if(style==1){
    float angle=fract(atan(uv.x-.5,uv.y-.5)/6.283185);
    float radius=length(uv-.5);
    if(radius>.48 || radius<.39) discard;
    color=angle<=progress?vec4(.82,1.,.53,1.):vec4(.20,.29,.24,1.);
  } else if(style==2){
    color=texture(image,vec2(uv.x,(float(label)+1.-uv.y)/12.));
  } else if(style==3){
    if(length(uv-.5)>.39) discard;
    color=vec4(.83,1.,.64,1.);
  } else {
    color=texture(image,vec2(uv.x,1.-uv.y));
  }
}`;

function makeTexture(gl,width,height,internalFormat,format,type,filter=gl.NEAREST) {
  const texture=gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,internalFormat,width,height,0,format,type,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  return texture;
}
function makeTarget(gl,width,height) {
  const fb=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  const image=makeTexture(gl,width,height,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);
  const rank=makeTexture(gl,width,height,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE);
  const depth=makeTexture(gl,width,height,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,image,0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,rank,0);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth,0);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Could not allocate filter buffer');
  return {fb,image,rank,depth};
}
function drawPart(gl,part) {
  gl.bindVertexArray(part.vao);
  const indices=part.indices;
  gl.drawElements(gl.TRIANGLES,indices.count,indices.componentType,indices.byteOffset || 0);
}
function sphereGeometry(gl) {
  const vertices=[];
  const point=(i,j)=>{
    const u=i/12*Math.PI*2,v=j/8*Math.PI;
    return [Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u)];
  };
  for(let i=0;i<12;i++) for(let j=0;j<8;j++){
    vertices.push(...point(i,j),...point(i+1,j),...point(i+1,j+1),
      ...point(i,j),...point(i+1,j+1),...point(i,j+1));
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindVertexArray(null);
  return {vao,count:vertices.length/3};
}
const gridSize=16;
function overlapDepth(cards) {
  const bins=new Uint32Array(gridSize*gridSize);
  let layers=0;
  for(const {bounds:[x0,y0,x1,y1]} of cards) {
    for(let y=Math.floor(y0*gridSize);y<Math.ceil(y1*gridSize);y++){
      for(let x=Math.floor(x0*gridSize);x<Math.ceil(x1*gridSize);x++){
        layers=Math.max(layers,++bins[y*gridSize+x]);
      }
    }
  }
  return layers;
}

export class Renderer {
  async load(gl) {
    this.gl=gl;
    this.source=program(gl,fullscreen,sourceShader);
    this.peel=program(gl,geometry,peelShader);
    this.visible=program(gl,geometry,visibleShader);
    this.depth=program(gl,geometry,"void main(){}");
    this.overlay=program(gl,overlayVertex,overlayShader);
    this.parts=await loadCard(gl);
    this.aperture=this.parts.find(part=>part.aperture);
    this.sphere=sphereGeometry(gl);
    this.planeBuffer=gl.createBuffer();
    this.planeArray=gl.createVertexArray();
    gl.bindVertexArray(this.planeArray);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.planeBuffer);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
    gl.bindVertexArray(null);
    this.labels=this.upload(printLabels());
    this.panelTextures=new WeakMap();
    return this;
  }
  tex(index,texture) {
    const gl=this.gl;
    gl.activeTexture(gl.TEXTURE0+index);
    gl.bindTexture(gl.TEXTURE_2D,texture);
  }
  upload(canvas,existing) {
    const gl=this.gl;
    const texture=existing || makeTexture(gl,1,1,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
    return texture;
  }
  resize(width,height) {
    if(width===this.width && height===this.height) return;
    const gl=this.gl;
    for(const target of this.targets || []) {
      gl.deleteTexture(target.image);gl.deleteTexture(target.rank);gl.deleteTexture(target.depth);
      gl.deleteFramebuffer(target.fb);
    }
    if(this.occlusion){
      gl.deleteTexture(this.occlusion.texture);
      gl.deleteFramebuffer(this.occlusion.fb);
      this.occlusion=null;
    }
    this.width=width;this.height=height;
    this.targets=[makeTarget(gl,width,height),makeTarget(gl,width,height)];
    this.bufferBytes=width*height*24;
  }
  matrices(p,projection,view,model,scale) {
    const gl=this.gl;
    gl.uniformMatrix4fv(p.loc('projection'),false,projection);
    gl.uniformMatrix4fv(p.loc('view'),false,view);
    gl.uniformMatrix4fv(p.loc('model'),false,model);
    gl.uniform3fv(p.loc('scale'),scale);
  }
  uploadDepth(info,format) {
    if(!info) return null;
    const gl=this.gl;
    const count=info.width*info.height;
    let samples;
    if(format==='float32' && info.data.byteLength===count*4) samples=new Float32Array(info.data);
    if((format==='luminance-alpha'||format==='unsigned-short') && info.data.byteLength===count*2) {
      if(this.depthSamples?.length!==count) this.depthSamples=new Float32Array(count);
      this.depthSamples.set(new Uint16Array(info.data));
      samples=this.depthSamples;
    }
    if(!samples) return null;
    this.tex(4,this.depthImage || null);
    if(!this.depthImage) this.depthImage=makeTexture(gl,1,1,gl.R32F,gl.RED,gl.FLOAT);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,info.width,info.height,0,gl.RED,gl.FLOAT,samples);
    return {image:this.depthImage,matrix:info.normDepthBufferFromNormView.matrix,scale:info.rawValueToMeters};
  }
  bindDepth(program,depth) {
    const gl=this.gl;
    this.tex(4,depth?.image || null);
    gl.uniform1i(program.loc('liveDepth'),4);
    gl.uniform1f(program.loc('depthScale'),depth?.scale || 0);
    if(depth) gl.uniformMatrix4fv(program.loc('depthUV'),false,depth.matrix);
  }
  foreground(eye,occluders,room) {
    const gl=this.gl;
    if(!this.occlusion) {
      this.tex(3,null);
      const texture=makeTexture(gl,this.width,this.height,gl.DEPTH_COMPONENT24,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT);
      const fb=gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,texture,0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Could not allocate occlusion buffer');
      this.occlusion={fb,texture};
      this.bufferBytes+=this.width*this.height*4;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.occlusion.fb);
    gl.viewport(0,0,this.width,this.height);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const p=this.depth;
    p.use();
    if(occluders.length) {
      gl.bindVertexArray(this.sphere.vao);
      for(const {matrix,size} of occluders) {
        this.matrices(p,eye.projection,eye.view,matrix,size);
        gl.drawArrays(gl.TRIANGLES,0,this.sphere.count);
      }
    }
    if(room?.length) {
      gl.bindVertexArray(this.planeArray);
      gl.bindBuffer(gl.ARRAY_BUFFER,this.planeBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,room,gl.STREAM_DRAW);
      this.matrices(p,eye.projection,eye.view,identity,[1,1,1]);
      gl.drawArrays(gl.TRIANGLES,0,room.length/3);
    }
    gl.bindVertexArray(null);
    return this.occlusion.texture;
  }
  compose(eye,items,layers,foreground,liveDepth) {
    const gl=this.gl;
    const {projection,view,texture,desktop,fixture,shift,orientation,zoom,time}=eye;
    const {width,height}=this;
    const [base,temp]=this.targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER,base.fb);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.viewport(0,0,width,height);
    gl.disable(gl.DEPTH_TEST);
    const src=this.source;
    src.use();
    this.tex(0,texture || null);
    gl.uniform1i(src.loc('cameraTex'),0);
    gl.uniform1i(src.loc('live'),desktop?0:1);
    gl.uniform1i(src.loc('fixture'),fixture || 0);
    gl.uniform2fv(src.loc('shift'),shift || [0,0]);
    gl.uniformMatrix2fv(src.loc('orientation'),false,cameraOrientations[orientation || 0].matrix);
    gl.uniform1f(src.loc('zoom'),zoom || 1);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    let read=base, write=temp;
    const p=this.peel;
    p.use();
    this.bindDepth(p,liveDepth);
    gl.uniform2f(p.loc('pixels'),width,height);
    gl.uniform1f(p.loc('time'),time);
    gl.uniform1i(p.loc('previousImage'),0);
    gl.uniform1i(p.loc('lastDepth'),1);
    gl.uniform1i(p.loc('lastRank'),2);
    gl.uniform1i(p.loc('foreground'),3);
    gl.uniform1i(p.loc('occlusion'),Number(Boolean(foreground)));
    this.tex(3,foreground);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.GEQUAL);
    gl.clearDepth(0);
    for(let layer=0;layer<layers;layer++){
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read.fb);
      gl.readBuffer(gl.COLOR_ATTACHMENT0);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,write.fb);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
      gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
      gl.clearBufferfv(gl.COLOR,1,[0,0,0,0]);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      this.tex(0,read.image);this.tex(1,read.depth);this.tex(2,read.rank);
      gl.uniform1i(p.loc('first'),Number(layer===0));
      gl.enable(gl.SCISSOR_TEST);
      for(const {card,bounds,order} of items) {
        const [x0,y0,x1,y1]=bounds;
        const x=Math.floor(x0*width),y=Math.floor(y0*height);
        gl.scissor(x,y,Math.ceil(x1*width)-x,Math.ceil(y1*height)-y);
        this.matrices(p,projection,view,card.matrix,[6.25,6.25,6.25]);
        gl.uniform1i(p.loc('order'),order);
        gl.uniform1i(p.loc('effect'),card.preset.index);
        gl.uniform1i(p.loc('variant'),card.variant);
        gl.uniform2fv(p.loc('settings'),card.values);
        drawPart(gl,this.aperture);
      }
      gl.disable(gl.SCISSOR_TEST);
      [read,write]=[write,read];
    }
    gl.clearDepth(1);
    gl.depthFunc(gl.LESS);
    return read.image;
  }
  overlayAt(eye,matrix,width,height,style,texture=null,label=0,progress=0) {
    const gl=this.gl,p=this.overlay;
    p.use();
    this.matrices(p,eye.projection,eye.view,matrix,[1,1,1]);
    gl.uniform2f(p.loc('size'),width,height);
    gl.uniform1i(p.loc('style'),style);
    gl.uniform1i(p.loc('label'),label);
    gl.uniform1f(p.loc('progress'),progress);
    this.tex(0,texture);
    gl.uniform1i(p.loc('image'),0);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  }
  render(eye,cards,{panels=[],pointers=[],occluders=[],room=null,highlights=new Map(),calibrationPanel}={}) {
    const gl=this.gl;
    const {projection,view,viewport,framebuffer,desktop,texture,split}=eye;
    const visible=[];
    cards.forEach((card,index)=>{
      const bounds=screenBounds(projection,view,card.matrix);
      if(bounds) visible.push({card,bounds,order:index+1});
    });
    const scene=desktop || (texture && visible.length);
    const needsOcclusion=visible.length && (occluders.length || room?.length);
    const layers=scene && !split?overlapDepth(visible):0;
    if(scene || needsOcclusion) {
      const budget=desktop || layers<=4?1024:layers<=9?768:576;
      const ratio=Math.min(1,budget/Math.max(viewport[2],viewport[3]));
      this.tex(0,null);
      this.resize(Math.max(1,Math.round(viewport[2]*ratio)),Math.max(1,Math.round(viewport[3]*ratio)));
    }
    const liveDepth=visible.length?this.uploadDepth(eye.depth,eye.depthFormat):null;
    const foreground=needsOcclusion?this.foreground(eye,occluders,room):null;
    const filtered=scene?this.compose(eye,visible,layers,foreground,liveDepth):null;
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
    gl.viewport(...viewport);
    if(desktop) {
      gl.disable(gl.DEPTH_TEST);
      this.source.use();
      gl.uniform1i(this.source.loc('live'),0);
      gl.uniform1i(this.source.loc('fixture'),eye.fixture || 0);
      this.tex(0,null);
      gl.bindVertexArray(null);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    gl.enable(gl.DEPTH_TEST);
    const p=this.visible;
    p.use();
    this.bindDepth(p,liveDepth);
    gl.uniform4fv(p.loc('viewport'),viewport);
    gl.uniform1i(p.loc('available'),Number(Boolean(filtered)));
    gl.uniform1i(p.loc('filtered'),0);
    gl.uniform1i(p.loc('split'),Number(Boolean(split)));
    this.tex(0,filtered);
    this.tex(3,foreground);
    gl.uniform1i(p.loc('foreground'),3);
    gl.uniform1i(p.loc('occlusion'),Number(Boolean(foreground)));
    for(const {card} of visible) {
      const hover=highlights.get(card);
      this.matrices(p,projection,view,card.matrix,[6.25,6.25,6.25]);
      gl.uniform3fv(p.loc('accent'),card.preset.rgb);
      gl.uniform1i(p.loc('highlight'),Number(Boolean(hover?.hover)));
      for(const part of this.parts){
        if(card.preset.index!==0 && part.name.startsWith('TXT_')) continue;
        gl.uniform3fv(p.loc('baseColor'),part.color.slice(0,3));
        gl.uniform1i(p.loc('aperture'),Number(part.aperture));
        gl.uniform1i(p.loc('housing'),Number(part.name==='Model02_Base.002'));
        drawPart(gl,part);
      }
    }
    for(const {card} of visible) {
      this.overlayAt(eye,offsetPose(card.matrix,0,-.091,.0025),WIDTH*.94,.013,2,this.labels,card.preset.index);
      const progress=highlights.get(card)?.progress;
      if(progress>0) this.overlayAt(eye,offsetPose(card.matrix,.076,-.068,.006),.028,.028,1,null,0,progress);
    }
    for(const panel of panels) {
      let entry=this.panelTextures.get(panel);
      if(entry?.revision!==panel.revision) {
        this.tex(0,entry?.texture || null);
        entry={texture:this.upload(panel.canvas,entry?.texture),revision:panel.revision};
        this.panelTextures.set(panel,entry);
      }
      this.overlayAt(eye,panel.matrix,panel.width,panel.height,0,entry.texture);
    }
    for(const point of pointers) this.overlayAt(eye,point,.009,.009,3);
    if(calibrationPanel) this.overlayAt(eye,calibrationPanel.matrix,.36,.086,0,calibrationPanel.texture);
  }
}
