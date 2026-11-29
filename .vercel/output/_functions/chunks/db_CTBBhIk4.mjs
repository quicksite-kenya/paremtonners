import { r as initialProducts } from "./products_GIq9VTer.mjs";
import { createClient } from "@supabase/supabase-js";
// src/lib/supabase.ts
var supabaseClient = null;
function getSupabase() {
	if (supabaseClient) return supabaseClient;
	const url = process.env.SUPABASE_URL;
	const secretKey = process.env.SUPABASE_SECRET_KEY;
	if (!url || !secretKey) throw new Error("Missing SUPABASE_URL or SUPABASE_SECRET_KEY environment variables.");
	supabaseClient = createClient(url, secretKey, { auth: {
		persistSession: false,
		autoRefreshToken: false,
		detectSessionInUrl: false
	} });
	return supabaseClient;
}
// src/lib/db.ts
function mapRow(row) {
	return {
		id: row.id,
		slug: row.slug,
		brand: row.brand,
		model: row.model,
		category: row.category,
		partNumber: row.part_number || void 0,
		compatiblePrinters: row.compatible_printers || void 0,
		imageUrl: row.image_url,
		description: row.description,
		stock: row.stock,
		inquiryOnly: row.inquiry_only
	};
}
function slugify(text) {
	return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
async function seedProductsIfEmpty() {
	const supabase = getSupabase();
	const { count, error } = await supabase.from("products").select("id", {
		count: "exact",
		head: true
	});
	if (error) throw error;
	if (count === 0) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const rows = initialProducts.map((p) => ({
			id: p.id,
			slug: p.slug,
			brand: p.brand,
			model: p.model,
			category: p.category,
			part_number: p.partNumber || null,
			compatible_printers: p.compatiblePrinters || null,
			image_url: p.imageUrl,
			description: p.description,
			stock: p.stock,
			inquiry_only: p.inquiryOnly,
			created_at: now,
			updated_at: now
		}));
		const { error: insertError } = await supabase.from("products").upsert(rows, {
			onConflict: "id",
			ignoreDuplicates: true
		});
		if (insertError) throw insertError;
	}
}
async function getAllProducts() {
	await seedProductsIfEmpty();
	const { data, error } = await getSupabase().from("products").select("*").order("created_at", { ascending: true });
	if (error) throw error;
	return (data || []).map(mapRow);
}
async function getProductBySlug(slug) {
	await seedProductsIfEmpty();
	const { data, error } = await getSupabase().from("products").select("*").eq("slug", slug).maybeSingle();
	if (error) throw error;
	return data ? mapRow(data) : null;
}
async function getProductById(id) {
	const { data, error } = await getSupabase().from("products").select("*").eq("id", id).maybeSingle();
	if (error) throw error;
	return data ? mapRow(data) : null;
}
async function getProductsByBrandSlug(brandSlug) {
	const matched = (await getAllProducts()).filter((p) => slugify(p.brand) === brandSlug.toLowerCase());
	return {
		brand: matched.length > 0 ? matched[0].brand : null,
		products: matched
	};
}
async function getProductsByCategorySlug(categorySlug) {
	const matched = (await getAllProducts()).filter((p) => slugify(p.category) === categorySlug.toLowerCase());
	return {
		category: matched.length > 0 ? matched[0].category : null,
		products: matched
	};
}
async function ensureUniqueSlug(baseSlug, excludeId) {
	const supabase = getSupabase();
	const cleanBase = baseSlug || "product";
	let candidate = cleanBase;
	let counter = 2;
	while (true) {
		let query = supabase.from("products").select("id").eq("slug", candidate);
		if (excludeId) query = query.neq("id", excludeId);
		const { data, error } = await query.maybeSingle();
		if (error) throw error;
		if (!data) return candidate;
		candidate = `${cleanBase}-${counter}`;
		counter++;
	}
}
async function createProduct(input) {
	const supabase = getSupabase();
	const id = "p_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
	const slug = await ensureUniqueSlug(slugify(input.model));
	const now = (/* @__PURE__ */ new Date()).toISOString();
	const { data, error } = await supabase.from("products").insert({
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
		inquiry_only: true,
		created_at: now,
		updated_at: now
	}).select("*").single();
	if (error) throw error;
	return mapRow(data);
}
async function updateProduct(id, input) {
	const supabase = getSupabase();
	if (!await getProductById(id)) return null;
	const slug = await ensureUniqueSlug(slugify(input.model), id);
	const { data, error } = await supabase.from("products").update({
		slug,
		brand: input.brand,
		model: input.model,
		category: input.category,
		part_number: input.partNumber || null,
		compatible_printers: input.compatiblePrinters || null,
		image_url: input.imageUrl,
		description: input.description,
		stock: input.stock,
		updated_at: (/* @__PURE__ */ new Date()).toISOString()
	}).eq("id", id).select("*").maybeSingle();
	if (error) throw error;
	return data ? mapRow(data) : null;
}
async function deleteProduct(id) {
	const { data, error } = await getSupabase().from("products").delete().eq("id", id).select("id");
	if (error) throw error;
	return (data?.length || 0) > 0;
}
async function getClaimedAdminHash() {
	const { data, error } = await getSupabase().from("admin_config").select("password_hash").eq("id", 1).maybeSingle();
	if (error) throw error;
	return data?.password_hash || null;
}
async function claimAdminPasswordHash(passwordHash) {
	const { data, error } = await getSupabase().from("admin_config").insert({
		id: 1,
		password_hash: passwordHash,
		created_at: (/* @__PURE__ */ new Date()).toISOString()
	}).select("id").maybeSingle();
	if (error?.code === "23505") return false;
	if (error) throw error;
	return Boolean(data);
}
async function recordInquiry(entry) {
	const { data, error } = await getSupabase().from("inquiries").insert({
		type: entry.type,
		name: entry.name,
		phone: entry.phone,
		organization: entry.organization || null,
		subject: entry.subject || null,
		message: entry.message || null,
		items_json: entry.items || []
	}).select("id").single();
	if (error) throw error;
	return Number(data.id);
}
export { getClaimedAdminHash as a, getProductsByCategorySlug as c, getAllProducts as i, recordInquiry as l, createProduct as n, getProductBySlug as o, deleteProduct as r, getProductsByBrandSlug as s, claimAdminPasswordHash as t, updateProduct as u };
