/* The PDF painter uses the same element order as the editor. Geometry is in PDF points. */
async function paintPdfCard(doc,record,which,x,y){
 const s=state[which], scale=Math.min(REF.w/state.width,REF.h/state.height), cardW=state.width*scale,cardH=state.height*scale,ox=x+(REF.w-cardW)/2,oy=y+(REF.h-cardH)/2;
 doc.saveGraphicsState();doc.rect(x,y,REF.w,REF.h,null);doc.clip();doc.discardPath();doc.setFillColor('#ffffff');doc.rect(x,y,REF.w,REF.h,'F');doc.setFillColor(s.bg||'#ffffff');doc.rect(ox,oy,cardW,cardH,'F');
 async function imageAt(src,left,top,w,h,crop){
  if(!src)return;const im=await loadImage(src), iw=im.naturalWidth||im.width,ih=im.naturalHeight||im.height;if(!iw||!ih)throw Error('An image has invalid dimensions');let k=crop?Math.max(w/iw,h/ih)*Math.max(1,Math.min(4,Number(crop.zoom)||1)):Math.min(w/iw,h/ih),dw=iw*k,dh=ih*k,ix=crop?left-(dw-w)*(Number(crop.x??50)/100):left+(w-dw)/2,iy=crop?top-(dh-h)*(Number(crop.y??50)/100):top+(h-dh)/2;
  doc.saveGraphicsState();doc.rect(left,top,w,h,null);doc.clip();doc.discardPath();let format=/^data:image\/png/i.test(src)?'PNG':/^data:image\/jpe?g/i.test(src)?'JPEG':null;if(format)doc.addImage(src,format,ix,iy,dw,dh,undefined,'NONE');else {let canvas=document.createElement('canvas');canvas.width=iw;canvas.height=ih;canvas.getContext('2d').drawImage(im,0,0);doc.addImage(canvas.toDataURL('image/png'),'PNG',ix,iy,dw,dh,undefined,'NONE')}doc.restoreGraphicsState();
 }
 if(s.background)await imageAt(s.background,ox,oy,cardW,cardH,null);
 for(const e of s.elements){
  const left=ox+e.x*scale,top=oy+e.y*scale,w=e.w*scale,h=e.h*scale;if(!(w>0&&h>0))continue;
  doc.saveGraphicsState();
  if(e.rotate){let a=e.rotate*Math.PI/180,c=Math.cos(a),q=Math.sin(a),cx=left+w/2,cy=REF.pageH-(top+h/2);doc.setCurrentTransformationMatrix(new doc.Matrix(c,-q,q,c,cx-c*cx-q*cy,cy+q*cx-c*cy))}
  if(Number.isFinite(e.opacity)&&e.opacity<1)doc.setGState(new doc.GState({opacity:Math.max(0,e.opacity),'stroke-opacity':Math.max(0,e.opacity)}));
  doc.rect(left,top,w,h,null);doc.clip();doc.discardPath();
  if(e.type==='shape'){doc.setFillColor(e.color||'#ffffff');doc.rect(left,top,w,h,'F')}
  else if(e.type==='generatedQr'){
   let text=qrText(e,record);if(text){let qr=QRCode.create(text,{errorCorrectionLevel:'M'}),n=qr.modules.size,side=Math.min(w,h),qx=left+(w-side)/2,qy=top+(h-side)/2,cell=side/(n+4);doc.setFillColor('#ffffff');doc.rect(qx,qy,side,side,'F');doc.setFillColor('#000000');for(let a=0;a<n;a++)for(let b=0;b<n;b++)if(qr.modules.get(a,b))doc.rect(qx+(b+2)*cell,qy+(a+2)*cell,cell,cell,'F')}
  }else if(['photo','qr','image'].includes(e.type)){
   let src=e.type==='image'?e.src:(e.type==='photo'?state.photos:state.qrs)[idFor(record)];await imageAt(src,left,top,w,h,e.type==='photo'?((state.crops||{})[idFor(record)]||{zoom:1,x:50,y:50}):null);
  }else if(e.type==='text'||e.type==='field'){
   let value=e.type==='field'?String(record[e.field]??''):String(e.value||'');
   if((e.font&&e.font!=='Arial')||/[^\u0009\u000a\u000d\u0020-\u024f]/.test(value)){
    // Keep uncommon scripts and local font choices legible as an isolated element.
    let k=300/25.4,c=document.createElement('canvas');c.width=Math.max(1,Math.round(e.w*k));c.height=Math.max(1,Math.round(e.h*k));let ctx=c.getContext('2d'),size=(e.size||11)*300/72,lines;do{ctx.font=`${e.bold?'bold ':''}${size}px "${e.font||'Arial'}"`;lines=wrap(ctx,value,c.width);if(lines.length*size*1.12<=c.height&&lines.every(line=>ctx.measureText(line).width<=c.width))break;size-=0.5}while(size>5);ctx.fillStyle=e.color||'#172a40';ctx.textBaseline='top';ctx.textAlign=e.align||'left';let tx=ctx.textAlign==='center'?c.width/2:ctx.textAlign==='right'?c.width:0;lines.forEach((line,i)=>ctx.fillText(line,tx,i*size*1.12,c.width));doc.addImage(c.toDataURL('image/png'),'PNG',left,top,w,h,undefined,'NONE');
   }else{
    doc.setFont('IDStudio',e.bold?'bold':'normal');let size=(e.size||11)*PTMM*scale,lines;do{doc.setFontSize(size);lines=doc.splitTextToSize(value,w);if(lines.length*size*1.12<=h&&lines.every(line=>doc.getTextWidth(line)<=w))break;size-=0.25}while(size>1);doc.setTextColor(e.color||'#172a40');let align=e.align||'left',tx=align==='center'?left+w/2:align==='right'?left+w:left;lines.forEach((line,i)=>doc.text(line,tx,top+size*(0.8+i*1.12),{align}));
   }
  }
  doc.restoreGraphicsState();
 }
 doc.restoreGraphicsState();
}
