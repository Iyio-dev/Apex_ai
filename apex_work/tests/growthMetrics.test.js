import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateGrowth,lagosDay} from '../src/services/learningData/growthMetrics.js';
test('Lagos midnight',()=>assert.equal(lagosDay('2026-12-28T23:00:00Z'),'2026-12-29'));
test('empty population has unknown rates',()=>{
 const r=calculateGrowth([],[],[],new Date('2026-12-29T12:00:00Z'));
 assert.equal(r.registered,0);assert.equal(r.retention[0].rate,null);
});
test('distinct completed attempts, days and students',()=>{
 const users=[{_id:'a',createdAt:'2026-12-20'},{_id:'b',createdAt:'2026-12-20'}];
 const a=(id,date,user='a')=>({_id:id,user,kind:'daily',submittedAt:date});
 const r=calculateGrowth(users,[{user:'a'}],[a('1','2026-12-28'),a('1','2026-12-28'),a('2','2026-12-29'),a('3','2026-12-29'),a('4','2026-12-29','deleted')],new Date('2026-12-29T12:00:00Z'));
 assert.equal(r.weeklyMeaningfulLearners,1);assert.equal(r.active.weekly,1);assert.equal(r.registered,2);assert.equal(r.retention[1].eligible,2);
});
