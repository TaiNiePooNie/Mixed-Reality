import {deck,defaults,newCard} from './deck.js?v=1.0.0';
import {Feedback,savePreferences} from './feedback.js?v=1.0.0';
import {Panel} from './panels.js?v=1.0.0';
import {WIDTH,add,axis,clamp,cross,dot,facePose,localPoint,offsetPose,origin,planeHit,pose,scale,sub,unit} from './geometry.js?v=1.0.0';

const handChains = ['thumb','index-finger','middle-finger','ring-finger','pinky-finger'].map(finger =>
  finger==='thumb' ? ['thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip']
  : ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'].map(j=>finger+'-'+j));
const holdTime = 560;
const speed = v => Math.hypot(...v);

function handPose(frame,source,space) {
  const joints=new Map();
  for(const [name,joint] of source.hand) {
    const tracked=frame.getJointPose?.(joint,space);
    if(tracked) joints.set(name,{center:origin(tracked.transform.matrix),radius:tracked.radius || .009});
  }
  const wrist=joints.get('wrist')?.center;
  const index=joints.get('index-finger-metacarpal')?.center;
  const pinky=joints.get('pinky-finger-metacarpal')?.center;
  const middle=joints.get('middle-finger-phalanx-proximal')?.center;
  const tip=joints.get('index-finger-tip')?.center;
  const thumb=joints.get('thumb-tip')?.center;
  if(!wrist || !index || !pinky || !middle || !tip || !thumb) return null;
  const along=unit(sub(middle,wrist));
  const across=unit(sub(index,pinky));
  const normal=unit(cross(across,along));
  return {joints,tip,thumb,index,pinky,wrist,middle,
    center:scale(add(tip,thumb),.5),along,across,normal};
}

function pointInPolygon(x,z,polygon) {
  let inside=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const a=polygon[i],b=polygon[j];
    if((a.z>z)!==(b.z>z) && x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x) inside=!inside;
  }
  return inside;
}

function wobble(card,dt) {
  const x=axis(card.matrix,0), y=axis(card.matrix,4), z=axis(card.matrix,8);
  const a=card.spin*dt;
  const cos=Math.cos(a),sin=Math.sin(a);
  card.matrix=pose(x,add(scale(y,cos),scale(z,sin)),add(scale(z,cos),scale(y,-sin)),origin(card.matrix));
}

export class Game {
  constructor(settings) {
    this.settings=settings;
    this.feedback=new Feedback(settings);
    this.cards=[];
    this.inputs=new Map();
    this.deckPanel=new Panel('deck',.57,.38);
    this.configPanel=new Panel('card',.39,.26);
    this.helpPanel=new Panel('help',.29,.053);
    this.hintCard=null;
    this.inventory=true;
    this.hint=true;
    this.nextId=1;
    this.floor=null;
    this.surfaces=[];
    this.occluders=[];
  }
  add(preset,matrix) {
    const card=newCard(preset,matrix,this.nextId++);
    this.cards.push(card);
    return card;
  }
  release(state,throwCard=true) {
    const card=state.card;
    if(!card || card.owner!==state) return;
    card.owner=null;
    card.velocity=throwCard?[...state.velocity]:[0,0,0];
    const magnitude=speed(card.velocity);
    if(magnitude>4) card.velocity=scale(card.velocity,4/magnitude);
    card.spin=this.settings.reduced?0:Math.min(11,state.rotationSpeed || 0);
    card.sleeping=false;
    state.card=null;
    if(state.action?.card===card) state.action=null;
  }
  catch(state,card,releaseOn) {
    if(state.card && state.card!==card) this.release(state,false);
    if(card.owner && card.owner!==state) {
      card.owner.card=null;
      card.owner.action=null;
    }
    const distance=speed(sub(origin(card.matrix),state.center));
    state.card=card;state.releaseOn=releaseOn;state.action=null;
    card.owner=state;card.sleeping=false;card.catchAmount=this.settings.reduced?1:distance>.15?0:.45;
    card.catchPending=card.catchAmount<1;
    if(!card.catchPending) this.feedback.play('catch',state.center,state.source);
  }
  remove(card) {
    if(card.owner) {
      card.owner.card=null;
      card.owner.action=null;
    }
    this.cards=this.cards.filter(item=>item!==card);
    if(this.configPanel.card===card) this.configPanel.card=null;
    if(this.hintCard===card) this.hintCard=null;
    this.feedback.play('remove',origin(card.matrix));
  }
  cycle(card,source) {
    if(this.hintCard===card) this.hintCard=null;
    card.variant=(card.variant+1)%card.preset.variants.length;
    this.feedback.play('cycle',origin(card.matrix),source);
  }
  toggleConfig(card,source) {
    if(this.hintCard===card) this.hintCard=null;
    const previous=this.configPanel.card;
    if(previous) previous.configure=false;
    if(previous===card) this.configPanel.card=null;
    else {
      this.configPanel.card=card;
      this.configPanel.matrix=null;
      card.configure=true;
    }
    this.feedback.play('toggle',origin(card.matrix),source);
  }
  openInventory(viewer) {
    this.inventory=true;
    this.deckPanel.matrix=null;
    this.positionPanels(viewer);
  }
  positionPanels(viewer) {
    if(this.inventory && !this.deckPanel.matrix) {
      const center=localPoint(viewer,0,-.17,-.87);
      this.deckPanel.matrix=facePose(viewer,center);
    }
    const panel=this.configPanel;
    if(panel.card && !panel.matrix) panel.matrix=facePose(viewer,localPoint(viewer,.25,.07,-.68));
  }
  get visiblePanels() {
    return [this.inventory && this.deckPanel,this.configPanel.card && this.configPanel,
      this.hintCard?.owner && this.helpPanel].filter(Boolean);
  }
  closestCard(state,nearOnly=false) {
    let best=null, nearest=Infinity;
    for(const card of this.cards) {
      if(card===state.card) continue;
      const distance=speed(sub(origin(card.matrix),state.center));
      let score=distance;
      if(distance>.14) {
        if(nearOnly) continue;
        const hit=planeHit(state.ray,card.matrix,WIDTH*1.25,WIDTH*1.25,2.6);
        if(!hit) continue;
        score=hit.distance+1;
      }
      if(score<nearest){best=card;nearest=score;}
    }
    return best;
  }
  panelHit(state) {
    let result=null;
    for(const panel of this.visiblePanels) {
      if(!panel.matrix) continue;
      const hit=planeHit(state.ray,panel.matrix,panel.width,panel.height,3);
      if(!hit || (result && hit.distance>=result.distance)) continue;
      const item=panel.hit(hit.u,hit.v);
      if(item) result={...item,distance:hit.distance};
    }
    return result;
  }
  activate(state,item) {
    if(!item) return;
    const {id,value,panel}=item;
    if(id.startsWith('draw')){
      const index=Number(id.slice(4));
      const card=this.add(index,offsetPose(panel.matrix,0,.03,.05));
      this.feedback.play('draw',origin(card.matrix));
      this.catch(state,card,state.hand?'select':null);
      if(this.hint) this.hintCard=card;
      this.inventory=false;this.hint=false;
      return;
    }
    if(id==='settings' || id==='back') panel.type=id==='settings'?'settings':'deck';
    if(id==='close') this.inventory=false;
    if(id==='clear') for(const card of this.cards.slice()) if(!card.owner) this.remove(card);
    if(id==='variant' && panel.card) this.cycle(panel.card,state.source);
    if(id==='restore' && panel.card) {panel.card.values=defaults();panel.card.variant=0;}
    if(id==='remove' && panel.card) this.remove(panel.card);
    if(id==='done' && panel.card) this.toggleConfig(panel.card,state.source);
    if(id.startsWith('setting') && id!=='settings' && panel.card) panel.card.values[Number(id.at(-1))]=value;
    if(id==='volume' || id==='vibration') this.settings[id]=value;
    if(id==='mute' || id==='reduced') this.settings[id]=!this.settings[id];
    if(['volume','vibration','mute','reduced'].includes(id)) savePreferences(this.settings);
  }
  startSelect(state,time) {
    if(state.targetUI) {
      this.activate(state,state.targetUI);
      state.action=state.targetUI.slider?{slider:state.targetUI.id,panel:state.targetUI.panel}:null;
      return;
    }
    let control=state.card;
    if(state.hand) {
      control=this.cards.find(card=>card.owner!==state &&
        speed(sub(localPoint(card.matrix,.075,-.069,.013),state.center))<.035);
    }
    if(control) {
      state.action={card:control,time,fired:false};
      return;
    }
    const target=this.closestCard(state);
    if(target) this.catch(state,target,state.hand?'select':null);
    else state.action={time,menu:true,fired:false};
  }
  handleButtons(state,buttons,time,viewer) {
    const previous=state.buttons;
    if(buttons.menu && !previous.menu) {
      if(this.inventory) this.inventory=false;
      else this.openInventory(viewer);
    }
    if(buttons.grip && !previous.grip) {
      if(state.card) state.releaseOn='grip';
      else {
        const card=this.closestCard(state);
        if(card) this.catch(state,card,'grip');
      }
    }
    if(buttons.select && !previous.select) this.startSelect(state,time);
    if(buttons.select && state.action) {
      const action=state.action;
      if(action.slider && state.targetUI?.id===action.slider && state.targetUI.panel===action.panel) {
        this.activate(state,state.targetUI);
      }
      if(!action.fired && time-action.time>=holdTime) {
        action.fired=true;
        if(action.card && this.cards.includes(action.card)) this.toggleConfig(action.card,state.source);
        if(action.menu) this.openInventory(viewer);
      }
    }
    if(!buttons.select && previous.select) {
      const action=state.action;
      if(action?.card && !action.fired && this.cards.includes(action.card)) this.cycle(action.card,state.source);
      if(state.releaseOn==='select') this.release(state);
      state.action=null;
    }
    if(!buttons.grip && previous.grip && state.releaseOn==='grip') this.release(state);
    state.buttons=buttons;
  }
  updateInputs(frame,space,viewer,time,dt,selectEvents) {
    const active=new Set();
    this.occluders=[];
    for(const source of frame.session.inputSources) {
      const hand=source.hand && handPose(frame,source,space);
      const grip=source.gripSpace && frame.getPose(source.gripSpace,space);
      const rayPose=frame.getPose(source.targetRaySpace,space);
      if(!hand && !grip) continue;
      active.add(source);
      let state=this.inputs.get(source);
      if(!state) {
        state={source,buttons:null,velocity:[0,0,0],rotationSpeed:0,card:null};
        this.inputs.set(source,state);
      }
      state.hand=hand;
      const matrix=grip?.transform.matrix;
      const center=hand?.center || origin(matrix);
      const direction=hand?.along || scale(axis(rayPose?.transform.matrix || matrix,8),-1);
      const ray=hand && rayPose ? {start:origin(rayPose.transform.matrix),direction:scale(axis(rayPose.transform.matrix,8),-1)}
        : {start:hand?.tip || origin(rayPose?.transform.matrix || matrix),direction};
      const nextNormal=hand?.normal || axis(matrix,8);
      if(state.center && dt>0) {
        const v=scale(sub(center,state.center),1/dt);
        state.velocity=add(scale(state.velocity,.61),scale(v,.39));
        state.rotationSpeed=.65*state.rotationSpeed+.35*speed(sub(nextNormal,state.normal))/dt;
      }
      Object.assign(state,{center,ray,normal:nextNormal,matrix});
      state.targetUI=this.panelHit(state);
      state.targetCard=state.targetUI?null:this.closestCard(state);
      const gp=source.gamepad;
      const select=hand?speed(sub(hand.tip,hand.thumb))<(state.buttons?.select ? .034 : .024):
        Boolean(gp?.buttons[0]?.pressed || selectEvents.has(source));
      const buttons={select,grip:Boolean(gp?.buttons[1]?.pressed),menu:Boolean(gp?.buttons[3]?.pressed || gp?.buttons[4]?.pressed)};
      if(state.buttons) this.handleButtons(state,buttons,time,viewer);
      else state.buttons=buttons;
      this.addOccluders(state);
    }
    for(const [source,state] of this.inputs) if(!active.has(source)) {
      this.release(state,false);
      this.inputs.delete(source);
    }
  }
  addOccluders(state) {
    const hand=state.hand;
    if(!hand) {
      // Approximate solid grip and tracking ring with ellipsoids in grip space.
      this.occluders.push({matrix:offsetPose(state.matrix,0,-.032,.024),size:[.024,.055,.025]},
        {matrix:offsetPose(state.matrix,0,.012,-.015),size:[.03,.024,.038]});
      return;
    }
    const center=scale(add(hand.wrist,hand.middle),.5);
    this.occluders.push({matrix:pose(hand.across,hand.along,hand.normal,center),
      size:[Math.max(.028,speed(sub(hand.index,hand.pinky))*.65),.042,.016]});
    for(const chain of handChains) for(let i=1;i<chain.length;i++){
      const a=hand.joints.get(chain[i-1]),b=hand.joints.get(chain[i]);
      if(!a || !b) continue;
      const y=unit(sub(b.center,a.center)), x=unit(cross(y,Math.abs(y[0])<.9?[1,0,0]:[0,1,0]));
      const radius=Math.max(a.radius,b.radius);
      this.occluders.push({matrix:pose(x,y,cross(x,y),scale(add(a.center,b.center),.5)),
        size:[radius,speed(sub(a.center,b.center))*.5+radius*.65,radius]});
    }
  }
  updateSurfaces(frame,space) {
    this.surfaces=[];
    let planes;
    try { planes=frame.detectedPlanes; } catch { return; }
    for(const plane of planes || []) {
      const tracked=frame.getPose(plane.planeSpace,space);
      if(!tracked) continue;
      const matrix=tracked.transform.matrix;
      this.surfaces.push({matrix,polygon:plane.polygon});
    }
  }
  wallCollision(old,next,velocity) {
    for(const {matrix,polygon} of this.surfaces) {
      if(Math.abs(matrix[5])>.94) continue;
      const center=origin(matrix);
      const n=axis(matrix,4);
      const a=dot(sub(old,center),n),b=dot(sub(next,center),n);
      const sign=a<0?-1:1;
      const clearance=.052;
      if(Math.abs(a)<=clearance || b*sign>=clearance) continue;
      const hit=add(old,scale(sub(next,old),(a-clearance*sign)/(a-b)));
      const local=sub(hit,center);
      if(!pointInPolygon(dot(local,axis(matrix,0)),dot(local,axis(matrix,8)),polygon)) continue;
      const corrected=add(next,scale(n,sign*clearance-b));
      next.splice(0,3,...corrected);
      const bounce=sub(velocity,scale(n,1.35*dot(velocity,n)));
      velocity.splice(0,3,...bounce);
    }
  }
  supportAt(position,previousY,card) {
    let support=this.floor;
    for(const {matrix,polygon} of this.surfaces) {
      if(Math.abs(matrix[5])<=.94) continue;
      const center=origin(matrix);
      if(center[1]<=support || center[1]>previousY+.025) continue;
      const delta=sub(position,center);
      if(pointInPolygon(dot(delta,axis(matrix,0)),dot(delta,axis(matrix,8)),polygon)) support=center[1];
    }
    for(const base of this.cards) {
      if(base===card || !base.sleeping || base.owner) continue;
      const center=origin(base.matrix);
      const top=center[1];
      if(top<=support || top>previousY+.02) continue;
      if(Math.abs(position[0]-center[0])<.09 && Math.abs(position[2]-center[2])<.09) support=top;
    }
    return support;
  }
  updateCards(viewer,dt) {
    for(const card of this.cards) {
      const state=card.owner;
      if(state) {
        const target=state.hand ? facePose(viewer,add(state.center,scale(axis(viewer,4),.088)))
          : offsetPose(state.matrix,0,.09,-.07);
        card.catchAmount=Math.min(1,card.catchAmount+dt*12);
        const t=card.catchAmount;
        if(t===1 && card.catchPending) {
          this.feedback.play('catch',state.center,state.source);
          card.catchPending=false;
        }
        target.set(add(scale(origin(card.matrix),1-t),scale(origin(target),t)),12);
        card.matrix=target;
        continue;
      }
      if(card.sleeping) continue;
      const old=origin(card.matrix);
      const v=card.velocity;
      v[1]-=9.81*dt;
      const next=add(old,scale(v,dt));
      this.wallCollision(old,next,v);
      if(!this.settings.reduced) wobble(card,dt);
      const support=this.supportAt(next,old[1],card)+.021;
      if(next[1]<=support && v[1]<0){
        const impact=-v[1];
        next[1]=support;
        v[0]*=.69;v[1]*=-.24;v[2]*=.69;
        card.spin*=.48;
        if(impact>.55) this.feedback.play('land',next,null,Math.min(1,impact*.32));
        if(Math.hypot(...v)<.28) {
          card.sleeping=true;
          const yaw=Math.atan2(card.matrix[2],card.matrix[0]);
          const x=[Math.cos(yaw),0,Math.sin(yaw)],z=[0,1,0];
          card.matrix=pose(x,cross(z,x),z,next);
          continue;
        }
      }
      card.matrix.set(next,12);
    }
  }
  update(frame,space,viewer,time,dt,selectEvents=new Set()) {
    this.feedback.listener(viewer);
    this.positionPanels(viewer);
    for(const panel of this.visiblePanels) panel.update(this,null);
    this.updateInputs(frame,space,viewer,time,dt,selectEvents);
    this.updateSurfaces(frame,space);
    this.updateCards(viewer,dt);
    this.positionPanels(viewer);
    if(this.hintCard?.owner) {
      this.helpPanel.matrix=facePose(viewer,localPoint(this.hintCard.matrix,0,-.139,0));
    }
    for(const panel of this.visiblePanels) {
      const hit=Array.from(this.inputs.values()).find(state=>state.targetUI?.panel===panel);
      panel.update(this,hit?.targetUI.id);
    }
  }
  highlights(time) {
    const result=new Map();
    for(const state of this.inputs.values()) {
      if(state.targetCard && !state.card) result.set(state.targetCard,{hover:true,progress:0});
      if(state.action?.card && !state.action.fired) result.set(state.action.card,{
        hover:true,progress:clamp((time-state.action.time)/holdTime),
      });
    }
    return result;
  }
  cancelInputs() {
    for(const state of this.inputs.values()) this.release(state,false);
    this.inputs.clear();
    this.occluders=[];
  }
}
