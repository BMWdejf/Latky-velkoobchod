import { slugify } from "./product-slug";

/**
 * Price list tree (strom ceníku) for the breadcrumb. Flexibee describes it with
 * two evidences: `strom` (nodes with a parent `otec`) and `strom-cenik` (which
 * product sits in which node). A product's category path is the chain of node
 * names from the top category down to the node it is assigned to.
 * @see https://podpora.flexibee.eu/cs/articles/5615241-strom-ceniku-pres-rest-api
 */
export const FLEXIBEE_TREE = {
  nodes: "strom",
  assignments: "strom-cenik",
} as const;

export const TREE_NODE_DETAIL = "custom:id,kod,nazev,otec,hladina";
export const TREE_ASSIGNMENT_DETAIL = "custom:idZaznamu,uzel";

/** Code of the tree root ("Strom ceníku"). It is not shown in the breadcrumb. */
export const TREE_ROOT_CODE = "STR_CEN";

/**
 * Flexibee system containers ("Připojené položky", "Nepřipojené položky") that
 * wrap the real categories. They are never part of the breadcrumb.
 */
const SYSTEM_NODE_NAME = /^(ne)?připojen[eé] položky$/i;

export type TreeNode = {
  id: string;
  /** System nodes such as "Nepřipojené položky" have no code. */
  code: string | null;
  name: string;
  parentId: string | null;
  level: number;
};

/** Numeric id from a Flexibee reference (`/c/firma/strom/4.json`) or a plain id. */
export const idFromRef = (ref: unknown): string | null => {
  const text = String(ref ?? "").trim();
  const match = /\/(\d+)(?:\.json)?$/.exec(text);
  if (match?.[1]) {
    return match[1];
  }
  return /^\d+$/.test(text) ? text : null;
};

const nullableText = (value: unknown): string | null => {
  const text = String(value ?? "").trim();
  return text === "" ? null : text;
};

export const toTreeNodes = (
  rows: Record<string, unknown>[],
): Map<string, TreeNode> => {
  const nodes = new Map<string, TreeNode>();
  for (const row of rows) {
    const id = idFromRef(row.id);
    const name = nullableText(row.nazev);
    if (!id || !name) {
      continue;
    }
    const code = nullableText(row.kod);
    nodes.set(id, {
      id,
      code: code?.replace(/^code:/, "") ?? null,
      name,
      parentId: idFromRef(row["otec@ref"]) ?? idFromRef(row.otec),
      level: Number(row.hladina) || 0,
    });
  }
  return nodes;
};

/** Product id -> ids of the tree nodes it is assigned to. */
export const toAssignments = (
  rows: Record<string, unknown>[],
): Map<string, string[]> => {
  const assignments = new Map<string, string[]>();
  for (const row of rows) {
    const productId =
      idFromRef(row["idZaznamu@ref"]) ?? idFromRef(row.idZaznamu);
    const nodeId = idFromRef(row["uzel@ref"]) ?? idFromRef(row.uzel);
    if (!productId || !nodeId) {
      continue;
    }
    assignments.set(productId, [...(assignments.get(productId) ?? []), nodeId]);
  }
  return assignments;
};

/** Names of the real categories from the top one down to the node. */
const namesDownTo = (
  start: TreeNode | undefined,
  nodes: Map<string, TreeNode>,
): string[] => {
  const names: string[] = [];
  const seen = new Set<string>();
  let node = start;
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    if (node.code !== TREE_ROOT_CODE && !SYSTEM_NODE_NAME.test(node.name)) {
      names.unshift(node.name);
    }
    node = node.parentId ? nodes.get(node.parentId) : undefined;
  }
  return names;
};

/** Nodes with a code the product is assigned to, deepest first. */
const nodesOf = (
  productId: string,
  nodes: Map<string, TreeNode>,
  assignments: Map<string, string[]>,
): TreeNode[] =>
  (assignments.get(productId) ?? [])
    .map((id) => nodes.get(id))
    .filter(
      (node): node is TreeNode => node !== undefined && node.code !== null,
    )
    .sort((a, b) => b.level - a.level);

/**
 * Category names from the top category to the product's node, without the tree
 * root. A product in several nodes uses the deepest node that has a code.
 */
export const categoryPath = (
  productId: string,
  nodes: Map<string, TreeNode>,
  assignments: Map<string, string[]>,
): string[] => namesDownTo(nodesOf(productId, nodes, assignments)[0], nodes);

/** A category as the menu and the search use it. */
export type ProductCategory = {
  /** Used in the address: `latky-teplakoviny`. Built from the names of the path. */
  key: string;
  label: string;
  /** Key of the category above; null for a top category. */
  parentKey: string | null;
};

/** The menu and the search offer the top categories and the ones right below them. */
const CATEGORY_LEVELS = 2;

/** Every category the product belongs to, across all nodes it is assigned to. */
export const productCategories = (
  productId: string,
  nodes: Map<string, TreeNode>,
  assignments: Map<string, string[]>,
): ProductCategory[] => {
  const found = new Map<string, ProductCategory>();
  for (const node of nodesOf(productId, nodes, assignments)) {
    let parentKey: string | null = null;
    for (const label of namesDownTo(node, nodes).slice(0, CATEGORY_LEVELS)) {
      const key: string = [parentKey, slugify(label)].filter(Boolean).join("-");
      found.set(key, { key, label, parentKey });
      parentKey = key;
    }
  }
  return [...found.values()];
};

/** Keys of the main categories; each has its own page (`/latky`). */
export const topCategoryKeys = (nodes: Map<string, TreeNode>): Set<string> => {
  const keys = new Set<string>();
  for (const node of nodes.values()) {
    const names = namesDownTo(node, nodes);
    if (names.length === 1 && names[0]) {
      keys.add(slugify(names[0]));
    }
  }
  return keys;
};
