import { appendFeedback } from '@/lib/data';
import { getRequestUserEmail } from '@/lib/request-user';

// Admin Sheet ID — this is where ALL feedback goes regardless of sender
const ADMIN_SHEET_ID = '1S3yIQOi-ngOtADfRTeYf1F1tyPwDfi7nsBXXkuWKYH8';

export async function POST(req: Request) {
    try {
        const email = await getRequestUserEmail();
        if (!email) {
            return new Response('Unauthorized', { status: 401 });
        }

        const { feedback } = await req.json();
        if (!feedback) return new Response('Missing feedback', { status: 400 });

        const fullContent = `[${email}] ${feedback}`;
        await appendFeedback(fullContent, ADMIN_SHEET_ID);

        return new Response(JSON.stringify({ success: true }), {
            headers: { 'Content-Type': 'application/json' }
        });
    } catch (e) {
        console.error('[Feedback] Error:', e);
        return new Response('Internal Error', { status: 500 });
    }
}
