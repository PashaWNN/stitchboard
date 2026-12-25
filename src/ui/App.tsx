import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { makeTemplate, getHoles, isInsideShape, type TemplateGeometry } from '../core/geometry';
import { exportDxf } from '../core/dxf';
import { addPaletteColor, cellKey, colorUseCount, createProject, floodFill, removePaletteColor, replacePaletteColor, resizeProject, setPaletteSymbol, setStitch, trimToShape, type AppSettings, type Project, type StitchType, type Tool } from '../core/model';
import type { ImageReference } from '../core/reference';
import { getColor, DEFAULT_COLOR } from '../core/palette';
import { chartSvg } from '../core/chart';
import { clearRecovery, downloadBlob, openProject, readRecovery, readSettings, safeName, saveProject, writeRecovery, writeSettings } from '../platform/files';
import { readReferenceFile, rectifyReference } from '../platform/referenceImage';
import { EditorMenus } from './EditorMenus';
import { ToolPanel } from './ToolPanel';
import { CanvasWorkspace } from './PatternCanvas';
import { PalettePicker } from './PalettePicker';
import { ExportPreview } from './ExportPreview';
import { renderModes, type RenderMode } from './rendering';
import { AlignmentScreen } from './AlignmentScreen';
import { SymbolPicker } from './SymbolPicker';

import { LanguageContext, useAppLanguage, detectLanguage } from './Language';
import { locales } from '../i18n';
import { colorName } from '../i18n/colors';

import { SettingsDialog, type Dialog } from './SettingsDialog';

export default function App(){
  const [settings,setSettings]=useState<AppSettings>(readSettings);
  const locale=useAppLanguage(settings.language);
  const {t,format,language,count,errorMessage}=locale;
  const blankProject=()=>({...createProject(settings),title:t('Untitled pattern')});
  const [project,setProject]=useState<Project>(()=>readRecovery()??blankProject());
  const [dirty,setDirty]=useState(true);
  const [handle,setHandle]=useState<FileSystemFileHandle|null>(null);
  const [tool,setTool]=useState<Tool>('paint');
  const [stitchType,setStitchType]=useState<StitchType>('full');
  const [renderMode,setRenderMode]=useState<RenderMode>('cross');
  const [selectedColor,setSelectedColor]=useState(DEFAULT_COLOR);
  const [palettePicker,setPalettePicker]=useState<'add'|'replace'|null>(null);
  const [replaceTarget,setReplaceTarget]=useState<string|null>(null);
  const [symbolTarget,setSymbolTarget]=useState<string|null>(null);
  const [aligningImage,setAligningImage]=useState<Omit<ImageReference,'anchors'>|null>(null);
  const [referenceBitmap,setReferenceBitmap]=useState<HTMLCanvasElement|null>(null);
  const [referenceError,setReferenceError]=useState('');
  const imageInput=useRef<HTMLInputElement>(null);
  const [showGrid,setShowGrid]=useState(true),[showShape,setShowShape]=useState(true),[showHoles,setShowHoles]=useState(false);
  const [dialog,setDialog]=useState<Dialog|null>(null);
  const [toast,setToast]=useState('');
  const [exportGeometry,setExportGeometry]=useState<TemplateGeometry|null>(null);
  const [fitSignal,setFitSignal]=useState(0);
  const past=useRef<Project[]>([]),future=useRef<Project[]>([]);
  const shapeMove=useRef<{original:Project;moved:boolean}|null>(null);
  const holes=useMemo(()=>getHoles(project),[project]);
  const stitchCount=Object.keys(project.stitches).length;

  const notify=(message:string)=>{setToast(message);window.setTimeout(()=>setToast(''),3000);};
  const commit=useCallback((change:(current:Project)=>Project)=>{
    setProject(current=>{
      const next=change(current);if(next===current)return current;
      past.current.push(current);if(past.current.length>100)past.current.shift();future.current=[];
      setDirty(true);setExportGeometry(null);return next;
    });
  },[]);
  const undo=()=>{const previous=past.current.pop();if(previous){future.current.push(project);setProject(previous);setDirty(true);setExportGeometry(null);}};
  const redo=()=>{const next=future.current.pop();if(next){past.current.push(project);setProject(next);setDirty(true);setExportGeometry(null);}};

  useEffect(()=>{if(dirty){const timer=window.setTimeout(()=>writeRecovery(project),450);return()=>window.clearTimeout(timer);}},[project,dirty]);
  useEffect(()=>{document.title=`${project.title}${dirty?' •':''} — Stitchboard`;},[project.title,dirty]);
  useEffect(()=>{
    if(!project.reference){setReferenceBitmap(null);setReferenceError('');return;}
    const controller=new AbortController();setReferenceBitmap(null);setReferenceError('');
    void rectifyReference(project.reference,project.width,project.height,controller.signal)
      .then(bitmap=>{if(!controller.signal.aborted)setReferenceBitmap(bitmap);})
      .catch(error=>{if(!controller.signal.aborted)setReferenceError((error as Error).message);});
    return()=>controller.abort();
  },[project.reference,project.width,project.height]);

  const importImage=async(file:File|undefined)=>{
    if(!file)return;
    try{setAligningImage(await readReferenceFile(file));}
    catch(error){notify(errorMessage((error as Error).message));}
    if(imageInput.current)imageInput.current.value='';
  };
  const applyAlignment=(reference:ImageReference,width:number,height:number)=>{commit(current=>({...resizeProject(current,width,height),reference}));setAligningImage(null);setFitSignal(value=>value+1);};

  const save=async(as=false)=>{
    try{const next=await saveProject(project,handle,as,t('Stitchboard project'));if(next===undefined)return;if(next!==handle||!as)setHandle(next);setDirty(false);clearRecovery();notify(next?t('Project saved'):t('Project downloaded'));}
    catch(error){notify(errorMessage((error as Error).message));}
  };
  const open=async()=>{
    if(dirty&&stitchCount+project.lines.length>0&&!window.confirm(t('Open another project and discard unsaved changes?')))return;
    try{const result=await openProject(t('Stitchboard project'));if(!result)return;setProject(result.project);setSelectedColor(result.project.palette[0]??DEFAULT_COLOR);setHandle(result.handle);setDirty(false);setExportGeometry(null);past.current=[];future.current=[];clearRecovery();notify(t('Project opened'));setFitSignal(n=>n+1);}
    catch(error){notify(errorMessage((error as Error).message));}
  };
  const newProject=()=>{
    if(dirty&&stitchCount+project.lines.length>0&&!window.confirm(t('Create a new project and discard unsaved changes?')))return;
    setDialog('new');
  };

  useEffect(()=>{
    const onKey=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||event.target instanceof HTMLInputElement||event.target instanceof HTMLSelectElement||dialog)return;
      const mod=event.metaKey||event.ctrlKey;
      const key=/^[а-яё]$/i.test(event.key)&&event.code.startsWith('Key')?event.code.slice(3).toLowerCase():event.key.toLowerCase();
      if(!mod&&event.target instanceof Element&&event.target.closest('[role="menu"]'))return;
      if(mod&&key==='s'){event.preventDefault();void save(event.shiftKey);}
      else if(mod&&key==='o'){event.preventDefault();void open();}
      else if(mod&&key==='z'){event.preventDefault();event.shiftKey?redo():undo();}
      else if(!mod&&key==='p')setTool('paint');
      else if(!mod&&key==='e')setTool('erase');
      else if(!mod&&key==='f')setTool('fill');
      else if(!mod&&key==='i')setTool('pick');
      else if(!mod&&key==='l')setTool('line');
    };window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey);
  });

  const onCell=(x:number,y:number,activeTool:Tool)=>{
    const key=cellKey(x,y);
    if(activeTool==='pick'){const color=project.stitches[key]?.color;if(color){setSelectedColor(color);notify(t('Selected {color} from the chart',{color}));}return;}
    if(activeTool==='fill'){commit(p=>floodFill(p,x,y,{type:stitchType,color:selectedColor}));return;}
    if(activeTool==='erase'){commit(p=>setStitch(p,x,y,null));return;}
    if(activeTool==='paint'){commit(p=>setStitch(p,x,y,{type:stitchType,color:selectedColor}));}
  };
  const onLine=(x1:number,y1:number,x2:number,y2:number)=>{if(x1===x2&&y1===y2)return;commit(p=>({...p,lines:[...p.lines,{x1,y1,x2,y2,color:selectedColor}]}));};
  const onEraseLine=(index:number)=>commit(p=>({...p,lines:p.lines.filter((_,i)=>i!==index)}));
  const onMoveShape=(dxMm:number,dyMm:number,phase:'start'|'move'|'end')=>{
    if(phase==='start'){shapeMove.current={original:project,moved:false};return;}
    if(phase==='end'){
      if(shapeMove.current?.moved){past.current.push(shapeMove.current.original);if(past.current.length>100)past.current.shift();future.current=[];}
      shapeMove.current=null;return;
    }
    if(!shapeMove.current||(!dxMm&&!dyMm))return;
    shapeMove.current.moved=true;
    setProject(p=>({...p,shape:{...p.shape,x:p.shape.x+dxMm,y:p.shape.y+dyMm}}));
    setDirty(true);setExportGeometry(null);
  };
  const choosePaletteColor=(id:string)=>{
    if(palettePicker==='replace'&&replaceTarget){commit(p=>replacePaletteColor(p,replaceTarget,id));if(selectedColor===replaceTarget)setSelectedColor(id);}
    else{commit(p=>addPaletteColor(p,id));setSelectedColor(id);}
    setPalettePicker(null);setReplaceTarget(null);
  };

  const applySettings=(next:AppSettings)=>{
    setSettings(next);
    const saved=writeSettings(next);
    const newLocale=next.language==='auto'?locales[detectLanguage()]:locales[next.language];
    notify(newLocale.t(saved?'Settings saved':'Could not save app settings in this browser.'));
  };

  const updateShape=(patch:Partial<Project['shape']>)=>commit(p=>({...p,shape:{...p.shape,...patch}}));
  const openExport=()=>{
    try{setExportGeometry(makeTemplate(project));}
    catch(error){notify(errorMessage((error as Error).message));}
  };
  const downloadDxf=()=>{if(!exportGeometry)return;downloadBlob(new Blob([exportDxf(project,exportGeometry)],{type:'application/dxf'}),`${safeName(project.title)}-template.dxf`);notify(t('DXF downloaded'));};
  const exportPdf=async(print:boolean)=>{
    const viewer=print?window.open('','_blank'):null;
    try{
      const {makeChartPdf}=await import('../platform/pdf');
      const blob=await makeChartPdf(project,language);
      if(!viewer||viewer.closed){
        downloadBlob(blob,safeName(project.title)+'.pdf');
        return;
      }
      const url=URL.createObjectURL(blob);
      viewer.location.replace(url);
      window.setTimeout(()=>URL.revokeObjectURL(url),120_000);
    }catch(error){
      viewer?.close();
      notify(t('Could not export PDF.')+' '+errorMessage((error as Error).message));
    }
  };
  const exportChart=(kind:'svg'|'png')=>{
    const svg=chartSvg(project),name=safeName(project.title);
    if(kind==='svg')downloadBlob(new Blob([svg],{type:'image/svg+xml'}),`${name}.svg`);
    if(kind==='png'){
      const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d')?.drawImage(img,0,0);canvas.toBlob(blob=>{if(blob)downloadBlob(blob,`${name}.png`);});};img.src=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
    }
  };

  return <LanguageContext.Provider value={locale}><div className="app">
    <header className="topbar">
      <div className="brand"><span className="brand-mark">✳</span><span>Stitchboard</span></div><span className="divider"/>
      <EditorMenus newProject={newProject} open={open} save={save} exportDxf={openExport}
        exportChart={exportChart} exportPdf={exportPdf} undo={undo} redo={redo}
        importImage={()=>imageInput.current?.click()} properties={()=>setDialog('properties')} settings={()=>setDialog('settings')}/>
      <input ref={imageInput} className="hidden" type="file" accept="image/png,image/jpeg,image/webp" onChange={event=>void importImage(event.target.files?.[0])}/>
      <div className="doc-identity"><strong>{project.title}</strong><span>{dirty?t('Unsaved changes'):t('Saved')}</span></div>
    </header>
    <main className="workspace">
      <ToolPanel tool={tool} stitchType={stitchType} setStitchType={setStitchType}
        selectTool={id=>{if(id==='shape')setShowShape(true);setTool(id);}}
        project={project} updateShape={patch=>{updateShape(patch);setShowShape(true);}}
        trim={()=>commit(p=>trimToShape(p,(x,y)=>isInsideShape(p,x,y)))}>
        <section className="tool-palette">
          <div className="palette-title"><h2>{t('Document palette')}</h2><span className="count-pill">{project.palette.length}</span></div>
          <button className="wide-button accent-solid" aria-label={t('+ Add color from catalog')} onClick={()=>setPalettePicker('add')}>{t('+ Add color from catalog')}</button>
          <div className="document-palette">{project.palette.map(id=>{const color=getColor(id),used=colorUseCount(project,id);return <div key={id} className={`palette-entry ${selectedColor===id?'active':''}`}>
            <button className="palette-select" onClick={()=>setSelectedColor(id)} title={t('Paint with {id}',{id})+' · '+colorName(color.name,language)}><span className="swatch" style={{background:color.hex}}/><span><strong>{id}</strong><small>{colorName(color.name,language)} · {language==='ru'?'×'+used:used+' used'}</small></span></button>
            <button className="palette-symbol-button" onClick={()=>setSymbolTarget(id)} title={t('Change symbol for {id}',{id})} aria-label={t('Change symbol for {id}',{id})}>{project.paletteSymbols[id]}</button>
            <button className="palette-action" onClick={()=>{setReplaceTarget(id);setPalettePicker('replace');}} title={t('Replace {id} throughout pattern',{id})}>↔</button>
            <button className="palette-action" disabled={used>0||project.palette.length<=1} onClick={()=>{commit(p=>removePaletteColor(p,id));if(selectedColor===id)setSelectedColor(project.palette.find(value=>value!==id)??DEFAULT_COLOR);}} title={used>0?t('Color is used in the pattern'):project.palette.length<=1?t('Keep at least one palette color'):t('Remove unused color')}>✕</button>
          </div>})}</div>
          <div className="source-note">{t('Catalog swatches are screen approximations.')} <a href="https://flossgrid.app/dmc/" target="_blank" rel="noreferrer">DMC</a> · <a href="https://flossgrid.app/anchor/" target="_blank" rel="noreferrer">Anchor</a></div>
        </section>
      </ToolPanel>
      <section className="canvas-area"><div className="canvas-head"><div><strong>{project.reference?t('Redraw from image'):t('Pattern canvas')}</strong><span>{project.width} × {project.height} {t('crosses')} · {format(project.width*project.pitchMm)} × {format(project.height*project.pitchMm)} {t('mm')}</span></div><div className="canvas-head-actions"><span className="hint">{t('Scroll to pan · Pinch or Ctrl + scroll to zoom')}</span><label className="render-mode-control">{t('Render')} <select aria-label={t('Rendering mode')} value={renderMode} onChange={e=>setRenderMode(e.target.value as RenderMode)}>{renderModes.map(mode=><option key={mode.id} value={mode.id}>{t(mode.label)}</option>)}</select></label></div></div>
        <CanvasWorkspace bitmap={referenceBitmap} onRealign={()=>setAligningImage(project.reference!)} error={errorMessage(referenceError)}
          project={project} tool={tool} stitchType={stitchType} selectedColor={selectedColor} renderMode={renderMode} showGrid={showGrid} showShape={showShape} showHoles={showHoles} onCell={onCell} onLine={onLine} onEraseLine={onEraseLine} onMoveShape={onMoveShape} fitSignal={fitSignal}
          toggleHoles={()=>setShowHoles(v=>!v)} toggleShape={()=>setShowShape(v=>!v)} toggleGrid={()=>setShowGrid(v=>!v)}
          counts={`${count(stitchCount,'stitch')} · ${count(holes.length,'hole')}`}/>
      </section>
    </main>
    {dialog&&<SettingsDialog kind={dialog} settings={settings} project={dialog==='new'?blankProject():project}
      holes={holes.length} close={()=>setDialog(null)} applySettings={applySettings}
      applyDocument={values=>{
        if(dialog==='new'){
          const next={...blankProject(),...values};
          setProject(next);setSelectedColor(next.palette[0]);setHandle(null);
          setDirty(true);setExportGeometry(null);past.current=[];future.current=[];
        }else{
          commit(current=>({...resizeProject(current,values.width,values.height),...values}));
        }
        setFitSignal(n=>n+1);
      }}/> }
    {palettePicker&&<PalettePicker mode={palettePicker} onPick={choosePaletteColor} onClose={()=>{setPalettePicker(null);setReplaceTarget(null);}}/>}
    {symbolTarget&&<SymbolPicker color={symbolTarget} current={project.paletteSymbols[symbolTarget]} used={Object.values(project.paletteSymbols)} onPick={symbol=>{commit(current=>setPaletteSymbol(current,symbolTarget,symbol));setSymbolTarget(null);}} onClose={()=>setSymbolTarget(null)}/>}
    {aligningImage&&<AlignmentScreen key={aligningImage.dataUrl.slice(0,100)} image={aligningImage} existing={project.reference?.dataUrl===aligningImage.dataUrl?project.reference.anchors:undefined} chartWidth={project.width} chartHeight={project.height} onApply={applyAlignment} onClose={()=>setAligningImage(null)}/>}
    {exportGeometry&&<ExportPreview project={project} geometry={exportGeometry} onClose={()=>setExportGeometry(null)} onDownload={downloadDxf}/>}
    <div id="toast" className={toast?'show':''} role="status">{toast}</div>
  </div></LanguageContext.Provider>;
}
