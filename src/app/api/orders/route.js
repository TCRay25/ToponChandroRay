import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi, mapRowsToApi, pickSnakeFields } from '@/lib/mappers';

export async function GET(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const rows =
      user.role === 'admin'
        ? await queryRows(`SELECT * FROM public.orders WHERE deleted_at IS NULL ORDER BY created_at DESC`)
        : await queryRows(
            `SELECT * FROM public.orders WHERE deleted_at IS NULL AND user_id = $1 ORDER BY created_at DESC`,
            [user.id]
          );
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const fields = pickSnakeFields(body, [
      'items', 'subtotal', 'tax', 'shipping', 'total',
      'paymentMethod', 'transactionId', 'shippingAddress', 'notes',
    ]);
    const created = await insertRow('orders', { ...fields, user_id: user.id });
    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}
