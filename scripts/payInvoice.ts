import { ethers } from "hardhat";

const CONTRACT_ADDRESS = "0x5fbdb2315678afecb367f032d93f642f64180aa3";

async function main() {
  const [, customer] = await ethers.getSigners();

  const invoiceManager = await ethers.getContractAt("InvoiceManager", CONTRACT_ADDRESS);

  const invoiceId = 1;
  const amount = ethers.parseEther("0.1");

  const tx = await invoiceManager.connect(customer).payInvoice(invoiceId, {
    value: amount,
  });

  const receipt = await tx.wait();

  console.log("Invoice paid.");
  console.log("Customer:", customer.address);
  console.log("Transaction hash:", receipt?.hash);

  const invoice = await invoiceManager.invoices(invoiceId);
  console.log("Updated invoice:", invoice);
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});