import { JsonRpcProvider, formatEther } from 'ethers';

const provider = new JsonRpcProvider('  ');
const address = 'cosmos18wppzjqlwnew8h5kt7nk4jfgnq0mgkyadpu6axqeuds2s30ple5s6qc74d';

async function main() {
  const balance = await provider.getBalance(address);
  console.log(`Balance of ${address}: ${formatEther(balance)} ETH`);
}

main();
