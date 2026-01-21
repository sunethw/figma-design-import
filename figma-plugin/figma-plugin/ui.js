"use strict";
/**
 * Figma Plugin UI Logic
 * Handles user interactions and communicates with the main plugin code
 */
// Get DOM elements
const inputTextarea = document.getElementById('input');
const importButton = document.getElementById('import');
const cancelButton = document.getElementById('cancel');
const progressContainer = document.getElementById('progress');
const progressBar = document.getElementById('progressBar');
const progressMessage = document.getElementById('progressMessage');
const errorContainer = document.getElementById('error');
const successContainer = document.getElementById('success');
// Option checkboxes
const enableAutolayoutCheckbox = document.getElementById('enableAutolayout');
const detectComponentsCheckbox = document.getElementById('detectComponents');
const generateVariantsCheckbox = document.getElementById('generateVariants');
const skipHiddenCheckbox = document.getElementById('skipHidden');
// Event listeners
importButton.addEventListener('click', handleImport);
cancelButton.addEventListener('click', handleCancel);
// Listen for messages from the main plugin code
window.onmessage = (event) => {
    const msg = event.data.pluginMessage;
    switch (msg.type) {
        case 'progress':
            handleProgress(msg.data);
            break;
        case 'error':
            handleError(msg.data);
            break;
        case 'complete':
            handleComplete(msg.data);
            break;
    }
};
/**
 * Handle import button click
 */
function handleImport() {
    const input = inputTextarea.value.trim();
    if (!input) {
        showError('Please paste JSON or HTML data first.');
        return;
    }
    // Hide previous messages
    hideMessages();
    // Disable buttons
    importButton.disabled = true;
    cancelButton.disabled = true;
    // Get options
    const options = {
        enableAutolayout: enableAutolayoutCheckbox.checked,
        detectComponents: detectComponentsCheckbox.checked,
        generateVariants: generateVariantsCheckbox.checked,
        skipHiddenElements: skipHiddenCheckbox.checked,
        componentThreshold: 3,
        maxDepth: 50,
    };
    // Try to parse as JSON first
    try {
        JSON.parse(input);
        // Valid JSON - send to plugin
        parent.postMessage({
            pluginMessage: {
                type: 'import-json',
                data: {
                    json: input,
                    options,
                },
            },
        }, '*');
    }
    catch (e) {
        // Not valid JSON - assume it's HTML
        parent.postMessage({
            pluginMessage: {
                type: 'import-html',
                data: {
                    html: input,
                    options,
                },
            },
        }, '*');
    }
}
/**
 * Handle cancel button click
 */
function handleCancel() {
    parent.postMessage({
        pluginMessage: {
            type: 'cancel',
        },
    }, '*');
}
/**
 * Handle progress updates from plugin
 */
function handleProgress(data) {
    progressContainer.classList.add('visible');
    const percentage = Math.round((data.currentNode / data.totalNodes) * 100);
    progressBar.style.width = `${percentage}%`;
    progressMessage.textContent = `${data.message} (${data.currentNode}/${data.totalNodes} nodes)`;
}
/**
 * Handle error from plugin
 */
function handleError(data) {
    showError(data.message);
    // Re-enable buttons
    importButton.disabled = false;
    cancelButton.disabled = false;
    // Hide progress
    progressContainer.classList.remove('visible');
}
/**
 * Handle completion from plugin
 */
function handleComplete(data) {
    showSuccess(`✓ ${data.message} (${data.nodesCreated} nodes created)`);
    // Re-enable buttons
    importButton.disabled = false;
    cancelButton.disabled = false;
    // Hide progress
    progressContainer.classList.remove('visible');
    // Clear input
    inputTextarea.value = '';
}
/**
 * Show error message
 */
function showError(message) {
    errorContainer.textContent = message;
    errorContainer.classList.add('visible');
}
/**
 * Show success message
 */
function showSuccess(message) {
    successContainer.textContent = message;
    successContainer.classList.add('visible');
}
/**
 * Hide all messages
 */
function hideMessages() {
    errorContainer.classList.remove('visible');
    successContainer.classList.remove('visible');
    progressContainer.classList.remove('visible');
}
