import { ethers } from "hardhat";

const CONTRACT_ADDRESS = "0x5fbdb2315678afecb367f032d93f642f64180aa3";

async function main() {
  const [owner, customer] = await ethers.getSigners();

  const invoiceManager = await ethers.getContractAt("InvoiceManager", CONTRACT_ADDRESS);

  const amount = ethers.parseEther("0.1");
  const memo = "Website design invoice";

  const tx = await invoiceManager
    .connect(owner)
    .createInvoice(customer.address, amount, memo);

  const receipt = await tx.wait();

  console.log("Invoice created.");
  console.log("Owner:", owner.address);
  console.log("Customer:", customer.address);
  console.log("Amount:", ethers.formatEther(amount), "ETH");
  console.log("Transaction hash:", receipt?.hash);

  const invoice = await invoiceManager.invoices(1);
  console.log("Stored invoice:", invoice);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});