import {deck} from './deck.js?v=1.0.0';
import {clamp} from './geometry.js?v=1.0.0';

const w=1200,h=800;
function button(ctx,label,x,y,width,height,{active=false,accent='#e5ffad',sub='',hover=false}=[]) {
  ctx.fillStyle=active?'#364744':hover?'#34403b':'#242d2b';
  ctx.beginPath();ctx.roundRect(x,y,width,height,13);ctx.fill();
  ctx.strokeStyle=active||hover?accent:'#43504a';ctx.lineWidth=2;ctx.stroke();
  ctx.fillStyle=accent;ctx.font='600 25px monospace';
  if(sub) ctx.fillText(sub,x+18,y+28);
  ctx.fillStyle='#f0f3e8';ctx.font=(sub?'600 27px':'500 26px')+' sans-serif';
  ctx.fillText(label,x+18,y+(sub?67:height*.59),width-34);
}
function range(ctx,label,value,x,y,width,accent) {
  ctx.fillStyle='#d5dfd4';ctx.font='29px sans-serif';ctx.fillText(label,x,y+34);
  ctx.textAlign='right';ctx.fillText(Math.round(value*100)+'%',x+width,y+34);ctx.textAlign='left';
  ctx.fillStyle='#3b4a45';ctx.fillRect(x,y+64,width,7);
  ctx.fillStyle=accent;ctx.fillRect(x,y+64,width*value,7);
  ctx.beginPath();ctx.arc(x+width*value,y+67,13,0,Math.PI*2);ctx.fill();
}
export class Panel {
  constructor(type,width,height) {
    this.type=type;this.width=width;this.height=height;
    this.canvas=document.createElement('canvas');
    this.canvas.width=w;this.canvas.height=type==='help'?220:h;
    this.ctx=this.canvas.getContext('2d');
    this.regions=[];this.revision=0;
  }
  hit(u,v) {
    const x=u*w,y=v*h;
    const region=this.regions.find(r=>x>=r.x && x<=r.x+r.width && y>=r.y && y<=r.y+r.height);
    return region && {...region,value:clamp((x-region.x)/region.width),panel:this};
  }
  update(game,hover) {
    const card=this.card;
    const key=JSON.stringify([this.type,hover,game.cards.length,game.hint,game.cameraReady,game.settings,card?.id,card?.variant,card?.values,Boolean(game.hintCard?.owner?.hand)]);
    if(key===this.key) return;
    this.key=key;this.revision++;
    const c=this.ctx;
    this.regions=[];
    c.fillStyle='#151c1a';c.fillRect(0,0,w,this.canvas.height);
    c.strokeStyle='#65796b';c.lineWidth=4;c.strokeRect(2,2,w-4,this.canvas.height-4);
    const head=(title,sub)=>{
      c.fillStyle='#dfffac';c.font='600 26px monospace';c.fillText(sub,46,63);
      c.fillStyle='#f2f5e9';c.font='600 53px sans-serif';c.fillText(title,46,129,1090);
    };
    const btn=(id,label,x,y,width,height,options={})=>{
      this.regions.push({id,x,y,width,height});
      button(c,label,x,y,width,height,{...options,hover:hover===id});
    };
    const slider=(id,label,value,y,accent)=>{
      this.regions.push({id,x:62,y:y+43,width:1076,height:60,slider:true});
      range(c,label,value,62,y,1076,accent);
    };
    if(this.type==='help') {
      c.fillStyle='#eeeeeb';c.font='600 64px sans-serif';
      if(game.hintCard?.owner?.hand) {
        c.fillText('Free-hand pinch on card button',58,88,1084);
        c.fillText('Tap to cycle  ·  Hold to tune',58,176,1084);
      } else {
        c.fillText('Trigger to cycle  ·  Hold to tune',58,88,1084);
        c.fillText('Grip, swing and release to throw',58,176,1084);
      }
    } else if(this.type==='deck'){
      head('Filter deck','PASSTHRU  /  '+game.cards.length+' IN SCENE');
      deck.forEach((preset,i)=>btn('draw'+i,preset.name,46+(i%3)*375,166+Math.floor(i/3)*117,355,98,
        {sub:preset.id,accent:preset.color}));
      btn('settings','Settings',46,664,203,65);
      btn('clear','Return loose cards',265,664,325,65);
      btn('close','Close',963,664,190,65);
      if(game.hint) {
        c.fillStyle='#b8c5b7';c.font='24px sans-serif';
        c.fillText(game.cameraReady?'Point and trigger or pinch to draw  ·  Stick click or hold a pinch to reopen':'Exit and enable the headset camera to use live filters',46,766);
      }
    } else if(this.type==='settings'){
      head('Settings','PASSTHRU  /  COMFORT');
      slider('volume','Volume',game.settings.volume,172,'#dfffac');
      slider('vibration','Controller vibration',game.settings.vibration,312,'#dfffac');
      btn('mute',game.settings.mute?'Audio muted':'Audio on',46,479,516,91,{active:game.settings.mute});
      btn('reduced',game.settings.reduced?'Reduced motion on':'Reduced motion off',583,479,570,91,{active:game.settings.reduced});
      btn('back','Back to deck',46,666,287,73);
    } else if(card){
      const preset=card.preset;
      head(preset.name,preset.id);
      c.fillStyle=preset.color;c.font='600 32px sans-serif';c.fillText(preset.variants[card.variant],63,194);
      slider('setting0',preset.controls[0],card.values[0],249,preset.color);
      slider('setting1',preset.controls[1],card.values[1],401,preset.color);
      btn('variant','Next variation',62,570,337,75);
      btn('restore','Reset effect',425,570,337,75);
      btn('remove','Return card',788,570,350,75);
      btn('done','Done',859,680,279,72);
    }
  }
}

export function printLabels() {
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=deck.length*96;
  const c=canvas.getContext('2d');
  for(const preset of deck) {
    const y=preset.index*96;
    c.fillStyle='#171d1b';c.fillRect(0,y,1024,96);
    c.fillStyle=preset.color;c.fillRect(0,y,12,96);
    c.fillStyle='#f4f4e9';c.font='600 38px monospace';
    c.fillText(preset.label,32,y+61,963);
  }
  return canvas;
}
