import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import leadsRouter from "./leads.js";
import agentRouter from "./agent.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(leadsRouter);
router.use(agentRouter);

export default router;
