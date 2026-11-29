import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  onSnapshot,
  runTransaction,
  setDoc,
} from "firebase/firestore";

import { db } from "@/lib/firebase";
import { VOUCHERS, type Voucher as CheckoutVoucher } from "@/lib/vouchers";

// Voucher wallet + Bonus Coin for the Akun page.
// Ported from the Bunga branch, but keyed to the real logged-in user:
//   users/{uid}                 -> coins, coinExpiry, lastClaimDate (merged
//                                  into the same doc the profile uses)
//   users/{uid}/vouchers/{code} -> vouchers the user has added
//   users/{uid}/coinHistory/*   -> coin ledger

export const DAILY_COIN = 5;
export const SIGNUP_COIN = 30;
export const SHOP_URL = "/";

export type VoucherCategory = "Geboy" | "GeboyVIP" | "Toko" | "GeboyFood";

export type WalletVoucher = {
  id: string; // same as code
  title: string;
  minSpend: number;
  code: string;
  category: VoucherCategory;
  validUntil: string; // "YYYY-MM-DD"
};

export type CoinAccount = {
  coins: number;
  coinExpiry: string; // "YYYY-MM-DD"
  lastClaimDate: string; // "YYYY-MM-DD", "" if never claimed
};

export type CoinEntry = {
  id: string;
  amount: number;
  note: string;
  createdAt: number; // Date.now()
};

/* ---------- Helpers ---------- */

export const todayStr = () => new Date().toLocaleDateString("en-CA");

export const fmtDate = (iso: string, sep = ".") =>
  iso.split("-").reverse().join(sep);

export const shortRupiah = (n: number) =>
  n >= 1000 ? `Rp${Math.round(n / 1000)}RB` : `Rp${n}`;

function defaultCoinExpiry(): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toLocaleDateString("en-CA");
}

/* ---------- Voucher catalog ---------- */

const DEFAULT_VALID_UNTIL = "2027-03-31";

// Codes that checkout already understands (src/lib/vouchers.ts) are taken
// from that file, so a voucher saved in the wallet is the same voucher that
// checkout will accept.
function fromCheckoutVoucher(v: CheckoutVoucher): Omit<WalletVoucher, "id"> {
  const title =
    v.type === "percentage"
      ? `Diskon ${v.value}%${
          v.maxDiscount ? ` (maks. ${shortRupiah(v.maxDiscount)})` : ""
        }`
      : `Diskon ${shortRupiah(v.value)}`;

  return {
    title,
    minSpend: v.minPurchase,
    code: v.code,
    category: "Geboy",
    validUntil: DEFAULT_VALID_UNTIL,
  };
}

// Extra codes from the Bunga branch. These only exist in the wallet for now:
// checkout's validateVoucher() does not know them yet.
const EXTRA_VOUCHERS: Record<string, Omit<WalletVoucher, "id">> = {
  FLOWER22: {
    title: "Diskon Rp5RB",
    minSpend: 198000,
    code: "FLOWER22",
    category: "Toko",
    validUntil: "2026-12-31",
  },
  BAJU1: {
    title: "Diskon Rp10RB",
    minSpend: 50000,
    code: "BAJU1",
    category: "Toko",
    validUntil: "2027-01-31",
  },
  GEBOYVIP: {
    title: "Diskon Rp50RB",
    minSpend: 500000,
    code: "GEBOYVIP",
    category: "GeboyVIP",
    validUntil: "2027-06-30",
  },
  MAKAN15: {
    title: "Diskon Rp15RB",
    minSpend: 80000,
    code: "MAKAN15",
    category: "GeboyFood",
    validUntil: "2027-02-28",
  },
};

const VOUCHER_CATALOG: Record<string, Omit<WalletVoucher, "id">> = {
  ...Object.fromEntries(
    VOUCHERS.map((v) => [v.code, fromCheckoutVoucher(v)])
  ),
  ...EXTRA_VOUCHERS,
};

export const VOUCHER_CODES = Object.keys(VOUCHER_CATALOG);

/* ---------- Firestore refs ---------- */

const userRef = (uid: string) => doc(db, "users", uid);

/* ---------- Vouchers ---------- */

export async function addVoucherByCode(
  uid: string,
  raw: string
): Promise<void> {
  const code = raw.trim().toUpperCase();

  if (!code) throw new Error("Masukkan kode voucher.");

  const voucher = VOUCHER_CATALOG[code];

  if (!voucher) throw new Error("Kode voucher tidak ditemukan.");

  const ref = doc(userRef(uid), "vouchers", code);

  if ((await getDoc(ref)).exists()) {
    throw new Error("Voucher ini sudah kamu miliki.");
  }

  await setDoc(ref, voucher);
}

export async function deleteVoucher(
  uid: string,
  id: string
): Promise<void> {
  await deleteDoc(doc(userRef(uid), "vouchers", id));
}

export function watchVouchers(
  uid: string,
  cb: (list: WalletVoucher[]) => void,
  onError?: (msg: string) => void
) {
  return onSnapshot(
    collection(userRef(uid), "vouchers"),
    (snap) =>
      cb(
        snap.docs.map((d) => ({
          ...(d.data() as Omit<WalletVoucher, "id">),
          id: d.id,
        }))
      ),
    (err) => onError?.(err.message)
  );
}

/* ---------- Coins ---------- */

// Gives new users their signup coins once. Runs in a transaction so React
// strict mode (effects run twice in dev) cannot grant the bonus twice.
export async function ensureCoinAccount(uid: string): Promise<void> {
  const ref = userRef(uid);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);

    if (snap.exists() && typeof snap.data().coins === "number") return;

    tx.set(
      ref,
      {
        coins: SIGNUP_COIN,
        coinExpiry: defaultCoinExpiry(),
        lastClaimDate: "",
      },
      { merge: true }
    );

    tx.set(doc(ref, "coinHistory", "signup"), {
      amount: SIGNUP_COIN,
      note: "Bonus pendaftaran",
      createdAt: Date.now(),
    });
  });
}

export function watchCoinAccount(
  uid: string,
  cb: (account: CoinAccount) => void,
  onError?: (msg: string) => void
) {
  return onSnapshot(
    userRef(uid),
    (snap) => {
      const data = snap.data();

      if (!data || typeof data.coins !== "number") return;

      cb({
        coins: data.coins,
        coinExpiry:
          typeof data.coinExpiry === "string" ? data.coinExpiry : "",
        lastClaimDate:
          typeof data.lastClaimDate === "string" ? data.lastClaimDate : "",
      });
    },
    (err) => onError?.(err.message)
  );
}

export async function claimDailyCoin(uid: string): Promise<void> {
  const ref = userRef(uid);

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.data();

    if (!data || typeof data.coins !== "number") {
      throw new Error("Akun coin belum siap. Muat ulang halaman.");
    }

    if (data.lastClaimDate === todayStr()) {
      throw new Error("Bonus hari ini sudah diklaim. Kembali lagi besok!");
    }

    tx.update(ref, {
      coins: increment(DAILY_COIN),
      lastClaimDate: todayStr(),
    });

    tx.set(doc(collection(ref, "coinHistory")), {
      amount: DAILY_COIN,
      note: "Bonus Coin Harian",
      createdAt: Date.now(),
    });
  });
}

export function watchCoinHistory(
  uid: string,
  cb: (list: CoinEntry[]) => void,
  onError?: (msg: string) => void
) {
  return onSnapshot(
    collection(userRef(uid), "coinHistory"),
    (snap) => {
      const list = snap.docs.map((d) => ({
        ...(d.data() as Omit<CoinEntry, "id">),
        id: d.id,
      }));

      cb(list.sort((a, b) => b.createdAt - a.createdAt));
    },
    (err) => onError?.(err.message)
  );
}
