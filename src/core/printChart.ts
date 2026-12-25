import { visibleLines, visibleStitches } from './geometry';
import { parseCellKey, type Project, type StitchType } from './model';
import { getColor } from './palette';
import { defaultSymbol } from './symbols';

export function printChart(project:Project) {
  const stitches=visibleStitches(project);
  const lines=visibleLines(project);
  const colors=new Map([...new Set([...project.palette,...stitches.map(([,s])=>s.color),...lines.map(l=>l.color)])]
    .map((id,index)=>[id,{
      ...getColor(id),id,symbol:project.paletteSymbols[id]??defaultSymbol(index),
      full:0,half:0,lines:0,
    }]));
  const columns=Math.ceil(project.width/40),rows=Math.ceil(project.height/50);
  // Keep the last sheet of a large chart from being only one or two cells wide.
  const across=Math.ceil(project.width/columns),down=Math.ceil(project.height/rows);
  const tiles=Array.from({length:rows*columns},(_,index)=>{
    const x=index%columns*across,y=Math.floor(index/columns)*down;
    return {x,y,width:Math.min(across,project.width-x),height:Math.min(down,project.height-y),
      cells:[] as {x:number;y:number;color:string;type:StitchType}[]};
  });
  for(const [key,stitch] of stitches){
    const [x,y]=parseCellKey(key);
    const color=colors.get(stitch.color)!;
    if(stitch.type==='full')color.full++;
    else color.half++;
    tiles[Math.floor(y/down)*columns+Math.floor(x/across)].cells.push({x,y,...stitch});
  }
  for(const line of lines)colors.get(line.color)!.lines++;
  const key=[...colors.values()].filter(c=>c.full+c.half+c.lines>0);
  return {key,tiles,lines,stitchCount:stitches.length};
}
export type PrintChart=ReturnType<typeof printChart>;
export type PrintColor=PrintChart['key'][number];
