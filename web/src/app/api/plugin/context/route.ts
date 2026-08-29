import { createHash, timingSafeEqual } from "node:crypto";
import { fetchContext } from "@/lib/data";
import { getUserConfig } from "@/lib/user-store";
import { buildExcelsiorPluginSnapshot } from "@/lib/plugin-context";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function isAuthorized(req: Request) {
    const expected = process.env.EXCELSIOR_PLUGIN_TOKEN
        || (process.env.NEXTAUTH_SECRET
            ? createHash("sha256")
                .update(`${process.env.NEXTAUTH_SECRET}:excelsior-plugin-v1`)
                .digest("hex")
            : "");
    const authorization = req.headers.get("authorization") || "";
    const supplied = authorization.startsWith("Bearer ")
        ? authorization.slice("Bearer ".length)
        : "";

    if (!expected || !supplied) return false;

    const expectedBuffer = Buffer.from(expected);
    const suppliedBuffer = Buffer.from(supplied);
    return expectedBuffer.length === suppliedBuffer.length
        && timingSafeEqual(expectedBuffer, suppliedBuffer);
}

async function resolveSheetId() {
    const configuredSheetId =
        process.env.EXCELSIOR_PLUGIN_SHEET_ID || process.env.GOOGLE_SHEET_ID;
    if (configuredSheetId) {
        return configuredSheetId;
    }

    const email = process.env.EXCELSIOR_PLUGIN_EMAIL;
    if (!email) return null;
    return (await getUserConfig(email))?.sheetId || null;
}

export async function GET(req: Request) {
    if (!isAuthorized(req)) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const sheetId = await resolveSheetId();
    if (!sheetId) {
        return Response.json(
            {
                error:
                    "Set EXCELSIOR_PLUGIN_SHEET_ID, GOOGLE_SHEET_ID, or EXCELSIOR_PLUGIN_EMAIL on the Excelsior server.",
            },
            { status: 503 },
        );
    }

    const url = new URL(req.url);
    const requestedDays = Number(url.searchParams.get("days") || 14);
    const days = Math.min(90, Math.max(7, Number.isFinite(requestedDays) ? requestedDays : 14));

    try {
        const data = await fetchContext(days, sheetId, true);
        const snapshot = buildExcelsiorPluginSnapshot(
            data,
            days,
            new Date(),
            process.env.EXCELSIOR_TIME_ZONE || "America/Denver",
        );

        return Response.json(snapshot, {
            headers: {
                "Cache-Control": "private, no-store",
            },
        });
    } catch (error) {
        console.error("[Plugin] Failed to build context:", error);
        return Response.json(
            { error: "Failed to read Excelsior context." },
            { status: 500 },
        );
    }
}
