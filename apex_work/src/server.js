import {flushHealth} from './services/learningData/systemHealth.js';
import {startTraffic} from './services/learningData/traffic.js';
import {clearStaleLearning} from './services/learningData/learningEvents.js';
import "dotenv/config";
import {cleanUsage} from './services/learningData/usage.js';
import app from "./app.js";
import connectDB from "./config/db.js";
import { validateProductionConfig } from "./utils/productionConfig.js";

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is missing. Add a strong secret to your .env file.");
    }

    validateProductionConfig(process.env);
    await connectDB();
    setInterval(flushHealth,15000).unref();
    async function initializeTraffic(){
      try{await startTraffic();}
      catch{
        console.warn('Traffic totals unavailable. Retrying in one minute.');
        setTimeout(initializeTraffic,60000).unref();
      }
    }
    await initializeTraffic();
    const cleanup=()=>Promise.all([cleanUsage(),clearStaleLearning()]).catch(()=>console.warn('Optional usage cleanup deferred'));
    cleanup();
    setInterval(cleanup,24*60*60*1000).unref();
    app.listen(PORT, () => {
      console.log(`APEX API is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("APEX startup failed. Verify database connectivity and environment configuration.");
    process.exit(1);
  }
};

startServer();

if (["enabled","cloudflare","openai"].includes(process.env.APEX_PROVIDER_CHECK)) {
  import("./services/aiRouter.js").then(({createAIRouter,configuredProviders}) => {
    const approved=(process.env.AI_APPROVED_PROVIDERS||'groq').split(',').map(x=>x.trim());
    console.info("APEX check production order",configuredProviders().filter(p=>approved.includes(p.name)).map(p=>p.name).join(','));
    for (const name of ["openai","groq","cloudflare","cohere"]) {
      if(process.env.APEX_PROVIDER_CHECK!=="enabled" && name!==process.env.APEX_PROVIDER_CHECK)continue;
      const env = {...process.env, AI_PROVIDER_ORDER:name, AI_PROVIDER_ORDER_TOPICHELP:name, AI_APPROVED_PROVIDERS:name};
      const check = createAIRouter({env,recordEvent:async e=>{
        console.info("APEX check",name,e.outcome,e.httpStatus||"-",e.errorCode||"-",e.validationReason||"-","requests",e.requests);
      }});
      check.complete("topicHelp",700,[{role:"user",content:'Return only JSON with two strings. In explanation give the result of 3+4 as a digit. In check give a short addition exercise.'}],v=>typeof v.explanation==="string"&&/\b7\b/.test(v.explanation)&&typeof v.check==="string"&&!!v.check.trim())
        .catch(e=>console.warn("APEX check",name,e.code||"failed"));
    }
  }).catch(()=>console.warn("APEX check unavailable"));
}
