// Orthographic, Z-up, matching the Blender model. The local asset stores
// indexed triangles with baked light, project IDs and monitor UVs.
async function createHangar(canvas, sources) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!gl || !window.DecompressionStream) throw Error('WebGL2 or gzip unavailable');
  const resource=await fetch('assets/hangar.bin');
  if(!resource.ok) throw Error('Mesh unavailable');
  const raw=await new Response(resource.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size=new DataView(raw).getUint32(0,true);
  const vertexData=new Uint8Array(raw,4,size*18);
  const indexData=new Uint8Array(raw,4+vertexData.length);
  const program=gl.createProgram();
  function shader(type,src) {
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    precision highp float;
    layout(location=0) in vec3 packedPosition;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 color;
    layout(location=3) in vec2 ids;
    layout(location=4) in vec2 uv;
    layout(location=5) in vec2 light;
    uniform vec3 rightward, upward, camera;
    uniform vec2 sizing, pan;
    uniform float spin;
    out vec3 N,world;
    out vec3 pigment;
    out vec2 tex;
    out vec2 bounce;
    flat out vec2 tags;
    void main(){
      vec3 p=packedPosition*.00025;
      N=normal;world=p;
      if (ids.y==1.) {
        mat2 r=mat2(cos(spin),sin(spin),-sin(spin),cos(spin));
        p.xz=r*(p.xz-vec2(0.,1.22))+vec2(0.,1.22);
        N.xz=r*N.xz;
      }
      gl_Position=vec4(vec2(dot(rightward,p),dot(upward,p))*sizing+pan,-dot(p,camera)*.064,1.);
      pigment=color;tex=uv;bounce=light;tags=ids;
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec3 N,pigment,world;
    in vec2 tex,bounce;
    flat in vec2 tags;
    uniform vec3 camera;
    uniform float clock,activeID;
    uniform sampler2D devices;
    out vec4 pixel;
    void main() {
      vec3 n=normalize(N);
      vec3 lamp=normalize(vec3(.25,-.58,1.));
      float facing=max(0.,dot(n,lamp));
      float soft=bounce.x;
      float sky=clamp(.55+.45*n.z,.0,1.);
      vec3 fill=mix(vec3(.45,.52,.69),vec3(.85,.91,1.),sky);
      vec3 diffuse=fill*(.28+.65*soft)+vec3(.54,.46,.36)*facing*bounce.y;
      vec3 c=pigment*sqrt(diffuse*.93);
      // Recessed runway lights chase towards the apron. Keep the floor paint matte.
      if(world.z>0.018 && world.z<0.033 && abs(world.x)<.61 && world.y < -4.35) {
        float light=pow(max(0.,cos(clock*3.4+world.y*3.2)),4.);
        c+=vec3(.4,.33,.22)*light;
      }
      float gloss=pow(max(dot(normalize(camera+lamp),n),0.),30.);
      c+=vec3(.09,.09,.095)*gloss*bounce.y;
      if(distance(pigment,vec3(.09,.224,.392))<.012) {
        vec3 r=reflect(-camera,n);
        c+=vec3(.14,.25,.38)*max(r.z,0.)*.68;
        c+=.19*vec3(.7,.9,1.)*pow(max(0.,cos(clock*.83+world.y*1.8+r.z)),45.);
        c+=smoothstep(.958,.995,dot(r,normalize(vec3(-.55,-.28,.78))))*.55;
        c+=smoothstep(.984,.999,dot(r,normalize(vec3(.4,.56,.73))))*.53;
      }
      if(tags.y>=10.) {
        vec2 q=(vec2(mod(tags.y,2.),floor((tags.y-10.)*.5))+clamp(tex,.007,.993))*.5;
        c=texture(devices,q).rgb*.95+vec3(.04,.045,.05);
      }
      if(tags.y==3.)c+=.7*pow(max(0.,cos(clock*4.7)),8.);
      if(tags.x==activeID&&activeID>0.) {
        float rim=pow(1.-abs(dot(camera,n)),2.);
        c+=vec3(.05,.075,.12)+vec3(.11,.21,.32)*rim;
      }
      pixel=vec4(c,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  function buffer(type,data){
    gl.bindBuffer(type,gl.createBuffer());gl.bufferData(type,data,gl.STATIC_DRAW);
  }
  buffer(gl.ARRAY_BUFFER,vertexData);
  buffer(gl.ELEMENT_ARRAY_BUFFER,indexData);
  const bytes=gl.UNSIGNED_BYTE;
  [[3,gl.SHORT,false,0],[3,gl.BYTE,true,6],[3,bytes,true,9],[2,bytes,false,12],[2,bytes,true,14],[2,bytes,true,16]].forEach(([n,type,norm,start],i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,type,norm,18,start);
  });
  const atlas=document.createElement('canvas');atlas.width=1024;atlas.height=640;
  const ctx=atlas.getContext('2d');
  ctx.fillStyle='#9bbfea';ctx.fillRect(0,0,1024,640);
  await Promise.all(sources.map(async(img,i)=>{
    try{await img.decode();ctx.drawImage(img,i%2*512,Math.floor(i/2)*320,512,320)}catch{}
  }));
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,bytes,atlas);gl.generateMipmap(gl.TEXTURE_2D);
  const u={};
  for(const k of ['upward','rightward','camera','sizing','pan','spin','clock','activeID'])
    u[k]=gl.getUniformLocation(program,k);
  const paint=()=>{
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indexData.length/4,gl.UNSIGNED_INT,0);
  };
  const indices=new Uint32Array(indexData.slice().buffer);
  const hit=picker(raw,size,indices);
  let pose=null,angle;

  return {
    render(view,time,spin,active){
      pose=view;angle=spin;
      const {w,h,scale,cx,cy,right,up,eye}=view;
      const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3150000/(w*h)));
      const width=Math.round(w*ratio),height=Math.round(h*ratio);
      if(canvas.width!==width||canvas.height!==height){
        canvas.width=width;canvas.height=height;
        gl.viewport(0,0,width,height);
      }
      gl.uniform3fv(u.rightward,right);gl.uniform3fv(u.upward,up);gl.uniform3fv(u.camera,eye);
      gl.uniform2f(u.sizing,2*scale/w,2*scale/h);gl.uniform2f(u.pan,2*cx/w-1,1-2*cy/h);
      gl.uniform1f(u.clock,time);gl.uniform1f(u.spin,spin);gl.uniform1f(u.activeID,active);
      paint();
    },
    pick(x,y){return pose?hit(pose,angle,x,y):0}
  };
}

// Orthographic picking without a synchronous GPU readback. Project the indexed
// vertices into a ray-centred basis, then take the nearest covering triangle.
function picker(raw,size,indices){
  const xyz=new Int16Array(raw,4,size*9);
  const ids=new Uint8Array(raw,4,size*18);
  const screen=new Float32Array(size*3);
  const moving=[];
  for(let i=0;i<size;i++)if(ids[i*18+13]===1)moving.push(i);
  return function({right,up,eye,cx,cy,scale},spin,x,y){
    const px=(x-cx)*4000/scale,py=(cy-y)*4000/scale;
    const projectPoint=(i,a,b,c)=>{
      screen[i*3]=a*right[0]+b*right[1]-px;
      screen[i*3+1]=a*up[0]+b*up[1]+c*up[2]-py;
      screen[i*3+2]=a*eye[0]+b*eye[1]+c*eye[2];
    };
    for(let i=0;i<size;i++)projectPoint(i,xyz[i*9],xyz[i*9+1],xyz[i*9+2]);
    const s=Math.sin(spin),c=Math.cos(spin);
    for(const i of moving){
      const a=xyz[i*9],z=xyz[i*9+2]-4880;
      projectPoint(i,c*a-s*z,xyz[i*9+1],s*a+c*z+4880);
    }
    let best=-Infinity,selected=0;
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
      const ax=screen[a],bx=screen[b],cx=screen[c];
      if((ax<0&&bx<0&&cx<0)||(ax>0&&bx>0&&cx>0))continue;
      const ay=screen[a+1],by=screen[b+1],cy=screen[c+1];
      const u=bx*cy-by*cx,v=cx*ay-cy*ax,w=ax*by-ay*bx;
      if(Math.min(u,v,w)<0&&Math.max(u,v,w)>0)continue;
      const depth=(u*screen[a+2]+v*screen[b+2]+w*screen[c+2])/(u+v+w);
      if(depth>best){best=depth;selected=ids[indices[i]*18+12]}
    }
    return selected;
  };
}
