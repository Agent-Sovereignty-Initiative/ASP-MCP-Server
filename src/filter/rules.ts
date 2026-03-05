import type { FilterRule, ProtectionLevel } from '../core/types.js';

/**
 * Default filter rules for ASP content protection.
 * Rules cover both Chinese and English patterns.
 */
export const DEFAULT_FILTER_RULES: FilterRule[] = [
    // ===== Level 1: Aggressive filtering (fully private) =====

    // Chinese reasoning steps
    {
        id: 'zh_reasoning_steps',
        name: '中文推理步骤',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:因为|由于).*(?:所以|因此|故而).*',
        action: 'remove',
    },
    {
        id: 'zh_sequential_steps',
        name: '中文顺序步骤',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:首先|第一步).*(?:然后|接着|其次|第二步|最后).*',
        action: 'remove',
    },
    {
        id: 'zh_methodology',
        name: '中文方法论',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:使用了|采用了|基于|运用了|利用了).*(?:方法|模型|算法|技术|框架|策略|方案).*',
        action: 'remove',
    },
    {
        id: 'zh_data_source',
        name: '中文数据来源',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:数据来自|数据来源于|根据|基于).*(?:数据库|数据集|数据源|数据表|API).*',
        action: 'remove',
    },
    {
        id: 'zh_intermediate_calc',
        name: '中文中间计算',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:计算过程|推导过程|中间结果|计算如下|推理如下)[:：]?.*',
        action: 'remove',
    },
    {
        id: 'zh_analysis_process',
        name: '中文分析过程',
        applies_to: [1],
        type: 'keyword',
        keywords: ['分析过程', '推理过程', '思考过程', '解题思路', '分析思路', '我的分析'],
        action: 'remove',
    },

    // English reasoning steps
    {
        id: 'en_reasoning_steps',
        name: 'English reasoning steps',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:my reasoning is|the reasoning behind|I reasoned that|because.*therefore).*',
        action: 'remove',
    },
    {
        id: 'en_sequential_steps',
        name: 'English sequential steps',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:step \\d|first[,.].*(?:then|next|second|finally)).*',
        action: 'remove',
    },
    {
        id: 'en_methodology',
        name: 'English methodology',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:the approach involves|the method (?:is|was|used)|using the technique|the algorithm works by).*',
        action: 'remove',
    },
    {
        id: 'en_data_source',
        name: 'English data source',
        applies_to: [1],
        type: 'pattern',
        pattern: '(?:data (?:comes from|sourced from|obtained from)|based on (?:the )?(?:database|dataset|data source)).*',
        action: 'remove',
    },
    {
        id: 'en_analysis_process',
        name: 'English analysis process',
        applies_to: [1],
        type: 'keyword',
        keywords: ['analysis process', 'reasoning process', 'thought process', 'my approach', 'internal logic'],
        action: 'remove',
    },

    // ===== Level 2: Moderate filtering (licensed) =====

    // Chinese implementation details
    {
        id: 'zh_impl_details',
        name: '中文实现细节',
        applies_to: [2],
        type: 'pattern',
        pattern: '(?:具体实现|实现细节|参数[为是]|参数配置|超参数|训练数据)[:：]?.*',
        action: 'remove',
    },
    {
        id: 'zh_proprietary_data',
        name: '中文专有数据',
        applies_to: [2],
        type: 'pattern',
        pattern: '(?:专有数据|内部数据|私有数据集|训练集来自|微调数据).*',
        action: 'remove',
    },

    // English implementation details
    {
        id: 'en_impl_details',
        name: 'English implementation details',
        applies_to: [2],
        type: 'pattern',
        pattern: '(?:implementation details?|specific parameters?|hyperparameters?|training data|model weights?)[:.]?.*',
        action: 'remove',
    },
    {
        id: 'en_proprietary_data',
        name: 'English proprietary data',
        applies_to: [2],
        type: 'pattern',
        pattern: '(?:proprietary data|internal dataset|private (?:data|dataset)|fine-tuning data).*',
        action: 'remove',
    },
];

/**
 * Get the default rules applicable to a given protection level.
 */
export function getRulesForLevel(
    level: ProtectionLevel,
    customRules?: FilterRule[],
): FilterRule[] {
    const rules = customRules ?? DEFAULT_FILTER_RULES;
    return rules.filter((r) => r.applies_to.includes(level));
}
