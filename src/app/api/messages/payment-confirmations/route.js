import { NextResponse } from 'next/server';
import { queryRows } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const rows = await queryRows(
      `SELECT m.*,
              u.id AS u_id, u.name AS u_name, u.email AS u_email, u.avatar_url AS u_avatar_url
       FROM public.messages m
       LEFT JOIN public.users u ON u.id = m.user_id
       WHERE m.is_payment_confirmation = true
       ORDER BY m.created_at DESC`
    );

    const mapped = rows.map((row) => {
      const { u_id, u_name, u_email, u_avatar_url, ...msgCols } = row;
      const m = mapRowToApi(msgCols);
      if (u_id) {
        m.userId = { _id: u_id, id: u_id, name: u_name, email: u_email, avatarUrl: u_avatar_url };
      }
      return m;
    });

    return NextResponse.json({ success: true, count: mapped.length, data: mapped });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
