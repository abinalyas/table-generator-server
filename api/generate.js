// Vercel Serverless Function for AI text generation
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
    const { prompt, count } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ error: 'Missing required parameter: prompt' });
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
    const wxBody = {
      messages: [
        {
          role: "system",
          content: "You are a helpful assistant that generates domain-specific lists."
        },
        {
          role: "user",
          content: `Generate exactly ${count} unique, realistic ${prompt} values.
Output only a JSON array of strings, with no commentary, no numbering, no placeholders like single letters.
Each item should be 2-4 words and domain-relevant.`
        }
      ],
      parameters: {
        decoding_method: 'sample',
        temperature: 0.85,
        top_p: 0.9,
        top_k: 50,
        repetition_penalty: 1.1,
        max_new_tokens: 128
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
    
    // Extract response text
    let text = '';
    if (genData.choices && genData.choices[0] && genData.choices[0].message) {
      text = genData.choices[0].message.content;
    } else if (Array.isArray(genData.results) && genData.results[0]?.generated_text) {
      text = genData.results[0].generated_text;
    } else {
      text = String(genData.output || '');
    }

    // Helper to normalize text into an array of strings
    function normalizeToList(text) {
      if (!text) return [];
      let t = text.trim();
      
      // Try to parse JSON array
      if ((t.startsWith('[') && t.endsWith(']')) || (t.startsWith('[') && t.includes(']'))) {
        try {
          const jsonLike = t
            .replace(/(^\s*\[\s*)'([^']*)'/g, '["$2"')
            .replace(/,'([^']*)'/g, ',"$1"')
            .replace(/'([^']*)'\s*\]/g, '"$1"]');
          const arr = JSON.parse(jsonLike);
          if (Array.isArray(arr)) {
            return arr.map(x => String(x).trim()).filter(x => x.length > 0);
          }
        } catch (e) {
          // fallthrough
        }
      }
      
      // CSV-like parsing
      if (t.includes(',') && !t.includes('\n')) {
        return t.split(',').map(s => s.trim()).map(s => s.replace(/^"|"$/g, '').replace(/^'|'$/g, '')).filter(s => s.length > 0);
      }
      
      // Line-by-line parsing
      return t
        .split('\n')
        .map(s => s.replace(/^[-*\d\.)\s]+/, '').trim())
        .map(s => s.replace(/^"|"$/g, '').replace(/^'|'$/g, ''))
        .filter(s => s.length > 0);
    }

    let list = normalizeToList(text);
    
    // Ensure we have enough values
    if (list.length === 0) list = [];
    if (list.length < count) {
      const needed = count - list.length;
      for (let i = 0; i < needed; i++) {
        list.push(list[i % Math.max(1, list.length)] || 'Sample Data');
      }
    }
    list = list.slice(0, count);

    return res.status(200).json({ data: list });
  } catch (error) {
    console.error('Generate function error:', error);
    return res.status(500).json({ error: error.message });
  }
}