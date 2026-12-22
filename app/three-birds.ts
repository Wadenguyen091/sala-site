import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

type BirdRig={root:THREE.Group;mixer:THREE.AnimationMixer;offset:THREE.Vector3;phase:number};
type FlockOptions={width?:number;height?:number;y?:number;seed?:number;color?:number;opacity?:number;speed?:number;rise?:number;size?:number;direction?:'left'|'right'};

const formation=[
  [.3,0],[.08,.14],[.08,-.14],[-.15,.27],[-.15,-.27],
  [-.38,.38],[-.38,-.38],[-.58,.19],[-.58,-.19],[-.76,0],
] as const;

export function createBirdFlock(scene:THREE.Scene,count:number,{width=6,height=1.2,y=.45,seed=0,color=0xfffdf1,opacity=.9,speed=.032,rise=.9,size=.0012,direction='right'}:FlockOptions={}){
  const rigs:BirdRig[]=[];
  const directionSign=direction==='right'?1:-1;
  let aspect=16/9;
  let previous=0;
  let latestTime=0;
  let disposed=false;

  const place=(time:number)=>{
    const progress=(time*speed+.18+seed*.047)%1;
    const travelX=(-width*.76+progress*width*1.52)*directionSign;
    const responsiveRise=rise*THREE.MathUtils.clamp(1.34/aspect,.74,1.38);
    const travelY=(progress-.5)*responsiveRise;
    const flightAngle=Math.atan2(responsiveRise,width*1.52)*directionSign;
    for(const rig of rigs){
      rig.root.position.x=travelX+rig.offset.x*directionSign;
      rig.root.position.y=y+travelY+rig.offset.y+Math.sin(time*.7+rig.phase)*.025;
      rig.root.position.z=rig.offset.z+Math.sin(time*.28+rig.phase)*.045;
      rig.root.rotation.z=flightAngle+Math.sin(time*.38+rig.phase)*.018;
    }
  };

  new GLTFLoader().load('/assets/stork.glb',gltf=>{
    if(disposed)return;
    for(let i=0;i<count;i++){
      const root=new THREE.Group();
      const model=clone(gltf.scene);
      const point=formation[i%formation.length];
      const tier=Math.floor(i/formation.length);
      const phase=(i*.87+seed)%6.283;
      const offset=new THREE.Vector3(point[0]-.18*tier,point[1]*height,-(i%4)*.34);

      model.scale.setScalar(size*(.86+(i%4)*.08));
      model.rotation.y=direction==='right'?Math.PI/2:-Math.PI/2;
      model.traverse(object=>{
        if(!(object instanceof THREE.Mesh))return;
        object.frustumCulled=false;
        object.material=new THREE.MeshBasicMaterial({
          color,
          side:THREE.DoubleSide,
          transparent:true,
          opacity:opacity*(.8+(i%4)*.055),
          depthWrite:false,
          toneMapped:false,
        });
      });

      root.add(model);
      scene.add(root);
      const mixer=new THREE.AnimationMixer(model);
      if(gltf.animations[0]){
        const action=mixer.clipAction(gltf.animations[0]);
        action.time=(phase%1)*action.getClip().duration;
        action.timeScale=.76+(i%4)*.06;
        action.play();
      }
      rigs.push({root,mixer,offset,phase});
    }
    previous=latestTime;
    place(latestTime);
  });

  return{
    setAspect(next:number){aspect=Math.max(next,.45);},
    update(time:number){
      latestTime=time;
      const delta=previous?Math.min(Math.max(time-previous,0),.05):1/60;
      previous=time;
      for(const rig of rigs)rig.mixer.update(delta);
      place(time);
    },
    dispose(){
      disposed=true;
      const geometries=new Set<THREE.BufferGeometry>();
      const materials=new Set<THREE.Material>();
      for(const rig of rigs){
        rig.mixer.stopAllAction();
        rig.root.traverse(object=>{
          if(!(object instanceof THREE.Mesh))return;
          geometries.add(object.geometry);
          const entries=Array.isArray(object.material)?object.material:[object.material];
          entries.forEach(material=>materials.add(material));
        });
        scene.remove(rig.root);
      }
      geometries.forEach(geometry=>geometry.dispose());
      materials.forEach(material=>material.dispose());
      rigs.length=0;
    },
  };
}
