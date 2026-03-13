import axios from "axios";

const TINYFISH_API_KEY = process.env.TINYFISH_API_KEY;
const TINYFISH_BASE_URL = "https://api.tinyfish.io/v1";

export interface TinyfishTask {
  taskId: string;
  status: string;
  result?: string;
}

export interface BusinessLead {
  businessName: string;
  website?: string;
  phone?: string;
  email?: string;
  status: "contacted" | "failed" | "pending";
  message?: string;
}

function parsePrompt(prompt: string): { businessType: string; location: string; product: string } {
  const lower = prompt.toLowerCase();

  const locationMatch = prompt.match(/\bin\s+([A-Za-z\s]+?)(?:\s+and|\s+about|\s+for|$)/i);
  const location = locationMatch ? locationMatch[1].trim() : "the area";

  const businessTypes = [
    "restaurant", "restaurants", "gym", "gyms", "hotel", "hotels", "salon", "salons",
    "cafe", "cafes", "shop", "shops", "store", "stores", "clinic", "clinics",
    "hospital", "hospitals", "school", "schools", "college", "colleges"
  ];
  let businessType = "businesses";
  for (const bt of businessTypes) {
    if (lower.includes(bt)) {
      businessType = bt.endsWith("s") ? bt : bt + "s";
      break;
    }
  }

  const aboutMatch = prompt.match(/(?:about|regarding|for)\s+(?:our\s+)?(.+?)(?:\.|$)/i);
  const product = aboutMatch ? aboutMatch[1].trim() : "our services";

  return { businessType, location, product };
}

function generateOutreachMessage(businessName: string, product: string, businessType: string): string {
  const messages = [
    `Hi ${businessName},\n\nI hope this message finds you well. We provide ${product} that is perfectly suited for ${businessType} like yours.\n\nOur solution helps businesses streamline operations, improve customer experience, and boost revenue. We'd love to give you a personalized demo.\n\nWould you be open to a quick 15-minute call this week?\n\nBest regards,\nThe Sales Team`,
    `Dear ${businessName} Team,\n\nI came across your business and was impressed by what you do. We specialize in ${product} designed specifically for ${businessType}.\n\nMany businesses similar to yours have seen significant improvements after using our platform. We'd love to show you how we can help.\n\nLet us know if you'd like to learn more!\n\nWarm regards,\nThe Sales Team`,
    `Hello ${businessName},\n\nWe help ${businessType} grow their business with ${product}. Our clients typically see a 30% increase in efficiency within the first month.\n\nWe'd love to offer you a free demo tailored to your specific needs.\n\nInterested? Reply to this message or give us a call!\n\nBest,\nThe Sales Team`
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}

async function runTinyfishAgent(prompt: string): Promise<BusinessLead[]> {
  if (!TINYFISH_API_KEY) {
    throw new Error("TINYFISH_API_KEY is not set");
  }

  const { businessType, location, product } = parsePrompt(prompt);
  const searchQuery = `${businessType} in ${location}`;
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
5. Return results as a JSON array with fields: businessName, website, phone, status (contacted/failed), message

Only process the first 10 businesses. Return ONLY valid JSON array.`;

  const response = await axios.post(
    `${TINYFISH_BASE_URL}/tasks`,
    {
      prompt: agentPrompt,
      max_steps: 50,
    },
    {
      headers: {
        Authorization: `Bearer ${TINYFISH_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  return response.data;
}

async function pollTinyfishTask(taskId: string): Promise<{ status: string; result?: string }> {
  if (!TINYFISH_API_KEY) {
    throw new Error("TINYFISH_API_KEY is not set");
  }

  const response = await axios.get(`${TINYFISH_BASE_URL}/tasks/${taskId}`, {
    headers: {
      Authorization: `Bearer ${TINYFISH_API_KEY}`,
    },
  });

  return response.data;
}

export { runTinyfishAgent, pollTinyfishTask, parsePrompt, generateOutreachMessage };
