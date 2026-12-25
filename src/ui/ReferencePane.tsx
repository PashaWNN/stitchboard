import { useLanguage } from './Language';
import { useLayoutEffect, useRef } from 'react';
import { parseCellKey, type Project } from '../core/model';

import { useCanvasView, type ViewProps } from './useCanvasView';

interface Props extends ViewProps { project:Project; bitmap:HTMLCanvasElement|null; hoverCell:[number,number]|null; onRealign:()=>void; error:string }

export function ReferencePane(props:Props){
  const {t}=useLanguage();
  const {project,bitmap,hoverCell,onRealign,error}=props;
  const {canvasRef,wrapRef,size,scale,ox,oy,move}=useCanvasView(props);
  const drag=useRef<{x:number;y:number}|null>(null);
  useLayoutEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const dpr=window.devicePixelRatio||1;canvas.width=Math.max(1,Math.round(size.width*dpr));canvas.height=Math.max(1,Math.round(size.height*dpr));
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size.width,size.height);
    if(!bitmap)return;
    ctx.save();ctx.beginPath();ctx.rect(ox,oy,project.width*scale,project.height*scale);ctx.clip();
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.drawImage(bitmap,ox,oy,project.width*scale,project.height*scale);
    if(scale>=6){
      ctx.strokeStyle='rgba(34,72,119,.18)';ctx.lineWidth=1;
      for(let x=0;x<=project.width;x++){ctx.beginPath();ctx.moveTo(ox+x*scale+.5,oy);ctx.lineTo(ox+x*scale+.5,oy+project.height*scale);ctx.stroke();}
      for(let y=0;y<=project.height;y++){ctx.beginPath();ctx.moveTo(ox,oy+y*scale+.5);ctx.lineTo(ox+project.width*scale,oy+y*scale+.5);ctx.stroke();}
    }
    for(const key of Object.keys(project.stitches)){
      const [x,y]=parseCellKey(key),left=ox+x*scale,top=oy+y*scale;
      ctx.fillStyle='rgba(255,211,57,.2)';ctx.fillRect(left,top,scale,scale);
      if(scale>=8){
        ctx.strokeStyle='rgba(30,49,64,.78)';ctx.lineWidth=3.5;
        ctx.strokeRect(left+1,top+1,scale-2,scale-2);
        ctx.strokeStyle='#ffe45c';ctx.lineWidth=2;
        ctx.strokeRect(left+1,top+1,scale-2,scale-2);
      }
    }
    if(hoverCell){
      const [x,y]=hoverCell;ctx.fillStyle='rgba(72,151,247,.26)';ctx.fillRect(ox+x*scale,oy+y*scale,scale,scale);
      ctx.strokeStyle='#1478d4';ctx.lineWidth=2;ctx.strokeRect(ox+x*scale+1,oy+y*scale+1,scale-2,scale-2);
    }
    ctx.restore();
  },[bitmap,project.stitches,project.width,project.height,scale,hoverCell,size,ox,oy]);
  const pointerDown=(event:React.PointerEvent<HTMLCanvasElement>)=>{event.currentTarget.setPointerCapture(event.pointerId);drag.current={x:event.clientX,y:event.clientY};};
  const pointerMove=(event:React.PointerEvent<HTMLCanvasElement>)=>{
    if(!drag.current)return;
    const dx=event.clientX-drag.current.x,dy=event.clientY-drag.current.y;
    move(dx,dy);drag.current={x:event.clientX,y:event.clientY};
  };
  return <section className="reference-pane"><div className="reference-pane-head"><div><strong>{t('Reference image')}</strong><span>{t('Drag to pan both views')}</span></div><button onClick={onRealign}>{t('Edit alignment')}</button></div><div className="reference-canvas-wrap" ref={wrapRef}><canvas ref={canvasRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>{drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} style={{touchAction:'none',cursor:'grab'}}/>{!bitmap&&<div className="reference-loading">{error||t('Aligning image…')}</div>}</div></section>;
}
