import { ethers } from "hardhat";

async function main() {
  const [owner] = await ethers.getSigners();

  console.log("Deploying with account:", owner.address);

  const InvoiceManager = await ethers.getContractFactory("InvoiceManager");
  const invoiceManager = await InvoiceManager.deploy(owner.address);

  await invoiceManager.waitForDeployment();

  const contractAddress = await invoiceManager.getAddress();

  console.log("InvoiceManager deployed to:", contractAddress);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});