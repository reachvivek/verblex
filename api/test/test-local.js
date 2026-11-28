/**
 * Local test script for transcription microservice
 * Usage: node test/test-local.js
 */

async function testTranscriptionService() {
  const BASE_URL = 'http://localhost:3001';

  console.log('🧪 Testing Transcription Microservice\n');
  console.log('='.repeat(80));

  // Test 1: Health Check
  console.log('\n1. Testing Health Endpoint...');
  try {
    const healthResponse = await fetch(`${BASE_URL}/health`);
    const healthData = await healthResponse.json();
    console.log('✅ Health Check:', healthData.status);
    console.log(`   Uptime: ${healthData.uptime}s`);
  } catch (error) {
    console.error('❌ Health check failed:', error.message);
    console.error('   Make sure the server is running: npm start');
    process.exit(1);
  }

  // Test 2: Transcription (Jamie Oliver Pizza - short video with captions)
  console.log('\n2. Testing Transcription (Short video with captions)...');
  const testVideo = {
    videoId: '1-SJGQ2HLp8',
    url: 'https://www.youtube.com/watch?v=1-SJGQ2HLp8',
    lang: 'en'
  };

  try {
    console.log(`   Video: ${testVideo.url}`);
    console.log(`   Language: ${testVideo.lang}`);

    const startTime = Date.now();

    const response = await fetch(`${BASE_URL}/api/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testVideo)
    });

    const duration = Date.now() - startTime;

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    const result = await response.json();

    console.log(`✅ Transcription successful!`);
    console.log(`   Method: ${result.method}`);
    console.log(`   Language: ${result.language}`);
    console.log(`   Chunks: ${result.chunks?.length || 0}`);
    console.log(`   Duration: ${duration}ms`);
    console.log(`   Sample text: "${result.transcript?.substring(0, 100)}..."`);

    // Display chunk info
    if (result.chunks && result.chunks.length > 0) {
      console.log(`\n   First chunk:`);
      console.log(`     Start: ${result.chunks[0].startTime}s`);
      console.log(`     End: ${result.chunks[0].endTime}s`);
      console.log(`     Text: "${result.chunks[0].text.substring(0, 80)}..."`);
    }

  } catch (error) {
    console.error('❌ Transcription failed:', error.message);
    process.exit(1);
  }

  console.log('\n' + '='.repeat(80));
  console.log('✅ All tests passed!');
  console.log('='.repeat(80));
}

// Run tests
testTranscriptionService().catch(console.error);
