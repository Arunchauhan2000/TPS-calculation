import { JsonRpcProvider, Wallet } from 'ethers';
import { exec } from 'child_process';
 
// ⚠️ WARNING: Don't hardcode private keys in production
const senderPrivateKey = 'E63465C8E179E7482F58828B843F36488B6DAE11386EA63730320D57967A7CA3';
const provider = new JsonRpcProvider('http://127.0.0.1:8545');
 
const main = async () => {
  try {
    // Optional: Fetch EVM gas fee info (not used here but useful for logging)
    const feeData = await provider.getFeeData();
    console.log('EVM Fee Data:', feeData);
 
    const senderWallet = new Wallet(senderPrivateKey, provider);
 
    const fromAddress = 'ethm1hpmhafsx7qvnmlx7c47u697l45550uk0swnc29'; // Cosmos format
    const recipientAddress = 'ethm1wjf4asepkgg2nc7ek4l8s05uk6h88jpn2nat5e';
    
    const amount = '100'; // 100 aphoton
    const denom = 'aphoton';
    const chainId = 'os_9000-1';
    const gasLimit = 200000;
    const gasAdjustment = 1.2;
    const gasPrice = 7; // aphoton/gas
 
    // ✅ CORRECTED: Use --gas-prices instead of --gas-price/--fees
    const command = `
      ethermintd tx bank send ${fromAddress} ${recipientAddress} ${amount}${denom} \
      --chain-id ${chainId} \
      --keyring-backend test \
      --node tcp://localhost:26657 \
      --gas ${gasLimit} \
      --gas-adjustment ${gasAdjustment} \
      --gas-prices ${gasPrice}${denom} \
      -y
    `;
 
    exec(command, (error, stdout, stderr) => {
      if (error) {
        console.error(`❌ exec error: ${error.message}`);
        return;
      }
 
      if (stderr) {
        console.error(`⚠️ stderr: ${stderr}`);
      }
 
      console.log(`✅ Sent ${amount} ${denom} from ${fromAddress} to ${recipientAddress}`);
      console.log(stdout);
    });
 
  } catch (err) {
    console.error('❌ Error occurred during execution:', err);
  }
};
 
main();
 