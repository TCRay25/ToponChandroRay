-- ============================================================
-- Portfolio Full-Stack Schema for Supabase (PostgreSQL)
-- Run this entire script in your Supabase SQL Editor
-- ============================================================

create extension if not exists "pgcrypto";

-- Helper trigger function for updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 1. USERS (Portfolio profile + registered users synced from Firebase Auth)
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password_hash text,
  title text default 'Software Engineer & Full-Stack Architect',
  bio text default 'I design and ship end-to-end digital products—from responsive React & Next.js interfaces to resilient cloud APIs and databases.',
  avatar_url text default '/default-profile.jpg',
  provider text default 'local',
  provider_id text,
  is_portfolio_profile boolean default false,
  is_verified boolean default true,
  is_blocked boolean default false,
  blocked_at timestamptz,
  deleted_at timestamptz,
  role text default 'user' check (role in ('user', 'admin')),
  account_created_at timestamptz default now(),
  career_start_date timestamptz,
  socials jsonb default '{"facebook":"","whatsapp":"","linkedin":"","github":"","twitter":"","instagram":"","youtube":""}'::jsonb,
  website_settings jsonb default '{}'::jsonb,
  hero_section jsonb default '{}'::jsonb,
  about_section jsonb default '{"eyebrow":"Engineering Profile","title":"Crafting High-Performance Full-Stack Architectures","subtitle":""}'::jsonb,
  project_section jsonb default '{"title":"My Creative Portfolio","subtitle":"Here is a collection of my works that showcases my skills in turning ideas into reality.","emptyState":"No projects have been added yet. Please check back later!"}'::jsonb,
  video_section jsonb default '{"eyebrow":"Project Showcases","title":"Video Reviews","emptyState":"No videos have been added yet."}'::jsonb,
  certificate_section jsonb default '{"title":"My Achievements & Certifications","subtitle":"A collection of my professional certifications and awards.","emptyState":"No certificates have been added yet."}'::jsonb,
  education_section jsonb default '{"title":"My Education","subtitle":"A summary of my academic background and qualifications.","emptyState":"No education history has been added yet."}'::jsonb,
  testimonial_section jsonb default '{"title":"Client Testimonials","subtitle":"Words from clients who have experienced the quality and impact of my work.","emptyState":"No testimonials have been added yet."}'::jsonb,
  estimator_section jsonb default '{}'::jsonb,
  contact_info jsonb default '{}'::jsonb,
  seo_settings jsonb default '{}'::jsonb,
  theme_settings jsonb default '{}'::jsonb,
  navigation jsonb default '{}'::jsonb,
  section_visibility jsonb default '{"hero":true,"about":true,"skills":true,"projects":true,"blogs":true,"services":true,"videos":true,"certificates":true,"education":true,"testimonials":true,"estimator":true,"contact":true}'::jsonb,
  stats jsonb default '[{"value":"3+","label":"Years Exp"},{"value":"30+","label":"Projects"},{"value":"100%","label":"Delivery"}]'::jsonb,
  skills jsonb default '[]'::jsonb,
  videos jsonb default '[]'::jsonb,
  payment_methods jsonb default '[]'::jsonb,
  project_estimator jsonb default '{"projectTypes":[{"id":"landing","name":"Premium Landing Page","basePrice":300,"baseDays":4},{"id":"ecommerce","name":"E-commerce Platform","basePrice":800,"baseDays":10},{"id":"saas","name":"SaaS / Custom Web App","basePrice":1200,"baseDays":14}],"features":[{"id":"auth","name":"User Authentication & Security","price":150,"days":2},{"id":"db","name":"Database Integration (Supabase/SQL)","price":200,"days":3},{"id":"payment","name":"Stripe / SSLCommerz Gateway","price":250,"days":3},{"id":"ui","name":"Dark Mode & Premium UI Micro-interactions","price":120,"days":1},{"id":"admin","name":"Advanced Admin Control Panel","price":350,"days":4},{"id":"seo","name":"SEO Optimization & Speed Auditing","price":100,"days":1}]}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_users_portfolio_profile on public.users(is_portfolio_profile);

-- 2. PROJECTS
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null,
  thumbnail text default '',
  images jsonb default '[]'::jsonb,
  tech_stack jsonb default '[]'::jsonb,
  github_url text default '',
  live_url text default '',
  is_published boolean default true,
  is_featured boolean default false,
  is_delivered boolean default false,
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. SKILLS
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text not null,
  category text not null default 'other' check (category in ('frontend', 'backend', 'database', 'devops', 'other')),
  level integer not null default 50 check (level >= 0 and level <= 100),
  years numeric not null default 1,
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 4. CERTIFICATES
create table if not exists public.certificates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organization text not null,
  issue_date timestamptz not null,
  credential_link text default '',
  certificate_image text not null,
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 5. EDUCATION
create table if not exists public.education (
  id uuid primary key default gen_random_uuid(),
  institution text not null,
  degree text not null,
  field_of_study text default '',
  start_date timestamptz not null,
  end_date timestamptz,
  description text default '',
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 6. TESTIMONIALS
create table if not exists public.testimonials (
  id uuid primary key default gen_random_uuid(),
  client_name text not null,
  company text default '',
  review text not null,
  rating integer default 5 check (rating >= 1 and rating <= 5),
  client_image text default '',
  "order" integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 7. MESSAGES (Contact, Secure Portal, Payment Confirmations, Replies)
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text default '',
  sender_email text default '',
  message text not null,
  user_id uuid references public.users(id) on delete set null,
  type text default 'public' check (type in ('public', 'secure')),
  is_read boolean default false,
  replies jsonb default '[]'::jsonb,
  is_payment_confirmation boolean default false,
  transaction_id text,
  amount numeric,
  project_type text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists idx_messages_user_id on public.messages(user_id);
create index if not exists idx_messages_payment on public.messages(is_payment_confirmation);

-- 8. CHAT SESSIONS & MESSAGES (Live Chat via Supabase Realtime)
create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users(id) on delete cascade,
  last_message_at timestamptz default now(),
  is_archived boolean default false,
  user_has_unread boolean default false,
  admin_has_unread boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  sender_id uuid not null references public.users(id) on delete cascade,
  message text not null default '',
  attachment_url text,
  attachment_type text,
  attachment_name text,
  created_at timestamptz default now()
);

create index if not exists idx_chat_messages_session_id on public.chat_messages(session_id);

-- 8B. CALL SIGNALS (WebRTC Audio & Video Call Signaling)
create table if not exists public.call_signals (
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

-- 9. BLOG POSTS
create table if not exists public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text default '',
  content text not null,
  cover_image_url text default '',
  author_id uuid references public.users(id) on delete set null,
  tags jsonb default '[]'::jsonb,
  status text default 'draft' check (status in ('draft', 'published')),
  published_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 10. FAQS
create table if not exists public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null,
  answer text not null,
  category text default 'general',
  "order" integer default 0,
  is_published boolean default true,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 11. SOCIAL LINKS
create table if not exists public.social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  url text not null,
  icon text default '',
  "order" integer default 0,
  is_active boolean default true,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 12. BANNERS
create table if not exists public.banners (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text default '',
  image_url text not null,
  link_url text default '',
  cta_text text default '',
  placement text default 'home',
  "order" integer default 0,
  is_active boolean default true,
  starts_at timestamptz,
  ends_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 13. CATEGORIES
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text default '',
  image_url text default '',
  parent_id uuid references public.categories(id) on delete set null,
  is_active boolean default true,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 14. PRODUCTS
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null,
  short_description text default '',
  sku text unique,
  price numeric not null default 0,
  sale_price numeric,
  stock integer default 0,
  category_id uuid references public.categories(id) on delete set null,
  images jsonb default '[]'::jsonb,
  tags jsonb default '[]'::jsonb,
  is_featured boolean default false,
  is_published boolean default true,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 15. ORDERS
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric not null default 0,
  tax numeric default 0,
  shipping numeric default 0,
  total numeric not null default 0,
  status text default 'pending' check (status in ('pending', 'paid', 'processing', 'shipped', 'completed', 'cancelled', 'refunded')),
  payment_status text default 'unpaid' check (payment_status in ('unpaid', 'paid', 'failed', 'refunded')),
  payment_method text default '',
  transaction_id text default '',
  shipping_address jsonb default '{}'::jsonb,
  notes text default '',
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 16. PAGE CONTENTS
create table if not exists public.page_contents (
  id uuid primary key default gen_random_uuid(),
  key text not null unique check (key in ('homepage', 'about', 'contact', 'website-settings')),
  title text default '',
  content jsonb default '{}'::jsonb,
  updated_by uuid references public.users(id) on delete set null,
  deleted_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Attach updated_at triggers
do $$
declare
  t text;
begin
  foreach t in array array[
    'users','projects','skills','certificates','education','testimonials',
    'messages','chat_sessions','blog_posts','faqs','social_links',
    'banners','categories','products','orders','page_contents'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I;', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at();', t, t);
  end loop;
end $$;

-- Enable Supabase Realtime for live chat & admin message notifications
do $$
begin
  alter publication supabase_realtime add table public.chat_messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.chat_sessions;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;
