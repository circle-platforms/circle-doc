// Send the study's requests to the Claude API as one Message Batch and collect the answers.
//   node compile/anthropic.mjs submit <design.json> <requests.jsonl> <batch.json> [--send]
//   node compile/anthropic.mjs fetch <batch.json> <responses.jsonl>
// submit without --send prints what would be sent and calls nothing. The key is read from the
// environment variable CIRCLE_STUDY_ANTHROPIC_API_KEY and is never written anywhere. The name is
// the study's own on purpose: ANTHROPIC_API_KEY is a name other tools on the same machine read.
// This is the only file under compile/ that reaches a network service, and it has not been run
// against the API yet: the first batch it sends is the pilot, which is the test of this file.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const API = 'https://api.anthropic.com/v1/messages/batches';
const VERSION = '2026-10-21';

export const batchBody = (design, requests) => ({
  requests: requests.map((request) => ({
    custom_id: request.id,
    params: {
      model: design.model.id,
      max_tokens: design.model.maxTokens,
      output_config: { effort: design.model.effort },
      system: request.system,
      // A request that carries its own conversation is sent as it is; otherwise the conversation is the one user turn.
      messages: request.messages ?? [{ role: 'user', content: request.user }],
    },
  })),
});

// One line of a batch result file as one line of responses.jsonl. Anything but a finished answer
// (an error, an expired request, a refusal, an answer cut off at the token limit) keeps its trial
// id and an empty text, so the scorer counts it as unfinished instead of losing it. No fallback
// model is asked: the study measures one model.
export function responseOf(line) {
  const message = line.result?.type === 'succeeded' ? line.result.message : null;
  const text = message?.stop_reason === 'end_turn' ? message.content.filter((block) => block.type === 'text').map((block) => block.text).join('') : '';
  return { id: line.custom_id, text, result: line.result?.type ?? 'unknown', stop: message?.stop_reason ?? null, usage: message?.usage ?? null };
}

// How the answers ended: a count per stop reason, or per result type where no message came back.
export const endings = (rows) => rows.reduce((counts, row) => ({ ...counts, [row.stop ?? row.result]: (counts[row.stop ?? row.result] ?? 0) + 1 }), {});

export const KEY_VARIABLE = 'CIRCLE_STUDY_ANTHROPIC_API_KEY';
export function headersFrom(env) {
  const key = env[KEY_VARIABLE];
  if (!key) throw new Error(`环境变量 ${KEY_VARIABLE} 没有设置。把它加到云端环境的环境变量里，不要写进文件或对话。`);
  return { 'x-api-key': key, 'anthropic-version': VERSION, 'content-type': 'application/json' };
}
const call = async (url, init = {}) => {
  const headers = headersFrom(process.env); // before anything is sent: no key, no request
  const response = await fetch(url, { ...init, headers });
  const body = await response.text();
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${url} 返回 ${response.status}：${body.slice(0, 500)}`);
  return body;
};
const lines = (text) => text.split('\n').filter((line) => line.trim()).map((line) => JSON.parse(line));

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, ...args] = process.argv.slice(2);
  try {
    if (command === 'submit' && (args.length === 3 || (args.length === 4 && args[3] === '--send'))) {
      const design = JSON.parse(readFileSync(args[0], 'utf8'));
      const requests = lines(readFileSync(args[1], 'utf8'));
      // A batch's custom_id takes letters, digits, hyphens and underscores, up to 64 characters.
      if (requests.some((request) => !/^[a-zA-Z0-9_-]{1,64}$/.test(request.id))) throw new Error('有试次编号不能用作批次里的 custom_id。');
      const body = batchBody(design, requests);
      if (args[3] !== '--send') console.log(JSON.stringify({ sent: false, wouldSend: body.requests.length, model: design.model, bytes: Buffer.byteLength(JSON.stringify(body)) }, null, 2));
      else {
        const batch = JSON.parse(await call(API, { method: 'POST', body: JSON.stringify(body) }));
        writeFileSync(args[2], `${JSON.stringify({ id: batch.id, created_at: batch.created_at, requests: body.requests.length, model: design.model }, null, 2)}\n`);
        console.log(JSON.stringify({ sent: true, batch: batch.id, status: batch.processing_status }, null, 2));
      }
    } else if (command === 'fetch' && args.length === 2) {
      const { id } = JSON.parse(readFileSync(args[0], 'utf8'));
      const batch = JSON.parse(await call(`${API}/${id}`));
      if (batch.processing_status !== 'ended') console.log(JSON.stringify({ batch: id, status: batch.processing_status, counts: batch.request_counts, written: false }, null, 2));
      else {
        const rows = lines(await call(`${API}/${id}/results`)).map(responseOf);
        writeFileSync(args[1], rows.map((row) => `${JSON.stringify(row)}\n`).join(''));
        const usage = rows.reduce((sum, row) => ({ input: sum.input + (row.usage?.input_tokens ?? 0), output: sum.output + (row.usage?.output_tokens ?? 0) }), { input: 0, output: 0 });
        console.log(JSON.stringify({ batch: id, status: 'ended', counts: batch.request_counts, written: args[1], answers: rows.length, endings: endings(rows), usage }, null, 2));
      }
    } else {
      console.error('用法：node compile/anthropic.mjs submit <design.json> <requests.jsonl> <batch.json> [--send]，或 fetch <batch.json> <responses.jsonl>');
      process.exitCode = 2;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
