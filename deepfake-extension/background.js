/**
 * background.js - Service Worker (Manifest V3)
 *
 * Responsibilities:
 *  - Listen for messages from content scripts
 *  - Forward image data to the FastAPI backend
 *  - Return prediction results back to the content script
 *  - Handle extension lifecycle events
 */

const BACKEND_URL = "http://localhost:8000/analyse-frame";
const BACKEND_URL_FRAMES = "http://localhost:8000/analyse-frames";

chrome.runtime.onInstalled.addListener(() => {
  console.log("[Deepfake Detector] Extension installed / updated.");
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {       
  if (message.type === "PREDICT") {
    handlePrediction(message.imageBase64)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true; 
  }

  if (message.type === "PREDICT_FRAMES") {
    handlePredictionMultiple(message.imagesBase64)
      .then(sendResponse)
      .catch((err) => sendResponse({ error: err.message }));
    return true;
  }

  if (message.type === "LOG") {
    console.log(`[Deepfake Detector][Tab ${sender.tab?.id}]`, message.message); 
  }
});

async function handlePrediction(imageBase64) {
  try {
    const response = await fetch(BACKEND_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: imageBase64 }),
    });

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (err) {
    console.error("[Deepfake Detector] Backend unreachable:", err.message);     
    return { error: "Backend not reachable" };
  }
}

async function handlePredictionMultiple(imagesBase64) {
  try {
    const response = await fetch(BACKEND_URL_FRAMES, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ images: imagesBase64 }),
    });

    if (!response.ok) {
      throw new Error(`Backend returned HTTP ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (err) {
    console.error("[Deepfake Detector] Backend unreachable:", err.message);     
    return { error: "Backend not reachable" };
  }
}

