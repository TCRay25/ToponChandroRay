import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { mapRowToApi, mapRowsToApi } from '@/lib/mappers';
import { sanitizeText } from '@/lib/sanitize';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const rows = await queryRows(`SELECT * FROM public.messages ORDER BY created_at DESC`);
    return NextResponse.json({ success: true, count: rows.length, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { senderName, senderEmail, message } = body;

    if (!message || !String(message).trim()) {
      return NextResponse.json({ success: false, message: 'Message field is required.' }, { status: 400 });
    }

    const created = await insertRow('messages', {
      sender_name: sanitizeText(senderName || ''),
      sender_email: sanitizeText(senderEmail || ''),
      message: sanitizeText(message),
      type: 'public',
    });

    return NextResponse.json({ success: true, message: 'Message received!', data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
