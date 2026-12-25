import { useLanguage } from './Language';
import { useLayoutEffect, useRef, useState } from 'react';
import { getColor } from '../core/palette';
import { getHoles, isInsideShape, lineAtPoint } from '../core/geometry';
import { parseCellKey, type Project, type StitchType, type Tool } from '../core/model';
import { drawFabric, drawStitch, paletteSymbol, type RenderMode } from './rendering';
import { fitViewport, zoom } from '../core/viewport';
import { useCanvasView, type ViewProps } from './useCanvasView';
import { ViewBar, type ViewControls } from './ViewBar';
import { ReferencePane } from './ReferencePane';

interface Props {
  project: Project;
  tool: Tool;
  stitchType: StitchType;
  selectedColor: string;
  renderMode: RenderMode;
  showGrid: boolean;
  showShape: boolean;
  showHoles: boolean;
  onCell: (x:number,y:number,tool:Tool)=>void;
  onLine: (x1:number,y1:number,x2:number,y2:number)=>void;
  onEraseLine: (index:number)=>void;
  onMoveShape: (dxMm:number,dyMm:number,phase:'start'|'move'|'end')=>void;
  fitSignal: number;
}
interface WorkspaceProps extends Props, ViewControls {
  counts:string;
  bitmap:HTMLCanvasElement|null;
  onRealign:()=>void;
  error:string;
}

export function CanvasWorkspace({bitmap,onRealign,error,...props}:WorkspaceProps){
  const {t}=useLanguage();
  const [view,setView]=useState({scale:18,centerX:0,centerY:0});
  const [hoverCell,setHoverCell]=useState<[number,number]|null>(null);
  const [status,setStatus]=useState(t('Ready'));
  const [fitted,setFitted]=useState(view);
  const split=!!props.project.reference;
  return <>
  <div className={split?'canvas-content split':'canvas-content'}>
    {split&&<ReferencePane project={props.project} bitmap={bitmap} view={view} setView={setView}
      hoverCell={hoverCell} onRealign={onRealign} error={error}/>}
    <div className="editor-canvas-pane">
      {split&&<div className="editor-pane-head">{t('Editor · hover a cell to find it in the image')}</div>}
      <PatternCanvas {...props} view={view} setView={setView} onHoverCell={setHoverCell} onFit={setFitted} onHover={setStatus}/>
    </div>
  </div>
  <ViewBar {...props} status={status} percent={Math.max(1,Math.round(view.scale/fitted.scale*100))}
    zoomBy={factor=>setView(current=>zoom(current,factor))} fit={()=>setView(fitted)}/>
  </>;
}
const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(max,value));

function PatternCanvas(props:Props & ViewProps & {
  onHover:(message:string)=>void;
  onFit:ViewProps['setView'];
  onHoverCell:(cell:[number,number]|null)=>void}){
  const {t,format}=useLanguage();
  const {project,tool,stitchType,selectedColor,renderMode,showGrid,showShape,showHoles,onCell,onLine,onEraseLine,onMoveShape,onHover,onHoverCell,view,setView,fitSignal,onFit}=props;
  const {canvasRef,wrapRef,size,scale,ox,oy,move}=useCanvasView(props);
  const drag=useRef<{mode:'paint'|'pan'|'shape';lastX:number;lastY:number}|null>(null);
  const lineStart=useRef<[number,number]|null>(null);
  const [pointer,setPointer]=useState<[number,number]|null>(null);

  useLayoutEffect(()=>{
    if(!size.width||!size.height)return;
    const fitted=fitViewport(project,size);
    onFit(fitted);
    setView(fitted);
  },[fitSignal,project.width,project.height,size,setView,onFit]);

  const rawX=pointer?(pointer[0]-ox)/scale:-1,rawY=pointer?(pointer[1]-oy)/scale:-1;
  const cx=Math.floor(rawX),cy=Math.floor(rawY);
  useLayoutEffect(()=>{
    onHoverCell(cx>=0&&cy>=0&&cx<project.width&&cy<project.height?[cx,cy]:null);
  },[cx,cy,onHoverCell,project.width,project.height]);

  useLayoutEffect(()=>{
    const canvas=canvasRef.current;if(!canvas)return;
    const dpr=window.devicePixelRatio||1;canvas.width=Math.max(1,Math.round(size.width*dpr));canvas.height=Math.max(1,Math.round(size.height*dpr));
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,size.width,size.height);
    drawFabric(ctx,ox,oy,project.width,project.height,scale);
    ctx.save();ctx.beginPath();ctx.rect(ox,oy,project.width*scale,project.height*scale);ctx.clip();
    const paletteIndex=new Map(project.palette.map((id,index)=>[id,index]));
    for(const [key,stitch] of Object.entries(project.stitches)){
      const [x,y]=parseCellKey(key),px=ox+x*scale,py=oy+y*scale;
      ctx.globalAlpha=isInsideShape(project,x,y)?1:.2;
      drawStitch(ctx,px,py,scale,stitch.type,getColor(stitch.color).hex,renderMode,project.paletteSymbols[stitch.color]??paletteSymbol(paletteIndex.get(stitch.color)??0));
    }
    ctx.globalAlpha=1;
    for(const line of project.lines){ctx.strokeStyle=getColor(line.color).hex;ctx.lineWidth=Math.max(2,scale*.16);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(ox+line.x1*scale,oy+line.y1*scale);ctx.lineTo(ox+line.x2*scale,oy+line.y2*scale);ctx.stroke();}
    if(showGrid&&scale>=5){ctx.lineWidth=1;for(let x=0;x<=project.width;x++){ctx.strokeStyle=x%10===0?'#9cabbc':'#dce3ec';ctx.beginPath();ctx.moveTo(ox+x*scale+.5,oy);ctx.lineTo(ox+x*scale+.5,oy+project.height*scale);ctx.stroke();}for(let y=0;y<=project.height;y++){ctx.strokeStyle=y%10===0?'#9cabbc':'#dce3ec';ctx.beginPath();ctx.moveTo(ox,oy+y*scale+.5);ctx.lineTo(ox+project.width*scale,oy+y*scale+.5);ctx.stroke();}}
    if(showShape&&project.shape.type!=='none'){
      const s=project.shape,ratio=scale/project.pitchMm;ctx.strokeStyle='#d86155';ctx.lineWidth=2;ctx.setLineDash([7,5]);ctx.beginPath();
      if(s.type==='rect')ctx.rect(ox+s.x*ratio,oy+s.y*ratio,s.width*ratio,s.height*ratio);
      else ctx.ellipse(ox+(s.x+s.width/2)*ratio,oy+(s.y+s.height/2)*ratio,s.width*ratio/2,s.height*ratio/2,0,0,Math.PI*2);
      ctx.stroke();ctx.setLineDash([]);
    }
    if(showHoles){ctx.fillStyle='#273c5f';for(const h of getHoles(project)){ctx.beginPath();ctx.arc(ox+h.gx*scale,oy+h.gy*scale,Math.max(1.5,project.holeDiameterMm/project.pitchMm*scale/2),0,Math.PI*2);ctx.fill();}}
    if(pointer){
      if(tool==='line'){
        const gx=clamp(Math.round(rawX),0,project.width),gy=clamp(Math.round(rawY),0,project.height);
        ctx.strokeStyle='#2f6cb1';ctx.lineWidth=2;ctx.beginPath();ctx.arc(ox+gx*scale,oy+gy*scale,Math.max(5,scale*.22),0,Math.PI*2);ctx.stroke();
        if(lineStart.current){ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(ox+lineStart.current[0]*scale,oy+lineStart.current[1]*scale);ctx.lineTo(ox+gx*scale,oy+gy*scale);ctx.stroke();ctx.setLineDash([]);}
      }else if(tool!=='shape'){
        const x=Math.floor(rawX),y=Math.floor(rawY);
        if(x>=0&&y>=0&&x<project.width&&y<project.height){ctx.fillStyle='rgba(58,114,194,.13)';ctx.fillRect(ox+x*scale,oy+y*scale,scale,scale);ctx.strokeStyle='#3b72bc';ctx.lineWidth=1.5;ctx.strokeRect(ox+x*scale,oy+y*scale,scale,scale);}
      }
    }
    ctx.restore();
  },[project,size,view,showGrid,showShape,showHoles,pointer,tool,renderMode]);

  const locate=(event:React.PointerEvent<HTMLCanvasElement>)=>{
    const rect=event.currentTarget.getBoundingClientRect();
    const px=event.clientX-rect.left,py=event.clientY-rect.top;
    setPointer([px,py]);
    const x=(px-ox)/scale,y=(py-oy)/scale;
    return {x,y,cx:Math.floor(x),cy:Math.floor(y),gx:Math.round(x),gy:Math.round(y)};
  };
  const valid=(x:number,y:number)=>x>=0&&y>=0&&x<project.width&&y<project.height;
  const gx=Math.round(rawX),gy=Math.round(rawY);
  useLayoutEffect(()=>{
    if(!pointer){onHover(t('Ready'));return;}
    if(tool==='line')onHover(`${t('Intersection')} ${clamp(gx,0,project.width)}, ${clamp(gy,0,project.height)} · ${getColor(selectedColor).brand} ${getColor(selectedColor).code}`);
    else if(tool==='pan')onHover(t('Drag to move the canvas and reference image'));
    else if(tool==='shape')onHover(t(project.shape.type==='none'?'Choose a rectangle or ellipse first.':'Drag to move the shape guide.'));
    else if(valid(cx,cy))onHover(`${t('Cell')} ${cx+1}, ${cy+1} · ${format(cx*project.pitchMm)} × ${format(cy*project.pitchMm)} ${t('mm')} · ${t(stitchType==='full'?'Full cross':'Half cross')} · ${getColor(selectedColor).brand} ${getColor(selectedColor).code}`);
    else onHover(t('Ready'));
  },[cx,cy,gx,gy,!!pointer,tool,project.shape.type,project.width,project.height,project.pitchMm,selectedColor,stitchType,onHover,t,format]);
  const onShape=(x:number,y:number)=>{
    const shape=project.shape,px=x*project.pitchMm,py=y*project.pitchMm;
    if(shape.type==='none')return false;
    if(shape.type==='rect')return px>=shape.x&&py>=shape.y&&px<=shape.x+shape.width&&py<=shape.y+shape.height;
    const dx=(px-shape.x-shape.width/2)/(shape.width/2),dy=(py-shape.y-shape.height/2)/(shape.height/2);
    return dx*dx+dy*dy<=1;
  };
  const pointerDown=(event:React.PointerEvent<HTMLCanvasElement>)=>{
    event.currentTarget.setPointerCapture(event.pointerId);const p=locate(event);
    if(tool==='pan'||event.button===1||event.altKey||event.shiftKey){drag.current={mode:'pan',lastX:event.clientX,lastY:event.clientY};return;}
    if(tool==='shape'){
      if(project.shape.type==='none'){onHover(t('Choose a rectangle or ellipse first.'));return;}
      if(!onShape(p.x,p.y)){onHover(t('Click inside the shape guide to drag it.'));return;}
      onMoveShape(0,0,'start');
      drag.current={mode:'shape',lastX:event.clientX,lastY:event.clientY};return;
    }
    if(tool==='line'){
      const gx=clamp(p.gx,0,project.width),gy=clamp(p.gy,0,project.height);
      if(!lineStart.current){lineStart.current=[gx,gy];onHover(t('Line start: intersection {x}, {y}. Click another intersection.',{x:gx,y:gy}));}
      else{const [x1,y1]=lineStart.current;onLine(x1,y1,clamp(p.gx,0,project.width),clamp(p.gy,0,project.height));lineStart.current=null;}
      return;
    }
    if(tool==='erase'){
      const line=lineAtPoint(project.lines,{x:p.x,y:p.y},Math.max(.3,8/view.scale));
      if(line>=0){onEraseLine(line);return;}
    }
    if(valid(p.cx,p.cy)){onCell(p.cx,p.cy,tool);if(tool==='paint'||tool==='erase')drag.current={mode:'paint',lastX:p.cx,lastY:p.cy};}
  };
  const pointerMove=(event:React.PointerEvent<HTMLCanvasElement>)=>{
    const p=locate(event);
    if(drag.current?.mode==='pan'){const dx=event.clientX-drag.current.lastX,dy=event.clientY-drag.current.lastY;move(dx,dy);drag.current.lastX=event.clientX;drag.current.lastY=event.clientY;}
    else if(drag.current?.mode==='shape'){const dx=(event.clientX-drag.current.lastX)/view.scale*project.pitchMm,dy=(event.clientY-drag.current.lastY)/view.scale*project.pitchMm;onMoveShape(dx,dy,'move');drag.current.lastX=event.clientX;drag.current.lastY=event.clientY;}
    else if(drag.current?.mode==='paint'&&valid(p.cx,p.cy)&&(p.cx!==drag.current.lastX||p.cy!==drag.current.lastY)){onCell(p.cx,p.cy,tool);drag.current.lastX=p.cx;drag.current.lastY=p.cy;}
  };
  const endDrag=()=>{if(drag.current?.mode==='shape')onMoveShape(0,0,'end');drag.current=null;};
  return <div className="canvas-wrap" ref={wrapRef}><canvas ref={canvasRef} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onPointerLeave={()=>setPointer(null)} style={{cursor:tool==='pan'||tool==='shape'?'grab':'crosshair',touchAction:'none'}} /></div>;
}
