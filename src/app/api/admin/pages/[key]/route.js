import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

const VALID_KEYS = ['homepage', 'about', 'contact', 'website-settings'];

export async function GET(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { key } = await params;
    if (!VALID_KEYS.includes(key)) {
      return NextResponse.json({ success: false, message: 'Invalid page key.' }, { status: 400 });
    }
    const row = await queryOne(
      `SELECT * FROM public.page_contents WHERE key = $1 AND deleted_at IS NULL`,
      [key]
    );
    return NextResponse.json({ success: true, data: row ? mapRowToApi(row) : { key, title: '', content: {} } });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { user, error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { key } = await params;
    if (!VALID_KEYS.includes(key)) {
      return NextResponse.json({ success: false, message: 'Invalid page key.' }, { status: 400 });
    }

    const body = await request.json();
    const row = await queryOne(
      `INSERT INTO public.page_contents (key, title, content, updated_by, deleted_at)
       VALUES ($1, $2, $3::jsonb, $4, NULL)
       ON CONFLICT (key) DO UPDATE
       SET title = EXCLUDED.title, content = EXCLUDED.content, updated_by = EXCLUDED.updated_by, deleted_at = NULL
       RETURNING *`,
      [key, body.title || '', JSON.stringify(body.content || {}), user.id]
    );
    return NextResponse.json({ success: true, data: mapRowToApi(row) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
