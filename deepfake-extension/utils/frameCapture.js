
window.FrameCapture = (() => {
  // Reuse one off-screen canvas to avoid repeated DOM allocation
  const _canvas = document.createElement("canvas");
  const _ctx = _canvas.getContext("2d");

  /**
   * Capture the current frame of a video element as a Base64 PNG string.
   *
   * @param {HTMLVideoElement} video
   * @returns {string | null} Base64-encoded PNG data URI, or null if not ready
   */
  function captureFrame(video) {
    // Video must have valid dimensions and be playing (readyState >= 2)
    if (
      !video ||
      video.readyState < 2 ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      return null;
    }

    // Resize canvas to match current video resolution
    _canvas.width = video.videoWidth;
    _canvas.height = video.videoHeight;

    // Draw the current video frame onto the canvas
    _ctx.drawImage(video, 0, 0, _canvas.width, _canvas.height);

    // Export as a Base64-encoded PNG (includes the data URI prefix)
    return _canvas.toDataURL("image/png");
  }

  /**
   * Strip the data URI prefix from a Base64 string so the backend
   * receives only the raw base64 payload.
   *
   * @param {string} dataUri  e.g. "data:image/png;base64,iVBOR..."
   * @returns {string}        e.g. "iVBOR..."
   */
  function stripDataUri(dataUri) {
    return dataUri.split(",")[1] || dataUri;
  }

  return { captureFrame, stripDataUri };
})();
