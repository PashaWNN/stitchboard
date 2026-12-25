import { useLanguage } from './Language';
import * as Menu from '@radix-ui/react-menubar';
import {
  ChevronDown, ChevronRight, DraftingCompass, FileCode, FileImage, FileOutput,
  FilePlus, FileSliders, FileText, FolderOpen, ImagePlus, Printer, Redo2,
  Save, SaveAll, Settings2, Undo2, type LucideIcon,
} from 'lucide-react';

interface Actions {
  newProject:()=>void;
  open:()=>void;
  save:(as?:boolean)=>void;
  exportDxf:()=>void;
  exportChart:(kind:'svg'|'png')=>void;
  exportPdf:(print:boolean)=>void;
  undo:()=>void;
  redo:()=>void;
  importImage:()=>void;
  properties:()=>void;
  settings:()=>void;
}

const mac=/Mac|iPhone|iPad/.test(navigator.platform);
const mod=mac?'⌘':'Ctrl+';
const shifted=mac?'⇧⌘':'Ctrl+Shift+';

function Command({icon:Icon,label,action,shortcut}:{
  icon:LucideIcon;label:string;action:()=>void;shortcut?:string;
}){
  return <Menu.Item className="command" onSelect={action}>
    <Icon size={16} aria-hidden/>{label}
    {shortcut&&<kbd>{shortcut}</kbd>}
  </Menu.Item>;
}

export function EditorMenus(actions:Actions){
  const {t}=useLanguage();
  return <Menu.Root className="editor-menus" aria-label={t('Editor commands')}>
    <Menu.Menu>
      <Menu.Trigger>{t('Project')} <ChevronDown size={13} aria-hidden/></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="command-list" align="start" sideOffset={6} collisionPadding={6}>
          <Command icon={FilePlus} label={t('New')} action={actions.newProject}/>
          <Command icon={FolderOpen} label={t('Open')} action={actions.open} shortcut={mod+'O'}/>
          <Menu.Separator className="command-rule"/>
          <Command icon={Save} label={t('Save')} action={()=>actions.save()} shortcut={mod+'S'}/>
          <Command icon={SaveAll} label={t('Save as…')} action={()=>actions.save(true)} shortcut={shifted+'S'}/>
          <Menu.Separator className="command-rule"/>
          <Menu.Sub>
            <Menu.SubTrigger className="command"><FileOutput size={16} aria-hidden/>{t('Export')}<ChevronRight size={14} aria-hidden/></Menu.SubTrigger>
            <Menu.Portal>
              <Menu.SubContent className="command-list" sideOffset={3} collisionPadding={6}>
                <Command icon={DraftingCompass} label={t('DXF template')} action={actions.exportDxf}/>
                <Command icon={FileCode} label={t('SVG chart')} action={()=>actions.exportChart('svg')}/>
                <Command icon={FileImage} label={t('PNG chart')} action={()=>actions.exportChart('png')}/>
                <Menu.Separator className="command-rule"/>
                <Command icon={FileText} label={t('Download PDF')} action={()=>actions.exportPdf(false)}/>
                <Command icon={Printer} label={t('Print / view PDF')} action={()=>actions.exportPdf(true)}/>
              </Menu.SubContent>
            </Menu.Portal>
          </Menu.Sub>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Menu>
    <Menu.Menu>
      <Menu.Trigger>{t('Edit')} <ChevronDown size={13} aria-hidden/></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="command-list" align="start" sideOffset={6} collisionPadding={6}>
          <Command icon={Undo2} label={t('Undo')} action={actions.undo} shortcut={mod+'Z'}/>
          <Command icon={Redo2} label={t('Redo')} action={actions.redo} shortcut={shifted+'Z'}/>
          <Menu.Separator className="command-rule"/>
          <Command icon={ImagePlus} label={t('Import image')} action={actions.importImage}/>
          <Menu.Separator className="command-rule"/>
          <Command icon={FileSliders} label={t('Document properties')} action={actions.properties}/>
          <Command icon={Settings2} label={t('App settings')} action={actions.settings}/>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Menu>
  </Menu.Root>;
}
