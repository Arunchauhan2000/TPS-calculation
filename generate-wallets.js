import { writeFile } from 'fs/promises';
import { Wallet } from 'ethers';
import { bech32 } from 'bech32';

const WALLET_COUNT = 50;  // Number of wallets to generate
const wallets = [];

// Function to convert Ethereum address to Bech32 format
function toBech32Address(address) {
  // Ethereum address is in hexadecimal, but Bech32 requires a 32-byte buffer.
  // We use the first 20 bytes of the address, stripping the "0x" prefix.
  const hexAddress = address.substring(2);
  const buffer = Buffer.from(hexAddress, 'hex');

  // Convert to Bech32 format
  return bech32.encode('ethm', bech32.toWords(buffer));
}

for (let i = 0; i < WALLET_COUNT; i++) {
  const wallet = Wallet.createRandom();  // Create a random Ethereum wallet
  const bech32Address = toBech32Address(wallet.address);  // Convert to Bech32 address
  wallets.push({
    privateKey: wallet.privateKey,  // Save private key
    address: bech32Address,         // Save Bech32 address
  });
}

// Save generated wallets to wallets.json
await writeFile('wallets.json', JSON.stringify(wallets, null, 2));

console.log(`✅ Generated ${WALLET_COUNT} wallets with Bech32 addresses and saved to wallets.json`);
