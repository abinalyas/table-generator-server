// Simple test endpoint to verify CORS
module.exports = async function handler(req, res) {
  // Enable CORS with comprehensive headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Max-Age', '86400');

  // Handle preflight requests
  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // Return success for any method
  return res.status(200).json({ 
    status: 'OK', 
    message: 'CORS test successful',
    method: req.method,
    timestamp: new Date().toISOString()
  });
};