import { NextResponse } from 'next/server';
import { queryRows, insertRow } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';
import { uploadFormFileToCloudinary } from '@/lib/cloudinary';
import { mapRowToApi, mapRowsToApi } from '@/lib/mappers';

export const dynamic = 'force-dynamic';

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

function parseBool(val, defaultVal = false) {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  return String(val).toLowerCase() === 'true';
}

export async function GET() {
  try {
    const rows = await queryRows(`SELECT * FROM public.projects ORDER BY "order" ASC, created_at DESC`);
    return NextResponse.json({ success: true, data: mapRowsToApi(rows) });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  try {
    const contentType = request.headers.get('content-type') || '';
    let payload = {};
    let thumbnailUrl = '';
    let galleryUrls = [];

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      payload = {
        title: formData.get('title'),
        description: formData.get('description'),
        category: formData.get('category'),
        techStack: parseArrayField(formData.get('techStack')),
        githubUrl: formData.get('githubUrl') || '',
        liveUrl: formData.get('liveUrl') || '',
        isPublished: parseBool(formData.get('isPublished'), true),
        isFeatured: parseBool(formData.get('isFeatured'), false),
        isDelivered: parseBool(formData.get('isDelivered'), false),
        order: Number(formData.get('order')) || 0,
      };

      const thumbFile = formData.get('thumbnail');
      if (thumbFile && typeof thumbFile !== 'string' && thumbFile.size > 0) {
        const up = await uploadFormFileToCloudinary(thumbFile, 'portfolio/projects');
        thumbnailUrl = up.url;
      } else if (typeof thumbFile === 'string') {
        thumbnailUrl = thumbFile;
      }

      galleryUrls = [...parseArrayField(formData.get('existingImages'))];
      const imageFiles = formData.getAll('images').filter((f) => f && typeof f !== 'string' && f.size > 0);
      if (imageFiles.length > 0) {
        const uploaded = await Promise.all(
          imageFiles.map((f) => uploadFormFileToCloudinary(f, 'portfolio/projects'))
        );
        galleryUrls.push(...uploaded.map((u) => u.url));
      }
    } else {
      const body = await request.json();
      payload = {
        title: body.title,
        description: body.description,
        category: body.category,
        techStack: parseArrayField(body.techStack),
        githubUrl: body.githubUrl || '',
        liveUrl: body.liveUrl || '',
        isPublished: parseBool(body.isPublished, true),
        isFeatured: parseBool(body.isFeatured, false),
        isDelivered: parseBool(body.isDelivered, false),
        order: Number(body.order) || 0,
      };
      thumbnailUrl = body.thumbnail || '';
      galleryUrls = parseArrayField(body.images);
    }

    if (!payload.title || !payload.description || !payload.category) {
      return NextResponse.json(
        { success: false, message: 'Title, description, and category are required.' },
        { status: 400 }
      );
    }

    const created = await insertRow('projects', {
      title: payload.title,
      description: payload.description,
      category: payload.category,
      thumbnail: thumbnailUrl,
      images: galleryUrls,
      tech_stack: payload.techStack,
      github_url: payload.githubUrl,
      live_url: payload.liveUrl,
      is_published: payload.isPublished,
      is_featured: payload.isFeatured,
      is_delivered: payload.isDelivered,
      order: payload.order,
    });

    return NextResponse.json({ success: true, data: mapRowToApi(created) }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
