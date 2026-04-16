import { ethers } from "ethers";
import contractJson from "./contracts/InvoiceManager.json";
import { CONTRACT_ADDRESS } from "./config";

export const ABI = contractJson.abi;

export type InvoiceView = {
  id: string;
  merchant: string;
  customer: string;
  amountWei: string;
  memo: string;
  createdAt: string;
  paidAt: string;
  status: string;
};

export type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

export function formatStatus(status: string) {
  switch (status) {
    case "0":
      return "Pending";
    case "1":
      return "Paid";
    case "2":
      return "Cancelled";
    default:
      return `Unknown (${status})`;
  }
}

export function shortenAddress(address: string) {
  if (!address) return "-";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function formatTimestamp(timestamp: string) {
  const value = Number(timestamp);
  if (!value) return "-";

  return new Date(value * 1000).toLocaleString();
}

export function formatEth(amountWei: string) {
  return ethers.formatEther(amountWei);
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }

  if (typeof error === "object" && error !== null) {
    const maybeReason = (error as { reason?: unknown }).reason;
    if (typeof maybeReason === "string") {
      return maybeReason;
    }
  }

  return "Unexpected error";
}

export function getBrowserProvider(): ethers.BrowserProvider {
  if (!window.ethereum) {
    throw new Error("MetaMask not detected.");
  }

  return new ethers.BrowserProvider(window.ethereum);
}

export async function getContract(withSigner = true) {
  const provider = getBrowserProvider();

  if (withSigner) {
    const signer = await provider.getSigner();
    return new ethers.Contract(CONTRACT_ADDRESS, ABI, signer);
  }

  return new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
}

export async function fetchInvoice(invoiceId: string): Promise<InvoiceView> {
  const contract = await getContract(false);
  const result = await contract.invoices(invoiceId);

  return {
    id: result.id.toString(),
    merchant: result.merchant,
    customer: result.customer,
    amountWei: result.amountWei.toString(),
    memo: result.memo,
    createdAt: result.createdAt.toString(),
    paidAt: result.paidAt.toString(),
    status: result.status.toString(),
  };
}

export async function fetchAllInvoices(): Promise<InvoiceView[]> {
  const contract = await getContract(false);
  const ids = await contract.getAllInvoiceIds();

  const items: InvoiceView[] = [];

  for (const rawId of ids) {
    const id = rawId.toString();
    const invoice = await fetchInvoice(id);
    items.push(invoice);
  }

  items.sort((a, b) => Number(b.id) - Number(a.id));
  return items;
}