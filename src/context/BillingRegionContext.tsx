import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BUSINESS_CONFIG } from '../config/business';

export type BillingRegion = 'IN' | 'GLOBAL';
export type BillingCurrency = 'INR' | 'USD';

const REGION_STORAGE_KEY = 'lifeos_billing_region';

export interface BillingRegionContextValue {
  region: BillingRegion;
  setRegion: (next: BillingRegion) => void;
  priceDisplay: string;
  comparePriceDisplay: string;
  numericPrice: number;
  currencyCode: BillingCurrency;
  paymentBadgeText: string;
  inrPrice: number;
  usdPrice: number;
  inrDisplay: string;
  usdDisplay: string;
}

const BillingRegionContext = createContext<BillingRegionContextValue | null>(null);

function detectTimezoneRegion(): BillingRegion {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' ? 'IN' : 'GLOBAL';
  } catch {
    return 'GLOBAL';
  }
}

function readStoredRegion(): BillingRegion | null {
  try {
    const stored = sessionStorage.getItem(REGION_STORAGE_KEY);
    if (stored === 'IN' || stored === 'GLOBAL') return stored;
  } catch {
    // sessionStorage unavailable
  }
  return null;
}

let sessionGeoPromise: Promise<BillingRegion | null> | null = null;

function fetchGeoRegionOnce(): Promise<BillingRegion | null> {
  if (sessionGeoPromise) return sessionGeoPromise;

  sessionGeoPromise = fetch('/api/geo', { cache: 'no-store' })
    .then(async (res) => {
      if (!res.ok) return null;
      const data = (await res.json()) as { region?: string };
      if (data.region === 'IN' || data.region === 'GLOBAL') {
        return data.region;
      }
      return null;
    })
    .catch(() => null);

  return sessionGeoPromise;
}

export const BillingRegionProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [region, setRegionState] = useState<BillingRegion>(
    () => readStoredRegion() ?? detectTimezoneRegion()
  );
  const manualOverrideRef = useRef<boolean>(readStoredRegion() !== null);

  useEffect(() => {
    if (manualOverrideRef.current) return;

    let active = true;
    void fetchGeoRegionOnce().then((detected) => {
      if (!active || manualOverrideRef.current) return;
      if (detected === 'IN' || detected === 'GLOBAL') {
        setRegionState(detected);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const setRegion = useCallback((next: BillingRegion) => {
    manualOverrideRef.current = true;
    try {
      sessionStorage.setItem(REGION_STORAGE_KEY, next);
    } catch {
      // ignore storage failure
    }
    setRegionState(next);
  }, []);

  const value = useMemo<BillingRegionContextValue>(() => {
    const rawInr = Number(import.meta.env.VITE_DISPLAY_PRICE_INR || String(BUSINESS_CONFIG.priceInr));
    const inrPrice = Number.isFinite(rawInr) && rawInr > 0 ? rawInr : 199;

    const rawUsd = Number(import.meta.env.VITE_DISPLAY_PRICE_USD || String(BUSINESS_CONFIG.priceUsd));
    const usdPrice = Number.isFinite(rawUsd) && rawUsd > 0 ? rawUsd : 9.99;

    const rawInrCompare = Number(
      import.meta.env.VITE_ORIGINAL_PRICE_INR || String(BUSINESS_CONFIG.originalPriceInr)
    );
    const inrCompare = Number.isFinite(rawInrCompare) && rawInrCompare > 0 ? rawInrCompare : 999;

    const rawUsdCompare = Number(
      import.meta.env.VITE_ORIGINAL_PRICE_USD || String(BUSINESS_CONFIG.originalPriceUsd)
    );
    const usdCompare = Number.isFinite(rawUsdCompare) && rawUsdCompare > 0 ? rawUsdCompare : 29;

    const inrDisplay = `₹${Number.isInteger(inrPrice) ? inrPrice : inrPrice.toFixed(2)}`;
    const usdDisplay = `$${usdPrice.toFixed(2).replace(/\.00$/, '')}`;
    const inrCompareDisplay = `₹${Number.isInteger(inrCompare) ? inrCompare : inrCompare.toFixed(2)}`;
    const usdCompareDisplay = `$${usdCompare.toFixed(2).replace(/\.00$/, '')}`;

    const isIndia = region === 'IN';

    return {
      region,
      setRegion,
      priceDisplay: isIndia ? inrDisplay : usdDisplay,
      comparePriceDisplay: isIndia ? inrCompareDisplay : usdCompareDisplay,
      numericPrice: isIndia ? inrPrice : usdPrice,
      currencyCode: isIndia ? 'INR' : 'USD',
      paymentBadgeText: isIndia
        ? 'Razorpay • UPI, GPay & Card'
        : 'Global Checkout • Card & Apple Pay',
      inrPrice,
      usdPrice,
      inrDisplay,
      usdDisplay,
    };
  }, [region, setRegion]);

  return <BillingRegionContext.Provider value={value}>{children}</BillingRegionContext.Provider>;
};

export function useBillingRegion(): BillingRegionContextValue {
  const ctx = useContext(BillingRegionContext);
  if (!ctx) {
    throw new Error('useBillingRegion must be used within BillingRegionProvider');
  }
  return ctx;
}
