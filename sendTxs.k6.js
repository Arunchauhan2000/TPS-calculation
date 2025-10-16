// combinedScript.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter, Trend } from 'k6/metrics';
import { readFile, writeFile } from 'fs/promises';
import { JsonRpcProvider, Wallet, parseEther, parseUnits } from 'ethers';
import path from 'path';

const senderPrivateKey = 'ad08a792cc5b43b9a4065122c2c84ce42166a8062bbcf02182f9464620ecf38f';  // Replace with the sender's private key
const provider = new JsonRpcProvider('http://127.0.0.1:32896');  // RPC provider
const walletsFilePath = './wallets.json';  // Path to the wallets JSON file
const signedTxFilePath = './signedTxs.json';  // Path to save signed transactions

const options = {
  scenarios: {
    send_tx_burst: {
      executor: 'constant-arrival-rate',
      rate: 10,
      timeUnit: '2s',
      duration: '50s',
      preAllocatedVUs: 100,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.05'],
  },
};

// Metrics
const successfulTxs = new Counter('successful_transactions');
const failedTxs = new Counter('failed_transactions');
const retryCounter = new Counter('total_retries');
const txDuration = new Trend('tx_duration');

// Handling nonce separately for each wallet
const nonces = {};

export const signedTxs = new SharedArray('txs', () => {
  // Generate signed transactions if the file doesn't exist
  if (!fileExists(signedTxFilePath)) {
    generateSignedTransactions();
  }

  return JSON.parse(open(signedTxFilePath));  // Load the signed transactions
});

// Function to check if a file exists
async function fileExists(filePath) {
  try {
    await readFile(filePath, 'utf8');
    return true;
  } catch (err) {
    return false;
  }
}

// Function to generate signed transactions
async function generateSignedTransactions() {
  try {
    const walletsData = await readFile(walletsFilePath, 'utf8');
    const wallets = JSON.parse(walletsData);
    const senderWallet = new Wallet(senderPrivateKey, provider);
    const baseAmount = parseEther('100');  // Base amount to send

    const signedTxs = [];
    let nonce = await provider.getTransactionCount(senderWallet.address, 'pending');
    const chainId = (await provider.getNetwork()).chainId;

    for (let i = 0; i < wallets.length; i++) {
      const to = wallets[i].address.toLowerCase();
      const randomWei = BigInt(Math.floor(Math.random() * 1000));  // Random value to send
      const value = baseAmount + randomWei;

      const tx = {
        to,
        value,
        gasLimit: 21000,
        maxPriorityFeePerGas: parseUnits('2', 'gwei'),
        maxFeePerGas: parseUnits('100', 'gwei'),
        nonce: nonce++,
        chainId,
        type: 2,
      };

      const signedTx = await senderWallet.signTransaction(tx);
      signedTxs.push(signedTx);

      console.log(`[${i + 1}/${wallets.length}] 📝 Signed TX with nonce ${tx.nonce}`);
    }

    // Save the signed transactions to the file
    await writeFile(signedTxFilePath, JSON.stringify(signedTxs, null, 2));
    console.log(`✅ ${signedTxs.length} signed transactions saved to signedTxs.json`);
  } catch (err) {
    console.error('❌ Error during TX signing:', err);
  }
}

export default function () {
  const vuIndex = __VU - 1;  // Virtual User index
  const batchSize = 10;
  const start = vuIndex * batchSize;
  const end = start + batchSize;

  if (start >= signedTxs.length) return;

  const txBatch = signedTxs.slice(start, end);

  txBatch.forEach((tx, i) => {
    const payload = JSON.stringify({
      jsonrpc: '2.0',
      method: 'eth_sendRawTransaction',
      params: [tx],
      id: start + i,
    });

    // Ensure the nonce is unique for each wallet
    const txSigner = tx.from.toLowerCase();
    if (!nonces[txSigner]) nonces[txSigner] = 0;

    const payloadWithNonce = {
      ...payload,
      nonce: nonces[txSigner]++, // Increment the nonce for each wallet
    };

    let res;
    let retryCount = 0;
    const maxRetries = 5;
    const txStart = Date.now();

    do {
      res = http.post('http://127.0.0.1:32896', payloadWithNonce, {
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

    sleep(0.5); // Wait a bit before next TX
  });
}
