import {axis, origin} from './geometry.js?v=1.0.0';

const key = 'passthru.preferences';
const defaults = {volume:.45, mute:false, vibration:.45, reduced:false};
export function readPreferences() {
  try {
    const saved=JSON.parse(localStorage.getItem(key)) || {};
    return {
      volume:Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):defaults.volume,
      vibration:Number.isFinite(saved.vibration)?Math.max(0,Math.min(1,saved.vibration)):defaults.vibration,
      mute:saved.mute===true,reduced:saved.reduced===true,
    };
  } catch { return {...defaults}; }
}
export function savePreferences(settings) {
  try { localStorage.setItem(key,JSON.stringify(settings)); } catch {}
}

export class Feedback {
  constructor(settings) {
    this.settings=settings;
    this.voices=0;
  }
  unlock() {
    try {
      if(!this.audio) this.audio=new AudioContext();
      this.audio.resume().catch(()=>{});
    } catch {}
  }
  listener(matrix) {
    const listener=this.audio?.listener;
    if(!listener) return;
    const [x,y,z]=origin(matrix), [fx,fy,fz]=axis(matrix,8), [ux,uy,uz]=axis(matrix,4);
    if(listener.positionX) {
      listener.positionX.value=x;listener.positionY.value=y;listener.positionZ.value=z;
      listener.forwardX.value=-fx;listener.forwardY.value=-fy;listener.forwardZ.value=-fz;
      listener.upX.value=ux;listener.upY.value=uy;listener.upZ.value=uz;
    } else {
      listener.setPosition(x,y,z);
      listener.setOrientation(-fx,-fy,-fz,ux,uy,uz);
    }
  }
  play(kind, where=[0,0,-1], source=null, strength=1) {
    const specs={
      draw:[.09,460,160,'triangle'],catch:[.045,390,115,'triangle'],
      cycle:[.032,820,510,'sine'],toggle:[.085,290,630,'sine'],
      land:[.075,155,47,'triangle'],remove:[.075,410,140,'sine'],
    };
    if(source && ['catch','toggle','cycle'].includes(kind)) {
      const actuator=source.gamepad?.hapticActuators?.[0];
      if(this.settings.vibration>0) {
        try {
          const magnitude=this.settings.vibration*(kind==='cycle'?.28:.65);
          const duration=kind==='cycle'?20:42;
          const impulse=actuator?.pulse ? actuator.pulse(magnitude,duration) :
            source.gamepad?.vibrationActuator?.playEffect('dual-rumble',
              {duration,startDelay:0,weakMagnitude:magnitude,strongMagnitude:0});
          impulse?.catch(()=>{});
        } catch {}
      }
    }
    const audio=this.audio;
    if(this.settings.mute || !this.settings.volume || audio?.state!=='running' || this.voices>=6) return;
    const [duration,start,end,type]=specs[kind];
    const osc=audio.createOscillator(), gain=audio.createGain(), pan=audio.createPanner();
    pan.setPosition(...where);
    pan.refDistance=.6;
    pan.panningModel='HRTF';
    osc.type=type;
    osc.frequency.setValueAtTime(start,audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(end,audio.currentTime+duration);
    gain.gain.setValueAtTime(Math.max(.0002,.095*this.settings.volume*strength),audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+duration);
    osc.connect(gain);gain.connect(pan);pan.connect(audio.destination);
    this.voices++;
    osc.onended=()=>{this.voices--;osc.disconnect();gain.disconnect();pan.disconnect();};
    osc.start();osc.stop(audio.currentTime+duration);
  }
}
