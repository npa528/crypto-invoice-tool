import { Router } from "express";
import { pool } from "../db.js";

const router: Router = Router();

router.get("/:invoiceId", async (req, res) => {
  try {
    const { invoiceId } = req.params;

    const result = await pool.query(
      `
      select invoice_id, merchant_address, title, description, due_date, created_at, updated_at
      from invoice_metadata
      where invoice_id = $1
      `,
      [invoiceId],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Invoice metadata not found." });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Failed to load invoice metadata." });
  }
});

router.post("/", async (req, res) => {
  console.log("POST /api/invoice-metadata body:", req.body);

  try {
    const { invoiceId, merchantAddress, title, description, dueDate } =
      req.body;

    if (!invoiceId || !merchantAddress || !title) {
      return res.status(400).json({
        message: "invoiceId, merchantAddress, and title are required.",
      });
    }

    const result = await pool.query(
      `
      insert into invoice_metadata (
        invoice_id,
        merchant_address,
        title,
        description,
        due_date
      )
      values ($1, $2, $3, $4, $5)
      on conflict (invoice_id)
      do update set
        merchant_address = excluded.merchant_address,
        title = excluded.title,
        description = excluded.description,
        due_date = excluded.due_date,
        updated_at = now()
      returning invoice_id, merchant_address, title, description, due_date, created_at, updated_at
      `,
      [
        invoiceId,
        merchantAddress.toLowerCase(),
        title,
        description ?? null,
        dueDate ?? null,
      ],
    );

    return res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Failed to save invoice metadata." });
  }
});

export default router;
