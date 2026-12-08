// Returns the visitor's approximate location from Vercel's own edge headers.
// Same-origin, so no third-party request and nothing for ad blockers to block.
module.exports = (req, res) => {
  const dec = (v) => {
    if (!v) return '';
    try { return decodeURIComponent(v); } catch (e) { return v; }
  };
  const city    = dec(req.headers['x-vercel-ip-city']);
  const region  = dec(req.headers['x-vercel-ip-country-region']);
  const country = dec(req.headers['x-vercel-ip-country']);

  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  res.status(200).json({
    city: city,
    region: region,
    country: country,
    label: [city, region, country].filter(Boolean).join(', ')
  });
};
