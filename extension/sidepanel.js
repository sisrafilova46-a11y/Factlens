const API_URL = "https://your-vercel-project.vercel.app/api/analyze";

const SAMPLE_CLAIMS = [
  {
    quote: "The Great Wall of China is visible from the Moon with the naked eye.",
    verdict: "misleading",
    confidence: 0.98,
    explanation:
      "The wall is too narrow to be seen unaided from the Moon. It is also difficult to distinguish from low Earth orbit.",
    sources: [
      {
        title: "NASA: Great Wall of China",
        url: "https://science.nasa.gov/earth/earth-observatory/great-wall-of-china/",
      },
    ],
  },
  {
    quote: "A day on Venus is longer than a year on Venus.",
    verdict: "verified",
    confidence: 0.99,
    explanation:
      "Venus rotates once in about 243 Earth days and completes an orbit around the Sun in about 225 Earth days.",
    sources: [
      {
        title: "NASA: Venus Facts",
        url: "https://science.nasa.gov/venus/venus-facts/",
      },
    ],
  },
  {
    quote: "Humans use only 10% of their brains.",
    verdict: "misleading",
    confidence: 0.99,
    explanation:
      "Brain imaging and neurological research show that people use many regions of the brain, even during routine activities.",
    sources: [
      {
        title: "Scientific American: Do People Only Use 10 Percent of Their Brains?",
        url: "https://www.scientificamerican.com/article/do-people-only-use-10-percent-of-their-brains/",
      },
    ],
  },
];

const scanButton = document.querySelector("#scan-button");
const demoToggle = document.querySelector("#demo-mode");
const resultsElement = document.querySelector("#results");
const statusElement = document.querySelector("#status");

document.addEventListener("DOMContentLoaded", initialize);
scanButton.addEventListener("click", scanPage);
demoToggle.addEventListener("change", handleDemoToggle);

async function initialize() {
  const stored = await chrome.storage.local.get(["demoMode", "sampleClaims"]);
  demoToggle.checked = Boolean(stored.demoMode);

  if (!Array.isArray(stored.sampleClaims) || stored.sampleClaims.length !== 3) {
    await chrome.storage.local.set({ sampleClaims: SAMPLE_CLAIMS });
  }

  if (demoToggle.checked) {
    showSamples("Demo Mode is on. Showing three sample fact checks.");
  }
}

async function handleDemoToggle() {
  await chrome.storage.local.set({ demoMode: demoToggle.checked });
  if (demoToggle.checked) {
    showSamples("Demo Mode is on. Showing three sample fact checks.");
  } else {
    resultsElement.replaceChildren();
    setStatus("Demo Mode is off. Scan a page to check its claims.");
  }
}

async function scanPage() {
  if (demoToggle.checked) {
    showSamples("Demo Mode is on. Showing three sample fact checks.");
    return;
  }

  scanButton.disabled = true;
  resultsElement.replaceChildren();
  setStatus("Reading visible page text…");

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      throw new Error("Open a regular web page before scanning.");
    }

    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content.js"],
    });

    const { text } = await chrome.tabs.sendMessage(tab.id, {
      type: "FACTLENS_EXTRACT_TEXT",
    });
    if (!text?.trim()) {
      throw new Error("No visible page text was found.");
    }

    setStatus("Checking claims and gathering sources…");
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, url: tab.url }),
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(detail || `The analysis service returned ${response.status}.`);
    }

    const data = await response.json();
    if (!Array.isArray(data.claims)) {
      throw new Error("The analysis service returned an invalid response.");
    }
    await chrome.storage.local.set({ cachedClaims: data.claims });
    renderClaims(data.claims);
    setStatus(
      data.claims.length
        ? `Found ${data.claims.length} claim${data.claims.length === 1 ? "" : "s"}.`
        : "No verifiable factual claims were found.",
    );
  } catch (error) {
    const { sampleClaims } = await chrome.storage.local.get("sampleClaims");
    renderClaims(
      Array.isArray(sampleClaims) && sampleClaims.length ? sampleClaims : SAMPLE_CLAIMS,
    );
    setStatus(
      `Could not complete the scan: ${error.message} Showing cached demo claims instead.`,
    );
  } finally {
    scanButton.disabled = false;
  }
}

async function showSamples(message) {
  const { sampleClaims } = await chrome.storage.local.get("sampleClaims");
  renderClaims(Array.isArray(sampleClaims) ? sampleClaims : SAMPLE_CLAIMS);
  setStatus(message);
}

function renderClaims(claims) {
  resultsElement.replaceChildren();

  if (!claims.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "No verifiable factual claims were found on this page.";
    resultsElement.append(empty);
    return;
  }

  claims.slice(0, 5).forEach((claim) => {
    const card = document.createElement("article");
    card.className = "result-card";

    const heading = document.createElement("div");
    heading.className = "result-heading";

    const quote = document.createElement("p");
    quote.className = "claim-quote";
    quote.textContent = `“${claim.quote || "Claim"}”`;

    const verdict = document.createElement("span");
    const verdictValue = [
      "verified",
      "misleading",
      "out_of_context",
      "unverified",
    ].includes(claim.verdict)
      ? claim.verdict
      : "unverified";
    verdict.className = `verdict verdict-${verdictValue}`;
    verdict.textContent = verdictValue.replaceAll("_", " ");

    heading.append(quote, verdict);
    card.append(heading);

    const detail = document.createElement("div");
    detail.className = "result-heading";

    const explanation = document.createElement("p");
    explanation.className = "explanation";
    explanation.textContent = claim.explanation || "No explanation was provided.";

    const confidence = document.createElement("span");
    confidence.className = "confidence";
    confidence.textContent = `${Math.round(
      Math.max(0, Math.min(1, Number(claim.confidence) || 0)) * 100,
    )}%`;
    confidence.setAttribute("aria-label", "Confidence");

    detail.append(explanation, confidence);
    card.append(detail);

    const sources = document.createElement("ul");
    sources.className = "sources";
    (Array.isArray(claim.sources) ? claim.sources : []).forEach((source) => {
      let parsedUrl;
      try {
        parsedUrl = new URL(source.url);
      } catch {
        return;
      }
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        return;
      }

      const item = document.createElement("li");
      const link = document.createElement("a");
      link.href = parsedUrl.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = source.title || parsedUrl.hostname;
      item.append(link);
      sources.append(item);
    });
    if (sources.childElementCount) {
      card.append(sources);
    }

    resultsElement.append(card);
  });
}

function setStatus(message) {
  statusElement.textContent = message;
}
