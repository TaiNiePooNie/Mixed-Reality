export const identity = new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]);
export const WIDTH = .20;
export const clamp = (n,low=0,high=1) => Math.max(low,Math.min(high,n));
export const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const add = (a,b) => a.map((n,i)=>n+b[i]);
export const sub = (a,b) => a.map((n,i)=>n-b[i]);
export const scale = (a,n) => a.map(x=>x*n);
export const unit = a => scale(a,1/(Math.hypot(...a)||1));
export const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const axis = (m,i) => [m[i],m[i+1],m[i+2]];
export const origin = m => axis(m,12);
export function pose(x,y,z,center) {
  return new Float32Array([...x,0,...y,0,...z,0,...center,1]);
}
export function localPoint(matrix,x,y,z) {
  return add(origin(matrix),add(scale(axis(matrix,0),x),add(scale(axis(matrix,4),y),scale(axis(matrix,8),z))));
}
export function offsetPose(matrix,x,y,z) {
  const result = new Float32Array(matrix);
  result.set(localPoint(matrix,x,y,z),12);
  return result;
}
export function facePose(viewer,center) {
  const forward = unit(sub(origin(viewer),center));
  const right = unit(cross([0,1,0],forward));
  return Math.hypot(...right)>.1 ? pose(right,cross(forward,right),forward,center)
    : pose(axis(viewer,0),axis(viewer,4),axis(viewer,8),center);
}
export function planeHit(ray,matrix,width,height,maxDistance=3) {
  const normal = axis(matrix,8);
  const divisor = dot(ray.direction,normal);
  if (Math.abs(divisor)<.0001) return null;
  const distance = dot(sub(origin(matrix),ray.start),normal)/divisor;
  if (distance<0 || distance>maxDistance) return null;
  const delta = sub(add(ray.start,scale(ray.direction,distance)),origin(matrix));
  const u = dot(delta,axis(matrix,0))/width + .5;
  const v = .5-dot(delta,axis(matrix,4))/height;
  return u>=0 && u<=1 && v>=0 && v<=1 ? {u,v,distance} : null;
}
export function multiply(a,b) {
  const result = new Float32Array(16);
  for(let col=0;col<16;col+=4) for(let row=0;row<4;row++){
    result[col+row]=a[row]*b[col]+a[row+4]*b[col+1]+a[row+8]*b[col+2]+a[row+12]*b[col+3];
  }
  return result;
}
export function screenBounds(projection,view,model) {
  const m = multiply(multiply(projection,view),model);
  let minX=1,minY=1,maxX=-1,maxY=-1, front=0;
  let left=0,right=0,bottom=0,top=0;
  for(const x of [-.11,.11]) for(const y of [-.11,.11]) for(const z of [-.024,.012]){
    const w=m[3]*x+m[7]*y+m[11]*z+m[15];
    if(w<=.0001) continue;
    front++;
    const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w;
    const v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;
    if(u< -1) left++; if(u>1) right++;
    if(v< -1) bottom++; if(v>1) top++;
    minX=Math.min(minX,u);minY=Math.min(minY,v);maxX=Math.max(maxX,u);maxY=Math.max(maxY,v);
  }
  if(!front || left===8 || right===8 || bottom===8 || top===8) return null;
  if(front!==8) return [0,0,1,1];
  return [minX,minY,maxX,maxY].map(n=>clamp((n+1)*.5));
}

// Scene planes supply simple polygons in local XZ coordinates. Clip ears to
// preserve concave edges so a table cutout cannot occlude a card.
export function planeVertices(surfaces) {
  const vertices=[];
  const turn=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
  for(const {matrix,polygon} of surfaces) {
    const points=Array.from(polygon);
    let area=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      area+=a.x*b.z-b.x*a.z;
    }
    const sign=Math.sign(area);
    while(points.length>=3) {
      const index=points.findIndex((b,i)=>{
        const a=points.at(i-1),c=points[(i+1)%points.length];
        return sign*turn(a,b,c)>1e-8 && !points.some(p=>p!==a && p!==b && p!==c &&
          sign*turn(a,b,p)>=0 && sign*turn(b,c,p)>=0 && sign*turn(c,a,p)>=0);
      });
      if(index<0) break;
      for(const p of [points.at(index-1),points[index],points[(index+1)%points.length]]) {
        vertices.push(...localPoint(matrix,p.x,p.y || 0,p.z));
      }
      points.splice(index,1);
    }
  }
  return new Float32Array(vertices);
}
