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
    id: string;
    tagName: string;
    type: string;
    children?: ParsedNode[];
    attributes?: { [key: string]: any };
    styles?: { [key: string]: any };
    bounds?: { width: number; height: number; x: number; y: number };
    textContent?: string;
    svgString?: string;
    imageBase64?: string;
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
        const width = 1512;
        const height = Math.max(capturedPage.viewport.height, capturedPage.rootNode?.bounds?.height || 0);
        containerFrame.resize(width, height);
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
    componentGroups: ComponentGroup[] = [],
    inComponentDefinition: boolean = false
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

    // Component Group lookup
    const signature = getNodeSignature(parsedNode);
    const componentGroup = componentGroups.find(g => g.signature === signature);
    const isMasterNode = componentGroup && componentGroup.masterNode.id === parsedNode.id;
    const hasExistingComponent = componentGroup && componentGroup.component;

    // Handle Instances (If we already have a master component for this signature)
    if (componentGroup && hasExistingComponent && !isMasterNode) {
        try {
            const instance = componentGroup.component!.createInstance();
            instance.name = `${componentGroup.name} (Instance)`;

            // Position instance
            if (bounds) {
                instance.x = Math.round(bounds.x - (parent as any).x || 0);
                instance.y = Math.round(bounds.y - (parent as any).y || 0);
            }

            // TODO: Apply content overrides (Text, Images)
            // findAndApplyOverrides(instance, parsedNode);

            (parent as FrameNode).appendChild(instance);
            return instance;
        } catch (e) {
            console.warn('[PLUGIN] Instance creation failed, falling back to frame:', e);
        }
    }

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
    // Handle Image elements
    else if ((tagName === 'img' || tagName === 'IMG') && (parsedNode as any).imageBase64) {
        try {
            const base64: string = (parsedNode as any).imageBase64;
            // Clean base64 string
            const data = base64.includes(',') ? base64.split(',')[1] : base64;
            const image = figma.createImage(figma.base64Decode(data));

            node = figma.createRectangle();
            node.name = 'Image';
            if (bounds) node.resize(bounds.width, bounds.height);
            node.fills = [{
                type: 'IMAGE',
                imageHash: image.hash,
                scaleMode: 'FILL'
            }];
        } catch (e) {
            console.warn('Failed to create image', e);
            node = figma.createRectangle();
            node.name = 'Image (failed)';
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
        // Pruning Logic: Remove unnecessary wrapper divs
        const hasVisuals = (styles.backgroundColor && styles.backgroundColor !== 'transparent' && styles.backgroundColor !== 'rgba(0, 0, 0, 0)') ||
            (parseFloat(styles.borderWidth || '0') > 0) ||
            styles.boxShadow ||
            styles.backgroundImage;

        const isSemantic = ['SECTION', 'NAV', 'HEADER', 'FOOTER', 'MAIN', 'ARTICLE', 'ASIDE', 'UL', 'LI', 'BUTTON', 'A'].includes(tagName.toUpperCase());
        const hasId = parsedNode.attributes && parsedNode.attributes.id;
        const isLayoutContainer = styles.display === 'flex' || styles.display === 'inline-flex' || styles.display === 'grid' || styles.display === 'inline-grid';
        const hasPadding = styles.padding && (styles.padding.top > 0 || styles.padding.right > 0 || styles.padding.bottom > 0 || styles.padding.left > 0);

        // If it's a generic div with no visuals, no ID, no semantic tag, no layout info, no padding, and has children, prune it (flatten)
        if (!hasVisuals && !isSemantic && !hasId && !isMasterNode && !isMasterComponent && !isLayoutContainer && !hasPadding && tagName.toLowerCase() === 'div' && children && children.length > 0) {
            // Flatten: Create children directly into parent
            for (const child of children) {
                await createNode(child, parent, componentGroups, inComponentDefinition);
            }
            return null;
        }

        // Create Frame (will be converted to master component later if applicable)
        node = figma.createFrame();

        node.name = getLayerName(parsedNode);

        // Apply frame styling
        applyFrameStyles(node as FrameNode, styles);

        // Clip Content Handling
        if (styles.overflow === 'hidden' || styles.overflowX === 'hidden' || styles.overflowY === 'hidden') {
            (node as FrameNode).clipsContent = true;
        } else {
            (node as FrameNode).clipsContent = false;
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

            // Auto Layout constraints disabled for stability
            // if (parent.type === 'FRAME' && (parent as FrameNode).layoutMode !== 'NONE') {
            //     applyChildConstraints(node, styles, parent as FrameNode);
            // }
        }

        // Recursion
        if (children && children.length > 0 &&
            ((node as any).type === 'FRAME' || (node as any).type === 'GROUP' || (node as any).type === 'COMPONENT' || (node as any).type === 'SECTION' || (node as any).type === 'INSTANCE')) {
            const nextInComponentDefinition = inComponentDefinition || ((node as any).type === 'COMPONENT');
            for (const child of children) {
                await createNode(child, node as FrameNode, componentGroups, nextInComponentDefinition);
            }
        }

        // Convert to Component if Master (and NOT already in a component definition)
        if (isMasterComponent && node.type === 'FRAME' && !inComponentDefinition) {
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
            .filter((c: string) => c.trim().length > 0)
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
        if (node.tagName === 'text' || node.tagName === 'TEXT') continue;
        // Ignore very large nodes or the root
        if (node.bounds && (node.bounds.width > 1200 || node.bounds.height > 1200)) continue;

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
    return getLayerName(node);
}

function getLayerName(node: ParsedNode): string {
    let name = '';

    if (node.attributes) {
        if (node.attributes.id) {
            name = node.attributes.id;
        } else if (node.attributes.class) {
            const classes = node.attributes.class.split(' ');
            // Filter for meaningful names
            const semantic = classes.find((c: string) =>
                !c.startsWith('css-') && !c.startsWith('mui-') && c.length > 2
            );
            if (semantic) name = semantic;
        }
    }

    if (!name) {
        name = node.tagName.toLowerCase();
    }

    // Clean up name (CamelCase or Title Case)
    // Replace hyphens/underscores with spaces and capitalize
    return name.replace(/[-_]/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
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
    } else if (styles.borderTopLeftRadius) {
        // Fallback to specific corners if general missing
        // For simplicity in this V1 fix, taking the first non-zero or max
        const r = parseFloat(styles.borderTopLeftRadius) || 0;
        frame.cornerRadius = r;
    }

    // Border Handling
    if (styles.borderStyle && styles.borderStyle !== 'none' && styles.borderStyle !== 'hidden') {
        const width = parseFloat(styles.borderTopWidth || styles.borderWidth || '0');
        if (width > 0) {
            frame.strokeWeight = width;

            const borderColor = parseColor(styles.borderTopColor || styles.borderColor || '#000000');
            if (borderColor) {
                frame.strokes = [{
                    type: 'SOLID',
                    color: { r: borderColor.r, g: borderColor.g, b: borderColor.b },
                    opacity: borderColor.a || 1
                }];
            }

            if (styles.borderStyle === 'dashed') {
                frame.dashPattern = [width * 3, width * 3]; // Approximation
            } else if (styles.borderStyle === 'dotted') {
                frame.dashPattern = [width, width];
            }
        }
    }

    // Auto Layout Handling (Disabled for stabilization)
    // applyAutoLayout(frame, styles);
}

function applyChildConstraints(node: SceneNode, styles: any, parent: FrameNode) {
    if (parent.layoutMode === 'NONE') return;

    try {
        // Absolute Positioning
        if (styles.position === 'absolute') {
            (node as any).layoutPositioning = 'ABSOLUTE';
        }

        // Flex Grow -> layoutGrow
        const flexGrow = parseFloat(styles.flexGrow) || 0;
        if (flexGrow > 0) {
            (node as any).layoutGrow = 1;
        } else {
            (node as any).layoutGrow = 0;
        }

        // Align Self -> layoutAlign
        const alignSelf = styles.alignSelf || 'auto';
        if (alignSelf === 'stretch') {
            (node as any).layoutAlign = 'STRETCH';
        } else if (alignSelf === 'center') {
            (node as any).layoutAlign = 'CENTER';
        } else if (alignSelf === 'flex-start' || alignSelf === 'start') {
            (node as any).layoutAlign = 'MIN';
        } else if (alignSelf === 'flex-end' || alignSelf === 'end') {
            (node as any).layoutAlign = 'MAX';
        } else {
            // Improved Stretch Detection:
            // Compare child width/height with parent's available space
            const parentInnerWidth = parent.width - parent.paddingLeft - parent.paddingRight;
            const parentInnerHeight = parent.height - parent.paddingTop - parent.paddingBottom;

            const isFullWidth = Math.abs((node as any).width - parentInnerWidth) < 2;
            const isFullHeight = Math.abs((node as any).height - parentInnerHeight) < 2;

            if (parent.layoutMode === 'VERTICAL' && (styles.width === '100%' || isFullWidth)) {
                (node as any).layoutAlign = 'STRETCH';
            } else if (parent.layoutMode === 'HORIZONTAL' && (styles.height === '100%' || isFullHeight)) {
                (node as any).layoutAlign = 'STRETCH';
            } else {
                (node as any).layoutAlign = 'INHERIT';
            }
        }

    } catch (e) {
        // Ignore errors for individual nodes
    }
}

function applyAutoLayout(frame: FrameNode, styles: any) {
    const isFlex = styles.display === 'flex' || styles.display === 'inline-flex';
    const isGrid = styles.display === 'grid' || styles.display === 'inline-grid';

    if (!isFlex && !isGrid) return;

    try {
        // Enforce Auto Layout
        const direction = styles.flexDirection || 'row';
        frame.layoutMode = direction.includes('column') ? 'VERTICAL' : 'HORIZONTAL';

        // Padding
        if (styles.padding) {
            frame.paddingTop = Math.max(0, parseFloat(styles.padding.top) || 0);
            frame.paddingRight = Math.max(0, parseFloat(styles.padding.right) || 0);
            frame.paddingBottom = Math.max(0, parseFloat(styles.padding.bottom) || 0);
            frame.paddingLeft = Math.max(0, parseFloat(styles.padding.left) || 0);
        }

        // Gap / Spacing
        if (styles.gap && styles.gap !== 'normal') {
            frame.itemSpacing = parseFloat(styles.gap) || 0;
        } else if (frame.layoutMode === 'VERTICAL' && styles.rowGap && styles.rowGap !== 'normal') {
            frame.itemSpacing = parseFloat(styles.rowGap) || 0;
        } else if (frame.layoutMode === 'HORIZONTAL' && styles.columnGap && styles.columnGap !== 'normal') {
            frame.itemSpacing = parseFloat(styles.columnGap) || 0;
        }

        // Wrap
        if (styles.flexWrap === 'wrap') {
            (frame as any).layoutWrap = 'WRAP';
        }

        // Alignment - Primary Axis
        const justify = styles.justifyContent || 'flex-start';
        if (justify === 'center') {
            frame.primaryAxisAlignItems = 'CENTER';
        } else if (justify === 'flex-end' || justify === 'end') {
            frame.primaryAxisAlignItems = 'MAX';
        } else if (justify === 'space-between') {
            frame.primaryAxisAlignItems = 'SPACE_BETWEEN';
        } else {
            frame.primaryAxisAlignItems = 'MIN';
        }

        // Alignment - Counter Axis
        const align = styles.alignItems || 'flex-start';
        if (align === 'center') {
            frame.counterAxisAlignItems = 'CENTER';
        } else if (align === 'flex-end' || align === 'end') {
            frame.counterAxisAlignItems = 'MAX';
        } else if (align === 'stretch') {
            // Stretch is handled via counterAxisSizingMode = 'FIXED' and children layoutAlign = 'STRETCH'
            // In Figma, counterAxisAlignItems doesn't have 'STRETCH', it's usually handled by children.
            frame.counterAxisAlignItems = 'MIN';
        } else {
            frame.counterAxisAlignItems = 'MIN';
        }

        // Handle sizing constraints for children in future steps
        // For now, setting layoutAlign/layoutGrow requires access to the children nodes
        // which is handled during recursion in createNode.

    } catch (e) {
        console.warn('[PLUGIN] Auto Layout Error:', e);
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
