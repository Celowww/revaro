// REVARO · procedural showroom. Metres, +Z is the front axle direction.
window.mountOrbit=function(host){
 const T=window.THREE, scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.05,90);
 const renderer=new T.WebGLRenderer({antialias:true,alpha:false});
 renderer.setPixelRatio(Math.min(2,devicePixelRatio));
 const canvas=renderer.domElement;
 canvas.tabIndex=0;canvas.setAttribute('aria-label','Осмотр машины. Вращение мышью, пальцем или клавишами со стрелками.');
 host.append(canvas);
 const group=new T.Group();scene.add(group);
 const make=(parent,geo,mat,x=0,y=0,z=0)=>{
   const m=new T.Mesh(geo,mat);parent.add(m);m.position.set(x,y,z);return m;
 };
 const metal=(color,metalness=.5,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
 const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide});
 const rubber=metal(0x16191e,.04,.74),chrome=metal(0xbcc5ce,.86,.21),black=metal(0x12161a,.25,.25),glass=metal(0x152636,.72,.125),tail=flat(0xff3024),day=flat(0xe4f6ff),red=metal(0xe33013);
 const box=(g,m,x,y,z,w,h,d)=>make(g,new T.BoxGeometry(w,h,d),m,x,y,z);
 const drum=(g,m,x,y,z,r,d)=>make(g,new T.CylinderGeometry(r,r,d,48),m,x,y,z);
 const env=document.createElement('canvas');env.width=1024;env.height=512;
 const pen=env.getContext('2d');
 function studio(cool){
  const g=pen.createLinearGradient(0,0,0,512);
  for(const [t,col] of [[0,'#eeeeff'],[.21,'#495267'],[.45,'#131921'],[.51,cool?'#81bcff':'#ffb377'],[.535,'#161923'],[.9,'#666a73']])g.addColorStop(t,col);
  pen.fillStyle=g;pen.fillRect(0,0,1024,512);
  pen.fillStyle='#fff';
  for(let i=0;i<4;i++){pen.fillRect(30+256*i,60,182,64);pen.fillRect(55+i*256,150,22,106);pen.fillRect(95+i*256,180,118,9)}
  const tx=new T.CanvasTexture(env);tx.mapping=T.EquirectangularReflectionMapping;tx.colorSpace=T.SRGBColorSpace;
  scene.environment?.dispose();scene.environment=tx;
 }
 const sky=new T.HemisphereLight(0xfffaff,0x90929e,1.22);scene.add(sky);
 const key=new T.DirectionalLight(0xffedd7,2.1);key.position.set(5,7,3);scene.add(key);
 const rim=new T.DirectionalLight(0x82cfff,1.35);rim.position.set(-4,4,-3);scene.add(rim);
 scene.fog=new T.FogExp2(0x0b111c,.045);scene.background=new T.Color(0x0b111c);
 drum(scene,metal(0x0b0e14,.42,.55),0,-.12,0,22,.2);
 const ring=flat(0xffb55b);
 const wall=metal(0x161b23,.24,.53);
 make(scene,new T.CylinderGeometry(19,19,10,96,1,true),wall,0,3.9,0);
 for(const y of [.13,4.7])make(scene,new T.TorusGeometry(18.72,.04,8,120),ring,0,y,0).rotation.x=Math.PI/2;
 for(const r of [2.91,2.99,5,8])make(scene,new T.RingGeometry(r,r+.012,160),r<3?ring:black,0,-.01,0).rotation.x=-Math.PI/2;
 for(let i=0;i<48;i++){
 const a=i*Math.PI/24;box(scene,i%6?black:ring,Math.sin(a)*18.8,3.8,Math.cos(a)*18.8,.14,8,.14);
 }
 const shade=document.createElement('canvas');shade.width=shade.height=256;
 const sc=shade.getContext('2d'),v=sc.createRadialGradient(128,128,5,128,128,128);
 v.addColorStop(0,'black');v.addColorStop(.63,'#000e');v.addColorStop(1,'#0000');sc.fillStyle=v;sc.fillRect(0,0,256,256);
 const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false});
 function car(c,d){
 const id=c.id,bmw=id.startsWith('bmw'),p=id.startsWith('porsche'),n=id.includes('bronto'),t=id.startsWith('jetour'),vesta=id.includes('vesta'),boxy=n||t,sw=c.bodyType.includes('Универсал'),suv=/Внедорожник|Кроссовер/.test(c.bodyType);
 const L=d[1]/1000,W=d[2]/1000,H=d[3]/1000,B=W/2,Z=L/2,R=boxy?.393:suv?.366:bmw?.351:p?.34:.32;
 const color=id.includes('f90')?0x9ca5af:id.includes('f10')?0x274884:bmw?0x527187:p?(id.includes('gt3')?0xe9bd54:0x98b5bf):n?0x406149:t?0x637b71:vesta?(id.includes('sport')?0xcbd1d9:0xb42c34):id.includes('azimut')?0xd4b898:id.includes('volga')?0x466583:id.includes('skoda')?0x638278:0xb4bdc8;
 const paint=new T.MeshPhysicalMaterial({color,metalness:.61,roughness:.31,clearcoat:.6,clearcoatRoughness:.26,side:T.DoubleSide});
 const g=new T.Group();group.add(g);
 const base=suv?.195:.14,hood=H*(p?.593:boxy?.66:.62),wheelZ=[-Z*(n?.61:.63),Z*(n?.61:.61)];
 make(g,new T.PlaneGeometry(W*1.7,L*1.36),shadow,0,.001,0).rotation.x=-Math.PI/2;
 // Sweep curved cross sections from the rear bumper to the nose.
 function shell(rows,material){
 const pts=[],idx=[],count=rows[0].length;
 rows.forEach((row,i)=>row.forEach((pt,j)=>{
 pts.push(...pt);
 if(i){const a=(i-1)*count+j,b=(i-1)*count+(j+1)%count;idx.push(a,b,a+count,b,b+count,a+count)}
 }));
 for(let k=1;k<count-1;k++){const a=(rows.length-1)*count;idx.push(0,k+1,k,a,a+k,a+k+1)}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(idx);geo.computeVertexNormals();
 make(g,geo,material);
 }
 const xs=[-1,-.985,-.94,-.84,-.64,-.42,-.22,.14,.4,.64,.82,.94,.985,1];
 shell(xs.map((u,i)=>{
 const z=u*Z,b=B*[.83,.91,.965,.995,1,.98,.977,.976,.985,1,.995,.956,.9,.82][i];
 const h=hood*(1.07-.08*u-(p?.175:.12)*Math.pow(Math.max(0,u),4))*(Math.abs(u)===1?.93:1);
 const crown=p?.135*Math.exp(-Math.pow((u-.71)/.29,2)):0;const side=[[0,h],[.67*b,h-.022+crown],[.9*b,h-.044+crown],[.98*b,h-.104+crown],[b,h*.77],[.99*b,base+.14],[.94*b,base],[0,base]];
 return [...side,...side.slice(1,-1).reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[x,y,z])
 }),paint);
 const back=boxy?-.94:suv||sw?-.9:p?-.94:-.695,front=boxy?.39:p?.46:.425,roofRear=boxy?-.8:suv||sw?-.71:p?-.29:-.365,roofFront=boxy?.20:p?.025:.083;
 const top=[[back,hood*1.09,.86],[roofRear-.04,H-.085,.747],[roofRear,H-.035,.73],[(roofRear+roofFront)/2,H,.73],[roofFront,H-.03,.73],[roofFront+.06,H-.073,.75],[front,hood*1.028,.867]];
 function cab(rows,m,extra){
 shell(rows.map(([u,h,w])=>{
 const b=B*w+extra,z=u*Z,y=hood*(.98-.06*u);
 return [[0,h+extra,z],[b*.86,h-.018+extra,z],[b,h-.057,z],[B*.884+extra,y,z],[-B*.884-extra,y,z],[-b,h-.057,z],[-b*.86,h-.018+extra,z]];
 }),m)}
 cab(top,glass,0);
 const roof=top.slice(1,-1);
 shell(roof.map(([u,h,w])=>[[0,h+.012,u*Z],[w*B*.88,h-.005,u*Z],[w*B+.013,h-.058,u*Z],[w*B,h-.077,u*Z],[0,h-.065,u*Z],[-w*B,h-.077,u*Z],[-w*B-.013,h-.058,u*Z],[-w*B*.88,h-.005,u*Z]]),paint);
 function line(m,r,...coords){
 const curve=new T.CatmullRomCurve3(coords.map(a=>new T.Vector3(...a)));
 make(g,new T.TubeGeometry(curve,Math.max(4,coords.length*3),r,7,false),m);
 }
 const f=Z+.013;
 for(const s of [-1,1]){
 const at=([u,h,w])=>[s*w*B,h-.057,u*Z];
 line(paint,.032,[s*B*.88,hood,front*Z],...roof.slice().reverse().map(at),[s*B*.88,hood*1.06,back*Z]);
 line(black,.037,[s*B*.75,H-.058,-.115*Z],[s*B*.9,hood,-.132*Z]);
 line(p?black:chrome,.009,[s*B*.91,hood*1.09,back*Z],[s*B*.91,hood*1.035,-.2*Z],[s*B*.91,hood*.98,front*Z]);
 box(g,black,s*B*.96,base+.046,0,.065,.09,L*.5);
 for(const u of p||n?[-.08]:[-.42,-.054]){
 box(g,chrome,s*B*.984,hood*.865,u*Z,.024,.027,.154);
 line(black,.005,[s*B*.976,hood*.96,(u-.076)*Z],[s*B*.99,hood*.7,(u-.07)*Z],[s*B*.95,base+.096,(u-.05)*Z]);
 }
 box(g,black,s*B*.957,hood+.043,.249*Z,.21,.045,.065);
 make(g,new T.SphereGeometry(1,18,12),paint,s*(B+.102),hood+.082,.25*Z).scale.set(.139,.061,.084);
 for(const z of wheelZ){
 const axle=new T.Group();g.add(axle);axle.position.set(s*(B-.083),R,z);axle.rotation.z=-s*Math.PI/2;
 const cyl=(mat,r,h,y)=>drum(axle,mat,0,y,0,r,h);
 cyl(rubber,R,.242,0);cyl(chrome,R*.782,.018,.126);cyl(black,R*.74,.02,.137);cyl(metal(0x68676a),R*.59,.01,.15);
 box(axle,red,.122,.163,0,.064,.03,R*.57);
 for(let j=0;j<10;j++){const a=j*Math.PI/5;box(axle,chrome,Math.sin(a)*R*.4,.18,Math.cos(a)*R*.4,.027,.027,R*.7).rotation.y=a+.11}
 cyl(black,.061,.02,.202);cyl(chrome,.034,.022,.21);
 line(boxy?black:paint,.029,...Array.from({length:19},(_,i)=>[s*(B+.033),R+Math.sin(i*Math.PI/18)*(R+.046),z+Math.cos(i*Math.PI/18)*(R+.046)]));
 }
 const lampY=hood*(p?.66:.72);
 if(p||n){
 const x=s*B*.652;const lamp=make(g,new T.SphereGeometry(1,24,16),black,x,lampY+.045,Z-.081);lamp.scale.set(.159,.153,.102);
 make(g,new T.TorusGeometry(.111,.014,9,36),day,x,lampY+.045,Z-.002);
 }else{
 box(g,black,s*B*.627,lampY,f,.398,.105,.034);
 for(const dx of [-.092,.092])line(day,.008,[s*B*.627+dx-.063,lampY+.026,f+.026],[s*B*.627+dx,lampY-.012,f+.029],[s*B*.627+dx+.069,lampY+.026,f+.026]);
 }
 box(g,black,s*B*.62,base+.116,f,.305,.127,.027);
 box(g,tail,s*B*.59,hood*.839,-f,B*.47,.075,.034);
 const exhaust=drum(g,chrome,s*.59,base+.04,-f,.058,.094);exhaust.rotation.x=Math.PI/2;
 drum(g,black,s*.59,base+.04,-f-.016,.046,.09).rotation.x=Math.PI/2;
 }
 if(bmw){
 for(const s of [-1,1]){
 box(g,chrome,s*.186,hood*.655,f,.359,.256,.045);
 box(g,black,s*.186,hood*.655,f+.013,.339,.232,.046);
 for(let j=-3;j<=3;j++)box(g,chrome,s*.186+j*.041,hood*.655,f+.039,.009,.221,.01);
 }
 }else if(!p){
 box(g,black,0,hood*.64,f,.79,.263,.045);
 for(let i=-2;i<=2;i++)box(g,chrome,0,hood*.64+i*.047,f+.024,.73,.01,.013);
 }
 if(p||suv)box(g,tail,0,hood*.84,-f,.96,.027,.022);
 if(p&&id.includes('gt3')){
 for(const s of [-1,1])box(g,black,s*.42,H*.81,-Z*.87,.035,.28,.056);
 box(g,black,0,H*.925,-Z*.87,W*.96,.05,.216);
 }
 if(t||n)drum(g,rubber,0,H*.45,-Z,.35,.27).rotation.x=Math.PI/2;
 box(g,black,0,base+.102,f,.784,.168,.04);
 box(g,black,0,base+.245,-f,.58,.14,.04);
 // Fascia, sill and lamp elements follow the front corners.
 const plate=document.createElement('canvas');plate.width=320;plate.height=72;
 const pc=plate.getContext('2d');pc.fillStyle='#171d25';pc.fillRect(0,0,320,72);pc.fillStyle='#f1f5fa';pc.font='italic 900 51px Arial';pc.textAlign='center';pc.fillText('REVARO',160,55);
 const decal=new T.CanvasTexture(plate);decal.colorSpace=T.SRGBColorSpace;
 const tag=new T.MeshBasicMaterial({map:decal});
 make(g,new T.PlaneGeometry(.465,.105),tag,0,base+.107,f+.026);
 make(g,new T.PlaneGeometry(.465,.105),tag,0,base+.245,-f-.025).rotation.y=Math.PI;
 for(const s of [-1,1]){
 const flank=s*B;
 line(black,.024,[0,base,f+.025],[flank*.68,base,f+.021],[flank*.908,base+.025,Z-.024],[flank*.956,base+.043,Z*.86]);
 line(black,.018,[0,base,-f],[flank*.77,base,-f],[flank*.96,base+.05,-Z*.87]);
 line(paint,.014,[flank*.84,hood*.798,Z*.946],[flank*.975,hood*.82,Z*.77],[flank*.994,hood*.79,Z*.60],[flank*.983,hood*.791,-Z*.2],[flank*.993,hood*.83,-Z*.65]);
 line(black,.008,[flank*.94,base+.105,.43*Z],[flank*.982,hood*.695,.422*Z],[flank*.963,hood*.85,.375*Z]);
 if(!p&&!n){
 const X=s*B*.79;
 line(black,.046,[X,hood*.708,f-.025],[s*B*.895,hood*.722,Z-.046],[s*B*.938,hood*.733,Z-.13]);
 line(day,.007,[X,hood*.737,f+.012],[s*B*.902,hood*.751,Z-.01],[s*B*.951,hood*.762,Z-.11]);
 if(id.includes('azimut')||vesta){
 line(chrome,.026,[s*.76,hood*.65,f+.013],[s*.55,hood*.47,f+.025],[s*.74,base+.047,f+.01]);
 box(g,black,s*.726,hood*.477,f,.143,.177,.045);
 box(g,day,s*.726,hood*.504,f+.026,.098,.027,.01);
 }
 }
 if(suv||sw)line(black,.023,[s*B*.67,H-.034,roofFront*Z],[s*B*.67,H+.026,0],[s*B*.67,H+.026,roofRear*Z*.84],[s*B*.67,H-.048,roofRear*Z]);
 }
 const sport=id.includes('sport'),rs=id.includes('gt3-rs'),cross=id.includes('cross'),classic=id.includes('dorest')||id.includes('f10');
 const rearTrim=p?black:paint;
 box(g,black,0,base+.029,-f,W*.77,.107,.041);
 box(g,rearTrim,0,base+.141,-f+.003,W*.83,.082,.038);
 if(!boxy){
 const badge=document.createElement('canvas');badge.width=512;badge.height=64;
 const label=badge.getContext('2d');label.font='bold 43px Arial';label.fillStyle='#f6fbff';label.textAlign='center';
 label.fillText((bmw?'M5':p?'PORSCHE':c.groupName.split(' ')[0]).toUpperCase().split('').join('  '),256,50);
 const map=new T.CanvasTexture(badge);map.colorSpace=T.SRGBColorSpace;
 make(g,new T.PlaneGeometry(.61,.077),new T.MeshBasicMaterial({map,transparent:true}),0,hood*.711,-f-.036).rotation.y=Math.PI;
 }
 if(sw||suv||n){
 box(g,black,0,H-.044,roofRear*Z-.06,W*.716,.047,.227);
 box(g,tail,0,H-.054,roofRear*Z-.18,.41,.018,.016);
 }
 if(sport||bmw||p){
 box(g,black,0,hood*1.076,-Z+.115,W*.78,.038,.126);
 for(const side of [-1,1]){
 if(sport)box(g,red,side*(B*.971),base+.016,0,.042,.022,L*.5);
 if(bmw||rs)drum(g,chrome,side*.463,base+.048,-f-.01,.053,.091).rotation.x=Math.PI/2;
 }
 }
 if(cross||suv){
 for(const side of [-1,1])box(g,chrome,side*(B*.982),base+.042,0,.027,.017,L*.48);
 }
 if(id.includes('volga')||id.includes('changan')){
 const vertical=id.includes('volga');
 box(g,black,0,hood*.59,f+.028,.915,.36,.038);
 if(vertical)for(let k=-13;k<=13;k++)box(g,chrome,k*.032,hood*.59,f+.05,.008,.342,.012);
 else for(let k=-4;k<=4;k++)box(g,chrome,0,hood*.59+k*.034,f+.05,.878,.009,.012);
 }
 if(id.includes('li-l6'))box(g,day,0,hood*.787,f+.016,W*.854,.025,.02);
 if(t)for(let i=-2;i<=2;i++)box(g,chrome,i*.155,hood*.626,f+.054,.065,.132,.025);
 if(classic&&vesta)box(g,chrome,0,hood*.714,f+.045,.505,.027,.025);
 return g;
 }
 let radius=2.7,dual=false,yaw=.73,pitch=.218,zoom=1,frame=0,drag,auto=false,previous=0;
 const clamp=(a,b,c)=>Math.max(b,Math.min(a,c));
 function render(time){
 frame=0;
 if(auto){yaw+=Math.min(50,time-previous)*.00044;request()}
 previous=time;
 const ratio=camera.aspect;
 const distance=zoom*Math.max(dual?9.8:6.48,radius/Math.sin(Math.atan(.3057*ratio))*1.075,(dual?8:5.2)+pitch*radius*1.23);
 camera.position.set(distance*Math.sin(yaw)*Math.cos(pitch),.74+distance*Math.sin(pitch),distance*Math.cos(yaw)*Math.cos(pitch));
 camera.lookAt(0,.74,0);renderer.render(scene,camera);
 }
 function request(){if(!frame)frame=requestAnimationFrame(render)}
 const resize=new ResizeObserver(()=>{
 const w=host.clientWidth,h=host.clientHeight;
 if(!w||!h)return;
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();request()
 });resize.observe(host);
 function light(cool){studio(cool);ring.color.set(cool?0x84eaff:0xffae41);key.color.set(cool?0xb7dcff:0xffe0c3);request()}
 light(false);
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,pitch]};
 canvas.onpointermove=e=>{if(!drag)return;yaw=drag[2]-(e.clientX-drag[0])*.012;pitch=clamp(drag[3]+(e.clientY-drag[1])*.007,-.05,1.56);request()};
 canvas.onpointerup=canvas.onpointercancel=()=>drag=null;
 canvas.onkeydown=e=>{
 if(!e.key.startsWith('Arrow'))return;e.preventDefault();
 yaw+=e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0;
 pitch=clamp(pitch+(e.key==='ArrowUp'?.15:e.key==='ArrowDown'?-.15:0),-.05,1.56);request()
 };
 function free(node){node.traverse(m=>{m.geometry?.dispose();if(m.material?.map&&m.material!==shadow)m.material.map.dispose();m.material?.dispose()})}
 return {
 select(c,d,b,bd){free(group);group.clear();dual=!!b;radius=Math.hypot(Math.max(d[1],bd?.[1]||0)/2000+.1,(dual?1.36:0)+Math.max(d[2],bd?.[2]||0)/2000+.13);const first=car(c,d);if(b){first.position.x=-1.36;car(b,bd).position.x=1.36}request()},
 angle(a){yaw=a;pitch=.21;request()},
 spin(value){auto=value;request()},light,
 zoom(value){zoom=value;request()},
 destroy(){resize.disconnect();cancelAnimationFrame(frame);free(scene);shadow.map.dispose();scene.environment.dispose();renderer.dispose();renderer.forceContextLoss()}
 }
};
