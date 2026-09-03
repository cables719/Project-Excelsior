
import { appendWeighIn, appendLift, appendLifts, appendCardio, appendNutrition, appendEaglesPeakLog, appendClimbingLog, appendHydration, appendWellness } from "@/lib/data";
import { getUserConfig } from "@/lib/user-store";
import { getAccountFeatures } from "@/lib/features";
import { getRequestUserEmail } from "@/lib/request-user";
import { isApiLogType } from "@/lib/log-request";
import { isRetryableLogError } from "@/lib/log-error";

export async function POST(req: Request) {
    try {
        const email = await getRequestUserEmail();
        if (!email) {
            return new Response('Unauthorized', { status: 401 });
        }

        const config = await getUserConfig(email);
        if (!config || !config.sheetId) {
            return new Response('Setup Required', { status: 428 });
        }

        const body = await req.json();
        const { type, data, requestId } = body;
        if (!isApiLogType(type) || !data || typeof data !== 'object') {
            return new Response('Invalid log data', { status: 400 });
        }
        if (Array.isArray(data) && (type !== 'lift' || data.length === 0)) {
            return new Response('Invalid log data', { status: 400 });
        }
        if (requestId !== undefined && (typeof requestId !== 'string' || !requestId.trim() || requestId.length > 128)) {
            return new Response('Invalid workout transaction', { status: 400 });
        }
        const accountFeatures = getAccountFeatures(email);
        let saved = 1;
        let deduplicated = false;

        if (type === 'eagles-peak' && !accountFeatures.eaglesPeak) {
            return new Response('Forbidden', { status: 403 });
        }
        if (type === 'climbing' && !accountFeatures.climbing) {
            return new Response('Forbidden', { status: 403 });
        }

        if (type === 'weigh-in') await appendWeighIn(data, config.sheetId);
        if (type === 'lift' && Array.isArray(data)) {
            const result = await appendLifts(data, config.sheetId, requestId);
            deduplicated = result.deduplicated;
            saved = data.length;
        } else if (type === 'lift') {
            await appendLift(data, config.sheetId);
        }
        if (type === 'cardio') await appendCardio(data, config.sheetId);
        if (type === 'nutrition') await appendNutrition(data, config.sheetId);
        if (type === 'eagles-peak') await appendEaglesPeakLog(data, config.sheetId);
        if (type === 'climbing') await appendClimbingLog(data, config.sheetId);
        if (type === 'hydration') await appendHydration(data, config.sheetId);
        if (type === 'wellness') await appendWellness(data, config.sheetId);

        return new Response(JSON.stringify({ success: true, saved, deduplicated }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        console.error(e);
        const status = e && typeof e === 'object' && 'status' in e && e.status === 409 ? 409 : 500;
        const retryable = isRetryableLogError(e);
        return new Response(JSON.stringify({
            success: false,
            retryable,
            error: retryable ? 'Google Sheets is temporarily unavailable.' : 'Error logging data.',
        }), {
            status: retryable ? 503 : status,
            headers: {
                'Content-Type': 'application/json',
                ...(retryable ? { 'Retry-After': '30' } : {}),
            },
        });
    }
}
