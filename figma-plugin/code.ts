/**
 * Figma Plugin - Main Entry Point
 * Handles plugin lifecycle and coordinates the conversion process
 */

/// <reference path="./globals.d.ts" />

// --------------------------------------------------------------------------
// Types & Interfaces
// --------------------------------------------------------------------------

type PluginMessage = {
    type: 'import-html' | 'import-json' | 'progress' | 'error' | 'complete' | 'cancel';
    data?: any;
};

type CapturedPage = {
    url: string;
    title: string;
    viewport: { width: number; height: number };
    rootNode: ParsedNode;
    assets: any[];
    fonts: string[];
    timestamp: number;
};

interface ParsedNode {
    tagName: string;
    type: string;
    children?: ParsedNode[];
    attributes?: { class?: string;[key: string]: any };
    styles?: { [key: string]: any };
    bounds?: { width: number; height: number; x: number; y: number };
    textContent?: string;
    svgString?: string;
}

interface ComponentGroup {
    signature: string;
    name: string;
    nodes: ParsedNode[];
    masterNode: ParsedNode;
    component?: ComponentNode;
}

// --------------------------------------------------------------------------
// Main Logic
// --------------------------------------------------------------------------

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
async function handleImportJson(data: { json: string }) {
    console.log('[PLUGIN] Starting import...');

    try {
        // Load fonts first
        await loadFonts();

        const capturedPage: CapturedPage = JSON.parse(data.json);
        console.log('[PLUGIN] Parsed page:', capturedPage.title);

        // Component Detection
        console.log('[PLUGIN] Running component detection...');
        const allNodes: ParsedNode[] = [];
        collectNodes(capturedPage.rootNode, allNodes);

        const componentGroups = detectComponents(allNodes);
        console.log(`[PLUGIN] Detected ${componentGroups.length} potential component groups.`);

        if (componentGroups.length > 0) {
            componentGroups.forEach(g => console.log(` - Group: ${g.name} (${g.nodes.length} instances)`));
        }

        // Create container
        const containerFrame = figma.createFrame();
        containerFrame.name = capturedPage.title || 'Imported Design';
        containerFrame.resize(
            capturedPage.viewport.width,
            capturedPage.viewport.height
        );
        containerFrame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        containerFrame.clipsContent = false; // Allow content to overflow

        // CRITICAL: Add to page BEFORE creating nodes so absoluteBoundingBox is valid
        figma.currentPage.appendChild(containerFrame);
        figma.currentPage.selection = [containerFrame];
        figma.viewport.scrollAndZoomIntoView([containerFrame]);

        // Import root node
        if (capturedPage.rootNode) {
            await createNode(capturedPage.rootNode, containerFrame, componentGroups);
        }

        figma.ui.postMessage({
            type: 'complete',
            data: { message: `Import completed! Created ${componentGroups.length} components.` }
        });

    } catch (error) {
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
    } catch (error) {
        console.warn('[PLUGIN] Some fonts failed to load, attempting individual load:', error);
        for (const font of fonts) {
            try {
                await figma.loadFontAsync(font);
            } catch (e) {
                console.warn(`[PLUGIN] Could not load font:`, font, (e as Error).message);
            }
        }
    }
}

/**
 * Create a Figma node from parsed HTML node
 */
async function createNode(
    parsedNode: ParsedNode,
    parent: SceneNode,
    componentGroups: ComponentGroup[] = []
): Promise<SceneNode | null> {
    if (!parsedNode) return null;

    const styles = parsedNode.styles || {};
    const { tagName, bounds, textContent, svgString, children } = parsedNode;

    // Skip hidden elements
    if (styles.display === 'none' || styles.visibility === 'hidden') {
        return null;
    }

    // Check if this node should be a component instance
    const componentInfo = findComponentGroup(parsedNode, componentGroups);
    if (componentInfo && componentInfo.component) {
        try {
            const instance = componentInfo.component.createInstance();
            instance.x = bounds?.x || 0;
            instance.y = bounds?.y || 0;

            // @ts-ignore
            const parentBounds = parent.absoluteBoundingBox;
            if (parentBounds && instance.x) {
                instance.x -= parentBounds.x;
                instance.y -= parentBounds.y;
            }

            if ('appendChild' in parent) {
                (parent as FrameNode).appendChild(instance); // Cast to allow appendChild
            }
            return instance;
        } catch (e) {
            console.warn('Failed to create instance, falling back to regular creation', e);
        }
    }

    let node: SceneNode | null = null;
    let isMasterComponent = componentInfo && componentInfo.nodes[0] === parsedNode;

    // Handle SVG elements
    if (tagName === 'svg' && svgString) {
        try {
            let svg = svgString;
            if (!svg.includes('xmlns=')) {
                svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
            }
            node = figma.createNodeFromSvg(svg);
            node.name = 'SVG Icon';
            if (bounds && bounds.width > 0 && bounds.height > 0) {
                node.resize(bounds.width, bounds.height);
            }
        } catch (err) {
            // console.error('[PLUGIN] SVG error:', err);
            // Fallback: create a rectangle
            node = figma.createRectangle();
            node.name = 'SVG (failed)';
            node.resize(bounds?.width || 10, bounds?.height || 10);
        }
    }
    // Handle text nodes
    else if (textContent && textContent.trim() && (!children || children.length === 0)) {
        node = figma.createText();
        await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
        node.characters = textContent.trim();
        node.name = 'Text';

        // Apply text styling
        applyTextStyles(node as TextNode, styles);
    }
    // Handle regular frames/containers
    else {
        node = figma.createFrame();
        node.name = tagName || 'Frame';

        // Apply frame styling
        applyFrameStyles(node as FrameNode, styles);

        // Apply autolayout if flex container
        if (styles.display === 'flex' || styles.display === 'inline-flex') {
            // applyAutolayout(node as FrameNode, styles); // DISABLED: Causing layout scatter
        }
    }

    if (node) {
        // Set position and size
        if (bounds) {
            let width = bounds.width || 0;
            let height = bounds.height || 0;

            width = Math.max(1, width);
            height = Math.max(1, height);

            let x = bounds.x || 0;
            let y = bounds.y || 0;

            // @ts-ignore
            const parentBounds = parent.absoluteBoundingBox;
            if (parentBounds) {
                x = x - parentBounds.x;
                y = y - parentBounds.y;
            }

            node.x = x;
            node.y = y;

            if (width > 0 && height > 0) {
                if (node.type !== 'TEXT') {
                    node.resize(width, height);
                }
            }
        }

        // Add to parent
        if (parent.type === 'FRAME' || parent.type === 'GROUP' || parent.type === 'SECTION' || parent.type === 'COMPONENT' || parent.type === 'INSTANCE') {
            (parent as FrameNode).appendChild(node);
        }

        // Recursion
        if (children && children.length > 0 &&
            ((node as any).type === 'FRAME' || (node as any).type === 'GROUP' || (node as any).type === 'COMPONENT' || (node as any).type === 'SECTION' || (node as any).type === 'INSTANCE')) {
            for (const child of children) {
                await createNode(child, node as FrameNode, componentGroups);
            }
        }

        // Convert to Component if Master
        if (isMasterComponent && node.type === 'FRAME') {
            const frameNode = node as FrameNode;

            // 1. Create the Master Component (Default location: Current Page)
            const component = figma.createComponent();
            component.name = `Master ${componentInfo!.name}`;
            component.resize(frameNode.width, frameNode.height);

            // Note: We don't set x/y for the master component relative to the parent, 
            // because it lives in isolation (e.g. on the page or a separate page).
            // We can place it somewhere off-screen for now.
            component.x = frameNode.absoluteBoundingBox?.x || 0;
            component.y = (frameNode.absoluteBoundingBox?.y || 0) + 2000; // Offset to avoid overlap

            // Copy properties
            component.fills = frameNode.fills;
            component.strokes = frameNode.strokes;
            component.strokeWeight = frameNode.strokeWeight;
            component.cornerRadius = frameNode.cornerRadius;
            component.layoutMode = frameNode.layoutMode;
            component.primaryAxisAlignItems = frameNode.primaryAxisAlignItems;
            component.counterAxisAlignItems = frameNode.counterAxisAlignItems;
            component.itemSpacing = frameNode.itemSpacing;
            component.paddingLeft = frameNode.paddingLeft;
            component.paddingRight = frameNode.paddingRight;
            component.paddingTop = frameNode.paddingTop;
            component.paddingBottom = frameNode.paddingBottom;

            // Move children to component
            while (frameNode.children.length > 0) {
                component.appendChild(frameNode.children[0]);
            }

            // 2. Create an Instance to replace the original frame
            const instance = component.createInstance();
            instance.name = componentInfo!.name;
            instance.x = frameNode.x;
            instance.y = frameNode.y;
            instance.resize(frameNode.width, frameNode.height);

            // 3. Place Instance in the original Main Tree
            if (parent.type === 'FRAME' || parent.type === 'GROUP' || parent.type === 'SECTION' || parent.type === 'COMPONENT' || parent.type === 'INSTANCE') {
                (parent as FrameNode).appendChild(instance);
            }

            // 4. Cleanup
            frameNode.remove();

            // Save reference
            componentInfo!.component = component;

            return instance;
        }
    }

    return node;
}

function findComponentGroup(node: ParsedNode, groups: ComponentGroup[]) {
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

// --------------------------------------------------------------------------
// Component Detection Logic (Inlined)
// --------------------------------------------------------------------------

function getNodeSignature(node: ParsedNode): string {
    if (!node) return 'null';

    // 1. Tag Name
    let sig = node.tagName || 'DIV';

    // 2. Class Names (Sorted)
    if (node.attributes && node.attributes.class) {
        const classes = node.attributes.class.split(' ')
            .filter(c => c.trim().length > 0)
            .sort()
            .join('.');
        if (classes) {
            sig += `.${classes}`;
        }
    }

    // 3. Size Ratio
    const ratio = node.bounds ? Math.round((node.bounds.width / node.bounds.height) * 10) : 0;
    sig += `|R:${ratio}`;

    // 4. Structure (Children count & types)
    if (node.children && node.children.length > 0) {
        sig += `[${node.children.length}`;
        const childTypes = node.children.slice(0, 3).map(c => c.tagName).join(',');
        sig += `:${childTypes}]`;
    }

    return sig;
}

function detectComponents(nodes: ParsedNode[]): ComponentGroup[] {
    const groups: { [key: string]: ParsedNode[] } = {};

    // 1. Group by Signature
    for (const node of nodes) {
        if (node.type === 'text') continue;
        if (node.type === 'DOCUMENT' || node.type === 'PAGE') continue;

        const signature = getNodeSignature(node);

        if (!groups[signature]) {
            groups[signature] = [];
        }
        groups[signature].push(node);
    }

    // 2. Filter for Threshold
    const potentialComponents: ComponentGroup[] = [];

    for (const [signature, group] of Object.entries(groups)) {
        if (group.length >= 2) {
            const firstNode = group[0];
            const hasComplexity = (firstNode.children && firstNode.children.length > 0) ||
                (firstNode.attributes && firstNode.attributes.class);

            if (hasComplexity) {
                potentialComponents.push({
                    signature: signature,
                    nodes: group,
                    name: generateComponentName(firstNode),
                    masterNode: firstNode
                });
            }
        }
    }

    return potentialComponents;
}

function generateComponentName(node: ParsedNode): string {
    if (node.attributes && node.attributes.class) {
        const classes = node.attributes.class.split(' ');
        const priorityClass = classes.find(c => c.includes('Mui') || c.includes('btn') || c.includes('card'));
        if (priorityClass) {
            return priorityClass.replace(/Mui|root|Base|-/g, '');
        }
        return classes[0];
    }
    return node.tagName;
}

function collectNodes(node: ParsedNode, collection: ParsedNode[]) {
    if (!node) return;
    collection.push(node);
    if (node.children) {
        for (const child of node.children) {
            collectNodes(child, collection);
        }
    }
}

// --------------------------------------------------------------------------
// Styling Helpers
// --------------------------------------------------------------------------

async function applyTextStyles(textNode: TextNode, styles: any) {
    let family = 'Roboto';
    if (styles.fontFamily && styles.fontFamily.includes('Inter')) {
        family = 'Inter';
    }

    const weight = parseInt(styles.fontWeight) || 400;
    let style = 'Regular';

    if (family === 'Inter') {
        if (weight >= 700) style = 'Bold';
        else if (weight >= 600) style = 'SemiBold';
        else if (weight >= 500) style = 'Medium';
    } else {
        if (weight >= 700) style = 'Bold';
        else if (weight >= 500) style = 'Medium';
    }

    try {
        await figma.loadFontAsync({ family, style });
        textNode.fontName = { family, style };
    } catch (e) {
        await figma.loadFontAsync({ family: 'Roboto', style: 'Regular' });
        textNode.fontName = { family: 'Roboto', style: 'Regular' };
    }

    if (styles.fontSize) {
        textNode.fontSize = Math.max(1, parseFloat(styles.fontSize));
    }

    if (styles.color) {
        const color = parseColor(styles.color);
        if (color) {
            textNode.fills = [{ type: 'SOLID', color: { r: color.r, g: color.g, b: color.b } }];
        }
    }

    if (styles.textAlign) {
        const alignMap: { [key: string]: string } = { 'left': 'LEFT', 'center': 'CENTER', 'right': 'RIGHT', 'justify': 'JUSTIFIED' };
        textNode.textAlignHorizontal = (alignMap[styles.textAlign] as "LEFT" | "CENTER" | "RIGHT" | "JUSTIFIED") || 'LEFT';
    }
}

function applyFrameStyles(frame: FrameNode, styles: any) {
    if (styles.backgroundColor) {
        const color = parseColor(styles.backgroundColor);
        if (color && color.a > 0) {
            frame.fills = [{
                type: 'SOLID',
                color: { r: color.r, g: color.g, b: color.b },
                opacity: color.a
            }];
        } else {
            frame.fills = [];
        }
    }

    if (styles.borderRadius) {
        frame.cornerRadius = parseFloat(styles.borderRadius) || 0;
    }
}

function applyAutolayout(frame: FrameNode, styles: any) {
    try {
        const direction = styles.flexDirection || 'row';
        frame.layoutMode = (direction.includes('column')) ? 'VERTICAL' : 'HORIZONTAL';

        if (styles.gap) {
            frame.itemSpacing = parseFloat(styles.gap) || 0;
        }
    } catch (e) {
        // ignore
    }
}

function parseColor(colorStr: string) {
    if (!colorStr) return null;

    // Handle Hex
    if (colorStr.startsWith('#')) {
        const hex = colorStr.substring(1);
        const r = parseInt(hex.substring(0, 2), 16) / 255;
        const g = parseInt(hex.substring(2, 4), 16) / 255;
        const b = parseInt(hex.substring(4, 6), 16) / 255;
        return { r, g, b, a: 1 };
    }

    // Handle RGB / RGBA
    const match = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (match) {
        return {
            r: parseInt(match[1]) / 255,
            g: parseInt(match[2]) / 255,
            b: parseInt(match[3]) / 255,
            a: match[4] ? parseFloat(match[4]) : 1
        };
    }

    // Handle Named Colors (Basic fallback)
    if (colorStr === 'white') return { r: 1, g: 1, b: 1, a: 1 };
    if (colorStr === 'black') return { r: 0, g: 0, b: 0, a: 1 };
    if (colorStr === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };

    return null;
}
