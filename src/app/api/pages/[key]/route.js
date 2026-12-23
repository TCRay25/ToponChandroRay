import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { mapRowToApi } from '@/lib/mappers';

export async function GET(_request, { params }) {
  try {
    const { key } = await params;
    const row = await queryOne(
      `SELECT * FROM public.page_contents WHERE key = $1 AND deleted_at IS NULL`,
      [key]
    );
    return NextResponse.json({ success: true, data: row ? mapRowToApi(row) : { key, title: '', content: {} } });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
