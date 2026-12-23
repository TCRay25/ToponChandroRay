import { NextResponse } from 'next/server';
import { getPortfolioStats } from '@/lib/stats';

export async function GET() {
  try {
    const stats = await getPortfolioStats();
    return NextResponse.json({ success: true, data: stats });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
