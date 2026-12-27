import test from 'node:test';
import assert from 'node:assert/strict';
import {answersSchema,overviewSchema} from '../src/services/academicOverviewService.js';
const answers={goal:'Improve mathematics before exams',biggestObstacle:'I lose focus when revising',currentHabits:'I practice questions every weekend',availableTime:'90 minutes each weekday',preferredSupport:'Help me structure revision sessions'};
test('overview requires complete student clarifications',()=>{assert.equal(answersSchema.safeParse(answers).success,true);assert.equal(answersSchema.safeParse({goal:answers.goal}).success,false);});
test('overview requires all four actionable sections',()=>{const item={action:'Practice more past questions',reason:'To improve exam readiness',firstStep:'Start with ten questions',evidence:'Student reports weekend practice'};assert.equal(overviewSchema.safeParse({summary:'A structured overview of current academic habits',start:[item],stop:[item],reduce:[item],reinforce:[item]}).success,true);assert.equal(overviewSchema.safeParse({summary:'Missing all sections'}).success,false);});

test('single insights preserve the array contract and two follow-up steps',()=>{
 const item={action:"Recall formulas",reason:"Build recall",firstStep:"Write the units",evidence:"Student goal",practiceStep:"Solve a dilution problem",checkStep:"Check the final units"};
 const report={summary:"Two timed sessions before the test",start:item,stop:item,reduce:item,reinforce:item};
 const result=overviewSchema.parse(report);
 for(const key of ["start","stop","reduce","reinforce"]){
   assert.deepEqual(result[key][0].steps,[item.practiceStep,item.checkStep]);
 }
 assert.equal(overviewSchema.safeParse({...report,reduce:{...item,checkStep:""}}).success,false);
});

test("every overview question accepts an explicit unknown answer",()=>{
 const unknown=Object.fromEntries(Object.keys(answers).map(key=>[key,"I don't know"]));
 assert.deepEqual(answersSchema.parse({...unknown,sessions:[]}),{...unknown,sessions:[]});
});
