import type { SkillStore } from '../store/skill-store.js';

export const skillsResourceDefinition = {
    uri: 'asp://skills',
    name: 'ASP Protected Skills',
    description: '所有已声明的受保护技能列表',
    mimeType: 'application/json',
};

export function handleSkillsResource(
    skillStore: SkillStore,
): { contents: { uri: string; mimeType: string; text: string }[] } {
    const skills = skillStore.list();
    return {
        contents: [
            {
                uri: 'asp://skills',
                mimeType: 'application/json',
                text: JSON.stringify(skills, null, 2),
            },
        ],
    };
}
