import { NextResponse } from 'next/server';
import { query, queryOne, queryRows, insertRow, updateRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';
import { sanitizeText } from '@/lib/sanitize';

export const dynamic = 'force-dynamic';

let ensuredAttachmentCols = false;

async function ensureChatAttachmentColumns() {
  if (ensuredAttachmentCols) return;
  await query(`
    ALTER TABLE public.chat_messages
      ADD COLUMN IF NOT EXISTS attachment_url text,
      ADD COLUMN IF NOT EXISTS attachment_type text,
      ADD COLUMN IF NOT EXISTS attachment_name text;
  `);
  ensuredAttachmentCols = true;
}

async function loadSessionWithMessages(sessionRow) {
  if (!sessionRow) return null;

  const [userRow, msgRows] = await Promise.all([
    queryOne(`SELECT id, name, email, avatar_url, role FROM public.users WHERE id = $1`, [
      sessionRow.user_id,
    ]),
    queryRows(
      `SELECT m.*, u.id AS s_id, u.name AS s_name, u.avatar_url AS s_avatar_url, u.role AS s_role
       FROM public.chat_messages m
       LEFT JOIN public.users u ON u.id = m.sender_id
       WHERE m.session_id = $1
       ORDER BY m.created_at ASC`,
      [sessionRow.id]
    ),
  ]);

  const mapped = mapRowToApi(sessionRow);
  mapped.user = userRow ? mapRowToApi(userRow) : null;
  mapped.messages = msgRows.map((row) => {
    const { s_id, s_name, s_avatar_url, s_role, ...msgCols } = row;
    const msg = mapRowToApi(msgCols);
    msg.sender = s_id
      ? { _id: s_id, id: s_id, name: s_name, avatarUrl: s_avatar_url, role: s_role }
      : { _id: row.sender_id };
    return msg;
  });

  return mapped;
}

export async function GET(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    await ensureChatAttachmentColumns();
    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope');

    if (scope === 'admin' && user.role === 'admin') {
      const sessions = await queryRows(
        `SELECT * FROM public.chat_sessions WHERE is_archived = false ORDER BY last_message_at DESC`
      );
      const hydrated = await Promise.all(sessions.map(loadSessionWithMessages));
      return NextResponse.json({ success: true, data: hydrated });
    }

    const session = await queryOne(
      `SELECT * FROM public.chat_sessions WHERE user_id = $1`,
      [user.id]
    );
    if (!session) {
      return NextResponse.json({ success: true, data: { messages: [] } });
    }

    const hydrated = await loadSessionWithMessages(session);
    return NextResponse.json({ success: true, data: hydrated });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    await ensureChatAttachmentColumns();
    const body = await request.json();
    const text = sanitizeText(body.message || '');
    const attachmentUrl = body.attachmentUrl ? String(body.attachmentUrl).trim() : null;
    const attachmentType = body.attachmentType ? String(body.attachmentType).trim() : null;
    const attachmentName = body.attachmentName ? sanitizeText(body.attachmentName) : null;

    if (!text && !attachmentUrl) {
      return NextResponse.json(
        { success: false, message: 'Message or attachment is required.' },
        { status: 400 }
      );
    }

    const isAdminReply = user.role === 'admin' && body.targetUserId;
    const sessionOwnerId = isAdminReply ? body.targetUserId : user.id;

    let session = await queryOne(`SELECT * FROM public.chat_sessions WHERE user_id = $1`, [
      sessionOwnerId,
    ]);

    const now = new Date().toISOString();
    if (!session) {
      session = await insertRow('chat_sessions', {
        user_id: sessionOwnerId,
        last_message_at: now,
        is_archived: false,
        admin_has_unread: !isAdminReply,
        user_has_unread: Boolean(isAdminReply),
      });
    } else {
      session = await updateRow('chat_sessions', session.id, {
        last_message_at: now,
        is_archived: false,
        ...(isAdminReply ? { user_has_unread: true } : { admin_has_unread: true }),
      });
    }

    const insertedMsg = await insertRow('chat_messages', {
      session_id: session.id,
      sender_id: user.id,
      message: text || '',
      attachment_url: attachmentUrl,
      attachment_type: attachmentType,
      attachment_name: attachmentName,
    });

    const mappedMsg = mapRowToApi(insertedMsg);
    mappedMsg.sender = {
      _id: user.id,
      id: user.id,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
    };

    const hydratedSession = await loadSessionWithMessages(session);
    return NextResponse.json(
      { success: true, data: { message: mappedMsg, session: hydratedSession } },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PATCH(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    const body = await request.json();
    if (!body.sessionId) {
      return NextResponse.json({ success: false, message: 'sessionId is required.' }, { status: 400 });
    }

    await updateRow(
      'chat_sessions',
      body.sessionId,
      user.role === 'admin' ? { admin_has_unread: false } : { user_has_unread: false }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
