import { expect } from "chai";
import { ethers } from "hardhat";
import { loadFixture } from "@nomicfoundation/hardhat-toolbox/network-helpers";

describe("InvoiceManager", function () {
  async function deployInvoiceManagerFixture() {
    const [owner, customer, other] = await ethers.getSigners();

    const InvoiceManager = await ethers.getContractFactory("InvoiceManager");
    const invoiceManager = await InvoiceManager.deploy(owner.address);
    await invoiceManager.waitForDeployment();

    return { invoiceManager, owner, customer, other };
  }

  describe("createInvoice", function () {
    it("should let owner create an invoice", async function () {
      const { invoiceManager, owner, customer } = await loadFixture(deployInvoiceManagerFixture);

      const amount = ethers.parseEther("0.1");

      await expect(
        invoiceManager.connect(owner).createInvoice(customer.address, amount, "Website design")
      ).to.emit(invoiceManager, "InvoiceCreated");

      const invoice = await invoiceManager.invoices(1);

      expect(invoice.id).to.equal(1n);
      expect(invoice.merchant).to.equal(owner.address);
      expect(invoice.customer).to.equal(customer.address);
      expect(invoice.amountWei).to.equal(amount);
      expect(invoice.memo).to.equal("Website design");
      expect(invoice.status).to.equal(0n); // Pending
    });

    it("should reject non-owner invoice creation", async function () {
      const { invoiceManager, customer } = await loadFixture(deployInvoiceManagerFixture);

      await expect(
        invoiceManager.connect(customer).createInvoice(customer.address, 1000, "Test")
      ).to.be.reverted;
    });
  });

  describe("payInvoice", function () {
    it("should allow the correct customer to pay exact amount", async function () {
      const { invoiceManager, owner, customer } = await loadFixture(deployInvoiceManagerFixture);

      const amount = ethers.parseEther("0.1");

      await invoiceManager.connect(owner).createInvoice(customer.address, amount, "Invoice #1");

      await expect(
        invoiceManager.connect(customer).payInvoice(1, { value: amount })
      ).to.emit(invoiceManager, "InvoicePaid");

      const invoice = await invoiceManager.invoices(1);

      expect(invoice.status).to.equal(1n); // Paid
      expect(invoice.paidAt).to.not.equal(0n);
    });

    it("should reject payment from wrong customer", async function () {
      const { invoiceManager, owner, customer, other } = await loadFixture(deployInvoiceManagerFixture);

      const amount = ethers.parseEther("0.1");

      await invoiceManager.connect(owner).createInvoice(customer.address, amount, "Invoice #1");

      await expect(
        invoiceManager.connect(other).payInvoice(1, { value: amount })
      ).to.be.revertedWith("Not authorized customer");
    });

    it("should reject wrong payment amount", async function () {
      const { invoiceManager, owner, customer } = await loadFixture(deployInvoiceManagerFixture);

      const amount = ethers.parseEther("0.1");
      const wrongAmount = ethers.parseEther("0.05");

      await invoiceManager.connect(owner).createInvoice(customer.address, amount, "Invoice #1");

      await expect(
        invoiceManager.connect(customer).payInvoice(1, { value: wrongAmount })
      ).to.be.revertedWith("Incorrect payment amount");
    });

    it("should reject paying an already paid invoice", async function () {
      const { invoiceManager, owner, customer } = await loadFixture(deployInvoiceManagerFixture);

      const amount = ethers.parseEther("0.1");

      await invoiceManager.connect(owner).createInvoice(customer.address, amount, "Invoice #1");
      await invoiceManager.connect(customer).payInvoice(1, { value: amount });

      await expect(
        invoiceManager.connect(customer).payInvoice(1, { value: amount })
      ).to.be.revertedWith("Invoice not payable");
    });
  });

  describe("cancelInvoice", function () {
    it("should let owner cancel a pending invoice", async function () {
      const { invoiceManager, owner, customer } = await loadFixture(deployInvoiceManagerFixture);

      await invoiceManager.connect(owner).createInvoice(customer.address, 1000, "Invoice #1");

      await expect(
        invoiceManager.connect(owner).cancelInvoice(1)
      ).to.emit(invoiceManager, "InvoiceCancelled");

      const invoice = await invoiceManager.invoices(1);
      expect(invoice.status).to.equal(2n); // Cancelled
    });
  });
});