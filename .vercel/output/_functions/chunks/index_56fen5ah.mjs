import { t as __exportAll } from "./rolldown-runtime_D8jQpDG7.mjs";
import { i as getAllProducts, n as createProduct } from "./db_CTBBhIk4.mjs";
import { l as validateProductPayload, o as isRequestAuthenticated } from "./auth_B0ohMqWU.mjs";
// src/pages/api/products/index.ts
var products_exports = /* @__PURE__ */ __exportAll({
	GET: () => GET,
	POST: () => POST,
	prerender: () => false
});
var GET = async () => {
	const products = await getAllProducts();
	return new Response(JSON.stringify({ products }), {
		status: 200,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
};
var POST = async ({ request }) => {
	if (!isRequestAuthenticated(request)) return new Response(JSON.stringify({ error: "Unauthorized" }), {
		status: 401,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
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
	const created = await createProduct(validated.data);
	return new Response(JSON.stringify({ product: created }), {
		status: 201,
		headers: {
			"Content-Type": "application/json",
			"Cache-Control": "no-store"
		}
	});
};
// \0virtual:astro:page:src/pages/api/products/index@_@ts
var page = () => products_exports;
export { page };
