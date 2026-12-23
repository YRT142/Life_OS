const parsedPrice = Number(import.meta.env.VITE_DISPLAY_PRICE_INR ?? '299');
const parsedOriginal = Number(import.meta.env.VITE_ORIGINAL_PRICE_INR ?? '999');

export const BUSINESS_CONFIG = {
  brandName: 'Not Another Planner — Life OS',
  // TODO: Replace with your exact legal name as printed on your PAN card before submitting Razorpay Live KYC
  legalName: 'YASH',
  // TODO: Replace with your active customer support email
  supportEmail: 'YRT142142@GMAIL.COM',
  // TODO: Replace with your active support phone number
  supportPhone: '7878476254',
  // TODO: Replace with your operational address (City, State, Pincode, India)
  operationalAddress: '[YOUR CITY, STATE, PINCODE, INDIA]',
  priceInr: Number.isFinite(parsedPrice) && parsedPrice > 0 ? Math.round(parsedPrice) : 299,
  originalPriceInr:
    Number.isFinite(parsedOriginal) && parsedOriginal > 0 ? Math.round(parsedOriginal) : 999,
  pricePaise:
    (Number.isFinite(parsedPrice) && parsedPrice > 0 ? Math.round(parsedPrice) : 299) * 100,
  currency: 'INR',
} as const;
