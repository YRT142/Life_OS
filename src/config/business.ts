const parsedPriceInr = Number(import.meta.env.VITE_DISPLAY_PRICE_INR ?? '199');
const parsedOriginalInr = Number(import.meta.env.VITE_ORIGINAL_PRICE_INR ?? '999');
const parsedPriceUsd = Number(import.meta.env.VITE_DISPLAY_PRICE_USD ?? '9.99');
const parsedOriginalUsd = Number(import.meta.env.VITE_ORIGINAL_PRICE_USD ?? '29');

const resolvedInr =
  Number.isFinite(parsedPriceInr) && parsedPriceInr > 0 ? parsedPriceInr : 199;
const resolvedOriginalInr =
  Number.isFinite(parsedOriginalInr) && parsedOriginalInr > 0 ? parsedOriginalInr : 999;
const resolvedUsd =
  Number.isFinite(parsedPriceUsd) && parsedPriceUsd > 0 ? parsedPriceUsd : 9.99;
const resolvedOriginalUsd =
  Number.isFinite(parsedOriginalUsd) && parsedOriginalUsd > 0 ? parsedOriginalUsd : 29;

export const BUSINESS_CONFIG = {
  brandName: 'Not Another Planner — Life OS',
  // TODO: Replace with your exact legal name as printed on your PAN card before submitting Razorpay Live KYC
  legalName: 'YASH',
  // TODO: Replace with your active customer support email
  supportEmail: 'YRT142142@GMAIL.COM',
  // TODO: Replace with your operational address (City, State, Pincode, India)
  operationalAddress: '[YOUR CITY, STATE, PINCODE, INDIA]',
  priceInr: resolvedInr,
  originalPriceInr: resolvedOriginalInr,
  priceUsd: resolvedUsd,
  originalPriceUsd: resolvedOriginalUsd,
  pricePaise: Math.round(resolvedInr * 100),
  currency: 'INR',
} as const;
