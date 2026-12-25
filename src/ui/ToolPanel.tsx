import { useLanguage } from './Language';
import { Eraser, Hand, Shapes, PaintBucket, Pipette, Slash, X } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Project, StitchType, Tool } from '../core/model';

const tools=[
  ['paint',X,'Paint','Paint a stitch (P)'],
  ['erase',Eraser,'Erase','Erase a stitch or line (E)'],
  ['fill',PaintBucket,'Fill','Fill connected cells of the same color and stitch type (F)'],
  ['pick',Pipette,'Eyedropper','Select the color of an existing stitch (I)'],
  ['line',Slash,'Line','Connect two grid intersections (L)'],
  ['shape',Shapes,'Shape tool','Choose a rectangle or ellipse, then drag inside its outline'],
  ['pan',Hand,'Pan','Drag to move the canvas and reference image'],
] as const;
const types=[['full','✕','Full cross'],['halfDown','╲','Half cross'],['halfUp','╱','Half cross']] as const;

interface Props {
  children:ReactNode;
  project:Project;
  updateShape:(patch:Partial<Project['shape']>)=>void;
  trim:()=>void;
  tool:Tool;
  selectTool:(tool:Tool)=>void;
  stitchType:StitchType;
  setStitchType:(type:StitchType)=>void;
}

export function ToolPanel({tool,selectTool,stitchType,setStitchType,children,project,updateShape,trim}:Props){
  const {t}=useLanguage();
  const {shape}=project;
  return <aside className="tools-panel">
    <div className="panel-label">{t('TOOLS')}</div>
    <div className="tool-grid">
      {tools.map(([id,Icon,label,title])=>
        <button key={id} className={tool===id?'active':''} aria-pressed={tool===id}
          onClick={()=>selectTool(id)} aria-label={t(label)} title={t(title)}>
          <Icon size={21} strokeWidth={1.8} aria-hidden/><small>{t(label)}</small>
        </button>
      )}
    </div>
    {tool==='shape'?<section className="shape-options">
      <h2>{t('Fit to shape')}</h2>
      <label>{t('Shape')}
        <select value={shape.type} onChange={e=>updateShape({type:e.target.value as Project['shape']['type']})}>
          <option value="none">{t('None')}</option>
          <option value="rect">{t('Rectangle')}</option>
          <option value="ellipse">{t('Ellipse')}</option>
        </select>
      </label>
      {shape.type!=='none'&&<>
        <div className="two-cols">
          {(['width','height'] as const).map(field=><label key={field}>{field==='width'?t('Width (mm)'):t('Height (mm)')}
            <input type="number" value={shape[field]} min="1" step="0.1"
              onChange={e=>updateShape({[field]:Math.max(1,e.target.valueAsNumber||1)})}/>
          </label>)}
        </div>
        <p className="help">{t('Drag inside the dashed outline to reposition the shape. Only cells with centers inside it are included in the template.')}</p>
        <button className="wide-button" onClick={()=>updateShape({
          x:(project.width*project.pitchMm-shape.width)/2,y:(project.height*project.pitchMm-shape.height)/2,
        })}>{t('Center shape on chart')}</button>
        <button className="wide-button danger-subtle" onClick={()=>{
          if(window.confirm(t('Permanently remove stitches outside the shape? This can be undone.')))trim();
        }}>{t('Remove hidden stitches')}</button>
      </>}
    </section>:tool!=='pan'&&<div className="drawing-options">
      <div className="panel-label second">{t('STITCH TYPE')}</div>
      <div className="stitch-types">
        {types.map(([id,icon,label])=>
          <button key={id} className={stitchType===id?'active':''} aria-pressed={stitchType===id}
            title={t(label)} onClick={()=>setStitchType(id)}>{icon} <span>{t(label)}</span></button>
        )}
      </div>
      {children}
    </div>}
  </aside>;
}
