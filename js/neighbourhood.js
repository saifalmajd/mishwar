import * as T from 'three';

// Only generate projecting detail for nearby street-facing walls. Each edge has
// a stable seed so the same shutters reappear on return, regardless of route.
export function frontage(group, edges) {
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.78}),12000);
  mesh.count=0;
  mesh.frustumCulled=false;
  mesh.castShadow=mesh.receiveShadow=true;
  group.add(mesh);
  const cells=new Map(),cell=x=>Math.floor(x/50);
  for(const e of edges){
    if(e.b.h<6 || e.L<6)continue;
    const k=cell(e.mx)+','+cell(e.mz);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(e);
  }
  const obj=new T.Object3D(),color=new T.Color();
  let last;
  return (dt,cam)=>{
    const x=cell(cam.x),z=cell(cam.z),key=x+','+z;
    mesh.visible=cam.y<135;
    if(!mesh.visible||key===last)return;
    last=key;
    let n=0;
    for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++)for(const e of cells.get(i+','+j)||[]){
      const seed=Math.abs(Math.round(e.mx*17+e.mz*13));
      const wood=[0x476953,0x366575,0x76513b,0x64776e][seed%4], iron=0x474446;
      function box(u,v,d,w,h,l,c){
        if(n>=mesh.instanceMatrix.count)return;
        obj.position.set(e.mx+Math.cos(e.yaw)*u+e.nx*d,v,e.mz-Math.sin(e.yaw)*u+e.nz*d);
        obj.rotation.y=e.yaw;
        obj.scale.set(w,h,l);
        obj.updateMatrix();
        mesh.setMatrixAt(n,obj.matrix);
        mesh.setColorAt(n++,color.set(c));
      }
      const cols=Math.max(2,Math.round(e.L/4)), step=e.L/cols;
      for(let f=1;f<Math.min(5,e.b.floors);f++) {
        const y=f*3.2;
        const u=(seed%cols-(cols-1)/2)*step;
        if(seed%3===0 && e.gap>.85){
          box(u,y+.08,.51,3.15,.2,1.15,0xc0ad94);
          box(u,y+1.06,1.04,3.08,.07,.07,iron);
          for(let k=-4;k<=4;k++)box(u+k*.38,y+.58,1.04,.045,.93,.045,iron);
          for(const s of [-1,1])box(u+s*1.52,y+1.06,.53,.06,.07,1.05,iron);
          box(u-.8,y+.36,.7,.52,.36,.38,0xa96445);
          box(u-.8,y+.58,.7,.59,.22,.46,0x556b39);
        } else {
          box(u,y+.78,.12,2.1,.12,.32,0xcbb99c);
          for(const s of [-1,1])box(u+s*1.12,y+1.6,.105,.38,1.63,.13,wood);
        }
        if((seed+f)%3===1){
          const q=u>0?u-step:u+step;
          box(q,y+.54,.22,.96,.58,.44,0xd7d4c7);
          for(let k=0;k<5;k++)box(q-.1,y+.38+k*.08,.45,.58,.036,.03,0x747778);
        }
      }
    }
    mesh.count=n;
    for(const a of [mesh.instanceMatrix,mesh.instanceColor])if(a&&n){
      a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true;
    }
  };
}

export function harbour(Town, group) {
  const port=Town.find(m=>m.id==='gaza_port').obj;
  const boats=port.children.filter(m=>m.name==='moored');
  const wings=new T.InstancedMesh(new T.ConeGeometry(.115,.97,4).rotateZ(-Math.PI/2).translate(.48,0,0),new T.MeshStandardMaterial({color:0xfff9eb}),32);
  wings.frustumCulled=false;
  group.add(wings);
  const o=new T.Object3D();
  return (t,cam)=>{
    wings.visible=cam.distanceTo(port.position)<530;
    if(!wings.visible)return;
    boats.forEach((g,i)=>{
      g.rotation.z=.065*Math.sin(t*1.65+i*8);
      g.position.y=.12*Math.sin(t*1.65+i*8);
    });
    for(let i=0;i<16;i++){
      const a=i*4.3+t*(.15+.04*(i%4)),r=18+i*2.35;
      o.position.set(port.position.x-32+Math.cos(a)*r,9+i*.89+Math.sin(a*2),port.position.z+Math.sin(a)*r);
      for(let k=0;k<2;k++){
        o.rotation.set(0,-a+k*Math.PI,.14+.32*Math.sin(5*t+i)*Math.max(0,Math.sin(t+i)),'YXZ');
        o.updateMatrix();wings.setMatrixAt(i*2+k,o.matrix);
      }
    }
    wings.instanceMatrix.needsUpdate=true;
  };
}
