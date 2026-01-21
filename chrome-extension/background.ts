/**
 * Chrome Extension - Background Service Worker
 * Handles extension lifecycle and background tasks
 */

chrome.runtime.onInstalled.addListener(() => {
    console.log('HTML to Figma extension installed');
});

// Handle messages from popup or content scripts
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    console.log('Background received message:', request);
    return true;
});
