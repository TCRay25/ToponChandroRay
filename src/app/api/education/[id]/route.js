import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const body = await request.json();
    const updates = {};
    if (body.institution !== undefined) updates.institution = body.institution;
    if (body.degree !== undefined) updates.degree = body.degree;
    if (body.fieldOfStudy !== undefined) updates.field_of_study = body.fieldOfStudy;
    if (body.startDate !== undefined) updates.start_date = body.startDate;
    if (body.endDate !== undefined) updates.end_date = body.endDate || null;
    if (body.description !== undefined) updates.description = body.description;
    if (body.order !== undefined) updates.order = Number(body.order) || 0;

    const updated = await updateRow('education', id, updates);
    if (!updated) return NextResponse.json({ success: false, message: 'Education record not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: mapRowToApi(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const deleted = await queryOne(`DELETE FROM public.education WHERE id = $1 RETURNING id`, [id]);
    if (!deleted) return NextResponse.json({ success: false, message: 'Education record not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Education record deleted.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
