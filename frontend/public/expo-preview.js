// Simplified from the Virtual Expo campus: ten halls, green roofs and tree-lined paths.
export function createExpoPreview(THREE){
 const scene=new THREE.Scene();scene.background=new THREE.Color('#c8deda');
 const campus=new THREE.Group();scene.add(campus);
 const geometry=new THREE.BoxGeometry(1,1,1),materials=new Map();
 const material=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color}));return materials.get(color);};
 const box=(at,size,color,parent=campus)=>{const m=new THREE.Mesh(geometry,material(color));m.position.set(...at);m.scale.set(...size);parent.add(m);return m;};
 box([0,-.4,10],[115,.6,155],'#c3d1bd');
 box([0,-.05,5],[23,.2,124],'#e0e5de');
 box([0,.06,5],[2,.04,124],'#b1bdb4');
 for(let i=0;i<10;i++){
  const hall=new THREE.Group();hall.position.set((i<5?-1:1)*29,0,-42+(i%5)*24);campus.add(hall);
  box([0,.05,0],[34,.2,21],'#edf1ed',hall);
  box([0,4,0],[30,8,17],'#f5f5eb',hall);
  box([0,8.2,0],[31,.6,18],'#153642',hall);
  box([0,8.6,0],[27,.25,14],'#789b63',hall);
  box([0,3.7,8.6],[25,5.6,.3],'#173e4d',hall);
  box([0,2.8,8.85],[9,5.5,.35],'#73b7c0',hall);
  box([0,6.3,9],[10,.18,.4],'#91efc6',hall);
  box([-hall.position.x/2,.03,9],[14,.1,5],'#e0e5de',hall);
 }
 box([0,3.5,67],[24,7,11],'#f8f7ed');
 box([0,7.2,67],[27,.6,14],'#153642');
 box([0,3.1,72.7],[18,5.8,.3],'#73aeb9');
 const foliage=new THREE.IcosahedronGeometry(2.4,1);
 for(let i=0;i<22;i++){
  const x=(i%2?1:-1)*49,z=-52+Math.floor(i/2)*12;
  box([x,1.4,z],[.55,2.8,.55],'#877b60');
  const tree=new THREE.Mesh(foliage,material(i%2?'#4e7861':'#63876a'));tree.position.set(x,4,z);campus.add(tree);
 }
 for(let i=0;i<24;i++)box([(i%2?1:-1)*11,1.65,-54+Math.floor(i/2)*10],[.35,3.3,.35],'#21434b');
 scene.add(new THREE.AmbientLight('#ffffff',1.5),new THREE.HemisphereLight('#efffff','#799782',1.5));
 const sun=new THREE.DirectionalLight('#ffffff',2.5);sun.position.set(40,65,35);scene.add(sun);
 const camera=new THREE.OrthographicCamera(-110,110,44,-44,.1,500);
 const target=new THREE.WebGLRenderTarget(1024,410,{depthBuffer:true});
 // Render only when nearby. Reuse the studio renderer and preserve XR state.
 function render(renderer,time,reduced){
  const angle=.69+(reduced?0:time*.016),radius=190;
  camera.position.set(Math.sin(angle)*radius,120,10+Math.cos(angle)*radius);camera.lookAt(0,0,10);
  const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled;
  try{renderer.xr.enabled=false;renderer.setRenderTarget(target);renderer.render(scene,camera);}
  finally{renderer.setRenderTarget(previous);renderer.xr.enabled=xr;}
 }
 return {texture:target.texture,render};
}
