import { PRODUCTS, type Product } from "@/lib/products";

// Stores are derived from the storeName on each product, so there is no
// separate stores collection to keep in sync.

export type Store = {
  slug: string;
  name: string;
  productCount: number;
  rating: number; // average, weighted by review count
  reviewCount: number;
  categories: string[];
};

export function storeSlug(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function productsOfStore(slug: string): Product[] {
  return PRODUCTS.filter((p) => storeSlug(p.storeName) === slug);
}

function buildStore(slug: string, products: Product[]): Store {
  const reviewCount = products.reduce((sum, p) => sum + p.reviewCount, 0);

  const rating =
    reviewCount > 0
      ? products.reduce((sum, p) => sum + p.rating * p.reviewCount, 0) /
        reviewCount
      : 0;

  return {
    slug,
    name: products[0].storeName,
    productCount: products.length,
    rating,
    reviewCount,
    categories: Array.from(new Set(products.map((p) => p.category))),
  };
}

export function getStore(slug: string): Store | null {
  const products = productsOfStore(slug);

  return products.length > 0 ? buildStore(slug, products) : null;
}

export function getStores(): Store[] {
  const slugs = Array.from(new Set(PRODUCTS.map((p) => storeSlug(p.storeName))));

  return slugs.map((slug) => buildStore(slug, productsOfStore(slug)));
}
