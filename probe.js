import {Alignment, cameraOrientations, neutral, readCalibration, clearCalibration, instructionTexture} from './calibration.js?v=0.2.1';
import {loadCard} from './card.js?v=0.2.1';
import {openRoomCamera} from './camera.mjs?v=0.2.1';
const canvas = document.querySelector('canvas');
const report = document.querySelector('#report');
const enter = document.querySelector('#enter');
const scene = document.querySelector('#scene');
const mode = document.querySelector('#mode');
const gl = canvas.getContext('webgl2', {alpha:true, antialias:true});
const identity = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
let calibration=readCalibration();
const align=document.querySelector('#align');
document.querySelector('#reset').onclick=()=>{
  calibration=neutral();
  try { clearCalibration(); status('Alignment reset'); }
  catch { status('Alignment reset for this page'); }
};
let variant = 0;
let lastReport = '';

function shader(type, source) {
  const part = gl.createShader(type);
  gl.shaderSource(part, source);
  gl.compileShader(part);
  if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(part));
  return part;
}

async function renderer() {
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
    uniform mat4 projection, view, model;
    uniform vec2 size;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    uniform int background;
    out vec2 facePosition;
    out vec3 surfaceNormal;
    void main(){
      vec2 local=vec2(gl_VertexID & 1, gl_VertexID >> 1);
      facePosition=background==2 ? local : position.xy/.032;
      surfaceNormal=mat3(model)*normal;
      vec3 point=background==1 ? vec3((local-.5)*size,0.) : position*vec3(size,size.x)/.032;
      if(background==2) point=vec3((local-.5)*vec2(.31,.059)+vec2(0.,.144),0.);
      gl_Position=projection*view*model*vec4(point,1.);
    }`));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    precision highp int;
    uniform sampler2D cameraTex, instructions;
    uniform vec2 shift;
    uniform mat2 cameraOrientation;
    uniform int split;
    in vec2 facePosition;
    uniform vec4 viewport;
    uniform int live, background, fixture, tone;
    uniform vec4 baseColor;
    uniform int aperture;
    in vec3 surfaceNormal;
    out vec4 color;
    vec3 sampleFixture(vec2 uv){
      float bars=.5+.5*sin(uv.x*50.+uv.y*8.);
      vec3 c=mix(vec3(.09,.20,.18),vec3(.88,.77,.48),uv.x*.55+bars*.45);
      if(fixture==0) c=.38+.62*c;
      if(fixture==1) c=.05+.45*c;
      if(fixture==2) c*=.64+.36*step(.5,fract(uv.y*72.));
      return c;
    }
    void main(){
      vec2 uv=(gl_FragCoord.xy-viewport.xy)/viewport.zw;
      if(background==2){color=texture(instructions,vec2(facePosition.x,1.-facePosition.y));return;}
      vec2 cameraUV=vec2(.5)+cameraOrientation*(uv-shift-vec2(.5));
      vec3 source=live==1?texture(cameraTex,clamp(cameraUV,0.,1.)).rgb:sampleFixture(uv);
      if(background==1){color=vec4(source,1.);return;}
      if(aperture==0){
        vec3 n=normalize(surfaceNormal);
        float diffuse=.42+.58*abs(dot(n,normalize(vec3(-.4,.7,.8))));
        float sheen=pow(abs(dot(n,normalize(vec3(.2,.6,1.)))),12.);
        color=vec4(sqrt(baseColor.rgb)*diffuse+.15*sheen,1.);
        return;
      }
      if(split==1){
        vec2 d=abs(facePosition);
        if(min(d.x,d.y)<.003 && max(d.x,d.y)<.042){color=vec4(.3,1.,.7,1.);return;}
        if(facePosition.x<0.) discard;
      }
      if(live==2) discard;
      if(split==1){color=vec4(source,1.);return;}
      float luminance=clamp(dot(source,vec3(.2126,.7152,.0722)),0.,1.);
      float l=sqrt(luminance);
      float ink=floor(min(l,.9999)*6.)/5.;
      if(tone==1) ink=1.-ink;
      // Endpoints recovered from both ColorBand blocks in E-Ink_Manual.
      if(tone==2) ink=1.-clamp(luminance/.287009,0.,1.);
      if(tone==3) ink=clamp((luminance-.637463)/(.957704-.637463),0.,1.);
      color=vec4(vec3(.08+.85*ink),1.);
    }`));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const parts=await loadCard(gl);
  gl.uniform1i(gl.getUniformLocation(program,"instructions"),1);
  const u = name => gl.getUniformLocation(program,name);
  const loc = Object.fromEntries('projection view model size viewport live background fixture tone baseColor aperture shift split cameraOrientation'.split(' ').map(k=>[k,u(k)]));
  return function draw(projection, view, model, size, vp, live, background=false, shift=[0,0], split=false, orientation=0) {
    gl.uniform2fv(loc.shift,shift);
    gl.uniformMatrix2fv(loc.cameraOrientation,false,cameraOrientations[orientation].matrix);
    gl.uniform1i(loc.split,Number(split));
    gl.viewport(...vp);
    for(const [key,value] of Object.entries({projection,view,model})) gl.uniformMatrix4fv(loc[key],false,value);
    gl.uniform2fv(loc.size,size);
    gl.uniform4fv(loc.viewport,vp);
    for(const [key,value] of Object.entries({live,background,fixture:scene.selectedIndex,tone:variant})) gl.uniform1i(loc[key],Number(value));
    if(background){
      gl.disable(gl.DEPTH_TEST);
      gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      return;
    }
    gl.enable(gl.DEPTH_TEST);
    for(const part of parts){
      gl.bindVertexArray(part.vao);
      gl.uniform1i(loc.aperture,Number(part.aperture));
      gl.uniform4fv(loc.baseColor,part.color);
      const indices=part.indices;
      gl.drawElements(gl.TRIANGLES,indices.count,indices.componentType,indices.byteOffset || 0);
    }
    gl.bindVertexArray(null);
  };
}

let draw;
function cycle(){
  variant=(variant+1)%4;
  mode.textContent=["Tone · Paper","Tone · Inverse","Tone · Shadow ramp","Tone · Highlight ramp"][variant];
}
function preview(){
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  const vp=[0,0,canvas.width,canvas.height];
  draw(identity,identity,identity,[2,2],vp,false,true);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  const projection=new Float32Array(identity);
  projection[10]=-1;
  draw(projection,identity,identity,[.9,1.35],vp,false);
}
function status(message){
  if(message!==lastReport){lastReport=message;report.textContent=message;}
}

const feed=document.querySelector('#feed');
const video=document.createElement('video');
video.muted=true;
video.playsInline=true;
let stream=null;
let videoTexture=null;
let uploadedTime=-1;
function stopFeed(){
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;
  video.srcObject=null;
  uploadedTime=-1;
  feed.textContent='Enable headset camera';
}
window.addEventListener('pagehide',stopFeed);
feed.onclick=async()=>{
  if(stream){stopFeed();status('Headset camera stopped');return;}
  feed.disabled=true;
  const enterDisabled=enter.disabled;
  const alignDisabled=align.disabled;
  align.disabled=true;
  enter.disabled=true;
  try{
    stream=await openRoomCamera(navigator.mediaDevices);
    video.srcObject=stream;
    await video.play();
    feed.textContent='Stop headset camera';
    status('Environment camera enabled · select Test room camera');
  }catch(error){
    stopFeed();
    status('Environment camera · '+error.name+' · '+error.message);
  }finally{feed.disabled=false;enter.disabled=enterDisabled;align.disabled=alignDisabled;}
};
function mediaTexture(){
  if(!stream?.active || video.readyState<2) return null;
  gl.activeTexture(gl.TEXTURE0);
  if(!videoTexture){
    videoTexture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,videoTexture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  }
  if(uploadedTime!==video.currentTime){
    gl.bindTexture(gl.TEXTURE_2D,videoTexture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
    uploadedTime=video.currentTime;
  }
  return videoTexture;
}

async function start(calibrate=false){
  const alignment=calibrate ? new Alignment(calibration) : null;
  align.disabled=true;
  enter.disabled=true;
  let session;
  let result='Waiting for camera frames.';
  try {
    session=await navigator.xr.requestSession('immersive-ar',{optionalFeatures:['camera-access']});
    session.addEventListener('end',()=>{
      enter.disabled=false;
      align.disabled=false;
      stopFeed();
      preview();
      status(result+'\n'+navigator.userAgent);
    },{once:true});
    await gl.makeXRCompatible();
    const layer=new XRWebGLLayer(session,gl,{alpha:true});
    session.updateRenderState({baseLayer:layer});
    const space=await session.requestReferenceSpace('local');
    const viewerSpace=calibrate ? await session.requestReferenceSpace('viewer') : null;
    const cameraGranted=session.enabledFeatures?.includes('camera-access');
    const canSample=cameraGranted!==false && typeof globalThis.XRWebGLBinding?.prototype.getCameraImage==='function';
    const binding=canSample ? new XRWebGLBinding(session,gl) : null;
    result='Immersive AR started · waiting for a tracked view';
    const panel=alignment && instructionTexture(gl,session);
    let anchor=null;
    let finished=false;
    session.addEventListener('select',event=>{
      if(!alignment){cycle();return;}
      if(alignment.confirm(event,space,viewerSpace)){
        calibration=alignment.profile;
        finished=true;
        result=alignment.persisted?'Eye alignment saved':'Eye alignment applied for this page';
        session.end();
      }
    });
    let sawGrip=false;
    function render(time,frame){
      if(finished) return;
      try{
        const pose=frame.getViewerPose(space);
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if(!pose && alignment) alignment.ready=false;
        if(pose){
          const controller=Array.from(session.inputSources).find(s=>s.gripSpace);
          const grip=controller && frame.getPose(controller.gripSpace,space);
          const model=grip && new Float32Array(grip.transform.matrix);
          sawGrip ||= Boolean(grip);
          const eyes=[];
          if(model) for(let row=0;row<3;row++) model[12+row]+=.09*model[4+row]-.07*model[8+row];
          if(alignment && !anchor){
            anchor=new Float32Array(pose.transform.matrix);
            for(let i=0;i<3;i++) anchor[12+i]-=.55*anchor[8+i];
          }
          const target=anchor || model;
          const images=pose.views.map(eye=>{
            const camera=binding && eye.camera;
            const raw=camera && binding.getCameraImage(camera);
            const texture=raw || mediaTexture();
            eyes.push(eye.eye+' '+(raw?camera.width+'×'+camera.height:texture?'shared environment video':'no camera texture'));
            return {eye,texture,raw};
          });
          if(alignment){
            alignment.ready=['left','right'].every(side=>images.some(x=>x.eye.eye===side && x.texture));
            alignment.source=images.every(x=>x.raw)?'Per-view WebXR':images.every(x=>x.texture && !x.raw)?'Shared camera':images.some(x=>x.texture)?'Mixed sources':'No camera';
            alignment.update(time,session.inputSources);
            const orientation=alignment.profile.orientations[alignment.eye] ?? 0;
            panel(alignment.stage,alignment.source,alignment.ready,cameraOrientations[orientation].label);
          }
          for(const {eye,texture} of images){
            if(!target) continue;
            const v=layer.getViewport(eye);
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D,texture || null);
            const vp=[v.x,v.y,v.width,v.height];
            const {offsets,orientations}=alignment?.profile || calibration;
            draw(eye.projectionMatrix,eye.transform.inverse.matrix,target,[.20,.20],vp,
              texture ? 1 : 2,false,offsets[eye.eye],Boolean(alignment),orientations[eye.eye]);
            if(alignment) draw(eye.projectionMatrix,eye.transform.inverse.matrix,target,[1,1],vp,0,2);
          }
          result='Immersive AR started · '+(cameraGranted===false?'camera-access not granted · ':'')+eyes.join(' · ')+(sawGrip?' · grip observed':' · waiting for controller grip');
          status(result);
        }
        session.requestAnimationFrame(render);
      }catch(error){result=error.name+' · '+error.message;session.end();}
    }
    session.requestAnimationFrame(render);
  }catch(error){
    result=error.name+' · '+error.message;
    stopFeed();
    if(session) await session.end();
    status(result+'\n'+navigator.userAgent);
    enter.disabled=false;
    align.disabled=false;
  }
}
try{
  if(!gl) throw Error('WebGL 2 unavailable');
  draw=await renderer();
  preview();
  scene.onchange=preview;
  mode.onclick=()=>{cycle();preview();};
  enter.onclick=()=>start();
  align.onclick=()=>start(true);
  if(!navigator.xr || !(await navigator.xr.isSessionSupported('immersive-ar'))){
    enter.disabled=true;
    status('Desktop fixture · immersive AR unavailable here');
  }else{align.disabled=false;}
}catch(error){status(error.message);enter.disabled=true;}
