import { NextResponse } from 'next/server';
import { queryOne, updateRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';
import { mapRowToApi } from '@/lib/mappers';

function parseArrayField(val) {
  if (!val) return [];
  if (Array.isArray(val)) return val;
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return val.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }
  return [];
}

function parseBool(val) {
  if (typeof val === 'boolean') return val;
  return String(val).toLowerCase() === 'true';
}

export async function GET(_request, { params }) {
  try {
    const { id } = await params;
    const row = await queryOne(`SELECT * FROM public.projects WHERE id = $1`, [id]);
    if (!row) return NextResponse.json({ success: false, message: 'Project not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data: mapRowToApi(row) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const existing = await queryOne(`SELECT * FROM public.projects WHERE id = $1`, [id]);
    if (!existing) return NextResponse.json({ success: false, message: 'Project not found.' }, { status: 404 });

    const contentType = request.headers.get('content-type') || '';
    const updates = {};

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      if (formData.has('title')) updates.title = formData.get('title');
      if (formData.has('description')) updates.description = formData.get('description');
      if (formData.has('category')) updates.category = formData.get('category');
      if (formData.has('techStack')) updates.tech_stack = parseArrayField(formData.get('techStack'));
      if (formData.has('githubUrl')) updates.github_url = formData.get('githubUrl') || '';
      if (formData.has('liveUrl')) updates.live_url = formData.get('liveUrl') || '';
      if (formData.has('isPublished')) updates.is_published = parseBool(formData.get('isPublished'));
      if (formData.has('isFeatured')) updates.is_featured = parseBool(formData.get('isFeatured'));
      if (formData.has('isDelivered')) updates.is_delivered = parseBool(formData.get('isDelivered'));
      if (formData.has('order')) updates.order = Number(formData.get('order')) || 0;

      const thumbFile = formData.get('thumbnail');
      if (thumbFile && typeof thumbFile !== 'string' && thumbFile.size > 0) {
        const up = await uploadFormFileToCloudinary(thumbFile, 'portfolio/projects');
        updates.thumbnail = up.url;
      } else if (typeof thumbFile === 'string' && thumbFile.trim()) {
        updates.thumbnail = thumbFile.trim();
      }

      const hasExistingImages = formData.has('existingImages');
      const newImageFiles = formData.getAll('images').filter((f) => f && typeof f !== 'string' && f.size > 0);
      if (hasExistingImages || newImageFiles.length > 0) {
        const gallery = hasExistingImages
          ? parseArrayField(formData.get('existingImages'))
          : Array.isArray(existing.images)
            ? [...existing.images]
            : [];
        if (newImageFiles.length > 0) {
          const uploaded = await Promise.all(
            newImageFiles.map((f) => uploadFormFileToCloudinary(f, 'portfolio/projects'))
          );
          gallery.push(...uploaded.map((u) => u.url));
        }
        updates.images = gallery;
      }
    } else {
      const body = await request.json();
      if (body.title !== undefined) updates.title = body.title;
      if (body.description !== undefined) updates.description = body.description;
      if (body.category !== undefined) updates.category = body.category;
      if (body.techStack !== undefined) updates.tech_stack = parseArrayField(body.techStack);
      if (body.githubUrl !== undefined) updates.github_url = body.githubUrl;
      if (body.liveUrl !== undefined) updates.live_url = body.liveUrl;
      if (body.isPublished !== undefined) updates.is_published = parseBool(body.isPublished);
      if (body.isFeatured !== undefined) updates.is_featured = parseBool(body.isFeatured);
      if (body.isDelivered !== undefined) updates.is_delivered = parseBool(body.isDelivered);
      if (body.order !== undefined) updates.order = Number(body.order) || 0;
      if (body.thumbnail !== undefined) updates.thumbnail = body.thumbnail;
      if (body.images !== undefined) updates.images = parseArrayField(body.images);
    }

    const updated = await updateRow('projects', id, updates);
    return NextResponse.json({ success: true, data: mapRowToApi(updated) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const { id } = await params;
    const deleted = await queryOne(`DELETE FROM public.projects WHERE id = $1 RETURNING id`, [id]);
    if (!deleted) return NextResponse.json({ success: false, message: 'Project not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Project deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
