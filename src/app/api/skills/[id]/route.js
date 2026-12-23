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
    if (body.name !== undefined) updates.name = body.name;
    if (body.description !== undefined) updates.description = body.description;
    if (body.category !== undefined) updates.category = body.category;
    if (body.level !== undefined) updates.level = Number(body.level);
    if (body.years !== undefined) updates.years = Number(body.years);
    if (body.order !== undefined) updates.order = Number(body.order);

    const updated = await updateRow('skills', id, updates);
    if (!updated) return NextResponse.json({ success: false, message: 'Skill not found.' }, { status: 404 });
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
    const deleted = await queryOne(`DELETE FROM public.skills WHERE id = $1 RETURNING id`, [id]);
    if (!deleted) return NextResponse.json({ success: false, message: 'Skill not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Skill deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
