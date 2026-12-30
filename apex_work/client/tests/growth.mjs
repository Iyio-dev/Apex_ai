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
    const counts={active:1,joined:1,completed:2,logins:3};
    const days=Array.from({length:30},(_,i)=>({...counts,date:'2026-12-'+String(i+1).padStart(2,'0')}));
    for(const size of [1,7,30])for(const metric of Object.keys(counts)){
      const data={days,registered:5,ranges:{[size]:{current:counts,previous:counts}}};
      const html=renderToStaticMarkup(React.createElement(Growth,{data,size,metric}));
      assert.match(html,/Active students/);
      assert.match(html,/Student logins/);
      assert.doesNotMatch(html,/Show students|Most active|recommendation|NaN|undefined/i);
      assert.equal(html.match(/<svg/g)?.length??0,size===1?0:1);
      assert.match(html,size===1?/Today so far/:/per day/);
    }
  } finally {await server.close()}
});
