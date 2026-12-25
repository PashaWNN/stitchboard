import { useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { origin, pan, zoom, type Viewport } from '../core/viewport';

export interface ViewProps {
  view:Viewport;
  setView:Dispatch<SetStateAction<Viewport>>;
}

export function useCanvasView({view,setView}:ViewProps) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const wrapRef=useRef<HTMLDivElement>(null);
  const [size,setSize]=useState({width:0,height:0});

  useLayoutEffect(()=>{
    const wrap=wrapRef.current!,canvas=canvasRef.current!;
    const observer=new ResizeObserver(([entry])=>{
      const {width,height}=entry.contentRect;
      setSize({width,height});
    });
    observer.observe(wrap);
    const zoomAt=(factor:number,event:MouseEvent)=>{
      const rect=canvas.getBoundingClientRect();
      const x=event.clientX-rect.left-rect.width/2;
      const y=event.clientY-rect.top-rect.height/2;
      setView(current=>zoom(current,factor,x,y));
    };

    let gestureScale:number|null=null;
    const wheel=(event:WheelEvent)=>{
      event.preventDefault();
      event.stopPropagation();
      if(gestureScale!==null)return;
      if(event.ctrlKey||event.metaKey||event.deltaMode!==WheelEvent.DOM_DELTA_PIXEL){
        const delta=event.deltaMode===WheelEvent.DOM_DELTA_PIXEL?event.deltaY:event.deltaY*16;
        zoomAt(Math.exp(-Math.max(-50,Math.min(50,delta))*.01),event);
      }else{
        const {deltaX,deltaY}=event;
        setView(current=>pan(current,-deltaX,-deltaY));
      }
    };
    // WebKit exposes a cumulative pinch scale through GestureEvent.
    const gesture=(event:Event)=>{
      event.preventDefault();
      const pinch=event as MouseEvent & {scale:number};
      if(event.type==='gestureend'){gestureScale=null;return;}
      if(!(pinch.scale>0))return;
      if(event.type==='gesturechange')zoomAt(pinch.scale/(gestureScale??1),pinch);
      gestureScale=pinch.scale;
    };
    const types=['gesturestart','gesturechange','gestureend'];
    canvas.addEventListener('wheel',wheel,{passive:false});
    for(const type of types)canvas.addEventListener(type,gesture,{passive:false});
    return ()=>{
      observer.disconnect();
      canvas.removeEventListener('wheel',wheel);
      for(const type of types)canvas.removeEventListener(type,gesture);
    };
  },[setView]);

  return {canvasRef,wrapRef,size,scale:view.scale,...origin(view,size),
    move:(dx:number,dy:number)=>setView(current=>pan(current,dx,dy))};
}
