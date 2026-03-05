/**
 * ASP Error hierarchy.
 * All errors thrown by ASP code extend ASPError.
 */
export class ASPError extends Error {
    public readonly code: string;

    constructor(message: string, code: string) {
        super(message);
        this.name = 'ASPError';
        this.code = code;
    }
}

export class SkillNotFoundError extends ASPError {
    constructor(skillId: string) {
        super(`技能不存在: ${skillId}`, 'SKILL_NOT_FOUND');
        this.name = 'SkillNotFoundError';
    }
}

export class LicenseNotFoundError extends ASPError {
    constructor(licenseId: string) {
        super(`授权不存在: ${licenseId}`, 'LICENSE_NOT_FOUND');
        this.name = 'LicenseNotFoundError';
    }
}

export class InvalidProtectionLevelError extends ASPError {
    constructor(level: unknown) {
        super(`无效的保护级别: ${level}。有效值为 1, 2, 3`, 'INVALID_PROTECTION_LEVEL');
        this.name = 'InvalidProtectionLevelError';
    }
}

export class LicenseExpiredError extends ASPError {
    constructor(licenseId: string) {
        super(`授权已过期: ${licenseId}`, 'LICENSE_EXPIRED');
        this.name = 'LicenseExpiredError';
    }
}

export class LicenseExhaustedError extends ASPError {
    constructor(licenseId: string) {
        super(`授权调用次数已用尽: ${licenseId}`, 'LICENSE_EXHAUSTED');
        this.name = 'LicenseExhaustedError';
    }
}

export class ProtectionLevelMismatchError extends ASPError {
    constructor(skillId: string, required: number, actual: number) {
        super(
            `技能 ${skillId} 的保护级别为 ${actual}，不支持此操作（需要级别 ${required}）`,
            'PROTECTION_LEVEL_MISMATCH',
        );
        this.name = 'ProtectionLevelMismatchError';
    }
}
