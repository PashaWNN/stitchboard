import { useState, type FormEvent } from 'react';
import { linkedContourValue, resolveTemplate, type AppSettings, type Project } from '../core/model';
import { useLanguage } from './Language';

export type Dialog = 'new' | 'properties' | 'settings';
type DocumentValues = Pick<Project,'title'|'width'|'height'|'pitchMm'|'holeDiameterMm'|'template'>;

interface Props {
  kind:Dialog;
  settings:AppSettings;
  project:Project;
  holes:number;
  close:()=>void;
  applySettings:(next:AppSettings)=>void;
  applyDocument:(next:DocumentValues)=>void;
}

export function SettingsDialog({kind,settings,project,holes,close,applySettings,applyDocument}:Props){
  const {t}=useLanguage();
  const app=kind==='settings';
  const base=app?settings:project;
  const [diameter,setDiameter]=useState(String(base.holeDiameterMm));
  const [template,setTemplate]=useState(()=>resolveTemplate(base.holeDiameterMm,base.template));
  const title=app?t('App settings'):kind==='new'?t('New pattern'):t('Document properties');

  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const language=data.get('language');
    const holeDiameterMm=Number(diameter);
    const physical={
      pitchMm:kind==='new'?project.pitchMm:Number(data.get('pitch')),
      holeDiameterMm,
      template:resolveTemplate(holeDiameterMm,{
        ...template,
        outlineOffsetMm:Number(data.get('outlineOffset')??template.outlineOffsetMm),
        cornerRadiusMm:Number(data.get('cornerRadius')??template.cornerRadiusMm),
      }),
    };
    if(app){
      applySettings({...physical,language:language==='ru'||language==='en'?language:'auto'});
    }else{
      applyDocument({...physical,title:String(data.get('title')||t('Untitled pattern')),
        width:Number(data.get('width')),height:Number(data.get('height'))});
    }
    close();
  }

  return <div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}>
    <form className="modal-card" role="dialog" aria-modal="true" aria-label={title} onSubmit={submit}
      onKeyDown={e=>{if(e.key==='Escape')close();}}>
      <div className="modal-head"><h2>{title}</h2>
        <button type="button" className="icon-button" aria-label={t('Close')} onClick={close}>✕</button>
      </div>
      {app?<label>{t('Language')}
        <select name="language" defaultValue={settings.language} autoFocus>
          <option value="auto">{t('Use browser language')}</option>
          <option value="en" lang="en">English</option>
          <option value="ru" lang="ru">Русский</option>
        </select>
      </label>:<>
        <label>{t('Title')}<input name="title" defaultValue={project.title} autoFocus/></label>
        <div className="two-cols">
          <label>{t('Width (crosses)')}<input name="width" type="number" min="1" max="300" required defaultValue={project.width}/></label>
          <label>{t('Height (crosses)')}<input name="height" type="number" min="1" max="300" required defaultValue={project.height}/></label>
        </div>
      </>}
      {kind!=='new'&&<>
        <h3 className="template-title">{t('Template geometry')}</h3>
        <label>{t('Distance between hole centers (mm)')}
          <input name="pitch" type="number" min="0.1" step="any" required defaultValue={base.pitchMm}/>
        </label>
        <label>{t('Hole diameter (mm)')}
          <input type="number" min="0.1" step="any" required value={diameter} onChange={e=>setDiameter(e.target.value)}/>
        </label>
        {(['outlineOffset','cornerRadius'] as const).map(field=>{
          const mode=`${field}Mode` as const;
          const linked=template[mode]==='linked';
          const label=field==='outlineOffset'?t('Outline offset (mm)'):t('Corner radius (mm)');
          const automatic=Number(linkedContourValue(Number(diameter)).toFixed(8));
          return <div className="contour-row" key={field}>
            <label>{label}
              <input key={linked?'auto':'custom'} name={field} type="number" min={field==='outlineOffset'?'0.1':'0'}
                required step="any" disabled={linked} {...(linked?{value:automatic}:{defaultValue:template[`${field}Mm`]})}/>
            </label>
            <label className="link-check">
              <input type="checkbox" checked={linked} aria-label={label+' · '+t('Link to 2 mm + hole diameter')}
                onChange={e=>setTemplate({...template,[mode]:e.target.checked?'linked':'manual',[`${field}Mm`]:automatic})}/>
              {t('Link to 2 mm + hole diameter')}
            </label>
          </div>;
        })}
        {!app&&<div className="metric"><span>{t('Unique holes')}</span><strong>{holes}</strong></div>}
        <p>{app?t('These dimensions and contour settings apply to new documents.'):t('Physical values are used directly in the DXF template.')}</p>
      </>}
      <div className="modal-actions">
        <button type="button" onClick={close}>{t('Cancel')}</button>
        <button className="primary" type="submit">{t('Apply')}</button>
      </div>
    </form>
  </div>;
}
