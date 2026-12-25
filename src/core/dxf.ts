import type { Project } from './model';
import type { TemplateGeometry } from './geometry';

export function exportDxf(project: Project, geometry: TemplateGeometry): string {
  const maxY=geometry.outline.reduce((maximum,point)=>Math.max(maximum,point.y),-Infinity);
  const format=(value:number)=>(Math.abs(value)<.0005?0:value).toFixed(3);
  const lines=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES'];
  lines.push('0','LWPOLYLINE','8','CUT_OUTLINE','90',String(geometry.outline.length),'70','1');
  for(const point of geometry.outline)lines.push('10',format(point.x),'20',format(maxY-point.y));
  for(const hole of geometry.holes)lines.push('0','CIRCLE','8','CUT_HOLES','10',format(hole.x),'20',format(maxY-hole.y),'40',format(project.holeDiameterMm/2));
  lines.push('0','ENDSEC','0','EOF');
  return lines.join('\n')+'\n';
}
