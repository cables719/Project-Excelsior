import { getUserConfig } from '@/lib/user-store';
import { fetchCoachNotes, overwriteCoachNotes } from '@/lib/data';
import { getRequestUserEmail } from '@/lib/request-user';

async function getSheetId() {
    const email = await getRequestUserEmail();
    if (!email) return null;

    const config = await getUserConfig(email);
    return config?.sheetId || null;
}

export async function GET() {
    const sheetId = await getSheetId();
    if (!sheetId) return new Response('Unauthorized or setup required', { status: 401 });

    const notes = await fetchCoachNotes(sheetId);
    return Response.json({ notes });
}

export async function PUT(req: Request) {
    const sheetId = await getSheetId();
    if (!sheetId) return new Response('Unauthorized or setup required', { status: 401 });

    const body = await req.json() as { notes?: string[] };
    const notes = (body.notes || []).map(note => note.trim()).filter(Boolean);

    await overwriteCoachNotes(notes, sheetId);
    return Response.json({ success: true, notes });
}
