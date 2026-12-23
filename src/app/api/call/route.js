import { NextResponse } from 'next/server';
import { query, queryOne, queryRows, insertRow } from '@/lib/db';
import { requireAuth } from '@/lib/auth';
import { mapRowToApi } from '@/lib/mappers';

let ensuredTable = false;

async function ensureCallTable() {
  if (ensuredTable) return;
  await query(`
    CREATE TABLE IF NOT EXISTS public.call_signals (
      id uuid primary key default gen_random_uuid(),
      caller_id uuid not null references public.users(id) on delete cascade,
      callee_id uuid not null references public.users(id) on delete cascade,
      call_type text not null default 'audio' check (call_type in ('audio', 'video')),
      status text not null default 'ringing' check (status in ('ringing', 'accepted', 'rejected', 'ended')),
      offer jsonb,
      answer jsonb,
      caller_candidates jsonb default '[]'::jsonb,
      callee_candidates jsonb default '[]'::jsonb,
      created_at timestamptz default now(),
      updated_at timestamptz default now()
    );
  `);
  ensuredTable = true;
}

// GET /api/call — poll for incoming call or specific call state (?callId=...)
export async function GET(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    await ensureCallTable();
    const { searchParams } = new URL(request.url);
    const callId = searchParams.get('callId');

    if (callId) {
      const row = await queryOne(
        `SELECT c.*,
                u1.name AS caller_name, u1.avatar_url AS caller_avatar,
                u2.name AS callee_name, u2.avatar_url AS callee_avatar
         FROM public.call_signals c
         LEFT JOIN public.users u1 ON u1.id = c.caller_id
         LEFT JOIN public.users u2 ON u2.id = c.callee_id
         WHERE c.id = $1 AND (c.caller_id = $2 OR c.callee_id = $2)`,
        [callId, user.id]
      );
      return NextResponse.json({ success: true, data: row ? mapRowToApi(row) : null });
    }

    // Check for any active incoming call ringing in the last 90 seconds
    const incoming = await queryOne(
      `SELECT c.*,
              u1.name AS caller_name, u1.avatar_url AS caller_avatar
       FROM public.call_signals c
       LEFT JOIN public.users u1 ON u1.id = c.caller_id
       WHERE c.callee_id = $1
         AND c.status = 'ringing'
         AND c.created_at > NOW() - INTERVAL '90 seconds'
       ORDER BY c.created_at DESC
       LIMIT 1`,
      [user.id]
    );

    return NextResponse.json({ success: true, data: incoming ? mapRowToApi(incoming) : null });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

// POST /api/call — initiate a new audio/video call with WebRTC offer
export async function POST(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    await ensureCallTable();
    const body = await request.json();
    let targetUserId = body.targetUserId;
    const callType = body.callType === 'video' ? 'video' : 'audio';

    // If a regular user calls without specifying targetUserId, ring the main admin
    if (!targetUserId) {
      const admin = await queryOne(
        `SELECT id FROM public.users
         WHERE role = 'admin' AND deleted_at IS NULL
         ORDER BY is_portfolio_profile DESC, created_at ASC
         LIMIT 1`
      );
      if (!admin) {
        return NextResponse.json({ success: false, message: 'No admin available to receive calls.' }, { status: 404 });
      }
      targetUserId = admin.id;
    }

    // End any stale ringing calls between these users
    await query(
      `UPDATE public.call_signals
       SET status = 'ended', updated_at = NOW()
       WHERE status = 'ringing' AND ((caller_id = $1 AND callee_id = $2) OR (caller_id = $2 AND callee_id = $1))`,
      [user.id, targetUserId]
    );

    const created = await insertRow('call_signals', {
      caller_id: user.id,
      callee_id: targetUserId,
      call_type: callType,
      status: 'ringing',
      offer: body.offer || null,
      caller_candidates: [],
      callee_candidates: [],
    });

    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

// PATCH /api/call — answer, reject, end, or append ICE candidate
export async function PATCH(request) {
  const { user, error: authError } = await requireAuth(request);
  if (authError) return authError;

  try {
    await ensureCallTable();
    const body = await request.json();
    const { callId, status, answer, candidate, candidates, callType } = body;

    if (!callId) {
      return NextResponse.json({ success: false, message: 'callId is required.' }, { status: 400 });
    }

    const existing = await queryOne(
      `SELECT id, caller_id, callee_id, call_type, status, updated_at FROM public.call_signals WHERE id = $1 AND (caller_id = $2 OR callee_id = $2)`,
      [callId, user.id]
    );
    if (!existing) {
      return NextResponse.json({ success: false, message: 'Call not found.' }, { status: 404 });
    }

    const isCaller = existing.caller_id === user.id;
    const candidateBatch = Array.isArray(candidates)
      ? candidates
      : candidate
        ? [candidate]
        : [];

    if (candidateBatch.length > 0) {
      const col = isCaller ? 'caller_candidates' : 'callee_candidates';
      const updated = await queryOne(
        `UPDATE public.call_signals
         SET ${col} = COALESCE(${col}, '[]'::jsonb) || $1::jsonb,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [JSON.stringify(candidateBatch), callId]
      );
      return NextResponse.json({ success: true, data: mapRowToApi(updated) });
    }

    const updates = [];
    const params = [];

    if (status && ['ringing', 'accepted', 'rejected', 'ended'].includes(status)) {
      params.push(status);
      updates.push(`status = $${params.length}`);
    }
    if (callType && ['audio', 'video'].includes(callType)) {
      params.push(callType);
      updates.push(`call_type = $${params.length}`);
    }
    if (answer) {
      params.push(JSON.stringify(answer));
      updates.push(`answer = $${params.length}::jsonb`);
    }

    if (!updates.length) {
      return NextResponse.json({ success: true, data: mapRowToApi(existing) });
    }

    params.push(callId);
    const updated = await queryOne(
      `UPDATE public.call_signals SET ${updates.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );

    // Log call history into the chat thread once when a call transitions to ended/rejected
    if (
      (status === 'ended' || status === 'rejected') &&
      existing.status !== 'ended' &&
      existing.status !== 'rejected'
    ) {
      try {
        await query(`
          ALTER TABLE public.chat_messages
            ADD COLUMN IF NOT EXISTS attachment_url text,
            ADD COLUMN IF NOT EXISTS attachment_type text,
            ADD COLUMN IF NOT EXISTS attachment_name text;
        `);

        const callerRow = await queryOne(`SELECT id, role FROM public.users WHERE id = $1`, [
          existing.caller_id,
        ]);
        const sessionOwnerId =
          callerRow?.role === 'admin' ? existing.callee_id : existing.caller_id;

        let session = await queryOne(`SELECT id FROM public.chat_sessions WHERE user_id = $1`, [
          sessionOwnerId,
        ]);
        if (!session) {
          session = await insertRow('chat_sessions', {
            user_id: sessionOwnerId,
            last_message_at: new Date().toISOString(),
            is_archived: false,
            admin_has_unread: false,
            user_has_unread: false,
          });
        } else {
          await query(
            `UPDATE public.chat_sessions SET last_message_at = NOW(), is_archived = false WHERE id = $1`,
            [session.id]
          );
        }

        const kind = (updated.call_type || existing.call_type) === 'video' ? 'video' : 'audio';
        const kindLabel = kind === 'video' ? 'Video call' : 'Audio call';

        let logText = '';
        let callOutcome = 'missed';
        if (existing.status === 'accepted') {
          const secs = Number(body.durationSeconds);
          const safeSecs =
            Number.isFinite(secs) && secs >= 0
              ? Math.floor(secs)
              : Math.max(0, Math.floor((Date.now() - new Date(existing.updated_at).getTime()) / 1000));
          const mm = String(Math.floor(safeSecs / 60)).padStart(2, '0');
          const ss = String(safeSecs % 60).padStart(2, '0');
          logText = `${kindLabel} · ${mm}:${ss}`;
          callOutcome = 'completed';
        } else if (status === 'rejected') {
          logText = `Declined ${kind} call`;
          callOutcome = 'declined';
        } else {
          logText = `Missed ${kind} call`;
          callOutcome = 'missed';
        }

        await insertRow('chat_messages', {
          session_id: session.id,
          sender_id: existing.caller_id,
          message: logText,
          attachment_type: 'call',
          attachment_name: `${kind}:${callOutcome}`,
        });
      } catch (logErr) {
        console.error('Failed to save call history to chat:', logErr.message);
      }
    }

    return NextResponse.json({ success: true, data: mapRowToApi(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
