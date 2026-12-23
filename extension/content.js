(() => {
  if (window.__factLensContentListenerInstalled) {
    return;
  }

  window.__factLensContentListenerInstalled = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type !== "FACTLENS_EXTRACT_TEXT") {
      return false;
    }

    const clone = document.body.cloneNode(true);
    const originalElements = [...document.body.querySelectorAll("*")];
    const clonedElements = [...clone.querySelectorAll("*")];

    clone
      .querySelectorAll("nav, footer, script, style, noscript, [role='navigation']")
      .forEach((element) => element.remove());

    originalElements.forEach((element, index) => {
      if (!clonedElements[index]?.isConnected) {
        return;
      }

      const style = window.getComputedStyle(element);
      if (
        element.hidden ||
        element.getAttribute("aria-hidden") === "true" ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        style.visibility === "collapse"
      ) {
        clonedElements[index].remove();
      }
    });

    const text = (clone.innerText || clone.textContent || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 8000);

    sendResponse({ text });
    return false;
  });
})();
