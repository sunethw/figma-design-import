/**
 * Figma Plugin - Main Entry Point
 * Handles plugin lifecycle and coordinates the conversion process
 */

/// <reference path="./globals.d.ts" />

// Inline type definitions (to avoid import/export in compiled code)
type PluginMessage = {
    type: 'import-html' | 'import-json' | 'progress' | 'error' | 'complete' | 'cancel';
    data?: any;
};

type ConversionOptions = {
    enableAutolayout: boolean;
    detectComponents: boolean;
    generateVariants: boolean;
    componentThreshold: number;
    skipHiddenElements: boolean;
    maxDepth?: number;
};

type CapturedPage = {
    url: string;
    title: string;
    viewport: { width: number; height: number };
    rootNode: any;
    assets: any[];
    fonts: string[];
    timestamp: number;
};

// Show the plugin UI
figma.showUI(__html__, {
    width: 500,
    height: 600,
    title: 'HTML to Figma',
});

// Handle messages from the UI
figma.ui.onmessage = async (msg: PluginMessage) => {
    try {
        switch (msg.type) {
            case 'import-json':
                await handleImportJson(msg.data);
                break;

            case 'import-html':
                await handleImportHtml(msg.data);
                break;

            case 'cancel':
                figma.closePlugin();
                break;

            default:
                console.warn('Unknown message type:', msg.type);
        }
    } catch (error) {
        figma.ui.postMessage({
            type: 'error',
            data: {
                message: error instanceof Error ? error.message : 'An unknown error occurred',
                stack: error instanceof Error ? error.stack : undefined,
            },
        });
    }
};

/**
 * Handle JSON import from Chrome extension
 */
async function handleImportJson(data: { json: string; options: ConversionOptions }) {
    try {
        const capturedPage: CapturedPage = JSON.parse(data.json);

        // Send progress update
        figma.ui.postMessage({
            type: 'progress',
            data: {
                currentNode: 0,
                totalNodes: countNodes(capturedPage.rootNode),
                currentPhase: 'parsing',
                message: 'Parsing HTML structure...',
            },
        });

        // Create a new frame to hold the imported design
        const containerFrame = figma.createFrame();
        containerFrame.name = capturedPage.title || 'Imported Design';
        containerFrame.resize(capturedPage.viewport.width, capturedPage.viewport.height);
        containerFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];

        // Import the design
        await importNode(capturedPage.rootNode, containerFrame, data.options);

        // Add to current page
        figma.currentPage.appendChild(containerFrame);
        figma.currentPage.selection = [containerFrame];
        figma.viewport.scrollAndZoomIntoView([containerFrame]);

        // Send completion message
        figma.ui.postMessage({
            type: 'complete',
            data: {
                message: 'Import completed successfully!',
                nodesCreated: countNodes(capturedPage.rootNode),
            },
        });

    } catch (error) {
        throw new Error(`Failed to import JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}

/**
 * Handle direct HTML import (fallback method)
 */
async function handleImportHtml(data: { html: string; options: ConversionOptions }) {
    // TODO: Implement HTML parsing
    // For now, show an error directing users to use the Chrome extension
    figma.ui.postMessage({
        type: 'error',
        data: {
            message: 'Direct HTML import is not yet implemented. Please use the Chrome extension to capture pages.',
        },
    });
}

/**
 * Recursively import a parsed node and its children
 */
async function importNode(
    parsedNode: any,
    parentNode: FrameNode | GroupNode,
    options: ConversionOptions,
    depth: number = 0
): Promise<void> {
    // Skip if max depth exceeded
    if (options.maxDepth && depth > options.maxDepth) {
        return;
    }

    // Skip hidden elements if option is enabled
    if (options.skipHiddenElements && isHidden(parsedNode)) {
        return;
    }

    // TODO: Implement actual node creation
    // This is a placeholder that will be implemented in the next phase

    console.log(`Importing node: ${parsedNode.tagName} at depth ${depth}`);

    // Recursively import children
    if (parsedNode.children && parsedNode.children.length > 0) {
        for (const child of parsedNode.children) {
            await importNode(child, parentNode, options, depth + 1);
        }
    }
}

/**
 * Check if a node is hidden (display: none or visibility: hidden)
 */
function isHidden(node: any): boolean {
    const styles = node.styles;
    return styles.display === 'none' || styles.visibility === 'hidden' || styles.opacity === '0';
}

/**
 * Count total nodes in the tree (for progress tracking)
 */
function countNodes(node: any): number {
    if (!node) return 0;

    let count = 1;
    if (node.children && node.children.length > 0) {
        for (const child of node.children) {
            count += countNodes(child);
        }
    }
    return count;
}
