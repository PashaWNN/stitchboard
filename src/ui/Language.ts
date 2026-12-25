import { createContext, useContext, useEffect, useState } from 'react';
import { locales, resolveLanguage, type LanguageSetting } from '../i18n';

export const LanguageContext=createContext(locales.en);
export const useLanguage=()=>useContext(LanguageContext);

export const detectLanguage=()=>resolveLanguage('auto',navigator.languages?.length?navigator.languages:[navigator.language]);

export function useAppLanguage(preference:LanguageSetting){
  const [browserLanguage,setBrowserLanguage]=useState(detectLanguage);
  useEffect(()=>{
    const update=()=>setBrowserLanguage(detectLanguage());
    window.addEventListener('languagechange',update);
    return ()=>window.removeEventListener('languagechange',update);
  },[]);
  const language=preference==='auto'?browserLanguage:preference;
  useEffect(()=>{document.documentElement.lang=language;},[language]);
  return locales[language];
}
