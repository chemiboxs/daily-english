// THREADS=2 npm run voices …: for work in several terminals at once. Without it each one takes all cores, and they slow
// each other down. With 8 cores, 4 terminals with 2 threads are the fastest: about 30% faster than one alone.
import { createRequire } from 'node:module';

const count = Number(process.env.THREADS);
if (count) {
  const { InferenceSession } = createRequire(import.meta.url)('onnxruntime-node');
  const { create } = InferenceSession;
  InferenceSession.create = function (...args) {
    const last = args.at(-1);
    const options = last && Object.getPrototypeOf(last) === Object.prototype ? args.pop() : {};
    return create.call(this, ...args, { ...options, intraOpNumThreads: count, interOpNumThreads: 1 });
  };
}
