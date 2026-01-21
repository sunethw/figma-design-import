"use strict";
/**
 * Figma Plugin - Main Entry Point
 * Handles plugin lifecycle and coordinates the conversion process
 */
Object.defineProperty(exports, "__esModule", { value: true });
/// <reference path="./globals.d.ts" />
const component_detection_1 = require("./lib/component-detection");
// Show the plugin UI
figma.showUI(__html__, {
    width: 500,
    height: 600,
    title: 'HTML to Figma',
});
// Handle messages from the UI
figma.ui.onmessage = async (msg) => {
    try {
        switch (msg.type) {
            case 'import-json':
                await handleImportJson(msg.data);
                break;
            case 'cancel':
                figma.closePlugin();
                break;
            default:
                console.warn('Unknown message type:', msg.type);
        }
    }
    catch (error) {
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
async function handleImportJson(data) {
    console.log('[PLUGIN] Starting import...');
    try {
        // Load fonts first
        await loadFonts();
        const capturedPage = JSON.parse(data.json);
        console.log('[PLUGIN] Parsed page:', capturedPage.title);
        // Component Detection
        console.log('[PLUGIN] Running component detection...');
        const allNodes = [];
        (0, component_detection_1.collectNodes)(capturedPage.rootNode, allNodes);
        const componentGroups = (0, component_detection_1.detectComponents)(allNodes);
        console.log(`[PLUGIN] Detected ${componentGroups.length} potential component groups.`);
        if (componentGroups.length > 0) {
            componentGroups.forEach(g => console.log(` - Group: ${g.name} (${g.nodes.length} instances)`));
        }
        // Create container
        const containerFrame = figma.createFrame();
        containerFrame.name = capturedPage.title || 'Imported Design';
        containerFrame.resize(capturedPage.viewport.width, capturedPage.viewport.height);
        containerFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        // Import design with component awareness
        if (capturedPage.rootNode) {
            await createNode(capturedPage.rootNode, containerFrame, componentGroups);
        }
        // Add to current page
        figma.currentPage.appendChild(containerFrame);
        figma.currentPage.selection = [containerFrame];
        figma.viewport.scrollAndZoomIntoView([containerFrame]);
        // Send completion message
        figma.ui.postMessage({
            type: 'complete',
            data: {
                message: 'Import completed successfully!',
            },
        });
    }
    catch (error) {
        console.error('[PLUGIN] Import error:', error);
        throw new Error(`Failed to import JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
}
/**
 * Load required fonts
 */
async function loadFonts() {
    const fonts = [
        { family: 'Roboto', style: 'Regular' },
        { family: 'Roboto', style: 'Medium' },
        { family: 'Roboto', style: 'Bold' },
        { family: 'Inter', style: 'Regular' },
        { family: 'Inter', style: 'Medium' },
        { family: 'Inter', style: 'SemiBold' },
        { family: 'Inter', style: 'Bold' }
    ];
    try {
        await Promise.all(fonts.map(font => figma.loadFontAsync(font)));
        console.log('[PLUGIN] All fonts loaded successfully');
    }
    catch (error) {
        console.warn('[PLUGIN] Some fonts failed to load, attempting individual load:', error);
        for (const font of fonts) {
            try {
                await figma.loadFontAsync(font);
            }
            catch (e) {
                console.warn(`[PLUGIN] Could not load font: ${font.family} ${font.style}`);
            }
        }
    }
}
/**
 * Create a Figma node from parsed HTML node
 */
async function createNode(parsedNode, parent, componentGroups = []) {
    if (!parsedNode)
        return null;
    const { tagName, styles, bounds, textContent, children } = parsedNode;
    // Skip hidden elements
    if (styles && (styles.display === 'none' || styles.visibility === 'hidden')) {
        return null;
    }
    // Check if this node belongs to a component group
    const componentInfo = findComponentGroup(parsedNode, componentGroups);
    // If this is an INSTANCE (not the first occurrence)
    if (componentInfo && componentInfo.component) {
        // We already created the master component, create an instance
        const instance = componentInfo.component.createInstance();
        // Position relative to parent
        // (We need to replicate the positioning logic here)
        let x = bounds?.x || 0;
        let y = bounds?.y || 0;
        let width = bounds?.width || 0;
        let height = bounds?.height || 0;
        // Relative position logic
        if (parent.type !== 'PAGE' && parent.type !== 'DOCUMENT') {
            const parentBounds = parent.absoluteBoundingBox;
            if (parentBounds) {
                x = x - parentBounds.x;
                y = y - parentBounds.y;
            }
        }
        instance.x = x;
        instance.y = y;
        // Resize overrides? 
        // Instances usually track master size, but we might need to override if different
        if (width > 0 && height > 0) {
            instance.resize(width, height);
        }
        parent.appendChild(instance);
        return instance;
    }
    // Create new node
    let node = null;
    let isMasterComponent = false;
    // Handle SVG
    if (tagName === 'svg' && parsedNode['svgString']) {
        try {
            let svg = parsedNode['svgString'];
            if (!svg.includes('xmlns=')) {
                svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
            }
            node = figma.createNodeFromSvg(svg);
            node.name = 'SVG Icon';
            if (bounds && bounds.width > 0 && bounds.height > 0) {
                node.resize(bounds.width, bounds.height);
            }
        }
        catch (err) {
            console.error('[PLUGIN] SVG error:', err);
            node = figma.createRectangle();
            node.name = 'SVG (failed)';
        }
    }
    // Handle Text
    else if (textContent && textContent.trim() && (!children || children.length === 0)) {
        const textNode = figma.createText();
        await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
        textNode.characters = textContent.trim();
        textNode.name = 'Text';
        textNode.textAutoResize = 'WIDTH_AND_HEIGHT';
        await applyTextStyles(textNode, styles);
        node = textNode;
    }
    // Handle Frame/Container
    else {
        // If this is a component MASTER (first occurrence), create FRAME first, then convert later?
        // Or create Component straight away?
        // Creating Frame first is safer for recursive logic.
        const frame = figma.createFrame();
        frame.name = tagName || 'Frame';
        applyFrameStyles(frame, styles);
        if (styles && (styles.display === 'flex' || styles.display === 'inline-flex')) {
            applyAutolayout(frame, styles);
        }
        node = frame;
        if (componentInfo && componentInfo.nodes[0] === parsedNode) {
            isMasterComponent = true;
            componentInfo.name = componentInfo.name || 'Component';
            node.name = componentInfo.name; // Temporary name
        }
    }
    if (node) {
        // Positioning Logic (Drift Fix)
        if (bounds) {
            let width = bounds.width || 0;
            let height = bounds.height || 0;
            // Constrain size
            width = Math.max(1, width);
            height = Math.max(1, height);
            let x = bounds.x || 0;
            let y = bounds.y || 0;
            if (parent.type !== 'PAGE' && parent.type !== 'DOCUMENT') {
                const parentBounds = parent.absoluteBoundingBox;
                if (parentBounds) {
                    x = x - parentBounds.x;
                    y = y - parentBounds.y;
                }
            }
            node.x = x;
            node.y = y;
            if (width > 0 && height > 0) {
                if (node.type !== 'TEXT') {
                    node.resize(width, height);
                }
            }
            // Absolute positioning handling...
            if (styles && (styles.position === 'absolute' || styles.position === 'fixed')) {
                if (parent.type === 'FRAME' && parent.layoutMode !== 'NONE') {
                    node.layoutPositioning = 'ABSOLUTE';
                }
            }
        }
        // CRITICAL FIX: Append to parent BEFORE children
        // But if this is going to be a Master Component, we need to handle it carefully.
        // If we convert to Component, logic changes.
        // Let's stick to Frame -> Children -> Convert to Component at the end?
        // No, Component needs to be created.
        if (parent && node) {
            parent.appendChild(node);
        }
        // Recursion
        if (children && children.length > 0 &&
            (node.type === 'FRAME' || node.type === 'GROUP')) {
            for (const child of children) {
                await createNode(child, node, componentGroups);
            }
        }
        // Convert to Component if Master
        if (isMasterComponent && node.type === 'FRAME') {
            const frameNode = node;
            // Create Component from Frame
            const component = figma.createComponent();
            component.name = componentInfo.name;
            component.resize(frameNode.width, frameNode.height);
            component.x = frameNode.x;
            component.y = frameNode.y;
            // Copy properties
            component.fills = frameNode.fills;
            component.strokes = frameNode.strokes;
            component.strokeWeight = frameNode.strokeWeight;
            // ... copy all styles ...
            component.cornerRadius = frameNode.cornerRadius;
            component.layoutMode = frameNode.layoutMode;
            component.primaryAxisAlignItems = frameNode.primaryAxisAlignItems;
            component.counterAxisAlignItems = frameNode.counterAxisAlignItems;
            component.itemSpacing = frameNode.itemSpacing;
            component.paddingLeft = frameNode.paddingLeft;
            component.paddingRight = frameNode.paddingRight;
            component.paddingTop = frameNode.paddingTop;
            component.paddingBottom = frameNode.paddingBottom;
            // Move children
            // iterating backwards or clone? 
            // frameNode.children is live.
            for (const child of frameNode.children) {
                component.appendChild(child);
            }
            // Replace frame in parent
            parent.appendChild(component);
            frameNode.remove();
            // Save reference
            componentInfo.component = component;
            return component;
        }
    }
    return node;
}
function findComponentGroup(node, groups) {
    for (const group of groups) {
        if (group.nodes.includes(node)) {
            return {
                groupInfo: group,
                nodes: group.nodes,
                name: group.name,
                component: group.component
            };
        }
    }
    return null;
}
/**
 * Apply text styles
 */
async function applyTextStyles(textNode, styles) {
    let family = 'Roboto';
    if (styles.fontFamily && styles.fontFamily.includes('Inter')) {
        family = 'Inter';
    }
    const weight = parseInt(styles.fontWeight) || 400;
    let style = 'Regular';
    if (family === 'Inter') {
        if (weight >= 700)
            style = 'Bold';
        else if (weight >= 600)
            style = 'SemiBold';
        else if (weight >= 500)
            style = 'Medium';
    }
    else {
        if (weight >= 700)
            style = 'Bold';
        else if (weight >= 500)
            style = 'Medium';
    }
    try {
        await figma.loadFontAsync({ family, style });
        textNode.fontName = { family, style };
    }
    catch (e) {
        await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
        textNode.fontName = { family: 'Roboto', style: 'Regular' };
    }
    if (styles.fontSize) {
        textNode.fontSize = Math.max(1, parseFloat(styles.fontSize));
    }
    // Color
    if (styles.color) {
        const color = parseColor(styles.color);
        if (color) {
            textNode.fills = [{ type: 'SOLID', color: { r: color.r, g: color.g, b: color.b } }];
        }
    }
    // Align
    if (styles.textAlign) {
        const alignMap = { 'left': 'LEFT', 'center': 'CENTER', 'right': 'RIGHT', 'justify': 'JUSTIFIED' };
        textNode.textAlignHorizontal = alignMap[styles.textAlign] || 'LEFT';
    }
}
/**
 * Apply frame styles
 */
function applyFrameStyles(frame, styles) {
    if (styles.backgroundColor) {
        const color = parseColor(styles.backgroundColor);
        if (color && color.a > 0) {
            frame.fills = [{
                    type: 'SOLID',
                    color: { r: color.r, g: color.g, b: color.b },
                    opacity: color.a
                }];
        }
        else {
            frame.fills = [];
        }
    }
    if (styles.borderRadius) {
        frame.cornerRadius = parseFloat(styles.borderRadius) || 0;
    }
}
/**
 * Apply autolayout
 */
function applyAutolayout(frame, styles) {
    try {
        const direction = styles.flexDirection || 'row';
        frame.layoutMode = (direction.includes('column')) ? 'VERTICAL' : 'HORIZONTAL';
        if (styles.gap) {
            frame.itemSpacing = parseFloat(styles.gap) || 0;
        }
        if (styles.padding) {
            // simplified padding
            // Note: styles.padding might be string "10px" or object
        }
    }
    catch (e) {
        // ignore
    }
}
function parseColor(colorStr) {
    if (!colorStr)
        return null;
    const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (match) {
        return {
            r: parseInt(match[1]) / 255,
            g: parseInt(match[2]) / 255,
            b: parseInt(match[3]) / 255,
            a: 1 // TODO: parse alpha
        };
    }
    return null;
}
