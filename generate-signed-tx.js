// // generateSignedTxs.js
// import { readFile, writeFile } from 'fs/promises';
// import { ethers, JsonRpcProvider, Wallet, parseEther, parseUnits } from 'ethers';
// import path from 'path';
 
// const senderPrivateKey = 'bcdf20249abf0ed6d944c0288fad489e33f66b3960d9e6229c1cd214ed3bbe31';
// const provider = new ethers.JsonRpcProvider('http://127.0.0.1:8545');

// const main = async () => {
//   try {
//     // const walletsData = await readFile('./wallets.json', 'utf8');
//     // const wallets = JSON.parse(walletsData);
//     const senderWallet = new ethers.Wallet(senderPrivateKey, provider);
//     const baseAmount = parseEther('50');

//     const signedTxs = [];

//     let nonce = await provider.getTransactionCount(senderWallet.address, 'pending');
//     const chainId = (await provider.getNetwork()).chainId;
//     const balance = await provider.getBalance(senderWallet.address);
//     console.log(`CHAIN ${chainId} Sender ${senderWallet.address} balance: ${balance} EVMOS`);
//     // for (let i = 0; i < wallets.length; i++) {
//       const to = '0x29FA683D40363a8c6Bc1BE80d1C34B4B5F6184dC'// wallets[i].address.toLowerCase();
//       const randomWei = BigInt(Math.floor(Math.random() * 1000));
//       const value = baseAmount + randomWei;

//       if (!ethers.isAddress(to)) {
//         console.error(`Invalid address: ${to}`);
//         return;
//       }
//       const tx = {
//         to,
//         value: ethers.parseEther('0.01'), // 0.01 EVMOS
//         gasLimit: 21000,
//         maxFeePerGas: ethers.parseUnits('500', 'gwei'), // adjust based on your chain
//         maxPriorityFeePerGas: ethers.parseUnits('2', 'gwei')
//       };
  
//       const txResponse = await senderWallet.sendTransaction(tx);
//       console.log('Tx sent:', txResponse.hash);

//       // const tx = {
//       //   to,
//       //   value,
//       //   gasLimit: 21000,
//       //   maxPriorityFeePerGas: parseUnits('2', 'gwei'),
//       //   maxFeePerGas: parseUnits('100', 'gwei'),
//       //   nonce: nonce++,
//       //   chainId,
//       //   type: 2,
//       // };

//       // const signedTx = await senderWallet.signTransaction(tx);
//       // signedTxs.push(signedTx);

//       // console.log(`[${i + 1}/${wallets.length}] 📝 Signed TX with nonce ${tx.nonce}`);
//     // }

//     // const filePath = path.join(process.cwd(), 'signedTxs.json');
//     // await writeFile(filePath, JSON.stringify(signedTxs, null, 2));
//     // console.log(`✅ ${signedTxs.length} signed transactions saved to signedTxs.json`);
//   } catch (err) {
//     console.error('❌ Error during TX signing:', err);
//   }
// };

// main();















import { readFile, writeFile } from 'fs/promises';
import { JsonRpcProvider, Wallet, parseEther, parseUnits } from 'ethers';
import path from 'path';
import { fileURLToPath } from 'url';
 
// Required for __dirname in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
 
// 🔐 Replace with your actual private key
const senderPrivateKey = '28308cad63ee21605c1129bbf4a1394a887f376544b74f8e5b65a2b25c673b67';
 
// 🧠 JSON-RPC provider (EVM endpoint)
const provider = new JsonRpcProvider('http://127.0.0.1:8545');
 
const main = async () => {
  try {
    // Read wallets from JSON
    const walletsData = await readFile(path.join(__dirname, 'wallets.json'), 'utf8');
    const wallets = JSON.parse(walletsData);
 
    const senderWallet = new Wallet(senderPrivateKey, provider);
    const baseAmount = parseEther('0.001'); // base amount to send (adjust if needed)
 
    const signedTxs = [];
 
    // Get the starting nonce
    let nonce = await provider.getTransactionCount(senderWallet.address, 'pending');
    const chainId = (await provider.getNetwork()).chainId;
    const balance = await provider.getBalance(senderWallet.address);
    console.log(`CHAIN ${chainId} Sender ${senderWallet.address} balance: ${ Number(balance) /10**20} EVMOS`);
    
    // Dynamically import bech32
    const { bech32 } = await import('bech32');
 
    for (let i = 0; i < wallets.length; i++) {
      const bech32Address = wallets[i].address;
      const decoded = bech32.decode(bech32Address);
      const words = bech32.fromWords(decoded.words);
      const hexAddress = '0x' + Buffer.from(words).toString('hex');
 
      const randomWei = BigInt(Math.floor(Math.random() * 1000));
      const value = baseAmount + randomWei;
 
      const tx = {
        to: hexAddress,
        value,
        gasLimit: 200000,
        // maxPriorityFeePerGas: parseUnits('2', 'gwei'),
        maxFeePerGas: parseUnits('7', 'gwei'),
        nonce: nonce++,
        chainId,
        type: 2, // EIP-1559
      };
 
      const signedTx = await senderWallet.signTransaction(tx);
      signedTxs.push(signedTx);
 
      console.log(`[${i + 1}/${wallets.length}] 📝 Signed TX to ${hexAddress} with nonce ${tx.nonce}`);
    }
 
    const outputPath = path.join(__dirname, 'signedTxs.json');
    await writeFile(outputPath, JSON.stringify(signedTxs, null, 2));
    console.log(`✅ ${signedTxs.length} signed transactions saved to signedTxs.json`);
  } catch (err) {
    console.error('❌ Error during TX signing:', err);
  }
};
 
main();
