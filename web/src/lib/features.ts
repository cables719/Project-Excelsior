import { AccountFeatures } from './types';

const DEFAULT_PRIVATE_FEATURE_EMAILS = ['cables719@gmail.com'];

function configuredPrivateEmails() {
    const raw = process.env.PRIVATE_FEATURE_EMAILS;
    if (!raw) return DEFAULT_PRIVATE_FEATURE_EMAILS;

    return raw
        .split(',')
        .map(email => email.trim().toLowerCase())
        .filter(Boolean);
}

export function getAccountFeatures(email?: string | null): AccountFeatures {
    const normalizedEmail = email?.toLowerCase();
    const isPrivateAccount = !!normalizedEmail && configuredPrivateEmails().includes(normalizedEmail);

    return {
        eaglesPeak: isPrivateAccount,
        climbing: isPrivateAccount,
        privateModules: isPrivateAccount,
    };
}
