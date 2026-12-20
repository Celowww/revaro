// The official viewer streams the author's model. Only mount it in an open garage.
window.REVARO_VIEWER=(()=>{
 let loading;
 function library(){
   if(window.Sketchfab)return Promise.resolve(window.Sketchfab);
   if(!loading)loading=new Promise((resolve,reject)=>{
     const script=document.createElement('script');
     script.src='https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';
     script.onload=()=>window.Sketchfab?resolve(window.Sketchfab):reject();
     script.onerror=reject;document.head.append(script);
   }).catch(()=>{loading=null;throw new Error('SDK unavailable')});
   return loading;
 }
 function mount(host,model,ready,failed){
   let dead=false,api,home,spin,rotating=false;
   const frame=document.createElement('iframe');
   frame.title='3D · '+model.title;frame.allow='autoplay; fullscreen; xr-spatial-tracking; accelerometer';frame.allowFullscreen=true;
   host.append(frame);
   function stop(){rotating=false;clearInterval(spin)}
   function destroy(){
     if(dead)return;dead=true;stop();clearTimeout(timeout);
     try{api?.stop()}catch{}
     frame.remove();
   }
   function fail(){if(!dead){destroy();failed()}}
   const timeout=setTimeout(fail,145000);
   function move(zoom){
     if(!home||dead)return;
     stop();
     if(!zoom){api.setCameraLookAt(home.position,home.target,.62);return}
     api.getCameraLookAt((err,c)=>{
       if(err||dead)return;
       const pos=c.position.map((n,i)=>c.target[i]+(n-c.target[i])*zoom);
       api.setCameraLookAt(pos,c.target,.32);
     });
   }
   function auto(on){
     stop();if(!on||!home)return;
     rotating=true;
     api.getCameraLookAt((err,c)=>{
       if(err||dead||!rotating)return;
       const [x,y,z]=c.position.map((n,i)=>n-c.target[i]);
       const origin=performance.now();
       spin=setInterval(()=>{
         if(document.hidden||dead)return;
         const a=(performance.now()-origin+110)*.00031;
         const pos=[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z].map((n,i)=>n+c.target[i]);
         api.setCameraLookAt(pos,c.target,.12);
       },100);
     });
   }
   library().then(Client=>{
     if(dead)return;
     const viewer=new Client('1.12.1',frame);
     viewer.init(model.uid,{
       camera:0,autostart:1,ui_hint:0,preload:0,ui_infos:1,
       success(instance){
         if(dead)return;api=instance;
         api.addEventListener('viewerready',()=>{
           if(dead||home)return;
           clearTimeout(timeout);
           setTimeout(()=>{if(dead)return;api.getCameraLookAt((err,c)=>{
             if(dead)return;
             if(!err){
               const scale=(model.scale||1.06)*Math.max(1,Math.min(1.33,1.58*host.clientHeight/host.clientWidth));
               home={position:c.position.map((v,i)=>c.target[i]+(v-c.target[i])*scale),target:c.target};
               api.setCameraLookAt(home.position,home.target,.48);
               api.setBackground({color:[.135,.153,.18]});
             }
             ready(!!home);
           })},60);
         });
         api.start();
       },error:fail
     });
   }).catch(fail);
   return {destroy,move,auto,pause(on){
     if(!api||dead)return;
     stop();
     if(on)api.stop();else api.start();
   }};
 }
 return {mount,warm:()=>library().catch(()=>{})};
})();
