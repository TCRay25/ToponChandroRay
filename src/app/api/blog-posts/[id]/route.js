import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { mapRowToApi } from '@/lib/mappers';

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const row = await queryOne(
      `SELECT b.*, u.id AS a_id, u.name AS a_name, u.avatar_url AS a_avatar_url
       FROM public.blog_posts b
       LEFT JOIN public.users u ON u.id = b.author_id
       WHERE b.id = $1 AND b.deleted_at IS NULL`,
      [id]
    );
    if (!row) return NextResponse.json({ success: false, message: 'Blog post not found.' }, { status: 404 });

    const { a_id, a_name, a_avatar_url, ...cols } = row;
    const mapped = mapRowToApi(cols);
    if (a_id) mapped.author = { _id: a_id, id: a_id, name: a_name, avatarUrl: a_avatar_url };
    return NextResponse.json({ success: true, data: mapped });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
