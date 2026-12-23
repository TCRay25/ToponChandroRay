import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getTableRowById, updateTableRow, deleteTableRow } from '@/lib/crud';
import { slugify } from '@/lib/sanitize';

const RESOURCE_CONFIG = {
  'blog-posts': {
    table: 'blog_posts',
    allowedKeys: ['title', 'slug', 'excerpt', 'content', 'coverImageUrl', 'tags', 'status', 'publishedAt'],
    beforeUpdate: (body) => ({
      ...(body.slug ? { slug: slugify(body.slug) } : {}),
      ...(body.status === 'published' ? { published_at: body.publishedAt || new Date().toISOString() } : {}),
    }),
  },
  faqs: {
    table: 'faqs',
    allowedKeys: ['question', 'answer', 'category', 'order', 'isPublished'],
  },
  'social-links': {
    table: 'social_links',
    allowedKeys: ['platform', 'url', 'icon', 'order', 'isActive'],
  },
  banners: {
    table: 'banners',
    allowedKeys: ['title', 'subtitle', 'imageUrl', 'linkUrl', 'ctaText', 'placement', 'order', 'isActive', 'startsAt', 'endsAt'],
  },
  categories: {
    table: 'categories',
    allowedKeys: ['name', 'slug', 'description', 'imageUrl', 'parentId', 'isActive'],
  },
  products: {
    table: 'products',
    allowedKeys: ['name', 'slug', 'description', 'shortDescription', 'sku', 'price', 'salePrice', 'stock', 'categoryId', 'images', 'tags', 'isFeatured', 'isPublished'],
  },
  orders: {
    table: 'orders',
    allowedKeys: ['items', 'subtotal', 'tax', 'shipping', 'total', 'status', 'paymentStatus', 'paymentMethod', 'transactionId', 'shippingAddress', 'notes'],
  },
};

export async function GET(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  const { resource, id } = await params;
  const cfg = RESOURCE_CONFIG[resource];
  if (!cfg) return NextResponse.json({ success: false, message: 'Resource not found.' }, { status: 404 });

  try {
    const data = await getTableRowById({ table: cfg.table, id });
    if (!data) return NextResponse.json({ success: false, message: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  const { resource, id } = await params;
  const cfg = RESOURCE_CONFIG[resource];
  if (!cfg) return NextResponse.json({ success: false, message: 'Resource not found.' }, { status: 404 });

  try {
    const body = await request.json();
    const extraSnake = cfg.beforeUpdate ? cfg.beforeUpdate(body) : {};
    const data = await updateTableRow({
      table: cfg.table,
      id,
      payload: body,
      allowedKeys: cfg.allowedKeys,
      extraSnake,
    });
    if (!data) return NextResponse.json({ success: false, message: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}

export async function DELETE(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  const { resource, id } = await params;
  const cfg = RESOURCE_CONFIG[resource];
  if (!cfg) return NextResponse.json({ success: false, message: 'Resource not found.' }, { status: 404 });

  try {
    const deleted = await deleteTableRow({ table: cfg.table, id, softDelete: true });
    if (!deleted) return NextResponse.json({ success: false, message: 'Record not found.' }, { status: 404 });
    return NextResponse.json({ success: true, message: 'Deleted successfully.' });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}
