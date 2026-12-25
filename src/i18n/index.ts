import { ru } from './ru';

export type Language='en'|'ru';
export type LanguageSetting=Language|'auto';
export type Message=keyof typeof ru;

export function resolveLanguage(setting:LanguageSetting,preferences:readonly string[]):Language {
  if(setting!=='auto')return setting;
  for(const tag of preferences){
    const base=tag.toLowerCase().split(/[-_]/)[0];
    if(base==='ru'||base==='en')return base;
  }
  return 'en';
}

const nouns={
  stitch:['stitches','стежок','стежка','стежков'],
  hole:['holes','отверстие','отверстия','отверстий'],
  color:['colors','цвет','цвета','цветов'],
  line:['lines','линия','линии','линий'],
};

function createLocale(language:Language){
  const rules=new Intl.PluralRules(language);
  const decimal=new Intl.NumberFormat(language,{useGrouping:false,maximumFractionDigits:3});
  const t=(key:Message,params:Record<string,string|number>={})=>
    (language==='ru'?ru[key]??key:key).replace(/\{(\w+)\}/g,(token,name)=>String(params[name]??token));
  function count(n:number,noun:keyof typeof nouns){
    const [plural,one,few,many]=nouns[noun];
    const form=rules.select(n);
    const word=language==='en'?(form==='one'?noun:plural):(form==='one'?one:form==='few'?few:many);
    return n+' '+word;
  }
  function errorMessage(message:string){
    if(Object.hasOwn(ru,message))return t(message as Message);
    const match=/^Invalid stitch at (.+)\.$/.exec(message);
    return match?t('Invalid stitch at {key}.',{key:match[1]}):message;
  }
  return {language,t,count,format:decimal.format,errorMessage};
}

export const locales={en:createLocale('en'),ru:createLocale('ru')};
