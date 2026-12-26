// Kokoro calculates how long every sound is, but the free ONNX file gives only the audio. This makes it return the
// lengths too, so a word can be cut out exactly where it begins and ends instead of guessing from the loudness.
const LENGTHS = '/encoder/Clip_output_0';
const GRAPH = 7; // field "graph" of the model
const OUTPUT = 12; // field "output" of the graph

const readNumber = (bytes, at) => {
  let value = 0;
  let factor = 1;
  for (;;) {
    const byte = bytes[at++];
    value += (byte & 127) * factor;
    if (byte < 128) return [value, at];
    factor *= 128;
  }
};

const writeNumber = value => {
  const bytes = [];
  for (; value > 127; value = Math.floor(value / 128)) bytes.push((value % 128) | 128);
  return Buffer.from([...bytes, value]);
};

const writeField = (field, content) => Buffer.concat([writeNumber(field * 8 + 2), writeNumber(content.length), content]);

const findGraph = model => {
  let at = 0;
  while (at < model.length) {
    const start = at;
    let key, value;
    [key, at] = readNumber(model, at);
    [value, at] = readNumber(model, at);
    if (key % 8 === 0) continue;
    if (key % 8 !== 2) break;
    if (key >> 3 === GRAPH) return { start, from: at, end: at + value };
    at += value;
  }
  throw new Error('The voice model has another format than expected');
};

/** Returns the model with one more output, `lengths`: for every sign the number of steps of 25 ms. */
export const addLengths = model => {
  const { start, from, end } = findGraph(model);
  const graph = model.subarray(from, end);
  if (!graph.includes(LENGTHS)) throw new Error('The voice model does not contain the lengths of the sounds');
  const numbers = Buffer.from([0x12, 4, 0x0a, 2, 0x08, 1]); // type: float
  const output = writeField(OUTPUT, Buffer.concat([writeField(1, Buffer.from(LENGTHS)), numbers]));
  const size = writeNumber(graph.length + output.length);
  return Buffer.concat([model.subarray(0, start), writeNumber(GRAPH * 8 + 2), size, graph, output, model.subarray(end)]);
};

export const getLengths = result => [...result[LENGTHS].data];
