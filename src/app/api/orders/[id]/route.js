import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

export async function GET(request, { params }) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const row = await queryOne(`SELECT * FROM public.orders WHERE id = $1 AND deleted_at IS NULL`, [id]);
    if (!row) return NextResponse.json({ success: false, message: 'Order not found.' }, { status: 404 });
    if (user.role !== 'admin' && row.user_id !== user.id) {
      return NextResponse.json({ success: false, message: 'Forbidden.' }, { status: 403 });
    }
    return NextResponse.json({ success: true, data: mapRowToApi(row) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
