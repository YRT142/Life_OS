interface VercelReq {
  method?: string;
  headers: Record<string, string | string[] | undefined>;
}

interface VercelRes {
  status: (code: number) => VercelRes;
  setHeader: (name: string, value: string) => void;
  json: (body: unknown) => void;
}

export default function handler(req: VercelReq, res: VercelRes): void {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method && req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const rawHeader = req.headers['x-vercel-ip-country'];
  const countryRaw = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;
  const country = typeof countryRaw === 'string' ? countryRaw.trim().toUpperCase() : '';

  if (!country) {
    res.status(200).json({ country: 'UNKNOWN', region: 'UNKNOWN', currency: null });
    return;
  }

  if (country === 'IN') {
    res.status(200).json({ country: 'IN', region: 'IN', currency: 'INR' });
    return;
  }

  res.status(200).json({ country, region: 'GLOBAL', currency: 'USD' });
}
