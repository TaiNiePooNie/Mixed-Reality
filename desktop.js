import {deck,defaults} from './deck.js?v=1.0.0';
import {identity,clamp,origin,offsetPose} from './geometry.js?v=1.0.0';

export function desktopApp(canvas,game,fixture) {
  const ui=Object.fromEntries(['deck','inspector','selected-id','selected-name','variant',
    'label-a','label-b','setting-a','setting-b','restore','remove','active-card','count']
    .map(name=>[name,document.getElementById(name)]));
  const buttons=deck.map(preset=>{
    const button=document.createElement('button');
    button.type='button';
    button.className='deck-option';
    button.style.setProperty('--accent',preset.color);
    for(const [text,cls] of [[preset.id,'deck-key'],[preset.name,'deck-name']]){
      const label=document.createElement('span');
      label.className=cls;label.textContent=text;button.append(label);
    }
    button.ariaLabel='Draw '+preset.label;
    btnClick(button,()=>draw(preset.index));
    ui.deck.append(button);
    return button;
  });
  let active=null, drag=null;
  let lastFrame=-Infinity, lastSignature;
  function btnClick(button,callback) {
    button.addEventListener('click',()=>{game.feedback.unlock();callback();});
  }
  function draw(index) {
    const n=game.cards.length;
    const card=game.add(index,offsetPose(identity,n===0?-.035:.055+(n%3)*.033,
      n===0?.025:.017-(n%3)*.026,clamp(n*.023,0,.7)));
    game.feedback.play('draw',origin(card.matrix));
    select(card);
  }
  function select(card) {
    active=card;
    ui.inspector.hidden=!card;
    const list=ui['active-card'];
    list.replaceChildren(...game.cards.map(item=>new Option(item.preset.name+' · '+item.id,item.id)));
    list.disabled=!card;
    if(card) list.value=String(card.id);
    ui.count.textContent=game.cards.length+' '+(game.cards.length===1?'card':'cards');
    buttons.forEach((button,index)=>button.dataset.current=String(card?.preset.index===index));
    if(!card) return;
    ui['selected-id'].textContent=card.preset.id;
    ui['selected-name'].textContent=card.preset.name;
    ui.variant.replaceChildren(...card.preset.variants.map((variant,index)=>new Option(variant,index)));
    ui.variant.value=card.variant;
    for(const [index,suffix] of ['a','b'].entries()) {
      ui['label-'+suffix].textContent=card.preset.controls[index];
      ui['setting-'+suffix].value=card.values[index];
    }
  }
  ui['active-card'].onchange=event=>select(game.cards.find(card=>card.id===Number(event.target.value)));
  ui.variant.onchange=event=>{
    active.variant=Number(event.target.value);
    game.feedback.play('cycle',origin(active.matrix));
  };
  ui['setting-a'].oninput=event=>{active.values[0]=Number(event.target.value);};
  ui['setting-b'].oninput=event=>{active.values[1]=Number(event.target.value);};
  btnClick(ui.restore,()=>{active.values=defaults();active.variant=0;select(active);});
  btnClick(ui.remove,()=>{
    game.remove(active);
    select(game.cards.at(-1));
  });
  function screen(event) {
    const rect=canvas.getBoundingClientRect();
    const scale=.43/rect.height;
    return [(event.clientX-(rect.left+rect.width/2))*scale,
      ((rect.top+rect.height/2)-event.clientY)*scale];
  }
  canvas.addEventListener('pointerdown',event=>{
    const [x,y]=screen(event);
    const card=game.cards.filter(item=>Math.abs(item.matrix[12]-x)<.108 && Math.abs(item.matrix[13]-y)<.108)
      .sort((a,b)=>b.matrix[14]-a.matrix[14] || a.id-b.id)[0];
    if(!card) return;
    select(card);
    drag={card,x:x-card.matrix[12],y:y-card.matrix[13],pointer:event.pointerId};
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(drag?.pointer!==event.pointerId) return;
    const [x,y]=screen(event);
    drag.card.matrix[12]=x-drag.x;drag.card.matrix[13]=y-drag.y;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(name,event=>{if(drag?.pointer===event.pointerId) drag=null;});
  }
  canvas.addEventListener('keydown',event=>{
    if(!active || !['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const horizontal=event.key==='ArrowLeft'||event.key==='ArrowRight';
    active.matrix[horizontal?12:13]+=(event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:1)*.012;
  });
  draw(0);
  return function paint(renderer,gl,time) {
    const ratio=Math.min(1.5,devicePixelRatio);
    const width=Math.max(1,Math.round(canvas.clientWidth*ratio));
    const height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    const signature=JSON.stringify([width,height,fixture.selectedIndex,drag?.card.id,game.settings.reduced,
      game.cards.map(card=>[card.id,card.variant,card.values,card.matrix[12],card.matrix[13]])]);
    const animated=!game.settings.reduced && game.cards.some(card=>card.preset.index===2 ||
      (card.preset.index===3 && card.variant===2) || card.preset.index===9);
    if(signature===lastSignature && (!animated || time-lastFrame<33)) return;
    lastSignature=signature;lastFrame=time;
    if(canvas.width!==width || canvas.height!==height) {
      canvas.width=width;canvas.height=height;
    }
    const projection=new Float32Array(identity);
    projection[0]=2/(.43*width/height);projection[5]=2/.43;projection[10]=-1;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    renderer.render({projection,view:identity,viewport:[0,0,width,height],framebuffer:null,
      desktop:true,fixture:fixture.selectedIndex,time:game.settings.reduced?0:time/1000},game.cards,
    {highlights:drag?new Map([[drag.card,{hover:true}]]):undefined});
  };
}
