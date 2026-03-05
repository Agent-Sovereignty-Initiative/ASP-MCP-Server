import type { LicenseStore } from '../store/license-store.js';

export const licensesResourceDefinition = {
    uri: 'asp://licenses/active',
    name: 'ASP Active Licenses',
    description: '所有当前活跃的技能授权',
    mimeType: 'application/json',
};

export function handleLicensesResource(
    licenseStore: LicenseStore,
): { contents: { uri: string; mimeType: string; text: string }[] } {
    const licenses = licenseStore.list();
    return {
        contents: [
            {
                uri: 'asp://licenses/active',
                mimeType: 'application/json',
                text: JSON.stringify(licenses, null, 2),
            },
        ],
    };
}
