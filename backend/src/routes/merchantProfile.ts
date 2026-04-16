import { Router } from "express";
import { pool } from "../db.js";

const router: Router = Router();

router.get("/:walletAddress", async (req, res) => {
  try {
    const { walletAddress } = req.params;

    const result = await pool.query(
      `
      select wallet_address, display_name, logo_url, website_url, created_at, updated_at
      from merchant_profiles
      where wallet_address = $1
      `,
      [walletAddress.toLowerCase()],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Merchant profile not found." });
    }

    return res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Failed to load merchant profile." });
  }
});

router.post("/", async (req, res) => {
  try {
    const { walletAddress, displayName, logoUrl, websiteUrl } = req.body;

    if (!walletAddress || !displayName) {
      return res.status(400).json({
        message: "walletAddress and displayName are required.",
      });
    }

    const result = await pool.query(
      `
      insert into merchant_profiles (
        wallet_address,
        display_name,
        logo_url,
        website_url
      )
      values ($1, $2, $3, $4)
      on conflict (wallet_address)
      do update set
        display_name = excluded.display_name,
        logo_url = excluded.logo_url,
        website_url = excluded.website_url,
        updated_at = now()
      returning wallet_address, display_name, logo_url, website_url, created_at, updated_at
      `,
      [
        walletAddress.toLowerCase(),
        displayName,
        logoUrl ?? null,
        websiteUrl ?? null,
      ],
    );

    return res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    return res
      .status(500)
      .json({ message: "Failed to save merchant profile." });
  }
});

export default router;
