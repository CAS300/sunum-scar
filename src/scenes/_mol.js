import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const P = Paper.PAL, V = T.Vector3, TAU = Math.PI * 2;
const bases = { A:P.sageDk, C:P.blueDk, G:P.mustardDk, T:P.terracotta };
const complement = { A:"T", T:"A", G:"C", C:"G" };
const noise = (seed, t) => Paper.mulberry32(seed ^ Math.imul(Math.round(t*65536), 0x9e3779b1))();
let gpu, gradient;
const live = new Set();

function renderer() {
  if (gpu === undefined) {
    const canvas = document.createElement("canvas");
    const opts = {alpha:true, antialias:true};
    const context = canvas.getContext("webgl2", opts);
    gpu = context && new T.WebGLRenderer({canvas, context, ...opts});
    gpu?.setPixelRatio(1);
  }
  return gpu && !gpu.getContext().isContextLost() ? gpu : null;
}

function toon(color) {
  if (!gradient) {
    gradient = new T.DataTexture(new Uint8Array([60,155,255]),3,1,T.RedFormat);
    gradient.needsUpdate = true;
  }
  return new T.MeshToonMaterial({color, gradientMap:gradient});
}

function outline(mesh) {
  const shell = new T.Mesh(mesh.geometry, new T.MeshBasicMaterial({color:P.charcoal,side:T.BackSide}));
  shell.scale.setScalar(1.04);
  mesh.add(shell);
  return mesh;
}

function studio(w,h) {
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,1,6000);
  camera.position.z = 3000;
  const key = new T.DirectionalLight(P.cardstock,2.1);
  key.position.set(-3,5,4);
  scene.add(key,new T.HemisphereLight(P.cardstock,P.bluePale,1.75));
  live.add(scene);
  return {scene,camera};
}

function destroy(root) {
  const resources = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) resources.add(o);
    if (o.geometry) resources.add(o.geometry);
    if (o.material) resources.add(o.material);
  });
  resources.forEach(o => o.dispose());
  root.clear();
  live.delete(root);
  if (!live.size) {
    gradient?.dispose();
    gpu?.dispose();
    gradient = gpu = undefined;
  }
}

function paint(ctx, scene, camera, rect, {shadow=true, lens, resolution=1}={}) {
  const r = renderer();
  if (!r) {
    ctx.canvas.dataset.render = "paper";
    return null;
  }
  const {x,y,w,h} = rect;
  camera.userData.rect = rect;
  const W = Math.round(w*resolution), H = Math.round(h*resolution);
  if (r.domElement.width !== W || r.domElement.height !== H) r.setSize(W,H,false);
  r.render(scene,camera);
  ctx.canvas.dataset.render = "three";
  ctx.save();
  if (shadow) Object.assign(ctx,{shadowColor:"rgba(36,49,57,.35)",shadowOffsetX:6,shadowOffsetY:8,shadowBlur:10});
  if (lens != null) {
    const u = Paper.clamp01(lens);
    const circle = (radius,fill) => {
      ctx.beginPath();
      ctx.ellipse(x+w/2,y+h/2,radius*u,radius*u*(.35+.65*u),0,0,TAU);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const radius = Math.min(w,h)/2;
    circle(radius,P.cream);
    circle(radius-19,P.terracotta);
    circle(radius-25,P.charcoal);
    ctx.clip();
  }
  ctx.drawImage(r.domElement,x,y,w,h);
  ctx.restore();
  return r.info.render;
}

function project(camera,point) {
  const {x,y,w,h} = camera.userData.rect;
  const p = point.clone().project(camera);
  return {x:x+(1+p.x)*w/2, y:y+(1-p.y)*h/2};
}

function labels(ctx,camera,items) {
  const boxes = window.__molLabels = [];
  const tags = [];
  for (const {text,point,dx=0,dy=-60,fill=P.cardstock,ink=P.ink,size=26} of items) {
    const a = project(camera,point);
    const fontSize = Math.max(24,size);
    ctx.font = Paper.fSans(fontSize,700);
    const w = ctx.measureText(text).width+24, h = fontSize+14;
    const x = T.MathUtils.clamp(a.x+dx-w/2,12,ctx.canvas.width-w-12);
    let y = a.y+dy-h/2;
    // Search outwards from the intended row, keeping leaders in sequence order.
    for (let i=0; i<=ctx.canvas.height/6; i++) {
      y = a.y+dy-h/2 + (i%2 ? 1 : -1)*Math.ceil(i/2)*12;
      if (y<12 || y+h>ctx.canvas.height-12) continue;
      if (!boxes.some(b => x<b.x+b.w+9 && x+w+9>b.x && y<b.y+b.h+9 && y+h+9>b.y)) break;
    }
    boxes.push({text,x,y,w,h,fontSize});
    tags.push(() => Paper.drawTag(ctx,x,y+h/2,text,{fontSize,fill,textColor:ink,padX:12,padY:7}));
    Paper.drawLeader(ctx,x+w/2,y+h/2,a.x,a.y,P.cream);
  }
  tags.forEach(draw => draw());
  return boxes;
}

const up = new V(0,1,0);
function batch(root,geo,capacity) {
  const mesh = new T.InstancedMesh(geo,toon(),capacity);
  mesh.frustumCulled = false;
  root.add(mesh);
  const obj = new T.Object3D(), tint = new T.Color();
  return {
    reset() { mesh.count=0; },
    put(pos,dir,x,y,z,color) {
      obj.position.copy(pos);
      obj.scale.set(x,y,z);
      obj.quaternion.setFromUnitVectors(up,dir);
      obj.updateMatrix();
      mesh.setMatrixAt(mesh.count,obj.matrix);
      mesh.setColorAt(mesh.count++,tint.set(color));
    },
    flush() {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  };
}

// Local coordinates in nm. Strand 0 runs 5′ to 3′ along +X, strand 1 along −X.
function duplex({seq, single=false, flat=false, colors, mismatch=[], paired=()=>true}) {
  const n=seq.length, root=new T.Group();
  const beads=batch(root,new T.SphereGeometry(1,8,6),2*n);
  const sugars=batch(root,new T.CylinderGeometry(1,1,1,5),2*n);
  const plates=batch(root,new RoundedBoxGeometry(1,1,1,1,.14),4*n);
  const rods=batch(root,new T.CylinderGeometry(1,1,1,6),5*n);
  const parts=[beads,sugars,plates,rods];
  const phosphates=[[],[]], centers=[[],[]], bonds=[];
  const style = {open:0, strength:1, from:0, to:0, edge:P.terracotta};
  const defaultPair=paired;
  function pose({open=0,strength=1,from=0,to=0,edge=P.terracotta,backbone=colors,phase=0,
      untwist=0,range=[0,n],paired=defaultPair,length=n,loop=0}={}) {
    parts.forEach(b => b.reset());
    for (let i=0;i<length;i++) {
      const split = i>=range[0] && i<range[1] ? open : 0;
      const angle = (TAU*(i-(n-1)/2)/10.5+phase)*(flat?0:1-untwist);
      const gap = flat ? Math.PI : (150+30*untwist)*Math.PI/180;
      const pair = phosphates.map((row,s) => {
        const theta = angle+s*gap;
        const x=i-(n-1)/2;
        const bend=Math.max(0,1-Math.abs(x)/6)*Math.PI;
        const extra=loop*(1-Math.cos(bend));
        return row[i]=new V(.34*x-.16*loop*Math.sign(x)*Math.min(6,Math.abs(x)),
          Math.cos(theta)+(s?-1:1)*split+.75*extra,Math.sin(theta)+extra);
      });
      const axis = pair[1].clone().sub(pair[0]).normalize();
      const bad = mismatch.includes(i);
      const hasPair = !single && paired(i);
      for (let s=0;s<(hasPair?2:1);s++) {
        const point=pair[s], dir=axis.clone().multiplyScalar(s?-1:1);
        const color = backbone?.(i,s) ?? (s?P.dustyBlue:P.terracotta);
        beads.put(point,up,.119,.119,.119,color);
        if (i>0 && (!s || paired(i-1))) {
          const d = point.clone().sub(phosphates[s][i-1]);
          const len=d.length();
          rods.put(point.clone().addScaledVector(d,-.5),d.normalize(),.071,len,.071,color);
        }
        const sugar=point.clone().addScaledVector(dir,.165);
        sugars.put(sugar,new V(0,-dir.z,dir.y),.126,.14,.126,P.cream);
        const base = s ? (bad?seq[i]:complement[seq[i]]) : seq[i];
        const len = "AG".includes(base) ? .68 : .45;
        if (bad) dir.applyAxisAngle(new V(0,0,1),s ? .42 : -.42);
        const center=centers[s][i]=sugar.clone().addScaledVector(dir,.106+len/2);
        plates.put(center,dir,.19,len,.13,bases[base]);
        if (i>=from && i<to) plates.put(center,dir,.238,len+.048,.105,edge);
      }
      bonds[i] = bad || !hasPair || split || !strength ? 0 : ("AT".includes(seq[i])?2:3);
      for (let j=0;j<bonds[i];j++) {
        const p = pair[0].clone().lerp(pair[1],.5).addScaledVector(axis,"AG".includes(seq[i]) ? .115 : -.115);
        p.x += (j-(bonds[i]-1)/2)*.061;
        rods.put(p,axis,.016,(pair[0].distanceTo(pair[1])-1.65)*strength,.016,P.cardstock);
      }
    }
    parts.forEach(b => b.flush());
    return root;
  }
  Object.assign(root,{seq,phosphates,centers,bonds,pose,
    unzip(u) {style.open=u; return pose(style);},
    hbond(u) {style.strength=u; return pose(style);},
    highlight(from,to,edge) {Object.assign(style,{from,to,edge}); return pose(style);},
    strandColor([a,b],color) {style.backbone=(i,s)=>i>=a && i<b ? color : colors?.(i,s); return pose(style);},
    ends() {
      return phosphates.slice(0,single?1:2).flatMap((row,s)=>[0,n-1].map((i,k)=>({
        point:root.localToWorld(row[i].clone()),text:s===k?"5′":"3′",dx:k?50:-50,dy:s?38:-38
      })));
    }
  });
  return pose();
}

function primer(len,colors=P.mustard,seq="ACGTTGCACT".repeat(Math.ceil(len/10))) {
  return duplex({seq:seq.slice(0,len),flat:true,single:true,
    colors:i=>Array.isArray(colors)?colors[i]:colors});
}

function pyrophosphate() {
  const g=new T.Group();
  for (const x of [-.092,.092]) bead(g,P.mustard,x,0,0,.104);
  return g;
}

function piece(group,geometry,color,x=0,y=0,z=0) {
  const m=new T.Mesh(geometry,toon(color));
  m.position.set(x,y,z);
  group.add(m);
  return m;
}
const box=(w,h,d)=>new RoundedBoxGeometry(w,h,d,1,.06);
function bead(g,c,x,y,z,r) {
  return piece(g,new T.SphereGeometry(r,10,7),c,x,y,z);
}
function thread(g,points,r,color) {
  return piece(g,new T.TubeGeometry(new T.CatmullRomCurve3(points),points.length*2,r,6),color);
}
function nucleotide(base,stop) {
  const g=new T.Group(), color=bases[base];
  const len="AG".includes(base) ? .68 : .45;
  piece(g,box(.2,len,.13),color,0,-len/2);
  piece(g,new T.CylinderGeometry(.16,.16,.14,5),P.cream,0,.08).rotation.x=Math.PI/2;
  g.phosphates=[0,1,2].map(i=>bead(g,P.mustard,-.17*(i+1),.23+i*.105,0,.104));
  if (stop) {
    piece(g,box(.31,.09,.18),P.charcoal,0,-len);
    piece(g,box(.05,.43,.05),P.cream,0,.38);
    piece(g,box(.38,.24,.06),color,.18,.51);
  }
  return g;
}
function polymerase() {
  const g = new T.Group();
  const palm = outline(piece(g,new T.DodecahedronGeometry(1,0),P.cardstock,0,.2,-.52));
  palm.scale.set(1.26,1.12,.55);
  for (let j=0;j<4;j++) {
    const finger=outline(piece(g,new T.CapsuleGeometry(.195,.75-j*.07,2,6),P.cream,-.56+j*.38,.96,.04));
    finger.rotation.x = -.98;
  }
  const thumb=outline(piece(g,new T.CapsuleGeometry(.31,.85,2,7),P.cardstock,-.64,-.42,.04));
  thumb.rotation.z=-.97;
  thumb.rotation.x=1.1;
  return g;
}
function agarose(seed=41) {
  const g=new T.Group(), rng=Paper.mulberry32(seed);
  for (let i=0;i<32;i++) {
    const y=rng()*8-4;
    thread(g,Array.from({length:11},(_,j)=>new V(j*.8-4,y+rng()-.5,rng()-.5)),.025,P.creamDeep)
      .rotation.z=rng()*Math.PI;
  }
  return g;
}
function plasmid(open=0) {
  const g=new T.Group(), start=.5*Math.PI+open/2;
  for (let s=0;s<2;s++) {
    const path=Array.from({length:181},(_,i)=>{
      const a=start+(TAU-open)*i/180, t=TAU*12*i/180+s*Math.PI;
      const r=2+.135*Math.cos(t);
      return new V(r*Math.cos(a),r*Math.sin(a),.135*Math.sin(t));
    });
    thread(g,path,.082,s?P.dustyBlue:P.terracotta);
  }
  for (const a of [start,Math.PI/2-open/2-.53])
    piece(g,new T.TorusGeometry(2,.19,8,20,.53),P.dustyBlue).rotation.z=a;
  return g;
}
function ligase() {
  const g=new T.Group();
  for(const side of [-1,1]) outline(piece(g,box(.23,.64,.27),P.mustard,side*.24));
  outline(piece(g,box(.7,.2,.29),P.mustard,0,.29));
  return g;
}
function ecoli() {
  const g=new T.Group();
  const wall=piece(g,new T.CapsuleGeometry(1,2.3,6,18),P.sagePale);
  wall.rotation.z=Math.PI/2;
  Object.assign(wall.material,{transparent:true,opacity:.6,depthWrite:false});
  thread(g,Array.from({length:81},(_,i)=>new V(1.21*Math.sin(i*.24),.49*Math.cos(i*.83),.3*Math.sin(i))),.043,P.blueDk);
  return g;
}
function plantCell() {
  const g=new T.Group();
  outline(piece(g,box(5,3.4,.7),P.sage));
  piece(g,box(4.64,3.04,.54),P.cream,0,0,.17);
  piece(g,box(2.4,1.9,.35),P.bluePale,-.47,0,.53);
  bead(g,P.terraPale,1.32,-.17,.63,.61);
  for (let i=0;i<10;i++)
    bead(g,P.sageDk,(i%5-2)*.85,i<5?1.2:-1.2,.6,.22).scale.x=1.52;
  return g;
}
function nucleosome() {
  const g=new T.Group();
  outline(piece(g,new T.CylinderGeometry(1,1,1.6,18),P.mustardPale));
  for (let s=0;s<2;s++)
    thread(g,Array.from({length:101},(_,i)=>{
      const a=1.65*TAU*i/100;
      return new V(1.08*Math.cos(a),i*.014-.77+s*.15,1.08*Math.sin(a));
    }),.067,s?P.dustyBlue:P.terracotta);
  return g;
}
function tube() {
  const g=new T.Group();
  const shell=piece(g,new T.CylinderGeometry(.91,.55,3,24,1,true),P.bluePale);
  Object.assign(shell.material,{transparent:true,opacity:.42,side:T.DoubleSide,depthWrite:false});
  for (const s of [-1,1])
    piece(g,new T.TorusGeometry(s>0?.91:.55,.08,8,24),P.cream,0,1.5*s).rotation.x=Math.PI/2;
  return g;
}

window.Mol={renderer,studio,paint,project,labels,noise,toon,outline,destroy,duplex,primer,pyrophosphate,
  dNTP:base=>nucleotide(base,false),ddNTP:base=>nucleotide(base,true),
  polymerase,agarose,plasmid,ligase,ecoli,plantCell,nucleosome,tube};

