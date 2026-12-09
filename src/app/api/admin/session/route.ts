import { requireAdmin, apiError } from '@/lib/auth';
export const dynamic = 'force-dynamic';
export async function GET() {
  try {
    const { user } = await requireAdmin();
    return Response.json({ id: user.id, email: user.email }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) { return apiError(error); }
}
