document.getElementById('downloadBtn').addEventListener('click', () => {
  // Query the active tab
  chrome.tabs.query({active: true, currentWindow: true}, (tabs) => {
    // Send a message to the content script running on the page
    chrome.tabs.sendMessage(tabs[0].id, {action: "start_download"});
  });
});
