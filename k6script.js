import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter, Trend } from 'k6/metrics';
import { parseUnits } from 'ethers/lib/utils'; // Ensure correct unit handling for gas fees

export const options = {
  scenarios: {
    send_tx_burst: {
      executor: 'constant-arrival-rate',
      rate: 1000, // 10,000 requests per second
      timeUnit: '1s',
      duration: '20s',
      preAllocatedVUs: 50,
      maxVUs: 50,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'], // 95% requests should be under 500ms
    http_req_failed: ['rate<0.05'], // Less than 5% failures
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

// Constants
const BATCH_SIZE = 10;
const MAX_RETRIES = 5;
let currentNonce = 0;

// Retry function to handle retries with exponential backoff
function sendWithRetry(payload, maxRetries = MAX_RETRIES) {
  let res;
  let retryCount = 0;
  const txStart = Date.now();

  do {
    res = http.post('http://127.0.0.1:32896', payload, {
      headers: { 'Content-Type': 'application/json' },
    });

    const ok = check(res, {
      '200 OK': (r) => r.status === 200,
      'No error': (r) => !r.json('error'),
      'TX accepted': (r) => !!r.json('result'),
    });

    if (ok) {
      const timeTaken = Date.now() - txStart;
      txDuration.add(timeTaken);
      successfulTxs.add(1);
      console.log(`TX ✅ Hash: ${res.json('result')} | Time: ${timeTaken}ms`);
      return res;
    } else {
      retryCount++;
      retryCounter.add(1);

      if (
        res.status === 200 &&
        res.json('error')?.message.includes('nonce too low')
      ) {
        console.log(`❌ Nonce too low, retrying... (Attempt ${retryCount})`);
        if (retryCount < maxRetries) {
          sleep(Math.pow(2, retryCount)); // Exponential backoff
        } else {
          console.error(`❌ Failed after ${retryCount} retries`);
          failedTxs.add(1);
          break;
        }
      } else {
        console.error(`❌ Error: ${res.json('error')?.message}`);
        failedTxs.add(1);
        break;
      }
    }
  } while (retryCount < maxRetries);

  return res; // Return the last response in case of failure
}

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

    // Call the retry function
    sendWithRetry(payload);

    sleep(0.5); // Add a small delay between requests
  });
}
