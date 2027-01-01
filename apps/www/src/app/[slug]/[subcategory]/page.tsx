export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { SearchParamValues } from "@/lib/products";
import {
  CategoryPage,
  categoryMetadata,
  findCategory,
} from "../../hledat/category-page";

type PageProps = {
  params: Promise<{ slug: string; subcategory: string }>;
  searchParams: Promise<SearchParamValues>;
};

const categoryOf = async (params: PageProps["params"]) => {
  const { slug, subcategory } = await params;
  return findCategory(`/${slug}/${subcategory}`);
};

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const category = await categoryOf(params);
  return category ? categoryMetadata(category, await searchParams) : {};
}

/** Category below a main one: `/latky/teplakoviny`. */
export default async function SubcategoryPage({
  params,
  searchParams,
}: PageProps) {
  const category = await categoryOf(params);
  if (!category) {
    notFound();
  }
  return <CategoryPage category={category} searchParams={await searchParams} />;
}
