
import { updateUserProfile } from '@/lib/data';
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

        const profile = await req.json();
        const accountFeatures = getAccountFeatures(email);

        if (!accountFeatures.eaglesPeak && profile?.preferences) {
            profile.preferences.showEaglesPeak = false;
        }
        if (!accountFeatures.climbing && profile?.preferences) {
            profile.preferences.showClimbing = false;
        }
        await updateUserProfile(profile, config.sheetId);
        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (error) {
        console.error('Profile Update Error:', error);
        return new Response(JSON.stringify({ error: 'Failed to update profile' }), { status: 500 });
    }
}
