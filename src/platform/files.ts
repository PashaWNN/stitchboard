import { resolveTemplate, validateProject, type AppSettings, type Project, FACTORY_SETTINGS } from '../core/model';

type PickerWindow = Window & {
  showOpenFilePicker?: (options?: object) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (options?: object) => Promise<FileSystemFileHandle>;
};
const pickerWindow = window as PickerWindow;
const projectType = (description:string) => [{ description, accept: { 'application/json': ['.stitchproj'] } }];

export function readSettings(): AppSettings {
  try {
    const value=JSON.parse(localStorage.getItem('stitchboard.settings')||'null') as Partial<AppSettings> | null;
    if(value && Number.isFinite(value.pitchMm) && Number.isFinite(value.holeDiameterMm) && value.pitchMm!>0 && value.holeDiameterMm!>0)
      return { language:value.language==='en'||value.language==='ru'?value.language:'auto',pitchMm:value.pitchMm!,holeDiameterMm:value.holeDiameterMm!,template:resolveTemplate(value.holeDiameterMm!,value.template) };
  } catch { /* Browser storage may be unavailable. */ }
  return FACTORY_SETTINGS;
}
export function writeSettings(settings: AppSettings): boolean {
  try {localStorage.setItem('stitchboard.settings',JSON.stringify(settings));return true;} catch {return false;}
}
export function writeRecovery(project: Project): void {
  try {localStorage.setItem('stitchboard.recovery',JSON.stringify(project));} catch { /* Explicit saves remain available. */ }
}
export function readRecovery(): Project | null {
  try {const text=localStorage.getItem('stitchboard.recovery');return text?validateProject(JSON.parse(text)):null;} catch {return null;}
}
export function clearRecovery(): void {try {localStorage.removeItem('stitchboard.recovery');} catch { /* no-op */ }}

export async function openProject(description:string): Promise<{project: Project;handle: FileSystemFileHandle|null}|null> {
  let file: File,handle:FileSystemFileHandle|null=null;
  if(pickerWindow.showOpenFilePicker){
    try {[handle]=await pickerWindow.showOpenFilePicker({types:projectType(description),multiple:false});file=await handle.getFile();}
    catch(error){if((error as Error).name==='AbortError')return null;throw error;}
  }else{
    file=await new Promise<File>((resolve,reject)=>{
      const input=document.createElement('input');input.type='file';input.accept='.stitchproj,application/json';
      input.onchange=()=>input.files?.[0]?resolve(input.files[0]):reject(new Error('No file selected.'));
      input.click();
    });
  }
  if(file.size>20_000_000)throw new Error('Project file is too large.');
  const contents=await file.text();
  let parsed:unknown;
  try {parsed=JSON.parse(contents);} catch {throw new Error('Invalid project file.');}
  return {project:validateProject(parsed),handle};
}

export async function saveProject(project: Project, previous: FileSystemFileHandle|null, saveAs=false,description='Stitchboard project'): Promise<FileSystemFileHandle|null|undefined> {
  const text=JSON.stringify(project,null,2);
  let handle=saveAs?null:previous;
  if(pickerWindow.showSaveFilePicker){
    if(!handle){
      try{handle=await pickerWindow.showSaveFilePicker({suggestedName:`${safeName(project.title)}.stitchproj`,types:projectType(description)});}
      catch(error){if((error as Error).name==='AbortError')return undefined;throw error;}
    }
    const stream=await handle.createWritable();await stream.write(text);await stream.close();
    return handle;
  }
  downloadBlob(new Blob([text],{type:'application/json'}),`${safeName(project.title)}.stitchproj`);
  return null;
}

export function safeName(name:string):string{return name.replace(/[^\p{L}\p{M}\p{N} _.-]/gu,'_').trim().replace(/\s+/g,'-')||'pattern';}
export function downloadBlob(blob:Blob,name:string):void{
  const url=URL.createObjectURL(blob),anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),30_000);
}
