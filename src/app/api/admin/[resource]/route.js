import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { listTableRows, createTableRow } from '@/lib/crud';
import { slugify } from '@/lib/sanitize';

const RESOURCE_CONFIG = {
  'blog-posts': {
    table: 'blog_posts',
    allowedKeys: ['title', 'slug', 'excerpt', 'content', 'coverImageUrl', 'tags', 'status', 'publishedAt'],
    orderBy: 'created_at',
    ascending: false,
    beforeCreate: (body, user) => ({
      slug: body.slug ? slugify(body.slug) : `${slugify(body.title)}-${Date.now().toString(36)}`,
      author_id: user.id,
      published_at: body.status === 'published' ? body.publishedAt || new Date().toISOString() : null,
    }),
  },
  faqs: {
    table: 'faqs',
    allowedKeys: ['question', 'answer', 'category', 'order', 'isPublished'],
    orderBy: 'order',
    ascending: true,
  },
  'social-links': {
    table: 'social_links',
    allowedKeys: ['platform', 'url', 'icon', 'order', 'isActive'],
    orderBy: 'order',
    ascending: true,
  },
  banners: {
    table: 'banners',
    allowedKeys: ['title', 'subtitle', 'imageUrl', 'linkUrl', 'ctaText', 'placement', 'order', 'isActive', 'startsAt', 'endsAt'],
    orderBy: 'order',
    ascending: true,
  },
  categories: {
    table: 'categories',
    allowedKeys: ['name', 'slug', 'description', 'imageUrl', 'parentId', 'isActive'],
    orderBy: 'created_at',
    ascending: false,
    beforeCreate: (body) => ({
      slug: body.slug ? slugify(body.slug) : slugify(body.name),
    }),
  },
  products: {
    table: 'products',
    allowedKeys: ['name', 'slug', 'description', 'shortDescription', 'sku', 'price', 'salePrice', 'stock', 'categoryId', 'images', 'tags', 'isFeatured', 'isPublished'],
    orderBy: 'created_at',
    ascending: false,
    beforeCreate: (body) => ({
      slug: body.slug ? slugify(body.slug) : `${slugify(body.name)}-${Date.now().toString(36)}`,
      category_id: body.categoryId || body.category || null,
    }),
  },
  orders: {
    table: 'orders',
    allowedKeys: ['userId', 'items', 'subtotal', 'tax', 'shipping', 'total', 'status', 'paymentStatus', 'paymentMethod', 'transactionId', 'shippingAddress', 'notes'],
    orderBy: 'created_at',
    ascending: false,
  },
};

export async function GET(request, { params }) {
  const { error: authError } = await requireAdmin(request);
  if (authError) return authError;

  const { resource } = await params;
  const cfg = RESOURCE_CONFIG[resource];
  if (!cfg) return NextResponse.json({ success: false, message: 'Resource not found.' }, { status: 404 });

  try {
    const data = await listTableRows({
      table: cfg.table,
      orderBy: cfg.orderBy,
      ascending: cfg.ascending,
    });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const { user, error: authError } = await requireAdmin(request);
  if (authError) return authError;

  const { resource } = await params;
  const cfg = RESOURCE_CONFIG[resource];
  if (!cfg) return NextResponse.json({ success: false, message: 'Resource not found.' }, { status: 404 });

  try {
    const body = await request.json();
    const extraSnake = cfg.beforeCreate ? cfg.beforeCreate(body, user) : {};
    const data = await createTableRow({
      table: cfg.table,
      payload: body,
      allowedKeys: cfg.allowedKeys,
      extraSnake,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ success: false, message: error.message || 'Server Error' }, { status: 400 });
  }
}
