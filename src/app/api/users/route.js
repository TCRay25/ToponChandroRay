import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin, sanitizeUserRow } from '@/lib/auth';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const rows = await queryRows(
      `SELECT * FROM public.users WHERE deleted_at IS NULL ORDER BY created_at DESC`
    );
    return NextResponse.json({
      success: true,
      count: rows.length,
      data: rows.map(sanitizeUserRow),
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const created = await insertRow('users', {
      name: body.name,
      email: String(body.email || '').toLowerCase().trim(),
      role: body.role === 'admin' ? 'admin' : 'user',
      title: body.title || 'Software Engineer & Full-Stack Architect',
      bio: body.bio || '',
      avatar_url: body.avatarUrl || '/default-profile.jpg',
      is_verified: true,
    });
    return NextResponse.json({ success: true, data: sanitizeUserRow(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}
