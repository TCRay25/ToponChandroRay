import { NextResponse } from 'next/server';
import { queryRows } from '@/lib/db';
import { mapRowToApi } from '@/lib/mappers';

export async function GET() {
  try {
    const rows = await queryRows(
      `SELECT b.*, u.id AS a_id, u.name AS a_name, u.avatar_url AS a_avatar_url
       FROM public.blog_posts b
       LEFT JOIN public.users u ON u.id = b.author_id
       WHERE b.status = 'published' AND b.deleted_at IS NULL
       ORDER BY b.published_at DESC NULLS LAST, b.created_at DESC`
    );

    const mapped = rows.map((row) => {
      const { a_id, a_name, a_avatar_url, ...cols } = row;
      const m = mapRowToApi(cols);
      if (a_id) m.author = { _id: a_id, id: a_id, name: a_name, avatarUrl: a_avatar_url };
      return m;
    });
    return NextResponse.json({ success: true, data: mapped });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
