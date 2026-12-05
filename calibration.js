const key = 'passthru.eye-calibration.1';
const limit = 0.25;
// Map display displacement back into the camera texture, around its center.
export const cameraOrientations = [
  {label:'Normal', matrix:[1,0,0,1]},
  {label:'Mirror left/right', matrix:[-1,0,0,1]},
  {label:'Flip up/down', matrix:[1,0,0,-1]},
  {label:'Rotate 180°', matrix:[-1,0,0,-1]},
  {label:'Rotate right', matrix:[0,1,-1,0]},
  {label:'Rotate left', matrix:[0,-1,1,0]},
  {label:'Swap axes', matrix:[0,1,1,0]},
  {label:'Swap and flip axes', matrix:[0,-1,-1,0]},
];
export const neutral = () => ({offsets:{left:[0,0],right:[0,0]}, orientations:{left:0,right:0}, zooms:{left:1,right:1}});

export function readCalibration() {
  try {
    const data = JSON.parse(localStorage.getItem(key));
    const profile = neutral();
    for (const eye of ['left','right']) {
      const pair = data.offsets[eye];
      if (!Array.isArray(pair) || pair.length !== 2 ||
          !pair.every(n => Number.isFinite(n) && Math.abs(n) <= limit)) return neutral();
      profile.offsets[eye] = pair;
      const zoom = data.zooms?.[eye];
      if (Number.isFinite(zoom) && zoom >= .65 && zoom <= 1.6) profile.zooms[eye] = zoom;
      const orientation = data.orientations?.[eye];
      if (Number.isInteger(orientation) && cameraOrientations[orientation]) {
        profile.orientations[eye] = orientation;
      }
    }
    return profile;
  } catch { return neutral(); }
}
export function clearCalibration() { localStorage.removeItem(key); }

export class Alignment {
  constructor(profile) {
    this.profile = structuredClone(profile);
    this.clicked = false;
    this.stage = 0;
    this.samples = [];
    this.ready = false;
    this.lastTime = null;
  }
  get eye() { return ['left','right'][this.stage]; }
  update(time, sources) {
    const dt = Math.min(.05, (time - (this.lastTime ?? time)) / 1000);
    this.lastTime = time;
    // In xr-standard, button 3 is the thumbstick click.
    const clicked = Array.from(sources).some(source =>
      source.gamepad?.mapping === 'xr-standard' && source.gamepad.buttons[3]?.pressed);
    const pressed = clicked && !this.clicked;
    this.clicked = clicked;
    if (!this.eye || !this.ready) return;
    if (pressed) {
      this.profile.orientations[this.eye] =
        (this.profile.orientations[this.eye] + 1) % cameraOrientations.length;
    }
    for (const source of sources) {
      const axes = source.gamepad?.axes;
      if (!axes || axes.length < 2) continue;
      const [x,y] = axes.slice(-2);
      if (Math.max(Math.abs(x),Math.abs(y)) < .16) continue;
      if (source.gamepad.buttons?.[1]?.pressed) {
        this.profile.zooms[this.eye] = Math.max(.65,Math.min(1.6,this.profile.zooms[this.eye]-y*dt*.30));
        break;
      }
      const pair = this.profile.offsets[this.eye];
      for (const [i,delta] of [x,-y].entries()) {
        pair[i] = Math.max(-limit,Math.min(limit,pair[i]+delta*dt*.09));
      }
      break;
    }
  }
  confirm(event,space,viewerSpace) {
    if (!this.ready || this.stage > 2) return false;
    const source = event.inputSource;
    const head = event.frame.getPose(viewerSpace,space);
    const grip = source.gripSpace && event.frame.getPose(source.gripSpace,space);
    if (!head || !grip) return false;
    const controllers=[];
    for(const input of event.frame.session.inputSources){
      const pose=input.gripSpace && event.frame.getPose(input.gripSpace,space);
      if(pose) controllers.push({hand:input.handedness,grip:Array.from(pose.transform.matrix)});
    }
    this.samples.push({controllers,step:this.eye || 'near check', hand:source.handedness,
      source:this.source, head:Array.from(head.transform.matrix), grip:Array.from(grip.transform.matrix)});
    this.stage++;
    this.ready = false;
    if (this.stage < 3) return false;
    try {
      localStorage.setItem(key,JSON.stringify({...this.profile,samples:this.samples}));
      this.persisted = true;
    } catch { this.persisted = false; }
    return true;
  }
}

// A world-space instruction panel works without WebXR DOM overlay support.
export function instructionTexture(gl, session) {
  const panel = document.createElement('canvas');
  panel.width=1024; panel.height=278;
  const ctx=panel.getContext('2d');
  const texture=gl.createTexture();
  session.addEventListener('end',()=>gl.deleteTexture(texture),{once:true});
  let previous='';
  return (stage,source,ready,orientation,zoom) => {
    const id=[stage,source,ready,orientation,zoom].join('|');
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    if (id !== previous) {
      previous=id;
      ctx.fillStyle='#19201f'; ctx.fillRect(0,0,1024,278);
      ctx.fillStyle='#ffffff'; ctx.font='bold 43px sans-serif';
      ctx.fillText(['Close your right eye','Close your left eye','Open both eyes'][stage],24,55);
      ctx.font='31px sans-serif';
      ctx.fillText(ready ? (stage===2?'Turn and tilt slowly, then check closer.':'Align a controller edge across the crosshair.'):'Waiting for camera and stereo views',24,108);
      ctx.fillStyle='#c2d8ca'; ctx.font='26px sans-serif';
      ctx.fillText((stage===2?'Trigger to save':'Move stick to align · click to change orientation')+'   /   '+source,24,164);
      if (stage<2) {
        ctx.fillText(orientation+'  /  '+zoom+'%  ·  Grip + stick for zoom',24,211);
        ctx.fillText('Trigger to confirm',24,252);
      }
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,panel);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    }
    gl.activeTexture(gl.TEXTURE0);
    return texture;
  };
}
