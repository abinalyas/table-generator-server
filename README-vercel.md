# 🚀 Deploy to Vercel (Recommended)

Vercel is the **best choice** for this serverless API because:

✅ **Completely free** for personal projects  
✅ **No custom domain needed** (gets `yourname.vercel.app`)  
✅ **Auto-deploys** from GitHub commits  
✅ **Excellent performance** (edge functions)  
✅ **Built-in CORS** support  
✅ **Zero configuration** needed  

## 📋 Quick Setup Steps

### 1. **Create GitHub Repository**
```bash
# Create new repository on GitHub (e.g., "table-generator-ai")
# Copy these files to your repository:
# - api/token.js
# - api/generate.js  
# - api/generateTable.js
# - vercel.json
# - package.json (rename from package-vercel.json)
```

### 2. **Deploy to Vercel**
1. **Go to [vercel.com](https://vercel.com)** and sign up with GitHub
2. **Click "Add New..." → "Project"**
3. **Import your GitHub repository**
4. **Click "Deploy"** (Vercel auto-detects the setup)

### 3. **Get Your API URL**
After deployment, you'll get a URL like:
```
https://your-repo-name.vercel.app
```

### 4. **Update Plugin URLs**
Replace `localhost:3000` in your plugin with your Vercel URL:

**In `src/handlers/aiHandlers.ts`:**
```typescript
const proxyUrl = 'https://your-repo-name.vercel.app';
```

**In `src/ui.ts`:**
```typescript
const proxyUrl = 'https://your-repo-name.vercel.app';
```

**In `src/main.ts`:**
```typescript
const proxyUrl = 'https://your-repo-name.vercel.app';
```

### 5. **Test Your API**
Visit these URLs to test:
- `https://your-repo-name.vercel.app/api/token` (should show method not allowed)
- Use POST requests to test functionality

## 🔧 API Endpoints

Your serverless functions will be available at:

- **`POST /api/token`** - Get IBM Cloud access token
- **`POST /api/generate`** - Generate AI text lists  
- **`POST /api/generateTable`** - Generate complete tables

## 🎯 Why Vercel is Perfect

1. **Edge Functions**: Super fast response times globally
2. **Automatic Scaling**: Handles traffic spikes automatically  
3. **GitHub Integration**: Auto-deploys on every commit
4. **Free Tier**: Generous limits for personal projects
5. **Zero Config**: Just push and deploy
6. **Built-in Analytics**: Monitor your API usage

## 🔄 Auto-Deploy Workflow

Once set up:
1. **Make changes** to your functions
2. **Push to GitHub**
3. **Vercel auto-deploys** in ~30 seconds
4. **Your plugin** immediately uses the updated API

## 🛡️ Security Features

- **Automatic HTTPS** for all endpoints
- **CORS headers** properly configured
- **Environment variables** for sensitive data
- **DDoS protection** included

## 📊 Monitoring

Vercel provides:
- **Real-time logs** for debugging
- **Performance analytics** 
- **Error tracking**
- **Usage statistics**

## 🚀 Next Steps

1. **Deploy to Vercel** using the steps above
2. **Update your plugin** with the new URL
3. **Test the AI functionality** in Figma
4. **Enjoy your cloud-powered plugin!**

Your Table Generator plugin will now work from anywhere without needing a local server running! 🎉