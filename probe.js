import {Alignment,cameraOrientations,neutral,readCalibration,clearCalibration,instructionTexture} from './calibration.js?v=1.0.0';
import {openRoomCamera} from './camera.mjs?v=1.0.0';
import {Game} from './play.js?v=1.0.0';
import {Renderer} from './render.js?v=1.0.0';
import {readPreferences,savePreferences} from './feedback.js?v=1.0.0';
import {desktopApp} from './desktop.js?v=1.0.0';
import {newCard} from './deck.js?v=1.0.0';
import {add,facePose,offsetPose,planeVertices,scale} from './geometry.js?v=1.0.0';

const canvas=document.querySelector('canvas');
const report=document.querySelector('#report');
const enter=document.querySelector('#enter');
const align=document.querySelector('#align');
const feed=document.querySelector('#feed');
const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
const settings=readPreferences();
const game=new Game(settings);
const desktop=new Game(settings);
const paintDesktop=desktopApp(canvas,desktop,document.querySelector('#scene'));
const renderer=new Renderer();
let calibration=readCalibration();
let xrAvailable=false;
let xrBusy=false;

function status(message) { if(report.textContent!==message) report.textContent=message; }
function updateButtons() { enter.disabled=align.disabled=!xrAvailable || xrBusy || feed.disabled; }

document.querySelector('#reset').onclick=()=>{
  calibration=neutral();
  try { clearCalibration();status('Eye alignment reset.'); }
  catch { status('Eye alignment reset for this page.'); }
};
const dialog=document.querySelector('#prefs');
const options=document.querySelector('#options');
for(const key of ['volume','vibration','mute','reduced']){
  const input=document.getElementById(key);
  input.oninput=()=>{
    settings[key]=input.type==='checkbox'?input.checked:Number(input.value);
    savePreferences(settings);
  };
}
options.onclick=()=>{
  desktop.feedback.unlock();
  for(const key of ['volume','vibration','mute','reduced']){
    const input=document.getElementById(key);
    if(input.type==='checkbox') input.checked=settings[key];
    else input.value=settings[key];
  }
  dialog.showModal();
  options.setAttribute('aria-expanded','true');
};
dialog.addEventListener('close',()=>options.setAttribute('aria-expanded','false'));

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
  if(stream){stopFeed();status('Headset camera stopped.');return;}
  feed.disabled=true;updateButtons();
  try{
    stream=await openRoomCamera(navigator.mediaDevices);
    video.srcObject=stream;
    await video.play();
    feed.textContent='Stop headset camera';
    status('Headset camera enabled. Enter mixed reality or calibrate your eyes.');
  }catch(error){
    stopFeed();
    status('Environment camera · '+error.name+' · '+error.message);
  }finally{feed.disabled=false;updateButtons();}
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
  if(xrBusy) return;
  xrBusy=true;updateButtons();
  game.feedback.unlock();
  const alignment=calibrate?new Alignment(calibration):null;
  let session,finished=false;
  let result='Waiting for camera frames.';
  let lastTime=null,frames=0,frameMs=0,worst=0,workMs=0,pile=0,peakBuffers=0;
  try {
    session=await navigator.xr.requestSession('immersive-ar',
      {optionalFeatures:['camera-access','local-floor','hand-tracking','plane-detection','depth-sensing'],
        depthSensing:{usagePreference:['cpu-optimized'],dataFormatPreference:['float32','unsigned-short','luminance-alpha']}});
    session.addEventListener('end',()=>{
      finished=true;xrBusy=false;
      game.cancelInputs();stopFeed();updateButtons();
      if(frames>2 && !alignment) {
        result+='\n'+pile+' peak cards · '+(frameMs/(frames-1)).toFixed(1)+' ms avg frame interval · '+
          worst.toFixed(1)+' ms max · '+(workMs/frames).toFixed(1)+' ms avg CPU work';
        result+=' · '+(peakBuffers/(1024*1024)).toFixed(1)+' MiB peak render buffers';
        if(session.frameRate) result+=' · '+session.frameRate+' Hz display target';
      }
      status(result);
    },{once:true});
    await gl.makeXRCompatible();
    const layer=new XRWebGLLayer(session,gl,{alpha:true,depth:true});
    session.updateRenderState({baseLayer:layer});
    let space,floorSpace=true;
    try{space=await session.requestReferenceSpace('local-floor');}
    catch{space=await session.requestReferenceSpace('local');floorSpace=false;}
    const viewerSpace=calibrate?await session.requestReferenceSpace('viewer'):null;
    const cameraGranted=session.enabledFeatures?.includes('camera-access');
    const canSample=cameraGranted!==false && typeof globalThis.XRWebGLBinding?.prototype.getCameraImage==='function';
    const binding=canSample?new XRWebGLBinding(session,gl):null;
    const panel=alignment && instructionTexture(gl,session);
    let anchor=null,referenceCard=null;
    const selectEvents=new Set();
    if(alignment) session.addEventListener('select',event=>{
      if(!alignment.confirm(event,space,viewerSpace)) return;
      calibration=alignment.profile;
      result=alignment.persisted?'Eye alignment saved.':'Eye alignment applied for this page.';
      finished=true;
      session.end();
    });
    else {
      game.cards=[];game.inventory=true;game.hint=true;game.hintCard=null;game.floor=null;
      game.deckPanel.matrix=null;game.deckPanel.type='deck';game.configPanel.card=null;
      session.addEventListener('selectstart',event=>selectEvents.add(event.inputSource));
      session.addEventListener('selectend',event=>selectEvents.delete(event.inputSource));
      session.addEventListener('inputsourceschange',event=>{
        for(const source of event.removed) selectEvents.delete(source);
      });
    }
    function render(time,frame){
      if(finished) return;
      const started=performance.now();
      try{
        const viewer=frame.getViewerPose(space);
        const interval=lastTime===null?16.67:time-lastTime;
        if(lastTime!==null) {
          frameMs+=interval;worst=Math.max(worst,interval);
        }
        lastTime=time;
        const dt=Math.max(.001,Math.min(.04,interval/1000));
        frames++;
        gl.bindFramebuffer(gl.FRAMEBUFFER,layer.framebuffer);
        gl.clearColor(0,0,0,0);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        if(viewer){
          const head=viewer.transform.matrix;
          const images=viewer.views.map(eye=>{
            let raw=null;
            try { if(binding && eye.camera) raw=binding.getCameraImage(eye.camera); }
            catch {}
            let depth=null;
            try {
              if(!alignment && session.depthUsage==='cpu-optimized') depth=frame.getDepthInformation?.(eye);
            } catch {}
            const texture=raw || mediaTexture();
            const info=raw?'WebXR '+eye.camera.width+'×'+eye.camera.height:texture?'shared video':'no camera';
            return {eye,texture,raw,info,depth};
          });
          let overlay, cards, extras={};
          if(alignment){
            if(!anchor) {
              anchor=offsetPose(head,0,0,-.55);
              referenceCard=newCard(0,anchor,0);
            }
            alignment.ready=['left','right'].every(side=>images.some(item=>item.eye.eye===side && item.texture));
            alignment.source=images.length && images.every(item=>item.raw)?'Per-view WebXR':
              images.length && images.every(item=>item.texture&&!item.raw)?'Shared camera':
              images.some(item=>item.texture)?'Mixed cameras':'No camera';
            alignment.update(time,session.inputSources);
            const turn=alignment.profile.orientations[alignment.eye] ?? 0;
            const zoom=Math.round((alignment.profile.zooms[alignment.eye] ?? 1)*100);
            overlay={matrix:offsetPose(anchor,0,.151,0),
              texture:panel(alignment.stage,alignment.source,alignment.ready,cameraOrientations[turn].label,zoom)};
            cards=[referenceCard];
          } else {
            if(game.floor===null) game.floor=floorSpace?0:head[13]-1.60;
            game.cameraReady=images.some(item=>item.texture);
            game.update(frame,space,head,time,dt,selectEvents);
            cards=game.cards;
            const pointers=[];
            for(const state of game.inputs.values()) if(state.targetUI) {
              const point=add(state.ray.start,scale(state.ray.direction,state.targetUI.distance-.008));
              pointers.push(facePose(head,point));
            }
            extras={panels:game.visiblePanels,pointers,occluders:game.occluders,room:cards.length?planeVertices(game.surfaces):null,highlights:game.highlights(time)};
            pile=Math.max(pile,cards.length);
          }
          for(const {eye,texture,depth} of images){
            const vp=layer.getViewport(eye);
            if(!vp) continue;
            const profile=alignment?.profile || calibration;
            renderer.render({projection:eye.projectionMatrix,view:eye.transform.inverse.matrix,
              viewport:[vp.x,vp.y,vp.width,vp.height],framebuffer:layer.framebuffer,texture,depth,
              depthFormat:depth?session.depthDataFormat:null,
              time:settings.reduced?0:time/1000,split:Boolean(alignment),shift:profile.offsets[eye.eye],
              orientation:profile.orientations[eye.eye],zoom:profile.zooms[eye.eye]},cards,
            {...extras,calibrationPanel:overlay});
            peakBuffers=Math.max(peakBuffers,renderer.bufferBytes || 0);
          }
          result='Immersive AR · '+images.map(item=>item.eye.eye+' '+item.info).join(' · ');
          if(!alignment) result+=' · '+game.inputs.size+' tracked inputs · '+game.surfaces.length+' room surfaces · '+images.filter(item=>item.depth).length+' depth feeds';
        } else {
          if(alignment) alignment.ready=false;
          else game.cancelInputs();
        }
        workMs+=performance.now()-started;
        session.requestAnimationFrame(render);
      }catch(error){
        result=error.name+' · '+error.message;
        session.end();
      }
    }
    session.requestAnimationFrame(render);
  }catch(error){
    result=error.name+' · '+error.message;
    stopFeed();
    if(session) await session.end().catch(()=>{});
    xrBusy=false;updateButtons();status(result);
  }
}

enter.onclick=()=>start();
align.onclick=()=>start(true);
try{
  if(!gl) throw Error('This browser needs WebGL 2 to preview cards.');
  await renderer.load(gl);
  const tick=time=>{
    if(!xrBusy && !document.hidden) paintDesktop(renderer,gl,time);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  xrAvailable=Boolean(navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'));
  updateButtons();
  status(xrAvailable?'Ready for mixed reality':'Open on a compatible headset for live passthrough.');
}catch(error){status(error.message);}
