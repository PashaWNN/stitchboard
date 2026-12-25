import { createReferenceWarp, type ImageReference } from '../core/reference';

export function loadImage(src:string):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error('Could not decode this image.'));
    image.src=src;
  });
}

export async function readReferenceFile(file:File):Promise<Omit<ImageReference,'anchors'>>{
  if(!file.type.startsWith('image/'))throw new Error('Choose a PNG, JPEG, or WebP image.');
  if(file.size>30_000_000)throw new Error('Choose an image smaller than 30 MB.');
  const url=URL.createObjectURL(file);
  try{
    const image=await loadImage(url);
    const ratio=Math.min(1,2400/Math.max(image.naturalWidth,image.naturalHeight));
    const width=Math.max(1,Math.round(image.naturalWidth*ratio)),height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image processing is unavailable in this browser.');
    ctx.fillStyle='white';ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);
    const lossless=file.type==='image/png'?canvas.toDataURL('image/png'):null;
    const dataUrl=lossless&&lossless.length<18_000_000?lossless:canvas.toDataURL('image/jpeg',.9);
    return {dataUrl,width,height};
  }finally{URL.revokeObjectURL(url);}
}

export async function rectifyReference(reference:ImageReference,chartWidth:number,chartHeight:number,signal?:AbortSignal):Promise<HTMLCanvasElement>{
  const map=createReferenceWarp(reference.anchors,chartWidth,chartHeight);
  const image=await loadImage(reference.dataUrl);
  const source=document.createElement('canvas');source.width=reference.width;source.height=reference.height;
  const sourceContext=source.getContext('2d',{willReadFrequently:true});
  if(!sourceContext)throw new Error('Image processing is unavailable in this browser.');
  sourceContext.drawImage(image,0,0,reference.width,reference.height);
  const pixels=sourceContext.getImageData(0,0,reference.width,reference.height).data;
  const pixelsPerCell=Math.max(4,Math.min(20,Math.floor(2200/Math.max(chartWidth,chartHeight))));
  const output=document.createElement('canvas');output.width=chartWidth*pixelsPerCell;output.height=chartHeight*pixelsPerCell;
  const target=output.getContext('2d');if(!target)throw new Error('Image processing is unavailable in this browser.');
  const result=target.createImageData(output.width,output.height),out=result.data;
  const {width:sw,height:sh}=reference;
  for(let y=0;y<output.height;y++){
    if(signal?.aborted)throw new DOMException('Image alignment cancelled.','AbortError');
    for(let x=0;x<output.width;x++){
      const sourcePoint=map((x+.5)/pixelsPerCell,(y+.5)/pixelsPerCell);
      const sx=sourcePoint.x,sy=sourcePoint.y,destination=(y*output.width+x)*4;
      if(sx<0||sy<0||sx>=sw-1||sy>=sh-1){out[destination]=245;out[destination+1]=245;out[destination+2]=245;out[destination+3]=255;continue;}
      const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
      const a=(iy*sw+ix)*4,b=a+4,c=a+sw*4,d=c+4;
      for(let channel=0;channel<3;channel++)out[destination+channel]=
        pixels[a+channel]*(1-fx)*(1-fy)+pixels[b+channel]*fx*(1-fy)+pixels[c+channel]*(1-fx)*fy+pixels[d+channel]*fx*fy;
      out[destination+3]=255;
    }
    if(y%24===23)await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  }
  target.putImageData(result,0,0);
  return output;
}
