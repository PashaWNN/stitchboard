import { PDFDocument, PageSizes, StandardFonts, rgb, pushGraphicsState, popGraphicsState, rectangle, clip, endPath } from 'pdf-lib';
import { locales, type Language } from '../i18n';
import { colorName } from '../i18n/colors';
import { printChart, type PrintColor } from '../core/printChart';
import type { Project, StitchType } from '../core/model';

const [width,height]=PageSizes.A4;
const margin=38,right=width-margin;
const ink=rgb(.10,.16,.23),muted=rgb(.30,.38,.46),rule=rgb(.78,.82,.86),accent=rgb(.10,.35,.47);
const colorOf=(hex:string)=>rgb(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255);

// Use the editor's system fonts for custom marks and titles outside WinAnsi.
// Each distinct mark is embedded just once and reused on every page.
function rasterText(text:string, title=false){
  const canvas=document.createElement('canvas');
  canvas.height=128;
  canvas.width=title?2400:128;
  const ctx=canvas.getContext('2d')!;
  const font=title?'bold 98px system-ui, sans-serif':'92px "Apple Symbols", "Segoe UI Symbol", "Arial Unicode MS", "Zapf Dingbats", system-ui, sans-serif';
  ctx.font=font;
  if(title)canvas.width=Math.min(2400,Math.ceil(ctx.measureText(text).width)+10);
  ctx.font=font;
  ctx.fillStyle='#19293b';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  ctx.fillText(text,canvas.width/2,64,canvas.width-8);
  return canvas.toDataURL('image/png');
}

async function chartFonts(pdf:PDFDocument,language:Language){
  if(language==='en')return Promise.all([pdf.embedFont(StandardFonts.Helvetica),pdf.embedFont(StandardFonts.HelveticaBold)]);
  const [{default:fontkit},{default:regular},{default:bold}]=await Promise.all([
    import('@pdf-lib/fontkit'),
    import('dejavu-fonts-ttf/ttf/DejaVuSans.ttf?url'),
    import('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf?url'),
  ]);
  pdf.registerFontkit(fontkit);
  return Promise.all([regular,bold].map(async url=>{
    const response=await fetch(url);
    if(!response.ok)throw new Error('Не удалось загрузить шрифт для PDF.');
    return pdf.embedFont(await response.arrayBuffer(),{subset:true});
  }));
}

export async function makeChartPdf(project:Project,language:Language='en'):Promise<Blob>{
  const {t,count,format:number}=locales[language];
  const chart=printChart(project);
  const pdf=await PDFDocument.create();
  const title=project.title.trim()||t('Untitled pattern');
  pdf.setTitle(title);
  pdf.setCreator('Stitchboard');
  const [normal,bold]=await chartFonts(pdf,language);
  const supported=new Set(bold.getCharacterSet());
  const titleImage=[...title].some(char=>!supported.has(char.codePointAt(0)!))?await pdf.embedPng(rasterText(title,true)):null;
  const symbols=new Map(await Promise.all(chart.key.map(async c=>[c.id,await pdf.embedPng(rasterText(c.symbol))] as const)));
  const colors=new Map(chart.key.map(c=>[c.id,colorOf(c.hex)]));
  const tints=new Map(chart.key.map(c=>{
    const {red,green,blue}=colors.get(c.id)!;
    return [c.id,rgb(.76+.24*red,.76+.24*green,.76+.24*blue)];
  }));
  const rowHeight=26;
  const keySpace=62+rowHeight*chart.key.length;
  const combined=chart.tiles.length===1 && project.height*12+keySpace<=620;
  const keyPages=combined?0:Math.ceil(chart.key.length/22);
  const pageCount=keyPages+chart.tiles.length;
  let page=pdf.addPage(PageSizes.A4);

  function text(value:string,x:number,top:number,size=10,strong=false,color=ink,align:'left'|'right'|'center'='left',maxWidth=width){
    const font=strong?bold:normal;
    const length=font.widthOfTextAtSize(value,size);
    const scale=Math.min(1,maxWidth/(length||1));
    const offset=align==='left'?0:length*scale/(align==='right'?1:2);
    page.drawText(value,{x:x-offset,y:height-top,size:size*scale,font,color});
  }
  function line(x:number,y:number,x2:number,y2:number,thickness=.5,color=rule){
    page.drawLine({start:{x,y:height-y},end:{x:x2,y:height-y2},thickness,color});
  }
  function header(section:string){
    const index=pdf.getPageCount();
    text('STITCHBOARD',margin,37,9,true,accent);
    text(section,right,37,9,true,muted,'right');
    if(titleImage){
      page.drawImage(titleImage,{x:margin,y:height-69,width:Math.min(right-margin,titleImage.width*28/titleImage.height),height:28});
    }else text(title,margin,65,21,true,ink,'left',right-margin);
    const mm=number(project.width*project.pitchMm)+' × '+number(project.height*project.pitchMm)+' '+t('mm');
    text([project.width+' × '+project.height+' '+t('cells'),mm,t('{pitch} mm pitch',{pitch:number(project.pitchMm)}),
      count(chart.stitchCount,'stitch'),count(chart.lines.length,'line'),count(chart.key.length,'color')].join('   ·   '),margin,85,10,false,muted,'left',right-margin);
    line(margin,100,right,100,.9);
    line(margin,789,right,789);
    text(t('Diagonal marks indicate the direction of half crosses.'),margin,806,9,false,muted);
    text(t('Page {page} of {total}',{page:index,total:pageCount}),right,806,9,true,ink,'right');
  }
  function mark(id:string,x:number,y:number,size:number,type:StitchType='full'){
    const half=type!=='full';
    const side=half?size*.67:size;
    const offset=type==='halfDown'?.28:.05;
    page.drawImage(symbols.get(id)!,{x:x+(half?offset*size:0),y:height-y-side,width:side,height:side});
    if(half){
      const a=type==='halfDown'?.1:.9;
      line(x+size*a,y+size*.1,x+size*(1-a),y+size*.9,size*.065,ink);
    }
  }
  function key(rows:PrintColor[],top:number){
    text(t('Color key'),margin,top,14,true);
    if(!rows.length){text(t('No colors used'),margin,top+24,10,false,muted);return;}
    const labels=['Symbol','Color','Code','Name','Full','Half','Lines'] as const;
    const positions=[56,100,130,220,432,505,right];
    labels.forEach((label,i)=>text(t(label),positions[i],top+22,language==='ru'?8:9,true,muted,i<2?'center':i<4?'left':'right'));
    line(margin,top+30,right,top+30,.8);
    rows.forEach((c,i)=>{
      const y=top+30+i*rowHeight;
      mark(c.id,47,y+4,18);
      page.drawRectangle({x:89,y:height-y-20,width:22,height:14,color:colors.get(c.id),borderColor:muted,borderWidth:.4});
      text(c.brand+' '+c.code,130,y+17,10,true,ink,'left',84);
      text(colorName(c.name,language),220,y+17,10,false,ink,'left',183);
      [c.full,c.half,c.lines].forEach((n,j)=>text(String(n),positions[j+4],y+17,10,false,ink,'right'));
      line(margin,y+rowHeight,right,y+rowHeight);
    });
  }

  for(let i=0;i<keyPages;i++){
    if(i)page=pdf.addPage(PageSizes.A4);
    header(t('COLOR KEY'));
    key(chart.key.slice(i*22,i*22+22),134);
  }
  const first=chart.tiles[0];
  const cell=Math.min(22,480/first.width,(combined?620-keySpace:620)/first.height);
  for(const [i,tile] of chart.tiles.entries()){
    if(i||keyPages)page=pdf.addPage(PageSizes.A4);
    header(t('STITCH CHART'));
    const left=(width-tile.width*cell)/2,top=148;
    const end=left+tile.width*cell,bottom=top+tile.height*cell;
    text(t('Columns')+' '+(tile.x+1)+'–'+(tile.x+tile.width)+'   /   '+t('Rows')+' '+(tile.y+1)+'–'+(tile.y+tile.height),margin,119,10,true,accent);
    for(const s of tile.cells){
      const x=left+(s.x-tile.x)*cell,y=top+(s.y-tile.y)*cell;
      page.drawRectangle({x,y:height-y-cell,width:cell,height:cell,color:tints.get(s.color)});
      mark(s.color,x,y,cell,s.type);
    }
    for(let n=0;n<=tile.width;n++){
      const x=left+n*cell,major=(tile.x+n)%10===0;
      line(x,top,x,bottom,major?.85:.35,major?muted:rule);
      if(major)text(String(tile.x+n),x,top-6,8,true,muted,'center');
    }
    for(let n=0;n<=tile.height;n++){
      const y=top+n*cell,major=(tile.y+n)%10===0;
      line(left,y,end,y,major?.85:.35,major?muted:rule);
      if(major)text(String(tile.y+n),left-6,y+3,8,true,muted,'right');
    }
    page.pushOperators(pushGraphicsState(),rectangle(left-1,height-bottom-1,end-left+2,bottom-top+2),clip(),endPath());
    for(const l of chart.lines){
      const x1=left+(l.x1-tile.x)*cell,x2=left+(l.x2-tile.x)*cell;
      const y1=top+(l.y1-tile.y)*cell,y2=top+(l.y2-tile.y)*cell;
      if(Math.max(x1,x2)<left||Math.min(x1,x2)>end||Math.max(y1,y2)<top||Math.min(y1,y2)>bottom)continue;
      line(x1,y1,x2,y2,2.4,muted);
      line(x1,y1,x2,y2,1.65,colors.get(l.color));
    }
    page.pushOperators(popGraphicsState());
    if(combined)key(chart.key,bottom+30);
  }
  return new Blob([new Uint8Array(await pdf.save())],{type:'application/pdf'});
}
