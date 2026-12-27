import {useState} from 'react';

export function useAnswerDraft(key) {
  const [draft,setDraft]=useState(null);
  let answers={};
  if(key && draft?.key===key) answers=draft.answers;
  else if(key) {
    try {
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.expires>Date.now()) answers=saved.answers||{};
    } catch {}
  }
  function save(update) {
    const next=update(answers);
    let failed=false;
    try {
      if(key) localStorage.setItem(key,JSON.stringify({answers:next,expires:Date.now()+86400000*7}));
    } catch {failed=true;}
    setDraft({key,answers:next,failed});
  }
  function clear() {
    try {if(key)localStorage.removeItem(key);} catch {}
  }
  return [answers,save,clear,draft?.key===key&&draft.failed];
}
