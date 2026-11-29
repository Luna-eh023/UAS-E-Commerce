"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import {
  SHOP_URL,
  VOUCHER_CODES,
  addVoucherByCode,
  deleteVoucher,
  fmtDate,
  shortRupiah,
  watchVouchers,
  type VoucherCategory,
  type WalletVoucher,
} from "@/lib/account";

const FILTERS: ("Semua" | VoucherCategory)[] = [
  "Semua",
  "Geboy",
  "GeboyVIP",
  "Toko",
  "GeboyFood",
];

const SIDE_COLOR: Record<VoucherCategory, string> = {
  Geboy: "#62c283",
  GeboyVIP: "#c9a227",
  Toko: "#e58fb0",
  GeboyFood: "#e8803a",
};

export default function VoucherTab({ uid }: { uid: string }) {
  const [vouchers, setVouchers] = useState<WalletVoucher[]>([]);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("Semua");
  const [code, setCode] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dbError, setDbError] = useState("");

  useEffect(() => {
    return watchVouchers(uid, setVouchers, setDbError);
  }, [uid]);

  async function handleAdd() {
    setMsg(null);
    setSaving(true);

    try {
      await addVoucherByCode(uid, code);
      setCode("");
      setMsg({ ok: true, text: "Voucher berhasil ditambahkan." });
    } catch (err) {
      setMsg({
        ok: false,
        text:
          err instanceof Error ? err.message : "Gagal menambahkan voucher.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    try {
      await deleteVoucher(uid, id);
    } catch {
      setMsg({ ok: false, text: "Gagal menghapus voucher." });
    }
  }

  const shown = vouchers.filter(
    (v) => filter === "Semua" || v.category === filter
  );

  return (
    <>
      {dbError && (
        <div className="alert alert-danger" role="alert">
          Gagal memuat voucher: {dbError}
        </div>
      )}

      <div className="card shadow-sm border-0 mb-4">
        <div className="card-body p-4">
          <h2 className="h5 fw-bold mb-3">Tambah Voucher</h2>

          <div className="input-group">
            <input
              type="text"
              className="form-control"
              placeholder="Masukkan kode voucher"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleAdd();
                }
              }}
            />

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleAdd}
              disabled={saving || !code.trim()}
            >
              {saving ? "Menyimpan..." : "Simpan"}
            </button>
          </div>

          {msg && (
            <div
              className={`small mt-2 ${
                msg.ok ? "text-success" : "text-danger"
              }`}
              role="status"
            >
              {msg.text}
            </div>
          )}

          <small className="text-muted d-block mt-2">
            Coba kode: {VOUCHER_CODES.join(", ")}
          </small>
        </div>
      </div>

      <div className="d-flex flex-wrap gap-2 mb-3">
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            className={`btn btn-sm ${
              filter === f ? "btn-primary" : "btn-outline-secondary"
            }`}
            onClick={() => setFilter(f)}
          >
            {f}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="text-muted">Belum ada voucher di kategori ini.</p>
      ) : (
        <div className="row g-3">
          {shown.map((v) => (
            <div key={v.id} className="col-12 col-md-6">
              <div className="card shadow-sm border-0 h-100 overflow-hidden">
                <div className="d-flex h-100">
                  <div
                    className="d-flex align-items-center justify-content-center text-white fw-bold small px-2 text-center"
                    style={{
                      background: SIDE_COLOR[v.category],
                      width: 84,
                      flexShrink: 0,
                    }}
                  >
                    {v.category}
                  </div>

                  <div className="card-body p-3">
                    <div className="fw-bold">{v.title}</div>

                    <div className="text-muted small">
                      Min. Blj {shortRupiah(v.minSpend)}
                    </div>

                    <div className="fw-semibold font-monospace my-1">
                      {v.code}
                    </div>

                    <div className="text-muted small mb-2">
                      Hingga {fmtDate(v.validUntil)}
                    </div>

                    <div className="d-flex align-items-center gap-3">
                      <Link
                        href={SHOP_URL}
                        className="btn btn-outline-primary btn-sm"
                      >
                        Pakai Nanti
                      </Link>

                      <button
                        type="button"
                        className="btn btn-link btn-sm text-danger p-0"
                        onClick={() => handleDelete(v.id)}
                      >
                        Hapus
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
