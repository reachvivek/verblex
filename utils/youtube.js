const fs = require('fs');
const path = require('path');
const YTDlpWrap = require('yt-dlp-wrap').default;

/**
 * Extracts video ID from YouTube URL or returns the ID if already an ID
 */
function extractVideoId(url) {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/,
    /youtube\.com\/shorts\/([^&\n?#]+)/,
  ];

  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) {
      return match[1];
    }
  }

  // If no pattern matches, assume it's already a video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(url)) {
    return url;
  }

  return null;
}

/**
 * Parse ISO 8601 duration to seconds
 */
function parseDuration(duration) {
  const match = duration.match(/PT(\d+H)?(\d+M)?(\d+S)?/);
  if (!match) return 0;

  const hours = (parseInt(match[1]) || 0);
  const minutes = (parseInt(match[2]) || 0);
  const seconds = (parseInt(match[3]) || 0);

  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Gets video information using YouTube Data API v3
 * @param {string} youtubeUrl - The YouTube video URL or ID
 * @returns {Promise<Object>} Video metadata
 */
async function getVideoInfo(youtubeUrl) {
  try {
    console.log(`[getVideoInfo] Fetching info for: ${youtubeUrl}`);

    const videoId = extractVideoId(youtubeUrl);
    if (!videoId) {
      throw new Error("Invalid YouTube URL or video ID");
    }

    // Use YouTube Data API v3
    const apiKey = process.env.YOUTUBE_API_KEY;

    if (!apiKey) {
      throw new Error("YOUTUBE_API_KEY environment variable is required");
    }

    console.log(`[getVideoInfo] Using YouTube Data API v3`);

    const apiUrl = `https://www.googleapis.com/youtube/v3/videos?id=${videoId}&part=snippet,contentDetails&key=${apiKey}`;
    const response = await fetch(apiUrl);
    const data = await response.json();

    if (data.error) {
      console.error(`[getVideoInfo] API Error:`, data.error);
      throw new Error(data.error.message || "YouTube API error");
    }

    if (!data.items || data.items.length === 0) {
      throw new Error("Video not found or unavailable");
    }

    const video = data.items[0];
    const snippet = video.snippet;
    const contentDetails = video.contentDetails;

    const durationInSeconds = parseDuration(contentDetails.duration);

    console.log(`[getVideoInfo] Successfully fetched: ${snippet.title}`);

    return {
      title: snippet.title || "Untitled Video",
      duration: durationInSeconds,
      description: snippet.description || "",
      thumbnail: snippet.thumbnails?.maxres?.url ||
                 snippet.thumbnails?.high?.url ||
                 snippet.thumbnails?.medium?.url || "",
      uploader: snippet.channelTitle || "Unknown",
    };
  } catch (error) {
    console.error("[getVideoInfo] Error:", error);

    let errorMessage = error.message || "Unknown error occurred";

    if (errorMessage.includes("unavailable")) {
      throw new Error("This video is unavailable or has been removed");
    } else if (errorMessage.includes("private")) {
      throw new Error("This video is private and cannot be accessed");
    } else if (errorMessage.includes("age")) {
      throw new Error("This video is age-restricted");
    }

    throw new Error(`Failed to get video info: ${errorMessage}`);
  }
}

/**
 * Downloads audio from a YouTube URL using yt-dlp
 * @param {string} youtubeUrl - The YouTube video URL or ID
 * @param {string} outputPath - Directory to save the audio file
 * @returns {Promise<Object>} Path to the downloaded audio file with metadata
 */
async function downloadYouTubeAudio(youtubeUrl, outputPath = "/tmp/downloads") {
  try {
    console.log(`[Download] Starting download for: ${youtubeUrl}`);

    // Create downloads directory if it doesn't exist
    if (!fs.existsSync(outputPath)) {
      fs.mkdirSync(outputPath, { recursive: true });
    }

    // Extract video ID from URL
    const videoId = extractVideoId(youtubeUrl);
    if (!videoId) {
      throw new Error("Invalid YouTube URL");
    }

    // Initialize yt-dlp wrapper
    // On EC2, yt-dlp should be installed system-wide at /usr/local/bin/yt-dlp
    // Fallback to system PATH if not found
    const ytDlpWrap = new YTDlpWrap('/usr/local/bin/yt-dlp');

    // Get video info first
    const videoInfo = await getVideoInfo(youtubeUrl);
    const title = videoInfo.title;
    const duration = videoInfo.duration;

    console.log(`[Download] Video: ${title}`);
    console.log(`[Download] Duration: ${duration}s`);

    // Generate output filename
    const sanitizedTitle = title
      .replace(/[^a-z0-9]/gi, "_")
      .substring(0, 50);
    const filename = `${sanitizedTitle}_${videoId}.%(ext)s`;
    const outputTemplate = path.join(outputPath, filename);

    // Download audio using yt-dlp with best audio quality
    console.log(`[Download] Starting yt-dlp download...`);

    // Check if cookies file exists
    const cookiesPath = path.join(__dirname, '..', 'cookies.txt');
    const hasCookies = fs.existsSync(cookiesPath);

    const ytDlpArgs = [
      youtubeUrl,
      "-f", "bestaudio[ext=m4a]/bestaudio/best",
      "-o", outputTemplate,
      "--no-playlist",
      "--no-warnings",
      "--print", "after_move:filepath",
    ];

    // Add cookies if file exists
    if (hasCookies) {
      console.log(`[Download] Using cookies from: ${cookiesPath}`);
      ytDlpArgs.push("--cookies", cookiesPath);
    } else {
      console.log(`[Download] No cookies file found, attempting without authentication`);
    }

    const downloadedFiles = await ytDlpWrap.execPromise(ytDlpArgs);

    console.log(`[Download] yt-dlp output:`, downloadedFiles);

    // Find the downloaded file - check all files in directory
    const allFiles = fs.readdirSync(outputPath);
    console.log(`[Download] Files in ${outputPath}:`, allFiles);

    // Try to find file by video ID first (most reliable)
    let matchedFile = allFiles.find(f => f.includes(videoId));

    // Fallback: try by sanitized title
    if (!matchedFile) {
      matchedFile = allFiles.find(f => f.startsWith(sanitizedTitle));
    }

    // Fallback: just get the newest file
    if (!matchedFile && allFiles.length > 0) {
      const fileStats = allFiles.map(f => ({
        name: f,
        time: fs.statSync(path.join(outputPath, f)).mtime.getTime()
      }));
      fileStats.sort((a, b) => b.time - a.time);
      matchedFile = fileStats[0].name;
      console.log(`[Download] Using newest file: ${matchedFile}`);
    }

    if (!matchedFile) {
      throw new Error("Download completed but file not found");
    }

    const filePath = path.join(outputPath, matchedFile);
    const stats = fs.statSync(filePath);
    const fileSize = stats.size;

    console.log(`[Download] Complete: ${filePath}`);
    console.log(`[Download] Size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);

    return {
      filePath,
      duration,
      fileSize,
      title,
    };
  } catch (error) {
    console.error("[Download] Error:", error);
    throw new Error(`Failed to download YouTube audio: ${error.message}`);
  }
}

module.exports = {
  extractVideoId,
  getVideoInfo,
  downloadYouTubeAudio
};
