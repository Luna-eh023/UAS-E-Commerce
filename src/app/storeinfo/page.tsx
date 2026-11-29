"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import ProductCard from "@/components/ProductCard";
import CartButton from "@/components/CartButton";
import { useCart } from "@/components/CartContext";
import type { Product } from "@/lib/products";
import {
  getStore,
  getStores,
  productsOfStore,
  type Store,
} from "@/lib/stores";

type SortKey = "popular" | "low" | "high";

function StoreView({ store, all }: { store: Store; all: Product[] }) {
  const { addToCart } = useCart();

  const [tab, setTab] = useState("home");
  const [sort, setSort] = useState<SortKey>("popular");

  const tabs = [
    { id: "home", label: "Beranda" },
    { id: "all", label: "Semua Produk" },
    ...store.categories.map((c) => ({ id: c, label: c })),
  ];

  let shown = all;

  if (tab !== "home" && tab !== "all") {
    shown = shown.filter((p) => p.category === tab);
  }

  shown = [...shown].sort((a, b) =>
    tab === "home" || sort === "popular"
      ? b.reviewCount - a.reviewCount
      : sort === "low"
        ? a.price - b.price
        : b.price - a.price
  );

  return (
    <main className="container py-4 py-md-5">
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-3 mb-4">
        <Link
          href="/produk"
          className="text-decoration-none text-success fw-semibold"
        >
          ← Kembali ke Produk
        </Link>

        <CartButton />
      </div>

      {/* Header toko */}
      <div className="card border-0 shadow-sm mb-4">
        <div className="card-body p-4">
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <div
              className="rounded-circle bg-success text-white d-flex align-items-center justify-content-center fw-bold"
              style={{ width: 72, height: 72, fontSize: 28, flexShrink: 0 }}
            >
              {store.name.charAt(0).toUpperCase()}
            </div>

            <div>
              <h1 className="h4 fw-bold mb-1">{store.name}</h1>

              <div className="text-muted small">
                <span className="text-warning">★</span>{" "}
                {store.rating.toFixed(1)} ({store.reviewCount} ulasan)
                {" · "}
                {store.productCount} produk
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab */}
      <ul className="nav nav-tabs mb-4" role="tablist">
        {tabs.map((t) => (
          <li key={t.id} className="nav-item" role="presentation">
            <button
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`nav-link ${tab === t.id ? "active" : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
        <h2 className="h5 fw-bold mb-0">
          {tab === "home"
            ? "Rekomendasi untuk kamu"
            : `${shown.length} produk`}
        </h2>

        {tab !== "home" && (
          <label className="d-flex align-items-center gap-2 small text-muted">
            Urutkan
            <select
              className="form-select form-select-sm"
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
            >
              <option value="popular">Terpopuler</option>
              <option value="low">Harga: terendah ke tertinggi</option>
              <option value="high">Harga: tertinggi ke terendah</option>
            </select>
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <div className="text-center py-5 bg-body-tertiary rounded-4">
          <p className="mb-0 text-muted">Produk tidak ditemukan.</p>
        </div>
      ) : (
        <div className="row g-3 g-md-4">
          {shown.map((product) => (
            <div className="col-6 col-md-4 col-xl-3" key={product.id}>
              <ProductCard product={product} onAddToCart={addToCart} />
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

function StoreLoader() {
  const params = useSearchParams();
  const slug = params.get("store"); // /storeinfo?store=digeboy-computer
  const store = slug ? getStore(slug) : null;

  if (!store) {
    return (
      <main className="container py-5">
        <div className="text-center py-5">
          <h2 className="fw-bold">Toko tidak ditemukan</h2>

          <p className="text-muted">Pilih salah satu toko di bawah ini.</p>

          <div className="d-flex flex-wrap justify-content-center gap-2">
            {getStores().map((s) => (
              <Link
                key={s.slug}
                href={`/storeinfo?store=${s.slug}`}
                className="btn btn-outline-success"
              >
                {s.name}
              </Link>
            ))}
          </div>
        </div>
      </main>
    );
  }

  return (
    <StoreView
      key={store.slug}
      store={store}
      all={productsOfStore(store.slug)}
    />
  );
}

export default function StoreInfoPage() {
  return (
    <Suspense fallback={null}>
      <StoreLoader />
    </Suspense>
  );
}
