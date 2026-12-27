import test from "node:test";
import assert from "node:assert/strict";
import Syllabus from "../src/models/Syllabus.js";
import AcademicProfile from "../src/models/AcademicProfile.js";
import { programmeCatalogue, previewSyllabuses, saveProfile } from "../src/services/academicService.js";
import { programmeRecords, profileProgramme, sameAcademicSelection } from "../src/services/programmePolicy.js";
import { makeScope } from "../src/services/hybridSelection.js";
import { selectDailyTopics } from "../src/services/dailyAssessmentService.js";

const subjects = ["Mathematics","Physics","Chemistry"];
const general = { programme:"general_jupeb", subjects };
const oau = { programme:"oau_jupeb", subjects };
const records = [{
  programme:"OAU JUPEB", subject:"Physics",
  topics:["Motion","Forces"].map((name,i)=>({
    _id:String(i+1), name, lectureCovered:!!i, predictedNext:true, subtopics:[], objectives:[]
  }))
}];

test("catalogue and preview give full access only outside OAU without changing shared records",async t=>{
  t.mock.method(Syllabus,"find",filter=>({
    select(){return this;},
    lean:async()=>records.filter(r=>filter.programme.test(r.programme))
  }));
  const choices=await programmeCatalogue();
  assert.deepEqual(choices.map(p=>[p.label,p.requiresLectureCoverage]),[
    ["JUPEB",false],["OAU JUPEB",true],["JAMB / WAEC",false]
  ]);
  assert.deepEqual(choices[0].subjects,choices[1].subjects);
  const rows=await previewSyllabuses(general);
  assert.equal(rows[0].programmeId,general.programme);
  assert.deepEqual(rows[0].topics.map(t=>t.name),["Motion","Forces"]);
  assert.ok(rows[0].topics.every(t=>!("lectureCovered" in t || "predictedNext" in t)));
  assert.deepEqual((await previewSyllabuses(oau))[0].topics,[records[0].topics[1]]);
  const daily=selectDailyTopics({profile:general,syllabuses:rows,plans:[],progress:[]});
  assert.equal(daily[0].topic,"Motion");
  const spec={topics:["1"],source:"past_question",exam:"JUPEB"};
  assert.equal(makeScope(rows,general.programme,spec).programme,"oau_jupeb");
  assert.throws(()=>makeScope(rows,general.programme,{...spec,exam:"WAEC"}));
  t.mock.method(AcademicProfile,"findOne",async()=>oau);
  t.mock.method(AcademicProfile,"findOneAndUpdate",async(_,patch)=>patch.$set);
  const saved=await saveProfile("student",{...general,strengths:["Motion"]});
  assert.equal(saved.programme,general.programme);
  assert.deepEqual(saved.strengths,["Motion"]);
});

test("legacy JUPEB stays OAU and saved plans never match both track filters",()=>{
  assert.equal(profileProgramme({programme:"JUPEB"}),"oau_jupeb");
  assert.equal(profileProgramme({}),"oau_jupeb");
  assert.equal(sameAcademicSelection(general,oau),false);
  assert.equal(programmeRecords(oau).$or[0].programme.test(general.programme),false);
  assert.equal(programmeRecords(general).programme.test("JUPEB"),false);
  assert.ok(programmeRecords(general).programme.test(general.programme));
});
