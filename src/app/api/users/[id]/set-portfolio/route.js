import { NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const target = await queryOne(
      `SELECT id, name FROM public.users WHERE id = $1 AND deleted_at IS NULL`,
      [id]
    );
    if (!target) {
      return NextResponse.json({ success: false, message: 'User not found.' }, { status: 404 });
    }

    await query(`UPDATE public.users SET is_portfolio_profile = false WHERE id <> $1`, [id]);
    await query(`UPDATE public.users SET is_portfolio_profile = true WHERE id = $1`, [id]);

    return NextResponse.json({
      success: true,
      message: `${target.name} is now the main portfolio profile.`,
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
