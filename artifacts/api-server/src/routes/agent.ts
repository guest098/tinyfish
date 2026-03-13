import { Router, type IRouter } from "express";
import { StartAgentBody, GetAgentStatusParams } from "@workspace/api-zod";
import { startAgentJob, getJobStatus } from "../services/agentRunner.js";

const router: IRouter = Router();

router.post("/start-agent", async (req, res) => {
  try {
    const parsed = StartAgentBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", message: "Invalid request body" });
      return;
    }

    const { prompt } = parsed.data;
    const jobId = startAgentJob(prompt);

    res.json({
      jobId,
      message: "Agent started successfully. Use /api/agent-status/:jobId to track progress.",
      status: "running",
    });
  } catch (error) {
    console.error("Error starting agent:", error);
    res.status(500).json({ error: "internal_error", message: "Failed to start agent" });
  }
});

router.get("/agent-status/:jobId", async (req, res) => {
  try {
    const parsed = GetAgentStatusParams.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: "validation_error", message: "Invalid job ID" });
      return;
    }

    const { jobId } = parsed.data;
    const job = getJobStatus(jobId);

    if (!job) {
      res.status(404).json({ error: "not_found", message: "Job not found" });
      return;
    }

    res.json({
      jobId: job.jobId,
      status: job.status,
      progress: job.progress,
      total: job.total,
      message: job.message,
      leads: job.leads.map((l) => ({
        id: l.id,
        businessName: l.businessName,
        website: l.website,
        phone: l.phone,
        email: l.email,
        status: l.status,
        message: l.message,
        prompt: l.prompt,
        createdAt: l.createdAt instanceof Date ? l.createdAt.toISOString() : l.createdAt,
      })),
    });
  } catch (error) {
    console.error("Error getting agent status:", error);
    res.status(500).json({ error: "internal_error", message: "Failed to get agent status" });
  }
});

export default router;
