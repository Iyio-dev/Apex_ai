import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';
import {fileURLToPath} from 'node:url';

test('growth shows one chart and aggregate cards for every range',async()=>{
  const server=await createServer({root:fileURLToPath(new URL('../',import.meta.url)),
    optimizeDeps:{noDiscovery:true},server:{middlewareMode:true},appType:'custom'});
  try {
    const {Growth}=await server.ssrLoadModule('/src/features/admin/Trends.jsx');
    const counts={loads:8,active:1,joined:1,completed:2,logins:3};
    const days=Array.from({length:30},(_,i)=>({...counts,date:'2026-12-'+String(i+1).padStart(2,'0')}));
    for(const size of [1,7,30])for(const metric of Object.keys(counts)){
      const data={days,registered:5,ranges:{[size]:{current:counts,previous:counts}}};
      const html=renderToStaticMarkup(React.createElement(Growth,{data,size,metric}));
      assert.match(html,/Page opens<\/span><b>8<\/b>/);
      assert.match(html,/Students who submitted<\/span><b>1<\/b>/);
      if(metric==='loads')assert.match(html,/guests and signed-in students/);
      assert.match(html,/Student logins/);
      assert.doesNotMatch(html,/Show students|Most active|recommendation|NaN|undefined/i);
      assert.equal(html.match(/<svg/g)?.length??0,size===1?0:1);
      assert.match(html,size===1?/Today so far/:/per day/);
    }
    const data={registered:1,days:[{date:'2026-12-29',loads:null},{date:'2026-12-30',loads:4,partial:true}],
      ranges:{7:{current:{...counts,loads:null},previous:counts}}};
    const partial=renderToStaticMarkup(React.createElement(Growth,{data,size:7,metric:'loads'}));
    assert.match(partial,/Page opens<\/span><b>4<\/b><small>Partial count/);
    assert.match(partial,/Available from 30 Dec/);
  } finally {await server.close()}
});
