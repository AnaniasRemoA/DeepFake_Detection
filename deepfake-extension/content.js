/**
 * content.js
 *
 * Injected into every webpage. Responsibilities:
 *  1. Find all <video> elements on the page (including dynamically added ones).
 *  2. Capture one frame after video starts playing (3-second delay).
 *  3. Send the frame to background.js for backend prediction.
 *  4. Render a result overlay on the page based on the response.
 *  5. Ensure prediction is shown only once per play session.
 *  6. Clean up listeners and timers when videos are removed from the DOM.
 */

// --- Configuration ------------------------------------------------------------

const SAMPLE_DELAY_MS = 0;   // Capture starts immediately upon playback
const FAKE_CONFIDENCE_THRESHOLD = 0.60; // Lower threshold to improve fake recall
const OVERLAY_TTL_MS = 5000;        // Auto-remove overlay after 5 s (if Real)

// --- State --------------------------------------------------------------------

/**
 * Map<HTMLVideoElement, {
 *   overlayEl: HTMLElement | null,
 *   pendingTimerId: number | null,
 *   hasShownForCurrentPlay: boolean,
 *   onPlay: () => void,
 *   onPause: () => void,
 *   onEnded: () => void
 * }>
 * Tracks one-shot prediction lifecycle per video.
 */
const trackedVideos = new Map();

// --- Entry Point --------------------------------------------------------------

// Process any videos already present in the DOM
document.querySelectorAll("video").forEach(attachVideoTracker);

// Watch for videos added or removed dynamically (e.g., SPAs, lazy-loaded content)
const domObserver = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    mutation.addedNodes.forEach((node) => {
      if (node.nodeName === "VIDEO") attachVideoTracker(node);
      // Also catch videos nested inside added subtrees
      if (node.querySelectorAll) {
        node.querySelectorAll("video").forEach(attachVideoTracker);
      }
    });

    mutation.removedNodes.forEach((node) => {
      if (node.nodeName === "VIDEO") detachVideoTracker(node);
      if (node.querySelectorAll) {
        node.querySelectorAll("video").forEach(detachVideoTracker);
      }
    });
  }
});

domObserver.observe(document.body, { childList: true, subtree: true });

// --- Tracker Attach / Detach -------------------------------------------------

/**
 * Start tracking a video element for one-shot analysis per play session.
 * Safe to call multiple times on the same element (idempotent).
 *
 * @param {HTMLVideoElement} video
 */
function attachVideoTracker(video) {
  if (trackedVideos.has(video)) return; // Already tracking

  const state = {
    overlayEl: null,
    pendingTimerId: null,
    hasShownForCurrentPlay: false,
    onPlay: () => {
      state.hasShownForCurrentPlay = false;
      scheduleOneShotPrediction(video);
    },
    onPause: () => {
      clearPendingTimer(state);
      state.hasShownForCurrentPlay = false;
    },
    onEnded: () => {
      clearPendingTimer(state);
      state.hasShownForCurrentPlay = false;
    },
  };

  video.addEventListener("play", state.onPlay);
  video.addEventListener("pause", state.onPause);
  video.addEventListener("ended", state.onEnded);

  trackedVideos.set(video, state);

  // If video is already playing when script attaches, schedule immediately
  if (!video.paused && !video.ended) {
    scheduleOneShotPrediction(video);
  }

  logToBackground(`Tracking new video: ${video.src || "(inline/blob)"}`);
}

/**
 * Stop tracking a video element and clean up listeners/timers/overlay.
 *
 * @param {HTMLVideoElement} video
 */
function detachVideoTracker(video) {
  const state = trackedVideos.get(video);
  if (!state) return;

  video.removeEventListener("play", state.onPlay);
  video.removeEventListener("pause", state.onPause);
  video.removeEventListener("ended", state.onEnded);

  clearPendingTimer(state);
  if (state.overlayEl) state.overlayEl.remove();
  trackedVideos.delete(video);

  logToBackground("Stopped tracking removed video.");
}

// --- Frame Processing ---------------------------------------------------------

/**
 * Schedule one prediction for current play session after SAMPLE_DELAY_MS.
 *
 * @param {HTMLVideoElement} video
 */
function scheduleOneShotPrediction(video) {
  const state = trackedVideos.get(video);
  if (!state || state.hasShownForCurrentPlay) return;

  clearPendingTimer(state);

  state.pendingTimerId = setTimeout(async () => {
    state.pendingTimerId = null;

    // If video is no longer playing when timer fires, skip this session.
    if (video.paused || video.ended) return;

    await processVideoFrame(video);
    state.hasShownForCurrentPlay = true;
  }, SAMPLE_DELAY_MS);
}

/**
 * Clear pending one-shot timer safely.
 *
 * @param {{ pendingTimerId: number | null }} state
 */
function clearPendingTimer(state) {
  if (state.pendingTimerId) {
    clearTimeout(state.pendingTimerId);
    state.pendingTimerId = null;
  }
}

/**
 * Capture the current frame of a video, send it to the backend via the
 * background service worker, and update the UI overlay accordingly.
 *
 * @param {HTMLVideoElement} video
 */
async function processVideoFrame(video) {
  const imagesBase64 = [];
  const NUM_FRAMES = 21;
  const CAPTURE_INTERVAL_MS = 400; // 8 seconds roughly

  for (let i = 0; i < NUM_FRAMES; i++) {
    if (video.paused || video.ended) break;

    const dataUri = window.FrameCapture.captureFrame(video);
    if (dataUri) {
      imagesBase64.push(window.FrameCapture.stripDataUri(dataUri));
    }

    if (i < NUM_FRAMES - 1) {
      await new Promise(r => setTimeout(r, CAPTURE_INTERVAL_MS));
    }
  }

  if (imagesBase64.length === 0) return;

  let result;
  try {
    result = await sendToBackground("PREDICT_FRAMES", imagesBase64);
  } catch (err) {
    showErrorOverlay(video, "Extension error: " + err.message);
    return;
  }

  if (result.error) {
    showErrorOverlay(video, result.error);
    return;
  }

  const { prediction, confidence } = result;

  if (prediction === "Fake" && confidence > FAKE_CONFIDENCE_THRESHOLD) {        
    showFakeOverlay(video, confidence);
  } else {
    showRealBadge(video, confidence);
  }
}

// --- Backend Communication ----------------------------------------------------

/**
 * Send a message to background.js and await a response.
 *
 * @param {"PREDICT"} type
 * @param {string} imageBase64
 * @returns {Promise<object>}
 */
function sendToBackground(type, payloadBase64) {
  return new Promise((resolve, reject) => {
    const payload = type === "PREDICT_FRAMES" ? { imagesBase64: payloadBase64 } : { imageBase64: payloadBase64 };
    chrome.runtime.sendMessage({ type, ...payload }, (response) => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      resolve(response);
    });
  });
}, (response) => {
      if (chrome.runtime.lastError) {
        return reject(new Error(chrome.runtime.lastError.message));
      }
      resolve(response);
    });
  });
}

// --- Overlay Helpers ----------------------------------------------------------

/**
 * Show a prominent red warning overlay anchored near the video element.
 *
 * @param {HTMLVideoElement} video
 * @param {number} confidence  0.0 � 1.0
 */
function showFakeOverlay(video, confidence) {
  const state = trackedVideos.get(video);
  if (!state) return;

  // Remove any existing overlay for this video before creating a new one
  if (state.overlayEl) state.overlayEl.remove();

  const pct = (confidence * 100).toFixed(1);
  const overlay = createOverlayElement(
    "dfd-overlay dfd-fake",
    `<div class="dfd-title">?? Deepfake Detected</div><span class="dfd-confidence">Confidence ${pct}%</span>`
  );

  positionOverlayNearVideo(overlay, video);
  document.body.appendChild(overlay);
  state.overlayEl = overlay;

  // Overlay persists as long as video keeps being flagged; removed on next "Real" result
}

/**
 * Show a small green badge (auto-removes after OVERLAY_TTL_MS).
 *
 * @param {HTMLVideoElement} video
 * @param {number} confidence
 */
function showRealBadge(video, confidence) {
  const state = trackedVideos.get(video);
  if (!state) return;

  // Remove old fake overlay (if any) when video is now Real
  if (state.overlayEl) {
    state.overlayEl.remove();
    state.overlayEl = null;
  }

  const pct = (confidence * 100).toFixed(1);
  const badge = createOverlayElement(
    "dfd-overlay dfd-real",
    `<div class="dfd-title">? Authentic</div><span class="dfd-confidence">Confidence ${pct}%</span>`
  );

  positionOverlayNearVideo(badge, video);
  document.body.appendChild(badge);
  state.overlayEl = badge;

  // Auto-remove after TTL
  setTimeout(() => {
    badge.remove();
    if (state.overlayEl === badge) state.overlayEl = null;
  }, OVERLAY_TTL_MS);
}

/**
 * Show a neutral error overlay (e.g., "Backend not reachable").
 *
 * @param {HTMLVideoElement} video
 * @param {string} message
 */
function showErrorOverlay(video, message) {
  const state = trackedVideos.get(video);
  if (!state) return;

  if (state.overlayEl) state.overlayEl.remove();

  const overlay = createOverlayElement(
    "dfd-overlay dfd-error",
    `<div class="dfd-title">? Analysis Issue</div><span class="dfd-confidence">${message}</span>`
  );

  positionOverlayNearVideo(overlay, video);
  document.body.appendChild(overlay);
  state.overlayEl = overlay;

  // Auto-remove after TTL � errors are transient UI hints
  setTimeout(() => {
    overlay.remove();
    if (state.overlayEl === overlay) state.overlayEl = null;
  }, OVERLAY_TTL_MS);
}

// --- DOM Helpers --------------------------------------------------------------

/**
 * Create an overlay <div> with the given CSS classes and inner HTML.
 *
 * @param {string} className
 * @param {string} innerHTML
 * @returns {HTMLDivElement}
 */
function createOverlayElement(className, innerHTML) {
  const el = document.createElement("div");
  el.className = className;
  el.innerHTML = innerHTML;
  return el;
}

/**
 * Position an overlay in the top-right area.
 * Fixed positioning keeps it visible even when the page scrolls.
 * We stack multiple overlays vertically using a small offset per tracked video index.
 *
 * @param {HTMLDivElement} overlay
 * @param {HTMLVideoElement} video
 */
function positionOverlayNearVideo(overlay, video) {
  // Calculate vertical stacking offset based on how many videos we're tracking
  const index = [...trackedVideos.keys()].indexOf(video);
  const topOffset = 20 + index * 90; // 90px per overlay slot

  overlay.style.top = `${topOffset}px`;
}

// --- Utility ------------------------------------------------------------------

/**
 * Send a log message to the background service worker console.
 *
 * @param {string} message
 */
function logToBackground(message) {
  chrome.runtime.sendMessage({ type: "LOG", message });
}


