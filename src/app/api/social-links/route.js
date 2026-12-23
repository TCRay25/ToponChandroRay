import { NextResponse } from 'next/server';
import { listTableRows } from '@/lib/crud';

export async function GET() {
  try {
    const data = await listTableRows({
      table: 'social_links',
      filters: { is_active: true },
      orderBy: 'order',
      ascending: true,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
