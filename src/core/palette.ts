import data from '../../colors.json';
import type { Brand, ThreadColor } from './model';

export const THREAD_COLORS: ThreadColor[] = data.colors as ThreadColor[];
export const DEFAULT_COLOR = 'DMC:310';
export const colorId = (color: Pick<ThreadColor,'brand'|'code'>) => `${color.brand}:${color.code}`;
export const colorMap = new Map(THREAD_COLORS.map(color => [colorId(color),color]));
export const getColor = (id: string): ThreadColor => colorMap.get(id) ?? { brand: 'DMC',code:'?',name:'Unknown',hex:'#737D8C' };
export function findColors(brand: Brand, query: string, displayName:(name:string)=>string=name=>name): ThreadColor[] {
  const normalize=(text:string)=>text.toLowerCase().replaceAll('ё','е');
  const needle=normalize(query.trim());
  return THREAD_COLORS.filter(color => color.brand===brand && (!needle || color.code.toLowerCase().includes(needle) || normalize(color.name).includes(needle) || normalize(displayName(color.name)).includes(needle)));
}
