// Vercel Serverless Function for AI table generation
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
    const { prompt, rows, cols } = req.body;
    
    if (!prompt || !rows || !cols) {
      return res.status(400).json({ error: 'Missing required parameters: prompt, rows, cols' });
    }

    // Get API key and generate token automatically
    const apiKey = process.env.IBM_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: 'Server configuration error: IBM API key not configured' });
    }

    // Get access token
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

    const { access_token } = await tokenRes.json();

    const PROJECT_ID = process.env.IBM_PROJECT_ID || '43df5380-614b-4ec6-b663-a96aad3fde89';
    const MODEL_ID = process.env.IBM_MODEL_ID || 'ibm/granite-3-3-8b-instruct';
    const endpoint = process.env.IBM_ENDPOINT || 'https://us-south.ml.cloud.ibm.com';

    const genUrl = `${endpoint.replace(/\/$/, '')}/ml/v1/text/chat?version=2023-05-29`;
    const schemaInstruction = `You are generating a table for the given prompt.

IMPORTANT: You must return ONLY a valid JSON object with this exact structure:

{
  "headers": ["Header1", "Header2", ..., "Header${cols}"],
  "rows": [
    ["Value1", "Value2", ..., "Value${cols}"],
    ... ${rows} total rows, each with exactly ${cols} items ...
  ]
}

CRITICAL RULES:
- Return ONLY the JSON object above, nothing else
- Headers: exactly ${cols} plain text labels (1-3 words each)
- Rows: exactly ${rows} rows
- Each row: exactly ${cols} plain text values (1-4 words each)
- NO nested objects, NO arrays inside cells, NO key:value pairs
- NO markdown, NO commentary, NO code fences
- If you cannot follow this format, return: {"headers": [], "rows": []}

Prompt context: ${prompt}`;

    const wxBody = {
      messages: [
        {
          role: "system",
          content: "You are a strict JSON table generator."
        },
        {
          role: "user",
          content: schemaInstruction
        }
      ],
      parameters: {
        decoding_method: 'sample',
        temperature: 0.8,
        top_p: 0.9,
        top_k: 50,
        repetition_penalty: 1.05,
        max_new_tokens: 256
      },
      model_id: MODEL_ID,
      project_id: PROJECT_ID
    };

    const genRes = await fetch(genUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${access_token}`
      },
      body: JSON.stringify(wxBody)
    });

    if (!genRes.ok) {
      const errorText = await genRes.text();
      throw new Error(`watsonx error: ${genRes.status} ${errorText}`);
    }

    const genData = await genRes.json();
    let text = '';

    // Extract response text
    if (genData.results && genData.results[0] && genData.results[0].generated_text) {
      text = genData.results[0].generated_text;
    } else if (genData.choices && genData.choices[0] && genData.choices[0].message) {
      text = genData.choices[0].message.content;
    } else {
      throw new Error('Unexpected response structure from watsonx.ai');
    }

    let headers = [];
    let bodyRows = [];

    // Try to parse JSON response
    try {
      let cleaned = text.trim().replace(/^```[a-zA-Z]*\n|```$/g, '').trim();
      
      let obj;
      try { 
        obj = JSON.parse(cleaned); 
      } catch(parseError) {
        // Fix common JSON issues
        const normalized = cleaned
          .replace(/"?([a-zA-Z0-9_\s]+)"?\s*:/g, '"$1":')
          .replace(/(^|[^\\])'(.*?)'(?=[,\]\}])/g, (m, p1, p2) => `${p1}"${p2}"`)
          .replace(/,\s*([\]\}])/g, '$1');
        
        obj = JSON.parse(normalized);
      }
      
      if (obj && Array.isArray(obj.headers) && Array.isArray(obj.rows)) {
        headers = obj.headers
          .map(x => String(x))
          .filter(x => x && x.trim())
          .slice(0, cols);
        
        bodyRows = obj.rows
          .map(r => Array.isArray(r) ? r.map(x => String(x)) : [])
          .map(r => r.length > cols ? r.slice(0, cols) : r.concat(Array(cols - r.length).fill("")))
          .filter(row => row.length > 0)
          .slice(0, rows);
      }
    } catch (e) {
      // Fallback will be used below
    }

    // Fallback: generate headers and rows if parsing failed
    if (headers.length !== cols) {
      const promptLower = prompt.toLowerCase();
      let proposed = [];
      
      if (promptLower.includes('user') || promptLower.includes('management')) {
        proposed = ['User ID', 'Name', 'Email', 'Role', 'Department', 'Status', 'Phone', 'Location'];
      } else if (promptLower.includes('product')) {
        proposed = ['Product ID', 'Name', 'Category', 'Price', 'Stock', 'Rating', 'Brand', 'SKU'];
      } else if (promptLower.includes('order') || promptLower.includes('sales')) {
        proposed = ['Order ID', 'Customer', 'Product', 'Quantity', 'Price', 'Date', 'Status', 'Total'];
      } else {
        proposed = Array.from({ length: cols }, (_, i) => `Column ${i + 1}`);
      }

      headers = proposed.slice(0, cols);
      while (headers.length < cols) headers.push(`Column ${headers.length + 1}`);
    }

    if (bodyRows.length !== rows) {
      bodyRows = Array.from({ length: rows }, (_, r) => 
        Array.from({ length: cols }, (_, c) => `Value ${r + 1}-${c + 1}`)
      );
    }

    return res.status(200).json({ headers, rows: bodyRows });
  } catch (error) {
    console.error('GenerateTable function error:', error);
    return res.status(500).json({ error: error.message });
  }
}