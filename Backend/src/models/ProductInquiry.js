import mongoose from "mongoose";

const productInquirySchema = new mongoose.Schema(
  {
    inquiryNumber: { type: String, required: true, unique: true, index: true },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    email: { type: String, trim: true, lowercase: true, default: "" },
    partId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "PartCatalog",
      default: null,
    },
    partName: { type: String, trim: true, default: "" },
    generatorBrand: { type: String, trim: true, default: "" },
    engineModel: { type: String, trim: true, default: "" },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ["New", "Contacted", "Quoted", "Closed"],
      default: "New",
      index: true,
    },
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    notes: { type: String, trim: true, default: "" },
  },
  { timestamps: true }
);

const ProductInquiry =
  mongoose.models.ProductInquiry ||
  mongoose.model("ProductInquiry", productInquirySchema);
export default ProductInquiry;
