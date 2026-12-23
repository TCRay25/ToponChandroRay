import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin, sanitizeUserRow } from '@/lib/auth';

export async function PUT(request, { params }) {
  const { user: currentAdmin, error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const { role } = await request.json();

    if (!role || !['user', 'admin'].includes(role)) {
      return NextResponse.json(
        { success: false, message: 'Invalid role specified. Role must be "user" or "admin".' },
        { status: 400 }
      );
    }

    if (currentAdmin.id === id && role === 'user') {
      return NextResponse.json(
        { success: false, message: 'You cannot remove your own admin privileges.' },
        { status: 400 }
      );
    }

    const updated = await queryOne(
      `UPDATE public.users SET role = $1 WHERE id = $2 AND deleted_at IS NULL RETURNING *`,
      [role, id]
    );
    if (!updated) return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });

    return NextResponse.json({
      success: true,
      message: 'User role updated successfully.',
      data: sanitizeUserRow(updated),
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
