import * as THREE from 'three';

const vertexShader=`
  in vec3 position;
  out vec2 vUv;
  void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
`;

const fragmentShader=`
  precision highp float;
  uniform float uTime;
  uniform float uReveal;
  uniform vec2 uPointer;
  in vec2 vUv;
  out vec4 color;

  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y);
  }
  float fbm(vec2 p){
    float value=0.,amplitude=.54;
    mat2 turn=mat2(.8,.6,-.6,.8);
    for(int i=0;i<6;i++){value+=amplitude*noise(p);p=turn*p*2.03+7.13;amplitude*=.49;}
    return value;
  }
  float pocket(vec2 uv,vec2 center,vec2 radius){
    float distanceFromCenter=length((uv-center)/radius);
    return 1.-smoothstep(.58,1.,distanceFromCenter);
  }
  void main(){
    vec2 uv=vUv;
    vec2 drift=vec2(uTime*.011+sin(uTime*.075)*.035,-uTime*.0025+cos(uTime*.061)*.018)+uPointer*.018;
    float broad=fbm(uv*3.15+drift);
    float detail=fbm(uv*7.4-drift*.55);
    float cloud=smoothstep(.39,.68,broad*.78+detail*.32);

    float northWest=pocket(uv,vec2(-.03,.91),vec2(.36,.25));
    float west=pocket(uv,vec2(-.09,.52),vec2(.25,.24));
    float northEast=pocket(uv,vec2(1.03,.84),vec2(.3,.22));
    float east=pocket(uv,vec2(1.08,.46),vec2(.26,.23));
    float southEast=pocket(uv,vec2(.98,-.04),vec2(.32,.2));
    float mask=max(max(northWest,west),max(northEast,max(east,southEast)));
    float centerGuard=smoothstep(.27,.48,distance(uv,vec2(.52,.48)));
    mask*=centerGuard;

    float alpha=cloud*mask*(.44+uReveal*.12);
    vec3 warm=vec3(1.,.976,.925);
    vec3 shade=vec3(.77,.8,.82);
    vec3 tint=mix(shade,warm,smoothstep(.25,.9,uv.y+detail*.16));
    if(alpha<.008)discard;
    color=vec4(tint,alpha);
  }
`;

export function createVolumetricClouds(scene:THREE.Scene){
  const geometry=new THREE.PlaneGeometry(2,2);
  const material=new THREE.RawShaderMaterial({glslVersion:THREE.GLSL3,vertexShader,fragmentShader,uniforms:{uTime:{value:0},uReveal:{value:1},uPointer:{value:new THREE.Vector2()}},transparent:true,depthTest:false,depthWrite:false});
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;mesh.renderOrder=-10;scene.add(mesh);
  return{update(time:number,reveal:number,pointer:THREE.Vector2){material.uniforms.uTime.value=time;material.uniforms.uReveal.value=reveal;material.uniforms.uPointer.value.copy(pointer);},dispose(){scene.remove(mesh);geometry.dispose();material.dispose();}};
}
