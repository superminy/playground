(() => {
  const style = document.createElement('style');
  style.textContent = '.photo-canvas{display:block;width:100%;height:auto;max-height:calc(100dvh - 220px);object-fit:contain;touch-action:none;background:#fff;border-radius:8px}.photo-tools{display:grid;gap:8px}.photo-tools label{font-size:13px;color:#65798b}.photo-tools input{width:100%;accent-color:#66aed0}.hue-label{display:flex;align-items:center;justify-content:space-between;margin-top:10px}.hue-value{min-width:54px;padding:3px 8px;border-radius:999px;background:#fff;text-align:center;font-size:12px}.hue-picker{height:30px;margin:2px 0 0!important;padding:0!important;appearance:none;-webkit-appearance:none;background:linear-gradient(90deg,#f00 0%,#ff0 16.7%,#0f0 33.3%,#0ff 50%,#00f 66.7%,#f0f 83.3%,#f00 100%);border-radius:999px;cursor:pointer}.hue-picker::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border:3px solid #fff;border-radius:50%;background:var(--hue-color,#ff7777);box-shadow:0 1px 5px #26394b88}.hue-picker::-moz-range-thumb{width:18px;height:18px;border:3px solid #fff;border-radius:50%;background:var(--hue-color,#ff7777);box-shadow:0 1px 5px #26394b88}.photo-note{font-size:12px;color:#788b9b;line-height:1.45}.photo-actions{display:flex;gap:8px;flex-wrap:wrap}.photo-actions button{background:#f4f8fa;border-radius:12px;padding:9px 12px;font-size:13px}.texture-options{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.texture-option{min-height:52px;border-radius:13px;background:#f8f7f4;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;font-size:19px}.texture-option small{font-size:10px;color:#71808e}.texture-option.selected{background:#e5f4fc;outline:2px solid #a9ddf5}.size-label{display:flex;justify-content:space-between;margin-top:10px}.brush-controls input{height:24px}.photo-busy{position:fixed;inset:0;background:#fff9f0cc;z-index:20;display:none;place-items:center;font:22px Jua,sans-serif;color:#293b50}.photo-busy.show{display:grid}@media(max-width:620px){.photo-canvas{max-height:53dvh}.photo-note{display:none}.texture-option{min-height:44px}}';
  document.head.append(style);
  const actions = document.querySelector('.top-actions');
  const importButton = document.createElement('button');
  importButton.className = 'round-btn';
  importButton.id = 'photoImport';
  importButton.textContent = window.matchMedia('(max-width: 620px)').matches ? '📷 도안' : '📷 사진으로 도안';
  actions.insertBefore(importButton, actions.firstChild);
  const picker = document.createElement('input');
  picker.type = 'file'; picker.accept = 'image/*'; picker.hidden = true;
  document.body.append(picker);
  const busy = document.createElement('div');
  busy.className = 'photo-busy'; busy.textContent = '사진을 도안으로 바꾸고 있어요…';
  document.body.append(busy);
  let canvas = null, ctx = null, importedImage = null, saveTimer = null, photoTitle = '내 사진 도안';
  let templateMode=false, templateImage=null, templateSourcePng='';
  let undoStack = [], drawing = false, lastPoint = null, fillCount = 0;
  let brushTexture='brush', brushSize=18;

  function dbOpen() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open('mongle-doodle', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('work', {keyPath:'id'});
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
  async function storeWork(record) {
    const db = await dbOpen();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('work', 'readwrite');
      tx.objectStore('work').put(record);
      tx.oncomplete = resolve; tx.onerror = () => reject(tx.error);
    });
    db.close();
  }
  async function readWork() {
    const db = await dbOpen();
    const result = await new Promise((resolve, reject) => {
      const request = db.transaction('work').objectStore('work').get('latest');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    db.close();
    return result;
  }
  function saveSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (!canvas || !canvas.isConnected) return;
      try {
        await storeWork({id:'latest',kind:templateMode?'template':'photo',title:photoTitle,png:canvas.toDataURL('image/png'),sourcePng:templateMode?templateSourcePng:'',updated:Date.now()});
        localStorage.setItem('mongle-last-work',templateMode?'template':'photo');
        document.querySelector('#progress').textContent = '자동 저장됨 · 이 기기에서 이어서 할 수 있어요';
      } catch (err) {
        document.querySelector('#progress').textContent = '저장 공간이 부족해요. 사진 크기를 줄여 다시 시도해 주세요.';
      }
    }, 500);
  }
  function snapshot() {
    if (!canvas) return;
    undoStack.push(ctx.getImageData(0,0,canvas.width,canvas.height));
    if (undoStack.length > 12) undoStack.shift();
  }
  function setPhotoTools() {
    const aside = document.querySelector('.side-tools');
    const extraTools=templateMode
      ? '<div class="tool-section photo-tools"><div class="photo-actions"><button id="rotateTemplate">↻ 90° 회전</button><button id="redoSketch">원래 도안으로</button></div><div class="photo-actions"><button id="replacePhoto">사진 바꾸기</button></div></div><div class="photo-note">세로·가로 도안을 돌려서 보기 좋게 맞춰요.</div>'
      : '<div class="tool-section photo-tools"><label for="edgeLevel">선화 진하기 <span id="edgeValue">125</span></label><input id="edgeLevel" type="range" min="65" max="210" value="125"><div class="photo-actions"><button id="redoSketch">선화 다시 만들기</button><button id="replacePhoto">사진 바꾸기</button></div></div><div class="photo-note">사진은 이 기기에서 처리하고 자동 저장해요. 선이 닫혀 있으면 색 채우기가 잘 돼요.</div>';
    aside.innerHTML = '<div class="tool-section"><h3>색깔 팔레트</h3><div class="colors" id="colors"></div><label class="hue-label" for="huePicker"><span>무지개 색상</span><output class="hue-value" id="hueValue">빨강</output></label><input class="hue-picker" id="huePicker" type="range" min="0" max="359" value="0" aria-label="무지개 색상 선택"></div><div class="tool-section"><h3>그림 도구</h3><div class="tool-row"><button class="tool selected" data-tool="fill">🪣<small>채우기</small></button><button class="tool" data-tool="draw">🖍️<small>그리기</small></button><button class="tool" data-tool="erase">🧽<small>지우개</small></button></div></div><div class="tool-section brush-controls"><h3>질감</h3><div class="texture-options"><button class="texture-option selected" data-texture="brush">🖌️<small>붓</small></button><button class="texture-option" data-texture="crayon">🖍️<small>크레용</small></button><button class="texture-option" data-texture="pencil">✏️<small>연필</small></button><button class="texture-option" data-texture="glitter">✨<small>반짝이</small></button></div><label class="size-label" for="brushSize">굵기 <span id="brushSizeValue">18</span></label><input id="brushSize" type="range" min="5" max="60" value="18"></div>'+extraTools;
    document.querySelector('#colors').innerHTML = colors.map((c,i)=>'<button class="swatch '+(i===0?'selected':'')+'" style="background:'+c+'" data-color="'+c+'" aria-label="색상 '+(i+1)+'"></button>').join('');
    document.querySelector('#colors').onclick=e=>{const b=e.target.closest('.swatch');if(!b)return;color=b.dataset.color;document.querySelectorAll('.swatch').forEach(x=>x.classList.toggle('selected',x===b))};
    const huePicker=document.querySelector('#huePicker'),hueValue=document.querySelector('#hueValue');
    const hueToHex=h=>{const l=.56,a=.88*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12,v=l-a*Math.max(-1,Math.min(k-3,9-k,1));return Math.round(255*v).toString(16).padStart(2,'0')};return '#'+f(0)+f(8)+f(4)};
    const setHue=()=>{const hue=+huePicker.value;color=hueToHex(hue);hueValue.textContent=hue<18||hue>=342?'빨강':hue<42?'주황':hue<68?'노랑':hue<155?'초록':hue<195?'청록':hue<255?'파랑':hue<292?'남색':'보라';hueValue.style.background='hsl('+hue+', 88%, 92%)';huePicker.style.setProperty('--hue-color',color);document.querySelectorAll('.swatch').forEach(x=>x.classList.remove('selected'))};
    huePicker.oninput=setHue;
    document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;document.querySelectorAll('.tool').forEach(x=>x.classList.toggle('selected',x===b))});
    document.querySelectorAll('.texture-option').forEach(b=>b.onclick=()=>{brushTexture=b.dataset.texture;document.querySelectorAll('.texture-option').forEach(x=>x.classList.toggle('selected',x===b))});
    document.querySelector('#brushSize').oninput=e=>{brushSize=+e.target.value;document.querySelector('#brushSizeValue').textContent=brushSize};
    const edgeLevel=document.querySelector('#edgeLevel');
    if(edgeLevel)edgeLevel.oninput=e=>{document.querySelector('#edgeValue').textContent=e.target.value};
    document.querySelector('#redoSketch').onclick=()=>{if(templateMode)drawTemplateOriginal();else if(importedImage)makeSketch(+document.querySelector('#edgeLevel').value)};
    const rotateButton=document.querySelector('#rotateTemplate');
    if(rotateButton)rotateButton.onclick=rotateTemplate;
    document.querySelector('#replacePhoto').onclick=()=>picker.click();
  }
  function makeSketch(threshold=125) {
    if (!importedImage) return;
    busy.classList.add('show');
    setTimeout(() => {
      const maxSide = 900, scale = Math.min(1, maxSide / Math.max(importedImage.width, importedImage.height));
      const w = Math.max(1, Math.round(importedImage.width*scale)), h = Math.max(1, Math.round(importedImage.height*scale));
      canvas.width=w; canvas.height=h; ctx=canvas.getContext('2d',{willReadFrequently:true});
      const src=document.createElement('canvas'); src.width=w; src.height=h;
      const sctx=src.getContext('2d',{willReadFrequently:true}); sctx.drawImage(importedImage,0,0,w,h);
      const input=sctx.getImageData(0,0,w,h), output=ctx.createImageData(w,h), gray=new Uint8Array(w*h), smooth=new Uint8Array(w*h), edges=new Uint8Array(w*h);
      for(let i=0;i<w*h;i++){const p=i*4;gray[i]=Math.round(.299*input.data[p]+.587*input.data[p+1]+.114*input.data[p+2])}
      for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
        const i=y*w+x;
        smooth[i]=Math.round((gray[i-w-1]+2*gray[i-w]+gray[i-w+1]+2*gray[i-1]+4*gray[i]+2*gray[i+1]+gray[i+w-1]+2*gray[i+w]+gray[i+w+1])/16);
      }
      const strong=threshold, weak=threshold*.45, queue=new Int32Array(w*h);let head=0,tail=0;
      for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){
        const i=y*w+x;
        const gx=-smooth[i-w-1]+smooth[i-w+1]-2*smooth[i-1]+2*smooth[i+1]-smooth[i+w-1]+smooth[i+w+1];
        const gy=-smooth[i-w-1]-2*smooth[i-w]-smooth[i-w+1]+smooth[i+w-1]+2*smooth[i+w]+smooth[i+w+1];
        const edge=Math.hypot(gx,gy);
        if(edge>strong){edges[i]=1;queue[tail++]=i}
        else if(edge>weak)edges[i]=2;
      }
      while(head<tail){const i=queue[head++],x=i%w,y=(i/w)|0;
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const xx=x+dx,yy=y+dy,j=yy*w+xx;if(xx>1&&xx<w-2&&yy>1&&yy<h-2&&edges[j]===2){edges[j]=1;queue[tail++]=j}}
      }
      const dilated=new Uint8Array(w*h),closed=new Uint8Array(w*h);
      for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){const i=y*w+x;if(edges[i]!==1)continue;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)dilated[(y+dy)*w+x+dx]=1}
      for(let y=2;y<h-2;y++)for(let x=2;x<w-2;x++){let all=true;for(let dy=-1;dy<=1&&all;dy++)for(let dx=-1;dx<=1;dx++)if(!dilated[(y+dy)*w+x+dx]){all=false;break}if(all)closed[y*w+x]=1}
      for(let i=0;i<w*h;i++){const p=i*4,v=closed[i]?0:255;output.data[p]=v;output.data[p+1]=v;output.data[p+2]=v;output.data[p+3]=255}
      for(let x=0;x<w;x++){for(const y of [0,h-1]){const p=(y*w+x)*4;output.data[p]=output.data[p+1]=output.data[p+2]=255;output.data[p+3]=255}}
      for(let y=0;y<h;y++){for(const x of [0,w-1]){const p=(y*w+x)*4;output.data[p]=output.data[p+1]=output.data[p+2]=255;output.data[p+3]=255}}
      ctx.putImageData(output,0,0);undoStack=[];fillCount=0;document.querySelector('#progress').textContent='선화가 준비됐어요. 색을 골라 톡 눌러 보세요!';busy.classList.remove('show');saveSoon();
    },30);
  }
  function drawTemplateOriginal() {
    if(!templateImage||!canvas)return;
    const aspect=templateImage.width/templateImage.height;
    if(aspect>=1){canvas.width=1000;canvas.height=Math.max(1,Math.round(1000/aspect))}
    else{canvas.height=1000;canvas.width=Math.max(1,Math.round(1000*aspect))}
    ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    const margin=Math.max(12,Math.round(Math.min(canvas.width,canvas.height)*.035));
    const scale=Math.min((canvas.width-margin*2)/templateImage.width,(canvas.height-margin*2)/templateImage.height);
    const w=templateImage.width*scale,h=templateImage.height*scale;
    ctx.drawImage(templateImage,(canvas.width-w)/2,(canvas.height-h)/2,w,h);
    templateSourcePng=canvas.toDataURL('image/png');undoStack=[];fillCount=0;
    document.querySelector('#progress').textContent='도안을 골랐어요. 색을 골라 톡 눌러 보세요!';
    saveSoon();
  }
  function rotatedCopy(source) {
    const rotated=document.createElement('canvas');
    rotated.width=source.height;rotated.height=source.width;
    const rotatedContext=rotated.getContext('2d',{willReadFrequently:true});
    rotatedContext.translate(rotated.width/2,rotated.height/2);
    rotatedContext.rotate(Math.PI/2);
    rotatedContext.drawImage(source,-source.width/2,-source.height/2);
    return rotated;
  }
  async function rotateTemplate() {
    if(!canvas||!templateMode||!templateSourcePng)return;
    try{
      const currentRotation=rotatedCopy(canvas);
      const baseResponse=await fetch(templateSourcePng);
      const baseImage=await createImageBitmap(await baseResponse.blob());
      const baseRotation=rotatedCopy(baseImage);
      canvas.width=currentRotation.width;canvas.height=currentRotation.height;
      ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(currentRotation,0,0);
      templateSourcePng=baseRotation.toDataURL('image/png');
      templateImage=await createImageBitmap(baseRotation);
      undoStack=[];document.querySelector('#progress').textContent='도안을 90° 돌렸어요';
      saveSoon();
    }catch(error){document.querySelector('#progress').textContent='도안을 회전하지 못했어요. 다시 눌러 주세요.'}
  }
  window.openColoringTemplate=async(src,title)=>{
    busy.classList.add('show');
    try{
      let svgBlob;
      if(typeof src==='string'&&src.trimStart().startsWith('<')){
        svgBlob=new Blob([src],{type:'image/svg+xml'});
      }else if(typeof src==='string'&&src.startsWith('data:')){
        const comma=src.indexOf(','),mime=src.slice(5,comma).split(';')[0]||'application/octet-stream';
        const bytes=Uint8Array.from(atob(src.slice(comma+1)),c=>c.charCodeAt(0));
        svgBlob=new Blob([bytes],{type:mime});
      }else{
        const response=await fetch(src);
        if(!response.ok)throw new Error('도안 파일을 읽지 못했어요.');
        svgBlob=await response.blob();
      }
      const blobUrl=URL.createObjectURL(svgBlob);
      try{
        templateImage=await createImageBitmap(svgBlob);
      }catch(bitmapError){
        templateImage=await new Promise((resolve,reject)=>{
          const image=new Image();
          image.onload=()=>resolve(image);
          image.onerror=()=>reject(bitmapError);
          image.src=blobUrl;
        });
      }finally{URL.revokeObjectURL(blobUrl)}
      importedImage=templateImage;templateMode=true;templateSourcePng='';
      openPhotoEditor(title||'색칠 도안');
      localStorage.setItem('mongle-last-work','template:'+(src.startsWith('data:')?title:src.split('/').pop()));
      document.querySelector('.continue-pic').textContent='📖';
      document.querySelector('.continue h3').textContent=title||'색칠 도안';
      document.querySelector('.continue p').textContent='고른 도안을 이어서 색칠해요';
      drawTemplateOriginal();busy.classList.remove('show');
    }catch(error){busy.classList.remove('show');alert('도안을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')}
  };
  function pointFromEvent(e) {
    const r=canvas.getBoundingClientRect();
    const scale=Math.min(r.width/canvas.width,r.height/canvas.height);
    const drawnWidth=canvas.width*scale,drawnHeight=canvas.height*scale;
    const left=r.left+(r.width-drawnWidth)/2,top=r.top+(r.height-drawnHeight)/2;
    if(e.clientX<left||e.clientX>left+drawnWidth||e.clientY<top||e.clientY>top+drawnHeight)return null;
    return {x:Math.max(0,Math.min(canvas.width-1,Math.floor((e.clientX-left)/scale))),y:Math.max(0,Math.min(canvas.height-1,Math.floor((e.clientY-top)/scale)))};
  }
  function bucketFill(x,y) {
    const image=ctx.getImageData(0,0,canvas.width,canvas.height), d=image.data, w=canvas.width,h=canvas.height;
    const darkLines=new Uint8Array(w*h),protectedLine=new Uint8Array(w*h);
    for(let i=0;i<w*h;i++){
      const p=i*4,r=d[p],g=d[p+1],b=d[p+2];
      if(Math.max(r,g,b)<245&&Math.max(r,g,b)-Math.min(r,g,b)<28)darkLines[i]=1;
    }
    for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
      const i=y*w+x;
      if(!darkLines[i])continue;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)protectedLine[(y+dy)*w+x+dx]=1;
    }
    let start=(y*w+x)*4;
    if(d[start]<200||protectedLine[y*w+x]){
      const radius=Math.min(30,Math.max(4,Math.round(14*canvas.width/canvas.clientWidth)));
      let best=-1,bestDist=radius*radius+1;
      for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){
        const dist=dx*dx+dy*dy;if(dist>=bestDist)continue;
        const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=h)continue;
        const candidate=(yy*w+xx)*4;
        if(!protectedLine[yy*w+xx]&&d[candidate]>=200&&Math.abs(d[candidate]-d[candidate+1])<12&&Math.abs(d[candidate]-d[candidate+2])<12){best=yy*w+xx;bestDist=dist}
      }
      if(best<0)return;
      x=best%w;y=(best/w)|0;start=(y*w+x)*4;
    }
    const target=[d[start],d[start+1],d[start+2]], rgb=color.match(/[a-f\d]{2}/gi).map(v=>parseInt(v,16));
    if(target.every((v,i)=>Math.abs(v-rgb[i])<4))return;
    const visited=new Uint8Array(w*h), stack=new Int32Array(w*h), pixels=new Int32Array(w*h), tolerance=55;let top=0,count=0,leaked=false;
    const seed=y*w+x;stack[top++]=seed;visited[seed]=1;
    while(top){const i=stack[--top],xx=i%w,yy=(i/w)|0,p=i*4;
      if(protectedLine[i]||d[p]<180||Math.abs(d[p]-target[0])>tolerance||Math.abs(d[p+1]-target[1])>tolerance||Math.abs(d[p+2]-target[2])>tolerance)continue;
      pixels[count++]=i;
      if(xx<=1||xx>=w-2||yy<=1||yy>=h-2){leaked=true;break}
      if(count>w*h*.28){leaked=true;break}
      const neighbors=[i-1,i+1,i-w,i+w];
      for(const next of neighbors){if(!visited[next]){visited[next]=1;stack[top++]=next}}
    }
    if(leaked){document.querySelector('#progress').textContent='이 부분은 선이 열려 있어요. 채우기를 막았어요.';return}
    if(count){snapshot();for(let n=0;n<count;n++){const p=pixels[n]*4;d[p]=rgb[0];d[p+1]=rgb[1];d[p+2]=rgb[2];d[p+3]=255}ctx.putImageData(image,0,0);fillCount++;document.querySelector('#progress').textContent='멋져요! '+fillCount+'곳을 색칠했어요';saveSoon()}
  }
  function restoreRecord(record) {
    return new Promise(resolve=>{
      const img=new Image();img.onload=()=>{canvas.width=img.width;canvas.height=img.height;ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);photoTitle=record.title||'내 사진 도안';document.querySelector('#drawingTitle').textContent=photoTitle;resolve()};
      img.onerror=resolve;img.src=record.png;
      if(record.kind==='template'&&record.sourcePng){templateMode=true;templateSourcePng=record.sourcePng;templateImage=new Image();templateImage.src=record.sourcePng;importedImage=templateImage}
    });
  }
  function openPhotoEditor(title) {
    photoTitle=title||'내 사진 도안';document.querySelector('#home').classList.remove('active');document.querySelector('#editor').classList.add('active');
    document.querySelector('#drawingTitle').textContent=photoTitle;
    document.querySelector('#canvasWrap').innerHTML='<canvas id="photoCanvas" class="photo-canvas drawing" aria-label="색칠 도안"></canvas>';
    canvas=document.querySelector('#photoCanvas');ctx=canvas.getContext('2d',{willReadFrequently:true});setPhotoTools();undoStack=[];fillCount=0;
    attachCanvasEvents();
    document.querySelector('#undo').onclick=()=>{const prev=undoStack.pop();if(prev){ctx.putImageData(prev,0,0);fillCount=Math.max(0,fillCount-1);document.querySelector('#progress').textContent='되돌렸어요';saveSoon()}};
    document.querySelector('#clear').onclick=()=>{if(templateMode)drawTemplateOriginal();else if(importedImage)makeSketch(+document.querySelector('#edgeLevel').value)};
  }
  async function loadPhoto(file) {
    if(!file||!file.type.startsWith('image/'))return;
    busy.classList.add('show');
    try {
      templateMode=false;templateImage=null;templateSourcePng='';
      importedImage=await createImageBitmap(file);
      const title=file.name.replace(/\.[^.]+$/,'').slice(0,30)||'내 사진 도안';
      openPhotoEditor(title);makeSketch();
    } catch(err) {
      busy.classList.remove('show');alert('사진을 열지 못했어요. 다른 사진으로 다시 시도해 주세요.');
    }
  }
  importButton.onclick=()=>picker.click();
  picker.onchange=()=>{const file=picker.files&&picker.files[0];if(file)loadPhoto(file);picker.value=''};
  document.querySelector('#continueBtn').onclick=async()=>{
    const last=localStorage.getItem('mongle-last-work');
    if(last&&last.startsWith('book:'))localStorage.removeItem('mongle-last-work');
    try{const record=await readWork();if(record){templateMode=record.kind==='template';templateSourcePng=record.sourcePng||'';document.querySelector('#home').classList.remove('active');document.querySelector('#editor').classList.add('active');document.querySelector('#drawingTitle').textContent=record.title||'내 사진 도안';document.querySelector('#canvasWrap').innerHTML='<canvas id="photoCanvas" class="photo-canvas drawing"></canvas>';canvas=document.querySelector('#photoCanvas');ctx=canvas.getContext('2d',{willReadFrequently:true});setPhotoTools();await restoreRecord(record);document.querySelector('#progress').textContent='저장한 그림을 이어서 색칠해요';document.querySelector('#undo').onclick=()=>{const prev=undoStack.pop();if(prev)ctx.putImageData(prev,0,0);saveSoon()};document.querySelector('#clear').onclick=()=>{if(confirm('그림을 처음부터 다시 시작할까요?')){if(templateMode)drawTemplateOriginal();else if(importedImage)makeSketch();else{ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);saveSoon()}}};attachCanvasEvents()}else window.openColoringTemplate('./assets/coloring/octopus.svg','문어')}catch(e){window.openColoringTemplate('./assets/coloring/octopus.svg','문어')}
  };
  let glitterTravel=0;
  function drawStar(x,y,r) {
    ctx.save();ctx.fillStyle=color;ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,r*.22);
    ctx.beginPath();ctx.moveTo(x-r,y);ctx.lineTo(x+r,y);ctx.moveTo(x,y-r);ctx.lineTo(x,y+r);
    ctx.moveTo(x-r*.65,y-r*.65);ctx.lineTo(x+r*.65,y+r*.65);ctx.moveTo(x+r*.65,y-r*.65);ctx.lineTo(x-r*.65,y+r*.65);
    ctx.stroke();ctx.beginPath();ctx.arc(x,y,r*.22,0,Math.PI*2);ctx.fill();ctx.restore();
  }
  function paintSegment(from,to,stamp=false) {
    const erase=tool==='erase',dx=to.x-from.x,dy=to.y-from.y,length=Math.hypot(dx,dy);
    const scale=canvas.width/900,base=Math.max(2,brushSize*scale);
    const width=erase?base:(brushTexture==='pencil' ? base*.52 : brushTexture==='crayon' ? base*1.2 : brushTexture==='glitter' ? base*.82 : base);
    ctx.save();ctx.globalAlpha=erase?1:(brushTexture==='pencil' ? .62 : brushTexture==='crayon' ? .72 : brushTexture==='glitter' ? .78 : .86);
    ctx.strokeStyle=erase?'#ffffff':color;ctx.fillStyle=erase?'#ffffff':color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';
    if(stamp){ctx.beginPath();ctx.arc(from.x,from.y,width/2,0,Math.PI*2);ctx.fill()}
    else{ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.lineTo(to.x,to.y);ctx.stroke()}
    if(!erase&&brushTexture==='crayon'&&length>2){
      const dots=Math.max(1,Math.floor(length/5));
      ctx.globalAlpha=.28;ctx.fillStyle=color;
      for(let i=0;i<dots;i++){const t=Math.random(),x=from.x+dx*t+(Math.random()-.5)*width*.75,y=from.y+dy*t+(Math.random()-.5)*width*.75,r=Math.max(.6,width*(.025+Math.random()*.035));ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
    }
    if(!erase&&brushTexture==='glitter'&&length>0){
      glitterTravel+=length;const gap=Math.max(14,base*1.35);
      while(glitterTravel>=gap){const portion=1-(glitterTravel-gap)/length,t=Math.max(0,Math.min(1,portion));drawStar(from.x+dx*t,from.y+dy*t,Math.max(2,base*.22));glitterTravel-=gap}
    }
    ctx.restore();
  }
  function attachCanvasEvents(){
    canvas.addEventListener('pointerdown',e=>{
      e.preventDefault();canvas.setPointerCapture(e.pointerId);
      const p=pointFromEvent(e);if(!p)return;
      if(tool==='fill'){bucketFill(p.x,p.y);return}
      drawing=true;lastPoint=p;glitterTravel=0;snapshot();paintSegment(lastPoint,lastPoint,true);
    });
    canvas.addEventListener('pointermove',e=>{
      if(!drawing)return;e.preventDefault();const p=pointFromEvent(e);if(!p){lastPoint=null;return}
      if(lastPoint)paintSegment(lastPoint,p);else paintSegment(p,p,true);lastPoint=p;
    });
    const stop=()=>{if(drawing){drawing=false;saveSoon()}};
    canvas.addEventListener('pointerup',stop);canvas.addEventListener('pointercancel',stop);
  }
  document.querySelector('#done').onclick=async()=>{
    if(canvas&&canvas.isConnected){await storeWork({id:'latest',kind:templateMode?'template':'photo',title:photoTitle,png:canvas.toDataURL('image/png'),sourcePng:templateMode?templateSourcePng:'',updated:Date.now()});localStorage.setItem('mongle-last-work',templateMode?'template':'photo');document.querySelector('#modal').classList.add('show')}
    else {const svg=document.querySelector('.drawing');if(svg){localStorage.setItem('mongle-book-'+current,svg.outerHTML);localStorage.setItem('mongle-last-work','book:'+current);document.querySelector('#modal').classList.add('show')}}
  };
  document.querySelector('#myWorks').onclick=async()=>{
    const last=localStorage.getItem('mongle-last-work');
    if(last&&last.startsWith('book:')){document.querySelector('#continueBtn').click();return}
    try{const record=await readWork();if(record){document.querySelector('#continueBtn').click()}else alert('아직 저장한 그림이 없어요. 그림책에서 도안을 골라 색칠해 볼까요?')}catch(e){alert('저장한 그림을 불러오지 못했어요.')}
  };
  readWork().then(record=>{
    if(record){
      document.querySelector('#continueBtn').textContent='이어서 색칠하기 →';
      const last=localStorage.getItem('mongle-last-work');
      if(!last||last==='photo'||last.startsWith('template:')){
        document.querySelector('.continue-pic').textContent=last&&last.startsWith('template:')?'📖':'📷';
        document.querySelector('.continue h3').textContent=record.title||'내 사진 도안';
        document.querySelector('.continue p').textContent='저장한 그림이 있어요';
      }
    }
  }).catch(()=>{});
})();
