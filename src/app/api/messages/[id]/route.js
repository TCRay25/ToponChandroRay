import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAuth } from '@/lib/auth';

export async function DELETE(request, { params }) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const msg = await queryOne(`SELECT * FROM public.messages WHERE id = $1`, [id]);

    if (!msg) {
      return NextResponse.json({ success: false, message: 'Message not found.' }, { status: 404 });
    }

    if (user.role !== 'admin' && msg.user_id !== user.id) {
      return NextResponse.json(
        { success: false, message: 'You are not authorized to delete this message.' },
        { status: 403 }
      );
    }

    await queryOne(`DELETE FROM public.messages WHERE id = $1 RETURNING id`, [id]);
    return NextResponse.json({ success: true, message: 'Message deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
