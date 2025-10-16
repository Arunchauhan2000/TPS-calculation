import { readFile } from 'fs/promises';  // For reading wallets.json
import { JsonRpcProvider, Wallet } from 'ethers';
import { exec, execSync } from 'child_process';

// // ⚠️ WARNING: Don't hardcode private keys in production
// const senderPrivateKey = 'E63465C8E179E7482F58828B843F36488B6DAE11386EA63730320D57967A7CA3';
// const provider = new JsonRpcProvider('http://127.0.0.1:8545');

// // Function to send funds
// const sendFunds = (fromAddress, recipientAddress, amount, denom, chainId, gasLimit, gasAdjustment, gasPrice) => {
//   const command = `
//     ethermintd tx bank send ${fromAddress} ${recipientAddress} ${amount}${denom} \
//     --chain-id ${chainId} \
//     --keyring-backend test \
//     --node tcp://localhost:26657 \
//     --gas ${gasLimit} \
//     --gas-adjustment ${gasAdjustment} \
//     --gas-prices ${gasPrice}${denom} \
//     -y
//   `;

//   exec(command, (error, stdout, stderr) => {
//     if (error) {
//       console.error(`❌ exec error: ${error.message}`);
//       return;
//     }

//     if (stderr) {
//       console.error(`⚠️ stderr: ${stderr}`);
//     }

//     console.log(`✅ Sent ${amount} ${denom} from ${fromAddress} to ${recipientAddress}`);
//     console.log(stdout);
//   });
// };

// const main = async () => {
//   try {
//     // Optional: Fetch EVM gas fee info (not used here but useful for logging)
//     const feeData = await provider.getFeeData();
//     console.log('EVM Fee Data:', feeData);

//     const senderWallet = new Wallet(senderPrivateKey, provider);
//     const fromAddress = 'ethm1hpmhafsx7qvnmlx7c47u697l45550uk0swnc29'; // Sender address in Cosmos format
//     const amount = '10'; // Amount to send (10 aphoton)
//     const denom = 'aphoton';
//     const chainId = 'os_9000-1';
//     const gasLimit = 200000;
//     const gasAdjustment = 50;
//     const gasPrice = 7; // aphoton/gas

//     // Read the generated wallets from 'wallets.json'
//     const walletsData = JSON.parse(await readFile('wallets.json', 'utf-8'));

//     // Loop through each wallet and send funds
//     for (const wallet of walletsData) {
//       const recipientAddress = wallet.address; // Get Bech32 address from wallets.json
//       await sendFunds(fromAddress, recipientAddress, amount, denom, chainId, gasLimit, gasAdjustment, gasPrice);

//     }
//   } catch (err) {
//     console.error('❌ Error occurred during execution:', err);
//   }
// };

// // main();


multi()

async function multi() {
  const walletsData = JSON.parse(await readFile('wallets.json', 'utf-8'));

  const FROM_WALLET = 'ethm1hpmhafsx7qvnmlx7c47u697l45550uk0swnc29';
  const CHAIN_ID = 'os_9000-1';
  const NODE = 'tcp://localhost:26657';
  const AMOUNT = '10aphoton';
  const GAS = '200000';
  // const FEES = '2000aphoton';
  const FEES = '2aphoton';
  const KEYRING = 'test';
 
  try {
    // Get sender address
    const fromAddress = execSync(
      `ethermintd keys show ${FROM_WALLET} -a --keyring-backend ${KEYRING}`
    ).toString().trim();

    // Get account_number and sequence
    const rawAccountInfo = execSync(
      `ethermintd query auth account ${fromAddress} --node ${NODE} -o json`
    ).toString();

    const accountInfo = JSON.parse(rawAccountInfo);
    const base = accountInfo.base_account;
    let sequence = parseInt(base.sequence);
    const accountNumber = base.account_number;

    // Loop through recipients
    for (const wallet of walletsData) {
      console.log(`Sending to ${wallet.address} with sequence ${sequence}`);

      const cmd = [
        `ethermintd tx bank send ${FROM_WALLET} ${wallet.address} ${AMOUNT}`,
        `--chain-id ${CHAIN_ID}`,
        `--node ${NODE}`,
        // `--fees ${FEES}`,
        `--gas ${GAS}`,
        `--gas-prices 7aphoton `,
        `--yes`,
        `--broadcast-mode block`,
        `--sequence ${sequence}`,
        `--account-number ${accountNumber}`,
        `--keyring-backend ${KEYRING}`
      ].join(' ');

      const output = execSync(cmd).toString();
      console.log({ output });

      sequence++; // Increment for next tx
    }
  } catch (err) {
    console.error('Error during transaction loop:', err.message);
  }
}