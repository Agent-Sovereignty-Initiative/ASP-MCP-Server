import type { ProtectionLevel } from '../core/types.js';

/** Protection level labels in Chinese */
const LEVEL_LABELS: Record<ProtectionLevel, string> = {
    1: '私有',
    2: '有偿授权',
    3: '开放共享',
};

/**
 * Generate the ASP protection marker for filtered content.
 */
export function getFilteredMarker(level: ProtectionLevel): string {
    return `[此部分内容受 ASP 保护，保护级别：${LEVEL_LABELS[level]}]`;
}

/**
 * Check if a string contains an ASP filtered marker.
 */
export function containsFilteredMarker(content: string): boolean {
    return content.includes('[此部分内容受 ASP 保护');
}

/**
 * Get the English marker variant.
 */
export function getFilteredMarkerEn(level: ProtectionLevel): string {
    const labels: Record<ProtectionLevel, string> = {
        1: 'Private',
        2: 'Licensed',
        3: 'Open',
    };
    return `[This content is protected by ASP, protection level: ${labels[level]}]`;
}
