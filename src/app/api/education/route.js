import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi, mapRowsToApi } from '@/lib/mappers';

export async function GET() {
  try {
    const rows = await queryRows(`SELECT * FROM public.education ORDER BY "order" ASC, start_date DESC`);
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const created = await insertRow('education', {
      institution: body.institution,
      degree: body.degree,
      field_of_study: body.fieldOfStudy || '',
      start_date: body.startDate,
      end_date: body.endDate || null,
      description: body.description || '',
      order: Number(body.order) || 0,
    });
    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}
