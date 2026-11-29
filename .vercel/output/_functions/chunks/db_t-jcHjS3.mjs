import { r as initialProducts } from "./products_BWQgmy38.mjs";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
// src/lib/db.ts
var DATA_DIR = path.resolve(process.cwd(), "data");
var DB_PATH = path.join(DATA_DIR, "amanah.db");
function getDb() {
	const g = globalThis;
	if (g.__amanahDb) return g.__amanahDb;
	fs.mkdirSync(DATA_DIR, { recursive: true });
	const db = new DatabaseSync(DB_PATH);
	db.exec("PRAGMA journal_mode = WAL;");
	db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      category TEXT NOT NULL,
      partNumber TEXT,
      compatiblePrinters TEXT,
      imageUrl TEXT NOT NULL,
      description TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      inquiryOnly INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      passwordHash TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      type TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT NOT NULL,
      organization TEXT,
      subject TEXT,
      message TEXT,
      itemsJson TEXT,
      createdAt TEXT NOT NULL
    );
  `);
	if (db.prepare("SELECT COUNT(*) as count FROM products").get().count === 0) {
		const now = (/* @__PURE__ */ new Date()).toISOString();
		const insertStmt = db.prepare(`
      INSERT INTO products (
        id, slug, brand, model, category, partNumber, compatiblePrinters,
        imageUrl, description, stock, inquiryOnly, createdAt, updatedAt
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
		for (const p of initialProducts) insertStmt.run(p.id, p.slug, p.brand, p.model, p.category, p.partNumber || "", p.compatiblePrinters || "", p.imageUrl, p.description, p.stock, p.inquiryOnly ? 1 : 0, now, now);
	}
	g.__amanahDb = db;
	return db;
}
function mapRow(row) {
	return {
		id: row.id,
		slug: row.slug,
		brand: row.brand,
		model: row.model,
		category: row.category,
		partNumber: row.partNumber || void 0,
		compatiblePrinters: row.compatiblePrinters || void 0,
		imageUrl: row.imageUrl,
		description: row.description,
		stock: row.stock,
		inquiryOnly: Boolean(row.inquiryOnly)
	};
}
function slugify(text) {
	return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
function getAllProducts() {
	return getDb().prepare("SELECT id, slug, brand, model, category, partNumber, compatiblePrinters, imageUrl, description, stock, inquiryOnly FROM products ORDER BY rowid ASC").all().map(mapRow);
}
function getProductBySlug(slug) {
	const row = getDb().prepare("SELECT id, slug, brand, model, category, partNumber, compatiblePrinters, imageUrl, description, stock, inquiryOnly FROM products WHERE slug = ?").get(slug);
	return row ? mapRow(row) : null;
}
function getProductById(id) {
	const row = getDb().prepare("SELECT id, slug, brand, model, category, partNumber, compatiblePrinters, imageUrl, description, stock, inquiryOnly FROM products WHERE id = ?").get(id);
	return row ? mapRow(row) : null;
}
function getProductsByBrandSlug(brandSlug) {
	const matched = getAllProducts().filter((p) => slugify(p.brand) === brandSlug.toLowerCase());
	return {
		brand: matched.length > 0 ? matched[0].brand : null,
		products: matched
	};
}
function getProductsByCategorySlug(categorySlug) {
	const matched = getAllProducts().filter((p) => slugify(p.category) === categorySlug.toLowerCase());
	return {
		category: matched.length > 0 ? matched[0].category : null,
		products: matched
	};
}
function ensureUniqueSlug(db, baseSlug, excludeId) {
	const cleanBase = baseSlug || "product";
	let candidate = cleanBase;
	let counter = 2;
	while (true) {
		if (!(excludeId ? db.prepare("SELECT id FROM products WHERE slug = ? AND id != ?").get(candidate, excludeId) : db.prepare("SELECT id FROM products WHERE slug = ?").get(candidate))) return candidate;
		candidate = `${cleanBase}-${counter}`;
		counter++;
	}
}
function createProduct(input) {
	const db = getDb();
	const id = "p_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
	const slug = ensureUniqueSlug(db, slugify(input.model));
	const now = (/* @__PURE__ */ new Date()).toISOString();
	db.prepare(`
    INSERT INTO products (
      id, slug, brand, model, category, partNumber, compatiblePrinters,
      imageUrl, description, stock, inquiryOnly, createdAt, updatedAt
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
  `).run(id, slug, input.brand, input.model, input.category, input.partNumber || "", input.compatiblePrinters || "", input.imageUrl, input.description, input.stock, now, now);
	return getProductById(id);
}
function updateProduct(id, input) {
	const db = getDb();
	if (!getProductById(id)) return null;
	const slug = ensureUniqueSlug(db, slugify(input.model), id);
	const now = (/* @__PURE__ */ new Date()).toISOString();
	db.prepare(`
    UPDATE products
    SET slug = ?, brand = ?, model = ?, category = ?, partNumber = ?,
        compatiblePrinters = ?, imageUrl = ?, description = ?, stock = ?, updatedAt = ?
    WHERE id = ?
  `).run(slug, input.brand, input.model, input.category, input.partNumber || "", input.compatiblePrinters || "", input.imageUrl, input.description, input.stock, now, id);
	return getProductById(id);
}
function deleteProduct(id) {
	return getDb().prepare("DELETE FROM products WHERE id = ?").run(id).changes > 0;
}
function getClaimedAdminHash() {
	const row = getDb().prepare("SELECT passwordHash FROM admin_config WHERE id = 1").get();
	return row ? row.passwordHash : null;
}
function claimAdminPasswordHash(passwordHash) {
	const db = getDb();
	const now = (/* @__PURE__ */ new Date()).toISOString();
	return db.prepare("INSERT OR IGNORE INTO admin_config (id, passwordHash, createdAt) VALUES (1, ?, ?)").run(passwordHash, now).changes > 0;
}
function recordInquiry(entry) {
	const res = getDb().prepare(`
      INSERT INTO inquiries (type, name, phone, organization, subject, message, itemsJson, createdAt)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(entry.type, entry.name, entry.phone, entry.organization || "", entry.subject || "", entry.message || "", entry.items ? JSON.stringify(entry.items) : "[]", (/* @__PURE__ */ new Date()).toISOString());
	return Number(res.lastInsertRowid);
}
export { getClaimedAdminHash as a, getProductsByCategorySlug as c, getAllProducts as i, recordInquiry as l, createProduct as n, getProductBySlug as o, deleteProduct as r, getProductsByBrandSlug as s, claimAdminPasswordHash as t, updateProduct as u };
