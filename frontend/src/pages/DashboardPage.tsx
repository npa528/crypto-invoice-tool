import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import "./../App.css";
import { CONTRACT_ADDRESS } from "../config";
import { ethers } from "ethers";
import {
  formatEth,
  formatStatus,
  formatTimestamp,
  shortenAddress,
  getErrorMessage,
  getBrowserProvider,
  getContract,
  fetchAllInvoices,
  type InvoiceView,
} from "../lib";
import {
  fetchInvoiceMetadataMap,
  saveInvoiceMetadata,
  type InvoiceMetadata,
} from "../api/invoiceMetadata";

type InvoiceWithMetadata = InvoiceView & {
  metadata: InvoiceMetadata | null;
};

function InvoiceCard({
  invoice,
  signerAddress,
  isOwner,
  onPay,
  onCancel,
}: {
  invoice: InvoiceWithMetadata;
  signerAddress: string;
  isOwner: boolean;
  onPay: (invoiceId: string, amountWei: string) => Promise<void>;
  onCancel: (invoiceId: string) => void;
}) {
  const canPay =
    signerAddress &&
    signerAddress.toLowerCase() === invoice.customer.toLowerCase() &&
    invoice.status === "0";

  const canCancel = isOwner && invoice.status === "0";
  const dueDateDisplay = invoice.metadata?.due_date
    ? invoice.metadata.due_date.slice(0, 10)
    : "-";

  return (
    <div
      style={{
        border: "1px solid #d0d7de",
        borderRadius: 12,
        padding: 16,
        background: "#fff",
      }}
    >
      <div
        style={{ display: "flex", justifyContent: "space-between", gap: 12 }}
      >
        <h3 style={{ margin: 0 }}>Invoice #{invoice.id}</h3>
        <strong>{formatStatus(invoice.status)}</strong>
      </div>

      <p style={{ marginTop: 12, marginBottom: 8 }}>
        <strong>Title:</strong> {invoice.metadata?.title || "-"}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Due Date:</strong> {dueDateDisplay}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Memo:</strong> {invoice.memo || "-"}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Amount:</strong> {formatEth(invoice.amountWei)} ETH
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Merchant:</strong> {shortenAddress(invoice.merchant)}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Customer:</strong> {shortenAddress(invoice.customer)}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Created:</strong> {formatTimestamp(invoice.createdAt)}
      </p>
      <p style={{ margin: "6px 0" }}>
        <strong>Paid:</strong> {formatTimestamp(invoice.paidAt)}
      </p>
      <p style={{ margin: "10px 0" }}>
        <Link to={`/invoice/${invoice.id}`}>Open invoice page</Link>
      </p>

      <div style={{ display: "flex", gap: 10, marginTop: 14 }}>
        {canPay && (
          <button onClick={() => onPay(invoice.id, invoice.amountWei)}>
            Pay This Invoice
          </button>
        )}

        {canCancel && (
          <button
            onClick={() => onCancel(invoice.id)}
            style={{ borderColor: "#ef4444" }}
          >
            Cancel Invoice
          </button>
        )}
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  top: 0,
  left: 0,
  width: "100%",
  height: "100%",
  background: "rgba(0,0,0,0.4)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 1000,
};

const modalStyle: React.CSSProperties = {
  background: "#fff",
  padding: 24,
  borderRadius: 12,
  width: 400,
  maxWidth: "90%",
  boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
};

function DashboardPage() {
  const [account, setAccount] = useState("");
  const [signerAddress, setSignerAddress] = useState("");
  const [contractOwner, setContractOwner] = useState("");
  const [message, setMessage] = useState("");

  const [createCustomer, setCreateCustomer] = useState("");
  const [createAmountEth, setCreateAmountEth] = useState("0.1");
  const [createMemo, setCreateMemo] = useState("");

  const [invoices, setInvoices] = useState<InvoiceWithMetadata[]>([]);

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [invoiceToCancel, setInvoiceToCancel] = useState<string | null>(null);

  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createDueDate, setCreateDueDate] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  async function connectWallet() {
    try {
      if (!window.ethereum) {
        setMessage("MetaMask not detected.");
        return;
      }

      const accountsResult = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      const accounts = Array.isArray(accountsResult)
        ? (accountsResult as string[])
        : [];

      const provider = getBrowserProvider();
      const signer = await provider.getSigner();
      const address = await signer.getAddress();

      const contract = await getContract(false);
      const owner = await contract.owner();

      setAccount(accounts[0] ?? "");
      setSignerAddress(address);
      setContractOwner(owner);
      setMessage("Wallet connected.");
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    }
  }

  async function createInvoice() {
    if (isCreating) return;

    let createdInvoiceId = "";

    try {
      if (!createCustomer.trim()) {
        setMessage("Customer address is required.");
        return;
      }

      if (!createAmountEth.trim()) {
        setMessage("Amount is required.");
        return;
      }

      if (!createTitle.trim()) {
        setMessage("Invoice title is required.");
        return;
      }

      if (!signerAddress) {
        setMessage("Connect wallet first.");
        return;
      }

      setIsCreating(true);
      setMessage("Creating invoice on-chain...");

      const contract = await getContract(true);
      const amountWei = ethers.parseEther(createAmountEth);

      const tx = await contract.createInvoice(
        createCustomer.trim(),
        amountWei,
        createMemo.trim(),
      );

      setMessage("Transaction submitted. Waiting for confirmation...");

      const receipt = await tx.wait();

      type LogLike = {
        topics: readonly string[];
        data: string;
      };

      const invoiceCreatedLog = receipt.logs.find(
        (log: unknown): log is LogLike => {
          if (
            typeof log !== "object" ||
            log === null ||
            !("topics" in log) ||
            !("data" in log)
          ) {
            return false;
          }

          try {
            const parsedLog = contract.interface.parseLog({
              topics: (log as LogLike).topics,
              data: (log as LogLike).data,
            });

            return parsedLog?.name === "InvoiceCreated";
          } catch {
            return false;
          }
        },
      );

      if (!invoiceCreatedLog) {
        throw new Error("Could not find InvoiceCreated event.");
      }

      const parsedLog = contract.interface.parseLog(invoiceCreatedLog);

      if (!parsedLog) {
        throw new Error("Failed to parse InvoiceCreated event.");
      }

      createdInvoiceId = parsedLog.args[0].toString();

      setMessage(
        `Invoice #${createdInvoiceId} created on-chain. Saving metadata...`,
      );

      console.log("Saving metadata", {
        invoiceId: createdInvoiceId,
        merchantAddress: signerAddress,
        title: createTitle.trim(),
        description: createDescription.trim() || undefined,
        dueDate: createDueDate || undefined,
      });

      await saveInvoiceMetadata({
        invoiceId: createdInvoiceId,
        merchantAddress: signerAddress,
        title: createTitle.trim(),
        description: createDescription.trim() || undefined,
        dueDate: createDueDate || undefined,
      });

      setMessage(
        `Invoice #${createdInvoiceId} created and metadata saved successfully.`,
      );

      setCreateCustomer("");
      setCreateAmountEth("0.1");
      setCreateMemo("");
      setCreateTitle("");
      setCreateDescription("");
      setCreateDueDate("");

      await loadAllInvoices();
    } catch (error: unknown) {
      if (createdInvoiceId) {
        setMessage(
          `Invoice #${createdInvoiceId} was created on-chain, but metadata save failed: ${getErrorMessage(error)}`,
        );
      } else {
        setMessage(getErrorMessage(error));
      }
    } finally {
      setIsCreating(false);
    }
  }

  async function payInvoice(invoiceId: string, amountWei: string) {
    try {
      setMessage(`Paying invoice #${invoiceId}...`);

      const contract = await getContract(true);

      const tx = await contract.payInvoice(invoiceId, {
        value: amountWei,
      });

      await tx.wait();

      setMessage(`Invoice #${invoiceId} paid successfully.`);
      await loadAllInvoices();
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    }
  }

  function openCancelModal(invoiceId: string) {
    setInvoiceToCancel(invoiceId);
    setShowCancelModal(true);
  }

  function closeCancelModal() {
    setShowCancelModal(false);
    setInvoiceToCancel(null);
  }

  async function confirmCancelInvoice() {
    if (!invoiceToCancel) return;

    try {
      setMessage(`Cancelling invoice #${invoiceToCancel}...`);

      const contract = await getContract(true);
      const tx = await contract.cancelInvoice(invoiceToCancel);

      await tx.wait();

      setMessage(`Invoice #${invoiceToCancel} cancelled successfully.`);
      closeCancelModal();
      await loadAllInvoices();
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    }
  }

  async function loadAllInvoices() {
    try {
      setMessage("Loading invoices...");
      const items = await fetchAllInvoices();
      const metadataByInvoiceId = await fetchInvoiceMetadataMap(
        items.map((invoice) => invoice.id),
      );

      const mergedInvoices = items.map((invoice) => ({
        ...invoice,
        metadata: metadataByInvoiceId[invoice.id] ?? null,
      }));

      setInvoices(mergedInvoices);
      setMessage(`Loaded ${items.length} invoice(s).`);
    } catch (error: unknown) {
      setInvoices([]);
      setMessage(getErrorMessage(error));
    }
  }

  const isOwner =
    signerAddress &&
    contractOwner &&
    signerAddress.toLowerCase() === contractOwner.toLowerCase();

  const myInvoicesToPay = useMemo(() => {
    if (!signerAddress) return [];

    return invoices.filter(
      (invoice) =>
        invoice.customer.toLowerCase() === signerAddress.toLowerCase(),
    );
  }, [invoices, signerAddress]);

  const pendingInvoicesToPay = useMemo(() => {
    return myInvoicesToPay.filter((invoice) => invoice.status === "0");
  }, [myInvoicesToPay]);

  const invoicesCreatedByMe = useMemo(() => {
    if (!signerAddress) return [];

    return invoices.filter(
      (invoice) =>
        invoice.merchant.toLowerCase() === signerAddress.toLowerCase(),
    );
  }, [invoices, signerAddress]);

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24 }}>
      <h1>Crypto Invoice Dashboard</h1>

      <div
        style={{
          marginBottom: 24,
          background: "#fff",
          padding: 16,
          borderRadius: 12,
        }}
      >
        <button onClick={connectWallet}>Connect MetaMask</button>{" "}
        <button onClick={loadAllInvoices}>Refresh Invoices</button>
        <p>
          <strong>Selected account:</strong> {account || "-"}
        </p>
        <p>
          <strong>Signer:</strong> {shortenAddress(signerAddress)}
        </p>
        <p>
          <strong>Contract:</strong> {shortenAddress(CONTRACT_ADDRESS)}
        </p>
        <p>
          <strong>Contract owner:</strong> {shortenAddress(contractOwner)}
        </p>
        <p>
          <strong>Role:</strong>{" "}
          {isOwner ? "Merchant / Owner" : "Customer or Viewer"}
        </p>
        <p>
          <strong>Status:</strong> {message}
        </p>
      </div>

      {isOwner && (
        <section
          style={{
            marginTop: 24,
            background: "#fff",
            padding: 16,
            borderRadius: 12,
          }}
        >
          <h2>Create Invoice</h2>
          <div style={{ display: "grid", gap: 12 }}>
            <input
              placeholder="Customer address"
              value={createCustomer}
              onChange={(e) => setCreateCustomer(e.target.value)}
              disabled={isCreating}
            />

            <input
              placeholder="Amount in ETH"
              value={createAmountEth}
              onChange={(e) => setCreateAmountEth(e.target.value)}
              disabled={isCreating}
            />

            <input
              placeholder="Memo"
              value={createMemo}
              onChange={(e) => setCreateMemo(e.target.value)}
              disabled={isCreating}
            />

            <input
              placeholder="Invoice title"
              value={createTitle}
              onChange={(e) => setCreateTitle(e.target.value)}
              disabled={isCreating}
            />

            <input
              placeholder="Invoice description"
              value={createDescription}
              onChange={(e) => setCreateDescription(e.target.value)}
              disabled={isCreating}
            />

            <input
              type="date"
              value={createDueDate}
              onChange={(e) => setCreateDueDate(e.target.value)}
              disabled={isCreating}
            />

            <button onClick={createInvoice} disabled={isCreating}>
              {isCreating ? "Creating..." : "Create Invoice"}
            </button>
          </div>
        </section>
      )}

      <section style={{ marginTop: 24 }}>
        <h2>My Invoices to Pay</h2>
        {myInvoicesToPay.length === 0 ? (
          <p>No invoices assigned to this wallet.</p>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            {myInvoicesToPay.map((invoice) => (
              <InvoiceCard
                key={invoice.id}
                invoice={invoice}
                signerAddress={signerAddress}
                isOwner={Boolean(isOwner)}
                onPay={payInvoice}
                onCancel={openCancelModal}
              />
            ))}
          </div>
        )}
      </section>

      <section style={{ marginTop: 24 }}>
        <h2>Pending Invoices to Pay</h2>
        {pendingInvoicesToPay.length === 0 ? (
          <p>No pending invoices for this wallet.</p>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            {pendingInvoicesToPay.map((invoice) => (
              <InvoiceCard
                key={invoice.id}
                invoice={invoice}
                signerAddress={signerAddress}
                isOwner={Boolean(isOwner)}
                onPay={payInvoice}
                onCancel={openCancelModal}
              />
            ))}
          </div>
        )}
      </section>

      {isOwner && (
        <section style={{ marginTop: 24 }}>
          <h2>Invoices I Created</h2>
          {invoicesCreatedByMe.length === 0 ? (
            <p>You have not created any invoices yet.</p>
          ) : (
            <div style={{ display: "grid", gap: 16 }}>
              {invoicesCreatedByMe.map((invoice) => (
                <InvoiceCard
                  key={invoice.id}
                  invoice={invoice}
                  signerAddress={signerAddress}
                  isOwner={Boolean(isOwner)}
                  onPay={payInvoice}
                  onCancel={openCancelModal}
                />
              ))}
            </div>
          )}
        </section>
      )}

      <section style={{ marginTop: 24 }}>
        <h2>All Invoices</h2>
        {invoices.length === 0 ? (
          <p>No invoices found.</p>
        ) : (
          <div style={{ display: "grid", gap: 16 }}>
            {invoices.map((invoice) => (
              <InvoiceCard
                key={invoice.id}
                invoice={invoice}
                signerAddress={signerAddress}
                isOwner={Boolean(isOwner)}
                onPay={payInvoice}
                onCancel={openCancelModal}
              />
            ))}
          </div>
        )}
      </section>

      {showCancelModal && (
        <div style={overlayStyle}>
          <div style={modalStyle}>
            <h3>Cancel Invoice</h3>
            <p>Are you sure you want to cancel invoice #{invoiceToCancel}?</p>
            <p style={{ color: "#ef4444", fontSize: 14 }}>
              This action cannot be undone.
            </p>

            <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
              <button onClick={closeCancelModal}>No, go back</button>

              <button
                onClick={confirmCancelInvoice}
                style={{ borderColor: "#ef4444" }}
              >
                Yes, cancel invoice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default DashboardPage;
