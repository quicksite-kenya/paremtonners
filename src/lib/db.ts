
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Product } from '../data/products';

type ProductRow = {
  id: string;
  slug: string;
  brand: string;
  model: string;
  category: string;
  part_number: string | null;
  compatible_printers: string | null;
  image_url: string;
  description: string;
  stock: number;
  price: number | null;
  inquiry_only: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductInput = {
  brand: string;
  model: string;
  category: string;
  partNumber?: string;
  compatiblePrinters?: string;
  imageUrl: string;
  description: string;
  stock: number;
  price?: number | null;
};

type InquiryInput = {
  type: 'contact' | 'quote';
  name: string;
  phone: string;
  organization?: string;
  subject?: string;
  message?: string;
  items?: unknown[];
};

let supabaseInstance: SupabaseClient | null = null;

export function getDb(): SupabaseClient {
  if (supabaseInstance) return supabaseInstance;

  const url = (import.meta.env.SUPABASE_URL || process.env.SUPABASE_URL)?.trim();
  const secret = (import.meta.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEY)?.trim();

  if (!url || !secret) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variable.'
    );
  }

  supabaseInstance = createClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return supabaseInstance;
}

function mapRow(row: ProductRow): Product {
  return {
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    model: row.model,
    category: row.category,
    partNumber: row.part_number || undefined,
    compatiblePrinters: row.compatible_printers || undefined,
    imageUrl: row.image_url,
    description: row.description,
    stock: row.stock,
    price: row.price ?? null,
    inquiryOnly: Boolean(row.inquiry_only),
  };
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function getAllProducts(): Promise<Product[]> {
  const { data, error } = await getDb()
    .from('products')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) throw error;

  return (data as ProductRow[]).map(mapRow);
}

export async function getProductBySlug(
  slug: string
): Promise<Product | null> {
  const { data, error } = await getDb()
    .from('products')
    .select('*')
    .eq('slug', slug)
    .maybeSingle();

  if (error) throw error;

  return data ? mapRow(data as ProductRow) : null;
}

export async function getProductById(
  id: string
): Promise<Product | null> {
  const { data, error } = await getDb()
    .from('products')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;

  return data ? mapRow(data as ProductRow) : null;
}

export async function getProductsByBrandSlug(
  brandSlug: string
): Promise<{ brand: string | null; products: Product[] }> {
  const all = await getAllProducts();
  const matched = all.filter(
    (product) => slugify(product.brand) === brandSlug.toLowerCase()
  );

  return {
    brand: matched.length > 0 ? matched[0].brand : null,
    products: matched,
  };
}

export async function getProductsByCategorySlug(
  categorySlug: string
): Promise<{ category: string | null; products: Product[] }> {
  const all = await getAllProducts();
  const matched = all.filter(
    (product) => slugify(product.category) === categorySlug.toLowerCase()
  );

  return {
    category: matched.length > 0 ? matched[0].category : null,
    products: matched,
  };
}

async function ensureUniqueSlug(
  baseSlug: string,
  excludeId?: string
): Promise<string> {
  const cleanBase = baseSlug || 'product';
  let candidate = cleanBase;
  let counter = 2;

  while (true) {
    let query = getDb()
      .from('products')
      .select('id')
      .eq('slug', candidate);

    if (excludeId) {
      query = query.neq('id', excludeId);
    }

    const { data, error } = await query.maybeSingle();

    if (error) throw error;
    if (!data) return candidate;

    candidate = `${cleanBase}-${counter}`;
    counter++;
  }
}

export async function createProduct(
  input: ProductInput
): Promise<Product> {
  const id =
    'p_' +
    Date.now().toString(36) +
    '_' +
    Math.random().toString(36).slice(2, 6);

  const slug = await ensureUniqueSlug(slugify(input.model));

  const { data, error } = await getDb()
    .from('products')
    .insert({
      id,
      slug,
      brand: input.brand,
      model: input.model,
      category: input.category,
      part_number: input.partNumber || null,
      compatible_printers: input.compatiblePrinters || null,
      image_url: input.imageUrl,
      description: input.description,
      stock: input.stock,
      price: input.price ?? null,
      inquiry_only: true,
    })
    .select('*')
    .single();

  if (error) throw error;

  return mapRow(data as ProductRow);
}

export async function updateProduct(
  id: string,
  input: ProductInput
): Promise<Product | null> {
  const existing = await getProductById(id);
  if (!existing) return null;

  const slug = await ensureUniqueSlug(slugify(input.model), id);

  const { data, error } = await getDb()
    .from('products')
    .update({
      slug,
      brand: input.brand,
      model: input.model,
      category: input.category,
      part_number: input.partNumber || null,
      compatible_printers: input.compatiblePrinters || null,
      image_url: input.imageUrl,
      description: input.description,
      stock: input.stock,
      price: input.price ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw error;

  return data ? mapRow(data as ProductRow) : null;
}

export async function deleteProduct(id: string): Promise<boolean> {
  const { data, error } = await getDb()
    .from('products')
    .delete()
    .eq('id', id)
    .select('id');

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}

export async function getClaimedAdminHash(): Promise<string | null> {
  const { data, error } = await getDb()
    .from('admin_config')
    .select('password_hash')
    .eq('id', 1)
    .maybeSingle();

  if (error) throw error;

  return data?.password_hash ?? null;
}

export async function claimAdminPasswordHash(
  passwordHash: string
): Promise<boolean> {
  const { error } = await getDb()
    .from('admin_config')
    .insert({
      id: 1,
      password_hash: passwordHash,
    });

  if (error) {
    if (error.code === '23505') return false;
    throw error;
  }

  return true;
}

export async function recordInquiry(
  entry: InquiryInput
): Promise<number> {
  const { data, error } = await getDb()
    .from('inquiries')
    .insert({
      type: entry.type,
      name: entry.name,
      phone: entry.phone,
      organization: entry.organization || null,
      subject: entry.subject || null,
      message: entry.message || null,
      items_json: entry.items ?? [],
    })
    .select('id')
    .single();

  if (error) throw error;

  return Number(data.id);
}


