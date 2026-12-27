import test from "node:test";
import assert from "node:assert/strict";
import {reviewPhysics} from "../src/services/learningData/physicsReview.js";
const context={subject:"Physics",title:"Projectile motion",question:"Why is there still acceleration at the top of a projectile’s path?"};
const answer={explanation:"At the top the vertical velocity is zero, but gravity still pulls downward even though its speed is momentarily zero.",check:"What is g?"};
test("peak speed depends on horizontal motion",()=>{
  for(const explanation of [answer.explanation,"At the peak acceleration is zero.","The ball comes to rest."]){
    const result=reviewPhysics(context,{...answer,explanation});
    assert.match(result.explanation,/horizontal velocity stays constant/);
    assert.match(result.explanation,/straight up/);
    assert.match(result.explanation,/downward/);
  }
});
test("preserve correct components and unrelated topics",()=>{
  const correct={...answer,explanation:"Vertical velocity is zero there. Gravity still acts."};
  assert.equal(reviewPhysics(context,correct),correct);
  assert.equal(reviewPhysics({...context,subject:"English"},answer),answer);
  assert.equal(reviewPhysics({subject:"Physics",question:"When does a car stop?"},answer),answer);
});
test("keep a worked vertical launch answer",()=>{
  const vertical={...answer,explanation:"Speed is zero at the top. The maximum height is 5.1 m."};
  assert.equal(reviewPhysics({...context,question:"What if I throw it straight up?"},vertical),vertical);
});
test("answer the numerical follow-up with the supplied horizontal component",()=>{
  for(const vx of [6,-8.5,0]){
    const question="What are the speed and acceleration there if the initial horizontal velocity is "+vx+" m/s? Show equations.";
    const result=reviewPhysics({...context,question,history:[context]},answer);
    assert.ok(result.explanation.includes("= "+Math.abs(vx)+"\\,\\mathrm{m/s}"));
    assert.match(result.explanation,/9.8.*downward/);
  }
  const correct={...answer,explanation:"The vertical component of velocity is zero. Speed is 4 m/s."};
  assert.equal(reviewPhysics(context,correct),correct);
});
