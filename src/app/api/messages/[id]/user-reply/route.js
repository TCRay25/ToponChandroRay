import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';
import { sanitizeText } from '@/lib/sanitize';

export async function POST(request, { params }) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const body = await request.json();
    if (!body.message || !String(body.message).trim()) {
      return NextResponse.json({ success: false, message: 'Reply message cannot be empty.' }, { status: 400 });
    }

    const original = await queryOne(`SELECT * FROM public.messages WHERE id = $1`, [id]);
    if (!original) {
      return NextResponse.json({ success: false, message: 'Message not found.' }, { status: 404 });
    }

    if (user.role !== 'admin' && original.user_id !== user.id) {
      return NextResponse.json(
        { success: false, message: 'You are not authorized to reply to this message.' },
        { status: 403 }
      );
    }

    const existingReplies = Array.isArray(original.replies) ? original.replies : [];
    const newReply = {
      message: sanitizeText(body.message),
      repliedBy: {
        _id: user.id,
        id: user.id,
        name: user.name,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
      date: new Date().toISOString(),
    };

    const updated = await updateRow('messages', id, {
      replies: [...existingReplies, newReply],
      is_read: user.role === 'admin' ? original.is_read : false,
    });

    return NextResponse.json({
      success: true,
      message: 'Reply sent successfully!',
      data: mapRowToApi(updated),
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
