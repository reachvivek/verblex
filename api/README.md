# YouTube Transcription API

**Production-ready microservice for YouTube video transcription**

Fast and reliable transcription service that extracts native YouTube captions (instant, free) with Whisper AI fallback. Supports 20+ languages, smart chunking, and serverless deployment.

[![Node.js Version](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)](https://nodejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](https://opensource.org/licenses/MIT)

---

## Features

- **Native YouTube Captions** - Instant extraction (<500ms), free, 95%+ coverage
- **Whisper AI Fallback** - Groq (free tier) + OpenAI for videos without captions
- **Multi-Language Support** - 20+ languages with automatic detection
- **Smart Chunking** - 60-90s segments optimized for Q&A and semantic search
- **Production Ready** - Health monitoring, CORS, error handling, request validation
- **Easy Integration** - RESTful API, plug into any application
- **Cost Effective** - FREE for 95% of videos, minimal cost for edge cases

---

## Architecture

```
Client Request
    ↓
YouTube Transcription API (Express.js)
    ↓
[Step 1] Try Native YouTube Captions (youtube-caption-extractor)
    ├─ Success → Return chunked transcript (< 500ms)
    └─ Fail → [Step 2]
          ↓
    Download Audio (yt-dlp)
          ↓
    [Step 3a] File < 25MB → Groq Whisper (FREE)
    [Step 3b] File > 25MB → OpenAI Whisper ($0.006/min)
          ↓
    Return chunked transcript
```

---

## Quick Start

### Prerequisites

- Node.js 18+ installed
- yt-dlp installed (`/usr/local/bin/yt-dlp`)
- API keys: [YouTube Data API](https://console.cloud.google.com/), [Groq](https://console.groq.com/), [OpenAI](https://platform.openai.com/) (optional)

### Installation

```bash
# Clone repository
git clone https://github.com/reachvivek/youtube-transcription-api.git
cd youtube-transcription-api

# Install dependencies
npm install

# Configure environment
cp .env.example .env
nano .env  # Add your API keys

# Install yt-dlp (Linux/Mac)
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp

# Start server
npm start
```

Server will run on `http://localhost:3001`

---

## API Documentation

### Health Check

Endpoint for monitoring service availability.

**Request:**
```http
GET /health
```

**Response:**
```json
{
  "status": "healthy",
  "timestamp": "2026-01-20T12:00:00.000Z",
  "uptime": 3600
}
```

**Status Codes:**
- `200 OK` - Service is healthy

---

### Transcribe Video

Extract transcript from YouTube video with automatic fallback to Whisper.

**Request:**
```http
POST /api/transcribe
Content-Type: application/json

{
  "videoId": "dQw4w9WgXcQ",
  "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  "lang": "en"
}
```

**Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| `videoId` | string | Yes | YouTube video ID (11 characters) |
| `url` | string | Yes | Full YouTube URL |
| `lang` | string | No | ISO 639-1 language code (default: "en") |

**Response:**
```json
{
  "success": true,
  "method": "youtube-captions",
  "transcript": "Full transcript text...",
  "chunks": [
    {
      "text": "Chunk 1 text...",
      "startTime": 0,
      "endTime": 75,
      "chunkIndex": 0
    }
  ],
  "language": "en",
  "stats": {
    "totalChunks": 6,
    "totalDuration": 396
  }
}
```

**Methods:**
- `youtube-captions` - Native captions extracted (fastest, free)
- `whisper-groq` - Groq Whisper transcription (free, <25MB files)
- `whisper-openai` - OpenAI Whisper transcription (>25MB files)

**Status Codes:**
- `200 OK` - Transcription successful
- `400 Bad Request` - Invalid parameters
- `500 Internal Server Error` - Transcription failed

**Error Response:**
```json
{
  "success": false,
  "error": "Error description",
  "method": "failed"
}
```

---

## Configuration

### Environment Variables

Create a `.env` file with the following configuration:

```env
# Server Configuration
PORT=3001
NODE_ENV=production

# CORS Configuration (comma-separated origins)
ALLOWED_ORIGINS=https://your-app.com,http://localhost:3000

# YouTube Data API v3 (Required)
# Get your key at: https://console.cloud.google.com/
YOUTUBE_API_KEY=your-youtube-api-key

# Groq Whisper API (Required for fallback)
# Get your key at: https://console.groq.com/
GROQ_API_KEY=your-groq-api-key

# OpenAI Whisper API (Optional, for files >25MB)
# Get your key at: https://platform.openai.com/
OPENAI_API_KEY=your-openai-api-key

# Optional: API Key for request authentication
# API_KEY=your-secure-random-api-key
```

### Supported Languages

- English (en, en-GB, en-US, en-CA, en-AU)
- Hindi (hi)
- Spanish (es, es-ES, es-MX)
- French (fr, fr-FR, fr-CA)
- German (de)
- Portuguese (pt, pt-BR)
- Arabic (ar)
- Japanese (ja)
- Korean (ko)
- Chinese (zh, zh-CN, zh-TW)

---

## Deployment

### Option 1: AWS EC2 (Recommended for Production)

**Instance Specifications:**
- Instance Type: t3.micro (1 vCPU, 1 GB RAM)
- AMI: Ubuntu 22.04 LTS
- Storage: 20GB gp3
- Security Group: Allow inbound on ports 22 (SSH), 3001 (API), 443 (HTTPS)

**Setup Instructions:**

```bash
# 1. SSH into EC2 instance
ssh -i your-key.pem ubuntu@your-ec2-ip

# 2. Install Node.js 22.x
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Install system dependencies
sudo apt-get install -y nginx certbot python3-certbot-nginx

# 4. Install yt-dlp
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
  -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp

# 5. Install PM2 process manager
sudo npm install -g pm2

# 6. Clone and setup application
git clone https://github.com/reachvivek/youtube-transcription-api.git
cd youtube-transcription-api
npm install --production

# 7. Configure environment
nano .env  # Add your API keys

# 8. Start application with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup  # Follow instructions to enable on boot
```

**Nginx Configuration:**

Create `/etc/nginx/sites-available/transcription`:

```nginx
server {
    listen 80;
    server_name transcribe.yourdomain.com;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req zone=api burst=20 nodelay;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;

        # Headers
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeouts
        proxy_read_timeout 300s;
        proxy_connect_timeout 300s;
        proxy_send_timeout 300s;

        # Cache bypass
        proxy_cache_bypass $http_upgrade;
    }

    # Security headers
    add_header X-Content-Type-Options nosniff;
    add_header X-Frame-Options DENY;
    add_header X-XSS-Protection "1; mode=block";
}
```

Enable and configure SSL:

```bash
sudo ln -s /etc/nginx/sites-available/transcription /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Setup SSL with Let's Encrypt
sudo certbot --nginx -d transcribe.yourdomain.com
```

---

### Option 2: Docker

**Dockerfile:**

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install yt-dlp and system dependencies
RUN apk add --no-cache curl python3 && \
    curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
      -o /usr/local/bin/yt-dlp && \
    chmod a+rx /usr/local/bin/yt-dlp

# Install Node.js dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy application code
COPY . .

# Create downloads directory
RUN mkdir -p /tmp/downloads

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD node -e "require('http').get('http://localhost:3001/health', (res) => { process.exit(res.statusCode === 200 ? 0 : 1); })"

EXPOSE 3001

# Run as non-root user
USER node

CMD ["npm", "start"]
```

**docker-compose.yml:**

```yaml
version: '3.8'

services:
  transcription-api:
    build: .
    ports:
      - "3001:3001"
    env_file:
      - .env
    restart: unless-stopped
    volumes:
      - ./logs:/app/logs
    environment:
      - NODE_ENV=production
```

**Build and Run:**

```bash
docker build -t youtube-transcription-api .
docker run -d \
  -p 3001:3001 \
  --env-file .env \
  --name transcription-api \
  --restart unless-stopped \
  youtube-transcription-api

# Or with docker-compose
docker-compose up -d
```

---

## Integration Examples

### JavaScript/TypeScript

```typescript
interface TranscriptionRequest {
  videoId: string;
  url: string;
  lang?: string;
}

interface TranscriptionResponse {
  success: boolean;
  method: string;
  transcript: string;
  chunks: Array<{
    text: string;
    startTime: number;
    endTime: number;
    chunkIndex: number;
  }>;
  language: string;
  stats: {
    totalChunks: number;
    totalDuration: number;
  };
}

async function transcribeVideo(
  request: TranscriptionRequest
): Promise<TranscriptionResponse> {
  const response = await fetch('https://your-api.com/api/transcribe', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(request)
  });

  if (!response.ok) {
    throw new Error(`Transcription failed: ${response.statusText}`);
  }

  return await response.json();
}

// Usage
try {
  const result = await transcribeVideo({
    videoId: 'dQw4w9WgXcQ',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    lang: 'en'
  });

  console.log(`Transcribed ${result.chunks.length} chunks`);
  console.log(`Method: ${result.method}`);
} catch (error) {
  console.error('Transcription error:', error);
}
```

### Python

```python
import requests
from typing import Dict, List, Optional

def transcribe_video(
    video_id: str,
    url: str,
    lang: str = "en"
) -> Dict:
    """Transcribe YouTube video using the transcription API.

    Args:
        video_id: YouTube video ID
        url: Full YouTube URL
        lang: ISO 639-1 language code (default: "en")

    Returns:
        Dictionary containing transcription data

    Raises:
        requests.HTTPError: If API request fails
    """
    response = requests.post(
        'https://your-api.com/api/transcribe',
        json={
            'videoId': video_id,
            'url': url,
            'lang': lang
        },
        timeout=300  # 5 minute timeout for long videos
    )

    response.raise_for_status()
    return response.json()

# Usage
try:
    result = transcribe_video(
        video_id='dQw4w9WgXcQ',
        url='https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        lang='en'
    )

    print(f"Transcribed {result['stats']['totalChunks']} chunks")
    print(f"Method: {result['method']}")
except requests.HTTPError as e:
    print(f"Transcription failed: {e}")
```

### cURL

```bash
curl -X POST https://your-api.com/api/transcribe \
  -H "Content-Type: application/json" \
  -d '{
    "videoId": "dQw4w9WgXcQ",
    "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    "lang": "en"
  }' \
  | jq '.'
```

---

## Monitoring

### PM2 Process Management

```bash
# View real-time logs
pm2 logs youtube-transcription-api

# Monitor CPU and memory
pm2 monit

# View status
pm2 status

# Restart service
pm2 restart youtube-transcription-api

# Stop service
pm2 stop youtube-transcription-api

# View detailed info
pm2 show youtube-transcription-api
```

### Health Monitoring

**Uptime Monitoring (Cron):**

```bash
# Add to crontab (crontab -e)
*/5 * * * * curl -f https://your-api.com/health || systemctl restart transcription-api
```

**Application Logs:**

Logs are stored in `./logs/` directory:
- `err.log` - Error logs
- `out.log` - Standard output logs

---

## Performance Benchmarks

### Response Times

| Method | Avg Response Time | Min | Max |
|--------|------------------|-----|-----|
| YouTube Captions | 473ms | 300ms | 1000ms |
| Groq Whisper | 30s | 20s | 60s |
| OpenAI Whisper | 45s | 30s | 90s |

### Throughput

- Concurrent Requests: Up to 10 (configurable)
- Processing Queue: FIFO with timeout handling
- Rate Limiting: 10 requests/second per IP (configurable in Nginx)

---

## Cost Analysis

### Infrastructure Costs (AWS EC2)

| Component | Specification | Monthly Cost |
|-----------|--------------|--------------|
| EC2 t3.micro | 1 vCPU, 1GB RAM | $8.00 |
| EBS Storage | 20GB gp3 | $1.60 |
| Data Transfer | ~10GB/month | $0.90 |
| **Total** | | **~$10.50** |

### API Costs

| Provider | Pricing | Usage | Monthly Cost |
|----------|---------|-------|--------------|
| YouTube Data API | FREE | Quota-based | $0 |
| Groq Whisper | FREE | 95% of videos | $0 |
| OpenAI Whisper | $0.006/min | 5% of videos | ~$2-5 |

**Average cost per video: $0.001 - $0.005**

---

## Security Best Practices

### Implemented Security Measures

1. **CORS Protection** - Whitelist allowed origins
2. **Rate Limiting** - Prevent abuse (10 req/s per IP)
3. **Input Validation** - Sanitize all user inputs
4. **Error Handling** - No sensitive data in error messages
5. **HTTPS Only** - SSL/TLS encryption in production
6. **Security Headers** - X-Content-Type-Options, X-Frame-Options, X-XSS-Protection
7. **Environment Variables** - API keys never in code
8. **Process Isolation** - Run as non-root user in Docker

### Recommendations

- Rotate API keys regularly
- Use API authentication for production
- Monitor for unusual patterns
- Keep dependencies updated: `npm audit fix`
- Use secrets management (AWS Secrets Manager, HashiCorp Vault)

---

## Troubleshooting

### Common Issues

**Issue: yt-dlp not found**

```bash
# Verify installation
which yt-dlp
# Expected: /usr/local/bin/yt-dlp

# Reinstall if needed
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp \
  -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

**Issue: Port 3001 already in use**

```bash
# Find process using port
lsof -i :3001

# Kill process
kill -9 <PID>
```

**Issue: Out of memory**

```bash
# Increase PM2 memory limit
pm2 start ecosystem.config.js --max-memory-restart 2G

# Check system memory
free -h
```

**Issue: YouTube API quota exceeded**

- YouTube Data API has daily quota limits
- Solution: Request quota increase or cache video metadata

---

## Use Cases

- **Knowledge Base Platforms** - Build Q&A chatbots from video content
- **Educational Applications** - Create searchable lecture transcripts
- **Content Discovery** - Enable semantic search across video libraries
- **Note Taking Tools** - Auto-generate notes from educational videos
- **Translation Services** - Extract and translate video content
- **Analytics Platforms** - Analyze video content at scale
- **Accessibility Tools** - Generate captions for deaf/hard-of-hearing users
- **Content Moderation** - Analyze video transcripts for compliance

---

## Contributing

Contributions are welcome! Please follow these guidelines:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/YourFeature`
3. Commit your changes: `git commit -m 'Add YourFeature'`
4. Push to the branch: `git push origin feature/YourFeature`
5. Open a Pull Request

### Development Setup

```bash
git clone https://github.com/reachvivek/youtube-transcription-api.git
cd youtube-transcription-api
npm install
cp .env.example .env
npm run dev
```

### Code Style

- Use ESLint and Prettier
- Follow Airbnb JavaScript Style Guide
- Write meaningful commit messages
- Add tests for new features

---

## License

MIT License - see [LICENSE](LICENSE) file for details.

---

## Support

- **Documentation**: [GitHub Wiki](https://github.com/reachvivek/youtube-transcription-api/wiki)
- **Issues**: [GitHub Issues](https://github.com/reachvivek/youtube-transcription-api/issues)
- **Discussions**: [GitHub Discussions](https://github.com/reachvivek/youtube-transcription-api/discussions)
- **Email**: rogerthatvivek@gmail.com

---

## Acknowledgments

- [youtube-caption-extractor](https://www.npmjs.com/package/youtube-caption-extractor) - YouTube caption extraction
- [Groq](https://groq.com/) - Fast Whisper AI inference
- [OpenAI](https://openai.com/) - Whisper speech-to-text model
- [yt-dlp](https://github.com/yt-dlp/yt-dlp) - YouTube video/audio downloader

---

## Changelog

### v1.0.0 (2026-01-20)

- Initial release
- YouTube caption extraction
- Groq Whisper integration
- OpenAI Whisper fallback
- Multi-language support
- Smart chunking algorithm
- PM2 production configuration
- Comprehensive documentation

---

Made by [Vivek Kumar Singh](https://github.com/reachvivek)
