export interface Viewport { scale:number; centerX:number; centerY:number }
export interface Size { width:number; height:number }

export function fitViewport(grid:Size, pane:Size):Viewport {
  const scale=Math.max(0.1,Math.min(32,
    (pane.width-Math.min(100,pane.width*.2))/grid.width,
    (pane.height-Math.min(100,pane.height*.2))/grid.height));
  return {scale,centerX:grid.width/2,centerY:grid.height/2};
}

export function origin(view:Viewport,pane:Size) {
  return {ox:pane.width/2-view.centerX*view.scale,oy:pane.height/2-view.centerY*view.scale};
}

export function pan(view:Viewport,dx:number,dy:number):Viewport {
  return {...view,centerX:view.centerX-dx/view.scale,centerY:view.centerY-dy/view.scale};
}

// Offsets are measured in CSS pixels from the center of the active pane.
export function zoom(view:Viewport,factor:number,x=0,y=0):Viewport {
  const scale=Math.max(.1,Math.min(100,view.scale*factor));
  const shift=1/view.scale-1/scale;
  return {scale,centerX:view.centerX+x*shift,centerY:view.centerY+y*shift};
}
