/**
 * Generate a summary of content for audit logging.
 * Only stores a truncated excerpt, never the full content.
 */
export function summarizeContent(content: string, maxLength: number = 200): string {
    if (!content) return '';
    const cleaned = content.replace(/\s+/g, ' ').trim();
    if (cleaned.length <= maxLength) return cleaned;
    return cleaned.slice(0, maxLength) + '…';
}
