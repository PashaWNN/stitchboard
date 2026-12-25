import { useLanguage } from './Language';
import { Crosshair, Grid3X3, Minus, Plus, Scan, SquareDashed } from 'lucide-react';

export interface ViewControls {
  showHoles:boolean;
  showShape:boolean;
  showGrid:boolean;
  toggleHoles:()=>void;
  toggleShape:()=>void;
  toggleGrid:()=>void;
}

interface Props extends ViewControls {
  percent:number;
  zoomBy:(factor:number)=>void;
  fit:()=>void;
  status:string;
  counts:string;
}

export function ViewBar(props:Props){
  const {t}=useLanguage();
  const switches=[
    [Crosshair,t('Hole centers'),t('Show the holes used by the template'),props.showHoles,props.toggleHoles],
    [SquareDashed,t('Shape guide'),t('Show the dashed outline of the selected rectangle or ellipse'),props.showShape,props.toggleShape],
    [Grid3X3,t('Grid lines'),t('Show grid lines on the pattern'),props.showGrid,props.toggleGrid],
  ] as const;
  return <footer className="view-bar">
    <div role="group" aria-label={t('Zoom controls')} className="view-group zoom-group">
      <button aria-label={t('Zoom out')} title={t('Zoom out')} onClick={()=>props.zoomBy(1/1.2)}><Minus size={15}/></button>
      <output aria-label={t('Zoom')} title={t('Zoom relative to the fitted canvas')}>{props.percent}%</output>
      <button aria-label={t('Zoom in')} title={t('Zoom in')} onClick={()=>props.zoomBy(1.2)}><Plus size={15}/></button>
      <button aria-label={t('Fit canvas')} title={t('Fit canvas')} onClick={props.fit}><Scan size={16}/><span>{t('Fit')}</span></button>
    </div>
    <div role="group" aria-label={t('Canvas overlays')} className="view-group overlays">
      {switches.map(([Icon,label,help,active,toggle])=>
        <button key={label} aria-label={label} title={label+' — '+help} aria-pressed={active} onClick={toggle}>
          <Icon size={15} aria-hidden/><span>{label}</span>
        </button>
      )}
    </div>
    <span className="view-status" title={props.status}>{props.status}</span>
    <span className="view-counts">{props.counts}</span>
  </footer>;
}
