// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/access/Ownable.sol";

contract InvoiceManager is Ownable {
    enum InvoiceStatus {
        Pending,
        Paid,
        Cancelled
    }

    struct Invoice {
        uint256 id;
        address payable merchant;
        address customer;
        uint256 amountWei;
        string memo;
        uint256 createdAt;
        uint256 paidAt;
        InvoiceStatus status;
    }

    uint256 private _nextInvoiceId = 1;

    mapping(uint256 => Invoice) public invoices;
    uint256[] private _invoiceIds;

    event InvoiceCreated(
        uint256 indexed invoiceId,
        address indexed merchant,
        address indexed customer,
        uint256 amountWei,
        string memo
    );

    event InvoicePaid(
        uint256 indexed invoiceId,
        address indexed payer,
        uint256 amountWei
    );

    event InvoiceCancelled(uint256 indexed invoiceId);

    constructor(address initialOwner) Ownable(initialOwner) {}

    function createInvoice(
        address customer,
        uint256 amountWei,
        string calldata memo
    ) external onlyOwner returns (uint256) {
        require(customer != address(0), "Invalid customer");
        require(amountWei > 0, "Amount must be > 0");

        uint256 invoiceId = _nextInvoiceId;

        invoices[invoiceId] = Invoice({
            id: invoiceId,
            merchant: payable(owner()),
            customer: customer,
            amountWei: amountWei,
            memo: memo,
            createdAt: block.timestamp,
            paidAt: 0,
            status: InvoiceStatus.Pending
        });

        _invoiceIds.push(invoiceId);
        _nextInvoiceId++;

        emit InvoiceCreated(invoiceId, owner(), customer, amountWei, memo);

        return invoiceId;
    }

    function payInvoice(uint256 invoiceId) external payable {
        Invoice storage invoice = invoices[invoiceId];

        require(invoice.id != 0, "Invoice does not exist");
        require(invoice.status == InvoiceStatus.Pending, "Invoice not payable");
        require(msg.sender == invoice.customer, "Not authorized customer");
        require(msg.value == invoice.amountWei, "Incorrect payment amount");

        invoice.status = InvoiceStatus.Paid;
        invoice.paidAt = block.timestamp;

        (bool success, ) = invoice.merchant.call{value: msg.value}("");
        require(success, "Payment transfer failed");

        emit InvoicePaid(invoiceId, msg.sender, msg.value);
    }

    function cancelInvoice(uint256 invoiceId) external onlyOwner {
        Invoice storage invoice = invoices[invoiceId];

        require(invoice.id != 0, "Invoice does not exist");
        require(invoice.status == InvoiceStatus.Pending, "Only pending invoice");

        invoice.status = InvoiceStatus.Cancelled;

        emit InvoiceCancelled(invoiceId);
    }

    function getNextInvoiceId() external view returns (uint256) {
        return _nextInvoiceId;
    }

    function getAllInvoiceIds() external view returns (uint256[] memory) {
        return _invoiceIds;
    }

    function getInvoiceCount() external view returns (uint256) {
        return _invoiceIds.length;
    }
}