import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { leadsTable } from "@workspace/db/schema";
import { desc } from "drizzle-orm";

const router: IRouter = Router();

router.get("/leads", async (_req, res) => {
  try {
    const leads = await db.select().from(leadsTable).orderBy(desc(leadsTable.createdAt));
    res.json(leads.map((l) => ({
      id: l.id,
      businessName: l.businessName,
      website: l.website,
      phone: l.phone,
      email: l.email,
      status: l.status,
      message: l.message,
      prompt: l.prompt,
      createdAt: l.createdAt.toISOString(),
    })));
  } catch (error) {
    console.error("Error fetching leads:", error);
    res.status(500).json({ error: "internal_error", message: "Failed to fetch leads" });
  }
});

router.get("/leads/export", async (_req, res) => {
  try {
    const leads = await db.select().from(leadsTable).orderBy(desc(leadsTable.createdAt));

    const csvRows = [
      ["ID", "Business Name", "Website", "Phone", "Email", "Status", "Prompt", "Date"],
      ...leads.map((l) => [
        l.id.toString(),
        `"${l.businessName.replace(/"/g, '""')}"`,
        l.website || "",
        l.phone || "",
        l.email || "",
        l.status,
        `"${l.prompt.replace(/"/g, '""')}"`,
        l.createdAt.toISOString(),
      ]),
    ];

    const csv = csvRows.map((row) => row.join(",")).join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", "attachment; filename=leads.csv");
    res.send(csv);
  } catch (error) {
    console.error("Error exporting leads:", error);
    res.status(500).json({ error: "internal_error", message: "Failed to export leads" });
  }
});

export default router;
