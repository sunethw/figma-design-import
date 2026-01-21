/**
 * Chrome Extension - Popup Logic
 * Handles popup UI interactions
 */

// Get DOM elements
const currentUrlEl = document.getElementById('currentUrl');
const captureBtn = document.getElementById('captureBtn');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const statusEl = document.getElementById('status');
const statusMessageEl = document.getElementById('statusMessage');
const resultEl = document.getElementById('result');
const statsEl = document.getElementById('stats');
const errorEl = document.getElementById('error');
const errorMessageEl = document.getElementById('errorMessage');

let capturedData = null;

// Initialize popup
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const currentTab = tabs[0];
    if (currentTab && currentTab.url) {
        currentUrlEl.textContent = currentTab.url;
    }
});

// Capture button click
captureBtn.addEventListener('click', async () => {
    hideAllMessages();
    statusEl.classList.remove('hidden');
    captureBtn.disabled = true;

    try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

        // Send message to content script
        const response = await chrome.tabs.sendMessage(tab.id, { action: 'capturePage' });

        if (response.success) {
            capturedData = response.data;
            showSuccess(capturedData);
        } else {
            throw new Error(response.error);
        }
    } catch (error) {
        showError(error.message || 'Failed to capture page. Make sure you\'re on a valid webpage.');
    } finally {
        statusEl.classList.add('hidden');
        captureBtn.disabled = false;
    }
});

// Copy button click
copyBtn.addEventListener('click', () => {
    if (!capturedData) return;

    const jsonString = JSON.stringify(capturedData, null, 2);
    navigator.clipboard.writeText(jsonString).then(() => {
        copyBtn.innerHTML = '<span class="icon">✓</span> Copied!';
        setTimeout(() => {
            copyBtn.innerHTML = '<span class="icon">📋</span> Copy JSON';
        }, 2000);
    });
});

// Download button click
downloadBtn.addEventListener('click', () => {
    if (!capturedData) return;

    const jsonString = JSON.stringify(capturedData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `figma-import-${Date.now()}.json`;
    a.click();

    URL.revokeObjectURL(url);
});

// Show success state
function showSuccess(data) {
    resultEl.classList.remove('hidden');

    const nodeCount = countNodes(data.rootNode);
    const assetCount = data.assets.length;
    const fontCount = data.fonts.length;

    statsEl.innerHTML = `
    <div>📦 <strong>${nodeCount}</strong> elements captured</div>
    <div>🖼️ <strong>${assetCount}</strong> assets found</div>
    <div>🔤 <strong>${fontCount}</strong> fonts detected</div>
  `;
}

// Show error state
function showError(message) {
    errorEl.classList.remove('hidden');
    errorMessageEl.textContent = message;
}

// Hide all messages
function hideAllMessages() {
    statusEl.classList.add('hidden');
    resultEl.classList.add('hidden');
    errorEl.classList.add('hidden');
}

// Count nodes recursively
function countNodes(node) {
    if (!node) return 0;
    let count = 1;
    if (node.children && node.children.length > 0) {
        for (const child of node.children) {
            count += countNodes(child);
        }
    }
    return count;
}
