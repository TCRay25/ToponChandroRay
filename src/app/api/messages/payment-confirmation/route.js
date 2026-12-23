import { NextResponse } from 'next/server';
import { queryOne, insertRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';
import { sanitizeText } from '@/lib/sanitize';
import { sendEmail } from '@/lib/email';

export async function POST(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    const { transactionId, message, amount, projectType } = body;

    if (!transactionId || !String(transactionId).trim()) {
      return NextResponse.json({ success: false, message: 'Transaction ID is required.' }, { status: 400 });
    }

    const sanitizedTx = sanitizeText(transactionId);
    const sanitizedMsg = message ? sanitizeText(message) : null;
    const sanitizedType = projectType ? sanitizeText(projectType) : null;

    const created = await insertRow('messages', {
      sender_name: user.name,
      sender_email: user.email,
      message: sanitizedMsg || `Payment confirmation with ID: ${sanitizedTx}`,
      user_id: user.id,
      type: 'secure',
      is_payment_confirmation: true,
      transaction_id: sanitizedTx,
      amount: amount !== undefined && amount !== '' ? Number(amount) : null,
      project_type: sanitizedType,
    });

    const owner = await queryOne(
      `SELECT name FROM public.users WHERE is_portfolio_profile = true LIMIT 1`
    );

    try {
      await sendEmail({
        email: user.email,
        subject: 'Payment Confirmation Received',
        html: `
          <p>Hello ${user.name},</p>
          <p>Thank you for your payment confirmation. We have received your submission:</p>
          <ul>
            <li><strong>Transaction ID:</strong> ${sanitizedTx}</li>
            ${amount ? `<li><strong>Amount:</strong> $${amount}</li>` : ''}
            <li><strong>Message:</strong> ${sanitizedMsg || 'N/A'}</li>
          </ul>
          <p>Best regards,<br>${owner?.name || 'TOPON CHANDRO RAY'}</p>
        `,
      });
    } catch (emailErr) {
      console.error('Payment confirmation email failed:', emailErr.message);
    }

    return NextResponse.json(
      { success: true, message: 'Payment confirmation received!', data: mapRowToApi(created) },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
