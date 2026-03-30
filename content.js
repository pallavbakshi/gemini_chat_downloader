// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "start_download") {
    downloadChat();
  }
});

let isDownloading = false;

async function downloadChat() {
  if (isDownloading) {
    alert("Download already in progress!");
    return;
  }
  isDownloading = true;

  // 1. SELECTORS
  const SCROLL_CONTAINER_SELECTOR = '#chat-history';
  const MESSAGE_BLOCK_SELECTOR = '.conversation-container';
  const USER_TEXT_SELECTOR = '.query-text';
  
  // Specific selector to ignore thoughts in the main response
  const AI_TEXT_SELECTOR = '.model-response-text .markdown-main-panel';
  
  const THOUGHTS_CONTAINER_SELECTOR = 'model-thoughts';
  const THOUGHTS_BUTTON_SELECTOR = '.thoughts-header-button';
  
  const container = document.querySelector(SCROLL_CONTAINER_SELECTOR);
  if (!container) {
    alert("Could not find the chat container. Are you on the right page?");
    isDownloading = false;
    return;
  }

  // Helper function to pause execution
  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  // 2. SCROLL TO TOP
  container.scrollTop = 0;
  await wait(1500);

  const chatHistory = new Map();
  let lastScrollTop = -1;
  let noChangeCount = 0;
  const SCROLL_STEP = 600;

  // 3. SCRAPE LOOP
  while (true) {
    const blocks = document.querySelectorAll(MESSAGE_BLOCK_SELECTOR);

    for (const block of blocks) {
      const id = block.id;
      if (!id) continue;

      if (!chatHistory.has(id)) {
        
        // --- A. Expand Thoughts ---
        const thoughtBtn = block.querySelector(THOUGHTS_BUTTON_SELECTOR);
        if (thoughtBtn && thoughtBtn.innerText.toLowerCase().includes('show thinking')) {
          try {
            thoughtBtn.click();
            await wait(200); 
          } catch (e) {
            console.log("Could not expand thoughts", id);
          }
        }

        // --- B. Extract User ---
        const userEl = block.querySelector(USER_TEXT_SELECTOR);
        const userText = userEl ? userEl.innerText.trim() : "";

        // --- C. Extract Thoughts ---
        const thoughtEl = block.querySelector(THOUGHTS_CONTAINER_SELECTOR);
        let thoughtText = "";
        if (thoughtEl) {
          thoughtText = thoughtEl.innerText.trim();
          thoughtText = thoughtText.replace(/^Show thinking\s*/i, '').replace(/^Hide thinking\s*/i, '').trim();
        }

        // --- D. Extract AI Response ---
        const aiEl = block.querySelector(AI_TEXT_SELECTOR);
        let aiText = aiEl ? aiEl.innerText.trim() : "";

        if (userText || aiText) {
          chatHistory.set(id, { user: userText, thought: thoughtText, ai: aiText });
        }
      }
    }

    // Scroll
    container.scrollBy(0, SCROLL_STEP);
    await wait(1000);

    // Check Bottom
    if (Math.abs(container.scrollTop - lastScrollTop) < 5) {
      noChangeCount++;
      if (noChangeCount >= 3) break; // Stop after 3 checks with no movement
    } else {
      noChangeCount = 0;
    }
    lastScrollTop = container.scrollTop;
  }

  // 4. FORMAT MARKDOWN
  let markdown = "# Chat Export\n\n";
  for (const [id, msg] of chatHistory) {
    if (msg.user) markdown += `**User:**\n${msg.user}\n\n`;
    if (msg.thought) markdown += `> **AI Thought:**\n> ${msg.thought.replace(/\n/g, '\n> ')}\n\n`;
    if (msg.ai) markdown += `**AI:**\n${msg.ai}\n\n`;
    markdown += "---\n\n";
  }

  // 5. DOWNLOAD
  const blob = new Blob([markdown], { type: 'text/markdown' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `chat_history_${new Date().toISOString().slice(0,10)}.md`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  isDownloading = false;
  alert("Chat download complete!");
}
