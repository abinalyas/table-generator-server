// Vercel Serverless Function for IBM token generation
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

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    // Use API key from environment variables instead of request body
    const apiKey = process.env.IBM_API_KEY;
    
    if (!apiKey) {
      return res.status(500).json({ error: 'Server configuration error: IBM API key not configured' });
    }

    const tokenRes = await fetch('https://iam.cloud.ibm.com/identity/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'application/json'
      },
      body: `grant_type=urn:ibm:params:oauth:grant-type:apikey&apikey=${encodeURIComponent(apiKey)}`
    });

    if (!tokenRes.ok) {
      throw new Error(`IAM token request failed: ${tokenRes.status}`);
    }

    const tokenData = await tokenRes.json();
    
    return res.status(200).json({ access_token: tokenData.access_token });
  } catch (error) {
    console.error('Token function error:', error);
    return res.status(500).json({ error: error.message });
  }
}