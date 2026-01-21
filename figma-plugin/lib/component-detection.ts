/**
 * Component Detection Engine
 * analyzes nodes to find repeating patterns based on structure and styling.
 */

// Define types for our parsed nodes
export interface ParsedNode {
    tagName: string;
    type: string;
    children?: ParsedNode[];
    attributes?: { class?: string;[key: string]: any };
    styles?: { [key: string]: any };
    bounds?: { width: number; height: number; x: number; y: number };
    textContent?: string;
}

export interface ComponentGroup {
    signature: string;
    name: string;
    nodes: ParsedNode[];
    masterNode: ParsedNode;
    component?: ComponentNode; // Reference to created Figma component
}

/**
 * Generate a unique signature for a node
 */
export function getNodeSignature(node: ParsedNode): string {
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

/**
 * Detects potential components from a flat list of nodes.
 */
export function detectComponents(nodes: ParsedNode[]): ComponentGroup[] {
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

/**
 * Generate a human-readable name
 */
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

export function collectNodes(node: ParsedNode, collection: ParsedNode[]) {
    if (!node) return;
    collection.push(node);
    if (node.children) {
        for (const child of node.children) {
            collectNodes(child, collection);
        }
    }
}
