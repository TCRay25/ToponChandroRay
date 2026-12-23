import { NextResponse } from 'next/server';
import { queryRows } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowsToApi } from '@/lib/mappers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const rows = await queryRows(
      `SELECT * FROM public.messages WHERE user_id = $1 ORDER BY created_at DESC`,
      [user.id]
    );
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
