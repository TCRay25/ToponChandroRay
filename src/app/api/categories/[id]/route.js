import { NextResponse } from 'next/server';
import { getTableRowById } from '@/lib/crud';

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const data = await getTableRowById({ table: 'categories', id });
    if (!data) return NextResponse.json({ success: false, message: 'Category not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
