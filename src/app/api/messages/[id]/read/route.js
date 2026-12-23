import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

export async function PATCH(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const updated = await queryOne(
      `UPDATE public.messages SET is_read = true WHERE id = $1 RETURNING *`,
      [id]
    );
    if (!updated) return NextResponse.json({ success: false, message: 'Message not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: mapRowToApi(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
