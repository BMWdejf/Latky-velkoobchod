import { randomUUID } from "node:crypto";
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from "node:http";
import type { CartLine, CartView } from "@/lib/cart";
import type { CustomerProfile } from "@/lib/customer-profile";
import type { CustomerOrder } from "@/lib/orders";
import type {
  Product,
  ProductCategory,
  ProductDetail,
  SearchResult,
} from "@/lib/products";
import { CATALOG, type CatalogProduct } from "./catalog";

/**
 * Stand-in for apps/api and Neon Auth, so the tests need neither Flexibee nor a
 * database and never place a real order. The web calls both from its server,
 * which is why they cannot be replaced in the browser with `page.route`.
 *
 * The answers are typed with the web's own types. The rules of the real API
 * (pricing, search) are covered by the unit tests in apps/api; here they are
 * only as detailed as the pages need.
 */

/** Every account of the fake Neon Auth has this password. */
export const PASSWORD = "e2e-heslo-123";

/** What the sign-in and the API make of an account; it is the start of its e-mail. */
export type AccountKind = "approved" | "pending" | "unverified";

const EMAIL = /^(approved|pending|unverified)-[\w-]+@e2e\.test$/;

const VAT_RATE = 21;
const FREE_SHIPPING_FROM = 5000;
const SHIPPING = [
  { code: "PPL", label: "PPL", description: "", price: 150 },
  { code: "OSOBNE", label: "Osobní odběr", description: "", price: 0 },
];
const PAYMENT = [
  { code: "PREVOD", label: "Bankovní převod", description: "" },
  { code: "DOBIRKA", label: "Dobírka", description: "" },
];

type Row = { productId: string; quantity: number; step: number };
type Customer = {
  profile: CustomerProfile;
  cart: Row[];
  orders: CustomerOrder[];
};
type Reply = { status: number; body: unknown; cookie?: string };

const ok = (body: unknown): Reply => ({ status: 200, body });
const fail = (status: number, code = "error"): Reply => ({
  status,
  body: { code },
});

const withoutAccents = (text: string): string =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** The same as the API: an anonymous visitor gets neither price nor stock. */
const publicProduct = (
  {
    gsm: _gsm,
    tiers: _tiers,
    categories: _categories,
    ...product
  }: CatalogProduct,
  tier: ProductDetail["viewer"],
): Product =>
  tier === "anonymous"
    ? { ...product, unitPrice: null, stock: null, stockStatus: null }
    : product;

const countCategories = (
  products: readonly CatalogProduct[],
): ProductCategory[] => {
  const counts = new Map<string, ProductCategory>();
  for (const category of products.flatMap((product) => product.categories)) {
    const count = (counts.get(category.key)?.count ?? 0) + 1;
    counts.set(category.key, { ...category, count });
  }
  return [...counts.values()];
};

const search = (
  query: URLSearchParams,
  tier: ProductDetail["viewer"],
): SearchResult => {
  const words = withoutAccents(query.get("q") ?? "")
    .split(/\s+/)
    .filter(Boolean);
  const found = CATALOG.filter((product) =>
    words.every((word) =>
      withoutAccents(`${product.name} ${product.sku}`).includes(word),
    ),
  );
  const weights = (query.get("gsm") ?? "").split(",").filter(Boolean);
  const weighed = found.filter(
    (product) => weights.length === 0 || weights.includes(String(product.gsm)),
  );
  const category = query.get("category");
  const items = weighed.filter(
    (product) =>
      !category || product.categories.some((item) => item.key === category),
  );
  if (query.get("sort") === "price_asc") {
    items.sort((a, b) => a.unitPrice - b.unitPrice);
  }
  const limit = Number(query.get("limit") ?? 6);
  const start = Number(query.get("start") ?? 0);
  return {
    items: items
      .slice(start, start + limit)
      .map((product) => publicProduct(product, tier)),
    total: items.length,
    limit,
    start,
    categories: [
      {
        key: "all",
        label: "Všechny výsledky",
        parentKey: null,
        count: weighed.length,
      },
      ...countCategories(weighed),
    ],
    facets: {
      availability: [],
      fabricType: [],
      gsm: [...new Set(found.map((product) => product.gsm))].map((value) => ({
        value,
        count: found.filter((product) => product.gsm === value).length,
      })),
      widthCm: [],
      certification: [],
      size: [],
      price: null,
    },
  };
};

const detail = (
  product: CatalogProduct,
  tier: ProductDetail["viewer"],
): ProductDetail => ({
  ...publicProduct(product, tier),
  ean: null,
  template: "fabric",
  description: null,
  shortDescription: null,
  imageUrls: [],
  labels: [],
  usps: [],
  details: [],
  categoryPath: [],
  turnstileSiteKey: null,
  setItems: [],
  tiers: tier === "approved" ? product.tiers : [],
  viewer: tier,
});

const priceCart = (
  rows: Row[],
  choice: { shipping?: string | null; payment?: string | null },
): CartView => {
  const items = rows.flatMap((row): CartLine[] => {
    const product = CATALOG.find((item) => item.id === row.productId);
    if (!product) {
      return [];
    }
    const unitPrice =
      product.tiers.findLast((tier) => row.quantity >= tier.from)?.price ??
      product.unitPrice;
    return [
      {
        ...row,
        slug: product.slug,
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        imageUrl: product.imageUrl,
        unitPrice,
        basePrice: product.unitPrice,
        lineTotal: row.quantity * unitPrice,
        available: true,
      },
    ];
  });
  const net = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const free = net >= FREE_SHIPPING_FROM;
  const shippingOptions = SHIPPING.map((option) => ({
    ...option,
    price: free ? 0 : option.price,
  }));
  const shipping =
    shippingOptions.find((option) => option.code === choice.shipping) ??
    shippingOptions[0];
  const payment =
    PAYMENT.find((option) => option.code === choice.payment) ?? PAYMENT[0];
  const shippingNet = shipping?.price ?? 0;
  const vat = ((net + shippingNet) * VAT_RATE) / 100;
  return {
    items,
    pieces: items.reduce((sum, item) => sum + item.quantity, 0),
    net,
    shippingNet,
    shippingOptions,
    selectedShipping: shipping?.code ?? null,
    freeShippingFrom: FREE_SHIPPING_FROM,
    freeShippingMissing: free ? null : FREE_SHIPPING_FROM - net,
    paymentOptions: PAYMENT,
    selectedPayment: payment?.code ?? null,
    vat,
    gross: net + shippingNet + vat,
    vatRate: VAT_RATE,
    currency: "CZK",
  };
};

const readJson = async (
  request: IncomingMessage,
): Promise<Record<string, unknown>> => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(chunk as Buffer);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? (JSON.parse(text) as Record<string, unknown>) : {};
};

const createBackend = () => {
  /** Session token -> e-mail of the account. */
  const sessions = new Map<string, string>();
  const customers = new Map<string, Customer>();
  let lastOrder = 0;

  const accountOf = (email: string) => {
    const id = email.slice(0, email.indexOf("@"));
    return { id, email, name: "Jana Testovací" };
  };

  /** An account is registered as a customer the first time the web asks for it. */
  const customerOf = (authUserId: string): Customer => {
    const known = [...customers.values()].find(
      ({ profile }) => profile.email === `${authUserId}@e2e.test`,
    );
    if (known) {
      return known;
    }
    const id = String(customers.size + 1);
    const customer: Customer = {
      profile: {
        id,
        status: authUserId.startsWith("approved-") ? "approved" : "pending",
        companyName: "E2E Textil s.r.o.",
        companyAddress: "Testovací 1, 110 00 Praha",
        ico: "12345678",
        vatId: null,
        contactName: "Jana Testovací",
        position: "",
        email: `${authUserId}@e2e.test`,
        phone: "+420123456789",
      },
      cart: [],
      orders: [],
    };
    customers.set(id, customer);
    return customer;
  };

  const auth = (
    route: string,
    request: IncomingMessage,
    body: Record<string, unknown>,
  ): Reply => {
    const token = /e2e_session=([\w-]+)/.exec(
      request.headers.cookie ?? "",
    )?.[1];

    switch (route) {
      case "POST /auth/sign-in/email": {
        const email = String(body.email);
        if (!EMAIL.test(email) || body.password !== PASSWORD) {
          return fail(401, "INVALID_EMAIL_OR_PASSWORD");
        }
        if (email.startsWith("unverified-")) {
          return fail(403, "EMAIL_NOT_VERIFIED");
        }
        const session = randomUUID();
        sessions.set(session, email);
        return {
          ...ok({ user: accountOf(email) }),
          cookie: `e2e_session=${session}; Path=/; HttpOnly`,
        };
      }
      case "GET /auth/get-session": {
        const email = token ? sessions.get(token) : undefined;
        return ok(email ? { user: accountOf(email) } : null);
      }
      case "POST /auth/sign-out":
        if (token) {
          sessions.delete(token);
        }
        return ok({ success: true });
      default:
        return fail(404);
    }
  };

  const placeOrder = (
    customer: Customer,
    body: Record<string, unknown>,
  ): Reply => {
    if (customer.cart.length === 0) {
      return fail(409, "cart_empty");
    }
    const { profile } = customer;
    const cart = priceCart(customer.cart, {
      shipping: String(body.shipping),
      payment: String(body.payment),
    });
    lastOrder += 1;
    const order: CustomerOrder = {
      id: String(lastOrder),
      number: `VO-2026-${String(lastOrder).padStart(4, "0")}`,
      createdAt: new Date().toISOString(),
      net: cart.net,
      shippingNet: cart.shippingNet,
      vat: cart.vat,
      gross: cart.gross,
      vatRate: cart.vatRate,
      shippingLabel:
        SHIPPING.find((item) => item.code === cart.selectedShipping)?.label ??
        null,
      paymentLabel:
        PAYMENT.find((item) => item.code === cart.selectedPayment)?.label ??
        null,
      note: String(body.note ?? ""),
      companyName: profile.companyName,
      contactName: profile.contactName,
      email: profile.email,
      phone: profile.phone,
      deliveryAddress: profile.companyAddress,
      items: cart.items,
    };
    customer.orders.unshift(order);
    customer.cart = [];
    return { status: 201, body: order };
  };

  /** `/customers/:id/cart...` and `/customers/:id/orders...` */
  const customerRoute = (
    method: string,
    [customerId = "", section = "", ...rest]: string[],
    query: URLSearchParams,
    body: Record<string, unknown>,
  ): Reply => {
    const customer = customers.get(customerId);
    if (customer?.profile.status !== "approved") {
      return fail(403);
    }
    const productId = rest[1];

    switch (`${method} ${[section, rest[0]].filter(Boolean).join("/")}`) {
      case "GET cart":
        return ok(
          priceCart(customer.cart, {
            shipping: query.get("shipping"),
            payment: query.get("payment"),
          }),
        );
      case "GET cart/count":
        return ok({ count: customer.cart.length });
      case "POST cart/items": {
        const added = body as Row;
        if (!CATALOG.some((product) => product.id === added.productId)) {
          return fail(404);
        }
        const row = customer.cart.find(
          (item) => item.productId === added.productId,
        );
        if (row) {
          row.quantity += added.quantity;
        } else {
          customer.cart.push({ ...added });
        }
        return ok({ ok: true });
      }
      case "PUT cart/items":
        for (const row of customer.cart) {
          if (row.productId === productId) {
            row.quantity = Number(body.quantity);
          }
        }
        return ok({ ok: true });
      case "DELETE cart/items":
        customer.cart = customer.cart.filter(
          (row) => row.productId !== productId,
        );
        return ok({ ok: true });
      case "POST orders":
        return placeOrder(customer, body);
      case "GET orders":
        return ok({
          orders: customer.orders,
          turnover6m: customer.orders.reduce((sum, item) => sum + item.net, 0),
        });
      default: {
        const order = customer.orders.find((item) => item.number === rest[0]);
        return method === "GET" && section === "orders" && order
          ? ok(order)
          : fail(404);
      }
    }
  };

  return async (request: IncomingMessage): Promise<Reply> => {
    const url = new URL(request.url ?? "/", "http://fake-backend");
    const method = request.method ?? "GET";
    const path = url.pathname
      .split("/")
      .filter(Boolean)
      .map(decodeURIComponent);
    const body = await readJson(request);

    if (path[0] === "auth") {
      return auth(`${method} ${url.pathname}`, request, body);
    }

    // The API trusts the web server only with the admin token.
    const trusted = Boolean(request.headers["x-admin-token"]);
    const tier = (
      trusted ? (request.headers["x-viewer-tier"] ?? "anonymous") : "anonymous"
    ) as ProductDetail["viewer"];

    if (method === "GET" && path[0] === "products") {
      if (path.length === 1) {
        const limit = Number(url.searchParams.get("limit") ?? 6);
        const start = Number(url.searchParams.get("start") ?? 0);
        const items = CATALOG.slice(start, start + limit).map((product) =>
          publicProduct(product, tier),
        );
        return ok({ items, limit, start });
      }
      if (path[1] === "search") {
        return ok(search(url.searchParams, tier));
      }
      if (path[1] === "categories") {
        return ok(countCategories(CATALOG));
      }
      const product = CATALOG.find((item) => item.slug === path[1]);
      return product ? ok(detail(product, tier)) : fail(404);
    }
    if (method === "POST" && url.pathname === "/captcha/verify") {
      return ok({ ok: true });
    }
    if (method === "GET" && url.pathname === "/customers/config") {
      return ok({ turnstileSiteKey: null });
    }
    if (path[0] === "customers") {
      if (!trusted) {
        return fail(401);
      }
      return path[1] === "by-auth-user"
        ? ok(customerOf(path[2] ?? "").profile)
        : customerRoute(method, path.slice(1), url.searchParams, body);
    }
    return fail(404);
  };
};

const send = (response: ServerResponse, reply: Reply): void => {
  response.writeHead(reply.status, {
    "Content-Type": "application/json",
    ...(reply.cookie ? { "Set-Cookie": reply.cookie } : {}),
  });
  response.end(JSON.stringify(reply.body));
};

export const startFakeBackend = async (port: number): Promise<Server> => {
  const handle = createBackend();
  const server = createServer((request, response) => {
    handle(request).then(
      (reply) => send(response, reply),
      (error: unknown) => {
        console.error("Fake backend failed", request.url, error);
        send(response, fail(500));
      },
    );
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, resolve);
  });
  return server;
};
