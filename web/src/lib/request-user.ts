import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/lib/auth';
import { getDevUserEmail } from '@/lib/user-store';

export async function getRequestUserEmail(): Promise<string | null> {
    const session = await getServerSession(authOptions);
    if (session?.user?.email) return session.user.email;

    return getDevUserEmail();
}
