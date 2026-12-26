// The models that the recordings were made and checked with. Another version could sound or judge differently.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const FILES = {
  'Kokoro-82M-v1.0-ONNX/onnx/model.onnx': '8fbea51ea711f2af382e88c833d9e288c6dc82ce5e98421ea61c058ce21a34cb',
  'Kokoro-82M-v1.0-ONNX/tokenizer.json': '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  'wav2vec2-lv-60-espeak-cv-ft-ONNX/onnx/model_quantized.onnx': '3d1479b5c70836645a4310902479f7f7e8bbc8c16c58745d918804f4f6f9d120',
  'wav2vec2-lv-60-espeak-cv-ft-ONNX/vocab.json': 'd732ab2456c0c017930001dc9af0b41b3b93d25b2eb9740bf9d925508d7d87d0',
  'whisper-small.en/onnx/encoder_model_quantized.onnx': 'dae677b93ca77f911d858238e277026fa8f95a94cb899ea443ec78ee62726edf',
  'whisper-small.en/onnx/decoder_model_merged_quantized.onnx': '29132c41903c252d0f2b9e59ee1e7d75f7d0b64d37f3e36d1ecc4a1a1af62953',
};
const folder = path.join(import.meta.dirname, 'model/onnx-community');

export const checkFfmpeg = () => {
  if (spawnSync('ffmpeg', ['-version']).status !== 0) throw new Error('ffmpeg is missing. On a Mac: brew install ffmpeg');
};

/** Call it after the models are loaded: it checks only those that are there. TinyASR checks its own files. */
export const checkModels = () => {
  for (const [name, expected] of Object.entries(FILES)) {
    const file = path.join(folder, name);
    if (!fs.existsSync(file)) continue;
    const hash = createHash('sha256').update(fs.readFileSync(file)).digest('hex');
    if (hash !== expected) {
      throw new Error(`${name} is another version, or its download was not complete. Delete scripts/voices/model and start again. If it is still different, see "The models" in VOICE-RECORDINGS.md`);
    }
  }
};
