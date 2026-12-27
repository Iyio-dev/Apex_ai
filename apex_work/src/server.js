import "dotenv/config";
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
    app.listen(PORT, () => {
      console.log(`APEX API is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("APEX startup failed. Verify database connectivity and environment configuration.");
    process.exit(1);
  }
};

startServer();

if (process.env.APEX_PROVIDER_CHECK === "enabled") {
  import("./services/aiRouter.js").then(({createAIRouter}) => {
    for (const name of ["cloudflare","openai"]) {
      const env = {...process.env, AI_PROVIDER_ORDER:name, AI_PROVIDER_ORDER_ANALYSIS:name};
      const check = createAIRouter({env,recordEvent:async e=>{
        console.info("APEX check",name,e.outcome,e.httpStatus||"-",e.errorCode||"-",e.validationReason||"-");
      }});
      check.complete("analysis",256,[{role:"user",content:'Return only JSON with key answer equal to the number 7.'}],v=>v.answer===7)
        .catch(e=>console.warn("APEX check",name,e.code||"failed"));
    }
  }).catch(()=>console.warn("APEX check unavailable"));
}
