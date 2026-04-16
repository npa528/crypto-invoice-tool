const API_BASE_URL = "http://localhost:4000/api";

export type InvoiceMetadata = {
  invoice_id: string;
  merchant_address: string;
  title: string;
  description: string | null;
  due_date: string | null;
  created_at: string;
  updated_at: string;
};

export type SaveInvoiceMetadataInput = {
  invoiceId: string;
  merchantAddress: string;
  title: string;
  description?: string;
  dueDate?: string;
};

export async function fetchInvoiceMetadata(
  invoiceId: string,
): Promise<InvoiceMetadata | null> {
  const response = await fetch(`${API_BASE_URL}/invoice-metadata/${invoiceId}`);

  if (response.status === 404) {
    return null;
  }

  let data: unknown = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof (data as { message?: unknown }).message === "string"
        ? (data as { message: string }).message
        : "Failed to fetch invoice metadata.";

    throw new Error(message);
  }

  return data as InvoiceMetadata;
}

export async function fetchInvoiceMetadataMap(
  invoiceIds: string[],
): Promise<Record<string, InvoiceMetadata | null>> {
  const entries = await Promise.allSettled(
    invoiceIds.map(async (invoiceId) => {
      const metadata = await fetchInvoiceMetadata(invoiceId);
      return [invoiceId, metadata] as const;
    }),
  );

  return entries.reduce<Record<string, InvoiceMetadata | null>>(
    (accumulator, entry, index) => {
      const invoiceId = invoiceIds[index];

      if (entry.status === "fulfilled") {
        const [resolvedInvoiceId, metadata] = entry.value;
        accumulator[resolvedInvoiceId] = metadata;
      } else {
        accumulator[invoiceId] = null;
      }

      return accumulator;
    },
    {},
  );
}

export async function saveInvoiceMetadata(
  input: SaveInvoiceMetadataInput,
): Promise<InvoiceMetadata> {
  const response = await fetch(`${API_BASE_URL}/invoice-metadata`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  let data: unknown = null;

  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "message" in data &&
      typeof (data as { message?: unknown }).message === "string"
        ? (data as { message: string }).message
        : "Failed to save invoice metadata.";

    throw new Error(message);
  }

  return data as InvoiceMetadata;
}
