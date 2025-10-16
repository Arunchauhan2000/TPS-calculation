import { readFile } from 'fs/promises';
import { JsonRpcProvider, Wallet, parseEther, Contract } from 'ethers';

// Setup provider and wallet
const provider = new JsonRpcProvider('http://127.0.0.1:32896');

// Replace with your deployer's private key
const privateKey = 'bcdf20249abf0ed6d944c0288fad489e33f66b3960d9e6229c1cd214ed3bbe31'; // Deployer's private key
const wallet = new Wallet(privateKey, provider);

// Smart contract address and ABI
const contractAddress = '0x8f0342a7060e76dfc7f6e9debfad9b9ec919952c'; // Your contract address
const abi = [
  {
    "inputs": [
      { "internalType": "address[]", "name": "recipients", "type": "address[]" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" }
    ],
    "name": "distribute",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  }
];

// Create contract instance
const batchContract = new Contract(contractAddress, abi, wallet);

// Amount to send to each recipient (in wei)
const amountPerRecipient = parseEther('0.1'); // 0.1 ETH per recipient
console.log('Amount per recipient (wei):', amountPerRecipient.toString());

const main = async () => {
  try {
    // Read recipient wallet addresses from JSON file
    const wallets = JSON.parse(await readFile('./wallets.json', 'utf8'));
    const recipients = wallets.map(w => w.address); // Extract only the addresses

    // Convert the total value to send (amount * recipients.length) into a BigNumber
    const totalValue = amountPerRecipient.mul(recipients.length);
    console.log('Total value to send (wei):', totalValue.toString());

    console.log(`Sending ${recipients.length} x ${amountPerRecipient.toString()} wei from ${wallet.address}`);

    // Send funds via the smart contract
    const tx = await batchContract.distribute(recipients, amountPerRecipient, {
      value: totalValue,    // Total ETH sent
      gasLimit: 5_000_000   // Gas limit for the transaction (adjust as needed)
    });

    console.log(`🚀 Transaction sent: ${tx.hash}`);
    await tx.wait(); // Wait for the transaction to be mined
    console.log(`✅ Funds distributed successfully.`);
  } catch (err) {
    console.error('❌ Error:', err.message || err);
  }
};

main();
