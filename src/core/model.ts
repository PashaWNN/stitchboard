export type StitchType = 'full' | 'halfDown' | 'halfUp';
export type ShapeType = 'none' | 'rect' | 'ellipse';
export type LinkMode = 'linked' | 'manual';
export type Tool = 'paint' | 'erase' | 'fill' | 'pick' | 'line' | 'shape' | 'pan';
export type Brand = 'DMC' | 'Anchor';
import { defaultSymbol, nextSymbol } from './symbols';
import { createReferenceWarp, type ImageReference } from './reference';

export interface ThreadColor { brand: Brand; code: string; name: string; hex: string }
export interface Stitch { type: StitchType; color: string }
export interface ThinLine { x1: number; y1: number; x2: number; y2: number; color: string }
export interface FitShape { type: ShapeType; x: number; y: number; width: number; height: number }
export interface TemplateSettings {
  outlineOffsetMm: number;
  cornerRadiusMm: number;
  outlineOffsetMode: LinkMode;
  cornerRadiusMode: LinkMode;
}
export interface Project {
  schemaVersion: 1;
  title: string;
  width: number;
  height: number;
  pitchMm: number;
  holeDiameterMm: number;
  palette: string[];
  paletteSymbols: Record<string,string>;
  stitches: Record<string, Stitch>;
  lines: ThinLine[];
  shape: FitShape;
  template: TemplateSettings;
  reference?: ImageReference;
}
export interface AppSettings { language: import('../i18n').LanguageSetting; pitchMm: number; holeDiameterMm: number; template?: TemplateSettings }
export const FACTORY_SETTINGS: AppSettings = { language: 'auto', pitchMm: 3, holeDiameterMm: 1.8 };
export const cellKey = (x: number, y: number) => `${x},${y}`;
export const parseCellKey = (value: string): [number, number] => value.split(',').map(Number) as [number, number];
export const linkedContourValue = (holeDiameterMm: number) => 2 + holeDiameterMm;

export function resolveTemplate(diameter:number, defaults?:Partial<TemplateSettings>):TemplateSettings {
  const linked=linkedContourValue(diameter);
  const offset=defaults?.outlineOffsetMm;
  const radius=defaults?.cornerRadiusMm;
  const customOffset=defaults?.outlineOffsetMode==='manual' && typeof offset==='number' && Number.isFinite(offset) && offset>0;
  const customRadius=defaults?.cornerRadiusMode==='manual' && typeof radius==='number' && Number.isFinite(radius) && radius>=0;
  return {
    outlineOffsetMode:customOffset?'manual':'linked',
    cornerRadiusMode:customRadius?'manual':'linked',
    outlineOffsetMm:customOffset?offset:linked,
    cornerRadiusMm:customRadius?radius:linked,
  };
}

export function createProject(settings: Pick<AppSettings, 'pitchMm'|'holeDiameterMm'|'template'> = FACTORY_SETTINGS): Project {
  return {
    schemaVersion: 1, title: 'Untitled pattern', width: 40, height: 30,
    pitchMm: settings.pitchMm, holeDiameterMm: settings.holeDiameterMm,
    palette: ['DMC:310'], paletteSymbols: {'DMC:310':'□'}, stitches: {}, lines: [],
    shape: { type: 'none', x: 0, y: 0, width: 120, height: 90 },
    template: resolveTemplate(settings.holeDiameterMm,settings.template),
  };
}

export function updateHoleDiameter(project: Project, diameter: number): Project {
  return { ...project, holeDiameterMm: diameter, template:resolveTemplate(diameter,project.template) };
}

export function validateProject(input: unknown): Project {
  if (typeof input !== 'object' || input === null) throw new Error('Invalid project file.');
  const p = input as Partial<Project>;
  if (p.schemaVersion !== 1) throw new Error('Unsupported project file version.');
  if (typeof p.title !== 'string' || !Number.isInteger(p.width) || !Number.isInteger(p.height) ||
      !p.width || !p.height || p.width > 300 || p.height > 300 ||
      typeof p.pitchMm !== 'number' || p.pitchMm <= 0 ||
      typeof p.holeDiameterMm !== 'number' || p.holeDiameterMm <= 0 ||
      !p.stitches || typeof p.stitches !== 'object' || !Array.isArray(p.lines) || !p.shape || !p.template) {
    throw new Error('Project properties are invalid.');
  }
  for (const [key, stitch] of Object.entries(p.stitches)) {
    const [x, y] = parseCellKey(key);
    if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= p.width || y >= p.height ||
        !['full', 'halfDown', 'halfUp'].includes(stitch.type) || typeof stitch.color !== 'string') {
      throw new Error(`Invalid stitch at ${key}.`);
    }
  }
  // Files written by the first prototype predate the document palette.
  const used = new Set([...Object.values(p.stitches).map(s => s.color), ...p.lines.map(l => l.color)]);
  const palette = Array.isArray(p.palette) ? p.palette.filter((value): value is string => typeof value === 'string') : [];
  const uniquePalette = [...new Set([...palette, ...used])].slice(0, 256);
  const normalizedPalette=uniquePalette.length?uniquePalette:['DMC:310'];
  const providedSymbols=p.paletteSymbols&&typeof p.paletteSymbols==='object'?p.paletteSymbols:{};
  const paletteSymbols=Object.fromEntries(normalizedPalette.map((id,index)=>[id,typeof providedSymbols[id]==='string'&&providedSymbols[id].length<=4&&providedSymbols[id].length>0?providedSymbols[id]:defaultSymbol(index)]));
  if(p.reference!==undefined){
    const ref=p.reference;
    if(typeof ref!=='object'||ref===null||typeof ref.dataUrl!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(ref.dataUrl)||
      !Number.isInteger(ref.width)||!Number.isInteger(ref.height)||ref.width<1||ref.height<1||ref.width>4000||ref.height>4000||
      !Array.isArray(ref.anchors)||ref.anchors.length<4||ref.anchors.length>32)throw new Error('Reference image properties are invalid.');
    for(const anchor of ref.anchors)if(![anchor.gridX,anchor.gridY,anchor.imageX,anchor.imageY].every(Number.isFinite)||
      anchor.imageX<0||anchor.imageY<0||anchor.imageX>ref.width||anchor.imageY>ref.height)throw new Error('Reference alignment points are invalid.');
    createReferenceWarp(ref.anchors,p.width,p.height);
  }
  return { ...p, palette: normalizedPalette, paletteSymbols } as Project;
}

export function colorUseCount(p: Project, id: string): number {
  return Object.values(p.stitches).filter(stitch => stitch.color === id).length + p.lines.filter(line => line.color === id).length;
}

export function addPaletteColor(p: Project, id: string): Project {
  return p.palette.includes(id) ? p : { ...p, palette: [...p.palette, id],paletteSymbols:{...p.paletteSymbols,[id]:nextSymbol(Object.values(p.paletteSymbols))} };
}

export function setPaletteSymbol(p:Project,id:string,symbol:string):Project{
  if(!p.palette.includes(id)||!symbol.trim()||symbol.length>4)return p;
  return {...p,paletteSymbols:{...p.paletteSymbols,[id]:symbol.trim()}};
}

export function resizeProject(p:Project,width:number,height:number):Project{
  const stitches=Object.fromEntries(Object.entries(p.stitches).filter(([key])=>{const [x,y]=parseCellKey(key);return x<width&&y<height;}));
  const lines=p.lines.filter(line=>[line.x1,line.x2].every(x=>x>=0&&x<=width)&&[line.y1,line.y2].every(y=>y>=0&&y<=height));
  let reference=p.reference;
  if(reference&&(width!==p.width||height!==p.height)){
    const used=new Set<string>();
    const anchors=reference.anchors.map(anchor=>({...anchor,gridX:Math.round(anchor.gridX*width/p.width),gridY:Math.round(anchor.gridY*height/p.height)}))
      .filter(anchor=>{const key=cellKey(anchor.gridX,anchor.gridY);if(used.has(key))return false;used.add(key);return true;});
    try{createReferenceWarp(anchors,width,height);reference={...reference,anchors};}
    catch{
      const corners:[[number,number],[number,number],[number,number],[number,number]]=[[0,0],[width,0],[width,height],[0,height]];
      reference={...reference,anchors:reference.anchors.slice(0,4).map((anchor,index)=>({...anchor,gridX:corners[index][0],gridY:corners[index][1]}))};
    }
  }
  return {...p,width,height,stitches,lines,reference};
}

export function replacePaletteColor(p: Project, before: string, after: string): Project {
  const palette = [...p.palette];
  const index = palette.indexOf(before);
  if (index < 0) return p;
  palette[index] = after;
  const stitches = Object.fromEntries(Object.entries(p.stitches).map(([key,stitch]) => [key,stitch.color===before?{...stitch,color:after}:stitch]));
  const lines = p.lines.map(line => line.color===before?{...line,color:after}:line);
  const paletteSymbols={...p.paletteSymbols};
  if(before!==after){if(!paletteSymbols[after])paletteSymbols[after]=paletteSymbols[before]??defaultSymbol(index);delete paletteSymbols[before];}
  return { ...p, palette: [...new Set(palette)],paletteSymbols, stitches, lines };
}

export function removePaletteColor(p: Project, id: string): Project {
  if (colorUseCount(p,id)>0 || p.palette.length <= 1) return p;
  const paletteSymbols={...p.paletteSymbols};delete paletteSymbols[id];
  return { ...p, palette: p.palette.filter(color => color!==id),paletteSymbols };
}

export function setStitch(p: Project, x: number, y: number, stitch: Stitch | null): Project {
  const stitches = { ...p.stitches };
  if (stitch) stitches[cellKey(x, y)] = stitch;
  else delete stitches[cellKey(x, y)];
  return { ...p, stitches };
}

export function floodFill(p: Project, x: number, y: number, stitch: Stitch | null): Project {
  const original = p.stitches[cellKey(x, y)];
  const same = (a?: Stitch) => a?.type === original?.type && a?.color === original?.color;
  if (same(stitch ?? undefined)) return p;
  const cells = { ...p.stitches }, seen = new Set<string>(), stack: [number, number][] = [[x, y]];
  while (stack.length) {
    const [cx, cy] = stack.pop()!;
    if (cx < 0 || cy < 0 || cx >= p.width || cy >= p.height) continue;
    const key = cellKey(cx, cy);
    if (seen.has(key) || !same(cells[key])) continue;
    seen.add(key);
    if (stitch) cells[key] = stitch; else delete cells[key];
    stack.push([cx - 1, cy], [cx + 1, cy], [cx, cy - 1], [cx, cy + 1]);
  }
  return { ...p, stitches: cells };
}

export function trimToShape(p: Project, inside: (x: number, y: number) => boolean): Project {
  const stitches = Object.fromEntries(Object.entries(p.stitches).filter(([key]) => {
    const [x, y] = parseCellKey(key); return inside(x, y);
  }));
  return { ...p, stitches };
}
