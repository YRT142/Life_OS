import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BUSINESS_CONFIG } from '../config/business';

export type BillingRegion = 'IN' | 'GLOBAL';
export type BillingCurrency = 'INR' | 'USD';

const OVERRIDE_STORAGE_KEY = 'lifeos_billing_region_override';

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

function resolveInitialRegion(): { region: BillingRegion; hasOverride: boolean } {
  if (typeof window !== 'undefined') {
    try {
      const param = new URLSearchParams(window.location.search)
        .get('region')
        ?.trim()
        .toUpperCase();

      if (param === 'IN' || param === 'GLOBAL') {
        sessionStorage.setItem(OVERRIDE_STORAGE_KEY, param);
        return { region: param, hasOverride: true };
      }

      if (param === 'AUTO' || param === 'RESET') {
        sessionStorage.removeItem(OVERRIDE_STORAGE_KEY);
        sessionStorage.removeItem('lifeos_billing_region');
        return { region: detectTimezoneRegion(), hasOverride: false };
      }

      const stored = sessionStorage.getItem(OVERRIDE_STORAGE_KEY);
      if (stored === 'IN' || stored === 'GLOBAL') {
        return { region: stored, hasOverride: true };
      }
    } catch {
      // sessionStorage or query access unavailable
    }
  }

  return { region: detectTimezoneRegion(), hasOverride: false };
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
  const initialRef = useRef<{ region: BillingRegion; hasOverride: boolean } | null>(null);
  if (!initialRef.current) {
    initialRef.current = resolveInitialRegion();
  }

  const [region, setRegionState] = useState<BillingRegion>(initialRef.current.region);
  const manualOverrideRef = useRef<boolean>(initialRef.current.hasOverride);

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
      sessionStorage.setItem(OVERRIDE_STORAGE_KEY, next);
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
