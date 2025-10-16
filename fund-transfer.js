import { readFile } from 'fs/promises';
import { JsonRpcProvider, Wallet, parseEther, parseUnits } from 'ethers';

const provider = new JsonRpcProvider('http://127.0.0.1:32896');

const privateKeys = [
  '39725efee3fb28614de3bacaffe4cc4bd8c436257e2c8bb887c4b5c4be45e76d',
  'bb1d0f125b4fb2bb173c318cdead45468474ca71474e2247776b2b4c0fa2d3f5',
  '3a91003acaf4c21b3953d94fa4a6db694fa69e5242b2e37be05dd82761058899',
  '7ff1a4c1d57e5e784d327c4c7651e952350bc271f156afb3d00d20f5ef924856',
  '27515f805127bebad2fb9b183508bdacb8c763da16f54e0678b16e8f28ef3fff',
  '5d2344259f42259f82d2c140aa66102ba89b57b4883ee441a8b312622bd42491',
  'ab63b23eb7941c1251757e24b3d2350d2bc05c3c388d06f8fe6feafefb1e8c70',
  '53321db7c1e331d93a11a41d16f004d7ff63972ec8ec7c25db329728ceeb1710',
  'bcdf20249abf0ed6d944c0288fad489e33f66b3960d9e6229c1cd214ed3bbe31'
];

const AMOUNT = parseEther('100');
const GAS_LIMIT = 21000;
const MAX_PRIORITY_FEE = parseUnits('2', 'gwei');
const MAX_FEE = parseUnits('100', 'gwei');

const sendFundsFromWallet = async (wallet, recipients, startIndex) => {
  for (let i = 0; i < recipients.length; i++) {
    console.log("🚀 ~ sendFundsFromWal ~ i:", i)
    const to = recipients[i].address;
    const tx = {
      to,
      value: AMOUNT,
      gasLimit: GAS_LIMIT,
      maxPriorityFeePerGas: MAX_PRIORITY_FEE,
      maxFeePerGas: MAX_FEE
    };

    try {
      const sentTx = await wallet.sendTransaction(tx);
      console.log(`[${startIndex + i + 1}] ✅ Sent to ${to} | TX: ${sentTx.hash}`);
      await sentTx.wait();
    } catch (err) {
      console.error(`[${startIndex + i + 1}] ❌ Failed to send to ${to}:`, err.message);
    }
  }
};

const main = async () => {
  try {
    const wallets = JSON.parse(await readFile('./wallets.json', 'utf8'));
    const totalRecipients = wallets.length;
    const senderCount = privateKeys.length;
    const chunkSize = Math.ceil(totalRecipients / senderCount);

    const promises = privateKeys.map((pk, index) => {
      const start = index * chunkSize;
      const end = Math.min(start + chunkSize, totalRecipients);
      const wallet = new Wallet(pk, provider);
      console.log(`🔑 Sender #${index + 1} using address: ${wallet.address}`);
      const subWallets = wallets.slice(start, end);
      return sendFundsFromWallet(wallet, subWallets, start);
    });

    await Promise.all(promises);
    console.log('✅ All funding tasks completed');
  } catch (err) {
    console.error('❌ Error in main:', err.message || err);
  }
};

main();
