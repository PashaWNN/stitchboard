import type { StitchType } from '../core/model';
export { defaultSymbol as paletteSymbol } from '../core/symbols';

export type RenderMode = 'cross' | 'pad' | 'flat' | 'symbol';
export const renderModes: {id:RenderMode;label:import('../i18n').Message;description:string}[] = [
  {id:'cross',label:'Cross',description:'Thread-like crossed stitches'},
  {id:'pad',label:'Pad',description:'Textured color patches'},
  {id:'flat',label:'Flat',description:'Solid color cells'},
  {id:'symbol',label:'Symbol',description:'Monochrome chart symbols'},
];

const fabricTileSize=32;
let fabricPattern:CanvasPattern|null=null;
export function drawFabric(ctx:CanvasRenderingContext2D,x:number,y:number,columns:number,rows:number,cellSize:number):void {
  if(!fabricPattern){
    const tile=document.createElement('canvas');tile.width=tile.height=fabricTileSize;
    const brush=tile.getContext('2d')!;
    brush.fillStyle='#f7f3ec';brush.fillRect(0,0,tile.width,tile.height);
    // One weave repeat per stitch, with the recess centered on each grid line.
    for(const start of [0,tile.width-2]){
      brush.fillStyle='#e9dfd0';
      brush.fillRect(start,0,2,tile.height);
      brush.fillRect(0,start,tile.width,2);
    }
    brush.fillStyle='#fffaf2';
    brush.fillRect(5,0,3,tile.height);
    brush.fillRect(0,5,tile.width,3);
    fabricPattern=ctx.createPattern(tile,'repeat');
  }
  const scale=cellSize/fabricTileSize;
  fabricPattern?.setTransform({a:scale,d:scale,e:x,f:y});
  ctx.fillStyle=fabricPattern??'#f7f3ec';
  ctx.fillRect(x,y,columns*cellSize,rows*cellSize);
}

function strokeCross(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,type:StitchType,color:string,textured:boolean):void {
  const diagonals: [number,number,number,number][]=[];
  if(type==='full'||type==='halfDown')diagonals.push([.17,.17,.83,.83]);
  if(type==='full'||type==='halfUp')diagonals.push([.83,.17,.17,.83]);
  ctx.lineCap='round';
  for(const [x1,y1,x2,y2] of diagonals){
    const ax=x+x1*size,ay=y+y1*size,bx=x+x2*size,by=y+y2*size;
    ctx.strokeStyle='#0003';ctx.lineWidth=Math.max(2,size*.29);ctx.beginPath();ctx.moveTo(ax+size*.025,ay+size*.035);ctx.lineTo(bx+size*.025,by+size*.035);ctx.stroke();
    ctx.strokeStyle=color;ctx.lineWidth=Math.max(2,size*.22);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();
    if(textured&&size>=12){
      ctx.strokeStyle='#ffffff63';ctx.lineWidth=Math.max(.7,size*.035);ctx.beginPath();ctx.moveTo(ax-size*.035,ay);ctx.lineTo(bx-size*.035,by);ctx.stroke();
      ctx.strokeStyle='#00000024';ctx.beginPath();ctx.moveTo(ax+size*.04,ay);ctx.lineTo(bx+size*.04,by);ctx.stroke();
    }
  }
}

export function drawStitch(ctx:CanvasRenderingContext2D,x:number,y:number,size:number,type:StitchType,color:string,mode:RenderMode,symbol:string):void {
  if(mode==='cross'){strokeCross(ctx,x,y,size,type,color,true);return;}
  if(mode==='pad'||mode==='flat'){
    ctx.fillStyle=color;ctx.fillRect(x+.7,y+.7,Math.max(0,size-1.4),Math.max(0,size-1.4));
    if(mode==='pad'&&size>=7){
      ctx.save();ctx.beginPath();ctx.rect(x+1,y+1,size-2,size-2);ctx.clip();
      ctx.strokeStyle='#ffffff55';ctx.lineWidth=Math.max(1,size*.075);
      for(let offset=-size;offset<size*2;offset+=Math.max(3,size*.23)){
        ctx.beginPath();ctx.moveTo(x+offset,y);ctx.lineTo(x+offset+size,y+size);ctx.stroke();
      }
      ctx.strokeStyle='#00000026';ctx.lineWidth=Math.max(1,size*.055);
      for(let offset=-size;offset<size*2;offset+=Math.max(4,size*.29)){
        ctx.beginPath();ctx.moveTo(x+offset+size,y);ctx.lineTo(x+offset,y+size);ctx.stroke();
      }
      ctx.restore();
    }
    if(type!=='full'&&size>=9){
      ctx.strokeStyle='#172331ad';ctx.lineWidth=Math.max(1,size*.09);ctx.beginPath();
      if(type==='halfDown'){ctx.moveTo(x+size*.18,y+size*.18);ctx.lineTo(x+size*.82,y+size*.82);}
      else{ctx.moveTo(x+size*.82,y+size*.18);ctx.lineTo(x+size*.18,y+size*.82);}ctx.stroke();
    }
    return;
  }
  if(size<6){ctx.fillStyle='#253345';ctx.fillRect(x+size*.3,y+size*.3,size*.4,size*.4);return;}
  ctx.fillStyle='#fffdf8cc';ctx.fillRect(x+1,y+1,size-2,size-2);
  ctx.fillStyle='#1f2937';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`${Math.max(5,size*.67)}px ui-sans-serif,system-ui,sans-serif`;
  ctx.fillText(symbol,x+size/2,y+size/2,size*.9);
  if(type!=='full'&&size>=11){
    ctx.strokeStyle='#1f2937';ctx.lineWidth=Math.max(1,size*.06);ctx.beginPath();
    if(type==='halfDown'){ctx.moveTo(x+size*.08,y+size*.08);ctx.lineTo(x+size*.92,y+size*.92);}
    else{ctx.moveTo(x+size*.92,y+size*.08);ctx.lineTo(x+size*.08,y+size*.92);}ctx.stroke();
  }
}
