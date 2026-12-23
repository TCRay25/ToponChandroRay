import { NextResponse } from 'next/server';
import { insertRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';
import { sanitizeText } from '@/lib/sanitize';

export async function POST(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.message || !String(body.message).trim()) {
      return NextResponse.json({ success: false, message: 'Message cannot be empty.' }, { status: 400 });
    }

    const created = await insertRow('messages', {
      sender_name: user.name,
      sender_email: user.email,
      message: sanitizeText(body.message),
      user_id: user.id,
      type: 'secure',
    });

    return NextResponse.json(
      { success: true, message: 'Secure message sent!', data: mapRowToApi(created) },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
