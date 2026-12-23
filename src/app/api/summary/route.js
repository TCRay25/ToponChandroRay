import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { getPortfolioStats } from '@/lib/stats';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const [projects, users, payments, chats, messages, adminProfile, stats] = await Promise.all([
      queryOne(`SELECT COUNT(*)::int AS count FROM public.projects WHERE is_published IS DISTINCT FROM false`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.users WHERE deleted_at IS NULL`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.messages WHERE is_payment_confirmation = true`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.chat_sessions WHERE is_archived = false`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.messages`),
      queryOne(`SELECT videos FROM public.users WHERE is_portfolio_profile = true LIMIT 1`),
      getPortfolioStats(),
    ]);

    const videoCount = Array.isArray(adminProfile?.videos) ? adminProfile.videos.length : 0;

    return NextResponse.json({
      success: true,
      data: {
        projects: projects?.count || 0,
        users: users?.count || 0,
        messages: messages?.count || 0,
        paymentConfirmations: payments?.count || 0,
        activeChats: chats?.count || 0,
        videos: videoCount,
        experience: stats.experience,
        deliveryRate: stats.deliveryRate,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
