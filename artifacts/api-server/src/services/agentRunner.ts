import puppeteer, { type Browser, type Page } from "puppeteer-core";
import { db } from "@workspace/db";
import { leadsTable } from "@workspace/db/schema";
import { parsePrompt, generateOutreachMessage } from "./tinyfish.js";

const CHROMIUM_PATH =
  process.env.CHROMIUM_PATH ||
  "/nix/store/khk7xpgsm5insk81azy9d560yq4npf77-chromium-131.0.6778.204/bin/chromium";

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

async function launchBrowser(): Promise<Browser> {
  return puppeteer.launch({
    executablePath: CHROMIUM_PATH,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-accelerated-2d-canvas",
      "--no-first-run",
      "--no-zygote",
      "--disable-gpu",
      "--disable-software-rasterizer",
      "--disable-extensions",
      "--disable-background-networking",
      "--mute-audio",
      "--window-size=1280,800",
    ],
  });
}

interface BusinessInfo {
  businessName: string;
  website: string | null;
  phone: string | null;
  mapsUrl: string | null;
}

async function searchGoogleMaps(page: Page, searchQuery: string): Promise<BusinessInfo[]> {
  const mapsUrl = `https://www.google.com/maps/search/${encodeURIComponent(searchQuery)}`;
  await page.goto(mapsUrl, { waitUntil: "networkidle2", timeout: 30000 });
  await new Promise((r) => setTimeout(r, 4000));

  const results: BusinessInfo[] = [];
  const seenNames = new Set<string>();
  const cards = await page.$$(".Nv2PK");

  for (let i = 0; i < Math.min(cards.length, 10); i++) {
    try {
      const cards2 = await page.$$(".Nv2PK");
      const card = cards2[i];
      if (!card) continue;

      const nameFromCard = await card.evaluate((el) => {
        const nameEl = el.querySelector("[aria-label]");
        return nameEl?.getAttribute("aria-label") || el.querySelector(".qBF1Pd")?.textContent?.trim() || null;
      });

      if (nameFromCard && seenNames.has(nameFromCard)) continue;
      if (nameFromCard) seenNames.add(nameFromCard);

      await card.click();
      await new Promise((r) => setTimeout(r, 3000));

      const details = await page.evaluate(() => {
        const nameEl = document.querySelector(".DUwDvf") || document.querySelector(".fontHeadlineLarge");
        const phoneEl = document.querySelector('[data-item-id*="phone"]');
        const websiteEl = document.querySelector('a[data-item-id="authority"]');

        const phoneTxt = phoneEl?.getAttribute("aria-label") || phoneEl?.textContent || "";
        const phone = phoneTxt.replace(/^Phone:\s*/i, "").trim() || null;

        const websiteHref = websiteEl?.getAttribute("href") || null;
        const websiteTxt = (websiteEl?.getAttribute("aria-label") || websiteEl?.textContent || "")
          .replace(/^Website:\s*/i, "").trim();
        const website =
          websiteHref ||
          (websiteTxt ? (websiteTxt.startsWith("http") ? websiteTxt : `https://${websiteTxt}`) : null);

        return {
          name: nameEl?.textContent?.trim() || null,
          phone,
          website,
          currentUrl: window.location.href,
        };
      });

      results.push({
        businessName: details.name || nameFromCard || `Business ${i + 1}`,
        website: details.website,
        phone: details.phone,
        mapsUrl: details.currentUrl,
      });

      await page.goBack({ waitUntil: "networkidle2", timeout: 15000 });
      await new Promise((r) => setTimeout(r, 2000));
    } catch {
      try {
        await page.goBack({ waitUntil: "networkidle2", timeout: 10000 });
        await new Promise((r) => setTimeout(r, 1500));
      } catch {}
    }
  }

  return results;
}

function extractEmailsFromHtml(html: string): string[] {
  const emailRegex = /[\w.+-]+@[\w.-]+\.[a-zA-Z]{2,}/g;
  const matches = html.match(emailRegex) || [];
  const filtered = matches.filter((e) => {
    const lower = e.toLowerCase();
    return (
      !lower.endsWith(".png") &&
      !lower.endsWith(".jpg") &&
      !lower.endsWith(".gif") &&
      !lower.endsWith(".svg") &&
      !lower.includes("@2x") &&
      !lower.startsWith("sentry") &&
      !lower.startsWith("schema") &&
      !lower.includes("example.com") &&
      !lower.includes("yourdomain") &&
      !lower.includes("domain.com")
    );
  });
  return [...new Set(filtered)];
}

async function extractEmailFromPage(page: Page): Promise<string | null> {
  const mailtoEmails = await page.evaluate(() => {
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]'));
    return links.map((a) => a.href.replace(/^mailto:/i, "").split("?")[0].trim()).filter(Boolean);
  });
  if (mailtoEmails.length > 0) return mailtoEmails[0];

  const bodyText = await page.evaluate(() => document.body?.innerText || "");
  const fromText = extractEmailsFromHtml(bodyText);
  if (fromText.length > 0) return fromText[0];

  const pageHtml = await page.evaluate(() => document.documentElement?.innerHTML || "");
  const fromHtml = extractEmailsFromHtml(pageHtml);
  return fromHtml.length > 0 ? fromHtml[0] : null;
}

async function submitContactForm(
  page: Page,
  website: string,
  outreachMessage: string,
  businessName: string
): Promise<{ submitted: boolean; email: string | null; reason?: string }> {
  try {
    await page.goto(website, { waitUntil: "domcontentloaded", timeout: 20000 });
    await new Promise((r) => setTimeout(r, 2000));

    const emailOnHomePage = await extractEmailFromPage(page);

    const contactUrl = await page.evaluate(() => {
      const links = Array.from(document.querySelectorAll("a[href]"));
      const contactLink = links.find((a) => {
        const text = a.textContent?.toLowerCase() || "";
        const href = (a as HTMLAnchorElement).href?.toLowerCase() || "";
        return (
          text.includes("contact") ||
          text.includes("get in touch") ||
          text.includes("reach us") ||
          href.includes("contact") ||
          href.includes("reach-us")
        );
      });
      return contactLink ? (contactLink as HTMLAnchorElement).href : null;
    });

    let emailOnContactPage: string | null = null;
    if (contactUrl && contactUrl !== website && !contactUrl.startsWith("mailto:")) {
      await page.goto(contactUrl, { waitUntil: "domcontentloaded", timeout: 15000 });
      await new Promise((r) => setTimeout(r, 2000));
      emailOnContactPage = await extractEmailFromPage(page);
    } else if (contactUrl?.startsWith("mailto:")) {
      emailOnContactPage = contactUrl.replace(/^mailto:/i, "").split("?")[0].trim() || null;
    }

    const extractedEmail = emailOnContactPage || emailOnHomePage;

    const formFilled = await page.evaluate(
      (msg: string, biz: string) => {
        const nameInputs = document.querySelectorAll<HTMLInputElement>(
          'input[name*="name" i]:not([name*="last" i]):not([type="hidden"]), input[placeholder*="name" i]:not([type="hidden"]), input[id*="name" i]:not([type="hidden"])'
        );
        const emailInputs = document.querySelectorAll<HTMLInputElement>(
          'input[type="email"], input[name*="email" i]:not([type="hidden"]), input[placeholder*="email" i]'
        );
        const messageInputs = document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>(
          'textarea, input[name*="message" i], input[name*="comment" i], textarea[placeholder], [contenteditable="true"]'
        );
        const subjectInputs = document.querySelectorAll<HTMLInputElement>(
          'input[name*="subject" i], input[placeholder*="subject" i]'
        );

        if (emailInputs.length === 0 && messageInputs.length === 0) return false;

        nameInputs.forEach((el) => {
          if (!el.value) {
            el.value = "Business Inquiry";
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        });

        emailInputs.forEach((el) => {
          if (!el.value) {
            el.value = "contact@salesteam.com";
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        });

        subjectInputs.forEach((el) => {
          if (!el.value) {
            el.value = `Partnership Opportunity for ${biz}`;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        });

        messageInputs.forEach((el) => {
          const input = el as HTMLTextAreaElement;
          if (!input.value) {
            input.value = msg;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            input.dispatchEvent(new Event("change", { bubbles: true }));
          }
        });

        return emailInputs.length > 0 || messageInputs.length > 0;
      },
      outreachMessage,
      businessName
    );

    if (!formFilled) {
      return { submitted: false, email: extractedEmail, reason: "No contact form detected on page" };
    }

    const submitted = await page.evaluate(() => {
      const submitBtns = Array.from(
        document.querySelectorAll<HTMLButtonElement>(
          'button[type="submit"], input[type="submit"]'
        )
      );
      const textBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("button")).filter((b) => {
        const text = b.textContent?.toLowerCase().trim() || "";
        return (
          text === "send" ||
          text === "submit" ||
          text === "send message" ||
          text === "contact us" ||
          text === "reach out" ||
          text.startsWith("send ")
        );
      });

      const btn = submitBtns[0] || textBtns[0];
      if (btn && !btn.disabled) {
        btn.click();
        return true;
      }
      return false;
    });

    if (submitted) {
      await new Promise((r) => setTimeout(r, 2000));
      return { submitted: true, email: extractedEmail };
    }

    return { submitted: false, email: extractedEmail, reason: "Could not find an active submit button" };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("ERR_NAME_NOT_RESOLVED") || msg.includes("ERR_CONNECTION_REFUSED")) {
      return { submitted: false, email: null, reason: "Website unreachable" };
    }
    return { submitted: false, email: null, reason: msg.slice(0, 120) };
  }
}

async function runAgentJob(jobId: string, prompt: string): Promise<void> {
  const job = jobStore.get(jobId)!;
  let browser: Browser | null = null;

  try {
    const { businessType, location, product } = parsePrompt(prompt);
    const searchQuery = `${businessType} in ${location}`;

    job.message = "Launching browser...";
    jobStore.set(jobId, { ...job });

    browser = await launchBrowser();
    const page = await browser.newPage();

    await page.setUserAgent(
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    );
    await page.setViewport({ width: 1280, height: 800 });

    job.message = `Searching Google Maps for "${searchQuery}"...`;
    jobStore.set(jobId, { ...job });

    const businesses = await searchGoogleMaps(page, searchQuery);

    if (businesses.length === 0) {
      job.status = "failed";
      job.message = `No businesses found on Google Maps for "${searchQuery}". Try a different query.`;
      jobStore.set(jobId, { ...job });
      await browser.close();
      return;
    }

    job.total = businesses.length;
    job.message = `Found ${businesses.length} businesses on Google Maps. Visiting websites to submit contact forms...`;
    jobStore.set(jobId, { ...job });

    for (let i = 0; i < businesses.length; i++) {
      const biz = businesses[i];
      job.progress = i + 1;

      let status: "contacted" | "failed" = "failed";
      let savedMessage: string | null = null;

      if (biz.website) {
        job.message = `[${i + 1}/${businesses.length}] Visiting ${biz.website} for ${biz.businessName}...`;
        jobStore.set(jobId, { ...job });

        const personalizedMessage = generateOutreachMessage(biz.businessName, product, businessType);
        const result = await submitContactForm(page, biz.website, personalizedMessage, biz.businessName);
        extractedEmail = result.email;

        if (result.submitted) {
          status = "contacted";
          savedMessage = personalizedMessage;
          job.message = `[${i + 1}/${businesses.length}] ✓ Contacted ${biz.businessName}${extractedEmail ? ` (${extractedEmail})` : ""}`;
        } else {
          status = "failed";
          job.message = `[${i + 1}/${businesses.length}] ✗ ${biz.businessName}: ${result.reason || "No form found"}`;
        }
      } else {
        job.message = `[${i + 1}/${businesses.length}] Skipping ${biz.businessName} — no website listed`;
        status = "failed";
      }

      jobStore.set(jobId, { ...job });

      const [inserted] = await db
        .insert(leadsTable)
        .values({
          businessName: biz.businessName,
          website: biz.website,
          phone: biz.phone,
          email: extractedEmail,
          status,
          message: savedMessage,
          prompt,
        })
        .returning();

      job.leads.push(inserted);
      jobStore.set(jobId, { ...job });
    }

    job.status = "completed";
    const contacted = job.leads.filter((l) => l.status === "contacted").length;
    job.message = `Completed! Found ${businesses.length} businesses, contacted ${contacted} via web form.`;
    jobStore.set(jobId, { ...job });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Unknown error";
    job.status = "failed";
    job.message = `Agent error: ${msg}`;
    jobStore.set(jobId, { ...job });
    console.error("Agent job error:", error);
  } finally {
    if (browser) {
      try {
        await browser.close();
      } catch {}
    }
  }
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
