import { colorName } from '../i18n/colors';
import { useLanguage } from './Language';
import { useMemo, useState } from 'react';
import { colorId, findColors } from '../core/palette';
import type { Brand } from '../core/model';

interface Props { mode: 'add'|'replace'; onPick: (id:string)=>void; onClose: ()=>void }

export function PalettePicker({mode,onPick,onClose}:Props){
  const {t,language}=useLanguage();
  const [brand,setBrand]=useState<Brand>('DMC'),[search,setSearch]=useState('');
  const colors=useMemo(()=>findColors(brand,search,name=>colorName(name,language)),[brand,search,language]);
  return <div className="modal-backdrop" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}>
    <section className="palette-picker" role="dialog" aria-modal="true" aria-label={mode==='add'?t('Add color'):t('Replace color')}>
      <div className="modal-head"><div><h2>{mode==='add'?t('Add color to palette'):t('Replace palette color')}</h2><p>{t('Choose a thread from the catalog')}</p></div><button className="icon-button" onClick={onClose} aria-label={t('Close color picker')}>✕</button></div>
      <div className="search-row"><input autoFocus value={search} onChange={event=>setSearch(event.target.value)} placeholder={t('Search number or name')} aria-label={t('Search thread colors')}/><select value={brand} onChange={event=>setBrand(event.target.value as Brand)} aria-label={t('Thread brand')}><option>DMC</option><option>Anchor</option></select></div>
      <div className="picker-results">{colors.map(color=><button key={colorId(color)} className="color-row" onClick={()=>onPick(colorId(color))}><span className="swatch" style={{background:color.hex}}/><span><strong>{color.brand} {color.code}</strong>{colorName(color.name,language)}</span></button>)}</div>
      <p className="source-note">{t('Catalog swatches approximate thread colors on screen.')}</p>
    </section>
  </div>;
}
