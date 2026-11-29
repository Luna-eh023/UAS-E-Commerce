"use client";

import { useEffect, useState } from "react";

import {
  DAILY_COIN,
  claimDailyCoin,
  ensureCoinAccount,
  fmtDate,
  todayStr,
  watchCoinAccount,
  watchCoinHistory,
  type CoinAccount,
  type CoinEntry,
} from "@/lib/account";

export default function BonusCoinTab({ uid }: { uid: string }) {
  const [account, setAccount] = useState<CoinAccount | null>(null);
  const [history, setHistory] = useState<CoinEntry[]>([]);
  const [subTab, setSubTab] = useState<"get" | "history">("get");
  const [claiming, setClaiming] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [dbError, setDbError] = useState("");

  useEffect(() => {
    let cancelled = false;
    const unsubs: (() => void)[] = [];

    ensureCoinAccount(uid)
      .then(() => {
        if (cancelled) return;

        unsubs.push(watchCoinAccount(uid, setAccount, setDbError));
        unsubs.push(watchCoinHistory(uid, setHistory, setDbError));
      })
      .catch((err: Error) => {
        if (!cancelled) setDbError(err.message);
      });

    return () => {
      cancelled = true;
      unsubs.forEach((unsub) => unsub());
    };
  }, [uid]);

  const claimedToday = account?.lastClaimDate === todayStr();

  async function handleClaim() {
    setMsg(null);
    setClaiming(true);

    try {
      await claimDailyCoin(uid);
      setMsg({ ok: true, text: `+${DAILY_COIN} coin berhasil diklaim!` });
    } catch (err) {
      setMsg({
        ok: false,
        text: err instanceof Error ? err.message : "Gagal mengklaim coin.",
      });
    } finally {
      setClaiming(false);
    }
  }

  if (dbError) {
    return (
      <div className="alert alert-danger" role="alert">
        Gagal memuat Bonus Coin: {dbError}
      </div>
    );
  }

  if (!account) {
    return (
      <div className="text-center py-4">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="card shadow-sm border-0 mb-3">
        <div className="card-body p-4">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <div
                className="rounded-circle bg-warning text-dark d-flex align-items-center justify-content-center fw-bold"
                style={{ width: 56, height: 56, fontSize: 24, flexShrink: 0 }}
              >
                G
              </div>

              <div>
                <div className="text-muted small">Coin Geboy</div>
                <div className="fs-3 fw-bold lh-1">
                  {account.coins}{" "}
                  <span className="fs-6 fw-normal">Coin</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={handleClaim}
              disabled={claimedToday || claiming}
            >
              {claimedToday
                ? "Sudah diklaim"
                : claiming
                ? "Memproses..."
                : "Dapatkan Coin"}
            </button>
          </div>

          <hr />

          <div className="row text-center">
            <div className="col-6">
              <div className="text-muted small">Coin tersedia</div>
              <div className="fw-bold">{account.coins} Coin</div>
            </div>

            <div className="col-6">
              <div className="text-muted small">Coin akan berakhir</div>
              <div className="fw-bold">
                {account.coinExpiry ? fmtDate(account.coinExpiry, "-") : "-"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`small mb-3 ${msg.ok ? "text-success" : "text-danger"}`}
          role="status"
        >
          {msg.text}
        </div>
      )}

      <ul className="nav nav-pills mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === "get" ? "active" : ""}`}
            onClick={() => setSubTab("get")}
          >
            Dapatkan
          </button>
        </li>

        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${subTab === "history" ? "active" : ""}`}
            onClick={() => setSubTab("history")}
          >
            Riwayat Coin
          </button>
        </li>
      </ul>

      <div className="card shadow-sm border-0">
        <div className="card-body p-4">
          {subTab === "get" ? (
            <div className="d-flex align-items-center justify-content-between gap-3">
              <div>
                <div className="fw-bold">Bonus Coin Harian</div>
                <div className="text-muted small">
                  Klaim +{DAILY_COIN} coin setiap hari.
                </div>
              </div>

              <button
                type="button"
                className="btn btn-outline-primary btn-sm"
                onClick={handleClaim}
                disabled={claimedToday || claiming}
              >
                {claimedToday ? "Sudah diklaim" : "Klaim"}
              </button>
            </div>
          ) : history.length === 0 ? (
            <p className="text-muted mb-0">Belum ada riwayat coin.</p>
          ) : (
            history.map((h, index) => (
              <div
                key={h.id}
                className={`d-flex align-items-center justify-content-between ${
                  index > 0 ? "border-top pt-3 mt-3" : ""
                }`}
              >
                <div>
                  <div className="fw-bold">{h.note}</div>
                  <div className="text-muted small">
                    {new Date(h.createdAt).toLocaleDateString("id-ID")}
                  </div>
                </div>

                <span className="fw-bold text-success">+{h.amount}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </>
  );
}
