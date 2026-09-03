import { describe, expect, it } from 'vitest';
import { isRetryableLogError } from './log-error';

describe('log error classification', () => {
    it('treats rate limits and upstream failures as retryable', () => {
        expect(isRetryableLogError({ status: 503 })).toBe(true);
        expect(isRetryableLogError({ code: 429 })).toBe(true);
        expect(isRetryableLogError({ response: { status: 502 } })).toBe(true);
        expect(isRetryableLogError({ code: 'ETIMEDOUT' })).toBe(true);
    });

    it('does not retry invalid requests', () => {
        expect(isRetryableLogError({ status: 400 })).toBe(false);
        expect(isRetryableLogError(new Error('bad input'))).toBe(false);
    });
});
