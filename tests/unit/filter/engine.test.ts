import { describe, it, expect } from 'vitest';
import { FilterEngine } from '../../../src/filter/engine.js';

describe('FilterEngine', () => {
    const engine = new FilterEngine();

    describe('Level 3 (Open) — no filtering', () => {
        it('should return content unchanged', () => {
            const content = '因为我使用了回归分析方法，所以结论是正确的。';
            const result = engine.filter(content, 3);
            expect(result.filtered_content).toBe(content);
            expect(result.fields_removed).toEqual([]);
            expect(result.protection_applied).toBe(3);
        });
    });

    describe('Level 1 (Private) — aggressive filtering', () => {
        it('should remove Chinese reasoning steps (因为…所以…)', () => {
            const content = '因为市场数据表明趋势向上，所以我们建议增持。\n最终结论：增持。';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('因为');
            expect(result.filtered_content).toContain('最终结论');
            expect(result.fields_removed.length).toBeGreaterThan(0);
        });

        it('should remove Chinese sequential steps (首先…然后…)', () => {
            const content = '首先分析基本面，然后进行技术分析。\n结论是买入。';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('首先');
            expect(result.filtered_content).toContain('结论是买入');
        });

        it('should remove Chinese methodology descriptions', () => {
            const content = '我使用了蒙特卡洛模拟方法来验证结果。\n结果为 95%。';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('使用了');
            expect(result.filtered_content).toContain('结果为 95%');
        });

        it('should remove Chinese data source references', () => {
            const content = '数据来自内部数据库系统。\n分析完成。';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('数据来自');
            expect(result.filtered_content).toContain('分析完成');
        });

        it('should remove English reasoning steps', () => {
            const content = 'My reasoning is that the data supports this conclusion.\nConclusion: proceed.';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('My reasoning is');
            expect(result.filtered_content).toContain('Conclusion: proceed');
        });

        it('should remove English sequential steps', () => {
            const content = 'Step 1: Analyze the data.\nStep 2: Build the model.\nResult: 95% accuracy.';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('Step 1');
            expect(result.filtered_content).toContain('Result: 95% accuracy');
        });

        it('should remove English methodology', () => {
            const content = 'The approach involves gradient descent optimization.\nAccuracy: 98%.';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).not.toContain('approach involves');
            expect(result.filtered_content).toContain('Accuracy: 98%');
        });

        it('should include ASP protection marker', () => {
            const content = '因为数据支持，所以结论正确。';
            const result = engine.filter(content, 1);
            expect(result.filtered_content).toContain('ASP 保护');
        });

        it('should not damage content that is purely conclusions', () => {
            const content = '最终分析结果：营收增长 15%，利润率 8.5%。';
            const result = engine.filter(content, 1);
            // This content has no reasoning patterns — should pass through
            expect(result.filtered_content).toContain('营收增长');
        });

        it('should not damage empty content', () => {
            const result = engine.filter('', 1);
            expect(result.filtered_content).toBe('');
            expect(result.fields_removed).toEqual([]);
        });
    });

    describe('Level 2 (Licensed) — moderate filtering', () => {
        it('should remove implementation details in Chinese', () => {
            const content = '具体实现：使用了 XGBoost 模型，参数为 max_depth=6。\n使用了回归分析方法。\n结论正确。';
            const result = engine.filter(content, 2);
            expect(result.filtered_content).not.toContain('具体实现');
            expect(result.filtered_content).toContain('结论正确');
        });

        it('should remove proprietary data references in English', () => {
            const content = 'Proprietary data from internal research.\nThe result is 42.';
            const result = engine.filter(content, 2);
            expect(result.filtered_content).not.toContain('Proprietary data');
            expect(result.filtered_content).toContain('The result is 42');
        });

        it('should keep high-level method descriptions', () => {
            const content = '使用了回归分析方法。\n结论正确。';
            const result = engine.filter(content, 2);
            // Level 2 does NOT have zh_methodology rule, so this should be kept
            expect(result.filtered_content).toContain('回归分析');
        });
    });

    describe('Filter metadata', () => {
        it('should report correct lengths', () => {
            const content = '因为数据显示增长，所以建议增持。这是一段较长的分析内容。';
            const result = engine.filter(content, 1);
            expect(result.original_length).toBe(content.length);
            expect(result.filtered_length).toBeLessThanOrEqual(result.original_length);
        });

        it('should track which rules were applied', () => {
            const content = '因为数据好，所以增持。\n使用了XGBoost模型来分析。';
            const result = engine.filter(content, 1);
            expect(result.fields_removed.length).toBeGreaterThan(0);
            expect(result.protection_applied).toBe(1);
        });
    });
});
