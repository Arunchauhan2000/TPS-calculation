import { readFile, writeFile } from 'fs/promises';
import { JsonRpcProvider, Wallet, Contract, parseEther, parseUnits } from 'ethers';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

// Setup __dirname (useful for resolving file paths)
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Smart contract config
const CONTRACT_ADDRESS = '0x6af38677ba5625e6f2ef6e69be95518e36eaa6d8';  // Replace with your deployed contract address
const CONTRACT_ABI = [
  {
    inputs: [
      {
        internalType: 'address[]',
        name: '_wallets',
        type: 'address[]'
      },
      {
        internalType: 'uint256',
        name: '_amount',
        type: 'uint256'
      }
    ],
    name: 'set',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function'
  }
];

// Settings
const senderPrivateKey = 'bb1d0f125b4fb2bb173c318cdead45468474ca71474e2247776b2b4c0fa2d3f5';  // Replace with your sender private key
const provider = new JsonRpcProvider('http://127.0.0.1:32896');  // Local RPC provider URL

const main = async () => {
  try {
    // Read wallet data from wallets.json
    const walletsData = await readFile(path.join(__dirname, 'wallets.json'), 'utf8');
    const wallets = JSON.parse(walletsData);

    const senderWallet = new Wallet(senderPrivateKey, provider);
    const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, senderWallet);

    const signedTxs = [];
    let nonce = await provider.getTransactionCount(senderWallet.address, 'pending');
    const chainId = (await provider.getNetwork()).chainId;

    for (let i = 0; i < wallets.length; i++) {
      const recipient = wallets[i].address;
      const value = parseEther('0.05');  // Amount to send to each wallet

      const tx = {
        to: contract.address,
        data: contract.interface.encodeFunctionData('set', [[recipient], value]),  // Passing wallet and amount as arguments
        value: 0,  // No additional Ether, the contract function is payable
        gasLimit: 100000,
        nonce: nonce++,  // Incrementing nonce for each transaction
        chainId,
        type: 2,  // EIP-1559 transaction
        maxPriorityFeePerGas: parseUnits('2', 'gwei'),
        maxFeePerGas: parseUnits('100', 'gwei'),
      };

      try {
        // Sign the transaction
        const signedTx = await senderWallet.signTransaction(tx);
        signedTxs.push(signedTx);
        console.log(`[${i + 1}/${wallets.length}] ✅ Signed TX for ${recipient}`);
      } catch (err) {
        console.error(`❌ Failed signing TX for ${recipient}: ${err.message}`);
      }
    }

    // Save signed transactions to file
    const filePath = path.join(__dirname, 'signedTxs.json');
    await writeFile(filePath, JSON.stringify(signedTxs, null, 2));
    console.log(`✅ ${signedTxs.length} signed TXs saved to signedTxs.json`);
  } catch (err) {
    console.error('❌ Error generating signed TXs:', err);
  }
};

main();
