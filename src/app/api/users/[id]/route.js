import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAdmin, sanitizeUserRow } from '@/lib/auth';
import { pickSnakeFields } from '@/lib/mappers';

export async function GET(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const row = await queryOne(`SELECT * FROM public.users WHERE id = $1 AND deleted_at IS NULL`, [id]);
    if (!row) return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: sanitizeUserRow(row) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const body = await request.json();
    const updates = pickSnakeFields(body, ['name', 'email', 'role', 'title', 'bio', 'avatarUrl', 'isBlocked']);
    const updated = await updateRow('users', id, updates, 'AND deleted_at IS NULL');
    if (!updated) return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: sanitizeUserRow(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}

export async function DELETE(request, { params }) {
  const { user, error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    if (user.id === id) {
      return NextResponse.json({ success: false, message: 'You cannot delete your own account.' }, { status: 400 });
    }
    const deleted = await queryOne(
      `UPDATE public.users SET deleted_at = NOW() WHERE id = $1 RETURNING id`,
      [id]
    );
    if (!deleted) return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'User deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
