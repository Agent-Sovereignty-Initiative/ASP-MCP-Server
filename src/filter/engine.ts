import type { FilterRule, FilterResult, ProtectionLevel } from '../core/types.js';
import { getRulesForLevel } from './rules.js';
import { getFilteredMarker } from './markers.js';
import { readFileSync, existsSync } from 'node:fs';

/**
 * The ASP Context Filter Engine.
 * Filters outgoing content based on protection level rules.
 */
export class FilterEngine {
    private customRules: FilterRule[] | undefined;

    /**
     * @param filterRulesPath Optional path to a user-defined filter rules JSON file.
     */
    constructor(filterRulesPath?: string) {
        if (filterRulesPath && existsSync(filterRulesPath)) {
            try {
                const raw = readFileSync(filterRulesPath, 'utf-8');
                this.customRules = JSON.parse(raw) as FilterRule[];
            } catch {
                // Silently ignore invalid custom rules file — fall back to defaults
                this.customRules = undefined;
            }
        }
    }

    /**
     * Filter content according to the given protection level.
     *
     * Level 3 (Open) returns content unmodified.
     * Level 2 (Licensed) removes implementation details.
     * Level 1 (Private) aggressively removes reasoning, methodology, data sources.
     */
    filter(content: string, protectionLevel: ProtectionLevel): FilterResult {
        const originalLength = content.length;

        // Level 3: no filtering
        if (protectionLevel === 3) {
            return {
                filtered_content: content,
                original_length: originalLength,
                filtered_length: originalLength,
                fields_removed: [],
                protection_applied: 3,
            };
        }

        const rules = getRulesForLevel(protectionLevel, this.customRules);
        const fieldsRemoved: string[] = [];
        let filtered = content;

        for (const rule of rules) {
            const before = filtered;
            filtered = this.applyRule(filtered, rule, protectionLevel);
            if (filtered !== before) {
                fieldsRemoved.push(rule.id);
            }
        }

        // If something was filtered and content changed, ensure the marker is present
        if (fieldsRemoved.length > 0 && filtered !== content) {
            const marker = getFilteredMarker(protectionLevel);
            // Collapse multiple consecutive markers into one
            const markerEscaped = marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            filtered = filtered.replace(
                new RegExp(`(${markerEscaped}\\s*){2,}`, 'g'),
                marker + '\n',
            );
            // Trim excessive whitespace
            filtered = filtered.replace(/\n{3,}/g, '\n\n').trim();
        }

        return {
            filtered_content: filtered,
            original_length: originalLength,
            filtered_length: filtered.length,
            fields_removed: fieldsRemoved,
            protection_applied: protectionLevel,
        };
    }

    /**
     * Apply a single filter rule to content.
     */
    private applyRule(
        content: string,
        rule: FilterRule,
        level: ProtectionLevel,
    ): string {
        const replacement = rule.replacement ?? getFilteredMarker(level);

        switch (rule.type) {
            case 'pattern':
                return this.applyPatternRule(content, rule, replacement);
            case 'keyword':
                return this.applyKeywordRule(content, rule, replacement);
            case 'structural':
                return this.applyStructuralRule(content, rule, replacement);
            default:
                return content;
        }
    }

    /**
     * Pattern-based rule: match regex and replace matching lines/segments.
     */
    private applyPatternRule(
        content: string,
        rule: FilterRule,
        replacement: string,
    ): string {
        if (!rule.pattern) return content;

        try {
            const regex = new RegExp(rule.pattern, 'gim');
            // Process line by line to avoid over-matching across paragraphs
            const lines = content.split('\n');
            const filtered = lines.map((line) => {
                if (regex.test(line)) {
                    regex.lastIndex = 0; // Reset for next test
                    if (rule.action === 'remove') {
                        return replacement;
                    } else if (rule.action === 'redact') {
                        return line.replace(regex, replacement);
                    }
                }
                regex.lastIndex = 0;
                return line;
            });
            return filtered.join('\n');
        } catch {
            // Invalid regex — skip rule
            return content;
        }
    }

    /**
     * Keyword-based rule: remove lines containing any of the keywords.
     */
    private applyKeywordRule(
        content: string,
        rule: FilterRule,
        replacement: string,
    ): string {
        if (!rule.keywords || rule.keywords.length === 0) return content;

        const lines = content.split('\n');
        const filtered = lines.map((line) => {
            const lower = line.toLowerCase();
            const matched = rule.keywords!.some((kw) => lower.includes(kw.toLowerCase()));
            if (matched) {
                return rule.action === 'remove' ? replacement : line;
            }
            return line;
        });
        return filtered.join('\n');
    }

    /**
     * Structural rule: attempt to parse as JSON and remove specified fields.
     */
    private applyStructuralRule(
        content: string,
        rule: FilterRule,
        replacement: string,
    ): string {
        if (!rule.fields || rule.fields.length === 0) return content;

        try {
            const obj = JSON.parse(content);
            for (const field of rule.fields) {
                const parts = field.split('.');
                let target = obj;
                for (let i = 0; i < parts.length - 1; i++) {
                    target = target?.[parts[i]];
                }
                if (target && parts[parts.length - 1] in target) {
                    target[parts[parts.length - 1]] = replacement;
                }
            }
            return JSON.stringify(obj, null, 2);
        } catch {
            // Not valid JSON — skip structural filtering
            return content;
        }
    }
}
