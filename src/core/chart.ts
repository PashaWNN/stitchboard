import { isInsideShape } from './geometry';
import { getColor } from './palette';
import type { Project } from './model';

export function chartSvg(project:Project):string {
  const cell=14,width=project.width*cell,height=project.height*cell;
  const parts=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}"><rect width="100%" height="100%" fill="white"/>`];
  for(const [key,stitch] of Object.entries(project.stitches)){
    const [x,y]=key.split(',').map(Number);if(!isInsideShape(project,x,y))continue;
    const px=x*cell,py=y*cell,color=getColor(stitch.color).hex;
    parts.push(`<rect x="${px}" y="${py}" width="${cell}" height="${cell}" fill="${color}"/>`);
    const slash=stitch.type==='full'||stitch.type==='halfDown',back=stitch.type==='full'||stitch.type==='halfUp';
    if(slash)parts.push(`<path d="M${px+3} ${py+3} L${px+11} ${py+11}" stroke="#263241" stroke-width="1.3"/>`);
    if(back)parts.push(`<path d="M${px+11} ${py+3} L${px+3} ${py+11}" stroke="#263241" stroke-width="1.3"/>`);
  }
  for(const line of project.lines)parts.push(`<path d="M${line.x1*cell} ${line.y1*cell} L${line.x2*cell} ${line.y2*cell}" stroke="${getColor(line.color).hex}" stroke-width="2"/>`);
  for(let x=0;x<=project.width;x++)parts.push(`<path d="M${x*cell} 0 V${height}" stroke="${x%10===0?'#7a8795':'#d9e0e8'}" stroke-width="${x%10===0?1:.5}"/>`);
  for(let y=0;y<=project.height;y++)parts.push(`<path d="M0 ${y*cell} H${width}" stroke="${y%10===0?'#7a8795':'#d9e0e8'}" stroke-width="${y%10===0?1:.5}"/>`);
  return parts.join('')+'</svg>';
}
