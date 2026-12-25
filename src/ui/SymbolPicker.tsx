import { useLanguage } from './Language';
import { useState } from 'react';
import { SYMBOL_CHOICES } from '../core/symbols';

interface Props { color:string; current:string; used:string[]; onPick:(symbol:string)=>void; onClose:()=>void }
export function SymbolPicker({color,current,used,onPick,onClose}:Props){
  const {t}=useLanguage();
  const [custom,setCustom]=useState(current);
  const taken=new Set(used.filter(symbol=>symbol!==current));
  const valid=custom.trim().length>0&&custom.trim().length<=4&&!taken.has(custom.trim());
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}><section className="symbol-picker modal-card" role="dialog" aria-modal="true" aria-label={t('Change symbol for {id}',{id:color})}>
    <div className="modal-head"><div><h2>{t('Symbol for {id}',{id:color})}</h2><p>{t('Choose a distinct mark for this palette color.')}</p></div><button className="icon-button" onClick={onClose} aria-label={t('Close symbol picker')}>✕</button></div>
    <div className="symbol-choices">{SYMBOL_CHOICES.map(symbol=><button key={symbol} className={symbol===current?'selected':''} disabled={taken.has(symbol)} onClick={()=>onPick(symbol)} aria-label={t('Use symbol {symbol}',{symbol})}>{symbol}</button>)}</div>
    <label>{t('Custom symbol')}<input value={custom} maxLength={4} onChange={event=>setCustom(event.target.value)} aria-label={t('Custom symbol')}/></label>
    <p>{t('Use one short character or mark. Symbols already assigned to another palette color are unavailable.')}</p>
    <div className="modal-actions"><button onClick={onClose}>{t('Cancel')}</button><button className="primary" disabled={!valid} onClick={()=>onPick(custom.trim())}>{t('Apply symbol')}</button></div>
  </section></div>;
}
