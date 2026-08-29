
import { appendWeighIn, appendLift, appendCardio, appendNutrition, appendEaglesPeakLog, appendClimbingLog, appendHydration, appendWellness } from "@/lib/data";
import { getUserConfig } from "@/lib/user-store";
import { getAccountFeatures } from "@/lib/features";
import { getRequestUserEmail } from "@/lib/request-user";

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
        const { type, data } = body;
        const accountFeatures = getAccountFeatures(email);

        if (type === 'eagles-peak' && !accountFeatures.eaglesPeak) {
            return new Response('Forbidden', { status: 403 });
        }
        if (type === 'climbing' && !accountFeatures.climbing) {
            return new Response('Forbidden', { status: 403 });
        }

        if (type === 'weigh-in') await appendWeighIn(data, config.sheetId);
        if (type === 'lift') await appendLift(data, config.sheetId);
        if (type === 'cardio') await appendCardio(data, config.sheetId);
        if (type === 'nutrition') await appendNutrition(data, config.sheetId);
        if (type === 'eagles-peak') await appendEaglesPeakLog(data, config.sheetId);
        if (type === 'climbing') await appendClimbingLog(data, config.sheetId);
        if (type === 'hydration') await appendHydration(data, config.sheetId);
        if (type === 'wellness') await appendWellness(data, config.sheetId);

        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        console.error(e);
        return new Response('Error logging data', { status: 500 });
    }
}
