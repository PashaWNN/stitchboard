import { useLanguage } from './Language';
import type { Project } from '../core/model';
import type { TemplateGeometry } from '../core/geometry';

interface Props { project: Project; geometry: TemplateGeometry; onClose: () => void; onDownload: () => void }


export function ExportPreview({project,geometry,onClose,onDownload}:Props) {
  const {t,format}=useLanguage();
  const bounds=geometry.outline.reduce((value,point)=>({minX:Math.min(value.minX,point.x),minY:Math.min(value.minY,point.y),maxX:Math.max(value.maxX,point.x),maxY:Math.max(value.maxY,point.y)}),{minX:Infinity,minY:Infinity,maxX:-Infinity,maxY:-Infinity});
  const {minX,minY,maxX,maxY}=bounds,pad=Math.max(3,project.pitchMm);
  const points=geometry.outline.map(point=>`${point.x},${point.y}`).join(' ');
  return <div className="export-preview" role="dialog" aria-modal="true" aria-label={t('Template export preview')}>
    <header><div><strong>{t('Template preview')}</strong><span>{t('Review cut geometry before saving the DXF')}</span></div><button onClick={onClose} aria-label={t('Close preview')}>✕</button></header>
    <div className="export-preview-body">
      <div className="export-stage"><svg viewBox={`${minX-pad} ${minY-pad} ${maxX-minX+2*pad} ${maxY-minY+2*pad}`} role="img" aria-label={t('Outer contour and cut holes')}>
        <polygon points={points} fill="#f5e8d7" stroke="#dc7147" strokeWidth="0.35" strokeLinejoin="round" strokeLinecap="round"/>
        {geometry.holes.map(hole=><circle key={`${hole.gx},${hole.gy}`} cx={hole.x} cy={hole.y} r={project.holeDiameterMm/2} fill="white" stroke="#315a88" strokeWidth="0.18"/>)}
      </svg></div>
      <aside className="export-details"><h2>{t('Cut summary')}</h2><dl><div><dt>{t('Unique holes')}</dt><dd>{geometry.holes.length}</dd></div><div><dt>{t('Hole spacing')}</dt><dd>{format(project.pitchMm)} {t('mm')}</dd></div><div><dt>{t('Hole diameter')}</dt><dd>{format(project.holeDiameterMm)} {t('mm')}</dd></div><div><dt>{t('Outline offset')}</dt><dd>{format(project.template.outlineOffsetMm)} {t('mm')}</dd></div><div><dt>{t('Corner radius')}</dt><dd>{format(project.template.cornerRadiusMm)} {t('mm')}</dd></div><div><dt>{t('Outer size')}</dt><dd>{format(maxX-minX)} × {format(maxY-minY)} {t('mm')}</dd></div></dl><p>{t('Orange shows the outer cut. Blue shows the holes.')}</p><button className="accent-solid" onClick={onDownload}>{t('Download DXF')}</button><button onClick={onClose}>{t('Back to editor')}</button></aside>
    </div>
  </div>;
}
