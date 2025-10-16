import { ethers } from "ethers";

const RPC_URL = "http://127.0.0.1:32896";
const signedTx = "0x02f879833018248203ba847735940085174876e80082520894d5b094ffcbd1c9eac910e3d598dde8a65264ff7189056bc75e2d631001d380c001a01426cf02aec5472b85c9506a9471aa0766fcd841324bcdca493f9f746c7996faa0032de0f3b487bf4a7c7fd21cfc01fa9064496806cc4b1a1a0717e3fb919b8a45";

async function sendSignedTransaction() {
  const provider = new ethers.JsonRpcProvider(RPC_URL);

  try {
    const txHash = await provider.send("eth_sendRawTransaction", [signedTx]);
    console.log("✅ Transaction sent!");
    console.log("🔗 Tx hash:", txHash);
  } catch (error) {
    console.error("❌ Error sending transaction:", error);
  }
}

sendSignedTransaction();
