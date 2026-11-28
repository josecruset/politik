function reportTimeline() {
  if (!document.querySelector('iframe[id^="twitter-widget-"]')) return;
  observer.disconnect();
  window.parent.postMessage('x-timeline-ready', window.location.origin);
}

const observer = new MutationObserver(reportTimeline);
observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['id'] });
reportTimeline();
