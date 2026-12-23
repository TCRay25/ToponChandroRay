import { NextResponse } from 'next/server';
import { queryRows } from '@/lib/db';
import { mapRowsToApi } from '@/lib/mappers';

export async function GET() {
  try {
    const rows = await queryRows(
      `SELECT * FROM public.projects WHERE is_featured = true ORDER BY "order" ASC, created_at DESC`
    );
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
