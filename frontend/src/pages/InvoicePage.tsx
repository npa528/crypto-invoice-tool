import { useEffect, useState, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import {
  getContract,
  fetchInvoice,
  formatEth,
  formatStatus,
  formatTimestamp,
  getBrowserProvider,
  getErrorMessage,
  shortenAddress,
  type InvoiceView,
} from "../lib";
import {
  fetchInvoiceMetadata,
  type InvoiceMetadata,
} from "../api/invoiceMetadata";
import { QRCodeSVG } from "qrcode.react";

function InvoicePage() {
  const { invoiceId } = useParams();
  const [invoice, setInvoice] = useState<InvoiceView | null>(null);
  const [metadata, setMetadata] = useState<InvoiceMetadata | null>(null);
  const [signerAddress, setSignerAddress] = useState("");
  const [message, setMessage] = useState("");
  const [metadataMessage, setMetadataMessage] = useState("");
  const [isPaying, setIsPaying] = useState(false);
  const [chainId, setChainId] = useState("");
  const [txHash, setTxHash] = useState("");

  const REQUIRED_CHAIN_ID = "31337";
  const REQUIRED_CHAIN_ID_HEX = "0x7a69";
  const REQUIRED_CHAIN_NAME = "Hardhat Local";

  const isCorrectNetwork = chainId === REQUIRED_CHAIN_ID;

  async function switchToRequiredNetwork() {
    try {
      await window.ethereum?.request({
        method: "wallet_switchEthereumChain",
        params: [{ chainId: REQUIRED_CHAIN_ID_HEX }],
      });

      const provider = getBrowserProvider();
      const network = await provider.getNetwork();
      setChainId(network.chainId.toString());
      setMessage(`Switched to ${REQUIRED_CHAIN_NAME}.`);
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    }
  }

  async function connectWallet() {
    try {
      const provider = getBrowserProvider();

      await window.ethereum?.request({
        method: "eth_requestAccounts",
      });

      const signer = await provider.getSigner();
      const address = await signer.getAddress();
      const network = await provider.getNetwork();

      setSignerAddress(address);
      setChainId(network.chainId.toString());
      setMessage("Wallet connected.");
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    }
  }

  const loadInvoice = useCallback(async () => {
    try {
      if (!invoiceId) {
        setInvoice(null);
        setMessage("Missing invoice id.");
        return;
      }

      setMessage("Loading invoice...");
      const data = await fetchInvoice(invoiceId);

      if (data.id === "0") {
        setInvoice(null);
        setMessage("Invoice not found.");
        return;
      }

      setInvoice(data);
      setMessage("Invoice loaded.");
    } catch (error: unknown) {
      setInvoice(null);
      setMessage(getErrorMessage(error));
    }
  }, [invoiceId]);

  const loadInvoiceMetadata = useCallback(async () => {
    try {
      if (!invoiceId) {
        setMetadata(null);
        setMetadataMessage("Missing invoice id.");
        return;
      }

      setMetadataMessage("Loading metadata...");
      const data = await fetchInvoiceMetadata(invoiceId);

      if (!data) {
        setMetadata(null);
        setMetadataMessage("No metadata found.");
        return;
      }

      setMetadata(data);
      setMetadataMessage("Metadata loaded.");
    } catch (error: unknown) {
      setMetadata(null);
      setMetadataMessage(getErrorMessage(error));
    }
  }, [invoiceId]);

  async function payInvoice() {
    try {
      if (!invoice) return;

      setIsPaying(true);
      setTxHash("");
      setMessage(`Paying invoice #${invoice.id}...`);

      const contract = await getContract(true);
      const tx = await contract.payInvoice(invoice.id, {
        value: invoice.amountWei,
      });

      setTxHash(tx.hash);
      setMessage("Transaction submitted. Waiting for confirmation...");

      await tx.wait();

      setMessage(`Invoice #${invoice.id} paid successfully.`);
      await loadInvoice();
      await loadInvoiceMetadata();
    } catch (error: unknown) {
      setMessage(getErrorMessage(error));
    } finally {
      setIsPaying(false);
    }
  }

  useEffect(() => {
    void loadInvoice();
    void loadInvoiceMetadata();
  }, [loadInvoice, loadInvoiceMetadata]);

  const canPay = Boolean(
    invoice &&
    signerAddress &&
    isCorrectNetwork &&
    signerAddress.toLowerCase() === invoice.customer.toLowerCase() &&
    invoice.status === "0",
  );

  const isPending = invoice?.status === "0";

  const isCustomerWallet = Boolean(
    invoice &&
    signerAddress &&
    signerAddress.toLowerCase() === invoice.customer.toLowerCase(),
  );

  const hasConnectedWallet = Boolean(signerAddress);

  const invoiceUrl = window.location.href;
  const metaMaskMobileUrl = `https://link.metamask.io/dapp/${encodeURIComponent(invoiceUrl)}`;

  const explorerBaseUrl =
    chainId === "11155111"
      ? "https://sepolia.etherscan.io"
      : chainId === "1"
        ? "https://etherscan.io"
        : "";

  const explorerTxUrl =
    txHash && explorerBaseUrl ? `${explorerBaseUrl}/tx/${txHash}` : "";

  const dueDateDisplay = metadata?.due_date
    ? metadata.due_date.slice(0, 10)
    : "-";

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", padding: 24 }}>
      <p>
        <Link to="/">← Back to Dashboard</Link>
      </p>

      <h1>Invoice {invoiceId}</h1>

      <div
        style={{
          background: "#fff",
          padding: 16,
          borderRadius: 12,
          marginBottom: 24,
        }}
      >
        <button onClick={connectWallet}>Connect MetaMask</button>

        <p>
          <strong>Connected wallet:</strong> {shortenAddress(signerAddress)}
        </p>

        <p>
          <strong>Network:</strong> {chainId || "-"}
        </p>

        <p>
          <strong>Status:</strong> {message}
        </p>

        <p>
          <strong>Metadata:</strong> {metadataMessage || "-"}
        </p>
      </div>

      {!invoice ? (
        <p>Invoice not found or not loaded yet.</p>
      ) : (
        <div style={{ background: "#fff", padding: 20, borderRadius: 12 }}>
          <h2>Invoice #{invoice.id}</h2>

          <p>
            <strong>Status:</strong> {formatStatus(invoice.status)}
          </p>
          <p>
            <strong>Memo:</strong> {invoice.memo || "-"}
          </p>
          <p>
            <strong>Amount:</strong> {formatEth(invoice.amountWei)} ETH
          </p>
          <p>
            <strong>Merchant:</strong> {shortenAddress(invoice.merchant)}
          </p>
          <p>
            <strong>Customer:</strong> {shortenAddress(invoice.customer)}
          </p>
          <p>
            <strong>Created:</strong> {formatTimestamp(invoice.createdAt)}
          </p>
          <p>
            <strong>Paid:</strong> {formatTimestamp(invoice.paidAt)}
          </p>

          <hr style={{ margin: "20px 0" }} />

          <h3>Invoice Details</h3>

          <p>
            <strong>Title:</strong> {metadata?.title || "-"}
          </p>

          <p>
            <strong>Description:</strong> {metadata?.description || "-"}
          </p>

          <p>
            <strong>Due Date:</strong> {dueDateDisplay}
          </p>

          {invoice.status === "1" && (
            <div
              style={{
                marginTop: 20,
                padding: 16,
                borderRadius: 12,
                background: "#f0fdf4",
                border: "1px solid #86efac",
              }}
            >
              <p style={{ margin: 0, fontWeight: 700 }}>Paid ✅</p>
              <p style={{ margin: "8px 0 0 0" }}>
                This invoice has been paid successfully.
              </p>
              <p style={{ margin: "8px 0 0 0" }}>
                <strong>Paid at:</strong> {formatTimestamp(invoice.paidAt)}
              </p>
            </div>
          )}

          {txHash && (
            <div
              style={{
                marginTop: 16,
                padding: 16,
                borderRadius: 12,
                background: "#eff6ff",
                border: "1px solid #93c5fd",
              }}
            >
              <p style={{ margin: 0, fontWeight: 700 }}>
                Transaction submitted
              </p>

              {explorerTxUrl ? (
                <p style={{ margin: "8px 0 0 0" }}>
                  <a href={explorerTxUrl} target="_blank" rel="noreferrer">
                    View transaction in explorer
                  </a>
                </p>
              ) : (
                <p style={{ margin: "8px 0 0 0" }}>
                  Explorer link is not available for this network.
                </p>
              )}
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 20,
            }}
          >
            {isPending && !hasConnectedWallet && (
              <p
                style={{
                  width: "100%",
                  margin: 0,
                  padding: 12,
                  borderRadius: 10,
                  background: "#fff7ed",
                  border: "1px solid #fdba74",
                }}
              >
                Connect the customer wallet to pay this invoice.
              </p>
            )}

            {isPending && hasConnectedWallet && !isCustomerWallet && (
              <p
                style={{
                  width: "100%",
                  margin: 0,
                  padding: 12,
                  borderRadius: 10,
                  background: "#fef2f2",
                  border: "1px solid #fca5a5",
                }}
              >
                This invoice is assigned to {shortenAddress(invoice.customer)}.
                Switch to the correct wallet to pay.
              </p>
            )}

            {isPending && hasConnectedWallet && !isCorrectNetwork && (
              <p
                style={{
                  width: "100%",
                  margin: 0,
                  padding: 12,
                  borderRadius: 10,
                  background: "#fef9c3",
                  border: "1px solid #fde047",
                }}
              >
                You are connected to the wrong network. Switch to{" "}
                {REQUIRED_CHAIN_NAME} to pay this invoice.
                <br />
                <button
                  onClick={switchToRequiredNetwork}
                  style={{ marginTop: 10 }}
                >
                  Switch Network
                </button>
              </p>
            )}

            {canPay && (
              <button onClick={payInvoice} disabled={isPaying}>
                {isPaying ? "Processing..." : "Pay This Invoice"}
              </button>
            )}

            <button
              onClick={async () => {
                await navigator.clipboard.writeText(invoiceUrl);
                setMessage("Invoice link copied.");
              }}
            >
              Copy Invoice Link
            </button>

            <a
              href={metaMaskMobileUrl}
              target="_blank"
              rel="noreferrer"
              style={{ textDecoration: "none" }}
            >
              <button type="button">Open in MetaMask Mobile</button>
            </a>
          </div>

          <div style={{ marginTop: 24 }}>
            <p>
              <strong>Scan with MetaMask mobile:</strong>
            </p>
            <QRCodeSVG value={metaMaskMobileUrl} size={180} />
          </div>
        </div>
      )}
    </div>
  );
}

export default InvoicePage;
