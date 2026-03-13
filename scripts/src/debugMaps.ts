import puppeteer from "puppeteer-core";

const CHROMIUM = "/nix/store/khk7xpgsm5insk81azy9d560yq4npf77-chromium-131.0.6778.204/bin/chromium";

const browser = await puppeteer.launch({
  executablePath: CHROMIUM,
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--no-first-run", "--no-zygote"],
});

const page = await browser.newPage();
await page.setUserAgent("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
await page.setViewport({ width: 1280, height: 800 });

await page.goto("https://www.google.com/maps/search/restaurants+in+Mumbai", { waitUntil: "networkidle2", timeout: 30000 });
await new Promise(r => setTimeout(r, 4000));

// Extract names directly from listing cards without clicking
const listings = await page.evaluate(() => {
  const cards = document.querySelectorAll(".Nv2PK");
  return Array.from(cards).slice(0, 6).map(card => {
    const nameEl = card.querySelector(".qBF1Pd") || card.querySelector("[aria-label]") || card.querySelector("a");
    const name = nameEl?.getAttribute("aria-label") || nameEl?.textContent?.trim() || "";
    const link = card.querySelector("a[href]");
    const href = (link as HTMLAnchorElement)?.href || "";
    return { name, href: href.slice(0, 120), cardText: card.textContent?.trim().slice(0, 150) };
  });
});
console.log("Listings from cards:\n", JSON.stringify(listings, null, 2));

// Click first listing and inspect the panel
const firstCard = await page.$(".Nv2PK");
if (firstCard) {
  await firstCard.click();
  await new Promise(r => setTimeout(r, 3000));
  
  const panel = await page.evaluate(() => {
    const sels: Record<string, string> = {};
    const toTry = [
      "h1", ".DUwDvf", ".fontHeadlineLarge",
      '[data-item-id*="phone"]', '[data-tooltip*="phone" i]', '[aria-label*="Phone" i]',
      '[data-item-id*="authority"]', 'a[data-item-id="authority"]', '[aria-label*="Website" i]',
      '[data-item-id*="website" i]', "button[data-item-id]",
    ];
    toTry.forEach(sel => {
      try {
        const el = document.querySelector(sel);
        if (el) sels[sel] = el.getAttribute("aria-label") || el.getAttribute("href") || el.textContent?.trim().slice(0, 100) || "";
      } catch {}
    });
    return { url: window.location.href.slice(0, 100), sels };
  });
  console.log("Panel after clicking:\n", JSON.stringify(panel, null, 2));
}

await browser.close();
