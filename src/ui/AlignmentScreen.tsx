import { useLanguage } from './Language';
import { useMemo, useRef, useState } from 'react';
import { createReferenceWarp, inferGridSizeFromOneCell, type ImageReference, type Point, type ReferenceAnchor } from '../core/reference';

interface DraftAnchor { gridX:number; gridY:number; imageX:number|null; imageY:number|null }
interface Props { image:Omit<ImageReference,'anchors'>; existing?:ReferenceAnchor[]; chartWidth:number; chartHeight:number; onApply:(reference:ImageReference,width:number,height:number)=>void; onClose:()=>void }


export function AlignmentScreen({image,existing,chartWidth,chartHeight,onApply,onClose}:Props){
  const {t,format,errorMessage}=useLanguage();
  const labels=[t('Top left'),t('Top right'),t('Bottom right'),t('Bottom left')];
  const imageRef=useRef<HTMLImageElement>(null);
  const [anchors,setAnchors]=useState<DraftAnchor[]>(()=>existing?.map(point=>({...point}))??[
    {gridX:0,gridY:0,imageX:null,imageY:null},
    {gridX:chartWidth,gridY:0,imageX:null,imageY:null},
    {gridX:chartWidth,gridY:chartHeight,imageX:null,imageY:null},
    {gridX:0,gridY:chartHeight,imageX:null,imageY:null},
  ]);
  const [selected,setSelected]=useState(0),[zoom,setZoom]=useState(1);
  const [autoCountMode,setAutoCountMode]=useState(false);
  const [oneCellPoint,setOneCellPoint]=useState<Point|null>(null);
  const [autoCountFeedback,setAutoCountFeedback]=useState('');
  const [sizeText,setSizeText]=useState({width:String(chartWidth),height:String(chartHeight)});
  const lastValidSize=useRef({width:chartWidth,height:chartHeight});
  const width=Number(sizeText.width),height=Number(sizeText.height);
  const validDimensions=Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&height>=1&&width<=300&&height<=300;
  const cornersComplete=anchors.slice(0,4).every(point=>point.imageX!==null&&point.imageY!==null);
  const hasOneCellAnchor=anchors.some((point,index)=>index>=4&&point.gridX===1&&point.gridY===1);
  const changeDimension=(axis:'width'|'height',value:string)=>{
    const before=lastValidSize.current[axis],after=Number(value);
    if(Number.isInteger(after)&&after>=1&&after<=300){
      setAnchors(current=>current.map((point,index)=>index<4&&point[axis==='width'?'gridX':'gridY']===before?
        {...point,[axis==='width'?'gridX':'gridY']:after}:point));
      lastValidSize.current[axis]=after;
    }
    setSizeText(current=>({...current,[axis]:value}));
  };
  const complete=anchors.every(point=>point.imageX!==null&&point.imageY!==null);
  const mapping=useMemo(()=>{
    if(!validDimensions)return {map:null,error:t('Use 1–300 columns and 1–300 rows.')};
    if(!complete)return {map:null,error:''};
    try{return {map:createReferenceWarp(anchors as ReferenceAnchor[],width,height),error:''};}
    catch(error){return {map:null,error:errorMessage((error as Error).message)};}
  },[anchors,complete,width,height,validDimensions,t,errorMessage]);
  const gridPaths=useMemo(()=>{
    if(!mapping.map)return [];
    const paths:string[]=[];
    const makePath=(vertical:boolean,index:number)=>{
      const pieces:string[]=[];
      for(let step=0;step<=48;step++){
        const point=vertical?mapping.map!(index,height*step/48):mapping.map!(width*step/48,index);
        if(!Number.isFinite(point.x)||!Number.isFinite(point.y))return '';
        pieces.push(`${step?'L':'M'}${point.x.toFixed(1)},${point.y.toFixed(1)}`);
      }
      return pieces.join(' ');
    };
    for(let x=0;x<=width;x+=Math.max(1,Math.ceil(width/60)))paths.push(makePath(true,x));
    for(let y=0;y<=height;y+=Math.max(1,Math.ceil(height/60)))paths.push(makePath(false,y));
    return paths.filter(Boolean);
  },[mapping,width,height]);
  const update=(index:number,patch:Partial<DraftAnchor>)=>{
    if(index<4&&('imageX' in patch||'imageY' in patch)){setOneCellPoint(null);setAutoCountFeedback('');}
    setAnchors(current=>current.map((point,i)=>i===index?{...point,...patch}:point));
  };
  const chooseImagePoint=(event:React.MouseEvent<HTMLImageElement>)=>{
    const rect=event.currentTarget.getBoundingClientRect();
    const imageX=Math.max(0,Math.min(image.width,(event.clientX-rect.left)/rect.width*image.width));
    const imageY=Math.max(0,Math.min(image.height,(event.clientY-rect.top)/rect.height*image.height));
    if(autoCountMode){
      setAutoCountMode(false);
      try{
        const result=inferGridSizeFromOneCell(anchors.slice(0,4) as ReferenceAnchor[],{x:imageX,y:imageY});
        setOneCellPoint(null);
        changeDimension('width',String(result.columns));changeDimension('height',String(result.rows));
        setAnchors(current=>{
          const oneCellAnchor={gridX:1,gridY:1,imageX,imageY};
          const found=current.findIndex((point,index)=>index>=4&&point.gridX===1&&point.gridY===1);
          return found>=0?current.map((point,index)=>index===found?oneCellAnchor:point):[...current,oneCellAnchor];
        });
        setAutoCountFeedback(t('Estimated {estimate} cells. Grid set to {size}. Adjust if needed.',{
          estimate:format(Math.round(result.estimatedColumns*10)/10)+' × '+format(Math.round(result.estimatedRows*10)/10),
          size:result.columns+' × '+result.rows,
        }));
      }catch(error){setOneCellPoint({x:imageX,y:imageY});setAutoCountFeedback(errorMessage((error as Error).message));}
      return;
    }
    if(selected<4){setOneCellPoint(null);setAutoCountFeedback('');}
    setAnchors(current=>{
      const next=current.map((point,i)=>i===selected?{...point,imageX,imageY}:point);
      const nextEmpty=next.findIndex((point,i)=>i>selected&&point.imageX===null);
      if(nextEmpty>=0)setSelected(nextEmpty);
      return next;
    });
  };
  const apply=()=>{if(mapping.map&&validDimensions)onApply({...image,anchors:anchors as ReferenceAnchor[]},width,height);};
  return <div className="alignment-screen" role="dialog" aria-modal="true" aria-label={t('Align reference image')}>
    <header><div><strong>{t('Align reference image')}</strong><span>{t('Step 1 · Bind image points to grid intersections')}</span></div><button onClick={onClose} aria-label={t('Close alignment')}>✕</button></header>
    <div className="alignment-layout">
      <section className="alignment-main">
        <div className="alignment-toolbar"><span>{autoCountMode?t('Click the crossing one cell right and one cell down from point 1.'):t('Click the selected point at a crossing of grid lines in the image. Move any point by selecting it again.')}</span><label>{t('Image zoom')} <input type="range" min="1" max="4" step="0.25" value={zoom} onChange={event=>setZoom(Number(event.target.value))}/>{format(zoom)}×</label></div>
        <div className="alignment-scroll"><div className="alignment-image" style={{width:`${zoom*100}%`}}>
          <img ref={imageRef} src={image.dataUrl} onClick={chooseImagePoint} draggable={false} alt={t('Imported stitch pattern for alignment')}/>
          <svg viewBox={`0 0 ${image.width} ${image.height}`} aria-hidden="true">
            {gridPaths.map((path,index)=><path key={index} d={path} className="alignment-grid-line"/>)}
            {anchors.map((point,index)=>point.imageX===null||point.imageY===null?null:<g key={index} transform={`translate(${point.imageX},${point.imageY})`}><circle r={Math.max(8,image.width/110)} className={selected===index?'alignment-marker selected':'alignment-marker'}/><text y={Math.max(4,image.width/280)} textAnchor="middle" fontSize={Math.max(12,image.width/100)}>{index+1}</text></g>)}
            {oneCellPoint&&<g transform={`translate(${oneCellPoint.x},${oneCellPoint.y})`}><circle r={Math.max(8,image.width/110)} className="alignment-marker one-cell"/><text y={Math.max(4,image.width/280)} textAnchor="middle" fontSize={Math.max(9,image.width/145)}>1×1</text></g>}
          </svg>
        </div></div>
      </section>
      <aside className="alignment-side"><h2>{t('Chart size')}</h2><p>{t('Set the number of cells shown in the image. You can add rows or columns here without leaving import.')}</p>
        <div className="alignment-dimensions"><label>{t('Columns')}<input type="number" min="1" max="300" step="1" value={sizeText.width} onChange={event=>changeDimension('width',event.target.value)}/></label><label>{t('Rows')}<input type="number" min="1" max="300" step="1" value={sizeText.height} onChange={event=>changeDimension('height',event.target.value)}/></label></div>
        <div className="alignment-add-dimensions"><button disabled={!validDimensions||width>=300} onClick={()=>changeDimension('width',String(width+1))}>{t('+ Column')}</button><button disabled={!validDimensions||height>=300} onClick={()=>changeDimension('height',String(height+1))}>{t('+ Row')}</button></div>
        <div className="alignment-auto-count"><strong>{t('Auto count from one cell')}</strong><p>{t('After placing the four corners, click the crossing one cell right and one cell down from point 1. This estimates both columns and rows.')}</p><button disabled={!cornersComplete||(anchors.length>=32&&!hasOneCellAnchor)} className={autoCountMode?'active':''} onClick={()=>setAutoCountMode(current=>!current)}>{autoCountMode?t('Cancel point selection'):hasOneCellAnchor||oneCellPoint?t('Pick one-cell point again'):t('Pick one-cell point')}</button>{autoCountFeedback&&<small role="status">{autoCountFeedback}</small>}</div>
        <h2 className="alignment-points-heading">{t('Grid points')}</h2><p>{t('The first four points define perspective. Points on the old right or bottom edge move with the chart size. Edit their grid coordinates if needed; add more points to correct local distortion.')}</p>
        <div className="anchor-list">{anchors.map((point,index)=><div key={index} className={`anchor-card ${selected===index?'selected':''}`}>
          <button className="anchor-select" onClick={()=>setSelected(index)}><b>{index+1}. {labels[index]??(point.gridX===1&&point.gridY===1?t('One-cell point'):t('Correction point'))}</b><small>{point.imageX===null||point.imageY===null?t('Choose on image'):`${t('Image')} ${Math.round(point.imageX)}, ${Math.round(point.imageY)}`}</small></button>
          <div className="anchor-coordinates"><label>{t('Grid column')}<input type="number" min="0" max={validDimensions?width:300} step="1" value={point.gridX} onChange={event=>update(index,{gridX:Number(event.target.value)})}/></label><label>{t('Grid row')}<input type="number" min="0" max={validDimensions?height:300} step="1" value={point.gridY} onChange={event=>update(index,{gridY:Number(event.target.value)})}/></label></div>
          {index>=4&&<button className="anchor-remove" onClick={()=>{setAnchors(current=>current.filter((_,i)=>i!==index));setSelected(0);}}>{t('Remove point')}</button>}
        </div>)}</div>
        <button className="wide-button" disabled={anchors.length>=32||!validDimensions} onClick={()=>{setAnchors(current=>[...current,{gridX:Math.round(width/2),gridY:Math.round(height/2),imageX:null,imageY:null}]);setSelected(anchors.length);}}>{t('+ Add correction point')}</button>
        <p className="alignment-feedback">{mapping.error||(!complete?t('Choose every image point to preview the corrected grid.'):t('Check the overlaid grid. Add correction points where it drifts.'))}</p>
        <div className="alignment-actions"><button onClick={onClose}>{t('Cancel')}</button><button className="primary" disabled={!mapping.map} onClick={apply}>{t('Use alignment →')}</button></div>
      </aside>
    </div>
  </div>;
}
