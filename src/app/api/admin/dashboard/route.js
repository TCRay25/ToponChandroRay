import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

export async function GET(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const [users, projects, blogs, messages, orders] = await Promise.all([
      queryOne(`SELECT COUNT(*)::int AS count FROM public.users WHERE deleted_at IS NULL`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.projects`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.blog_posts WHERE deleted_at IS NULL`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.messages`),
      queryOne(`SELECT COUNT(*)::int AS count FROM public.orders WHERE deleted_at IS NULL`),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        users: users?.count || 0,
        projects: projects?.count || 0,
        blogs: blogs?.count || 0,
        messages: messages?.count || 0,
        orders: orders?.count || 0,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
