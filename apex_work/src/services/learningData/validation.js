import {z} from 'zod';
import {subject} from '../../validators/academicValidators.js';
import {SOURCES,REVIEW_STATES} from './questionPipeline.js';
const id=z.string().regex(/^[a-f\d]{24}$/i);
const day=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;},'Invalid calendar date');
const page={offset:z.coerce.number().int().min(0).max(100000).default(0),limit:z.coerce.number().int().min(1).max(50).default(20)};
const dateRange={from:day.optional(),to:day.optional()};
const dateOrder=x=>!x.from||!x.to||x.from<=x.to;
export const corpusQuery=z.object({...page,...dateRange,source:z.enum(SOURCES).optional(),subject:subject.optional(),topicId:id.optional(),state:z.enum(['ready','submitted','generating','cancelled']).optional(),outcome:z.enum(['correct','incorrect','unanswered']).optional(),review:z.enum(REVIEW_STATES).optional(),difficulty:z.enum(['unrated','easy','medium','hard']).optional(),search:z.string().trim().min(1).max(120).optional()}).strict().refine(dateOrder,'Start date must precede end date');
export const telemetryQuery=z.object({...page,...dateRange,feature:z.enum(['analysis','overview','plan','questions','topicHelp']).optional(),provider:z.enum(['groq','cloudflare','openai','xai','cohere']).optional(),outcome:z.enum(['success','partial','failure']).optional()}).strict().refine(dateOrder,'Start date must precede end date');
export const datasetQuery=z.object({...page,status:z.enum([...REVIEW_STATES,"all"]).default("approved"),subject:subject.optional(),source:z.enum([...SOURCES,'manual']).optional(),difficulty:z.enum(['easy','medium','hard']).optional(),search:z.string().trim().min(1).max(120).optional()}).strict();
const curated=z.object({text:z.string().trim().min(8).max(4000),options:z.array(z.string().trim().min(1).max(1500)).length(4).refine(x=>new Set(x.map(s=>s.toLowerCase())).size===4,'Options must be distinct'),correctIndex:z.number().int().min(0).max(3),explanation:z.string().trim().min(1).max(6000),objective:z.string().trim().max(1000).default('')}).strict();
const editorial={difficulty:z.enum(['unrated','easy','medium','hard']).default('unrated'),tags:z.array(z.string().trim().min(1).max(60)).max(12).refine(a=>new Set(a.map(x=>x.toLowerCase())).size===a.length,'Tags must be distinct').default([]),notes:z.string().trim().max(1500).default(''),curated:curated.optional(),privacyConfirmed:z.boolean().default(false)};
export const reviewSchema=z.object({status:z.enum(REVIEW_STATES),...editorial}).strict().refine(x=>x.status!=='approved'||(x.curated&&x.privacyConfirmed&&x.difficulty!=='unrated'),'Approval requires a complete curated question, difficulty and privacy/accuracy confirmation');
export const manualSchema=z.object({subject:subject,topicId:id,...editorial}).strict().refine(x=>x.curated&&x.privacyConfirmed&&x.difficulty!=='unrated','Manual dataset examples require a complete question, difficulty and privacy/accuracy confirmation');
export const summaryQuery=z.object(dateRange).strict().refine(dateOrder,'Start date must precede end date');
export function dates({from,to}={}){if(!from&&!to)return undefined;const filter={};if(from)filter.$gte=new Date(from+'T00:00:00Z');if(to){const end=new Date(to+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+1);filter.$lt=end;}return filter;}
