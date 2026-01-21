/**
 * Chrome Extension - Content Script
 * Injected into web pages to capture DOM and compute styles
 */
/// <reference lib="dom" />

// Listen for messages from the popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'capturePage') {
        try {
            const capturedData = capturePage();
            sendResponse({ success: true, data: capturedData });
        } catch (error) {
            sendResponse({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            });
        }
    }
    return true; // Keep the message channel open for async response
});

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

/**
 * Main function to capture the entire page
 */
function capturePage() {
    const rootElement = document.body;

    // Calculate full page height/width
    const body = document.body;
    const html = document.documentElement;

    const fullHeight = Math.max(
        body.scrollHeight, body.offsetHeight,
        html.clientHeight, html.scrollHeight, html.offsetHeight
    );

    const fullWidth = Math.max(
        body.scrollWidth, body.offsetWidth,
        html.clientWidth, html.scrollWidth, html.offsetWidth
    );

    const capturedPage = {
        url: window.location.href,
        title: document.title,
        viewport: {
            width: fullWidth || window.innerWidth,
            height: fullHeight || window.innerHeight,
        },
        rootNode: parseNode(rootElement),
        assets: captureAssets(),
        fonts: captureFonts(),
        timestamp: Date.now(),
    };

    return capturedPage;
}

/**
 * Recursively parse a DOM node and its children
 */
function parseNode(element: any, depth = 0): ParsedNode | null {
    // Skip certain elements
    const tagName = element.tagName?.toLowerCase() || '';
    const ignoredElements = ['script', 'style', 'meta', 'link', 'title', 'head', 'noscript'];

    if (ignoredElements.includes(tagName)) {
        return null;
    }

    // Maximum depth check
    if (depth > 50) {
        return null;
    }

    // Get computed styles
    const computedStyle = window.getComputedStyle(element);
    const bounds = element.getBoundingClientRect();

    // Build node object
    const node: ParsedNode = {
        id: generateId(),
        type: element.nodeType === 3 ? 'text' : 'element', // Node.TEXT_NODE = 3
        tagName: tagName,
        textContent: element.nodeType === 3 ? element.textContent || '' : getDirectTextContent(element),
        svgString: tagName === 'svg' ? element.outerHTML : undefined,
        imageBase64: tagName === 'img' ? (element as HTMLImageElement).currentSrc : undefined, // Placeholder for actual capture logic below
        bounds: {
            x: bounds.x,
            y: bounds.y,
            width: bounds.width,
            height: bounds.height,
        },
        styles: extractStyles(computedStyle),
        children: [],
        attributes: extractAttributes(element),
    };

    // Re-apply imaging logic if it was in specialized capture
    if (tagName === 'img') {
        node.imageBase64 = getImageData(element as HTMLImageElement) || undefined;
    }

    // Parse children
    const children = Array.from(element.childNodes);
    for (const child of children) {
        if (child.nodeType === 1) { // Node.ELEMENT_NODE = 1
            const parsedChild = parseNode(child, depth + 1);
            if (parsedChild && node.children) {
                node.children.push(parsedChild);
            }
        } else if (child.nodeType === 3) { // Node.TEXT_NODE = 3
            const text = child.textContent?.trim();
            if (text && node.children) {
                // Calculate bounds using Range
                const range = document.createRange();
                range.selectNode(child as Node);
                const rect = range.getBoundingClientRect();

                node.children.push({
                    id: generateId(),
                    type: 'text',
                    tagName: 'text',
                    textContent: text,
                    bounds: {
                        x: rect.x,
                        y: rect.y,
                        width: rect.width,
                        height: rect.height
                    },
                    // Inherit font styles from parent
                    styles: {
                        fontFamily: computedStyle.fontFamily,
                        fontSize: computedStyle.fontSize,
                        fontWeight: computedStyle.fontWeight,
                        lineHeight: computedStyle.lineHeight,
                        color: computedStyle.color,
                        textAlign: computedStyle.textAlign,
                        textTransform: computedStyle.textTransform,
                        letterSpacing: computedStyle.letterSpacing,
                        textDecoration: computedStyle.textDecoration
                    },
                    children: [],
                    attributes: {},
                });
            }
        }
    }

    return node;
}

/**
 * Extract only direct text content (not from children)
 */
function getDirectTextContent(element) {
    let text = '';
    for (const child of element.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            text += child.textContent;
        }
    }
    return text.trim();
}

/**
 * Extract computed styles from element
 */
function extractStyles(computedStyle) {
    return {
        // Layout
        display: computedStyle.display,
        position: computedStyle.position,
        flexDirection: computedStyle.flexDirection,
        justifyContent: computedStyle.justifyContent,
        alignItems: computedStyle.alignItems,
        alignContent: computedStyle.alignContent,
        flexWrap: computedStyle.flexWrap,
        flexGrow: computedStyle.flexGrow,
        flexShrink: computedStyle.flexShrink,
        alignSelf: computedStyle.alignSelf,
        gap: computedStyle.gap,
        rowGap: computedStyle.rowGap,
        columnGap: computedStyle.columnGap,

        // Grid
        gridTemplateColumns: computedStyle.gridTemplateColumns,
        gridTemplateRows: computedStyle.gridTemplateRows,
        gridAutoFlow: computedStyle.gridAutoFlow,

        // Spacing
        padding: {
            top: parseFloat(computedStyle.paddingTop) || 0,
            right: parseFloat(computedStyle.paddingRight) || 0,
            bottom: parseFloat(computedStyle.paddingBottom) || 0,
            left: parseFloat(computedStyle.paddingLeft) || 0,
        },
        margin: {
            top: parseFloat(computedStyle.marginTop) || 0,
            right: parseFloat(computedStyle.marginRight) || 0,
            bottom: parseFloat(computedStyle.marginBottom) || 0,
            left: parseFloat(computedStyle.marginLeft) || 0,
        },

        // Visual
        backgroundColor: computedStyle.backgroundColor,
        color: computedStyle.color,
        opacity: computedStyle.opacity,

        // Typography
        fontSize: computedStyle.fontSize,
        fontFamily: computedStyle.fontFamily,
        fontWeight: computedStyle.fontWeight,
        fontStyle: computedStyle.fontStyle,
        lineHeight: computedStyle.lineHeight,
        letterSpacing: computedStyle.letterSpacing,
        textAlign: computedStyle.textAlign,
        textDecoration: computedStyle.textDecoration,
        textTransform: computedStyle.textTransform,

        // Border
        borderTopWidth: computedStyle.borderTopWidth,
        borderRightWidth: computedStyle.borderRightWidth,
        borderBottomWidth: computedStyle.borderBottomWidth,
        borderLeftWidth: computedStyle.borderLeftWidth,
        borderTopColor: computedStyle.borderTopColor,
        borderRightColor: computedStyle.borderRightColor,
        borderBottomColor: computedStyle.borderBottomColor,
        borderLeftColor: computedStyle.borderLeftColor,
        borderTopLeftRadius: computedStyle.borderTopLeftRadius,
        borderTopRightRadius: computedStyle.borderTopRightRadius,
        borderBottomLeftRadius: computedStyle.borderBottomLeftRadius,
        borderBottomRightRadius: computedStyle.borderBottomRightRadius,
        borderStyle: computedStyle.borderStyle,

        // Effects
        boxShadow: computedStyle.boxShadow,
        filter: computedStyle.filter,
        backdropFilter: computedStyle.backdropFilter,
        transform: computedStyle.transform,

        // Sizing
        width: computedStyle.width,
        height: computedStyle.height,
        minWidth: computedStyle.minWidth,
        minHeight: computedStyle.minHeight,
        maxWidth: computedStyle.maxWidth,
        maxHeight: computedStyle.maxHeight,

        // Overflow
        overflow: computedStyle.overflow,
        overflowX: computedStyle.overflowX,
        overflowY: computedStyle.overflowY,

        // Z-index
        zIndex: computedStyle.zIndex,
    };
}

/**
 * Extract relevant attributes from element
 */
function extractAttributes(element) {
    const attributes = {};

    if (!element.attributes) return attributes;

    for (const attr of element.attributes) {
        // Store useful attributes
        if (['id', 'class', 'name', 'type', 'href', 'src', 'alt', 'title'].includes(attr.name)) {
            attributes[attr.name] = attr.value;
        }
    }

    return attributes;
}

/**
 * Capture all image assets on the page
 */
function captureAssets() {
    const assets = [];

    // Capture images
    const images = document.querySelectorAll('img');
    images.forEach((img) => {
        assets.push({
            type: 'image',
            url: img.src,
            alt: img.alt,
        });
    });

    // Capture SVGs
    const svgs = document.querySelectorAll('svg');
    svgs.forEach((svg) => {
        assets.push({
            type: 'svg',
            url: '',
            dataUrl: new XMLSerializer().serializeToString(svg),
        });
    });

    return assets;
}

/**
 * Capture all fonts used on the page
 */
function captureFonts() {
    const fonts = new Set();

    // Get all elements
    const allElements = document.querySelectorAll('*');
    allElements.forEach((element) => {
        const computedStyle = window.getComputedStyle(element);
        const fontFamily = computedStyle.fontFamily;
        if (fontFamily) {
            fonts.add(fontFamily);
        }
    });

    return Array.from(fonts);
}

/**
 * Generate unique ID for nodes
 */
function generateId() {
    return `node-${Math.random().toString(36).substr(2, 9)}-${Date.now()}`;
}

/**
 * Get base64 image data from img element
 */
function getImageData(img) {
    try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0);
        return canvas.toDataURL('image/png');
    } catch (e) {
        console.warn('Failed to capture image', e);
        return null;
    }
}

console.log('HTML to Figma content script loaded');
