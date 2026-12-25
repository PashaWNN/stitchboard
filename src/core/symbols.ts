export const SYMBOL_CHOICES=['□','●','▲','◆','+','×','○','△','◇','▣','≡','✱','■','◉','▼','◈','✚','✕','◐','▽','⬡','▰','⊙','✦','◀','▶','♠','♣','♥','★','☀','☾'];
export const defaultSymbol=(index:number)=>SYMBOL_CHOICES[index]??String(index+1);
export function nextSymbol(used:Iterable<string>):string{
  const taken=new Set(used);
  return SYMBOL_CHOICES.find(symbol=>!taken.has(symbol))??String(taken.size+1);
}
