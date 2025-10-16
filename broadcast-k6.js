import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter, Trend } from 'k6/metrics';

export const options = {
  scenarios: {
    send_tx_burst: {
      executor: 'constant-arrival-rate',
      rate: 10000,
      timeUnit: '1s',
      duration: '40s',
      preAllocatedVUs:200,
      maxVUs:800,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.05'],
  },
};

// Load signed transactions
const signedTxs = new SharedArray('txs', () =>
  JSON.parse(open('./signedTxs.json'))
);

// Metrics
const successfulTxs = new Counter('successful_transactions');
const failedTxs = new Counter('failed_transactions');
const retryCounter = new Counter('total_retries');
const txDuration = new Trend('tx_duration');

const BATCH_SIZE = 10;
let currentNonce = 0;

export default function () {
  const vuIndex = __VU - 1;
  const batchIndex = vuIndex * BATCH_SIZE;
  const start = batchIndex;
  const end = start + BATCH_SIZE;

  if (start >= signedTxs.length) return;

  const txBatch = signedTxs.slice(start, end);

  txBatch.forEach((tx, i) => {
    const payload = JSON.stringify({
      jsonrpc: '2.0',
      method: 'eth_sendRawTransaction',
      params: [tx],
      id: start + i,
      nonce: currentNonce++,
    });

    let res;
    let retryCount = 0;
    const maxRetries = 1;
    const txStart = Date.now();

    do {
      res = http.post('http://127.0.0.1:8545', payload, {
        headers: { 'Content-Type': 'application/json' },
      });

      const ok = check(res, {
        '200 OK': (r) => r.status === 200,
        'No error': (r) => !r.json('error'),
        'TX accepted': (r) => !!r.json('result'),
      });

      if (ok) {
        successfulTxs.add(1);
        const timeTaken = Date.now() - txStart;
        txDuration.add(timeTaken);
        console.log(`TX ${start + i} ✅ ${res.json('result')} (${timeTaken}ms)`);
        break;
      } else {
        retryCount++;
        retryCounter.add(1);

        if (
          res.status === 200 &&
          res.json('error')?.message.includes('nonce too low')
        ) {
          console.log(`TX ${start + i} ❌ Nonce too low, retrying...`);
          if (retryCount < maxRetries) {
            sleep(Math.pow(2, retryCount)); // Exponential backoff
          } else {
            console.error(`TX ${start + i} ❌ Failed after ${retryCount} retries`);
            failedTxs.add(1);
          }
        } else {
          console.error(`TX ${start + i} ❌ Error: ${res.json('error')?.message}`);
          failedTxs.add(1);
          break;
        }
      }
    } while (retryCount < maxRetries);

    sleep(0.5);
  });
}
