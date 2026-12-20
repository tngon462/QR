/*!
 * T-NGON adapter for the NiimBlue editor engine.
 * NiimBlue (MIT): https://github.com/MultiMote/niimblue/tree/937200ff498653d74924ca30d473318dfaf91bd9
 * Upstream copyright notice and dependency licenses accompany this bundle.
 * No printer transport is imported.
 */
import {FabricImage, Rect} from 'fabric';
import {CustomCanvas} from '$/fabric-object/custom_canvas';
import {TextboxExt} from '$/fabric-object/textbox-ext';
import {Barcode} from '$/fabric-object/barcode';
import {configureFabric} from '$/defaults';
type Field={id:string,k:string,x:number,y:number,w:number,h:number,font:number,family?:string,text?:string,override?:string,icon?:string,mark?:unknown};
type Plate={w:number,h:number,fields:Field[]};
type Options={plate:Plate,name:string,fonts:Record<string,{label:string,stack:string}>,value:(f:Field)=>string,mark:(f:Field)=>HTMLCanvasElement,pack:(f:File)=>Promise<unknown>,preview:(p:Plate)=>HTMLCanvasElement,prepare:(p:Plate)=>string,apply:(p:Plate,name:string)=>string,close:()=>void};
const labels:Record<string,string>={name:'Tên hàng',price:'Thành tiền',weight:'Khối lượng',unit:'Đơn giá',code:'Mã hàng',barcode:'Mã vạch',text:'Chữ tự do',line:'Đường kẻ',icon:'Ảnh / icon'};
const overrideKinds=['name','price','barcode'];
const D=8;
const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v));
const round=(n:number)=>Math.round(n*100)/100;
configureFabric();
export function mount(root:HTMLElement,opt:Options){
 root.innerHTML=`
 <div class="nb-head"><strong>Thiết kế tem</strong><button data-a="close" aria-label="Đóng thiết kế">×</button></div>
 <label class="nb-name">Tên mẫu <input id="nb-name" type="text" maxlength="64"></label>
 <div class="nb-toolbar">
 <label>Khổ (mm) <input id="nb-w" type="number" min="20" max="110" step=".1" aria-label="Rộng"> × <input id="nb-h" type="number" min="15" max="160" step=".1" aria-label="Dài"></label>
 <button data-a="resize">Đổi khổ</button><button data-a="undo" aria-label="Hoàn tác">↶</button><button data-a="redo" aria-label="Làm lại">↷</button><button data-a="grid">Lưới</button>
 </div>
 <div class="nb-stage canvas-wrapper"><canvas></canvas></div>
 <div class="nb-toolbar nb-add"><select aria-label="Loại ô" id="nb-kind"></select><button data-a="add">+ Thêm ô</button><button data-a="copy">Nhân đôi</button><button data-a="delete">Xóa ô</button></div>
 <div class="nb-toolbar"><label>Chọn ô <select id="nb-fields"></select></label><span class="nb-help">Kéo để dời; kéo góc để đổi cỡ.</span></div>
 <div id="nb-props" hidden>
 <div class="nb-toolbar"><label>X <input id="nb-x" type="number" step=".25"></label><label>Y <input id="nb-y" type="number" step=".25"></label><label>Rộng <input id="nb-fw" type="number" step=".25"></label><label>Cao <input id="nb-fh" type="number" step=".25"></label><label id="nb-font-wrap">Cỡ chữ <input id="nb-font" type="number" step="1" min="5" max="72"></label></div>
 <label id="nb-family-wrap">Font chữ <select id="nb-family"></select></label>
 <label id="nb-src-wrap">Nguồn <select id="nb-src"><option value="data">Lấy từ Intem</option><option value="manual">Nhập riêng trên tem</option></select></label>
 <label id="nb-val-wrap">Nội dung <textarea id="nb-val" rows="2"></textarea></label>
 <label id="nb-img-wrap">Ảnh / icon <select id="nb-img"><option value="check">Dấu tích</option><option value="snow">Bông tuyết</option><option value="halal">Chữ HALAL (không phải dấu chứng nhận)</option><option value="upload">Logo / ảnh đen trắng</option></select></label>
 <label id="nb-file-wrap">Chọn ảnh <input id="nb-file" type="file" accept="image/png,image/jpeg,image/webp"></label>
 </div>
 <div class="nb-status" id="nb-status" role="status"></div><div id="nb-proof" hidden></div>
 <div class="nb-actions"><button data-a="preview">Xem bản in</button><button data-a="apply" class="nb-use">Lưu &amp; dùng mẫu</button></div>`;
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
 const input=(id:string)=>q<HTMLInputElement>('#nb-'+id);
 const sel=(id:string)=>q<HTMLSelectElement>('#nb-'+id);
 const btn=(id:string)=>q<HTMLButtonElement>('[data-a="'+id+'"]');
 const status=(s:string)=>q('#nb-status').textContent=s;
 input('name').value=opt.name||('Tem '+opt.plate.w+' × '+opt.plate.h);
 const nameBefore=input('name').value;
 const val=q<HTMLTextAreaElement>('#nb-val');
 const stage=q('.nb-stage'),proof=q('#nb-proof');
 const cv=new CustomCanvas(q<HTMLCanvasElement>('canvas'),{width:320,height:240,selection:false,enableRetinaScaling:true,allowTouchScrolling:false});
 let plate=clone(opt.plate), id=plate.fields[0]?.id??'', seq=0, grid=false, disposed=false, reviewed=false, rebuilding=false;
 let stack=[clone(plate)],at=0;
 let entries=new Map<any,Field>();
 function edit(){reviewed=false;proof.hidden=true;btn('apply').disabled=true;status('');}
 function push(){
  if(JSON.stringify(stack[at])===JSON.stringify(plate))return;
  stack=stack.slice(0,at+1);stack.push(clone(plate));if(stack.length>40)stack.shift();at=stack.length-1;edit();
 }
 function fit(f:Field){
  f.w=round(clamp(f.w,4,plate.w));f.h=round(clamp(f.h,3,plate.h));
  f.x=round(clamp(f.x,0,plate.w-f.w));f.y=round(clamp(f.y,0,plate.h-f.h));
  f.font=clamp(f.font,5,72);return f;
 }
 function fontKey(f:Field){return f.family&&Object.hasOwn(opt.fonts,f.family)?f.family:'system';}
 function current(){return plate.fields.find(f=>f.id===id);}
 function geometry(f:Field){return {left:f.x*D,top:f.y*D,width:f.w*D,height:f.h*D,originX:'left',originY:'top',strokeWidth:0,lockRotation:true,lockScalingFlip:true,transparentCorners:false,cornerColor:'#277855',cornerSize:11,touchCornerSize:23, padding:0} as const;}
 function shown(f:Field){return String(opt.value(f)||((f.k==='barcode'&&!f.override)?'':'—'));}
 function draw(){
  if(disposed)return;rebuilding=true;entries=new Map();
  cv.discardActiveObject();cv.clear();
  cv.setDimensions({width:Math.round(plate.w*D),height:Math.round(plate.h*D)});
  cv.setLabelProps({size:{width:cv.width,height:cv.height},printDirection:'top'});
  canvasSize();
  for(const f of plate.fields){
   const g=geometry(f);let ob;
   if(f.k==='line'||f.k==='icon'){
    const im=opt.mark(f);
    ob=new FabricImage(im,{...g,width:im.width,height:im.height,scaleX:g.width/im.width,scaleY:g.height/im.height});
   }else if(f.k==='barcode'&&shown(f)){
    const t=shown(f),encoding=/^\d{13}$/.test(t)?'EAN13':/^\d{8}$/.test(t)?'EAN8':/^\d{12}$/.test(t)?'UPC':'CODE128';
    ob=new Barcode({...g,text:t,encoding,printText:true,fontFamily:'sans-serif',fontSize:13});
   }else{
    ob=new TextboxExt(f.k==='barcode'?'Chưa có mã cân':shown(f),{...g,fontFamily:opt.fonts[fontKey(f)].stack,fontSize:Math.min(f.font*203/72,g.height*.73),lineHeight:1,fill:'#111',textAlign:'left',fontWeight:['name','price'].includes(f.k)?'bold':'normal',editable:false,splitByGrapheme:true});
    // Fixed preview height keeps the handles consistent with the label box.
    ob.set('height',g.height);
   }
   ob.setControlsVisibility({mtr:false,tl:false,bl:false,tr:false,br:true,mt:false,ml:false,mb:true,mr:true});
   entries.set(ob,f);cv.add(ob);
   if(f.id===id)cv.setActiveObject(ob);
  }
  rebuilding=false;cv.requestRenderAll();
 }
 function canvasSize(){const max=Math.max(140,stage.clientWidth-18);cv.virtualZoom(Math.min(2.4,max/(plate.w*D),300/(plate.h*D))); }
 const observer=new ResizeObserver(()=>{if(!disposed){canvasSize();cv.calcOffset();}});observer.observe(stage);
 function controls(typed=false){
  const f=current(),isImg=f?.k==='icon',isLine=f?.k==='line',isOver=!!f&&overrideKinds.includes(f.k),manual=isOver&&typeof f?.override==='string';
  if(!typed){
   input('w').value=String(plate.w);input('h').value=String(plate.h);
   sel('fields').replaceChildren(...plate.fields.map((o,i)=>new Option((i+1)+'. '+labels[o.k],o.id)));
   sel('fields').value=id;
  }
  q('#nb-props').hidden=!f;
  const hasFont=!!f&&!['line','icon','barcode'].includes(f.k);
  q('#nb-family-wrap').hidden=!hasFont;
  if(f&&hasFont){sel('family').value=fontKey(f);sel('family').style.fontFamily=opt.fonts[fontKey(f)].stack;}
  q('#nb-src-wrap').hidden=!isOver;q('#nb-val-wrap').hidden=!(manual||f?.k==='text');
  q('#nb-img-wrap').hidden=!isImg;q('#nb-file-wrap').hidden=!(isImg&&f?.icon==='upload');q('#nb-font-wrap').hidden=!!(isImg||isLine||f?.k==='barcode');
  btn('undo').disabled=at===0;btn('redo').disabled=at===stack.length-1;btn('delete').disabled=!f;btn('copy').disabled=!f||plate.fields.length>=20;btn('add').disabled=plate.fields.length>=20;
  if(!f||typed)return;
  for(const [key,prop] of [['x','x'],['y','y'],['fw','w'],['fh','h'],['font','font']] as const){input(key).value=String(f[prop]);}
  sel('src').value=manual?'manual':'data';sel('img').value=f.icon??'check';
  val.inputMode=f.k==='price'?'numeric':'text';
  val.maxLength=f.k==='text'?160:f.k==='barcode'?80:f.k==='price'?9:120;
  val.value=f.k==='text'?(f.text??''):(f.override??'');
 }
 function refresh(){draw();controls();}
 function changed(redraw=true){push();if(redraw)refresh();else {draw();controls(true);}}
 for(const [key,font] of Object.entries(opt.fonts)){
  const option=new Option(font.label,key);option.style.fontFamily=font.stack;sel('family').add(option);
 }
 sel('family').onchange=()=>{const f=current(),key=sel('family').value;if(!f||['line','icon','barcode'].includes(f.k)||!Object.hasOwn(opt.fonts,key))return;
  if(key==='system')delete f.family;else f.family=key;
  changed();
 };
 for(const k of Object.keys(labels))sel('kind').add(new Option(labels[k],k));
 sel('kind').value='text';
 for(const event of ['selection:created','selection:updated'] as const)cv.on(event,e=>{ if(!rebuilding){id=entries.get(e.selected?.[0])?.id??'';controls();}});
 cv.on('object:modified',e=>{
  if(rebuilding)return;const f=entries.get(e.target);if(!f)return;
  f.x=e.target.left/D;f.y=e.target.top/D;
  f.w=e.target.getScaledWidth()/D;f.h=e.target.getScaledHeight()/D;fit(f);changed();
 });
 cv.on('object:moving',e=>{if(!grid)return;e.target.set({left:Math.round(e.target.left/D)*D,top:Math.round(e.target.top/D)*D});});
 sel('fields').onchange=()=>{id=sel('fields').value;refresh();};
 for(const [key,prop] of [['x','x'],['y','y'],['fw','w'],['fh','h'],['font','font']] as const) input(key).onchange=()=>{
  const f=current(),n=input(key).valueAsNumber;if(f&&Number.isFinite(n)){f[prop]=n;fit(f);changed();}else controls();
 };
 sel('src').onchange=()=>{const f=current();if(!f)return;
  if(sel('src').value==='manual')f.override=f.k==='price'?shown(f).replace(/[^\d]/g,''):f.k==='barcode'?opt.value(f)||'':shown(f);
  else delete f.override;changed();if(f.override!==undefined)val.focus();
 };
 val.oninput=()=>{const f=current();if(!f)return;let s=val.value;if(f.k==='text')f.text=s.split(/\r?\n/).slice(0,8).join('\n');else if(f.override!==undefined)f.override=s;else return;push();draw();controls(true);};
 sel('img').onchange=()=>{const f=current();if(f?.k==='icon'){f.icon=sel('img').value;changed();}};
 input('file').onchange=async()=>{const f=current(),file=input('file').files?.[0];input('file').value='';if(f?.k!=='icon'||!file)return;
   try{const mark=await opt.pack(file);if(disposed||!plate.fields.includes(f)||f.icon!=='upload')return;f.mark=mark;changed();}
   catch{status('Chọn ảnh PNG/JPG/WebP nhỏ hơn 3 MB và có nét tối.');}
 };
 btn('resize').onclick=()=>{const w=input('w').valueAsNumber,h=input('h').valueAsNumber;if(![w,h].every(Number.isFinite)||w<20||w>110||h<15||h>160){status('Khổ hợp lệ: rộng 20–110 mm, dài 15–160 mm.');return;}
  const x=w/plate.w,y=h/plate.h;plate.w=w;plate.h=h;plate.fields.forEach(f=>{f.x*=x;f.w*=x;f.y*=y;f.h*=y;fit(f);});changed();
 };
 btn('grid').onclick=()=>{grid=!grid;btn('grid').setAttribute('aria-pressed',String(grid));cv.setGridEnabled(grid);};
 btn('delete').onclick=()=>{plate.fields=plate.fields.filter(f=>f.id!==id);id=plate.fields[0]?.id??'';changed();};
 const newId=()=>{let key:string;do{key='nb-'+(++seq);}while(plate.fields.some(f=>f.id===key));return key;};
 btn('copy').onclick=()=>{const f=current();if(!f||plate.fields.length>=20)return;const o=fit({...clone(f),id:newId(),x:f.x+1,y:f.y+1});plate.fields.push(o);id=o.id;changed();};
 btn('add').onclick=()=>{if(plate.fields.length>=20)return;const k=sel('kind').value;
  const f:Field=fit({id:newId(),k,x:k==='barcode'?0.5:2,y:Math.min(plate.h-3,2+plate.fields.length*2),w:k==='barcode'?plate.w-1:k==='icon'?10:Math.min(30,plate.w-4),h:k==='barcode'?12:k==='icon'?10:k==='line'?3:5,font:9,text:k==='text'?'Chữ mới':'',...(k==='icon'?{icon:'check'}:{})});
  plate.fields.push(f);id=f.id;changed();if(k==='text')val.select();
 };
 btn('undo').onclick=()=>{if(at>0){plate=clone(stack[--at]);if(!current())id=plate.fields[0]?.id??'';edit();refresh();}};
 btn('redo').onclick=()=>{if(at+1<stack.length){plate=clone(stack[++at]);if(!current())id=plate.fields[0]?.id??'';edit();refresh();}};
 btn('preview').onclick=()=>{const error=opt.prepare(plate);if(error){status(error);return;}const c=opt.preview(plate);proof.replaceChildren(c);proof.hidden=false;reviewed=true;btn('apply').disabled=false;status('Đây là hình sẽ xuất PDF hoặc gửi qua MUNBYN.');proof.scrollIntoView({block:'nearest'});};
 btn('apply').onclick=()=>{if(reviewed){const err=opt.prepare(plate);if(err)status(err);else {const name=input('name').value.trim();if(!name){status('Nhập tên mẫu trước khi lưu.');input('name').focus();return;}const error=opt.apply(clone(plate),name);if(error)status(error);}}};
 btn('close').onclick=()=>{if((at===0&&input('name').value===nameBefore)||window.confirm('Đóng thiết kế và bỏ thay đổi chưa áp dụng?'))opt.close();};
 btn('apply').disabled=true;refresh();
 return ()=>{disposed=true;observer.disconnect();void cv.dispose();};
}
