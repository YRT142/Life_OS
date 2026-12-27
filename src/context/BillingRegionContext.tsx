import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { BUSINESS_CONFIG } from '../config/business';

export type BillingRegion = 'IN' | 'GLOBAL';
export type BillingCurrency = 'INR' | 'USD';

const PREVIEW_STORAGE_KEY = 'lifeos_billing_region_preview';

export interface BillingRegionContextValue {
  region: BillingRegion;
  priceDisplay: string;
  comparePriceDisplay: string;
  numericPrice: number;
  currencyCode: BillingCurrency;
  paymentBadgeText: string;
  inrPrice: number;
  usdPrice: number;
}

const BillingRegionContext = React.createContext<BillingRegionContextValue | null>(null);

function detectTimezoneRegion(): BillingRegion {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    return tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta' ? 'IN' : 'GLOBAL';
  } catch {
    return 'GLOBAL';
  }
}

function resolveInitialRegion(): { region: BillingRegion; hasGlobalPreview: boolean } {
  if (typeof window !== 'undefined') {
    try {
      const preview = new URLSearchParams(window.location.search)
        .get('preview')
        ?.trim()
        .toLowerCase();

      // One-way developer preview strictly limited to testing GLOBAL ($9.99) checkout; never allows forcing 'IN'
      if (preview === 'global') {
        sessionStorage.setItem(PREVIEW_STORAGE_KEY, 'GLOBAL');
        return { region: 'GLOBAL', hasGlobalPreview: true };
      }

      if (preview === 'reset') {
        sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
        sessionStorage.removeItem('lifeos_billing_region_override');
        sessionStorage.removeItem('lifeos_billing_region');
        return { region: detectTimezoneRegion(), hasGlobalPreview: false };
      }

      const stored = sessionStorage.getItem(PREVIEW_STORAGE_KEY);
      if (stored === 'GLOBAL') {
        return { region: 'GLOBAL', hasGlobalPreview: true };
      }

      // Purge any legacy client overrides so 'IN' can never be spoofed via sessionStorage
      sessionStorage.removeItem('lifeos_billing_region_override');
      sessionStorage.removeItem('lifeos_billing_region');
    } catch {
      // sessionStorage or URLSearchParams unavailable
    }
  }

  return { region: detectTimezoneRegion(), hasGlobalPreview: false };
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
  const initialRef = useRef<{ region: BillingRegion; hasGlobalPreview: boolean } | null>(null);
  if (!initialRef.current) {
    initialRef.current = resolveInitialRegion();
  }

  const [region, setRegionState] = useState<BillingRegion>(initialRef.current.region);
  const globalPreviewRef = useRef<boolean>(initialRef.current.hasGlobalPreview);

  useEffect(() => {
    if (globalPreviewRef.current) return;

    let active = true;
    void fetchGeoRegionOnce().then((detected) => {
      if (!active || globalPreviewRef.current) return;
      if (detected === 'IN' || detected === 'GLOBAL') {
        setRegionState(detected);
      }
    });

    return () => {
      active = false;
    };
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
  }, [region]);

  return <BillingRegionContext.Provider value={value}>{children}</BillingRegionContext.Provider>;
};

export function useBillingRegion(): BillingRegionContextValue {
  const ctx = useContext(BillingRegionContext);
  if (!ctx) {
    throw new Error('useBillingRegion must be used within BillingRegionProvider');
  }
  return ctx;
}
