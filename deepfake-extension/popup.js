/**
 * popup.js
 *
 * Handles all interactivity in popup.html:
 *  - Update the status text with the number of videos detected on the active tab
 *  - "Analyse First Video Now" — injects a one-shot script to capture the first
 *    visible video frame and send it to the backend, then display the result
 *  - "Ping Backend" — quick health-check to see if FastAPI is reachable
 */

const BACKEND_URL = "http://localhost:8000/analyse-frames";
const HEALTH_URL  = "http://localhost:8000";

const statusText = document.getElementById("status-text");
const resultBox  = document.getElementById("result-box");
const btnAnalyse = document.getElementById("btn-analyse");
const btnPing    = document.getElementById("btn-ping");

// ─── Initialise: show video count ─────────────────────────────────────────────

(async () => {
  const tab = await getActiveTab();
  if (!tab) return;

  try {
    const [{ result: count }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => document.querySelectorAll("video").length,
    });

    statusText.textContent =
      count > 0
        ? `${count} video${count > 1 ? "s" : ""} detected — manual detection ready`
        : "No videos detected on this page";
  } catch {
    statusText.textContent = "Could not inspect page (restricted URL)";
  }
})();

// ─── Button: Analyse First Video ──────────────────────────────────────────────

btnAnalyse.addEventListener("click", async () => {
  setResult("loading", "⏳ Capturing frames for analysis (approx 8 seconds)...");
  btnAnalyse.disabled = true;

  try {
    const tab = await getActiveTab();

    const [{ result: base64Images }] = await chrome.scripting.executeScript({    
      target: { tabId: tab.id },
      func: captureMultipleVideoFrames,
    });

    if (!base64Images || base64Images.length === 0) {
      setResult("error", "⚠️ No ready video found on this page.");
      return;
    }

    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: base64Images }),
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const { prediction, confidence } = await response.json();
    const pct = (confidence * 100).toFixed(1);

    if (prediction === "Fake") {
      setResult("fake", `⚠️ DEEPFAKE — Confidence: ${pct}%`);
    } else {
      setResult("real", `✅ Real — Confidence: ${pct}%`);
    }
  } catch (err) {
    setResult("error", `⚡ ${err.message || "Backend not reachable"}`);
  } finally {
    btnAnalyse.disabled = false;
  }
});

// ─── Button: Ping Backend ─────────────────────────────────────────────────────

btnPing.addEventListener("click", async () => {
  setResult("loading", "⏳ Pinging backend…");
  btnPing.disabled = true;

  try {
    const start = Date.now();
    const res = await fetch(HEALTH_URL, { method: "GET" });
    const ms  = Date.now() - start;

    if (res.ok) {
      setResult("real", `✅ Backend online — ${ms} ms`);
    } else {
      setResult("error", `⚠️ Backend returned HTTP ${res.status}`);
    }
  } catch {
    setResult("error", "⚡ Backend not reachable — is FastAPI running?");
  } finally {
    btnPing.disabled = false;
  }
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Capture the first ready video frame from within the page context.
 * Must be self-contained — no closures over popup scope.
 *
 * @returns {string | null} Raw Base64 string (no data URI prefix)
 */
async function captureMultipleVideoFrames() {
  const video = document.querySelector("video");
  if (!video || video.readyState < 2 || video.videoWidth === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.width  = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");

  const images = [];
  const NUM_FRAMES = 21;
  const CAPTURE_INTERVAL_MS = 400; // Total exactly 8.0 seconds of capturing

  for (let i = 0; i < NUM_FRAMES; i++) {
    if (video.paused && i > 0) break; // if it paused mid-capture

    ctx.drawImage(video, 0, 0);
    images.push(canvas.toDataURL("image/png").split(",")[1]);

    if (i < NUM_FRAMES - 1) {
      await new Promise(r => setTimeout(r, CAPTURE_INTERVAL_MS));
    }
  }

  return images;
}

/**
 * @param {"fake"|"real"|"error"|"loading"} type
 * @param {string} message
 */
function setResult(type, message) {
  resultBox.className = type !== "loading" ? type : "";
  resultBox.style.display = "block";
  resultBox.textContent = message;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab ?? null;
}


