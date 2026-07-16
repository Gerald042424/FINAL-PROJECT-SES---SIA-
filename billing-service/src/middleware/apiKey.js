function requireApiKey(req, res, next) {
  const apiKey = req.headers['x-api-key'];
  if (!apiKey) {
    return res.status(401).json({ message: 'Missing API key' });
  }

  if (apiKey !== process.env.INTERNAL_API_KEY) {
    return res.status(403).json({ message: 'Invalid API key' });
  }

  return next();
}

module.exports = { requireApiKey };
