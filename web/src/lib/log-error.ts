function getErrorStatus(error: unknown): number | undefined {
    if (!error || typeof error !== 'object') return undefined;
    const candidate = error as {
        status?: unknown;
        code?: unknown;
        response?: { status?: unknown };
    };
    const values = [candidate.status, candidate.code, candidate.response?.status];
    const status = values.find(value => typeof value === 'number');
    return typeof status === 'number' ? status : undefined;
}

export function isRetryableLogError(error: unknown): boolean {
    const status = getErrorStatus(error);
    if (status === 408 || status === 429 || (typeof status === 'number' && status >= 500)) return true;
    if (!error || typeof error !== 'object') return false;

    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' && [
        'ECONNRESET',
        'ECONNREFUSED',
        'EAI_AGAIN',
        'ENETUNREACH',
        'ETIMEDOUT',
    ].includes(code);
}
