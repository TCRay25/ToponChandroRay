import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin, sanitizeUserRow } from '@/lib/auth';

export async function PATCH(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const updated = await queryOne(
      `UPDATE public.users SET is_blocked = true, blocked_at = NOW() WHERE id = $1 RETURNING *`,
      [id]
    );
    if (!updated) return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: sanitizeUserRow(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
