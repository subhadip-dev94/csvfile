const csv = require("csvtojson");
const Product = require("../model/product");

class CsvController {
  async uploadProductCSV(req, res) {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "CSV file is required" });
      }

      const rows = await csv({ trim: true }).fromFile(req.file.path);

      let inserted = 0;
      let skipped = 0;
      const errors = [];

      for (let i = 0; i < rows.length; i++) {
        const raw = rows[i];

        // 🔑 Normalize headers
        const normalized = {};
        Object.keys(raw).forEach((key) => {
          const cleanKey = key.toLowerCase().replace(/\s|_/g, "");
          normalized[cleanKey] = raw[key];
        });

        /*
          Now these will work for:
          - name
          - Name
          - Product Name
          - product_name
          - PRODUCTNAME
        */
        const name = normalized.name || normalized.productname || "";
        const category = normalized.category || "";
        const priceRaw = normalized.price || "";
        const stockRaw = normalized.stock || 0;

        // 🔹 Clean numeric values
        const price = Number(String(priceRaw).replace(/[^\d.]/g, ""));
        const stock = Number(stockRaw) || 0;

        // 🔹 Validation
        if (!name.trim()) {
          skipped++;
          errors.push({ row: i + 1, reason: "Missing name" });
          continue;
        }

        if (!category.trim()) {
          skipped++;
          errors.push({ row: i + 1, reason: "Missing category" });
          continue;
        }

        if (isNaN(price)) {
          skipped++;
          errors.push({ row: i + 1, reason: "Invalid price" });
          continue;
        }

        // 🔹 Duplicate check
        const exists = await Product.findOne({ name: name.trim() });
        if (exists) {
          skipped++;
          errors.push({
            row: i + 1,
            reason: "Duplicate product",
          });
          continue;
        }

        // 🔹 Insert
        await Product.create({
          name: name.trim(),
          category: category.trim(),
          price,
          stock,
        });

        inserted++;
      }

      return res.status(201).json({
        message: "CSV processed",
        total: rows.length,
        inserted,
        skipped,
        errors,
      });
    } catch (err) {
      console.error("CSV IMPORT ERROR:", err);
      return res.status(500).json({ message: "CSV import failed" });
    }
  }

  async getByCategory(req, res) {
  try {
    const { categoryName } = req.params;

    const products = await Product.find({
      category: { $regex: `^${categoryName}$`, $options: "i" },
    });

    res.json({
      total: products.length,
      data: products,
    });
  } catch (err) {
    res.status(500).json({ message: "Category filter failed" });
  }
}

}

module.exports = new CsvController();
