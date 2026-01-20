const express = require('express');
const router = express.Router();
const { getSubtitles } = require('youtube-caption-extractor');
const { downloadYouTubeAudio } = require('../utils/youtube');
const { transcribeAudio, splitTranscriptIntoChunks } = require('../utils/transcribe');
const fs = require('fs');

router.post('/transcribe', async (req, res) => {
  const { videoId, url, lang = 'en' } = req.body;

  if (!videoId || !url) {
    return res.status(400).json({
      success: false,
      error: 'Missing required fields: videoId and url'
    });
  }

  let detectedLanguage = lang;

  try {
    console.log(`[Transcribe] Starting transcription for ${videoId}`);

    // ============= STEP 1: Try YouTube Captions (Fast) =============
    console.log(`[Transcribe] Step 1: Trying YouTube captions`);

    const languagesToTry = [
      lang,
      'en', 'en-GB', 'en-US', 'en-CA', 'en-AU',
      'hi',
      'es', 'es-ES', 'es-MX',
      'fr', 'fr-FR', 'fr-CA',
      'de', 'pt', 'pt-BR', 'ar', 'ja', 'ko', 'zh', 'zh-CN', 'zh-TW'
    ];

    let transcript = null;

    for (const language of languagesToTry) {
      try {
        console.log(`[Transcribe] Attempting ${language} captions...`);
        const captions = await getSubtitles({ videoID: videoId, lang: language });

        if (captions && captions.length > 0) {
          transcript = captions;
          detectedLanguage = language;
          console.log(`[Transcribe] ✅ ${language} captions found (${captions.length} segments)`);
          break;
        } else {
          console.log(`[Transcribe] ⚠️  ${language} captions empty`);
        }
      } catch (err) {
        console.log(`[Transcribe] ❌ ${language} captions failed: ${err.message}`);
      }
    }

    // If captions found, process and return
    if (transcript && transcript.length > 0) {
      console.log(`[Transcribe] Processing ${transcript.length} caption segments`);

      // Convert to full transcript
      const fullTranscript = transcript.map(item => item.text).join(' ');

      // Combine caption segments into 60-90s chunks
      const targetChunkDuration = 75;
      const combinedChunks = [];
      let currentChunk = null;

      for (const item of transcript) {
        const startTime = Math.floor(Number(item.start));
        const duration = Number(item.dur);
        const endTime = Math.floor(startTime + duration);

        if (!currentChunk) {
          currentChunk = { text: item.text, startTime, endTime };
        } else {
          const potentialDuration = endTime - currentChunk.startTime;

          if (potentialDuration <= targetChunkDuration) {
            currentChunk.text += ' ' + item.text;
            currentChunk.endTime = endTime;
          } else {
            combinedChunks.push(currentChunk);
            currentChunk = { text: item.text, startTime, endTime };
          }
        }
      }

      if (currentChunk) combinedChunks.push(currentChunk);

      const chunks = combinedChunks.map((chunk, index) => ({
        ...chunk,
        chunkIndex: index
      }));

      console.log(`[Transcribe] ✅ Success via captions (${chunks.length} chunks)`);

      return res.json({
        success: true,
        method: 'youtube-captions',
        transcript: fullTranscript,
        chunks,
        language: detectedLanguage,
        stats: {
          totalChunks: chunks.length,
          totalDuration: chunks[chunks.length - 1]?.endTime || 0
        }
      });
    }

    // ============= STEP 2: Fallback to Whisper =============
    console.log(`[Transcribe] Step 2: Captions failed, using Whisper`);

    const audioResult = await downloadYouTubeAudio(url, '/tmp/downloads');
    const fileSizeMB = audioResult.fileSize / 1024 / 1024;

    console.log(`[Transcribe] Audio downloaded: ${fileSizeMB.toFixed(2)}MB`);

    // Choose provider based on file size
    const GROQ_LIMIT_MB = 25;
    const provider = fileSizeMB > GROQ_LIMIT_MB ? 'openai' : 'groq';

    console.log(`[Transcribe] Using ${provider.toUpperCase()} Whisper (${fileSizeMB.toFixed(2)}MB)`);

    const transcription = await transcribeAudio(
      audioResult.filePath,
      lang,
      provider
    );

    // Cleanup audio file
    try {
      fs.unlinkSync(audioResult.filePath);
      console.log(`[Transcribe] Cleaned up audio file`);
    } catch (cleanupErr) {
      console.error(`[Transcribe] Cleanup error:`, cleanupErr);
    }

    // Process Whisper output into chunks
    const chunks = splitTranscriptIntoChunks(transcription.text, audioResult.duration);

    console.log(`[Transcribe] ✅ Success via ${provider} Whisper (${chunks.length} chunks)`);

    return res.json({
      success: true,
      method: `whisper-${provider}`,
      transcript: transcription.text,
      chunks,
      language: transcription.language || detectedLanguage,
      stats: {
        totalChunks: chunks.length,
        totalDuration: audioResult.duration,
        transcriptionTime: transcription.duration
      }
    });

  } catch (error) {
    console.error('[Transcribe] Error:', error);

    return res.status(500).json({
      success: false,
      error: error.message || 'Transcription failed',
      method: 'failed',
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack })
    });
  }
});

module.exports = router;
