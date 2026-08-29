
import { fetchContext } from "@/lib/data";
import { getUserConfig } from "@/lib/user-store";
import { getAccountFeatures } from "@/lib/features";
import { getRequestUserEmail } from "@/lib/request-user";

export async function GET(req: Request) {
    try {
        const email = await getRequestUserEmail();

        if (!email) {
            return new Response('Unauthorized', { status: 401 });
        }

        const { searchParams } = new URL(req.url);
        const skipCache = searchParams.get('refresh') === 'true';

        // Get User Configuration
        const config = await getUserConfig(email);

        if (!config || !config.sheetId) {
            // New user without sheet? Return empty or signal onboarding needed
            // For now, let's return 400 or a specific code
            return new Response('Setup Required', { status: 428 }); // 428 Precondition Required
        }

        const accountFeatures = getAccountFeatures(email);
        const data = await fetchContext(365, config.sheetId, skipCache);

        if (!accountFeatures.eaglesPeak) {
            data.eaglesPeakLogs = [];
            if (data.userProfile?.preferences) {
                data.userProfile.preferences.showEaglesPeak = false;
            }
        }
        if (!accountFeatures.climbing) {
            data.climbingLogs = [];
            if (data.userProfile?.preferences) {
                data.userProfile.preferences.showClimbing = false;
            }
        }
        return new Response(JSON.stringify({ ...data, accountFeatures }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        console.error(e);
        return new Response('Internal Server Error', { status: 500 });
    }
}
