import { t as __exportAll } from "./rolldown-runtime_D8jQpDG7.mjs";
import { r as deleteProduct, u as updateProduct } from "./db_CTBBhIk4.mjs";
import { l as validateProductPayload, o as isRequestAuthenticated } from "./auth_B0ohMqWU.mjs";
// src/pages/api/products/[id].ts
var _id__exports = /* @__PURE__ */ __exportAll({
	DELETE: () => DELETE,
	PUT: () => PUT,
	prerender: () => false
});
var PUT = async ({ params, request }) => {
	if (!isRequestAuthenticated(request)) return new Response(JSON.stringify({ error: "Unauthorized" }), {
		status: 401,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
	const id = params.id;
	if (!id || typeof id !== "string") return new Response(JSON.stringify({ error: "Missing product ID." }), {
		status: 400,
		headers: { "Content-Type": "application/json" }
	});
	let body;
	try {
		body = await request.json();
	} catch {
		return new Response(JSON.stringify({ error: "Invalid JSON request." }), {
			status: 400,
			headers: { "Content-Type": "application/json" }
		});
	}
	const validated = validateProductPayload(body);
	if ("error" in validated) return new Response(JSON.stringify({ error: validated.error }), {
		status: 400,
		headers: { "Content-Type": "application/json" }
	});
	const updated = await updateProduct(id, validated.data);
	if (!updated) return new Response(JSON.stringify({ error: "Product not found." }), {
		status: 404,
		headers: { "Content-Type": "application/json" }
	});
	return new Response(JSON.stringify({ product: updated }), {
		status: 200,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
};
var DELETE = async ({ params, request }) => {
	if (!isRequestAuthenticated(request)) return new Response(JSON.stringify({ error: "Unauthorized" }), {
		status: 401,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
	const id = params.id;
	if (!id || typeof id !== "string") return new Response(JSON.stringify({ error: "Missing product ID." }), {
		status: 400,
		headers: { "Content-Type": "application/json" }
	});
	if (!await deleteProduct(id)) return new Response(JSON.stringify({ error: "Product not found." }), {
		status: 404,
		headers: { "Content-Type": "application/json" }
	});
	return new Response(JSON.stringify({ ok: true }), {
		status: 200,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
};
// \0virtual:astro:page:src/pages/api/products/[id]@_@ts
var page = () => _id__exports;
export { page };
