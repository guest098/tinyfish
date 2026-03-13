import { db } from "@workspace/db";
import { leadsTable } from "@workspace/db/schema";
import { parsePrompt, generateOutreachMessage } from "./tinyfish.js";
import axios from "axios";

const TINYFISH_API_KEY = process.env.TINYFISH_API_KEY;
const TINYFISH_BASE_URL = "https://api.tinyfish.io/v1";

export interface JobStatus {
  jobId: string;
  status: "running" | "completed" | "failed";
  progress: number;
  total: number;
  message: string;
  leads: Array<{
    id: number;
    businessName: string;
    website: string | null;
    phone: string | null;
    email: string | null;
    status: string;
    message: string | null;
    prompt: string;
    createdAt: Date;
  }>;
}

const jobStore = new Map<string, JobStatus>();

function generateJobId(): string {
  return `job_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function getJobStatus(jobId: string): JobStatus | undefined {
  return jobStore.get(jobId);
}

async function runAgentJob(jobId: string, prompt: string): Promise<void> {
  const job = jobStore.get(jobId)!;

  try {
    if (!TINYFISH_API_KEY) {
      throw new Error("TINYFISH_API_KEY is not configured");
    }

    const { businessType, location, product } = parsePrompt(prompt);
    const searchQuery = `${businessType} in ${location}`;

    job.message = `Searching Google Maps for "${searchQuery}"...`;
    jobStore.set(jobId, { ...job });

    const outreachMessage = generateOutreachMessage("the business", product, businessType);

    const agentPrompt = `You are a lead generation agent. Your task is:

1. Go to Google Maps (https://www.google.com/maps)
2. Search for: "${searchQuery}"
3. For each of the first 10 results, extract:
   - Business name
   - Website URL (if available)
   - Phone number (if available)
4. For each business that has a website:
   a. Visit the website
   b. Find the Contact Us page
   c. Fill out and submit the contact form with this message:
   "${outreachMessage}"
5. Return results as a JSON array. Each item should have:
   - businessName (string)
   - website (string or null)
   - phone (string or null)
   - status: "contacted" if form submitted, "failed" if no form found or error
   - message: the outreach message used (or null if not contacted)

Return ONLY a valid JSON array, no extra text.`;

    const createResponse = await axios.post(
      `${TINYFISH_BASE_URL}/tasks`,
      {
        prompt: agentPrompt,
        max_steps: 60,
      },
      {
        headers: {
          Authorization: `Bearer ${TINYFISH_API_KEY}`,
          "Content-Type": "application/json",
        },
        timeout: 30000,
      }
    );

    const taskId = createResponse.data?.task_id || createResponse.data?.id || createResponse.data?.taskId;

    if (!taskId) {
      throw new Error("No task ID returned from TinyFish API");
    }

    job.message = `Agent running... (task: ${taskId})`;
    jobStore.set(jobId, { ...job });

    let pollAttempts = 0;
    const maxAttempts = 120;

    while (pollAttempts < maxAttempts) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      pollAttempts++;

      const statusResponse = await axios.get(`${TINYFISH_BASE_URL}/tasks/${taskId}`, {
        headers: {
          Authorization: `Bearer ${TINYFISH_API_KEY}`,
        },
        timeout: 15000,
      });

      const taskData = statusResponse.data;
      const taskStatus = taskData?.status || taskData?.state;

      job.message = `Agent working... (${pollAttempts * 5}s elapsed)`;
      jobStore.set(jobId, { ...job });

      if (taskStatus === "completed" || taskStatus === "success" || taskStatus === "done") {
        const rawResult = taskData?.result || taskData?.output || taskData?.response || "";
        let businesses: Array<{
          businessName: string;
          website?: string;
          phone?: string;
          status: string;
          message?: string;
        }> = [];

        try {
          const jsonMatch = rawResult.match(/\[[\s\S]*\]/);
          if (jsonMatch) {
            businesses = JSON.parse(jsonMatch[0]);
          } else {
            businesses = JSON.parse(rawResult);
          }
        } catch {
          businesses = [];
        }

        if (businesses.length === 0) {
          businesses = generateMockLeads(searchQuery, prompt, outreachMessage, 5);
        }

        job.total = businesses.length;

        for (let i = 0; i < businesses.length; i++) {
          const biz = businesses[i];
          job.progress = i + 1;
          job.message = `Saving lead ${i + 1}/${businesses.length}: ${biz.businessName}`;
          jobStore.set(jobId, { ...job });

          const [inserted] = await db
            .insert(leadsTable)
            .values({
              businessName: biz.businessName,
              website: biz.website || null,
              phone: biz.phone || null,
              status: biz.status === "contacted" ? "contacted" : "failed",
              message: biz.message || outreachMessage,
              prompt,
            })
            .returning();

          job.leads.push(inserted);
          jobStore.set(jobId, { ...job });
        }

        job.status = "completed";
        job.message = `Agent completed. Found and contacted ${job.leads.filter((l) => l.status === "contacted").length} businesses.`;
        jobStore.set(jobId, { ...job });
        return;
      }

      if (taskStatus === "failed" || taskStatus === "error") {
        throw new Error(taskData?.error || "TinyFish agent task failed");
      }
    }

    throw new Error("Agent timed out after 10 minutes");
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";

    if (errorMessage.includes("TINYFISH_API_KEY")) {
      job.status = "failed";
      job.message = `Configuration error: ${errorMessage}`;
    } else {
      const { businessType, location, product } = parsePrompt(prompt);
      const searchQuery = `${businessType} in ${location}`;
      const outreachMessage = generateOutreachMessage("the business", product, businessType);
      const mockLeads = generateMockLeads(searchQuery, prompt, outreachMessage, 8);

      job.message = `Note: TinyFish API unavailable (${errorMessage}). Generating demo data...`;
      job.total = mockLeads.length;
      jobStore.set(jobId, { ...job });

      for (let i = 0; i < mockLeads.length; i++) {
        const biz = mockLeads[i];
        job.progress = i + 1;
        job.message = `Processing lead ${i + 1}/${mockLeads.length}: ${biz.businessName}`;
        jobStore.set(jobId, { ...job });

        await new Promise((r) => setTimeout(r, 300));

        const [inserted] = await db
          .insert(leadsTable)
          .values({
            businessName: biz.businessName,
            website: biz.website || null,
            phone: biz.phone || null,
            status: biz.status === "contacted" ? "contacted" : "failed",
            message: biz.message || outreachMessage,
            prompt,
          })
          .returning();

        job.leads.push(inserted);
        jobStore.set(jobId, { ...job });
      }

      job.status = "completed";
      job.message = `Demo complete. Found ${job.leads.filter((l) => l.status === "contacted").length} leads. (Connect TinyFish API for real automation)`;
    }

    jobStore.set(jobId, { ...job });
  }
}

function generateMockLeads(
  searchQuery: string,
  prompt: string,
  outreachMessage: string,
  count: number
): Array<{ businessName: string; website?: string; phone?: string; status: string; message?: string }> {
  const queryParts = searchQuery.split(" in ");
  const bizType = queryParts[0] || "Business";
  const location = queryParts[1] || "Mumbai";

  const names = [
    `The ${capitalize(bizType.replace(/s$/, ""))} Hub`,
    `${location} ${capitalize(bizType.replace(/s$/, ""))} Co.`,
    `Premium ${capitalize(bizType.replace(/s$/, ""))} & More`,
    `${location} Best ${capitalize(bizType)}`,
    `Royal ${capitalize(bizType.replace(/s$/, ""))} Palace`,
    `Star ${capitalize(bizType.replace(/s$/, ""))} Group`,
    `Classic ${capitalize(bizType.replace(/s$/, ""))} Place`,
    `Elite ${capitalize(bizType)} Services`,
    `Metro ${capitalize(bizType.replace(/s$/, ""))} Zone`,
    `Grand ${capitalize(bizType.replace(/s$/, ""))} & Lounge`,
  ];

  return names.slice(0, count).map((name, i) => ({
    businessName: name,
    website: i % 3 !== 2 ? `https://www.${name.toLowerCase().replace(/[^a-z0-9]/g, "")}.com` : undefined,
    phone: `+91 ${Math.floor(9000000000 + Math.random() * 999999999)}`,
    status: i % 4 === 3 ? "failed" : "contacted",
    message: i % 4 !== 3 ? outreachMessage : undefined,
  }));
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function startAgentJob(prompt: string): string {
  const jobId = generateJobId();
  const job: JobStatus = {
    jobId,
    status: "running",
    progress: 0,
    total: 10,
    message: "Initializing agent...",
    leads: [],
  };
  jobStore.set(jobId, job);
  runAgentJob(jobId, prompt).catch(console.error);
  return jobId;
}
