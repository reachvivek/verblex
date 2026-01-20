const Groq = require('groq-sdk').default;
const OpenAI = require('openai').default;
const fs = require('fs');

// Lazy initialization - only create SDK instances when needed
let groq = null;
let openai = null;

function getGroq() {
  if (!groq) {
    if (!process.env.GROQ_API_KEY) {
      throw new Error('GROQ_API_KEY environment variable is required');
    }
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
  }
  return groq;
}

function getOpenAI() {
  if (!openai) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OPENAI_API_KEY environment variable is required');
    }
    openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  }
  return openai;
}

/**
 * Transcribes an audio file using Whisper (Groq or OpenAI)
 * @param {string} audioFilePath - Path to the audio file
 * @param {string} language - Language code (optional, auto-detects if not provided)
 * @param {string} provider - "groq" (faster, 25MB limit) or "openai" (slower, but supports larger files)
 * @returns {Promise<Object>} Transcription text and detected language
 */
async function transcribeAudio(audioFilePath, language, provider = "groq") {
  try {
    // Check if file exists
    if (!fs.existsSync(audioFilePath)) {
      throw new Error(`Audio file not found: ${audioFilePath}`);
    }

    // Get file size
    const stats = fs.statSync(audioFilePath);
    const fileSizeMB = stats.size / (1024 * 1024);

    console.log(`[Transcribe] Using ${provider.toUpperCase()} Whisper for ${fileSizeMB.toFixed(2)}MB file`);

    const startTime = Date.now();
    let transcription;

    if (provider === "openai") {
      // OpenAI Whisper (more reliable for large files)
      const openaiClient = getOpenAI();

      transcription = await openaiClient.audio.transcriptions.create({
        file: fs.createReadStream(audioFilePath),
        model: "whisper-1",
        language: language,
        response_format: "verbose_json",
      });
    } else {
      // Groq Whisper (faster, free tier)
      if (fileSizeMB > 25) {
        throw new Error(
          `File too large (${fileSizeMB.toFixed(2)}MB). Groq Whisper supports files up to 25MB. Use OpenAI provider instead.`
        );
      }

      const groqClient = getGroq();

      transcription = await groqClient.audio.transcriptions.create({
        file: fs.createReadStream(audioFilePath),
        model: "whisper-large-v3-turbo",
        language: language,
        response_format: "verbose_json",
      });
    }

    const duration = (Date.now() - startTime) / 1000;

    // Extract detected language from response
    const detectedLanguage = transcription.language || language || "unknown";

    console.log(`[Transcribe] ✅ Transcription completed in ${duration.toFixed(2)}s (language: ${detectedLanguage})`);

    return {
      text: transcription.text,
      language: detectedLanguage,
      duration,
    };
  } catch (error) {
    console.error(`[${provider.toUpperCase()} Whisper] Transcription error:`, error);
    throw new Error(`Failed to transcribe audio: ${error.message}`);
  }
}

/**
 * Splits transcript into chunks with timestamps
 * @param {string} transcript - Full transcript text
 * @param {number} totalDuration - Total video duration in seconds
 * @param {number} chunkSizeSeconds - Target chunk size in seconds (default: 90)
 * @returns {Array<Object>} Array of text chunks with timestamps and chunkIndex
 */
function splitTranscriptIntoChunks(transcript, totalDuration, chunkSizeSeconds = 75) {
  // Simple chunking by word count
  // Estimate: average speaking rate is ~150 words per minute
  const wordsPerSecond = 150 / 60; // ~2.5 words per second
  const wordsPerChunk = Math.floor(chunkSizeSeconds * wordsPerSecond);

  const words = transcript.split(/\s+/);
  const chunks = [];

  let currentTime = 0;
  const timePerWord = totalDuration / words.length;

  for (let i = 0; i < words.length; i += wordsPerChunk) {
    const chunkWords = words.slice(i, i + wordsPerChunk);
    if (chunkWords.length > 0) {
      const startTime = Math.floor(currentTime);
      const endTime = Math.floor(currentTime + (chunkWords.length * timePerWord));

      chunks.push({
        text: chunkWords.join(" "),
        startTime,
        endTime,
        chunkIndex: chunks.length
      });

      currentTime = endTime;
    }
  }

  return chunks;
}

module.exports = {
  transcribeAudio,
  splitTranscriptIntoChunks
};
