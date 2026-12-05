const definitions = [
  ['E-INK', '#d2d0bd', ['Paper','Inverse','Shadow ramp','Highlight ramp'], ['Contrast','Threshold']],
  ['ASCII', '#ffbc68', ['Sparse glyphs','Dense type','Inverted'], ['Cell size','Contrast']],
  ['GLITCH', '#f479cf', ['Channel split','Scan tears','Block drift'], ['Offset','Drift']],
  ['CRT & VHS', '#b48bc4', ['Shadow mask','Tape bleed','Tracking wobble'], ['Scanlines','Bleed']],
  ['GAME BOY', '#a8b76a', ['Pea green','Pale LCD','Inverted LCD'], ['Pixel size','Tone bias']],
  ['THERMAL VISION', '#e47e56', ['Iron','White-hot','Cool gradient'], ['Range','Contrast']],
  ['RISOPRINT / HALFTONE', '#ff8b7b', ['Two inks','Dot screen','Misregistration'], ['Dot pitch','Ink offset']],
  ['MANGA / INK LINEART', '#df615b', ['Fine pen','Heavy brush','Screentone'], ['Line weight','Threshold']],
  ['BLUEPRINT / CAD', '#61a4f0', ['Cyan drafting','Inverse print','Contour grid'], ['Edge gain','Grid spacing']],
  ['NIGHT VISION', '#62b68a', ['Green phosphor','Monochrome','Grain'], ['Gain','Grain']],
  ['KALEIDOSCOPE / PRISM', '#a789f7', ['Mirror facets','Radial repeat','Spectral split'], ['Segments','Split']],
  ['X-RAY SCANNER', '#62cdcf', ['Negative','Luminous contours','Density bands'], ['Edge gain','Density']],
];
export const deck = definitions.map(([name,color,variants,controls], index) => {
  const id = 'PASSTHRU-' + String(index + 1).padStart(3,'0');
  return {id,index,name,color,variants,controls,label:id+' // '+name,
    rgb:[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)};
});
export const defaults = () => [.5,.5];
export function newCard(preset, matrix, id) {
  return {preset:deck[preset],matrix:new Float32Array(matrix),id,variant:0,values:defaults(),
    owner:null,velocity:[0,0,0],spin:0,sleeping:false,configure:false};
}
