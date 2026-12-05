// Face proportions follow the saved Blender thumbnail. The canvas is uploaded once.
export function makeFrame(gl) {
  const face=document.createElement('canvas');
  face.width=face.height=1024;
  const g=face.getContext('2d');
  const metal=g.createLinearGradient(0,0,1024,1024);
  metal.addColorStop(0,'#f3f2e9');
  metal.addColorStop(.52,'#a7aaa5');
  metal.addColorStop(1,'#dedfd8');
  g.beginPath();
  g.roundRect(2,2,1020,1020,38);
  g.fillStyle=metal;
  g.fill();
  g.strokeStyle='#373c3b';
  g.lineWidth=7;
  g.stroke();
  g.save();
  g.clip();
  let seed=41;
  function noise(){seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}
  for(let n=0;n<2400;n++){
    g.fillStyle=n%2?'#ffffff40':'#24292330';
    g.fillRect(noise()*1024,noise()*1024,2+noise()*12,1+noise()*2);
  }
  g.beginPath();
  for(const [x,y] of [[55,106],[100,65],[955,65],[955,634],[650,940],[64,940]]) g.lineTo(x,y);
  g.closePath();
  g.strokeStyle='#616562';
  g.lineWidth=10;
  g.stroke();
  g.globalCompositeOperation='destination-out';
  g.fillStyle='#000';
  g.fill();
  g.globalCompositeOperation='source-over';
  g.fillStyle='#242824';
  g.font='bold 31px monospace';
  g.fillText('PASSTHRU-001 // E-INK',85,995);
  g.font='bold 18px monospace';
  g.fillText('POWER   /   INVERSE',80,45);
  g.fillText('MODE',864,940);
  g.beginPath();
  g.arc(891,851,46,0,Math.PI*2);
  g.fill();
  g.strokeStyle='#e2e4de';
  g.lineWidth=5;
  g.beginPath();
  g.arc(891,851,21,0,Math.PI*1.65);
  g.stroke();
  g.restore();
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,face);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE0);
}
