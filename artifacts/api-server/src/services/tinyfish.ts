export function parsePrompt(prompt: string): { businessType: string; location: string; product: string } {
  const locationMatch = prompt.match(/\bin\s+([A-Za-z\s]+?)(?:\s+and|\s+about|\s+for|$)/i);
  const location = locationMatch ? locationMatch[1].trim() : "the area";

  const businessTypes = [
    "restaurant", "restaurants", "gym", "gyms", "hotel", "hotels", "salon", "salons",
    "cafe", "cafes", "shop", "shops", "store", "stores", "clinic", "clinics",
    "hospital", "hospitals", "school", "schools", "college", "colleges", "spa", "spas",
    "bar", "bars", "pub", "pubs", "bakery", "bakeries", "pharmacy", "pharmacies",
  ];

  const lower = prompt.toLowerCase();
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

export function generateOutreachMessage(businessName: string, product: string, businessType: string): string {
  const displayName = businessName === "the business" ? "your team" : businessName;
  const messages = [
    `Hi ${displayName},\n\nI hope this message finds you well. We provide ${product} that is perfectly suited for ${businessType} like yours.\n\nOur solution helps businesses streamline operations, improve customer experience, and boost revenue. We'd love to offer you a personalized demo at no cost.\n\nWould you be open to a quick 15-minute call this week?\n\nBest regards,\nThe Sales Team`,
    `Dear ${displayName},\n\nI came across your business and was impressed by what you do. We specialize in ${product} designed specifically for ${businessType}.\n\nMany businesses similar to yours have seen significant improvements after using our platform. We'd love to show you how we can help grow your business.\n\nLet us know if you'd like to learn more!\n\nWarm regards,\nThe Sales Team`,
    `Hello ${displayName},\n\nWe help ${businessType} grow with ${product}. Our clients typically see a 30% improvement in efficiency within the first month.\n\nWe'd love to offer you a free demo tailored to your specific needs.\n\nInterested? Reply to this message!\n\nBest,\nThe Sales Team`,
  ];
  return messages[Math.floor(Math.random() * messages.length)];
}
